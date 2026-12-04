export const GEAR_TEXTURE = 'armory-gear'
export const GEAR_ART = 'armory-gear.png'
export const GEAR_ICON_SIZE = 40
export const DEFAULT_WEAPON_ID = 'soul-scythe'

const weapon = (item, { startup, active, recovery, damage, reach, knockback }) => ({
  ...item,
  type: 'weapon',
  move: {
    startup, active, recovery, damage, knockback, hitstun: 17 + Math.floor(damage / 5), blockstun: 9,
    hitbox: { offset: 22, reach, top: 154, height: 50 },
  },
})

export const GEAR = [
  weapon({
    id: 'soul-scythe',
    name: 'Soul Scythe',
    price: 0,
    texture: 'soul-scythe',
    icon: null,
    iconPath: 'assets/weapons/soul-scythe.png',
    color: 0xb85cff,
    span: 174,
    aspect: 292 / 440,
    gripOrigin: [0.27, 0.66],
    idleAngle: 16,
    startupAngle: -52,
    activeAngle: 86,
    followForearm: 0.78,
  }, { startup: 16, active: 6, recovery: 24, damage: 34, reach: 136, knockback: 490 }),
  weapon({
    id: 'spark-knuckles', name: 'Spark Knuckles', price: 180, icon: 0, color: 0xffb65e, span: 40,
    gripOrigin: [0.5, 0.5], idleAngle: 0, startupAngle: -18, activeAngle: 0, followForearm: 0.75,
  }, { startup: 7, active: 4, recovery: 15, damage: 18, reach: 67, knockback: 340 }),
  weapon({
    id: 'street-baton', name: 'Street Baton', price: 580, icon: 1, color: 0x91b6dd, span: 82,
    gripOrigin: [0.24, 0.5], idleAngle: -68, startupAngle: -115, activeAngle: 4, followForearm: 0.82,
  }, { startup: 11, active: 5, recovery: 19, damage: 24, reach: 101, knockback: 420 }),
  weapon({
    id: 'carbon-staff', name: 'Carbon Staff', price: 1480, icon: 2, color: 0x6ae9d8, span: 124,
    gripOrigin: [0.42, 0.5], idleAngle: -72, startupAngle: -120, activeAngle: 2, followForearm: 0.85,
  }, { startup: 15, active: 5, recovery: 23, damage: 31, reach: 131, knockback: 465 }),
  weapon({
    id: 'pulse-blade', name: 'Pulse Blade', price: 3800, icon: 3, color: 0xff707f, span: 128,
    gripOrigin: [0.22, 0.5], idleAngle: -66, startupAngle: -118, activeAngle: 4, followForearm: 0.85,
  }, { startup: 23, active: 5, recovery: 31, damage: 42, reach: 128, knockback: 535 }),
  { id: 'padded-vest', name: 'Padded Vest', type: 'armor', price: 160, icon: 4, resistance: 8, weight: 0, color: 0xd7b18e },
  { id: 'street-guard', name: 'Street Guard', type: 'armor', price: 550, icon: 5, resistance: 15, weight: 4, color: 0x9db6dd },
  { id: 'carbon-plate', name: 'Carbon Plate', type: 'armor', price: 1320, icon: 6, resistance: 24, weight: 8, color: 0x72dfca },
  { id: 'impact-shell', name: 'Impact Shell', type: 'armor', price: 2650, icon: 7, resistance: 33, weight: 12, color: 0xf5a580 },
]

export function getGear(id) {
  return GEAR.find((item) => item.id === id) ?? null
}

export function getLoadout(profile, side, mode) {
  const equipped = side === 1 && mode === 'cpu' ? null : profile.loadouts[side]
  return { weapon: getGear(equipped?.weapon), armor: getGear(equipped?.armor) }
}

export function gearDescription(item) {
  return item.type === 'weapon'
    ? `${item.move.damage} damage · ${item.move.startup} frame startup`
    : `${item.resistance}% less damage${item.weight ? ` · ${item.weight}% slower movement` : ''}`
}

export function movementWithArmor(speed, armor) {
  return Math.round(speed * (1 - (armor?.weight ?? 0) / 100))
}
