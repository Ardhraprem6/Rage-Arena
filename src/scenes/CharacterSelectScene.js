import Phaser from 'phaser'
import { CHARACTERS, FIGHTER_PREVIEWS } from '../characters/CharacterConfig.js'
import { createFighterSprite, createWeaponSprite, poseSprite, positionHeldWeapon } from '../characters/FighterView.js'
import { listenKeys } from '../config/controls.js'
import { MODE_NAMES, STAGES, getStage } from '../config/matchConfig.js'
import { DEFAULT_WEAPON_ID, getLoadout, movementWithArmor } from '../progression/GearCatalog.js'
import { ALL_FIGHTERS_UNLOCKED, isFighterUnlocked } from '../progression/Progression.js'
import { backdrop, button, COLORS, label, panel } from '../ui/ArcadeUI.js'

const SELECT_KEYS = {
  KeyA: [0, -1], KeyD: [0, 1],
  ArrowLeft: [1, -1], ArrowRight: [1, 1],
}
const PREVIEW_SCALE = 1.2
const PREVIEW = { left: 266, top: 218, width: 254, height: 294, floor: 486, padding: 12 }
const STAT_MAX = {
  health: Math.max(...CHARACTERS.map((c) => c.health)),
  speed: Math.max(...CHARACTERS.map((c) => c.speed)),
  kick: Math.max(...CHARACTERS.map((c) => c.attacks.kick.damage)),
}
const idleBounds = new Map()

// The atlas cells have transparent margins that differ by fighter and by pose.
function getIdleBounds(texture, { id, sheet }) {
  const cached = idleBounds.get(id)
  if (cached) return cached

  const bounds = { left: sheet.frameWidth, top: sheet.frameHeight, right: 0, bottom: 0 }
  for (const index of new Set(sheet.clips.idle.frames)) {
    const { x, y, cutWidth, cutHeight } = texture.get(`${id}/${index}`)
    bounds.left = Math.min(bounds.left, x)
    bounds.top = Math.min(bounds.top, y)
    bounds.right = Math.max(bounds.right, x + cutWidth)
    bounds.bottom = Math.max(bounds.bottom, y + cutHeight)
  }

  idleBounds.set(id, bounds)
  return bounds
}

export class CharacterSelectScene extends Phaser.Scene {
  constructor() { super('CharacterSelect') }

  init({ mode, fighters, stage, locked } = {}) {
    this.mode = mode ?? 'cpu'
    this.stage = getStage(stage)
    const profile = this.registry.get('profile')
    this.slots = [0, 1].map((side) => {
      const previous = CHARACTERS.findIndex(({ id }) => id === fighters?.[side])
      const index = previous === -1 ? side % CHARACTERS.length : previous
      const unlocked = isFighterUnlocked(profile, CHARACTERS[index].id)
      return { index, locked: unlocked && Boolean(locked?.[side]) }
    })
    this.previewTick = 0
    this.unlocking = false
  }

