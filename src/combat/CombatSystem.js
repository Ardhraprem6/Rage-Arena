import { FIGHTER_SCALE, RAGE } from '../config/matchConfig.js'
import { hurtbox, overlaps } from './Hitbox.js'

const lerp = (start, end, progress) => start + (end - start) * progress

export class CombatSystem {
  constructor(fighters) {
    this.fighters = fighters
    this.reset()
  }

  reset() {
    this.throwSequence = null
    for (const fighter of this.fighters) fighter.throwPose = null
  }

  step(commands, enabled = true) {
    if (this.throwSequence) return this.advanceThrow()

    const [first, second] = this.fighters
    const firstWasLeft = first.x <= second.x
    first.face(second)
    second.face(first)
    first.step(commands[0])
    second.step(commands[1])

    if (!first.knockedOut && !second.knockedOut && overlaps(hurtbox(first), hurtbox(second))) {
      const [left, right] = firstWasLeft ? [first, second] : [second, first]
      const separation = (left.body.width + right.body.width) / 2
      const midX = (left.x + right.x) / 2
      left.x = Math.max(left.minX, Math.min(right.maxX - separation, midX - separation / 2))
      right.x = left.x + separation
    }

    if (!enabled) return []

    // Collect both connections before applying damage so simultaneous hits can trade.
    const connections = [this.detect(first, second), this.detect(second, first)].filter(Boolean)
    const impacts = connections.filter(({ move }) => !move.throw)
    const throws = connections.filter(({ move }) => move.throw)
    for (const { attacker, defender } of throws) attacker.attack.registerHit(defender)
    for (const { attacker, defender, blocked } of impacts) {
      attacker.attack.registerHit(defender)
      if (!blocked) attacker.chargeRage()
    }
    for (const { defender, move, direction, blocked, damage, attackName } of impacts) {
      defender.receiveStrike(move, direction, blocked, damage, attackName)
    }
    if (throws.length === 1 && throws[0].attacker.attack.current) this.startThrow(throws[0])
    return impacts
  }

  startThrow(impact) {
    const { attacker, defender, direction } = impact
    defender.stopActions()
    defender.facing = -direction
    defender.grounded = false
    attacker.pushSpeed = 0
    this.throwSequence = {
      impact, tick: 0, startX: attacker.x, initialGap: Math.abs(defender.x - attacker.x) / FIGHTER_SCALE,
    }
    this.positionThrow()
  }

  positionThrow() {
    const { impact, tick, startX, initialGap } = this.throwSequence
    const { attacker, defender, direction, move } = impact
    const { motion, frameTicks } = move.throw
    const index = Math.floor(tick / frameTicks)
    const frame = motion[index]
    const next = motion[index + 1] ?? frame
    const progress = (tick % frameTicks) / frameTicks
    const stride = lerp(frame.step, next.step, progress) * FIGHTER_SCALE
    const gap = lerp(frame.gap ?? initialGap, next.gap ?? initialGap, progress) * FIGHTER_SCALE
    attacker.x = startX + direction * stride
    attacker.clampX()
    defender.x = attacker.x + direction * gap
    defender.clampX()
    defender.y = defender.bounds.floor - lerp(frame.rise, next.rise, progress) * FIGHTER_SCALE
    defender.throwPose = { key: frame.pose, tick: frame.tick, angle: direction * lerp(frame.turn, next.turn, progress) }
    attacker.throwPose = { key: 'throw-slam', tick: index }
  }

  advanceThrow() {
    const sequence = this.throwSequence
    const { attacker, defender, move, direction, damage } = sequence.impact
    const { motion, frameTicks } = move.throw
    if (++sequence.tick < motion.length * frameTicks) {
      this.positionThrow()
      return []
    }

    this.reset()
    attacker.attack.current.tick = move.startup + move.active
    attacker.chargeRage()
    defender.receiveStrike(move, direction, false, damage, 'throw')
    return [{ ...sequence.impact, attackName: 'throw', x: defender.x, y: defender.y - 12 }]
  }

  detect(attacker, defender) {
    if (attacker.knockedOut || defender.knockedOut || defender.knockdown > 0) return null

    const box = attacker.attack.getHitbox(attacker, defender)
    const target = hurtbox(defender)
    if (!box || !overlaps(box, target)) return null

    const { move, facing, name } = attacker.attack.current
    if (move.throw && (!attacker.grounded || !defender.grounded)) return null
    const powered = attacker.rageActive
    const multiplier = powered ? RAGE.damageMultiplier : 1
    const resistance = (defender.armor?.resistance ?? 0) / 100
    return {
      attacker,
      defender,
      move,
      attackName: name,
      damage: Math.round(move.damage * multiplier * (1 - resistance)),
      powered,
      weapon: name === 'weapon' ? attacker.weapon : null,
      direction: facing,
      blocked: !move.throw && defender.blocking && (attacker.x - defender.x) * defender.facing > 0,
      x: (Math.max(box.x, target.x) + Math.min(box.x + box.width, target.x + target.width)) / 2,
      y: (Math.max(box.y, target.y) + Math.min(box.y + box.height, target.y + target.height)) / 2,
    }
  }
}
