import animations from './fighterAnimations.json' with { type: 'json' }

export const FIGHTER_PREVIEWS = 'fighter-previews'
export const DEFAULT_FIGHTERS = ['ryu', 'akari']

const standardClips = Object.fromEntries(Object.entries(animations.clips).map(([name, { count, hold, loop }]) => [
  name, { frames: Array.from({ length: count }, (_, index) => name + '-' + index), hold, loop },
]))

const SUMO_SLAM = [
  { step: 0, gap: null, rise: 0, turn: 0, pose: 'hit', tick: 0 },
  { step: 1, gap: 103, rise: 0, turn: 3, pose: 'hit', tick: 5 },
  { step: 2, gap: 94, rise: 9, turn: 8, pose: 'hit', tick: 5 },
  { step: 5, gap: 84, rise: 26, turn: 15, pose: 'jump', tick: 6 },
  { step: 8, gap: 76, rise: 40, turn: 25, pose: 'jump', tick: 10 },
  { step: 11, gap: 74, rise: 48, turn: 34, pose: 'jump', tick: 14 },
  { step: 15, gap: 86, rise: 43, turn: 19, pose: 'tumble', tick: 4 },
  { step: 19, gap: 104, rise: 32, turn: 16, pose: 'tumble', tick: 7 },
  { step: 23, gap: 124, rise: 20, turn: 13, pose: 'tumble', tick: 10 },
  { step: 24, gap: 140, rise: 10, turn: 8, pose: 'tumble', tick: 13 },
  { step: 24, gap: 149, rise: 3, turn: 2, pose: 'tumble', tick: 17 },
  { step: 24, gap: 154, rise: 0, turn: 0, pose: 'ko', tick: 8 },
]

const hondaClips = {
  'throw-startup': { frames: ['idle-0', 'sumo-windup-1', 'sumo-windup-2', 'sumo-windup-3'] },
  'throw-grab': { frames: ['sumo-throw-1'] },
  'throw-slam': { frames: SUMO_SLAM.map((_, index) => 'sumo-throw-' + (index + 1)) },
  'throw-recovery': { frames: ['sumo-recover-1', 'sumo-recover-2', 'sumo-recover-3', 'sumo-recover-4', 'idle-0'] },
}

function fighterSheet(source, scaleX, scaleY) {
  const timing = animations.fighters[source]
  const clips = { ...standardClips, idle: { ...standardClips.idle, hold: timing.idleHold } }
  if (source === 'e-honda') Object.assign(clips, hondaClips)
  return {
    source,
    frameWidth: 672,
    frameHeight: 480,
    origin: [0.5, 410 / 480],
    scaleX,
    scaleY,
    walkDistance: timing.walkDistance * scaleX,
    backstepDistance: timing.backstepDistance * scaleX,
    clips,
    anchors: timing.anchors ?? {},
  }
}