  create() {
    this.stageImage = backdrop(this, this.stage, 0.8)
    this.add.rectangle(0, 0, 1280, 118, 0x0e080d, 0.82).setOrigin(0)
    this.add.rectangle(0, 118, 1280, 2, COLORS.gold, 0.55).setOrigin(0)

    label(this, 56, 34, 'CHOOSE YOUR FIGHTERS', { size: 48, retro: true })
    label(this, 56, 88, ALL_FIGHTERS_UNLOCKED
      ? 'RYU & AKARI ARE FREE · ALL FIGHTERS OPEN NOW (PRICES SHOWN)'
      : 'RYU & AKARI ARE FREE · UNLOCK MORE FIGHTERS WITH COINS', {
      size: 13, mono: true, color: '#dccab9', spacing: 1,
    })
    this.coinsLabel = label(this, 1224, 38, '', { size: 18, mono: true, color: '#e8b85c', origin: [1, 0], spacing: 1 })
    label(this, 1224, 68, MODE_NAMES[this.mode], { size: 20, origin: [1, 0], color: '#4fc4b4', spacing: 1 })

    this.slots.forEach((slot, side) => this.buildSlot(slot, side))

    // Center VS emblem between the two fighter cards.
    const vsRing = this.add.circle(640, 365, 29, 0x160f16, 0.96).setStrokeStyle(2, COLORS.gold, 0.95)
    vsRing.setDepth(2)
    label(this, 640, 365, 'VS', { size: 22, retro: true, color: '#f5ebd6', origin: [0.5, 0.5] }).setDepth(3)

    button(this, 56, 616, 140, 50, 'BACK', () => this.scene.start('Menu'), { align: 'center' })
    button(this, 211, 616, 110, 50, 'ARMORY', () => this.openArmory(), { align: 'center', size: 20 })
    this.stageButton = button(this, 336, 616, 540, 50, '', () => this.cycleStage(), { align: 'center', arrow: true })
    this.startButton = button(this, 965, 616, 259, 50, 'START MATCH', () => this.startMatch(), { primary: true, arrow: true })
    label(this, 56, 684, 'P1  A / D  CHOOSE   F  LOCK / BUY', { size: 14, mono: true, color: COLORS.muted })
    label(this, 607, 684, 'B  ARMORY   V  STAGE   ENTER  START', { size: 14, mono: true, color: COLORS.muted, origin: [0.5, 0] })
    label(this, 1224, 684, 'P2  ← / →  CHOOSE   K  LOCK / BUY', { size: 14, mono: true, color: COLORS.muted, origin: [1, 0] })

    this.registry.events.on('changedata-profile', this.refreshSlots, this)
    this.events.once('shutdown', () => this.registry.events.off('changedata-profile', this.refreshSlots, this))

    this.refreshStage()
    this.refreshSlots()
    listenKeys(this, (code) => this.handleKey(code))
  }

