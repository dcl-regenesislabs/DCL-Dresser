// What the server and the players' clients both know about the outfit contest.
// The server is the only one that writes these; clients read them and send messages.
import { engine, Schemas } from '@dcl/sdk/ecs'
import { isServer, registerMessages } from '@dcl/sdk/network'
import { AUTH_SERVER_PEER_ID } from '@dcl/sdk/network/message-bus-sync'
import { POSITIONS } from './layout'

export const SPOT_COUNT = POSITIONS.length
export const VOTES_PER_DAY = 5

/** One pedestal. owner is '' while nobody has claimed it today. */
export const Spot = engine.defineComponent('dresser::Spot', {
  index: Schemas.Int,
  owner: Schemas.String,
  name: Schemas.String,
  look: Schemas.String,
  votes: Schemas.Int
})

export const Contest = engine.defineComponent('dresser::Contest', {
  day: Schemas.Int,
  winnerName: Schemas.String,
  winnerLook: Schemas.String,
  winnerVotes: Schemas.Int
})

export const Heartbeat = engine.defineComponent('dresser::Heartbeat', {
  at: Schemas.Int64
})

/** What a player is wearing in this scene, so everyone else can see it */
export const SharedLook = engine.defineComponent('dresser::SharedLook', {
  address: Schemas.String,
  /** JSON encoded Look, or '' when the player is back to their profile outfit */
  look: Schemas.String,
  updatedAt: Schemas.Int64
})

if (isServer()) {
  const serverOnly = (v: { senderAddress: string }) => v.senderAddress === AUTH_SERVER_PEER_ID
  Spot.validateBeforeChange(serverOnly)
  Contest.validateBeforeChange(serverOnly)
  Heartbeat.validateBeforeChange(serverOnly)
  SharedLook.validateBeforeChange(serverOnly)
}

export const room = registerMessages({
  // client -> server
  hello: Schemas.Map({ at: Schemas.Int64 }),
  promote: Schemas.Map({ spot: Schemas.Int, name: Schemas.String, look: Schemas.String }),
  takeDown: Schemas.Map({ spot: Schemas.Int }),
  vote: Schemas.Map({ spot: Schemas.Int, owner: Schemas.String }),
  look: Schemas.Map({ look: Schemas.String }),
  // server -> client
  mine: Schemas.Map({ voted: Schemas.Array(Schemas.String), votesLeft: Schemas.Int }),
  notice: Schemas.Map({ text: Schemas.String })
})

/** A Look as it travels: only urns, body and colors. Returns '' if it isn't a valid outfit. */
export function cleanLook(json: string): string {
  if (json.length > 8000) return ''
  try {
    const data = JSON.parse(json)
    const color = (c: any) => {
      if (!c || ![c.r, c.g, c.b].every((n) => typeof n === 'number' && isFinite(n))) throw new Error('color')
      return { r: c.r, g: c.g, b: c.b }
    }
    const urn = (u: any): u is string => typeof u === 'string' && u.length < 250 && u.toLowerCase().startsWith('urn:decentraland:')
    if (!Array.isArray(data.items) || !urn(data.bodyShape)) return ''
    const items = data.items.map((i: any) => i?.urn).filter(urn).slice(0, 32).map((u: string) => ({ urn: u }))
    if (items.length === 0) return ''
    return JSON.stringify({
      items,
      bodyShape: data.bodyShape,
      skinColor: color(data.skinColor),
      hairColor: color(data.hairColor),
      eyeColor: color(data.eyeColor)
    })
  } catch {
    return ''
  }
}
