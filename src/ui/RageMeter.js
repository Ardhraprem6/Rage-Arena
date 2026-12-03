import { RAGE, SIM_FPS } from '../config/matchConfig.js'
import { COLORS, label } from './ArcadeUI.js'

export class RageMeter {
  constructor(scene, x, y, color, key) {
    this.color = color
    this.key = key
    const track = []
    this.segments = Array.from({ length: RAGE.hitsToCharge }, (_, index) => {
      const offset = 136 + index * 27
      track.push(scene.add.rectangle(offset, 0, 23, 9, 0x2d1e25).setOrigin(0, 0.5).setStrokeStyle(1, 0x5c413c))
      return scene.add.rectangle(offset, 0, 23, 9, color).setOrigin(0, 0.5)
    })
    this.caption = label(scene, 0, 0, 'RAGE', { size: 14, mono: true, origin: [0, 0.5] })
    this.root = scene.add.container(x, y, [...track, ...this.segments, this.caption])
  }

  sync(fighter) {
    const { rageActive, rageFrames, rageReady, rageCharge } = fighter
    const lit = rageActive ? rageFrames * RAGE.hitsToCharge / RAGE.durationFrames : rageCharge
    for (const [index, segment] of this.segments.entries()) {
      const fill = Math.max(0, Math.min(1, lit - index))
      segment.setVisible(fill > 0).setScale(fill, 1).setFillStyle(rageActive ? 0xffca6f : this.color)
    }
    const ready = this.key ? `RAGE READY [${this.key}]` : 'RAGE READY'
    const caption = rageActive ? `RAGE ${(rageFrames / SIM_FPS).toFixed(1)}s` : rageReady ? ready : 'RAGE'
    this.caption.setText(caption).setColor(rageActive || rageReady ? '#e8b85c' : COLORS.muted)
  }
}
