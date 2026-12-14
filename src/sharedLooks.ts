// A scene outfit is local to each client, so every player publishes theirs
// and everyone else applies it to that player's avatar.
import { AvatarBase, engine, Entity, PlayerIdentityData, Schemas } from '@dcl/sdk/ecs'
import { syncEntity } from '@dcl/sdk/network'
import { AvatarShape } from '@dcl/sdk/ecs'
import { getLook, isModified, onLookChanged, readProfile, writeAvatarShape } from './outfit'
import { describeWearables } from './marketplaceApi'
import { Look } from './types'

const SharedLook = engine.defineComponent('catalog::SharedLook', {
  address: Schemas.String,
  /** JSON encoded Look, or '' when the player is back to their profile outfit */
  look: Schemas.String,
  updatedAt: Schemas.Int64
})

export interface OtherPlayer {
  address: string
  name: string
  look: Look
  /** True when they changed their outfit inside this scene */
  styled: boolean
}

let others: OtherPlayer[] = []

export function getOtherPlayers(): OtherPlayer[] {
  return others
}

/** Data from other clients is untrusted, so check its shape before using it. */
function parseLook(json: string): Look | null {
  try {
    const data = JSON.parse(json)
    const isColor = (c: any) => c && [c.r, c.g, c.b].every((n) => typeof n === 'number')
    if (!Array.isArray(data.items) || typeof data.bodyShape !== 'string') return null
    if (![data.skinColor, data.hairColor, data.eyeColor].every(isColor)) return null
    const urns: string[] = data.items.map((i: any) => i?.urn).filter((u: any) => typeof u === 'string')
    return {
      items: urns.slice(0, 32).map((urn) => ({ urn, name: urn.split(':').pop() ?? urn })),
      bodyShape: data.bodyShape,
      skinColor: data.skinColor,
      hairColor: data.hairColor,
      eyeColor: data.eyeColor
    }
  } catch {
    return null
  }
}

export function setupSharedLooks(): void {
  let mine: Entity | null = null

  onLookChanged(() => {
    const address = PlayerIdentityData.getOrNull(engine.PlayerEntity)?.address
    const look = getLook()
    if (!address || !look) return
    if (mine === null) {
      mine = engine.addEntity()
      SharedLook.create(mine, { address, look: '', updatedAt: 0 })
      syncEntity(mine, [SharedLook.componentId])
    }
    const shared = SharedLook.getMutable(mine)
    shared.look = isModified() ? JSON.stringify(look) : ''
    shared.updatedAt = Date.now()
  })

  /** What we last wrote to each remote avatar, so we only write on change */
  const applied = new Map<Entity, string>()
  let elapsed = 0

  engine.addSystem((dt) => {
    elapsed += dt
    if (elapsed < 0.5) return
    elapsed = 0

    const latest = new Map<string, { look: string; updatedAt: number }>()
    for (const [, shared] of engine.getEntitiesWith(SharedLook)) {
      const key = shared.address.toLowerCase()
      const previous = latest.get(key)
      if (!previous || shared.updatedAt > previous.updatedAt) latest.set(key, shared)
    }

    const found: OtherPlayer[] = []
    const present = new Set<Entity>()
    for (const [entity, identity] of engine.getEntitiesWith(PlayerIdentityData)) {
      if (entity === engine.PlayerEntity) continue
      present.add(entity)

      const json = latest.get(identity.address.toLowerCase())?.look ?? ''
      const styled = json ? parseLook(json) : null

      if (applied.get(entity) !== json) {
        if (styled) writeAvatarShape(entity, styled)
        else if (applied.has(entity)) AvatarShape.deleteFrom(entity)
        applied.set(entity, json)
      }

      const look = styled ?? readProfile(entity)
      if (!look) continue
      void describeWearables(look.items)
      found.push({
        address: identity.address,
        name: AvatarBase.getOrNull(entity)?.name || 'Player',
        look,
        styled: !!styled
      })
    }

    for (const entity of applied.keys()) {
      if (!present.has(entity)) applied.delete(entity)
    }
    others = found
  })
}
