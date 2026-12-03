const BINDINGS = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', power: 'KeyH', weapon: 'KeyJ' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'KeyK', kick: 'KeyL', power: 'KeyO', weapon: 'KeyP' },
]

export const RAGE_KEYS = ['H', 'O']
export const WEAPON_KEYS = ['J', 'P']

export const CONTROL_ROWS = [
  ['Move', 'A / D', '← / →'],
  ['Jump', 'W', '↑'],
  ['Block', 'S', '↓'],
  ['Punch', 'F', 'K'],
  ['Kick', 'G', 'L'],
  ['Activate Rage', ...RAGE_KEYS],
  ['Weapon strike', ...WEAPON_KEYS],
]

export function listenKeys(scene, onDown, onUp) {
  const down = (event) => {
    if (!event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey) onDown(event.code)
  }
  const up = (event) => onUp?.(event.code)
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  scene.events.once('shutdown', () => {
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
  })
}

export class FighterControls {
  constructor(side) {
    this.keys = BINDINGS[side]
    this.held = new Set()
    this.reset()
  }

  press(code, canAct) {
    this.held.add(code)
    if (!canAct) return

    if (code === this.keys.jump) this.jump = true
    if (code === this.keys.punch) this.attack = 'punch'
    if (code === this.keys.kick) this.attack = 'kick'
    if (code === this.keys.power) this.power = true
    if (code === this.keys.weapon) this.attack = 'weapon'
  }

  release(code) {
    this.held.delete(code)
  }

  read() {
    // Preserve short taps between simulation ticks and through hit stop.
    const command = {
      move: Number(this.held.has(this.keys.right)) - Number(this.held.has(this.keys.left)),
      block: this.held.has(this.keys.block),
      jump: this.jump,
      attack: this.attack,
      power: this.power,
    }
    this.jump = false
    this.attack = null
    this.power = false
    return command
  }

  reset() {
    this.held.clear()
    this.jump = false
    this.attack = null
    this.power = false
  }
}
