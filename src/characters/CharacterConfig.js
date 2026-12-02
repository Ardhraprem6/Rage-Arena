const standardSheet = {
  frameWidth: 112,
  frameHeight: 104,
  origin: [0.5, 92 / 104],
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
    sheet: { ...standardSheet, source: 'hira.png', scale: 2.6 },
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
  {
    id: 'haruka',
    name: 'HARUKA',
    stance: 'BALANCED STRIKER',
    color: 0xffae65,
    health: 106,
    speed: 300,
    jumpSpeed: 1000,
    body: { width: 64, height: 192 },
    sheet: { ...standardSheet, source: 'haruka.png', scale: 2.38 },
    attacks: {
      punch: {
        startup: 6, active: 4, recovery: 12,
        damage: 12, knockback: 350, hitstun: 16, blockstun: 7,
        hitbox: { offset: 19, reach: 69, top: 160, height: 40 },
      },
      kick: {
        startup: 10, active: 5, recovery: 18,
        damage: 22, knockback: 490, hitstun: 23, blockstun: 10,
        hitbox: { offset: 29, reach: 84, top: 146, height: 49 },
      },
    },
  },
  {
    id: 'arjun',
    name: 'ARJUN',
    stance: 'POWER WRESTLER',
    color: 0xe9749e,
    health: 122,
    speed: 245,
    jumpSpeed: 950,
    body: { width: 88, height: 190 },
    sheet: { ...standardSheet, source: 'arjun.png', scale: 3.1 },
    attacks: {
      punch: {
        startup: 8, active: 5, recovery: 15,
        damage: 16, knockback: 414, hitstun: 20, blockstun: 9,
        hitbox: { offset: 25, reach: 91, top: 171, height: 49 },
      },
      kick: {
        startup: 14, active: 5, recovery: 22,
        damage: 25, knockback: 555, hitstun: 26, blockstun: 11,
        hitbox: { offset: 25, reach: 68, top: 142, height: 61 },
      },
    },
  },
  {
    id: 'zora',
    name: 'ZORA',
    stance: 'HIGH KICK SPECIALIST',
    color: 0x8bdb75,
    health: 100,
    speed: 293,
    jumpSpeed: 1020,
    body: { width: 62, height: 199 },
    sheet: { ...standardSheet, source: 'zora.png', scale: 2.37 },
    attacks: {
      punch: {
        startup: 7, active: 4, recovery: 13,
        damage: 11, knockback: 345, hitstun: 16, blockstun: 7,
        hitbox: { offset: 28, reach: 78, top: 157, height: 41 },
      },
      kick: {
        startup: 11, active: 5, recovery: 19,
        damage: 23, knockback: 510, hitstun: 24, blockstun: 10,
        hitbox: { offset: 29, reach: 94, top: 170, height: 43 },
      },
    },
  },
]

export function getCharacter(id) {
  return CHARACTERS.find((character) => character.id === id) ?? CHARACTERS[0]
}
