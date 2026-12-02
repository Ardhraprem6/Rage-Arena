import Phaser from 'phaser'
import { DIFFICULTIES } from '../ai/EnemyAI.js'
import { MUSIC_TRACK } from '../audio/backgroundMusic.js'
import { getCharacter } from '../characters/CharacterConfig.js'
import { createFighterSprite, poseSprite } from '../characters/FighterView.js'
import { CONTROL_ROWS } from '../config/controls.js'
import { MATCH, RAGE } from '../config/matchConfig.js'
import { setSettings } from '../config/settings.js'
import { backdrop } from '../ui/ArcadeUI.js'
import titleMarkup from '../ui/titleMenu.html?raw'

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu') }

  create() {
    this.previewTick = 0
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    backdrop(this, { id: 'title-kabukicho' })
    this.featured = [getCharacter('kuro'), getCharacter('tora')]
    this.previews = this.featured.map((character, index) => {
      const x = index ? 1037 : 243
      this.add.ellipse(x, 608, 176, 25, 0x080913, 0.73)
      return createFighterSprite(this, character, x, 605, index ? -1 : 1, 1.58)
    })
    this.buildTitleMenu()
  }

  buildTitleMenu() {
    const template = document.createElement('template')
    template.innerHTML = titleMarkup
    this.title = template.content.firstElementChild
    this.dialog = this.title.querySelector('dialog')
    this.musicButton = this.title.querySelector('.title-music')
    this.musicStatus = this.title.querySelector('[data-music-status]')
    this.audioHint = this.title.querySelector('[data-audio-hint]')
    this.coins = this.title.querySelector('[data-coins]')
    this.musicButton.disabled = !this.cache.audio.exists(MUSIC_TRACK)
    this.musicButton.addEventListener('click', () => {
      setSettings(this.registry, { music: !this.registry.get('settings').music })
    })

    const cast = this.title.querySelector('.title-cast')
    for (const character of this.featured) {
      const name = document.createElement('span')
      name.textContent = character.name
      cast.append(name)
    }
    this.menuButtons = Array.from(this.title.querySelectorAll('.title-actions button'))
    this.menuButtons.forEach((control) => {
      if (control.dataset.mode) control.addEventListener('click', () => this.select(control.dataset.mode))
      else if (control.hasAttribute('data-open-armory')) control.addEventListener('click', () => this.scene.start('Armory'))
      else control.addEventListener('click', () => this.dialog.showModal())
    })
    this.buildSettings()
    this.title.addEventListener('keydown', (event) => this.handleKey(event))

    this.game.canvas.parentElement.append(this.title)
    this.menuButtons[0].focus({ preventScroll: true })
    this.registry.events.on('changedata-settings', this.refreshSettings, this)
    this.registry.events.on('changedata-profile', this.refreshCoins, this)
    this.sound.on(Phaser.Sound.Events.UNLOCKED, this.refreshSettings, this)
    this.refreshSettings()
    this.refreshCoins()
    this.events.once('shutdown', () => {
      this.registry.events.off('changedata-settings', this.refreshSettings, this)
      this.registry.events.off('changedata-profile', this.refreshCoins, this)
      this.sound.off(Phaser.Sound.Events.UNLOCKED, this.refreshSettings, this)
      this.title.remove()
    })
  }

  refreshCoins() {
    this.coins.textContent = this.registry.get('profile').coins.toLocaleString('en-US')
  }

  buildSettings() {
    this.difficulty = this.dialog.querySelector('[name=difficulty]')
    this.effectsToggle = this.dialog.querySelector('[name=audio]')
    this.musicToggle = this.dialog.querySelector('[name=music]')
    for (const value of DIFFICULTIES) {
      this.difficulty.add(new Option(value[0].toUpperCase() + value.slice(1), value))
    }
    this.difficulty.addEventListener('change', () => setSettings(this.registry, { difficulty: this.difficulty.value }))
    this.effectsToggle.addEventListener('change', () => setSettings(this.registry, { audio: this.effectsToggle.checked }))
    this.musicToggle.addEventListener('change', () => setSettings(this.registry, { music: this.musicToggle.checked }))
    this.dialog.querySelector('[data-rage-rule]').textContent =
      'Land ' + RAGE.hitsToCharge + ' clean hits to charge Rage, then activate it for a temporary damage boost.'
    const table = this.dialog.querySelector('tbody')
    for (const values of CONTROL_ROWS) {
      const row = table.insertRow()
      for (const value of values) row.insertCell().textContent = value
    }
  }

  refreshSettings() {
    const { difficulty, audio, music } = this.registry.get('settings')
    this.difficulty.value = difficulty
    this.effectsToggle.checked = audio
    this.musicToggle.checked = music
    this.musicStatus.textContent = music ? 'Music on' : 'Music off'
    this.musicButton.setAttribute('aria-pressed', String(music))
    this.audioHint.hidden = !music || !this.sound.locked || this.musicButton.disabled
  }

  select(mode) {
    if (mode === 'default') mode = this.registry.get('mode')
    this.registry.set('mode', mode)
    this.scene.start('CharacterSelect', { mode })
  }

  handleKey(event) {
    if (this.dialog.open || event.ctrlKey || event.altKey || event.metaKey) return
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return

    event.preventDefault()
    const current = this.menuButtons.indexOf(document.activeElement)
    const step = event.key === 'ArrowUp' ? -1 : 1
    const next = current < 0 ? 0 : (current + step + this.menuButtons.length) % this.menuButtons.length
    this.menuButtons[next].focus()
  }

  update(_time, delta) {
    if (this.reducedMotion) return
    this.previewTick += delta / MATCH.stepMs
    this.previews.forEach((sprite, index) => poseSprite(sprite, this.featured[index], {
      key: 'idle', tick: this.previewTick + index * 10,
    }))
  }
}

