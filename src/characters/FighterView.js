import Phaser from 'phaser'
import { FIGHTER_PREVIEWS } from './CharacterConfig.js'
import { RAGE } from '../config/matchConfig.js'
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
  const frame = clip.loop ? (index % count + count) % count : Math.min(index, count - 1)
  const indexInAtlas = clip.frames[frame]
  sprite.setFrame(sprite.texture.key === FIGHTER_PREVIEWS ? `${character.id}/${indexInAtlas}` : indexInAtlas)
}

export class FighterView {
  constructor(scene, fighter, side, mirrorMatch) {
    this.fighter = fighter
    this.capturePosition()
    this.groundShade = scene.add.ellipse(fighter.x, fighter.bounds.floor + 2, 132, 19, 0x070812, 0.68).setDepth(2)
    if (mirrorMatch) {
      this.marker = scene.add.ellipse(fighter.x, fighter.bounds.floor + 6, 67, 5, side ? 0x65dfd2 : 0xff675a, 0.76).setDepth(2.5)
    }
    this.trail = createFighterSprite(scene, fighter.config, fighter.x, fighter.y, fighter.facing)
      .setDepth(2.9 + side).setAlpha(0).setVisible(false)
    this.sprite = createFighterSprite(scene, fighter.config, fighter.x, fighter.y, fighter.facing).setDepth(3 + side)
    if (fighter.weapon) {
      this.weaponSprite = scene.add.sprite(0, 0, GEAR_TEXTURE, fighter.weapon.icon).setDisplaySize(fighter.weapon.span, fighter.weapon.span)
        .setDepth(7 + side).setVisible(false)
    }
    this.aura = scene.add.graphics().setDepth(2.75).setVisible(false)
  }

  capturePosition() {
    this.previousX = this.fighter.x
    this.previousY = this.fighter.y
  }

  sync(flash, blend = 1) {
    const { grounded, facing, config, pose, state, stateTick, attack } = this.fighter
    const x = this.previousX + (this.fighter.x - this.previousX) * blend
    const y = this.previousY + (this.fighter.y - this.previousY) * blend
    this.groundShade.setX(x).setAlpha(grounded ? 1 : 0.47).setScale(grounded ? 1 : 0.76, 1)
    this.marker?.setX(x)

    const sig = config.signature
    const baseScaleX = config.sheet.scaleX ?? config.sheet.scale
    const baseScaleY = config.sheet.scaleY ?? config.sheet.scale
    let offsetX = 0
    let offsetY = 0
    let angle = 0
    let scaleX = baseScaleX
    let scaleY = baseScaleY

    if (state === 'celebrate' && sig?.celebration) {
      const cel = sig.celebration
      if (cel.hoverY > 0) {
        offsetY = -cel.hoverY - Math.sin(stateTick * 0.16) * 8
      }
      if (!grounded && cel.spin) {
        angle = facing * stateTick * 18
      } else if (grounded) {
        const pulse = Math.abs(Math.sin(stateTick * 0.22))
        offsetY -= pulse * 6
        angle = -facing * 6 * pulse
        scaleY = baseScaleY * (1 + 0.04 * pulse)
      }
    } else if (pose.key === 'idle' && sig?.stance) {
      const s = sig.stance
      const wave = Math.sin(stateTick * s.bobSpeed)
      offsetX = Math.sin(stateTick * s.bobSpeed * 0.5) * s.swayX * facing
      offsetY = -s.hoverY - Math.abs(wave) * s.bobAmp
      angle = (s.tilt + wave * 0.8) * facing
      scaleY = baseScaleY * (s.scaleY + wave * s.pulse)
      scaleX = baseScaleX * (1 - wave * s.pulse * 0.45)
    } else if (attack.current && sig?.[attack.current.name]) {
      const a = sig[attack.current.name]
      const active = pose.key.endsWith('-active')
      const startup = pose.key.endsWith('-startup')
      const strength = active ? 1 : startup ? 0.45 : 0.25
      offsetX = facing * (active ? 10 : 4)
      angle = facing * a.tilt * strength
      scaleX = baseScaleX * (1 + (a.stretchX - 1) * strength)
      scaleY = baseScaleY * (1 - (a.stretchX - 1) * 0.25 * strength)
    } else if (state === 'ko') {
      const progress = Math.min(1, stateTick / 16)
      angle = -facing * 42 * progress
      offsetY = 34 * progress
    } else if (state === 'getup') {
      const progress = Math.max(0, 1 - pose.tick / (pose.duration || 12))
      angle = -facing * 32 * progress
      offsetY = 26 * progress
    }

    const drawX = Math.round(x + offsetX)
    const drawY = Math.round(y + offsetY)
    this.sprite.setPosition(drawX, drawY).setFlipX(facing < 0).setAngle(angle).setScale(scaleX, scaleY)
    poseSprite(this.sprite, config, pose)

    // Render signature afterimage trail during active trademark punches and kicks.
    const showTrail = attack.current && attack.current.name !== 'weapon' && pose.key.endsWith('-active')
    this.trail.setVisible(Boolean(showTrail))
    if (showTrail) {
      this.trail.setPosition(drawX - facing * 22, drawY).setFlipX(facing < 0).setAngle(angle * 0.7)
        .setScale(scaleX, scaleY).setTint(config.color).setAlpha(0.42)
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
    this.weaponSprite.setPosition(x + facing * offset, y - (active ? 130 : 122))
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
    this.aura.fillStyle(color, rageStartup ? 0.38 : 0.2).fillEllipse(x, y, 152, 22)
    for (let index = 0; index < 12; index += 1) {
      const age = ((tick + index * 11) % 45) / 45
      const offset = (index % 2 ? 1 : -1) * (38 + (index % 5) * 8 + age * 14)
      this.aura.fillStyle(color, (1 - age) * 0.88)
        .fillRect(Math.round(x + offset), Math.round(y - 12 - age * 217), 4, 3 + (index % 3) * 3)
    }
  }
}
