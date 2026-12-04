import Phaser from 'phaser'
import { EnemyAI } from '../ai/EnemyAI.js'
import { CHARACTERS, getCharacter } from '../characters/CharacterConfig.js'
import { Fighter, NEUTRAL } from '../characters/Fighter.js'
import { FighterView } from '../characters/FighterView.js'
import { CombatSystem } from '../combat/CombatSystem.js'
import { FighterControls, listenKeys } from '../config/controls.js'
import { getStage, MATCH, SIM_FPS, VIEW } from '../config/matchConfig.js'
import { getLoadout } from '../progression/GearCatalog.js'
import { backdrop, button, label } from '../ui/ArcadeUI.js'
import { GameHUD } from '../ui/GameHUD.js'

const NEUTRAL_PAIR = [NEUTRAL, NEUTRAL]

export class FightScene extends Phaser.Scene {
  constructor() { super('Fight') }

  init({ mode, fighters, stage }) {
    this.combat = null
    this.match = { mode, fighters: fighters.map((id) => getCharacter(id).id), stage }
  }

  preload() {
    const selected = new Set(this.match.fighters)
    for (const { id } of CHARACTERS) {
      if (!selected.has(id) && this.textures.exists(id)) this.textures.remove(id)
    }

    this.load.setPath(`${import.meta.env.BASE_URL}assets/characters/`)
    this.loadingLabel = null
    for (const id of selected) {
      if (this.textures.exists(id)) continue
      const { source } = getCharacter(id).sheet
      this.load.multiatlas(id, `${source}.json`, `${import.meta.env.BASE_URL}assets/characters/`)
      this.loadingLabel ??= label(this, VIEW.width / 2, VIEW.height / 2, 'LOADING FIGHTERS', {
        size: 23, mono: true, origin: [0.5, 0.5],
      })
    }
  }

  create() {
    const { mode, fighters, stage } = this.match
    if (fighters.some((id) => !this.textures.exists(id))) {
      this.loadingLabel?.setText('FIGHTER ART COULD NOT LOAD')
      button(this, VIEW.width / 2 - 100, VIEW.height / 2 + 35, 200, 49, 'BACK TO FIGHTERS', () => {
        this.scene.start('CharacterSelect', this.match)
      }, { align: 'center' })
      return
    }
    for (const id of new Set(fighters)) this.textures.get(id).setFilter(Phaser.Textures.FilterMode.LINEAR)
    this.loadingLabel?.destroy()
    const arena = getStage(stage)
    this.arenaLayer = this.add.layer()
    this.arenaArt = backdrop(this, arena).setOrigin(0.5)
    this.arenaLayer.add(this.arenaArt)
    const profile = this.registry.get('profile')
    this.fighters = fighters.map((id, side) => new Fighter(getCharacter(id), MATCH.bounds, getLoadout(profile, side, mode)))
    const mirrorMatch = fighters[0] === fighters[1]
    this.views = this.fighters.map((fighter, side) => new FighterView(this, this.arenaLayer, fighter, side, mirrorMatch))
    this.combat = new CombatSystem(this.fighters)
    const { difficulty, audio } = this.registry.get('settings')
    this.difficulty = difficulty
    this.cpu = mode === 'cpu' ? new EnemyAI(difficulty) : null
    this.audio = audio
    this.controls = (this.cpu ? [0] : [0, 1]).map((side) => new FighterControls(side))
    this.hud = new GameHUD(this, this.arenaLayer, this.fighters, arena, mode, () => this.pauseMatch())
    const resizeHUD = () => this.hud.resize(this.scale.gameSize)
    resizeHUD()
    this.scale.on(Phaser.Scale.Events.RESIZE, resizeHUD)
    this.events.once('shutdown', () => this.scale.off(Phaser.Scale.Events.RESIZE, resizeHUD))
    this.wins = [0, 0]
    this.round = 0
    this.accumulator = 0
    this.paused = false
    this.finished = false
    this.effects = []
    this.startRound()

    listenKeys(this, (code) => this.handleKey(code), (code) => {
      this.controls.forEach((control) => control.release(code))
    })
    this.game.events.on(Phaser.Core.Events.BLUR, this.pauseMatch, this)
    this.events.once('shutdown', () => this.game.events.off(Phaser.Core.Events.BLUR, this.pauseMatch, this))
  }