  buildSlot(slot, side) {
    const x = side ? 678 : 56
    const accent = side ? COLORS.teal : COLORS.red
    const cpu = side === 1 && this.mode === 'cpu'
    const seatName = cpu ? `COMPUTER / ${this.registry.get('settings').difficulty.toUpperCase()}` : `PLAYER ${side + 1}`

    slot.panel = panel(this, x, 146, 546, 440, 0.94)
    slot.topBar = this.add.rectangle(x, 146, 546, 4, accent).setOrigin(0)
    slot.previewCenterX = x + PREVIEW.left + PREVIEW.width / 2
    slot.previewBox = this.add.rectangle(x + PREVIEW.left, PREVIEW.top, PREVIEW.width, PREVIEW.height, 0x1c131b, 0.92)
      .setOrigin(0).setStrokeStyle(1, COLORS.edge, 0.9)
    slot.previewGlow = this.add.ellipse(slot.previewCenterX, PREVIEW.floor - 48, 175, 190, accent, 0.08)
    this.add.ellipse(slot.previewCenterX, PREVIEW.floor + 1, 168, 22, 0x080509, 0.88)
    label(this, x + 23, 173, seatName, { size: 15, mono: true, color: side ? '#6fd4c4' : '#f26d5b', spacing: 1 })
    slot.counter = label(this, x + 23, 196, '', { size: 12, mono: true, color: COLORS.muted, spacing: 1 })

    const character = CHARACTERS[slot.index]
    slot.sprite = createFighterSprite(this, character, slot.previewCenterX, PREVIEW.floor, side ? -1 : 1, PREVIEW_SCALE, FIGHTER_PREVIEWS).setDepth(1)
    slot.lockTagBg = this.add.rectangle(slot.previewCenterX, PREVIEW.top + 22, 224, 26, 0x120b11, 0.9)
      .setStrokeStyle(1, COLORS.gold, 0.65).setDepth(2)
    slot.lockTag = label(this, slot.previewCenterX, PREVIEW.top + 22, '', {
      size: 12, mono: true, color: '#e8b85c', origin: [0.5, 0.5], spacing: 1,
    }).setDepth(2.1)

    slot.name = label(this, x + 23, 232, '', { size: 40, spacing: 0.5, wrapWidth: 230 })
    slot.stance = label(this, x + 23, 283, '', { size: 12, mono: true, color: COLORS.muted, wrapWidth: 228 })
    slot.statusBadge = label(this, x + 23, 305, '', { size: 11, mono: true, color: '#6fd4c4', spacing: 0.5, wrapWidth: 228 })
    slot.movesLabel = label(this, x + 23, 464, '', { size: 11, mono: true, color: '#4fc4b4', wrapWidth: 230 })
    slot.loadout = label(this, x + 23, 492, '', { size: 11, mono: true, color: '#e8b85c', wrapWidth: 230 })

    slot.stats = [
      { key: 'HEALTH', max: STAT_MAX.health, color: 0x4fc4b4 },
      { key: 'SPEED', max: STAT_MAX.speed, color: 0xe8b85c },
      { key: 'KICK DMG', max: STAT_MAX.kick, color: 0xd93829 },
    ].map((stat, index) => {
      const y = 342 + index * 40
      label(this, x + 23, y, stat.key, { size: 13, mono: true, color: COLORS.muted })
      const valueText = label(this, x + 232, y - 2, '', { size: 17, mono: true, origin: [1, 0] })
      this.add.rectangle(x + 23, y + 21, 209, 6, 0x2b1e25).setOrigin(0)
      const bar = this.add.rectangle(x + 23, y + 21, 209, 6, stat.color).setOrigin(0)
      return { valueText, bar, max: stat.max }
    })

    slot.previous = button(this, x + 420, 165, 44, 40, '<', () => this.cycleFighter(side, -1), { align: 'center', size: 22 })
    slot.next = button(this, x + 474, 165, 44, 40, '>', () => this.cycleFighter(side, 1), { align: 'center', size: 22 })
    slot.lock = button(this, x + 23, 522, 234, 46, 'LOCK FIGHTER', () => this.handleSlotAction(side), { arrow: true, size: 19 })
    slot.weaponToggle = button(this, x + 266, 522, 254, 46, 'EQUIP SCYTHE', () => this.toggleWeapon(side), { size: 17, align: 'center' })
    slot.weaponSprite = null
    slot.equippedWeapon = null
    slot.accent = accent
  }

  handleKey(code) {
    const choice = SELECT_KEYS[code]
    if (choice) this.cycleFighter(...choice)
    if (code === 'KeyF') this.handleSlotAction(0)
    if (code === 'KeyK') this.handleSlotAction(1)
    if (code === 'KeyE') this.toggleWeapon(0)
    if (code === 'KeyV') this.cycleStage()
    if (code === 'KeyB') this.openArmory()
    if (code === 'Enter') this.startMatch()
    if (code === 'Escape') this.scene.start('Menu')
  }

  async toggleWeapon(side) {
    if (side === 1 && this.mode === 'cpu') return
    const store = this.registry.get('progression')
    const profile = this.registry.get('profile')
    const { weapon } = getLoadout(profile, side, this.mode)
    if (weapon) await store.unequip(side, 'weapon')
    else await store.choose(side, DEFAULT_WEAPON_ID)
    this.refreshSlots()
  }

  cycleFighter(side, amount) {
    const slot = this.slots[side]
    if (slot.locked) return
    slot.index = (slot.index + amount + CHARACTERS.length) % CHARACTERS.length
    this.refreshSlots()
  }

  async handleSlotAction(side) {
    const slot = this.slots[side]
    const character = CHARACTERS[slot.index]
    const profile = this.registry.get('profile')
    if (isFighterUnlocked(profile, character.id)) {
      slot.locked = !slot.locked
      this.refreshSlots()
      return
    }

    if (this.unlocking || profile.coins < character.price) return
    this.unlocking = true
    try {
      const store = this.registry.get('progression')
      const result = await store.unlockFighter(character.id)
      if (result === 'unlocked') {
        slot.locked = false
        this.refreshSlots()
      }
    } finally {
      this.unlocking = false
    }
  }

