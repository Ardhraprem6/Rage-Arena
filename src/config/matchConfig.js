export const VIEW = { width: 1280, height: 720 }
export const SIM_FPS = 60

export const MATCH = {
  stepMs: 1000 / SIM_FPS,
  roundSeconds: 60,
  roundsToWin: 2,
  readyFrames: 84,
  roundEndFrames: 132,
  gravity: 2240,
  bounds: { left: 48, right: 1232, floor: 582 },
  spawns: [412, 868],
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
  { id: 'rooftop', name: 'SHINJUKU ROOFTOP', source: 'neon-rooftop.png' },
  { id: 'station', name: 'SHINJUKU UNDERGROUND', source: 'underground-platform.png' },
  { id: 'dotonbori', name: 'DŌTONBORI CANAL', source: 'dotonbori-canal.png' },
  { id: 'gion', name: 'GION LANTERN LANE', source: 'gion-lantern-lane.png' },
  { id: 'fushimi', name: 'FUSHIMI INARI GATES', source: 'fushimi-inari-gates.png' },
]

export function getStage(id) {
  return STAGES.find((stage) => stage.id === id) ?? STAGES[0]
}
