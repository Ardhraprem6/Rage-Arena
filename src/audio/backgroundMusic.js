import Phaser from 'phaser'

export const MUSIC_TRACK = 'japanese-dojo-brawl'

export function startBackgroundMusic(scene) {
  const { cache, game, registry, sound } = scene
  if (!cache.audio.exists(MUSIC_TRACK)) return

  const track = sound.add(MUSIC_TRACK, { loop: true, volume: 0.31 })
  const sync = () => {
    if (sound.locked) return
    if (registry.get('settings').music) {
      if (!track.isPlaying) track.play()
    } else if (track.isPlaying) track.stop()
  }

  // Phaser unlocks Web Audio on the first permitted key or pointer gesture.
  sound.on(Phaser.Sound.Events.UNLOCKED, sync)
  registry.events.on('changedata-settings', sync)
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    sound.off(Phaser.Sound.Events.UNLOCKED, sync)
    registry.events.off('changedata-settings', sync)
  })
  sync()
}
