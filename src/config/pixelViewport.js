import Phaser from 'phaser'
import { VIEW } from './matchConfig.js'

export function fitPixelViewport(game) {
  const host = game.canvas.parentElement
  let fullBleed = false

  function frameScene(scene) {
    const { width, height } = game.scale.gameSize
    const zoom = Math.min(width / VIEW.width, height / VIEW.height)
    scene.cameras.main.setSize(width, height)
      .setZoom(zoom)
      .centerOn(VIEW.width / 2, VIEW.height / 2)
  }

  const scenes = game.scene.getScenes(false)
  for (const scene of scenes) {
    scene.sys.events.on(Phaser.Scenes.Events.START, () => {
      fullBleed = scene.sys.settings.key === 'Fight'
      resize()
    })
  }

  function resize() {
    if (!host.clientWidth || !host.clientHeight) return
    const fit = Math.min(host.clientWidth / VIEW.width, host.clientHeight / VIEW.height)
    const cssWidth = fullBleed ? host.clientWidth : VIEW.width * fit
    const cssHeight = fullBleed ? host.clientHeight : VIEW.height * fit
    const density = Math.min(window.devicePixelRatio || 1, 3840 / cssWidth, 2160 / cssHeight)
    const width = Math.max(1, Math.round(cssWidth * density))
    const height = Math.max(1, Math.round(cssHeight * density))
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
