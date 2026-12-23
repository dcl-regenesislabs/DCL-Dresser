// The local player's outfit, applied to their real avatar with Scene Wearables:
// https://docs.decentraland.org/creator/scenes-sdk7/interactivity/avatars/scene-wearables
// It only shows inside this scene and never changes the player's profile.
import { AvatarBase, AvatarEquippedData, AvatarShape, engine, Entity } from '@dcl/sdk/ecs'
import { describeWearables, itemUrn } from './marketplaceApi'
import { Look, RGB, Worn } from './types'

export const BODY_MALE = 'urn:decentraland:off-chain:base-avatars:BaseMale'
export const BODY_FEMALE = 'urn:decentraland:off-chain:base-avatars:BaseFemale'
const MAX_WEARABLES = 32
const MAX_SAVED = 6

/** What the player's profile says they wear. Null until the avatar has loaded. */
let profile: Look | null = null
/** What they wear in this scene. */
let current: Look | null = null
let modified = false
const saved: Look[] = []
const listeners: Array<() => void> = []

/** Earlier outfits, so edits can be undone and redone */
interface Snapshot {
  look: Look
  modified: boolean
}
const undoStack: Snapshot[] = []
const redoStack: Snapshot[] = []
const MAX_HISTORY = 30
/** While true the avatar shows the profile outfit, for comparing before and after */
let comparing = false

function snapshot(): Snapshot | null {
  return current ? { look: copyLook(current), modified } : null
}

/** Call before changing the outfit */
function remember(): void {
  const before = snapshot()
  if (!before) return
  undoStack.push(before)
  if (undoStack.length > MAX_HISTORY) undoStack.shift()
  redoStack.length = 0
}

function restore(from: Snapshot[], to: Snapshot[]): void {
  const target = from.pop()
  const now = snapshot()
  if (!target || !now) return
  to.push(now)
  current = copyLook(target.look)
  modified = target.modified
  void describeWearables(current.items)
  apply()
}

export function undo(): void {
  restore(undoStack, redoStack)
}

export function redo(): void {
  restore(redoStack, undoStack)
}

export function canUndo(): boolean {
  return undoStack.length > 0
}

export function canRedo(): boolean {
  return redoStack.length > 0
}

export function isComparing(): boolean {
  return comparing
}

/** Switches between the outfit being built and the player's own, to compare them */
export function toggleCompare(): void {
  if (!modified) return
  comparing = !comparing
  apply()
}

export function getVisibleLook(): Look | null {
  return comparing ? profile : current
}

export function getLook(): Look | null {
  return current
}

export function isModified(): boolean {
  return modified
}

export function getSavedLooks(): Look[] {
  return saved
}

export function onLookChanged(listener: () => void): void {
  listeners.push(listener)
}

export function isWearing(urn: string): boolean {
  return !!current?.items.some((i) => itemUrn(i.urn) === itemUrn(urn))
}

function copyLook(look: Look): Look {
  return {
    items: look.items.map((i) => ({ ...i })),
    bodyShape: look.bodyShape,
    skinColor: { ...look.skinColor },
    hairColor: { ...look.hairColor },
    eyeColor: { ...look.eyeColor }
  }
}

/** Builds a Look from the profile data of any player entity. */
export function readProfile(entity: Entity): Look | null {
  const base = AvatarBase.getOrNull(entity)
  const equipped = AvatarEquippedData.getOrNull(entity)
  if (!base || !equipped) return null
  return {
    items: equipped.wearableUrns.map((urn) => ({ urn, name: urn.split(':').pop() ?? urn })),
    bodyShape: base.bodyShapeUrn,
    skinColor: base.skinColor ?? { r: 0.6, g: 0.46, b: 0.36 },
    hairColor: base.hairColor ?? { r: 0.28, g: 0.14, b: 0 },
    eyeColor: base.eyesColor ?? { r: 0.37, g: 0.22, b: 0.1 }
  }
}

/** Waits for the player's avatar data, and picks up Backpack changes made while in the scene. */
export function setupOutfit(): void {
  let lastProfile = ''
  engine.addSystem(() => {
    const latest = readProfile(engine.PlayerEntity)
    if (!latest) return
    const key = JSON.stringify(latest)
    if (key === lastProfile) return
    lastProfile = key
    profile = latest
    if (!modified) current = copyLook(latest)
    void describeWearables(profile.items)
    if (current) void describeWearables(current.items)
  })
}

function apply(): void {
  if (!current) return
  if (!modified || comparing) {
    AvatarShape.deleteFrom(engine.PlayerEntity)
  } else {
    writeAvatarShape(engine.PlayerEntity, current)
  }
  for (const listener of listeners) listener()
}

export function writeAvatarShape(entity: Entity, look: Look): void {
  AvatarShape.createOrReplace(entity, {
    id: '',
    emotes: [],
    forceRender: [],
    wearables: look.items.map((i) => i.urn),
    bodyShape: look.bodyShape,
    skinColor: look.skinColor,
    hairColor: look.hairColor,
    eyeColor: look.eyeColor
  })
}

function change(edit: (look: Look) => void): void {
  if (!current) return
  remember()
  comparing = false
  edit(current)
  modified = true
  apply()
}

/** Puts an item on, replacing whatever is in the same slot. Clicking a worn item takes it off. */
export function toggleItem(item: Worn): void {
  if (isWearing(item.urn)) {
    removeItem(item.urn)
    return
  }
  change((look) => {
    // A full-body skin covers everything else, so it comes off when trying on anything
    look.items = look.items.filter((i) => i.category !== item.category && i.category !== 'skin')
    look.items.push({ urn: item.urn, name: item.name, category: item.category, marketPath: item.marketPath })
    look.items = look.items.slice(-MAX_WEARABLES)
  })
}

export function removeItem(urn: string): void {
  // An empty wearable list means "use the profile outfit", so one item always stays on
  if (!current || current.items.length <= 1) return
  change((look) => {
    look.items = look.items.filter((i) => itemUrn(i.urn) !== itemUrn(urn))
  })
}

export function setBodyShape(bodyShape: string): void {
  change((look) => {
    look.bodyShape = bodyShape
  })
}

export function setColor(part: 'skinColor' | 'hairColor' | 'eyeColor', color: RGB): void {
  change((look) => {
    look[part] = { ...color }
  })
}

export function resetToProfile(): void {
  if (!profile) return
  remember()
  comparing = false
  current = copyLook(profile)
  modified = false
  void describeWearables(current.items)
  apply()
}

export function wearLook(look: Look): void {
  remember()
  comparing = false
  current = copyLook(look)
  modified = true
  void describeWearables(current.items)
  apply()
}

/** Saved looks last for the visit. Keeping them longer needs a server. */
export function saveCurrentLook(): void {
  if (!current) return
  saved.unshift(copyLook(current))
  saved.length = Math.min(saved.length, MAX_SAVED)
}

export function deleteSavedLook(index: number): void {
  saved.splice(index, 1)
}
