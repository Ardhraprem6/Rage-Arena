const hiraSheet = {
  source: 'hira.png',
  frameWidth: 112,
  frameHeight: 104,
  origin: [0.5, 92 / 104],
  scale: 2.6,
  clips: {
    idle: { frames: [0, 1, 2, 3, 4, 5, 6, 3], hold: 8, loop: true },
    walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 4, loop: true },
    jump: { frames: [15, 16, 17], hold: 17 },
    block: { frames: [18, 19], hold: 4 },
    hit: { frames: [20, 21], hold: 5 },
    ko: { frames: [22, 23, 24, 25], hold: 5 },
    rage: { frames: [26, 27, 28], hold: 4 },
    'punch-startup': { frames: [29, 30, 31] },
    'punch-active': { frames: [32, 33] },
    'punch-recovery': { frames: [34, 29, 0] },
    'kick-startup': { frames: [35, 36, 37] },
    'kick-active': { frames: [38, 39] },
    'kick-recovery': { frames: [40, 41, 0] },
  },
}

const kaiSheet = {
  source: 'kai-mori.png',
  frameWidth: 112,
  frameHeight: 104,
  origin: [0.5, 92 / 104],
  scale: 2.5,
  clips: {
    idle: { frames: [0, 1, 2, 3, 4, 5, 6, 3], hold: 8, loop: true },
    walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 4, loop: true },
    jump: { frames: [15, 16, 17], hold: 17 },
    block: { frames: [18, 19], hold: 4 },
    hit: { frames: [20, 21], hold: 5 },
    ko: { frames: [22, 23, 24, 25], hold: 5 },
    rage: { frames: [26, 27, 28], hold: 4 },
    'punch-startup': { frames: [29, 31, 32, 33] },
    'punch-active': { frames: [34] },
    'punch-recovery': { frames: [33, 32, 30, 0] },
    'kick-startup': { frames: [35, 36, 37] },
    'kick-active': { frames: [38, 39] },
    'kick-recovery': { frames: [40, 41, 0] },
  },
}

export const CHARACTERS = [
  {
    id: 'kai-mori',
    name: 'KAI MORI',
    stance: 'PRESSURE BOXER',
    color: 0xff6658,
    health: 112,
    speed: 276,
    jumpSpeed: 986,
    body: { width: 74, height: 193 },
    sheet: kaiSheet,
    attacks: {
      punch: {
        startup: 5, active: 4, recovery: 13,
        damage: 13, knockback: 370, hitstun: 17, blockstun: 8,
        hitbox: { offset: 18, reach: 69, top: 153, height: 47 },
      },
      kick: {
        startup: 12, active: 5, recovery: 21,
        damage: 24, knockback: 520, hitstun: 25, blockstun: 11,
        hitbox: { offset: 24, reach: 55, top: 195, height: 88 },
      },
    },
  },
  {
    id: 'hira',
    name: 'HIRA',
    stance: 'MOBILE KICKBOXER',
    color: 0x68afff,
    health: 98,
    speed: 326,
    jumpSpeed: 1010,
    body: { width: 66, height: 188 },
    sheet: hiraSheet,
    attacks: {
      punch: {
        startup: 6, active: 4, recovery: 12,
        damage: 10, knockback: 340, hitstun: 15, blockstun: 7,
        hitbox: { offset: 26, reach: 82, top: 151, height: 45 },
      },
      kick: {
        startup: 9, active: 5, recovery: 17,
        damage: 21, knockback: 485, hitstun: 22, blockstun: 10,
        hitbox: { offset: 29, reach: 106, top: 124, height: 48 },
      },
    },
  },
]

export function getCharacter(id) {
  return CHARACTERS.find((character) => character.id === id) ?? CHARACTERS[0]
}
