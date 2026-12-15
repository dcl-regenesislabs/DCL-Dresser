// Plays emotes on the local player. Marketplace emotes are played by URN. The SDK docs only
// list the built-in names, but the desktop explorer loads any emote URN passed this way.
import { executeTask } from '@dcl/sdk/ecs'
import { stopEmote, triggerEmote } from '~system/RestrictedActions'

/** The URN or built-in name last played, so the UI can mark it */
let playing = ''

export function playingEmote(): string {
  return playing
}

/** An emote played recently, kept for the quick bar */
export interface RecentEmote {
  id: string
  name: string
  thumbnail?: string
}

const recent: RecentEmote[] = []
/** Emotes the player pinned to the bar, kept for the visit */
const pinned: RecentEmote[] = []
const MAX_PINNED = 8

export function pinnedEmotes(): RecentEmote[] {
  return pinned
}

export function isPinned(id: string): boolean {
  return pinned.some((e) => e.id === id)
}

export function togglePin(emote: RecentEmote): void {
  const index = pinned.findIndex((e) => e.id === emote.id)
  if (index !== -1) pinned.splice(index, 1)
  else if (pinned.length < MAX_PINNED) pinned.push(emote)
}

/** What the quick bar shows: pinned emotes first, then the latest others */
export function barEmotes(): RecentEmote[] {
  return [...pinned, ...recent.filter((r) => !isPinned(r.id)).slice(0, 4)]
}

export function recentEmotes(): RecentEmote[] {
  return recent
}

export function playEmote(emote: string, info?: { name: string; thumbnail?: string }): void {
  const known = recent.findIndex((r) => r.id === emote)
  const entry = known === -1 ? { id: emote, name: info?.name ?? emote, thumbnail: info?.thumbnail } : recent.splice(known, 1)[0]
  recent.unshift(entry)
  recent.length = Math.min(recent.length, 6)
  playing = emote
  executeTask(async () => {
    try {
      await triggerEmote({ predefinedEmote: emote })
    } catch (error) {
      console.error('[emotes] could not play', emote, error)
    }
  })
}

export function stopPlaying(): void {
  playing = ''
  executeTask(async () => {
    try {
      await stopEmote({})
    } catch (error) {
      console.error('[emotes] could not stop', error)
    }
  })
}
