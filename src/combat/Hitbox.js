import { FIGHTER_SCALE } from '../config/matchConfig.js'

export function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x
    && a.y < b.y + b.height && a.y + a.height > b.y
}

export function hurtbox(fighter) {
  const { width, height } = fighter.body
  return { x: fighter.x - width / 2, y: fighter.y - height, width, height }
}

export function strikeBox(fighter, facing, { offset, reach, top, height }) {
  return {
    x: fighter.x + FIGHTER_SCALE * (facing === 1 ? offset : -offset - reach),
    y: fighter.y - top * FIGHTER_SCALE,
    width: reach * FIGHTER_SCALE,
    height: height * FIGHTER_SCALE,
  }
}
