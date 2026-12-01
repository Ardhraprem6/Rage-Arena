export function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x
    && a.y < b.y + b.height && a.y + a.height > b.y
}

export function hurtbox(fighter) {
  const { width, height } = fighter.config.body
  return { x: fighter.x - width / 2, y: fighter.y - height, width, height }
}

export function strikeBox(fighter, facing, { offset, reach, top, height }) {
  return {
    x: facing === 1 ? fighter.x + offset : fighter.x - offset - reach,
    y: fighter.y - top,
    width: reach,
    height,
  }
}
