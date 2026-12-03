import Phaser from 'phaser'
import { FIGHTER_PREVIEWS } from './CharacterConfig.js'
import { RAGE } from '../config/matchConfig.js'
import { GEAR_TEXTURE } from '../progression/GearCatalog.js'

export function createFighterSprite(scene, character, x, y, facing = 1, magnification = 1, texture = character.id) {
  const idle = character.sheet.clips.idle.frames[0]
  const frame = texture === FIGHTER_PREVIEWS ? `${character.id}/${idle}` : idle
  return scene.add.sprite(x, y, texture, frame)
    .setOrigin(...character.sheet.origin)
    .setScale(character.sheet.scale * magnification)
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
    const { grounded, facing, config, pose } = this.fighter
    const x = this.previousX + (this.fighter.x - this.previousX) * blend
    const y = this.previousY + (this.fighter.y - this.previousY) * blend
    this.groundShade.setX(x).setAlpha(grounded ? 1 : 0.47).setScale(grounded ? 1 : 0.76, 1)
    this.marker?.setX(x)
    this.sprite.setPosition(Math.round(x), Math.round(y)).setFlipX(facing < 0)
    poseSprite(this.sprite, config, pose)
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
    const { rageFrames, rageActive, rageStartup, knockedOut, config } = this.fighter
    const visible = rageActive && !knockedOut
    this.aura.setVisible(visible)
    if (!visible) return

    this.aura.clear()
    const tick = RAGE.durationFrames - rageFrames
    const color = config.color
    this.aura.fillStyle(color, rageStartup ? 0.38 : 0.18).fillEllipse(x, y, 152, 22)
    for (let index = 0; index < 12; index += 1) {
      const age = ((tick + index * 11) % 45) / 45
      const offset = (index % 2 ? 1 : -1) * (38 + (index % 5) * 8 + age * 14)
      this.aura.fillStyle(color, (1 - age) * 0.88)
        .fillRect(Math.round(x + offset), Math.round(y - 12 - age * 217), 4, 3 + (index % 3) * 3)
    }
  }
}
