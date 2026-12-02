import Phaser from 'phaser'
import { MUSIC_TRACK, startBackgroundMusic } from '../audio/backgroundMusic.js'
import { CHARACTERS } from '../characters/CharacterConfig.js'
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
    this.load.image('title-kabukicho', 'backgrounds/title-kabukicho.png')
    for (const { id, sheet } of CHARACTERS) {
      this.load.spritesheet(id, `characters/${sheet.source}`, {
        frameWidth: sheet.frameWidth, frameHeight: sheet.frameHeight,
      })
    }
    this.load.image('impact-spark', 'effects/impact-spark.png')
    this.load.spritesheet(GEAR_TEXTURE, `ui/${GEAR_ART}`, { frameWidth: GEAR_ICON_SIZE, frameHeight: GEAR_ICON_SIZE })
    this.load.audio('hit', 'audio/hit.wav')
    this.load.audio('guard', 'audio/guard.wav')
    this.load.audio('rage', 'audio/rage.wav')
    this.load.audio(MUSIC_TRACK, `audio/${MUSIC_TRACK}.ogg`)
  }

  async create() {
    const textures = [...STAGES, ...CHARACTERS].map(({ id }) => id).concat('impact-spark', 'title-kabukicho', GEAR_TEXTURE)
    if (textures.some((key) => !this.textures.exists(key))) {
      this.status.setText('ASSETS FAILED TO LOAD\nReload the game to try again.')
      return
    }
    for (const key of textures) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
    this.registry.set('settings', readSettings())
    this.registry.set('mode', 'cpu')
    initializeProgression(this.game)
    startBackgroundMusic(this)
    await document.fonts.load('24px Workbench').catch(() => {})
    this.scene.start('Menu')
  }
}
