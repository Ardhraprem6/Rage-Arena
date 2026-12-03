import Phaser from 'phaser'
import { VIEW } from './matchConfig.js'

export function fitPixelViewport(game) {
  const host = game.canvas.parentElement

  function frameScene(scene) {
    const { width, height } = game.scale.gameSize
    scene.cameras.main.setSize(width, height)
      .setZoom(width / VIEW.width, height / VIEW.height)
      .centerOn(VIEW.width / 2, VIEW.height / 2)
  }

  const scenes = game.scene.getScenes(false)
  for (const scene of scenes) {
    scene.sys.events.on(Phaser.Scenes.Events.START, () => frameScene(scene))
  }

  function resize() {
    if (!host.clientWidth || !host.clientHeight) return
    const fit = Math.min(host.clientWidth / VIEW.width, host.clientHeight / VIEW.height)
    // Match the fitted screen in device pixels, with a 4K limit on the render surface.
    const density = Math.min(fit * (window.devicePixelRatio || 1), 3)
    const width = Math.max(1, Math.round(VIEW.width * density))
    const height = Math.max(1, Math.round(VIEW.height * density))
    const { gameSize } = game.scale
    if (width !== gameSize.width || height !== gameSize.height) game.scale.setGameSize(width, height)
    for (const scene of scenes) {
      if (scene.cameras.main) frameScene(scene)
    }
  }

  const observer = new ResizeObserver(resize)
  observer.observe(host)
  window.addEventListener('resize', resize)
  resize()

  game.events.once(Phaser.Core.Events.DESTROY, () => {
    observer.disconnect()
    window.removeEventListener('resize', resize)
  })
}
