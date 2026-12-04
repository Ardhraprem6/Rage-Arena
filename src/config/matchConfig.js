export const VIEW = { width: 1280, height: 720 }
export const SIM_FPS = 60
export const FIGHTER_SCALE = 1.42

export const MATCH = {
  stepMs: 1000 / SIM_FPS,
  roundSeconds: 60,
  roundsToWin: 2,
  readyFrames: 84,
  roundEndFrames: 132,
  gravity: 2240,
  bounds: { left: 85, right: 1195, floor: 614 },
  spawns: [430, 850],
}

export const RAGE = {
  hitsToCharge: 4,
  startupFrames: 12,
  inputBufferFrames: 30,
  durationFrames: 6 * SIM_FPS,
  damageMultiplier: 1.35,
}

export const MODE_NAMES = {
  local: 'PLAYER VS PLAYER',
  cpu: 'PLAYER VS COMPUTER',
}

export const STAGES = [
  { id: 'kyoto', name: 'KYOTO TEMPLE COURTYARD', source: 'kyoto-courtyard.png' },
  { id: 'gion', name: 'GION LANTERN LANE', source: 'gion-lantern-lane.png' },
  { id: 'fushimi', name: 'FUSHIMI INARI GATES', source: 'fushimi-inari-gates.png' },
  { id: 'station', name: 'SHINJUKU UNDERGROUND', source: 'underground-platform.png' },
]

export function getStage(id) {
  return STAGES.find((stage) => stage.id === id) ?? STAGES[0]
}
