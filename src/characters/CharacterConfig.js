export const FIGHTER_PREVIEWS = 'fighter-previews'
export const DEFAULT_FIGHTERS = ['ryu', 'akari']

const standardSheet = {
  frameWidth: 672,
  frameHeight: 480,
  origin: [0.5, 410 / 480],
  scale: 0.6875,
  clips: {
    idle: { frames: [0, 1, 2, 3, 4, 5, 6, 3], hold: 8, loop: true },
    walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 4, loop: true },
    jump: { frames: [15, 16, 17] },
    land: { frames: [66, 67, 68] },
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

function fighterSheet(source, overrides = {}, scaleOverrides = {}) {
  const clips = { ...standardSheet.clips, ...overrides }
  const walk = clips.walk.frames
  const jump = clips.jump.frames
  // The atlases reserve cells 56–72 for in-between poses and landing.
  clips.walk = {
    ...clips.walk,
    hold: clips.walk.hold / 2,
    frames: walk.flatMap((frame, index) => [frame, frame === walk[(index + 1) % walk.length] ? frame : 56 + frame - 7]),
  }
  clips.jump = {
    frames: jump.flatMap((frame, index) => frame < 17 && jump[index + 1] === frame + 1 ? [frame, 64 + frame - 15] : [frame]),
  }
  for (const [attack, frame] of [['punch', 69], ['kick', 71]]) {
    const start = `${attack}-startup`
    const end = `${attack}-recovery`
    clips[start] = { frames: [...clips[start].frames, frame] }
    clips[end] = { frames: [frame + 1, ...clips[end].frames] }
  }
  return { ...standardSheet, ...scaleOverrides, source, clips }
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
      stance: { bobAmp: 2.5, bobSpeed: 0.14, swayX: 1, tilt: 1, hoverY: 0, scaleY: 1, pulse: 0.012 },
      punch: { name: 'HADOU FIST', dash: 240, lift: 0, tilt: 7, stretchX: 1.06 },
      kick: { name: 'TATSUMAKI KICK', dash: 310, lift: -250, tilt: -11, stretchX: 1.07 },
      celebration: { type: 'fist-raise', label: 'SHORYU VICTORY', jumpSpeed: 540, hops: 1, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('ryu', {}, { scaleX: 0.656, scaleY: 0.6881 }),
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
      stance: { bobAmp: 4.5, bobSpeed: 0.22, swayX: 2.5, tilt: 2, hoverY: 0, scaleY: 0.99, pulse: 0.015 },
      punch: { name: 'SWIFT PALM', dash: 295, lift: 0, tilt: 9, stretchX: 1.05 },
      kick: { name: 'CRESCENT SNAP', dash: 330, lift: -220, tilt: -13, stretchX: 1.06 },
      celebration: { type: 'double-hop', label: 'VICTORY LEAP', jumpSpeed: 560, hops: 2, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('akari', {}, { scaleX: 0.6727, scaleY: 0.6926 }),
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
      stance: { bobAmp: 2, bobSpeed: 0.11, swayX: 1.5, tilt: 0, hoverY: 0, scaleY: 1.01, pulse: 0.028 },
      punch: { name: 'AKHAADA LARIAT', dash: 220, lift: 0, tilt: 10, stretchX: 1.09 },
      kick: { name: 'THUNDER BOOT', dash: 210, lift: -120, tilt: -8, stretchX: 1.08 },
      celebration: { type: 'flex-stomp', label: 'AKHAADA ROAR', jumpSpeed: 420, hops: 1, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('arjun', {
      idle: { frames: [0, 0, 1, 2, 3, 4, 5, 4, 3, 2, 1], hold: 9, loop: true },
      walk: { frames: [7, 7, 8, 9, 10, 11, 11, 12, 13, 14], hold: 5, loop: true },
      jump: { frames: [15, 16, 17, 17, 17] },
      'punch-startup': { frames: [29, 30, 30, 31] },
      'punch-recovery': { frames: [33, 34, 34, 29, 0] },
    }, { scaleX: 0.6981, scaleY: 0.7063 }),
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
      stance: { bobAmp: 3.5, bobSpeed: 0.19, swayX: 3.5, tilt: 3, hoverY: 0, scaleY: 1, pulse: 0.014 },
      punch: { name: 'ALLEY HOOK', dash: 270, lift: -60, tilt: 10, stretchX: 1.06 },
      kick: { name: 'STREET ROUNDHOUSE', dash: 290, lift: -180, tilt: -12, stretchX: 1.07 },
      celebration: { type: 'brawler-pump', label: 'STREET CROWN', jumpSpeed: 500, hops: 2, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('arudora', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6], hold: 5, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 4, loop: true },
      jump: { frames: [15, 16, 16, 17] },
    }, { scaleX: 0.7341, scaleY: 0.7063 }),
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
      stance: { bobAmp: 2.5, bobSpeed: 0.24, swayX: 3, tilt: 4.5, hoverY: 0, scaleY: 0.96, pulse: 0.01 },
      punch: { name: 'KUNAI JAB', dash: 340, lift: 0, tilt: 12, stretchX: 1.05 },
      kick: { name: 'SHADOW HEEL', dash: 375, lift: -270, tilt: -14, stretchX: 1.06 },
      celebration: { type: 'shadow-flip', label: 'SHADOW FLIP', jumpSpeed: 680, hops: 1, spin: true, hoverY: 0 },
    },
    sheet: fighterSheet('ren', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6], hold: 10, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 3, loop: true },
      jump: { frames: [15, 15, 16, 17] },
    }, { scaleX: 0.6631, scaleY: 0.7063 }),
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
      stance: { bobAmp: 4, bobSpeed: 0.21, swayX: 1.5, tilt: -1.5, hoverY: 0, scaleY: 1, pulse: 0.015 },
      punch: { name: 'HYAKURETSU PALM', dash: 265, lift: 0, tilt: 6, stretchX: 1.06 },
      kick: { name: 'SPINNING BIRD KICK', dash: 345, lift: -290, tilt: -15, stretchX: 1.08 },
      celebration: { type: 'spinning-cheer', label: 'KUNG FU SPIN', jumpSpeed: 620, hops: 1, spin: true, hoverY: 0 },
    },
    sheet: fighterSheet('chun-li', {
      idle: { frames: [0, 0, 1, 2, 3, 4, 5, 6], hold: 8, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 4, loop: true },
      jump: { frames: [15, 16, 16, 16, 17] },
    }, { scaleX: 0.7707, scaleY: 0.6881 }),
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
      stance: { bobAmp: 6, bobSpeed: 0.13, swayX: 2, tilt: -2, hoverY: 14, scaleY: 1, pulse: 0.01 },
      punch: { name: 'YOGA REACH', dash: 110, lift: -40, tilt: 8, stretchX: 1.15 },
      kick: { name: 'YOGA DRILL KICK', dash: 210, lift: -195, tilt: -12, stretchX: 1.14 },
      celebration: { type: 'yoga-ascend', label: 'YOGA ENLIGHTENMENT', jumpSpeed: 0, hops: 0, spin: false, hoverY: 56 },
    },
    sheet: fighterSheet('dhalsim', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6], hold: 11, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 6, loop: true },
      jump: { frames: [15, 16, 16, 16, 17, 17] },
    }, { scaleX: 0.7613, scaleY: 0.7063 }),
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
      stance: { bobAmp: 1.8, bobSpeed: 0.12, swayX: 2.5, tilt: -2.5, hoverY: 0, scaleY: 0.98, pulse: 0.012 },
      punch: { name: 'MANTIS FANG', dash: 255, lift: 0, tilt: 9, stretchX: 1.06 },
      kick: { name: 'CRANE SWEEP', dash: 270, lift: -100, tilt: -9, stretchX: 1.07 },
      celebration: { type: 'master-salute', label: 'MANTIS SALUTE', jumpSpeed: 360, hops: 1, spin: false, hoverY: 12 },
    },
    sheet: fighterSheet('gen', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6], hold: 10, loop: true },
      walk: { frames: [7, 7, 8, 9, 10, 11, 11, 12, 13, 14], hold: 4, loop: true },
      jump: { frames: [15, 15, 16, 17, 17] },
      'punch-recovery': { frames: [33, 34, 29, 0] },
    }, { scaleX: 0.6537, scaleY: 0.7063 }),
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
      stance: { bobAmp: 3, bobSpeed: 0.17, swayX: 2.5, tilt: 1.5, hoverY: 0, scaleY: 1, pulse: 0.014 },
      punch: { name: 'WUSHU THRUST', dash: 280, lift: -40, tilt: 7, stretchX: 1.06 },
      kick: { name: 'LOTUS HIGH KICK', dash: 310, lift: -240, tilt: -12, stretchX: 1.06 },
      celebration: { type: 'lotus-leap', label: 'LOTUS BLOOM', jumpSpeed: 590, hops: 1, spin: true, hoverY: 0 },
    },
    sheet: fighterSheet('mei', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6], hold: 7, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 4, loop: true },
      jump: { frames: [15, 16, 16, 17] },
    }, { scaleX: 0.6491, scaleY: 0.7205 }),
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
      stance: { bobAmp: 3, bobSpeed: 0.16, swayX: 3.5, tilt: 4, hoverY: 0, scaleY: 0.95, pulse: 0.022 },
      punch: { name: 'CRIMSON CLAW', dash: 315, lift: -80, tilt: 13, stretchX: 1.08 },
      kick: { name: 'FANG POUNCE KICK', dash: 345, lift: -260, tilt: -14, stretchX: 1.08 },
      celebration: { type: 'wolf-howl', label: 'ALPHA HOWL', jumpSpeed: 600, hops: 1, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('kuro', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6], hold: 9, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 5, loop: true },
      jump: { frames: [15, 16, 16, 17] },
    }, { scaleX: 0.7682, scaleY: 0.6859 }),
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
      stance: { bobAmp: 4, bobSpeed: 0.21, swayX: 3, tilt: 3.5, hoverY: 0, scaleY: 0.94, pulse: 0.02 },
      punch: { name: 'TIGER REND', dash: 325, lift: -90, tilt: 11, stretchX: 1.07 },
      kick: { name: 'TIGER POUNCE KICK', dash: 380, lift: -320, tilt: -16, stretchX: 1.08 },
      celebration: { type: 'tiger-pounce', label: 'TIGER TRIUMPH', jumpSpeed: 640, hops: 2, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('tora', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6], hold: 7, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 3, loop: true },
      jump: { frames: [15, 16, 16, 16, 17] },
    }, { scaleX: 0.6233, scaleY: 0.6926 }),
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
      stance: { bobAmp: 5, bobSpeed: 0.25, swayX: 4, tilt: 2.5, hoverY: 2, scaleY: 0.99, pulse: 0.015 },
      punch: { name: 'FEINT CROSS', dash: 300, lift: -70, tilt: 10, stretchX: 1.05 },
      kick: { name: 'PINWHEEL KICK', dash: 350, lift: -275, tilt: -16, stretchX: 1.06 },
      celebration: { type: 'acrobat-spin', label: 'STARLIGHT SPIN', jumpSpeed: 620, hops: 2, spin: true, hoverY: 0 },
    },
    sheet: fighterSheet('mika', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1], hold: 5, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 3, loop: true },
    }, { scaleX: 0.7858, scaleY: 0.7016 }),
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
      stance: { bobAmp: 4.5, bobSpeed: 0.24, swayX: 2, tilt: 1, hoverY: 0, scaleY: 1, pulse: 0.014 },
      punch: { name: 'SNAP JAB', dash: 275, lift: 0, tilt: 8, stretchX: 1.05 },
      kick: { name: 'AXE HIGH KICK', dash: 315, lift: -230, tilt: -13, stretchX: 1.07 },
      celebration: { type: 'champion-bounce', label: 'CHAMPION STANCE', jumpSpeed: 540, hops: 2, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('zora', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6, 3], hold: 7, loop: true },
      jump: { frames: [15, 16, 16, 17] },
    }, { scaleX: 0.7911, scaleY: 0.7063 }),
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
      stance: { bobAmp: 3.5, bobSpeed: 0.23, swayX: 2, tilt: 4, hoverY: 0, scaleY: 0.98, pulse: 0.014 },
      punch: { name: 'SPIN KNUCKLE', dash: 350, lift: -60, tilt: 13, stretchX: 1.06 },
      kick: { name: 'CANNON SPIKE', dash: 390, lift: -330, tilt: -18, stretchX: 1.07 },
      celebration: { type: 'delta-salute', label: 'MISSION CLEAR', jumpSpeed: 630, hops: 1, spin: true, hoverY: 0 },
    },
    sheet: fighterSheet('cammy', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6, 3], hold: 6, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 3, loop: true },
    }, { scaleX: 0.6485, scaleY: 0.7205 }),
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
      stance: { bobAmp: 2, bobSpeed: 0.12, swayX: 2, tilt: 1, hoverY: 0, scaleY: 0.95, pulse: 0.032 },
      punch: { name: 'SUMO PALM', dash: 205, lift: 0, tilt: 7, stretchX: 1.11 },
      kick: { name: 'SUMO STOMP KICK', dash: 240, lift: -145, tilt: -7, stretchX: 1.12 },
      celebration: { type: 'sumo-shiko', label: 'DOSUKOI VICTORY', jumpSpeed: 440, hops: 2, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('e-honda', {
      idle: { frames: [0, 1, 2, 3, 4, 5, 6, 3], hold: 10, loop: true },
      walk: { frames: [7, 8, 9, 10, 11, 12, 13, 14], hold: 6, loop: true },
    }, { scaleX: 0.6274, scaleY: 0.6971 }),
    attacks: {
      punch: {
        startup: 8, active: 6, recovery: 16,
        damage: 17, knockback: 435, hitstun: 20, blockstun: 10,
        hitbox: { offset: 25, reach: 90, top: 153, height: 54 },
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
      stance: { bobAmp: 3, bobSpeed: 0.16, swayX: 3.5, tilt: 2, hoverY: 0, scaleY: 0.99, pulse: 0.016 },
      punch: { name: 'KNUCKLE DRIVE', dash: 285, lift: 0, tilt: 9, stretchX: 1.07 },
      kick: { name: 'BRAWLER LOW KICK', dash: 295, lift: -135, tilt: -10, stretchX: 1.07 },
      celebration: { type: 'knockout-cheer', label: 'STREET KING', jumpSpeed: 490, hops: 1, spin: false, hoverY: 0 },
    },
    sheet: fighterSheet('rook', {}, { scaleX: 0.7489, scaleY: 0.6687 }),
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
