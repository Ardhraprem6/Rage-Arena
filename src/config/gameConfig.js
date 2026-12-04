import Phaser from 'phaser'
import { BootScene } from '../scenes/BootScene.js'
import { MenuScene } from '../scenes/MenuScene.js'
import { ArmoryScene } from '../scenes/ArmoryScene.js'
import { CharacterSelectScene } from '../scenes/CharacterSelectScene.js'
import { FightScene } from '../scenes/FightScene.js'
import { ResultsScene } from '../scenes/ResultsScene.js'
import { VIEW } from './matchConfig.js'
import { fitPixelViewport } from './pixelViewport.js'

export const gameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  width: VIEW.width,
  height: VIEW.height,
  backgroundColor: '#0b101c',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, expandParent: false },
  render: { antialias: true, roundPixels: false },
  callbacks: {
    postBoot(game) {
      game.canvas.setAttribute('aria-label', 'RAGE ARENA arcade fighting game')
      fitPixelViewport(game)
    },
  },
  scene: [BootScene, MenuScene, ArmoryScene, CharacterSelectScene, FightScene, ResultsScene],
}