  startRound() {
    this.round += 1
    this.combat.reset()
    this.fighters.forEach((fighter, index) => fighter.reset(MATCH.spawns[index], index ? -1 : 1))
    this.views.forEach((view) => view.capturePosition())
    this.cpu?.reset()
    this.controls.forEach((control) => control.reset())
    this.flash = [0, 0]
    this.hitStop = 0
    this.phase = 'ready'
    this.phaseFrames = MATCH.readyFrames
    this.timeLeft = MATCH.roundSeconds * SIM_FPS
    this.hud.resetRound()
    this.hud.announce(`ROUND ${this.round}`, `FIRST TO ${MATCH.roundsToWin} ROUNDS`)
    this.syncScreen(0)
  }

  fitArena(blend = 1) {
    const { width, height } = this.scale.gameSize
    const portrait = height > width
    let frameWidth = VIEW.width
    let centerX = VIEW.width / 2
    if (portrait) {
      const [first, second] = this.views.map(({ fighter, previousX }) => Phaser.Math.Linear(previousX, fighter.x, blend))
      const fighterMargin = 190
      frameWidth = Phaser.Math.Clamp(Math.abs(first - second) + fighterMargin * 2, 560, VIEW.width)
      centerX = (first + second) / 2
    }
    const zoom = Math.min(width / frameWidth, height / VIEW.height)
    const visibleWidth = width / zoom
    const visibleHeight = height / zoom
    const halfWidth = Math.min(VIEW.width, visibleWidth) / 2
    centerX = Phaser.Math.Clamp(centerX, halfWidth, VIEW.width - halfWidth)
    const floorRatio = 0.81
    const floor = MATCH.bounds.floor
    const centerY = portrait ? floor - (floorRatio - 0.5) * visibleHeight : VIEW.height / 2
    const artRatio = VIEW.width / VIEW.height
    const halfHeight = visibleHeight * 0.515 // Leave room for the impact camera shake.
    const artHeight = Math.max(
      visibleWidth * 1.03 / artRatio,
      (floor - centerY + halfHeight) / floorRatio,
      (centerY + halfHeight - floor) / (1 - floorRatio),
    )
    this.cameras.main.setZoom(zoom).centerOn(centerX, centerY)
    this.arenaArt.setDisplaySize(artHeight * artRatio, artHeight)
      .setPosition(VIEW.width / 2, floor - (floorRatio - 0.5) * artHeight)
  }

  handleKey(code) {
    if (code === 'Escape') {
      if (this.paused) this.resumeMatch()
      else this.pauseMatch()
      return
    }
    if (!this.paused) {
      this.controls.forEach((control) => control.press(code, this.phase === 'active'))
      return
    }

    if (code === 'ArrowUp') this.pauseMenu.move(-1)
    if (code === 'ArrowDown') this.pauseMenu.move(1)
    if (code === 'Enter') this.pauseMenu.activate()
  }

  pauseMatch() {
    if (!this.combat || this.paused || this.finished) return

    this.paused = true
    this.controls.forEach((control) => control.reset())
    this.pauseMenu = this.hud.showPause({
      resume: () => this.resumeMatch(),
      changeFighters: () => this.scene.start('CharacterSelect', this.match),
      quit: () => this.scene.start('Menu'),
    })
  }

  resumeMatch() {
    this.hud.hidePause()
    this.paused = false
  }

  update(_time, delta) {
    if (!this.combat || this.finished) return
    if (this.paused) {
      this.fitArena()
      return
    }

    this.accumulator += Math.min(delta, 100)
    let frames = 0
    while (this.accumulator >= MATCH.stepMs && !this.finished) {
      this.accumulator -= MATCH.stepMs
      this.views.forEach((view) => view.capturePosition())
      this.step()
      frames += 1
    }
    this.syncScreen(frames, this.accumulator / MATCH.stepMs)
  }