export const CHARACTERS = [
  {
    id: 'ryu',
    name: 'RYU',
    stance: 'KARATE STRIKER',
    price: 0,
    color: 0xf77969,
    health: 112,
    speed: 283,
    jumpSpeed: 978,
    airTravel: 0.95,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'HADOU FIST', dash: 240, lift: 0 },
      kick: { name: 'TATSUMAKI KICK', dash: 310, lift: -250 },
      celebration: { type: 'fist-raise', label: 'SHORYU VICTORY', jumpSpeed: 540, hops: 1, hoverY: 0 },
    },
    sheet: fighterSheet('ryu', 0.656, 0.6881),
    attacks: {
      punch: {
        startup: 6, active: 5, recovery: 14,
        damage: 14, knockback: 405, hitstun: 19, blockstun: 8,
        hitbox: { offset: 24, reach: 86, top: 158, height: 47 },
      },
      kick: {
        startup: 12, active: 5, recovery: 19,
        damage: 23, knockback: 522, hitstun: 23, blockstun: 10,
        hitbox: { offset: 27, reach: 96, top: 140, height: 53 },
      },
    },
  },
  {
    id: 'akari',
    name: 'AKARI',
    stance: 'MOBILE STRIKER',
    price: 0,
    color: 0x719bfd,
    health: 104,
    speed: 314,
    jumpSpeed: 1008,
    airTravel: 1.07,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'SWIFT PALM', dash: 295, lift: 0 },
      kick: { name: 'CRESCENT SNAP', dash: 330, lift: -220 },
      celebration: { type: 'double-hop', label: 'VICTORY LEAP', jumpSpeed: 560, hops: 2, hoverY: 0 },
    },
    sheet: fighterSheet('akari', 0.6727, 0.6926),
    attacks: {
      punch: {
        startup: 6, active: 4, recovery: 13,
        damage: 12, knockback: 368, hitstun: 16, blockstun: 8,
        hitbox: { offset: 23, reach: 82, top: 156, height: 45 },
      },
      kick: {
        startup: 10, active: 6, recovery: 18,
        damage: 22, knockback: 495, hitstun: 23, blockstun: 10,
        hitbox: { offset: 28, reach: 98, top: 141, height: 48 },
      },
    },
  },
  {
    id: 'arjun',
    name: 'ARJUN',
    stance: 'POWER WRESTLER',
    price: 950,
    color: 0xe9749e,
    health: 122,
    speed: 245,
    jumpSpeed: 898,
    airTravel: 0.7,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'AKHAADA LARIAT', dash: 220, lift: 0 },
      kick: { name: 'THUNDER BOOT', dash: 210, lift: -120 },
      celebration: { type: 'flex-stomp', label: 'AKHAADA ROAR', jumpSpeed: 420, hops: 1, hoverY: 0 },
    },
    sheet: fighterSheet('arjun', 0.6981, 0.7063),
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
    id: 'arudora',
    name: 'ARUDORA',
    stance: 'STREET BRAWLER',
    price: 300,
    color: 0xf580bd,
    health: 116,
    speed: 287,
    jumpSpeed: 963,
    airTravel: 1.02,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'ALLEY HOOK', dash: 270, lift: -60 },
      kick: { name: 'STREET ROUNDHOUSE', dash: 290, lift: -180 },
      celebration: { type: 'brawler-pump', label: 'STREET CROWN', jumpSpeed: 500, hops: 2, hoverY: 0 },
    },
    sheet: fighterSheet('arudora', 0.7341, 0.7063),
    attacks: {
      punch: {
        startup: 7, active: 5, recovery: 15,
        damage: 15, knockback: 430, hitstun: 19, blockstun: 9,
        hitbox: { offset: 24, reach: 72, top: 152, height: 49 },
      },
      kick: {
        startup: 13, active: 5, recovery: 20,
        damage: 23, knockback: 520, hitstun: 24, blockstun: 10,
        hitbox: { offset: 33, reach: 86, top: 129, height: 49 },
      },
    },
  },
  {
    id: 'ren',
    name: 'REN',
    stance: 'COUNTER STRIKER',
    price: 200,
    color: 0xec5b62,
    health: 99,
    speed: 338,
    jumpSpeed: 925,
    airTravel: 1.14,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'KUNAI JAB', dash: 340, lift: 0 },
      kick: { name: 'SHADOW HEEL', dash: 375, lift: -270 },
      celebration: { type: 'shadow-flip', label: 'SHADOW FLIP', jumpSpeed: 680, hops: 1, hoverY: 0 },
    },
    sheet: fighterSheet('ren', 0.6631, 0.7063),
    attacks: {
      punch: {
        startup: 4, active: 3, recovery: 12,
        damage: 10, knockback: 320, hitstun: 15, blockstun: 7,
        hitbox: { offset: 22, reach: 75, top: 149, height: 45 },
      },
      kick: {
        startup: 10, active: 5, recovery: 17,
        damage: 20, knockback: 468, hitstun: 22, blockstun: 9,
        hitbox: { offset: 30, reach: 100, top: 105, height: 47 },
      },
    },
  },
  {
    id: 'chun-li',
    name: 'CHUN-LI',
    stance: 'OPEN-PALM KUNG FU',
    price: 600,
    color: 0x6cc8ff,
    health: 104,
    speed: 306,
    jumpSpeed: 1050,
    airTravel: 0.91,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'HYAKURETSU PALM', dash: 265, lift: 0 },
      kick: { name: 'SPINNING BIRD KICK', dash: 345, lift: -290 },
      celebration: { type: 'spinning-cheer', label: 'KUNG FU SPIN', jumpSpeed: 620, hops: 1, hoverY: 0 },
    },
    sheet: fighterSheet('chun-li', 0.675, 0.69),
    attacks: {
      punch: {
        startup: 6, active: 4, recovery: 12,
        damage: 12, knockback: 366, hitstun: 17, blockstun: 8,
        hitbox: { offset: 20, reach: 76, top: 151, height: 43 },
      },
      kick: {
        startup: 10, active: 6, recovery: 18,
        damage: 23, knockback: 493, hitstun: 23, blockstun: 10,
        hitbox: { offset: 29, reach: 99, top: 149, height: 46 },
      },
    },
  },
  {
    id: 'dhalsim',
    name: 'DHALSIM',
    stance: 'LONG-REACH STRIKER',
    price: 700,
    color: 0xf1c069,
    health: 100,
    speed: 233,
    jumpSpeed: 861,
    jumpGravity: 1660,
    airTravel: 1.04,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'YOGA REACH', dash: 110, lift: -40 },
      kick: { name: 'YOGA DRILL KICK', dash: 210, lift: -195 },
      celebration: { type: 'yoga-ascend', label: 'YOGA ENLIGHTENMENT', jumpSpeed: 0, hops: 0, hoverY: 56 },
    },
    sheet: fighterSheet('dhalsim', 0.7613, 0.7063),
    attacks: {
      punch: {
        startup: 10, active: 5, recovery: 18,
        damage: 12, knockback: 369, hitstun: 17, blockstun: 8,
        hitbox: { offset: 24, reach: 126, top: 157, height: 42 },
      },
      kick: {
        startup: 14, active: 5, recovery: 21,
        damage: 22, knockback: 490, hitstun: 23, blockstun: 10,
        hitbox: { offset: 20, reach: 102, top: 127, height: 56 },
      },
    },
  },
  {
    id: 'gen',
    name: 'GEN',
    stance: 'COUNTER PALM MASTER',
    price: 650,
    color: 0xaa82e2,
    health: 109,
    speed: 269,
    jumpSpeed: 974,
    airTravel: 0.86,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'MANTIS FANG', dash: 255, lift: 0 },
      kick: { name: 'CRANE SWEEP', dash: 270, lift: -100 },
      celebration: { type: 'master-salute', label: 'MANTIS SALUTE', jumpSpeed: 360, hops: 1, hoverY: 12 },
    },
    sheet: fighterSheet('gen', 0.6537, 0.7063),
    attacks: {
      punch: {
        startup: 6, active: 5, recovery: 16,
        damage: 14, knockback: 403, hitstun: 18, blockstun: 8,
        hitbox: { offset: 26, reach: 83, top: 149, height: 45 },
      },
      kick: {
        startup: 12, active: 5, recovery: 20,
        damage: 22, knockback: 503, hitstun: 23, blockstun: 10,
        hitbox: { offset: 28, reach: 85, top: 122, height: 57 },
      },
    },
  },
  {
    id: 'mei',
    name: 'MEI',
    stance: 'OPEN PALM STRIKER',
    price: 250,
    color: 0xf99753,
    health: 108,
    speed: 291,
    jumpSpeed: 1018,
    airTravel: 0.97,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'WUSHU THRUST', dash: 280, lift: -40 },
      kick: { name: 'LOTUS HIGH KICK', dash: 310, lift: -240 },
      celebration: { type: 'lotus-leap', label: 'LOTUS BLOOM', jumpSpeed: 590, hops: 1, hoverY: 0 },
    },
    sheet: fighterSheet('mei', 0.6491, 0.7205),
    attacks: {
      punch: {
        startup: 6, active: 5, recovery: 13,
        damage: 13, knockback: 386, hitstun: 18, blockstun: 8,
        hitbox: { offset: 24, reach: 87, top: 150, height: 47 },
      },
      kick: {
        startup: 11, active: 5, recovery: 19,
        damage: 22, knockback: 492, hitstun: 24, blockstun: 10,
        hitbox: { offset: 28, reach: 91, top: 127, height: 52 },
      },
    },
  },
  {
    id: 'kuro',
    name: 'KURO',
    stance: 'CLAW BRAWLER',
    price: 1100,
    color: 0xf28861,
    health: 119,
    speed: 271,
    jumpSpeed: 955,
    airTravel: 0.96,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'CRIMSON CLAW', dash: 315, lift: -80 },
      kick: { name: 'FANG POUNCE KICK', dash: 345, lift: -260 },
      celebration: { type: 'wolf-howl', label: 'ALPHA HOWL', jumpSpeed: 600, hops: 1, hoverY: 0 },
    },
    sheet: fighterSheet('kuro', 0.7, 0.69),
    attacks: {
      punch: {
        startup: 8, active: 5, recovery: 16,
        damage: 15, knockback: 432, hitstun: 20, blockstun: 9,
        hitbox: { offset: 23, reach: 95, top: 152, height: 54 },
      },
      kick: {
        startup: 13, active: 5, recovery: 21,
        damage: 24, knockback: 522, hitstun: 24, blockstun: 11,
        hitbox: { offset: 26, reach: 78, top: 125, height: 57 },
      },
    },
  },
  {
    id: 'tora',
    name: 'TORA',
    stance: 'POUNCE STRIKER',
    price: 850,
    color: 0xff9b54,
    health: 107,
    speed: 320,
    jumpSpeed: 1059,
    airTravel: 1.1,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'TIGER REND', dash: 325, lift: -90 },
      kick: { name: 'TIGER POUNCE KICK', dash: 380, lift: -320 },
      celebration: { type: 'tiger-pounce', label: 'TIGER TRIUMPH', jumpSpeed: 640, hops: 2, hoverY: 0 },
    },
    sheet: fighterSheet('tora', 0.68, 0.69),
    attacks: {
      punch: {
        startup: 6, active: 5, recovery: 14,
        damage: 13, knockback: 396, hitstun: 17, blockstun: 8,
        hitbox: { offset: 24, reach: 89, top: 153, height: 50 },
      },
      kick: {
        startup: 10, active: 5, recovery: 19,
        damage: 22, knockback: 494, hitstun: 23, blockstun: 10,
        hitbox: { offset: 28, reach: 92, top: 135, height: 52 },
      },
    },
  },
  {
    id: 'mika',
    name: 'MIKA',
    stance: 'FEINT STRIKER',
    price: 350,
    color: 0xe74caf,
    health: 102,
    speed: 317,
    jumpSpeed: 1034,
    airTravel: 1.05,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'FEINT CROSS', dash: 300, lift: -70 },
      kick: { name: 'PINWHEEL KICK', dash: 350, lift: -275 },
      celebration: { type: 'acrobat-spin', label: 'STARLIGHT SPIN', jumpSpeed: 620, hops: 2, hoverY: 0 },
    },
    sheet: fighterSheet('mika', 0.7858, 0.7016),
    attacks: {
      punch: {
        startup: 5, active: 4, recovery: 13,
        damage: 11, knockback: 357, hitstun: 16, blockstun: 8,
        hitbox: { offset: 22, reach: 89, top: 161, height: 47 },
      },
      kick: {
        startup: 10, active: 5, recovery: 18,
        damage: 22, knockback: 480, hitstun: 22, blockstun: 10,
        hitbox: { offset: 27, reach: 98, top: 140, height: 54 },
      },
    },
  },
  {
    id: 'zora',
    name: 'ZORA',
    stance: 'HIGH KICK SPECIALIST',
    price: 450,
    color: 0x8bdb75,
    health: 100,
    speed: 293,
    jumpSpeed: 1020,
    airTravel: 0.96,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'SNAP JAB', dash: 275, lift: 0 },
      kick: { name: 'AXE HIGH KICK', dash: 315, lift: -230 },
      celebration: { type: 'champion-bounce', label: 'CHAMPION STANCE', jumpSpeed: 540, hops: 2, hoverY: 0 },
    },
    sheet: fighterSheet('zora', 0.7911, 0.7063),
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
  {
    id: 'cammy',
    name: 'CAMMY',
    stance: 'FAST RETALIATION',
    price: 550,
    color: 0x8bd67c,
    health: 96,
    speed: 342,
    jumpSpeed: 1048,
    airTravel: 1.14,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'SPIN KNUCKLE', dash: 350, lift: -60 },
      kick: { name: 'CANNON SPIKE', dash: 390, lift: -330 },
      celebration: { type: 'delta-salute', label: 'MISSION CLEAR', jumpSpeed: 630, hops: 1, hoverY: 0 },
    },
    sheet: fighterSheet('cammy', 0.6485, 0.7205),
    attacks: {
      punch: {
        startup: 5, active: 4, recovery: 12,
        damage: 10, knockback: 330, hitstun: 15, blockstun: 7,
        hitbox: { offset: 21, reach: 78, top: 156, height: 45 },
      },
      kick: {
        startup: 9, active: 5, recovery: 17,
        damage: 22, knockback: 495, hitstun: 22, blockstun: 10,
        hitbox: { offset: 27, reach: 102, top: 154, height: 49 },
      },
    },
  },
  {
    id: 'e-honda',
    name: 'E. HONDA',
    stance: 'SUMO POWERHOUSE',
    price: 1200,
    color: 0xeaab66,
    health: 126,
    speed: 230,
    jumpSpeed: 886,
    airTravel: 0.72,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'SUMO SLAM', dash: 145, lift: 0 },
      kick: { name: 'SUMO STOMP KICK', dash: 240, lift: -145 },
      celebration: { type: 'sumo-shiko', label: 'DOSUKOI VICTORY', jumpSpeed: 440, hops: 2, hoverY: 0 },
    },
    sheet: fighterSheet('e-honda', 0.6274, 0.6971),
    attacks: {
      punch: {
        startup: 10, active: 5, recovery: 21,
        damage: 22, knockback: 0, hitstun: 20, blockstun: 10,
        hitbox: { offset: 27, reach: 54, top: 143, height: 72 },
        throw: { motion: SUMO_SLAM, frameTicks: 3 },
      },
      kick: {
        startup: 14, active: 6, recovery: 21,
        damage: 24, knockback: 540, hitstun: 25, blockstun: 11,
        hitbox: { offset: 28, reach: 86, top: 128, height: 58 },
      },
    },
  },
  {
    id: 'rook',
    name: 'ROOK',
    stance: 'STREET COUNTER FIGHTER',
    price: 500,
    color: 0xb7a389,
    health: 108,
    speed: 293,
    jumpSpeed: 984,
    airTravel: 0.99,
    body: { width: 74, height: 194 },
    signature: {
      punch: { name: 'KNUCKLE DRIVE', dash: 285, lift: 0 },
      kick: { name: 'BRAWLER LOW KICK', dash: 295, lift: -135 },
      celebration: { type: 'knockout-cheer', label: 'STREET KING', jumpSpeed: 490, hops: 1, hoverY: 0 },
    },
    sheet: fighterSheet('rook', 0.7489, 0.6687),
    attacks: {
      punch: {
        startup: 6, active: 4, recovery: 13,
        damage: 13, knockback: 391, hitstun: 17, blockstun: 8,
        hitbox: { offset: 24, reach: 85, top: 157, height: 48 },
      },
      kick: {
        startup: 11, active: 5, recovery: 18,
        damage: 22, knockback: 510, hitstun: 23, blockstun: 10,
        hitbox: { offset: 28, reach: 92, top: 139, height: 54 },
      },
    },
  },
]

export function getCharacter(id) {
  return CHARACTERS.find((character) => character.id === id) ?? CHARACTERS[0]
}
