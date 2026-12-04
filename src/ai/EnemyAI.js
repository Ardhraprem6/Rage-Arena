import { NEUTRAL } from '../characters/Fighter.js'
import { FIGHTER_SCALE } from '../config/matchConfig.js'

const PROFILES = {
  easy: { reaction: 21, guard: 0.26, aggression: 0.52, jump: 0.08, spacing: 13 },
  normal: { reaction: 12, guard: 0.56, aggression: 0.74, jump: 0.15, spacing: 8 },
  hard: { reaction: 6, guard: 0.77, aggression: 0.86, jump: 0.22, spacing: 4 },
}

export const DIFFICULTIES = Object.keys(PROFILES)

function reach(move, target) {
  return (move.hitbox.offset + move.hitbox.reach) * FIGHTER_SCALE + target.body.width / 2
}

export class EnemyAI {
  constructor(difficulty, random = Math.random) {
    this.profile = PROFILES[difficulty] ?? PROFILES.normal
    this.random = random
    this.reset()
  }

  reset() {
    this.wait = this.profile.reaction
    this.held = NEUTRAL
  }

  read(self, opponent) {
    if (this.wait-- > 0) return this.held

    this.wait = this.profile.reaction + Math.floor(this.random() * 5)
    const decision = this.decide(self, opponent)
    // Movement and guard are held until the next decision. Actions are taps.
    this.held = { ...NEUTRAL, move: decision.move, block: decision.block }
    return decision
  }

  decide(self, opponent) {
    if (self.attack.current || self.stun || self.rageStartup || self.knockedOut) return NEUTRAL

    const { profile, random } = this
    const dx = opponent.x - self.x
    const distance = Math.abs(dx)
    const direction = Math.sign(dx)
    const enemyAttack = opponent.attack.current
    if (self.grounded && enemyAttack && !enemyAttack.move.throw && enemyAttack.facing === -direction
      && enemyAttack.tick < enemyAttack.move.startup + enemyAttack.move.active
      && distance < reach(enemyAttack.move, self) + 15 && random() < profile.guard) {
      return { ...NEUTRAL, block: true }
    }
    if (self.grounded && self.rageReady) return { ...NEUTRAL, power: true }

    const { punch, kick } = self.config.attacks
    const punchReach = reach(punch, opponent) - profile.spacing
    const kickReach = reach(kick, opponent) - profile.spacing
    const jump = self.grounded && distance > kickReach + 70 && random() < profile.jump
    if (distance > Math.max(punchReach, kickReach)) return { ...NEUTRAL, move: direction, jump }

    if (opponent.y < self.y - self.body.height * 0.7) return { ...NEUTRAL, move: -direction }
    if (random() < profile.aggression) {
      const useKick = (punch.throw && (!self.grounded || !opponent.grounded))
        || distance > punchReach || (distance <= kickReach && random() < 0.39)
      return { ...NEUTRAL, attack: useKick ? 'kick' : 'punch' }
    }
    return { ...NEUTRAL, move: random() < 0.45 ? -direction : direction }
  }
}
