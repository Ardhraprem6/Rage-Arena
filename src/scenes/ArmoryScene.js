import Phaser from 'phaser'
import { listenKeys } from '../config/controls.js'
import { STAGES } from '../config/matchConfig.js'
import { GEAR, gearDescription, getGear } from '../progression/GearCatalog.js'
import { backdrop } from '../ui/ArcadeUI.js'
import armoryMarkup from '../ui/armoryScreen.html?raw'

export class ArmoryScene extends Phaser.Scene {
  constructor() { super('Armory') }

  create({ from = 'Menu', data } = {}) {
    this.category = 'weapon'
    this.side = 0
    this.busy = false
    this.store = this.registry.get('progression')
    backdrop(this, STAGES[1], 0.37)

    const template = document.createElement('template')
    template.innerHTML = armoryMarkup
    this.root = template.content.firstElementChild
    this.list = this.root.querySelector('.armory-items')
    this.itemTemplate = this.root.querySelector('[data-item]')
    this.balance = this.root.querySelector('[data-balance]')
    this.tabs = [...this.root.querySelectorAll('[data-category]')]
    this.seat = this.root.querySelector('[name=loadout]')
    this.weapon = this.root.querySelector('[data-weapon]')
    this.armor = this.root.querySelector('[data-armor]')
    this.notice = this.root.querySelector('[data-notice]')
    this.unequip = this.root.querySelector('[data-unequip]')
    this.back = this.root.querySelector('[data-back]')

    const leave = () => { if (!this.busy) this.scene.start(from, data) }
    this.back.addEventListener('click', leave)
    this.tabs.forEach((tab) => tab.addEventListener('click', () => this.showCategory(tab.dataset.category)))
    this.seat.addEventListener('change', () => {
      this.side = Number(this.seat.value)
      this.notice.textContent = ''
      this.refresh()
    })
    this.unequip.addEventListener('click', () => this.change(() => this.store.unequip(this.side, this.category)))
    listenKeys(this, (code) => { if (code === 'Escape') leave() })

    this.showCategory(this.category)
    this.registry.events.on('changedata-profile', this.refresh, this)
    this.game.canvas.parentElement.append(this.root)
    this.back.focus({ preventScroll: true })
    this.events.once('shutdown', () => {
      this.registry.events.off('changedata-profile', this.refresh, this)
      this.root.remove()
    })
  }

  showCategory(category) {
    this.category = category
    this.notice.textContent = ''
    this.rows = GEAR.filter((item) => item.type === category).map((item) => {
      const root = this.itemTemplate.content.firstElementChild.cloneNode(true)
      const icon = root.querySelector('.armory-icon')
      if (item.iconPath) {
        icon.style.backgroundImage = `url('${import.meta.env.BASE_URL}${item.iconPath}')`
        icon.style.backgroundSize = 'contain'
        icon.style.backgroundPosition = 'center'
      } else {
        icon.style.backgroundSize = `${GEAR.length * 100}% 100%`
        icon.style.backgroundPositionX = `${item.icon * 100 / (GEAR.length - 1)}%`
      }
      root.querySelector('h2').textContent = item.name
      root.querySelector('.armory-item-info p').textContent = gearDescription(item)
      const action = root.querySelector('[data-choose]')
      action.addEventListener('click', () => this.change(() => this.store.choose(this.side, item.id), item))
      return { item, root, action, price: root.querySelector('[data-price]') }
    })
    this.list.replaceChildren(...this.rows.map(({ root }) => root))
    this.refresh()
  }

  refresh() {
    const { coins, owned, loadouts } = this.registry.get('profile')
    const loadout = loadouts[this.side]
    this.balance.textContent = coins.toLocaleString('en-US')
    this.weapon.textContent = getGear(loadout.weapon)?.name ?? 'Unarmed'
    this.armor.textContent = getGear(loadout.armor)?.name ?? 'None'
    this.seat.disabled = this.busy
    this.back.disabled = this.busy
    this.tabs.forEach((tab) => {
      tab.disabled = this.busy
      tab.setAttribute('aria-pressed', String(tab.dataset.category === this.category))
    })
    const type = this.category === 'weapon' ? 'Weapon' : 'Armor'
    this.unequip.textContent = `Unequip ${type}`
    this.unequip.disabled = this.busy || !loadout[this.category]

    for (const { item, root, action, price } of this.rows) {
      const equipped = loadout[item.type] === item.id
      const purchased = owned.includes(item.id)
      const balanceNeeded = item.price - coins
      root.dataset.equipped = String(equipped)
      price.textContent = purchased ? (item.price === 0 ? 'Owned · Free' : 'Owned') : `${item.price.toLocaleString('en-US')} coins`
      action.disabled = this.busy || equipped || (!purchased && balanceNeeded > 0)
      const text = equipped ? 'Equipped' : purchased ? 'Equip' : balanceNeeded > 0
        ? `Need ${balanceNeeded.toLocaleString('en-US')} more` : 'Buy & Equip'
      action.textContent = text
      action.setAttribute('aria-label', `${text} ${item.name}`)
    }
  }

  async change(apply, item) {
    if (this.busy) return
    this.busy = true
    this.refresh()
    try {
      const result = await apply()
      const player = `Player ${this.side + 1}`
      const messages = {
        bought: `${item?.name} purchased and equipped for ${player}.`,
        equipped: `${item?.name} equipped for ${player}.`,
        unequipped: `${player} cleared this equipment slot.`,
        unaffordable: 'Earn more coins to buy this item.',
      }
      this.notice.textContent = messages[result] ?? 'This item is unavailable.'
    } catch {
      this.notice.textContent = 'The Armory could not update the loadout.'
    } finally {
      this.busy = false
      this.refresh()
    }
  }
}
