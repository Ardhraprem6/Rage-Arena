import { MATCH, SIM_FPS, VIEW } from '../config/matchConfig.js'
import { RAGE_KEYS, WEAPON_KEYS } from '../config/controls.js'
import { button, COLORS, focusMenu, label, panel } from './ArcadeUI.js'
import { HealthBar } from './HealthBar.js'
import { RageMeter } from './RageMeter.js'

export class GameHUD {
  constructor(scene, arenaLayer, fighters, stage, mode, pause) {
    this.scene = scene
    this.layer = scene.add.layer()
    this.camera = scene.cameras.add().ignore(arenaLayer)
    scene.cameras.main.ignore(this.layer)
    this.topBar = scene.add.rectangle(VIEW.width / 2, 0, VIEW.width, 110, 0x0e080d, 0.78).setOrigin(0.5, 0)
    this.bottomBar = scene.add.rectangle(VIEW.width / 2, 655, VIEW.width, 65, 0x0e080d, 0.78).setOrigin(0.5, 0)
    this.bars = [
      new HealthBar(scene, 52, 56, 476, 21, COLORS.red),
      new HealthBar(scene, 752, 56, 476, 21, COLORS.teal, true),
    ]
    this.rageMeters = [
      new RageMeter(scene, 294, 92, COLORS.red, RAGE_KEYS[0]),
      new RageMeter(scene, 752, 92, COLORS.teal, mode === 'cpu' ? null : RAGE_KEYS[1]),
    ]
    this.timer = label(scene, 640, 10, '', { size: 59, retro: true, origin: [0.5, 0] })
    this.round = label(scene, 640, 77, '', { size: 15, mono: true, origin: [0.5, 0], spacing: 1 })
    this.markers = [0, 1].map((side) => Array.from({ length: MATCH.roundsToWin }, (_, index) => {
      const x = side === 0 ? 57 + index * 20 : 1223 - index * 20
      return scene.add.rectangle(x, 91, 9, 9, 0x37262d).setAngle(45).setStrokeStyle(1, 0x705147)
    }))
    const pauseButton = button(scene, 1094, 662, 134, 38, 'ESC  PAUSE', pause, { size: 17, align: 'center' })
    this.pauseButton = pauseButton
    const weaponHints = fighters.flatMap(({ weapon }, side) => weapon ? [
      label(scene, side === 0 ? 444 : 844, 672, `[${WEAPON_KEYS[side]}] ${weapon.name.toUpperCase()}`, {
        size: 14, mono: true, color: '#e8b85c', origin: [0.5, 0],
      }),
    ] : [])
    this.top = scene.add.container(0, 0, [
      this.topBar, ...this.bars.map(({ root }) => root), this.timer, this.round, ...this.markers.flat(),
      ...this.rageMeters.map(({ root }) => root),
      label(scene, 52, 16, fighters[0].config.name, { size: 28, spacing: 1 }),
      label(scene, 1228, 16, fighters[1].config.name, { size: 28, origin: [1, 0], spacing: 1 }),
      label(scene, 528, 29, 'P1', { size: 15, mono: true, color: '#f26d5b', origin: [1, 0] }),
      label(scene, 752, 29, mode === 'cpu' ? 'CPU' : 'P2', { size: 15, mono: true, color: '#6fd4c4' }),
    ])
    this.bottom = scene.add.container(0, 0, [
      this.bottomBar,
      label(scene, 52, 672, stage.name, { size: 18, spacing: 1 }),
      ...weaponHints,
      pauseButton.root,
    ])

    this.announcement = scene.add.container(0, 0, [
      scene.add.rectangle(640, 244, 370, 108, 0x110a10, 0.91),
    ]).setDepth(35).setVisible(false)
    this.announcementTitle = label(scene, 640, 234, '', { size: 42, retro: true, origin: [0.5, 0.5], wrapWidth: 350 })
    this.announcementSubtitle = label(scene, 640, 276, '', { size: 13, mono: true, color: '#e8b85c', origin: [0.5, 0.5], wrapWidth: 350 })
    this.announcement.add([this.announcementTitle, this.announcementSubtitle])
    this.layer.add([this.top, this.bottom, this.announcement])
    this.pauseLayer = null
  }

  resize({ width, height }) {
    const zoom = Math.min(width / VIEW.width, height / VIEW.height)
    this.camera.setSize(width, height).setZoom(zoom).centerOn(VIEW.width / 2, VIEW.height / 2)
    const verticalInset = (height / zoom - VIEW.height) / 2
    this.top.setY(-verticalInset)
    this.bottom.setY(verticalInset)
    this.topBar.setDisplaySize(width / zoom, this.topBar.height)
    this.bottomBar.setDisplaySize(width / zoom, this.bottomBar.height)
    this.pauseCover?.setDisplaySize(width / zoom, height / zoom)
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
    this.announcementTitle.setText(title).setY(detail ? 234 : 244)
    this.announcementSubtitle.setText(detail)
    this.announcement.setVisible(true)
  }

  clearAnnouncement() {
    this.announcement.setVisible(false)
  }

  showPause({ resume, changeFighters, quit }) {
    const scene = this.scene
    this.pauseCover = scene.add.rectangle(VIEW.width / 2, VIEW.height / 2, VIEW.width, VIEW.height, 0x05060e, 0.8)
      .setDisplaySize(this.camera.displayWidth, this.camera.displayHeight).setInteractive()
    const window = panel(scene, 400, 156, 480, 408, 1)
    const heading = label(scene, 640, 192, 'PAUSED', { size: 61, origin: [0.5, 0], spacing: 2 })
    const controls = [
      button(scene, 450, 291, 380, 56, 'RESUME', resume, { primary: true, size: 29, arrow: true }),
      button(scene, 450, 357, 380, 49, 'CHANGE FIGHTERS', changeFighters, { arrow: true }),
      button(scene, 450, 416, 380, 49, 'MAIN MENU', quit, { arrow: true }),
    ]
    const hint = label(scene, 640, 510, 'ESC  RESUME', { size: 14, mono: true, color: COLORS.muted, origin: [0.5, 0] })
    this.pauseLayer = scene.add.container(0, 0, [this.pauseCover, window, heading, ...controls.map(({ root }) => root), hint]).setDepth(50)
    this.layer.add(this.pauseLayer)
    this.pauseButton.setEnabled(false)
    return focusMenu(controls)
  }

  hidePause() {
    this.pauseLayer.destroy()
    this.pauseLayer = null
    this.pauseCover = null
    this.pauseButton.setEnabled(true)
  }
}
