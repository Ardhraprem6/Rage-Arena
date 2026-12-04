import { VIEW } from '../config/matchConfig.js'

export const COLORS = {
  red: 0xd93829,
  crimson: 0xe64833,
  gold: 0xe8b85c,
  teal: 0x4fc4b4,
  white: '#f5ebd6',
  muted: '#bca89f',
  ink: 0x130c12,
  edge: 0x6f4e45,
}

export function label(scene, x, y, text, options = {}) {
  const {
    size = 20, color = COLORS.white, mono = false, retro = false,
    origin = [0, 0], spacing = 0, wrapWidth = 0,
  } = options
  const fontFamily = retro ? 'Trade Winds, Impact, sans-serif'
    : mono ? 'IBM Plex Mono, Consolas, monospace' : 'Barlow Condensed, Impact, Arial Narrow, sans-serif'
  const style = { fontFamily, fontSize: size, color, align: origin[0] === 0.5 ? 'center' : 'left' }
  if (wrapWidth > 0) style.wordWrap = { width: wrapWidth, useAdvancedWrap: true }
  return scene.add.text(x, y, text, style).setOrigin(...origin).setLetterSpacing(spacing)
}

export function backdrop(scene, stage, shade = 0) {
  const image = scene.add.image(0, 0, stage.id).setOrigin(0).setDisplaySize(VIEW.width, VIEW.height)
  if (shade) scene.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x0b070c, shade).setOrigin(0)
  return image
}

export function panel(scene, x, y, width, height, alpha = 0.95) {
  return scene.add.rectangle(x, y, width, height, COLORS.ink, alpha).setOrigin(0).setStrokeStyle(1, COLORS.edge)
}

export function button(scene, x, y, width, height, text, action, options = {}) {
  const { primary = false, align = 'left', enabled = true, size = 22, arrow = false } = options
  const fill = panel(scene, 0, 0, width, height)
  const innerFrame = scene.add.rectangle(3, 3, width - 6, height - 6, 0x000000, 0).setOrigin(0)
    .setStrokeStyle(1, COLORS.gold, 0.25)
  const stripe = scene.add.rectangle(0, 4, 4, height - 8, COLORS.gold).setOrigin(0)
  const centered = align === 'center'
  const textX = centered ? (arrow ? (width - 18) / 2 : width / 2) : 16
  const title = label(scene, textX, height / 2, text, {
    size, origin: [centered ? 0.5 : 0, 0.5], spacing: 1,
  })
  const children = [fill, innerFrame, stripe, title]
  let arrowShape = null
  if (arrow) {
    const ax = width - 16
    const ay = height / 2
    arrowShape = scene.add.triangle(ax, ay, -5, -6, 6, 0, -5, 6, COLORS.gold).setOrigin(0.5)
    children.push(arrowShape)
  }
  const root = scene.add.container(x, y, children)
  let active = enabled
  let isPrimary = primary
  let selected = false
  let hovered = false

  function refresh() {
    const focused = selected || hovered
    fill.setFillStyle(isPrimary ? (focused ? 0xe64833 : 0xc93124) : (focused ? 0x291a20 : 0x181018))
    fill.setStrokeStyle(1, focused ? COLORS.gold : isPrimary ? COLORS.gold : COLORS.edge)
    innerFrame.setStrokeStyle(1, COLORS.gold, isPrimary ? 0.55 : focused ? 0.45 : 0.2)
    title.setColor(isPrimary ? '#fff5df' : COLORS.white)
    stripe.setVisible(isPrimary || focused).setFillStyle(isPrimary ? COLORS.gold : COLORS.red)
    if (arrowShape) arrowShape.setFillStyle(isPrimary || focused ? 0xfff0c8 : COLORS.gold)
    root.setAlpha(active ? 1 : 0.44)
  }

  function activate() {
    if (active) action()
  }

  fill.on('pointerover', () => { hovered = true; refresh() })
  fill.on('pointerout', () => { hovered = false; refresh() })
  fill.on('pointerup', activate)

  const control = {
    root,
    activate,
    setText(text) { title.setText(text) },
    setPrimary(value) { isPrimary = Boolean(value); refresh() },
    setSelected(value) { selected = value; refresh() },
    setEnabled(value) {
      active = value
      if (active) fill.setInteractive({ useHandCursor: true })
      else {
        hovered = false
        fill.disableInteractive()
      }
      refresh()
    },
  }
  control.setEnabled(enabled)
  return control
}

export function focusMenu(buttons) {
  let selected = 0
  buttons[selected].setSelected(true)
  return {
    move(delta) {
      buttons[selected].setSelected(false)
      selected = (selected + delta + buttons.length) % buttons.length
      buttons[selected].setSelected(true)
    },
    activate() { buttons[selected].activate() },
    get index() { return selected },
  }
}
