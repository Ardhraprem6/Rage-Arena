import Phaser from 'phaser'
import { CHARACTERS, FIGHTER_PREVIEWS } from '../characters/CharacterConfig.js'
import { createFighterSprite, poseSprite } from '../characters/FighterView.js'
import { listenKeys } from '../config/controls.js'
import { MODE_NAMES, STAGES, getStage } from '../config/matchConfig.js'
import { getLoadout, movementWithArmor } from '../progression/GearCatalog.js'
import { backdrop, button, COLORS, label, panel } from '../ui/ArcadeUI.js'

const SELECT_KEYS = {
  KeyA: [0, -1], KeyD: [0, 1],
  ArrowLeft: [1, -1], ArrowRight: [1, 1],
}
const PREVIEW_SCALE = 1.2
const PREVIEW = { left: 262, top: 228, width: 256, height: 289, floor: 489, padding: 12 }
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
    this.slots = [0, 1].map((side) => {
      const previous = CHARACTERS.findIndex(({ id }) => id === fighters?.[side])
      return { index: previous === -1 ? side % CHARACTERS.length : previous, locked: Boolean(locked?.[side]) }
    })
    this.previewTick = 0
  }

  create() {
    this.stageImage = backdrop(this, this.stage, 0.77)
    label(this, 56, 44, 'CHOOSE YOUR FIGHTERS', { size: 52, retro: true })
    label(this, 1224, 61, MODE_NAMES[this.mode], { size: 22, origin: [1, 0], spacing: 1 })

    this.slots.forEach((slot, side) => this.buildSlot(slot, side))
    button(this, 56, 616, 140, 50, 'BACK', () => this.scene.start('Menu'), { align: 'center' })
    button(this, 211, 616, 110, 50, 'ARMORY', () => this.openArmory(), { align: 'center', size: 20 })
    this.stageButton = button(this, 336, 616, 540, 50, '', () => this.cycleStage(), { align: 'center', arrow: true })
    this.startButton = button(this, 965, 616, 259, 50, 'START MATCH', () => this.startMatch(), { primary: true, arrow: true })
    label(this, 56, 684, 'P1  A / D  CHOOSE   F  LOCK', { size: 14, mono: true, color: COLORS.muted })
    label(this, 607, 684, 'B  ARMORY   V  STAGE   ENTER  START', { size: 14, mono: true, color: COLORS.muted, origin: [0.5, 0] })
    label(this, 1224, 684, 'P2  ← / →  CHOOSE   K  LOCK', { size: 14, mono: true, color: COLORS.muted, origin: [1, 0] })

    this.refreshStage()
    this.refreshSlots()
    listenKeys(this, (code) => this.handleKey(code))
  }

  buildSlot(slot, side) {
    const x = side ? 678 : 56
    const accent = side ? COLORS.teal : COLORS.red
    const cpu = side === 1 && this.mode === 'cpu'
    const seatName = cpu ? `COMPUTER / ${this.registry.get('settings').difficulty.toUpperCase()}` : `PLAYER ${side + 1}`
    slot.panel = panel(this, x, 153, 546, 425, 0.94)
    this.add.rectangle(x, 153, 546, 3, accent).setOrigin(0)
    slot.previewCenterX = x + PREVIEW.left + PREVIEW.width / 2
    this.add.rectangle(x + PREVIEW.left, PREVIEW.top, PREVIEW.width, PREVIEW.height, 0x33384b, 0.8).setOrigin(0)
    this.add.ellipse(slot.previewCenterX, PREVIEW.floor + 1, 164, 22, 0x080c16, 0.75)
    label(this, x + 23, 184, seatName, { size: 16, mono: true, color: side ? '#83e6dc' : '#ff8c7f', spacing: 1 })

    const character = CHARACTERS[slot.index]
    slot.sprite = createFighterSprite(this, character, slot.previewCenterX, PREVIEW.floor, side ? -1 : 1, PREVIEW_SCALE, FIGHTER_PREVIEWS)
    slot.name = label(this, x + 23, 250, '', { size: 47, spacing: 0.5 })
    slot.stance = label(this, x + 23, 311, '', { size: 14, mono: true, color: COLORS.muted })
    slot.loadout = label(this, x + 23, 476, '', { size: 13, mono: true, color: '#ffd893' })
    slot.stats = ['HEALTH', 'SPEED', 'KICK DAMAGE'].map((stat, index) => {
      const y = 365 + index * 39
      label(this, x + 23, y, stat, { size: 15, mono: true, color: COLORS.muted })
      return label(this, x + 228, y - 3, '', { size: 19, mono: true, origin: [1, 0] })
    })
    slot.previous = button(this, x + 416, 171, 46, 42, '‹', () => this.cycleFighter(side, -1), { align: 'center', size: 31 })
    slot.next = button(this, x + 471, 171, 46, 42, '›', () => this.cycleFighter(side, 1), { align: 'center', size: 31 })
    slot.lock = button(this, x + 23, 518, 230, 43, 'LOCK FIGHTER', () => this.toggleLock(side), { arrow: true })
    slot.accent = accent
  }

  handleKey(code) {
    const choice = SELECT_KEYS[code]
    if (choice) this.cycleFighter(...choice)
    if (code === 'KeyF') this.toggleLock(0)
    if (code === 'KeyK') this.toggleLock(1)
    if (code === 'KeyV') this.cycleStage()
    if (code === 'KeyB') this.openArmory()
    if (code === 'Enter') this.startMatch()
    if (code === 'Escape') this.scene.start('Menu')
  }

  cycleFighter(side, amount) {
    const slot = this.slots[side]
    if (slot.locked) return
    slot.index = (slot.index + amount + CHARACTERS.length) % CHARACTERS.length
    this.refreshSlots()
  }

  toggleLock(side) {
    this.slots[side].locked = !this.slots[side].locked
    this.refreshSlots()
  }

  refreshSlots() {
    const profile = this.registry.get('profile')
    for (const [side, slot] of this.slots.entries()) {
      const character = CHARACTERS[slot.index]
      const { weapon, armor } = getLoadout(profile, side, this.mode)
      this.fitPreview(slot, character)
      slot.name.setText(character.name)
      slot.stance.setText(character.stance)
      slot.loadout.setText([weapon?.name, armor?.name].filter(Boolean).join('\n').toUpperCase())
      const values = [character.health, movementWithArmor(character.speed, armor), character.attacks.kick.damage]
      slot.stats.forEach((text, index) => text.setText(values[index]))
      slot.lock.setText(slot.locked ? 'UNLOCK FIGHTER' : 'LOCK FIGHTER')
      slot.lock.setSelected(slot.locked)
      slot.panel.setStrokeStyle(1, slot.locked ? slot.accent : COLORS.edge)
      slot.previous.setEnabled(!slot.locked)
      slot.next.setEnabled(!slot.locked)
    }
    this.startButton.setEnabled(this.slots.every(({ locked }) => locked))
  }

  fitPreview(slot, character) {
    const sheet = character.sheet
    const { clips, origin, frameWidth, frameHeight } = sheet
    const { left, top, right, bottom } = getIdleBounds(this.textures.get(FIGHTER_PREVIEWS), character)
    const foot = frameHeight * origin[1]
    const scale = Math.min(
      sheet.scale * PREVIEW_SCALE,
      (PREVIEW.width - 2 * PREVIEW.padding) / (right - left),
      (PREVIEW.floor - PREVIEW.top - PREVIEW.padding) / Math.max(1, foot - top),
      (PREVIEW.top + PREVIEW.height - PREVIEW.floor - PREVIEW.padding) / Math.max(1, bottom - foot),
    )
    const middle = (left + right) / 2
    const visibleOffset = (slot.sprite.flipX ? frameWidth - middle : middle) - frameWidth * origin[0]

    slot.sprite.setFrame(`${character.id}/${clips.idle.frames[0]}`).setOrigin(...origin).setScale(scale)
      .setPosition(slot.previewCenterX - visibleOffset * scale, PREVIEW.floor)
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
    if (!this.slots.every(({ locked }) => locked)) return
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
    this.slots.forEach((slot, side) => poseSprite(slot.sprite, CHARACTERS[slot.index], {
      key: 'idle', tick: this.previewTick + side * 9,
    }))
  }
}