  step() {
    if (this.hitStop > 0) {
      this.hitStop -= 1
      return
    }
    this.advanceEffects()

    if (this.phase === 'ready') {
      this.combat.step(NEUTRAL_PAIR, false)
      if (--this.phaseFrames === 0) {
        this.phase = 'active'
        this.phaseFrames = 37
        this.hud.announce('FIGHT!')
      }
      return
    }
    if (this.phase === 'round-end') {
      this.combat.step(NEUTRAL_PAIR, false)
      if (--this.phaseFrames === 0) this.nextRound()
      return
    }

    if (this.phaseFrames > 0 && --this.phaseFrames === 0) this.hud.clearAnnouncement()
    const [first, second] = this.fighters
    const commands = [this.controls[0].read(), this.cpu ? this.cpu.read(second, first) : this.controls[1].read()]
    const powered = this.fighters.map(({ rageActive }) => rageActive)
    const impacts = this.combat.step(commands)
    if (this.fighters.some((fighter, index) => fighter.rageActive && !powered[index])) {
      this.playEffect('rage', 0.53)
    }
    impacts.forEach((impact) => this.showImpact(impact))
    this.timeLeft = Math.max(0, this.timeLeft - 1)

    if (first.knockedOut && second.knockedOut) this.endRound(null, 'DOUBLE K.O.')
    else if (first.knockedOut || second.knockedOut) this.endRound(first.knockedOut ? 1 : 0, 'K.O.')
    else if (this.timeLeft === 0 && !this.combat.throwSequence) {
      const lead = first.health * second.config.health - second.health * first.config.health
      this.endRound(lead === 0 ? null : Number(lead < 0), 'TIME UP')
    }
  }

  syncScreen(frames, blend = 1) {
    this.views.forEach((view, index) => view.sync(this.flash[index] > 0, blend))
    this.fitArena(blend)
    this.hud.sync(this.fighters, this.timeLeft, this.round, this.wins, frames)
  }

  showImpact({ defender, blocked, x, y, direction, powered, weapon, attackName }) {
    const slam = attackName === 'throw'
    const heavy = !blocked && (attackName === 'kick' || slam || Boolean(weapon) || powered)
    const color = blocked ? 0x84fff2 : weapon?.color ?? (powered ? 0xff6a3d : 0xff9f45)
    const coreColor = blocked ? 0xd9fffb : 0xfff3b8

    const spark = this.add.image(x, y, 'impact-spark').setTint(color).setDepth(13).setScale(heavy ? 2.15 : 1.7)
      .setAngle(direction * 19).setBlendMode(Phaser.BlendModes.ADD)
    const ring = this.add.circle(x, y, heavy ? 16 : 12, color, 0).setStrokeStyle(heavy ? 5 : 3, color, 0.95)
      .setDepth(12).setBlendMode(Phaser.BlendModes.ADD)
    const flashCore = this.add.circle(x, y, heavy ? 28 : 20, coreColor, 0.92).setDepth(12.5)
      .setBlendMode(Phaser.BlendModes.ADD)

    let burst = null
    const particles = []
    if (!blocked) {
      burst = this.add.graphics({ x, y }).setDepth(12.2).setBlendMode(Phaser.BlendModes.ADD)
      const spikes = heavy ? 12 : 9
      const outerR = heavy ? 54 : 38
      const innerR = heavy ? 22 : 16
      const pts = []
      for (let i = 0; i < spikes * 2; i += 1) {
        const ang = (i * Math.PI) / spikes
        const r = i % 2 === 0 ? outerR : innerR
        pts.push({ x: Math.cos(ang) * r, y: Math.sin(ang) * r })
      }
      burst.fillStyle(color, 0.72).fillPoints(pts, true)
      burst.lineStyle(2, coreColor, 0.9).strokePoints(pts, true)

      const count = heavy ? 12 : 8
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (i % 2 ? 0.18 : -0.14)
        const speed = (heavy ? 5.8 : 4.2) + (i % 3) * 1.4
        const dot = this.add.circle(x, y, heavy ? 4.5 : 3.5, i % 2 === 0 ? coreColor : color, 0.95)
          .setDepth(13.2).setBlendMode(Phaser.BlendModes.ADD)
        particles.push({ dot, vx: Math.cos(angle) * speed + direction * 1.4, vy: Math.sin(angle) * speed - 0.8 })
      }
      this.cameras.main.shake(slam ? 175 : heavy ? 110 : 65, slam ? 0.010 : heavy ? 0.0065 : 0.0032)
      this.playExplosionSound(heavy)
    }

