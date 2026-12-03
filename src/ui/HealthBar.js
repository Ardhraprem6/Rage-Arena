export class HealthBar {
  constructor(scene, x, y, width, height, color, rightToLeft = false) {
    const edge = rightToLeft ? width - 3 : 3
    const origin = rightToLeft ? 1 : 0
    const frame = scene.add.rectangle(0, 0, width, height, 0x1c1a27).setOrigin(0).setStrokeStyle(1, 0x65515e)
    this.trail = scene.add.rectangle(edge, 3, width - 6, height - 6, 0xe2b477).setOrigin(origin, 0)
    this.fill = scene.add.rectangle(edge, 3, width - 6, height - 6, color).setOrigin(origin, 0)
    this.color = color
    this.root = scene.add.container(x, y, [frame, this.trail, this.fill])
    this.reset()
  }

  reset() {
    this.remaining = 1
    this.trailing = 1
    this.delay = 0
    this.draw()
  }

  update(fraction, frames) {
    if (fraction < this.remaining) this.delay = 10
    this.remaining = fraction
    this.delay = Math.max(0, this.delay - frames)
    if (!this.delay) this.trailing = Math.max(fraction, this.trailing - frames * 0.014)
    this.draw()
  }

  draw() {
    this.trail.setScale(this.trailing, 1).setVisible(this.trailing > 0)
    this.fill.setScale(this.remaining, 1).setVisible(this.remaining > 0)
      .setFillStyle(this.remaining <= 0.25 ? 0xf04555 : this.color)
  }
}
