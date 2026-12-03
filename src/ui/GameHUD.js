import { MATCH, SIM_FPS, VIEW } from '../config/matchConfig.js'
import { RAGE_KEYS, WEAPON_KEYS } from '../config/controls.js'
import { button, COLORS, focusMenu, label, panel } from './ArcadeUI.js'
import { HealthBar } from './HealthBar.js'
import { RageMeter } from './RageMeter.js'

export class GameHUD {
  constructor(scene, fighters, stage, mode, pause) {
    this.scene = scene
    const top = scene.add.rectangle(0, 0, VIEW.width, 128, 0x0e080d, 0.90).setOrigin(0)
    const topLine = scene.add.rectangle(0, 128, VIEW.width, 2, COLORS.gold, 0.35).setOrigin(0)
    const bottom = scene.add.rectangle(0, 648, VIEW.width, 72, 0x0e080d, 0.90).setOrigin(0)
    const bottomLine = scene.add.rectangle(0, 648, VIEW.width, 1, COLORS.gold, 0.3).setOrigin(0)
    this.bars = [
      new HealthBar(scene, 52, 66, 476, 22, COLORS.red),
      new HealthBar(scene, 752, 66, 476, 22, COLORS.teal, true),
    ]
    this.rageMeters = [
      new RageMeter(scene, 294, 107, COLORS.red, RAGE_KEYS[0]),
      new RageMeter(scene, 752, 107, COLORS.teal, mode === 'cpu' ? null : RAGE_KEYS[1]),
    ]
    this.timer = label(scene, 640, 15, '', { size: 64, retro: true, origin: [0.5, 0] })
    this.round = label(scene, 640, 86, '', { size: 15, mono: true, origin: [0.5, 0], spacing: 1 })
    this.markers = [0, 1].map((side) => Array.from({ length: MATCH.roundsToWin }, (_, index) => {
      const x = side === 0 ? 57 + index * 20 : 1223 - index * 20
      return scene.add.rectangle(x, 102, 9, 9, 0x37262d).setAngle(45).setStrokeStyle(1, 0x705147)
    }))
    const pauseButton = button(scene, 1094, 662, 134, 38, 'ESC  PAUSE', pause, { size: 17, align: 'center' })
    this.pauseButton = pauseButton
    const weaponHints = fighters.flatMap(({ weapon }, side) => weapon ? [
      label(scene, side === 0 ? 444 : 844, 672, `[${WEAPON_KEYS[side]}] ${weapon.name.toUpperCase()}`, {
        size: 14, mono: true, color: '#e8b85c', origin: [0.5, 0],
      }),
    ] : [])
    scene.add.container(0, 0, [
      top, topLine, bottom, bottomLine, ...this.bars.map(({ root }) => root), this.timer, this.round, ...this.markers.flat(),
      ...this.rageMeters.map(({ root }) => root),
      label(scene, 52, 25, fighters[0].config.name, { size: 28, spacing: 1 }),
      label(scene, 1228, 25, fighters[1].config.name, { size: 28, origin: [1, 0], spacing: 1 }),
      label(scene, 528, 39, 'P1', { size: 15, mono: true, color: '#f26d5b', origin: [1, 0] }),
      label(scene, 752, 39, mode === 'cpu' ? 'CPU' : 'P2', { size: 15, mono: true, color: '#6fd4c4' }),
      label(scene, 52, 672, stage.name, { size: 18, spacing: 1 }),
      ...weaponHints,
      pauseButton.root,
    ]).setDepth(30)

    this.announcement = scene.add.container(0, 0, [
      scene.add.rectangle(640, 341, 560, 138, 0x110a10, 0.93).setStrokeStyle(2, COLORS.gold, 0.85),
    ]).setDepth(35).setVisible(false)
    this.announcementTitle = label(scene, 640, 321, '', { size: 52, retro: true, origin: [0.5, 0.5], spacing: 2, wrapWidth: 520 })
    this.announcementSubtitle = label(scene, 640, 386, '', { size: 15, mono: true, color: '#e8b85c', origin: [0.5, 0.5], spacing: 1, wrapWidth: 510 })
    this.announcement.add([this.announcementTitle, this.announcementSubtitle])
    this.pauseLayer = null
  }

  resetRound() {
    this.bars.forEach((bar) => bar.reset())
  }

  sync(fighters, framesRemaining, round, wins, frames = 0) {
    this.bars.forEach((bar, index) => bar.update(fighters[index].health / fighters[index].config.health, frames))
    this.rageMeters.forEach((meter, index) => meter.sync(fighters[index]))
    const seconds = Math.ceil(framesRemaining / SIM_FPS)
    this.timer.setText(String(seconds).padStart(2, '0')).setColor(seconds <= 10 ? '#ff8b76' : COLORS.white)
    this.round.setText(`ROUND ${round}`)
    this.markers.forEach((markers, side) => markers.forEach((marker, index) => {
      marker.setFillStyle(index < wins[side] ? (side ? COLORS.teal : COLORS.red) : 0x37262d)
    }))
  }

  announce(title, detail = '') {
    this.announcementTitle.setText(title).setY(detail ? 323 : 340)
    this.announcementSubtitle.setText(detail)
    this.announcement.setVisible(true)
  }

  clearAnnouncement() {
    this.announcement.setVisible(false)
  }

  showPause({ resume, changeFighters, quit }) {
    const scene = this.scene
    const cover = scene.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x05060e, 0.8).setOrigin(0).setInteractive()
    const window = panel(scene, 400, 156, 480, 408, 1)
    const heading = label(scene, 640, 192, 'PAUSED', { size: 61, origin: [0.5, 0], spacing: 2 })
    const controls = [
      button(scene, 450, 291, 380, 56, 'RESUME', resume, { primary: true, size: 29, arrow: true }),
      button(scene, 450, 357, 380, 49, 'CHANGE FIGHTERS', changeFighters, { arrow: true }),
      button(scene, 450, 416, 380, 49, 'MAIN MENU', quit, { arrow: true }),
    ]
    const hint = label(scene, 640, 510, 'ESC  RESUME', { size: 14, mono: true, color: COLORS.muted, origin: [0.5, 0] })
    this.pauseLayer = scene.add.container(0, 0, [cover, window, heading, ...controls.map(({ root }) => root), hint]).setDepth(50)
    this.pauseButton.setEnabled(false)
    return focusMenu(controls)
  }

  hidePause() {
    this.pauseLayer.destroy()
    this.pauseLayer = null
    this.pauseButton.setEnabled(true)
  }
}
