import { FIGHTER_SCALE, MATCH, RAGE } from '../config/matchConfig.js'
import { AttackSystem } from '../combat/AttackSystem.js'
import { movementWithArmor } from '../progression/GearCatalog.js'

const STEP_SECONDS = MATCH.stepMs / 1000
const PUSH_DECELERATION = 1540
const INPUT_BUFFER_FRAMES = 6
const LANDING_FRAMES = 5
const FIRST_STEP_FRAMES = 4
const GUARD_RELEASE_FRAMES = 4
const KNOCKDOWN_FRAMES = 44
const GETUP_FRAMES = 12

export const NEUTRAL = { move: 0, block: false, jump: false, attack: null, power: false }

export class Fighter {
  constructor(config, bounds, { weapon = null, armor = null } = {}) {
    this.config = config
    this.bounds = bounds
    this.body = { width: config.body.width * FIGHTER_SCALE, height: config.body.height * FIGHTER_SCALE }
    this.weapon = weapon
    this.armor = armor
    this.speed = movementWithArmor(config.speed, armor)
    this.jumpGravity = config.jumpGravity ?? MATCH.gravity
    this.attack = new AttackSystem(weapon ? { ...config.attacks, weapon: weapon.move } : config.attacks)
    this.rageCharge = 0
    this.reset(this.minX, 1)
  }

  get knockedOut() { return this.health === 0 }
  get rageReady() { return this.rageCharge >= RAGE.hitsToCharge }
  get rageActive() { return this.rageFrames > 0 }
  get minX() { return this.bounds.left + this.body.width / 2 }
  get maxX() { return this.bounds.right - this.body.width / 2 }
  get pose() {
    if (this.attack.current) return this.attack.pose
    if (this.state === 'celebrate') {
      return this.grounded
        ? { key: 'celebrate', tick: this.stateTick }
        : { key: 'jump', tick: this.verticalSpeed + 650, duration: 1300 }
    }
    if (this.state === 'walk') {
      const clip = this.walkDirection < 0 ? 'backstep' : 'walk'
      if (this.stateTick < FIRST_STEP_FRAMES) return { key: `${clip}-start`, tick: this.stateTick }
      return { key: clip, tick: this.stridePhase, duration: 1 }
    }
    if (this.state === 'land') return { key: 'land', tick: LANDING_FRAMES - this.landing, duration: LANDING_FRAMES }
    if (this.state === 'getup') return { key: 'getup', tick: GETUP_FRAMES - this.knockdown, duration: GETUP_FRAMES }
    if (this.state === 'ko' && !this.grounded) return { key: 'tumble', tick: this.stateTick }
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
    this.throwPose = null
    this.slamPose = null
    this.health = this.config.health
    this.verticalSpeed = 0
    this.airSpeed = 0
    this.stridePhase = 0
    this.walkDirection = 0
    this.pushSpeed = 0
    this.stun = 0
    this.knockdown = 0
    this.celebrating = false
    this.celebrationHops = 0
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

  celebrate() {
    this.stopActions()
    this.celebrating = true
    this.celebrationHops = 0
    this.state = 'celebrate'
    this.stateTick = 0
    const cel = this.config.signature?.celebration
    if (cel && cel.jumpSpeed > 0 && this.grounded) {
      this.grounded = false
      this.verticalSpeed = -cel.jumpSpeed
      this.airSpeed = 0
      this.celebrationHops = 1
    }
  }

  face(other) {
    if (this.attack.current || this.stun || this.knockdown || this.rageStartup || this.knockedOut || this.x === other.x) return
    this.facing = Math.sign(other.x - this.x)
  }

  step(command = NEUTRAL) {
    this.attack.advance()
    if (this.knockdown > 0 && --this.knockdown === 0) this.stun = 0
    const stunned = this.stun > 0
    if (stunned) this.stun -= 1
    if (this.rageActive) this.rageFrames -= 1
    if (this.rageStartup > 0) this.rageStartup -= 1
    if (this.landing > 0) this.landing -= 1

    this.jumpBuffer = command.jump ? INPUT_BUFFER_FRAMES : Math.max(0, this.jumpBuffer - 1)
    if (command.attack) this.attackBuffer = { name: command.attack, frames: INPUT_BUFFER_FRAMES }
    else if (this.attackBuffer && --this.attackBuffer.frames === 0) this.attackBuffer = null

    this.rageBuffer = command.power && this.rageReady ? RAGE.inputBufferFrames : Math.max(0, this.rageBuffer - 1)
    if (this.celebrating) {
      this.stateTick += 1
      this.x += this.pushSpeed * STEP_SECONDS
      this.clampX()
      this.pushSpeed = Math.sign(this.pushSpeed) * Math.max(0, Math.abs(this.pushSpeed) - PUSH_DECELERATION * STEP_SECONDS)
      if (!this.grounded) {
        this.verticalSpeed += this.jumpGravity * STEP_SECONDS
        this.y = Math.min(this.bounds.floor, this.y + this.verticalSpeed * STEP_SECONDS)
        if (this.y === this.bounds.floor) {
          this.grounded = true
          this.verticalSpeed = 0
          const cel = this.config.signature?.celebration
          if (cel && this.celebrationHops < (cel.hops ?? 1)) {
            this.grounded = false
            this.verticalSpeed = -cel.jumpSpeed * 0.9
            this.celebrationHops += 1
          } else this.stateTick = 0
        }
      }
      this.state = 'celebrate'
      return
    }

    const canAct = !stunned && !this.knockdown && !this.knockedOut && !this.attack.current && !this.rageStartup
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

    const priorX = this.x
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
        if (!this.knockdown && !this.knockedOut) this.landing = LANDING_FRAMES
        if (this.state === 'ko') this.stateTick = 0
      }
    }

