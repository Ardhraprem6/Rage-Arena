import Phaser from 'phaser'
import { MUSIC_TRACK, startBackgroundMusic } from '../audio/backgroundMusic.js'
import { FIGHTER_PREVIEWS } from '../characters/CharacterConfig.js'
import { STAGES, VIEW } from '../config/matchConfig.js'
import { readSettings } from '../config/settings.js'
import { GEAR_ART, GEAR_ICON_SIZE, GEAR_TEXTURE } from '../progression/GearCatalog.js'
import { initializeProgression } from '../progression/Progression.js'
import { label } from '../ui/ArcadeUI.js'

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot') }

  preload() {
    this.status = label(this, VIEW.width / 2, VIEW.height / 2, 'LOADING RAGE ARENA', {
      size: 22, mono: true, origin: [0.5, 0.5], spacing: 2,
    })
    this.load.setPath(`${import.meta.env.BASE_URL}assets/`)
    for (const stage of STAGES) this.load.image(stage.id, `backgrounds/${stage.source}`)
    this.load.image('home-hero', 'backgrounds/home-hero.png')
    this.load.multiatlas(FIGHTER_PREVIEWS, 'characters/previews.json', `${import.meta.env.BASE_URL}assets/characters/`)
    this.load.image('impact-spark', 'effects/impact-spark.png')
    this.load.image('soul-scythe', 'weapons/soul-scythe.png')
    this.load.spritesheet(GEAR_TEXTURE, `ui/${GEAR_ART}`, { frameWidth: GEAR_ICON_SIZE, frameHeight: GEAR_ICON_SIZE })
    this.load.audio('hit', 'audio/hit.wav')
    this.load.audio('guard', 'audio/guard.wav')
    this.load.audio('rage', 'audio/rage.wav')
    this.load.audio(MUSIC_TRACK, `audio/${MUSIC_TRACK}.ogg`)
  }

  async create() {
    const textures = STAGES.map(({ id }) => id).concat('impact-spark', 'home-hero', 'soul-scythe', GEAR_TEXTURE, FIGHTER_PREVIEWS)
    if (textures.some((key) => !this.textures.exists(key))) {
      this.status.setText('ASSETS FAILED TO LOAD\nReload the game to try again.')
      return
    }
    for (const key of textures) {
      if (key === 'impact-spark' || key === 'gion' || key === 'fushimi' || key === 'station') {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
      } else {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR)
      }
    }
    this.registry.set('settings', readSettings())
    this.registry.set('mode', 'cpu')
    initializeProgression(this.game)
    startBackgroundMusic(this)
    await Promise.allSettled([
      document.fonts.load('24px Workbench'),
      document.fonts.load('24px "Trade Winds"'),
    ])
    this.scene.start('Menu')
  }
}
