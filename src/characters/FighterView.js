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

export function poseSprite(sprite, character, { key, tick, duration }) {
  const fallback = key.startsWith('weapon-') ? key.replace('weapon-', 'punch-') : 'idle'
  const clip = character.sheet.clips[key] ?? character.sheet.clips[fallback] ?? character.sheet.clips.idle
  const count = clip.frames.length
  // Attack frames follow the simulation phase. Other clips use their configured hold time.
  const index = Math.floor(duration ? tick * count / duration : tick / (clip.hold ?? 1))
  const frame = clip.loop ? (index % count + count) % count : Math.max(0, Math.min(index, count - 1))
  const indexInAtlas = clip.frames[frame]
  sprite.setFrame(sprite.texture.key === FIGHTER_PREVIEWS ? `${character.id}/${indexInAtlas}` : indexInAtlas)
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
    this.sprite = createFighterSprite(scene, fighter.config, fighter.x, fighter.y, fighter.facing, FIGHTER_SCALE).setDepth(3 + side)
    if (fighter.weapon) {
      const span = fighter.weapon.span * FIGHTER_SCALE
      this.weaponSprite = scene.add.sprite(0, 0, GEAR_TEXTURE, fighter.weapon.icon).setDisplaySize(span, span)
        .setDepth(7 + side).setVisible(false)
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
    this.syncWeapon(pose.key, x, y)
    this.syncAura(x, y)
  }

  syncWeapon(clip, x, y) {
    if (!this.weaponSprite) return
    const current = this.fighter.attack.current
    const striking = current?.name === 'weapon'
    this.weaponSprite.setVisible(striking)
    if (!striking) return

    const { facing, move } = current
    const active = clip === 'weapon-active'
    const startup = clip === 'weapon-startup'
    const offset = active ? move.hitbox.offset + move.hitbox.reach * 0.56 : startup ? 28 : 50
    this.weaponSprite.setPosition(x + facing * offset * FIGHTER_SCALE, y - (active ? 130 : 122) * FIGHTER_SCALE)
      .setFlipX(facing < 0).setAngle(facing * (active ? 0 : startup ? -42 : 31))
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