  refreshSlots() {
    const profile = this.registry.get('profile')
    this.coinsLabel.setText(`COINS  ${profile.coins.toLocaleString('en-US')}`)

    for (const [side, slot] of this.slots.entries()) {
      const character = CHARACTERS[slot.index]
      const unlocked = isFighterUnlocked(profile, character.id)
      if (!unlocked) slot.locked = false

      const { weapon, armor } = getLoadout(profile, side, this.mode)
      slot.equippedWeapon = weapon
      this.fitPreview(slot, character, side)
      slot.counter.setText(`FIGHTER ${String(slot.index + 1).padStart(2, '0')} / ${CHARACTERS.length}`)
      slot.name.setText(character.name)
      slot.stance.setText(character.stance)
      const sig = character.signature
      slot.movesLabel.setText(sig ? `${sig.punch.name} · ${sig.kick.name}` : '')
      slot.loadout.setText([weapon?.name, armor?.name].filter(Boolean).join(' · ').toUpperCase())
      if (side === 1 && this.mode === 'cpu') {
        slot.weaponToggle.setText('CPU · UNARMED')
        slot.weaponToggle.setEnabled(false)
        slot.weaponToggle.setSelected(false)
      } else {
        slot.weaponToggle.setEnabled(true)
        slot.weaponToggle.setSelected(Boolean(weapon))
        slot.weaponToggle.setText(weapon ? `UNEQUIP ${weapon.name.toUpperCase()}` : 'EQUIP SOUL SCYTHE')
      }

      const values = [character.health, movementWithArmor(character.speed, armor), character.attacks.kick.damage]
      slot.stats.forEach((stat, index) => {
        const value = values[index]
        stat.valueText.setText(value)
        stat.bar.setDisplaySize(Math.max(12, Math.round(209 * Math.min(1, value / stat.max))), 6)
      })

      slot.topBar.setFillStyle(unlocked ? character.color : 0x5c6378)
      slot.previewGlow.setFillStyle(character.color, unlocked ? 0.14 : 0.04)
      slot.previewBox.setStrokeStyle(1, slot.locked ? slot.accent : (unlocked ? character.color : 0x454b63), slot.locked ? 0.95 : 0.55)

      if (unlocked) {
        slot.sprite.clearTint().setAlpha(1)
        slot.weaponSprite?.clearTint().setAlpha(1)
        slot.lockTagBg.setVisible(false)
        slot.lockTag.setVisible(false)
        slot.statusBadge.setText(
          character.price === 0
            ? 'DEFAULT · FREE'
            : ALL_FIGHTERS_UNLOCKED
              ? `OPEN · PRICE ${character.price.toLocaleString('en-US')} COINS`
              : 'UNLOCKED'
        ).setColor(character.price === 0 || !ALL_FIGHTERS_UNLOCKED ? '#6fd4c4' : '#e8b85c')
        slot.lock.setText(slot.locked ? 'UNLOCK FIGHTER' : 'LOCK FIGHTER')
        slot.lock.setPrimary(false)
        slot.lock.setSelected(slot.locked)
        slot.lock.setEnabled(true)
      } else {
        const affordable = profile.coins >= character.price
        slot.sprite.setTint(0x636b82).setAlpha(0.68)
        slot.weaponSprite?.setTint(0x636b82).setAlpha(0.68)
        slot.lockTagBg.setVisible(true).setStrokeStyle(1, affordable ? 0xffd893 : 0x6f758a, 0.85)
        slot.lockTag.setVisible(true).setText(`LOCKED · ${character.price.toLocaleString('en-US')} COINS`)
          .setColor(affordable ? '#ffd893' : '#b6adbd')
        slot.statusBadge.setText(`UNLOCK COST · ${character.price.toLocaleString('en-US')} COINS`).setColor('#ffd893')
        slot.lock.setSelected(false)
        slot.lock.setPrimary(affordable)
        slot.lock.setText(affordable ? `BUY · ${character.price.toLocaleString('en-US')}` : `NEED ${(character.price - profile.coins).toLocaleString('en-US')}`)
        slot.lock.setEnabled(affordable)
      }

      slot.panel.setStrokeStyle(2, slot.locked ? slot.accent : COLORS.edge, slot.locked ? 1 : 0.75)
      slot.previous.setEnabled(!slot.locked)
      slot.next.setEnabled(!slot.locked)
    }
    this.startButton.setEnabled(this.slots.every(({ locked, index }) => locked && isFighterUnlocked(profile, CHARACTERS[index].id)))
  }

