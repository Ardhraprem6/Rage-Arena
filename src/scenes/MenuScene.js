import Phaser from 'phaser'
import { DIFFICULTIES } from '../ai/EnemyAI.js'
import { MUSIC_TRACK } from '../audio/backgroundMusic.js'
import { CHARACTERS } from '../characters/CharacterConfig.js'
import { CONTROL_ROWS } from '../config/controls.js'
import { RAGE } from '../config/matchConfig.js'
import { setSettings } from '../config/settings.js'
import { backdrop } from '../ui/ArcadeUI.js'
import titleMarkup from '../ui/titleMenu.html?raw'

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu') }

  create() {
    backdrop(this, { id: 'title-kabukicho' })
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

    this.buildRoster(this.title.querySelector('[data-fighter-roster]'))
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

  buildRoster(roster) {
    for (const [index, fighter] of CHARACTERS.entries()) {
      const item = document.createElement('li')
      const button = document.createElement('button')
      button.className = 'roster-fighter'
      button.type = 'button'
      button.dataset.fighter = fighter.id
      button.style.setProperty('--fighter-accent', `#${fighter.color.toString(16).padStart(6, '0')}`)
      button.setAttribute('aria-label', `Play as ${fighter.name}`)
      button.addEventListener('click', () => this.select('default', fighter.id))

      const art = document.createElement('span')
      art.className = 'roster-fighter-art'
      const image = document.createElement('img')
      image.src = `${import.meta.env.BASE_URL}assets/characters/${fighter.id}-lineup.webp`
      image.alt = ''
      image.loading = index < 6 ? 'eager' : 'lazy'
      image.decoding = 'async'
      art.append(image)

      const identity = document.createElement('span')
      identity.className = 'roster-fighter-identity'
      const name = document.createElement('strong')
      name.textContent = fighter.name
      const stance = document.createElement('span')
      stance.textContent = fighter.stance
      identity.append(name, stance)
      button.append(art, identity)
      item.append(button)
      roster.append(item)
    }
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

  select(mode, fighter) {
    if (mode === 'default') mode = this.registry.get('mode')
    this.registry.set('mode', mode)
    this.scene.start('CharacterSelect', { mode, fighters: fighter ? [fighter] : undefined })
  }

  handleKey(event) {
    if (this.dialog.open || !this.menuButtons.includes(document.activeElement) || event.ctrlKey || event.altKey || event.metaKey) return
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return

    event.preventDefault()
    const current = this.menuButtons.indexOf(document.activeElement)
    const step = event.key === 'ArrowUp' ? -1 : 1
    const next = (current + step + this.menuButtons.length) % this.menuButtons.length
    this.menuButtons[next].focus()
  }
}

