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
      this.load.atlas(id, `${source}.webp`, `${source}.json`)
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
    this.loadingLabel?.destroy()
    const arena = getStage(stage)
    backdrop(this, arena)
    const profile = this.registry.get('profile')
    this.fighters = fighters.map((id, side) => new Fighter(getCharacter(id), MATCH.bounds, getLoadout(profile, side, mode)))
    const mirrorMatch = fighters[0] === fighters[1]
    this.views = this.fighters.map((fighter, side) => new FighterView(this, fighter, side, mirrorMatch))
    this.combat = new CombatSystem(this.fighters)
    const { difficulty, audio } = this.registry.get('settings')
    this.difficulty = difficulty
    this.cpu = mode === 'cpu' ? new EnemyAI(difficulty) : null
    this.audio = audio
    this.controls = (this.cpu ? [0] : [0, 1]).map((side) => new FighterControls(side))
    this.hud = new GameHUD(this, this.fighters, arena, mode, () => this.pauseMatch())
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
    if (this.paused || this.finished) return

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
    this.timeLeft -= 1

    if (first.knockedOut && second.knockedOut) this.endRound(null, 'DOUBLE K.O.')
    else if (first.knockedOut || second.knockedOut) this.endRound(first.knockedOut ? 1 : 0, 'K.O.')
    else if (this.timeLeft === 0) {
      const lead = first.health * second.config.health - second.health * first.config.health
      this.endRound(lead === 0 ? null : Number(lead < 0), 'TIME UP')
    }
  }

  syncScreen(frames, blend) {
    this.views.forEach((view, index) => view.sync(this.flash[index] > 0, blend))
    this.hud.sync(this.fighters, this.timeLeft, this.round, this.wins, frames)
  }

  showImpact({ defender, blocked, x, y, direction, powered, weapon }) {
    const color = blocked ? 0x84fff2 : weapon?.color ?? (powered ? 0xff8c4e : 0xffbe75)
    const spark = this.add.image(x, y, 'impact-spark').setTint(color).setDepth(12).setScale(1.65)
      .setAngle(direction * 19).setBlendMode(Phaser.BlendModes.ADD)
    this.effects.push({ spark, tick: 0, direction })
    this.hitStop = Math.max(this.hitStop, blocked ? 3 : 5)
    if (!blocked) this.flash[this.fighters.indexOf(defender)] = 3
    this.playEffect(blocked ? 'guard' : 'hit', 0.46)
  }

  playEffect(key, volume) {
    if (this.audio && this.cache.audio.exists(key)) this.sound.play(key, { volume })
  }

  advanceEffects() {
    this.flash = this.flash.map((frames) => Math.max(0, frames - 1))
    this.effects = this.effects.filter((effect) => {
      const { spark, direction } = effect
      const tick = ++effect.tick
      if (tick >= 12) {
        spark.destroy()
        return false
      }
      spark.x += direction * 2
      spark.y -= 0.6
      spark.setAlpha(1 - tick / 12).setScale(1.65 + tick * 0.15)
      return true
    })
  }

  endRound(winner, reason) {
    this.phase = 'round-end'
    this.phaseFrames = MATCH.roundEndFrames
    this.fighters.forEach((fighter) => fighter.stopActions())
    if (winner !== null) this.wins[winner] += 1
    const side = winner === 1 && this.match.mode === 'cpu' ? 'COMPUTER' : `PLAYER ${winner + 1}`
    this.hud.announce(reason, winner === null ? 'ROUND DRAW' : `${side} WINS THE ROUND`)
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
