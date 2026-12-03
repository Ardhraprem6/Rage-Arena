import Phaser from 'phaser'
import { getCharacter } from '../characters/CharacterConfig.js'
import { createFighterSprite, poseSprite } from '../characters/FighterView.js'
import { listenKeys } from '../config/controls.js'
import { getStage, MODE_NAMES } from '../config/matchConfig.js'
import { backdrop, button, COLORS, focusMenu, label, panel } from '../ui/ArcadeUI.js'

export class ResultsScene extends Phaser.Scene {
  constructor() { super('Results') }

  create(result) {
    const { match, winner, wins, reward } = result
    this.previewTick = 0
    this.character = getCharacter(match.fighters[winner])
    backdrop(this, getStage(match.stage), 0.69)
    const stripe = this.add.graphics()
    stripe.fillStyle(0x110b11, 0.94)
    stripe.fillPoints([{ x: 0, y: 0 }, { x: 780, y: 0 }, { x: 565, y: 720 }, { x: 0, y: 720 }], true)
    stripe.lineStyle(2, COLORS.gold, 0.72).lineBetween(780, 0, 565, 720)

    this.add.ellipse(962, 589, 253, 25, 0x090609, 0.82)
    this.portrait = createFighterSprite(this, this.character, 962, 586, -1, 2.225)

    const opponent = match.mode === 'cpu' ? 'COMPUTER' : 'PLAYER 2'
    const color = winner ? '#6fd4c4' : '#f26d5b'
    label(this, 64, 60, `${winner ? opponent : 'PLAYER 1'} WINS`, { size: 18, color, mono: true, spacing: 2 })
    label(this, 60, 113, this.character.name, { size: 80, retro: true, wrapWidth: 520 })
    label(this, 64, 231, MODE_NAMES[match.mode], { size: 16, mono: true, color: COLORS.muted, spacing: 1 })

    panel(this, 64, 270, 480, 94, 0.96)
    label(this, 94, 290, 'PLAYER 1', { size: 14, mono: true, color: '#f26d5b' })
    label(this, 94, 313, getCharacter(match.fighters[0]).name, { size: 23 })
    label(this, 304, 317, `${wins[0]}  –  ${wins[1]}`, { size: 38, origin: [0.5, 0.5] })
    label(this, 514, 290, opponent, { size: 14, mono: true, color: '#6fd4c4', origin: [1, 0] })
    label(this, 514, 313, getCharacter(match.fighters[1]).name, { size: 23, origin: [1, 0] })
    const balance = this.registry.get('profile').coins.toLocaleString('en-US')
    label(this, 64, 374, `+${reward} COINS     WALLET ${balance}`, { size: 16, mono: true, color: '#e8b85c' })

    const actions = [
      button(this, 64, 409, 380, 55, 'REMATCH', () => this.scene.start('Fight', match), { primary: true, size: 28, arrow: true }),
      button(this, 64, 474, 380, 44, 'ARMORY', () => this.scene.start('Armory', { from: 'Results', data: result }), { arrow: true }),
      button(this, 64, 528, 380, 44, 'CHANGE FIGHTERS', () => this.scene.start('CharacterSelect', match), { arrow: true }),
      button(this, 64, 582, 380, 44, 'MAIN MENU', () => this.scene.start('Menu'), { arrow: true }),
    ]
    const menu = focusMenu(actions)
    label(this, 64, 675, '↑ ↓  NAVIGATE     ENTER  SELECT', { size: 14, mono: true, color: COLORS.muted })
    listenKeys(this, (code) => {
      if (code === 'ArrowUp') menu.move(-1)
      if (code === 'ArrowDown') menu.move(1)
      if (code === 'Enter') menu.activate()
      if (code === 'Escape') this.scene.start('Menu')
    })
  }

  update(_time, delta) {
    this.previewTick += delta * 0.06
    poseSprite(this.portrait, this.character, { key: 'idle', tick: this.previewTick })
  }
}
