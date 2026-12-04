import { strikeBox } from './Hitbox.js'

export class AttackSystem {
  constructor(moves) {
    this.moves = moves
    this.current = null
  }

  start(name, facing) {
    const move = this.moves[name]
    if (!move || this.current) return false

    this.current = { name, move, facing, tick: 0, targets: new Set() }
    return true
  }

  advance() {
    if (!this.current) return

    const { move } = this.current
    if (++this.current.tick >= move.startup + move.active + move.recovery) this.cancel()
  }

  cancel() {
    this.current = null
  }

  get pose() {
    const { name, move, tick } = this.current
    const action = move.throw ? 'throw' : name
    if (tick < move.startup) return { key: `${action}-startup`, tick, duration: move.startup }
    const activeTick = tick - move.startup
    if (activeTick < move.active) {
      return { key: move.throw ? 'throw-grab' : `${name}-active`, tick: activeTick, duration: move.active }
    }
    return { key: `${action}-recovery`, tick: activeTick - move.active, duration: move.recovery }
  }

  getHitbox(fighter, target) {
    if (!this.current) return null

    const { move, tick, facing, targets } = this.current
    if (tick < move.startup || tick >= move.startup + move.active || targets.has(target)) return null
    return strikeBox(fighter, facing, move.hitbox)
  }

  registerHit(target) {
    this.current.targets.add(target)
  }
}
