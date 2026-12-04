import { CHARACTERS, DEFAULT_FIGHTERS } from '../characters/CharacterConfig.js'
import { DEFAULT_WEAPON_ID, getGear } from './GearCatalog.js'

export const STARTING_COINS = 250
export const LOCAL_REWARD = 120

const SAVE_KEY = 'rage-arena-progression'
const CPU_REWARDS = {
  easy: [100, 30],
  normal: [150, 45],
  hard: [225, 65],
}
const SEATS = [0, 1]
const SLOTS = ['weapon', 'armor']
const DEFAULT_GEAR = [DEFAULT_WEAPON_ID]

// Keep all fighters unlocked during pre-deploy testing; set to false when deploying to enforce coin unlocks.
export const ALL_FIGHTERS_UNLOCKED = true

function isValidFighter(id) {
  return CHARACTERS.some((character) => character.id === id)
}

export function isFighterUnlocked(profile, id) {
  const character = CHARACTERS.find((item) => item.id === id)
  if (!character) return false
  if (ALL_FIGHTERS_UNLOCKED) return true
  return character.price === 0 || Boolean(profile?.fighters?.includes(id))
}

function profileFromSave(save) {
  const coins = Number.isSafeInteger(save?.coins) && save.coins >= 0 ? save.coins : STARTING_COINS
  const owned = [...new Set([...DEFAULT_GEAR, ...(Array.isArray(save?.owned) ? save.owned.filter((id) => getGear(id)) : [])])]
  const savedFighters = Array.isArray(save?.fighters) ? save.fighters.filter(isValidFighter) : []
  const fighters = [...new Set([...DEFAULT_FIGHTERS, ...savedFighters])]
  const loadouts = SEATS.map((side) => Object.fromEntries(SLOTS.map((type) => {
    const id = save?.loadouts?.[side]?.[type]
    return [type, owned.includes(id) && getGear(id)?.type === type ? id : null]
  })))
  return { coins, owned, fighters, loadouts }
}

function browserStorage() {
  try { return globalThis.localStorage }
  catch { return null }
}

export function matchReward(mode, difficulty, winner) {
  if (mode === 'local') return LOCAL_REWARD
  return (CPU_REWARDS[difficulty] ?? CPU_REWARDS.normal)[winner === 0 ? 0 : 1]
}

export class Progression {
  constructor(registry, storage = browserStorage(), locks = globalThis.navigator?.locks) {
    this.registry = registry
    this.storage = storage
    this.locks = locks
    this.refresh()
  }

  read() {
    try {
      const value = this.storage?.getItem(SAVE_KEY)
      return value ? profileFromSave(JSON.parse(value)) : null
    } catch {
      return null
    }
  }

  refresh() {
    this.registry.set('profile', this.read() ?? profileFromSave())
  }

  transact(change) {
    const commit = () => {
      const profile = this.read() ?? this.registry.get('profile')
      const { next, result } = change(profile)
      if (next) {
        try { this.storage?.setItem(SAVE_KEY, JSON.stringify(next)) }
        catch { this.storage = null }
      }
      this.registry.set('profile', next ?? profile)
      return result
    }
    // Serialize the read and write when multiple tabs share the same save.
    return this.locks ? this.locks.request(SAVE_KEY, commit) : Promise.resolve(commit())
  }

  choose(side, id) {
    const item = getGear(id)
    if (!SEATS.includes(side) || !item) return Promise.resolve('invalid')

    return this.transact((profile) => {
      const alreadyOwned = profile.owned.includes(id)
      const cost = alreadyOwned ? 0 : item.price
      if (profile.coins < cost) return { result: 'unaffordable' }
      if (profile.loadouts[side][item.type] === id) return { result: 'equipped' }

      const loadouts = profile.loadouts.map((slot, index) => index === side ? { ...slot, [item.type]: id } : slot)
      const owned = alreadyOwned ? profile.owned : [...profile.owned, id]
      return {
        next: { ...profile, coins: profile.coins - cost, owned, loadouts },
        result: alreadyOwned ? 'equipped' : 'bought',
      }
    })
  }

  unlockFighter(id) {
    const character = CHARACTERS.find((item) => item.id === id)
    if (!character) return Promise.resolve('invalid')

    return this.transact((profile) => {
      if (isFighterUnlocked(profile, id)) return { result: 'owned' }
      if (profile.coins < character.price) return { result: 'unaffordable' }

      const fighters = [...new Set([...profile.fighters, id])]
      return {
        next: { ...profile, coins: profile.coins - character.price, fighters },
        result: 'unlocked',
      }
    })
  }

  unequip(side, type) {
    if (!SEATS.includes(side) || !SLOTS.includes(type)) return Promise.resolve('invalid')

    return this.transact((profile) => {
      if (!profile.loadouts[side][type]) return { result: 'unequipped' }
      const loadouts = profile.loadouts.map((slot, index) => index === side ? { ...slot, [type]: null } : slot)
      return { next: { ...profile, loadouts }, result: 'unequipped' }
    })
  }

  award(mode, difficulty, winner) {
    return this.transact((profile) => {
      const coins = Math.min(Number.MAX_SAFE_INTEGER, profile.coins + matchReward(mode, difficulty, winner))
      return { next: { ...profile, coins }, result: coins - profile.coins }
    })
  }
}

export function initializeProgression(game) {
  const store = new Progression(game.registry)
  game.registry.set('progression', store)
  const sync = (event) => {
    if (store.storage && event.storageArea === store.storage && (event.key === SAVE_KEY || event.key === null)) store.refresh()
  }
  window.addEventListener('storage', sync)
  game.events.once('destroy', () => window.removeEventListener('storage', sync))
}