    this.arenaLayer.add([spark, ring, flashCore, ...particles.map(({ dot }) => dot)])
    if (burst) this.arenaLayer.add(burst)
    this.effects.push({ spark, ring, flashCore, burst, particles, tick: 0, direction, heavy, blocked })
    this.hitStop = Math.max(this.hitStop, blocked ? 3 : slam ? 9 : heavy ? 6 : 4)
    if (!blocked) this.flash[this.fighters.indexOf(defender)] = 3
    this.playEffect(blocked ? 'guard' : 'hit', heavy ? 0.52 : 0.44)
  }

  playExplosionSound(heavy) {
    if (!this.audio || this.sound.locked) return
    const ctx = this.sound.context
    if (!ctx) return
    try {
      const now = ctx.currentTime
      const duration = heavy ? 0.28 : 0.18

      // Sub-bass impact boom
      const osc = ctx.createOscillator()
      const boomGain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(heavy ? 145 : 175, now)
      osc.frequency.exponentialRampToValueAtTime(34, now + duration)
      boomGain.gain.setValueAtTime(heavy ? 0.42 : 0.28, now)
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + duration)
      osc.connect(boomGain).connect(ctx.destination)
      osc.start(now)
      osc.stop(now + duration)

      // Filtered noise burst for the explosion crackle
      const samples = Math.floor(ctx.sampleRate * duration)
      const buffer = ctx.createBuffer(1, samples, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < samples; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (samples * 0.28))
      }
      const noise = ctx.createBufferSource()
      noise.buffer = buffer
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(heavy ? 1350 : 1050, now)
      filter.frequency.exponentialRampToValueAtTime(180, now + duration)
      const noiseGain = ctx.createGain()
      noiseGain.gain.setValueAtTime(heavy ? 0.36 : 0.24, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration)
      noise.connect(filter).connect(noiseGain).connect(ctx.destination)
      noise.start(now)
      noise.stop(now + duration)
    } catch {
      // Ignore Web Audio errors on restricted devices.
    }
  }

  playEffect(key, volume) {
    if (this.audio && this.cache.audio.exists(key)) this.sound.play(key, { volume })
  }

  advanceEffects() {
    this.flash = this.flash.map((frames) => Math.max(0, frames - 1))
    this.effects = this.effects.filter((effect) => {
      const { spark, ring, flashCore, burst, particles, direction, heavy } = effect
      const tick = ++effect.tick
      const lifetime = heavy ? 16 : 13
      if (tick >= lifetime) {
        spark.destroy()
        ring.destroy()
        flashCore.destroy()
        burst?.destroy()
        particles.forEach(({ dot }) => dot.destroy())
        return false
      }
      const progress = tick / lifetime
      spark.x += direction * 2
      spark.y -= 0.6
      spark.setAlpha(1 - progress).setScale((heavy ? 2.15 : 1.7) + tick * 0.16)
      ring.setScale(1 + progress * (heavy ? 4.4 : 3.2)).setAlpha(1 - progress)
      flashCore.setScale(1 + progress * 1.4).setAlpha(Math.max(0, 0.92 * (1 - progress * 1.6)))
      if (burst) {
        burst.setScale(0.75 + progress * 1.65).setAngle(direction * tick * 5).setAlpha(Math.max(0, 1 - progress * 1.15))
      }
      for (const particle of particles) {
        particle.dot.x += particle.vx
        particle.dot.y += particle.vy
        particle.vy += 0.24
        particle.vx *= 0.94
        particle.dot.setAlpha(1 - progress).setScale(Math.max(0.2, 1 - progress * 0.8))
      }
      return true
    })
  }

  endRound(winner, reason) {
    this.phase = 'round-end'
    this.phaseFrames = MATCH.roundEndFrames
    this.fighters.forEach((fighter, index) => {
      if (index === winner) fighter.celebrate()
      else fighter.stopActions()
    })
    if (winner !== null) this.wins[winner] += 1
    const side = winner === 1 && this.match.mode === 'cpu' ? 'COMPUTER' : `PLAYER ${winner + 1}`
    const celLabel = winner !== null ? this.fighters[winner].config.signature?.celebration?.label : ''
    const subtitle = winner === null ? 'ROUND DRAW' : celLabel ? `${side} WINS · ${celLabel}` : `${side} WINS THE ROUND`
    this.hud.announce(reason, subtitle)
  }

  async nextRound() {
    const winner = this.wins.findIndex((wins) => wins >= MATCH.roundsToWin)
    if (winner === -1) this.startRound()
    else {
      this.finished = true
      const reward = await this.registry.get('progression').award(this.match.mode, this.difficulty, winner)
      this.scene.start('Results', { match: this.match, winner, wins: this.wins, reward })
    }
  }
}
