import Phaser from 'phaser'
import { FIGHTER_PREVIEWS } from './CharacterConfig.js'
import { FIGHTER_SCALE, RAGE } from '../config/matchConfig.js'
import { GEAR_TEXTURE } from '../progression/GearCatalog.js'

export function createFighterSprite(scene, character, x, y, facing = 1, magnification = 1, texture = character.id) {
  const idle = character.sheet.clips.idle.frames[0]
  const frame = texture === FIGHTER_PREVIEWS ? `${character.id}/${idle}` : idle
  const sx = (character.sheet.scaleX ?? character.sheet.scale) * magnification
  const sy = (character.sheet.scaleY ?? character.sheet.scale) * magnification
  return scene.add.sprite(x, y, texture, frame)
    .setOrigin(...character.sheet.origin)
    .setScale(sx, sy)
    .setFlipX(facing < 0)
}

export function resolveClipFrame(character, { key, tick = 0, duration = 0 }) {
  const fallback = key.startsWith('weapon-') ? key.replace('weapon-', 'punch-') : 'idle'
  const resolvedKey = character.sheet.clips[key] ? key : (character.sheet.clips[fallback] ? fallback : 'idle')
  const clip = character.sheet.clips[resolvedKey]
  const count = clip.frames.length
  // Attack frames follow the simulation phase. Other clips use their configured hold time.
  const index = Math.floor(duration ? tick * count / duration : tick / (clip.hold ?? 1))
  const frame = clip.loop ? (index % count + count) % count : Math.max(0, Math.min(index, count - 1))
  return { resolvedKey, frame, indexInAtlas: clip.frames[frame] }
}

export function poseSprite(sprite, character, pose) {
  const { indexInAtlas } = resolveClipFrame(character, pose)
  sprite.setFrame(sprite.texture.key === FIGHTER_PREVIEWS ? `${character.id}/${indexInAtlas}` : indexInAtlas)
}

export function createWeaponSprite(scene, weapon, magnification = 1) {
  const texture = weapon.texture ?? GEAR_TEXTURE
  const sprite = weapon.icon !== null && weapon.icon !== undefined
    ? scene.add.sprite(0, 0, texture, weapon.icon)
    : scene.add.sprite(0, 0, texture)
  const height = weapon.span * magnification
  const width = height * (weapon.aspect ?? 1)
  return sprite.setDisplaySize(width, height).setOrigin(...(weapon.gripOrigin ?? [0.5, 0.5]))
}

function heldWeaponAngle(weapon, pose, deltaDeg) {
  const { key, tick = 0, duration = 1 } = pose
  const idle = weapon.idleAngle ?? 0
  const startup = weapon.startupAngle ?? idle - 35
  const active = weapon.activeAngle ?? idle + 65
  const phase = duration ? Math.max(0, Math.min(1, tick / duration)) : 0
  if (key.endsWith('-startup')) return idle + (startup - idle) * Math.sin((phase * Math.PI) / 2)
  if (key.endsWith('-active')) return active + (phase - 0.5) * 14
  if (key.endsWith('-recovery')) return active + (idle - active) * phase
  if (key === 'tumble' || key === 'ko') {
    const fallen = idle + deltaDeg * 0.92
    return idle >= 0 ? Math.max(-92, fallen) : fallen
  }
  return idle + deltaDeg * (weapon.followForearm ?? 0.8)
}

export function positionHeldWeapon(weaponSprite, fighterSprite, character, weapon, pose, facing) {
  if (!weaponSprite || !weapon) return
  const { resolvedKey, frame } = resolveClipFrame(character, pose)
  const anchor = character.sheet.anchors?.[resolvedKey]?.[frame]
    ?? character.sheet.anchors?.idle?.[0]
    ?? [character.sheet.frameWidth * 0.62, character.sheet.frameHeight * 0.48, 0]
  const [gx, gy, deltaDeg] = anchor
  const ox = character.sheet.frameWidth * character.sheet.origin[0]
  const oy = character.sheet.frameHeight * character.sheet.origin[1]
  const lx = (gx - ox) * Math.abs(fighterSprite.scaleX) * facing
  const ly = (gy - oy) * Math.abs(fighterSprite.scaleY)
  const rad = (fighterSprite.angle ?? 0) * Math.PI / 180
  const wx = fighterSprite.x + lx * Math.cos(rad) - ly * Math.sin(rad)
  const wy = fighterSprite.y + lx * Math.sin(rad) + ly * Math.cos(rad)
  const holdAngle = heldWeaponAngle(weapon, pose, deltaDeg)
  weaponSprite
    .setPosition(wx, wy)
    .setFlipX(facing < 0)
    .setAngle(facing * holdAngle + (fighterSprite.angle ?? 0))
}

