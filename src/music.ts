// Background music for the whole scene.
// "Chill lofi inspired" by omfgdude, loop edit by qubodup, CC0: https://opengameart.org/content/chill-lofi-inspired-loop-edit
import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'

const VOLUME = 0.25

let speaker: Entity | null = null
let on = true

export function isMusicOn(): boolean {
  return on
}

export function toggleMusic(): void {
  if (speaker === null) return
  on = !on
  AudioSource.getMutable(speaker).volume = on ? VOLUME : 0
}

export function setupMusic(): void {
  speaker = engine.addEntity()
  Transform.create(speaker)
  AudioSource.create(speaker, {
    audioClipUrl: 'assets/audio/chill-lofi-loop.ogg',
    playing: true,
    loop: true,
    volume: VOLUME,
    global: true
  })
}
