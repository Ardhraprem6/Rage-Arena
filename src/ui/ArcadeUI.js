import { VIEW } from '../config/matchConfig.js'

export const COLORS = {
  red: 0xff675a,
  teal: 0x65dfd2,
  white: '#f7eade',
  muted: '#b6adbd',
  ink: 0x0b101c,
  edge: 0x514253,
}

export function label(scene, x, y, text, options = {}) {
  const { size = 20, color = COLORS.white, mono = false, retro = false, origin = [0, 0], spacing = 0 } = options
  const fontFamily = retro ? 'Workbench, Impact, sans-serif'
    : mono ? 'IBM Plex Mono, Consolas, monospace' : 'Barlow Condensed, Impact, Arial Narrow, sans-serif'
  return scene.add.text(x, y, text, { fontFamily, fontSize: size, color, align: 'center' })
    .setOrigin(...origin).setLetterSpacing(spacing)
}

export function backdrop(scene, stage, shade = 0) {
  const image = scene.add.image(0, 0, stage.id).setOrigin(0).setDisplaySize(VIEW.width, VIEW.height)
  if (shade) scene.add.rectangle(0, 0, VIEW.width, VIEW.height, COLORS.ink, shade).setOrigin(0)
  return image
}

export function panel(scene, x, y, width, height, alpha = 0.95) {
  return scene.add.rectangle(x, y, width, height, COLORS.ink, alpha).setOrigin(0).setStrokeStyle(1, COLORS.edge)
}

export function button(scene, x, y, width, height, text, action, options = {}) {
  const { primary = false, align = 'left', enabled = true, size = 23, arrow = false } = options
  const fill = panel(scene, 0, 0, width, height)
  const stripe = scene.add.rectangle(0, 4, 3, height - 8, COLORS.red).setOrigin(0)
  const centered = align === 'center'
  const title = label(scene, centered ? width / 2 : 17, height / 2, text, {
    size, origin: [centered ? 0.5 : 0, 0.5], spacing: 1,
  })
  const children = [fill, stripe, title]
  if (arrow) children.push(label(scene, width - 19, height / 2, '›', { size: 34, origin: [1, 0.5] }))
  const root = scene.add.container(x, y, children)
  let active = enabled
  let isPrimary = primary
  let selected = false
  let hovered = false

  function refresh() {
    const focused = selected || hovered
    fill.setFillStyle(isPrimary ? (focused ? 0xf77462 : 0xdf4b4d) : (focused ? 0x2a2637 : 0x141725))
    fill.setStrokeStyle(1, focused ? COLORS.red : isPrimary ? 0xf77462 : COLORS.edge)
    title.setColor(isPrimary ? '#180f1a' : COLORS.white)
    stripe.setVisible(!isPrimary && focused)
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

