import { DIFFICULTIES } from '../ai/EnemyAI.js'

const STORAGE_KEY = 'rage-arena-settings'
const DEFAULTS = { difficulty: 'normal', audio: true, music: true }

export function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved) {
      return {
        difficulty: DIFFICULTIES.includes(saved.difficulty) ? saved.difficulty : DEFAULTS.difficulty,
        audio: typeof saved.audio === 'boolean' ? saved.audio : DEFAULTS.audio,
        music: typeof saved.music === 'boolean' ? saved.music : DEFAULTS.music,
      }
    }
  } catch {
    // Storage may be unavailable in a browser profile or desktop session.
  }
  return { ...DEFAULTS }
}

export function setSettings(registry, changes) {
  const settings = { ...registry.get('settings'), ...changes }
  registry.set('settings', settings)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // The registry retains the settings for the current game session.
  }
}