  fitPreview(slot, character, side) {
    const sheet = character.sheet
    const { clips, origin, frameWidth, frameHeight } = sheet
    const { left, top, right, bottom } = getIdleBounds(this.textures.get(FIGHTER_PREVIEWS), character)
    const foot = frameHeight * origin[1]
    const sx = (sheet.scaleX ?? sheet.scale) * PREVIEW_SCALE
    const sy = (sheet.scaleY ?? sheet.scale) * PREVIEW_SCALE
    const scale = Math.min(
      sy,
      (PREVIEW.width - 2 * PREVIEW.padding) / (right - left),
      (PREVIEW.floor - PREVIEW.top - PREVIEW.padding) / Math.max(1, foot - top),
      (PREVIEW.top + PREVIEW.height - PREVIEW.floor - PREVIEW.padding) / Math.max(1, bottom - foot),
    )
    const ratio = scale / sy
    const finalScaleX = sx * ratio
    const finalScaleY = scale
    const middle = (left + right) / 2
    const visibleOffset = (slot.sprite.flipX ? frameWidth - middle : middle) - frameWidth * origin[0]

    slot.sprite.setFrame(`${character.id}/${clips.idle.frames[0]}`).setOrigin(...origin).setScale(finalScaleX, finalScaleY)
      .setPosition(slot.previewCenterX - visibleOffset * finalScaleX, PREVIEW.floor)

    slot.weaponSprite?.destroy()
    slot.weaponSprite = null
    if (slot.equippedWeapon) {
      const mag = PREVIEW_SCALE * ratio
      slot.weaponSprite = createWeaponSprite(this, slot.equippedWeapon, mag).setDepth(1.1)
      const facing = side ? -1 : 1
      positionHeldWeapon(slot.weaponSprite, slot.sprite, character, slot.equippedWeapon, { key: 'idle', tick: 0 }, facing)
    }
  }

  cycleStage() {
    this.stage = STAGES[(STAGES.indexOf(this.stage) + 1) % STAGES.length]
    this.refreshStage()
  }

  refreshStage() {
    this.stageImage.setTexture(this.stage.id)
    this.stageButton.setText(`STAGE  /  ${this.stage.name}`)
  }

  startMatch() {
    const profile = this.registry.get('profile')
    if (!this.slots.every(({ locked, index }) => locked && isFighterUnlocked(profile, CHARACTERS[index].id))) return
    const fighters = this.slots.map(({ index }) => CHARACTERS[index].id)
    this.scene.start('Fight', { mode: this.mode, fighters, stage: this.stage.id })
  }

  openArmory() {
    this.scene.start('Armory', {
      from: 'CharacterSelect',
      data: {
        mode: this.mode,
        stage: this.stage.id,
        fighters: this.slots.map(({ index }) => CHARACTERS[index].id),
        locked: this.slots.map(({ locked }) => locked),
      },
    })
  }

  update(_time, delta) {
    this.previewTick += delta * 0.06
    this.slots.forEach((slot, side) => {
      const character = CHARACTERS[slot.index]
      const pose = { key: 'idle', tick: this.previewTick + side * 9 }
      poseSprite(slot.sprite, character, pose)
      if (slot.weaponSprite && slot.equippedWeapon) {
        positionHeldWeapon(slot.weaponSprite, slot.sprite, character, slot.equippedWeapon, pose, side ? -1 : 1)
      }
    })
  }
}
