import { RAGE } from '../config/matchConfig.js'
import { hurtbox, overlaps } from './Hitbox.js'

export class CombatSystem {
  constructor(fighters) {
    this.fighters = fighters
  }

  step(commands, enabled = true) {
    const [first, second] = this.fighters
    const firstWasLeft = first.x <= second.x
    first.face(second)
    second.face(first)
    first.step(commands[0])
    second.step(commands[1])

    if (!first.knockedOut && !second.knockedOut && overlaps(hurtbox(first), hurtbox(second))) {
      const [left, right] = firstWasLeft ? [first, second] : [second, first]
      const separation = (left.config.body.width + right.config.body.width) / 2
      const midX = (left.x + right.x) / 2
      left.x = Math.max(left.minX, Math.min(right.maxX - separation, midX - separation / 2))
      right.x = left.x + separation
    }

    if (!enabled) return []

    // Collect both connections before applying damage so simultaneous hits can trade.
    const impacts = [this.detect(first, second), this.detect(second, first)].filter(Boolean)
    for (const { attacker, defender, blocked } of impacts) {
      attacker.attack.registerHit(defender)
      if (!blocked) attacker.chargeRage()
    }
    for (const { defender, move, direction, blocked, damage, attackName } of impacts) {
      defender.receiveStrike(move, direction, blocked, damage, attackName)
    }
    return impacts
  }

  detect(attacker, defender) {
    if (attacker.knockedOut || defender.knockedOut || defender.knockdown > 0) return null

    const box = attacker.attack.getHitbox(attacker, defender)
    const target = hurtbox(defender)
    if (!box || !overlaps(box, target)) return null

    const { move, facing, name } = attacker.attack.current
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
      blocked: defender.blocking && (attacker.x - defender.x) * defender.facing > 0,
      x: (Math.max(box.x, target.x) + Math.min(box.x + box.width, target.x + target.width)) / 2,
      y: (Math.max(box.y, target.y) + Math.min(box.y + box.height, target.y + target.height)) / 2,
    }
  }
}
