import { MATCH, RAGE } from '../config/matchConfig.js'
import { AttackSystem } from '../combat/AttackSystem.js'
import { movementWithArmor } from '../progression/GearCatalog.js'

const STEP_SECONDS = MATCH.stepMs / 1000
const PUSH_DECELERATION = 1540
const INPUT_BUFFER_FRAMES = 6
const LANDING_FRAMES = 5

export const NEUTRAL = { move: 0, block: false, jump: false, attack: null, power: false }

export class Fighter {
  constructor(config, bounds, { weapon = null, armor = null } = {}) {
    this.config = config
    this.bounds = bounds
    this.weapon = weapon
    this.armor = armor
    this.speed = movementWithArmor(config.speed, armor)
    this.jumpGravity = config.jumpGravity ?? MATCH.gravity
    this.attack = new AttackSystem(weapon ? { ...config.attacks, weapon: weapon.move } : config.attacks)
    this.rageCharge = 0
    this.reset(bounds.left + config.body.width / 2, 1)
  }

  get knockedOut() { return this.health === 0 }
  get rageReady() { return this.rageCharge >= RAGE.hitsToCharge }
  get rageActive() { return this.rageFrames > 0 }
  get minX() { return this.bounds.left + this.config.body.width / 2 }
  get maxX() { return this.bounds.right - this.config.body.width / 2 }
  get pose() {
    if (this.attack.current) return this.attack.pose
    if (this.state === 'walk') return { key: 'walk', tick: this.strideTick }
    if (this.state === 'land') return { key: 'land', tick: LANDING_FRAMES - this.landing, duration: LANDING_FRAMES }
    if (this.state === 'jump') {
      const { jumpSpeed } = this.config
      return { key: 'jump', tick: this.verticalSpeed + jumpSpeed, duration: 2 * jumpSpeed }
    }
    return { key: this.state, tick: this.stateTick }
  }

  reset(x, facing) {
    this.x = x
    this.y = this.bounds.floor
    this.facing = facing
    this.grounded = true
    this.health = this.config.health
    this.verticalSpeed = 0
    this.airSpeed = 0
    this.strideTick = 0
    this.pushSpeed = 0
    this.stun = 0
    this.rageFrames = 0
    this.state = 'idle'
    this.stateTick = 0
    this.stopActions()
  }

  stopActions() {
    this.blocking = false
    this.walkSpeed = 0
    this.landing = 0
    this.jumpBuffer = 0
    this.attackBuffer = null
    this.rageBuffer = 0
    this.rageStartup = 0
    this.attack.cancel()
  }

  face(other) {
    if (this.attack.current || this.stun || this.rageStartup || this.knockedOut || this.x === other.x) return
    this.facing = Math.sign(other.x - this.x)
  }

  step(command = NEUTRAL) {
    this.attack.advance()
    const stunned = this.stun > 0
    if (stunned) this.stun -= 1
    if (this.rageActive) this.rageFrames -= 1
    if (this.rageStartup > 0) this.rageStartup -= 1
    if (this.landing > 0) this.landing -= 1

    this.jumpBuffer = command.jump ? INPUT_BUFFER_FRAMES : Math.max(0, this.jumpBuffer - 1)
    if (command.attack) this.attackBuffer = { name: command.attack, frames: INPUT_BUFFER_FRAMES }
    else if (this.attackBuffer && --this.attackBuffer.frames === 0) this.attackBuffer = null

    this.rageBuffer = command.power && this.rageReady ? RAGE.inputBufferFrames : Math.max(0, this.rageBuffer - 1)
    const canAct = !stunned && !this.knockedOut && !this.attack.current && !this.rageStartup
    this.blocking = this.grounded && (stunned ? this.blocking : canAct && command.block)
    if (canAct && !this.blocking) {
      if (this.grounded && this.rageBuffer && this.rageReady) this.activateRage()
      else this.startActions(command.move)
    }

    const canWalk = this.grounded && canAct && !this.blocking && !this.attack.current && !this.rageStartup
    if (canWalk) {
      const target = command.move * this.speed
      const difference = target - this.walkSpeed
      const increment = Math.min(Math.abs(difference), this.speed * (target ? 0.32 : 0.4))
      this.walkSpeed += Math.sign(difference) * increment
    } else this.walkSpeed = 0

    this.x += ((this.grounded ? this.walkSpeed : this.airSpeed) + this.pushSpeed) * STEP_SECONDS
    this.clampX()
    this.pushSpeed = Math.sign(this.pushSpeed) * Math.max(0, Math.abs(this.pushSpeed) - PUSH_DECELERATION * STEP_SECONDS)

    if (!this.grounded) {
      this.verticalSpeed += this.jumpGravity * STEP_SECONDS
      this.y = Math.min(this.bounds.floor, this.y + this.verticalSpeed * STEP_SECONDS)
      if (this.y === this.bounds.floor) {
        this.grounded = true
        this.verticalSpeed = 0
        this.airSpeed = 0
        this.landing = LANDING_FRAMES
      }
    }

    const state = this.knockedOut ? 'ko'
      : this.rageStartup ? 'rage'
      : this.blocking ? 'block'
      : stunned ? 'hit'
      : !this.grounded ? 'jump'
      : this.landing ? 'land'
      : this.walkSpeed ? 'walk' : 'idle'
    if (state === 'walk') this.strideTick += this.walkSpeed * this.facing / this.speed
    else if (state === 'idle') this.strideTick = 0
    this.stateTick = state === this.state ? this.stateTick + 1 : 0
    this.state = state
  }

  startActions(move) {
    if (this.grounded && this.jumpBuffer) {
      this.grounded = false
      this.verticalSpeed = -this.config.jumpSpeed
      this.airSpeed = move * this.speed * this.config.airTravel
      this.jumpBuffer = 0
    }
    if (this.attackBuffer && this.attack.start(this.attackBuffer.name, this.facing)) this.attackBuffer = null
  }

  chargeRage() {
    if (!this.rageActive) this.rageCharge = Math.min(this.rageCharge + 1, RAGE.hitsToCharge)
  }

  activateRage() {
    this.rageCharge = 0
    this.rageBuffer = 0
    this.rageFrames = RAGE.durationFrames
    this.rageStartup = RAGE.startupFrames
    this.jumpBuffer = 0
    this.attackBuffer = null
  }

  clampX() {
    this.x = Math.max(this.minX, Math.min(this.maxX, this.x))
  }

  receiveStrike(move, direction, blocked, damage = move.damage) {
    this.attack.cancel()
    this.rageStartup = 0
    this.blocking = blocked
    this.airSpeed = 0
    this.walkSpeed = 0
    this.landing = 0
    this.pushSpeed = move.knockback * direction * (blocked ? 0.52 : 1)
    this.stun = blocked ? move.blockstun : move.hitstun
    if (!blocked) this.health = Math.max(0, this.health - damage)
    this.state = this.knockedOut ? 'ko' : blocked ? 'block' : 'hit'
    this.stateTick = 0
  }
}