    const distance = Math.abs(this.x - priorX)
    const direction = Math.sign(this.walkSpeed * this.facing)
    const releasedGuard = this.state === 'block'
      || (this.state === 'guard-release' && this.stateTick + 1 < GUARD_RELEASE_FRAMES)
    const state = this.knockedOut ? 'ko'
      : this.knockdown > GETUP_FRAMES ? 'ko'
      : this.knockdown > 0 ? 'getup'
      : this.rageStartup ? 'rage'
      : this.blocking ? 'block'
      : stunned ? 'hit'
      : !this.grounded ? 'jump'
      : this.landing ? 'land'
      : direction && distance > 0.001 ? 'walk'
      : releasedGuard ? 'guard-release' : 'idle'
    const changingDirection = state === 'walk' && direction !== this.walkDirection
    if (state === 'walk' && this.state === 'walk' && !changingDirection && this.stateTick >= FIRST_STEP_FRAMES - 1) {
      const stride = direction < 0 ? this.config.sheet.backstepDistance : this.config.sheet.walkDistance
      this.stridePhase = (this.stridePhase + distance / (stride * FIGHTER_SCALE)) % 1
    } else this.stridePhase = 0
    this.walkDirection = state === 'walk' ? direction : 0
    this.stateTick = state === this.state && !changingDirection ? this.stateTick + 1 : 0
    this.state = state
  }

  startActions(move) {
    if (this.grounded && this.jumpBuffer) {
      this.grounded = false
      this.verticalSpeed = -this.config.jumpSpeed
      this.airSpeed = move * this.speed * this.config.airTravel
      this.jumpBuffer = 0
    }
    const bufferedMove = this.attack.moves[this.attackBuffer?.name]
    if (this.attackBuffer && (!bufferedMove?.throw || this.grounded)
      && this.attack.start(this.attackBuffer.name, this.facing)) {
      const attackName = this.attackBuffer.name
      const signature = this.config.signature?.[attackName]
      if (signature) {
        if (signature.dash) this.pushSpeed = this.facing * signature.dash
        if (this.grounded && signature.lift < 0) {
          this.grounded = false
          this.verticalSpeed = signature.lift
          this.airSpeed = this.facing * (signature.dash ?? 0) * 0.45
        }
      }
      this.attackBuffer = null
    }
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

  receiveStrike(move, direction, blocked, damage = move.damage, attackName = 'punch') {
    this.attack.cancel()
    this.rageStartup = 0
    this.blocking = blocked
    this.airSpeed = 0
    this.walkSpeed = 0
    this.landing = 0
    if (!blocked) this.health = Math.max(0, this.health - damage)

    const slammed = attackName === 'throw'
    const fallDown = !blocked && (attackName === 'kick' || slammed || this.knockedOut)
    const landing = slammed ? move.throw?.motion?.at(-1) : null
    this.slamPose = landing
      ? { key: landing.pose, tick: landing.tick, angle: direction * landing.turn, offsetY: -landing.rise * FIGHTER_SCALE }
      : null
    if (fallDown) {
      this.knockdown = this.knockedOut ? 0 : KNOCKDOWN_FRAMES
      this.grounded = slammed
      this.verticalSpeed = slammed ? 0 : -310
      this.airSpeed = slammed ? 0 : direction * Math.max(210, move.knockback * 0.56)
      if (slammed) this.y = this.bounds.floor
      this.pushSpeed = 0
      this.stun = KNOCKDOWN_FRAMES
      this.state = 'ko'
    } else {
      this.pushSpeed = move.knockback * direction * (blocked ? 0.52 : 1)
      this.stun = blocked ? move.blockstun : move.hitstun
      this.state = this.knockedOut ? 'ko' : blocked ? 'block' : 'hit'
    }
    this.stateTick = 0
  }
}