export class FighterView {
  constructor(scene, layer, fighter, side, mirrorMatch) {
    this.fighter = fighter
    this.capturePosition()
    this.groundShade = scene.add.ellipse(fighter.x, fighter.bounds.floor + 2, 182, 24, 0x070812, 0.68).setDepth(2)
    if (mirrorMatch) {
      this.marker = scene.add.ellipse(fighter.x, fighter.bounds.floor + 6, 67, 5, side ? 0x65dfd2 : 0xff675a, 0.76).setDepth(2.5)
    }
    this.trail = createFighterSprite(scene, fighter.config, fighter.x, fighter.y, fighter.facing, FIGHTER_SCALE)
      .setDepth(2.9 + side).setAlpha(0).setVisible(false)
    this.side = side
    this.sprite = createFighterSprite(scene, fighter.config, fighter.x, fighter.y, fighter.facing, FIGHTER_SCALE).setDepth(3 + side)
    if (fighter.weapon) {
      this.weaponSprite = createWeaponSprite(scene, fighter.weapon, FIGHTER_SCALE)
        .setDepth(3.4 + side).setVisible(true)
    }
    this.aura = scene.add.graphics().setDepth(2.75).setVisible(false)
    layer.add([this.groundShade, this.marker, this.trail, this.sprite, this.weaponSprite, this.aura].filter(Boolean))
  }

  capturePosition() {
    this.previousX = this.fighter.x
    this.previousY = this.fighter.y
  }

  sync(flash, blend = 1) {
    const { grounded, facing, config, state, attack, throwPose, body, slamPose } = this.fighter
    const downAfterSlam = state === 'ko' ? slamPose : null
    const pose = throwPose ?? downAfterSlam ?? this.fighter.pose
    const x = this.previousX + (this.fighter.x - this.previousX) * blend
    const y = this.previousY + (this.fighter.y - this.previousY) * blend
    this.groundShade.setX(x).setAlpha(grounded ? 1 : 0.47).setScale(grounded ? 1 : 0.76, 1)
    this.marker?.setX(x)

    let offsetX = 0
    let offsetY = pose.offsetY ?? 0
    const angle = pose.angle ?? 0
    if (angle) {
      const rotation = angle * Math.PI / 180
      offsetX = -Math.sin(rotation) * body.height * 0.48
      offsetY += (Math.cos(rotation) - 1) * body.height * 0.48
    } else if (grounded && state === 'celebrate') {
      offsetY -= config.signature?.celebration?.hoverY ?? 0
    }

    const drawX = Math.round(x + offsetX)
    const drawY = Math.round(y + offsetY)
    this.sprite.setPosition(drawX, drawY).setFlipX(facing < 0).setAngle(angle)
    poseSprite(this.sprite, config, pose)

    const showTrail = this.fighter.rageActive && attack.current && !attack.current.move.throw
      && attack.current.name !== 'weapon' && pose.key.endsWith('-active')
    this.trail.setVisible(Boolean(showTrail))
    if (showTrail) {
      this.trail.setPosition(drawX - facing * 22, drawY).setFlipX(facing < 0).setAngle(angle).setTint(config.color).setAlpha(0.3)
      poseSprite(this.trail, config, pose)
    }

    if (flash) this.sprite.setTint(this.fighter.armor?.color ?? 0xffdfa9).setTintMode(Phaser.TintModes.FILL)
    else this.sprite.clearTint()
    this.syncWeapon(pose, flash)
    this.syncAura(x, y)
  }

  syncWeapon(pose, flash) {
    if (!this.weaponSprite) return
    const { weapon, facing, config, attack } = this.fighter
    const striking = attack.current?.name === 'weapon' && pose.key.endsWith('-active')
    const magnification = FIGHTER_SCALE * (striking ? 1.12 : 1)
    const height = weapon.span * magnification
    this.weaponSprite
      .setVisible(true)
      .setDisplaySize(height * (weapon.aspect ?? 1), height)
      .setDepth(striking ? 7 + this.side : 3.4 + this.side)
    if (flash) this.weaponSprite.setTint(this.fighter.armor?.color ?? 0xffdfa9).setTintMode(Phaser.TintModes.FILL)
    else this.weaponSprite.clearTint()
    positionHeldWeapon(this.weaponSprite, this.sprite, config, weapon, pose, facing)
  }

  syncAura(x, y) {
    const { rageFrames, rageActive, rageStartup, celebrating, knockedOut, config } = this.fighter
    const visible = (rageActive || celebrating) && !knockedOut
    this.aura.setVisible(visible)
    if (!visible) return

    this.aura.clear()
    const tick = celebrating ? this.fighter.stateTick : RAGE.durationFrames - rageFrames
    const color = celebrating ? 0xe8b85c : config.color
    this.aura.fillStyle(color, rageStartup ? 0.38 : 0.2).fillEllipse(x, y, 152 * FIGHTER_SCALE, 22)
    for (let index = 0; index < 12; index += 1) {
      const age = ((tick + index * 11) % 45) / 45
      const offset = (index % 2 ? 1 : -1) * (38 + (index % 5) * 8 + age * 14)
      this.aura.fillStyle(color, (1 - age) * 0.88)
        .fillRect(Math.round(x + offset * FIGHTER_SCALE), Math.round(y - 12 - age * 217 * FIGHTER_SCALE), 4, 3 + (index % 3) * 3)
    }
  }
}
