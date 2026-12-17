// Runs on Decentraland's Multiplayer Server: owns the pedestals, the votes and the daily winner.
import { engine, Entity, PlayerIdentityData } from '@dcl/sdk/ecs'
import { syncEntity } from '@dcl/sdk/network'
import { Storage } from '@dcl/sdk/server'
import { getRealm } from '~system/Runtime'
import { dayOf } from './challenges'
import { cleanLook, Contest, Heartbeat, room, SharedLook, Spot, SPOT_COUNT, VOTES_PER_DAY } from './shared'

interface Entry {
  owner: string
  name: string
  look: string
  voters: string[]
}

interface State {
  day: number
  spots: Array<Entry | null>
  /** How many votes each wallet has cast today */
  cast: Record<string, number>
  winner: { name: string; look: string; votes: number }
}

const KEY = 'outfit-contest'
const fresh = (): State => ({
  day: dayOf(Date.now()),
  spots: Array.from({ length: SPOT_COUNT }, () => null),
  cast: {},
  winner: { name: '', look: '', votes: 0 }
})

let state = fresh()
let dirty = false
let saving = false
let preview = false
const spotEntities: Entity[] = []
let contestEntity: Entity
const wallets = new Map<string, boolean>()

function publishSpot(i: number): void {
  const entry = state.spots[i]
  const spot = Spot.getMutable(spotEntities[i])
  spot.owner = entry?.owner ?? ''
  spot.name = entry?.name ?? ''
  spot.look = entry?.look ?? ''
  spot.votes = entry?.voters.length ?? 0
}

function publishContest(): void {
  const contest = Contest.getMutable(contestEntity)
  contest.day = state.day
  contest.winnerName = state.winner.name
  contest.winnerLook = state.winner.look
  contest.winnerVotes = state.winner.votes
}

function sendMine(address: string): void {
  const voted = state.spots.filter((e) => e?.voters.includes(address)).map((e) => e!.owner)
  room.send('mine', { voted, votesLeft: Math.max(0, VOTES_PER_DAY - (state.cast[address] ?? 0)) }, { to: [address] })
}

function notice(address: string, text: string): void {
  room.send('notice', { text }, { to: [address] })
}

/** At UTC midnight the most voted outfit becomes the winner and the pedestals empty out */
function rollOver(): void {
  const today = dayOf(Date.now())
  if (state.day === today) return
  let best: Entry | null = null
  for (const entry of state.spots) {
    if (entry && entry.voters.length > (best?.voters.length ?? 0)) best = entry
  }
  const winner = best ? { name: best.name, look: best.look, votes: best.voters.length } : state.winner
  state = { ...fresh(), winner }
  dirty = true
  for (let i = 0; i < SPOT_COUNT; i++) publishSpot(i)
  publishContest()
}

async function save(): Promise<void> {
  if (!dirty || saving) return
  saving = true
  dirty = false
  const ok = await Storage.set(KEY, JSON.stringify(state))
  if (!ok) dirty = true
  saving = false
}

/** Guests are free to create, so only signed in wallets can vote */
async function hasWallet(address: string): Promise<boolean> {
  if (preview) return true
  if (wallets.get(address)) return true
  try {
    const response = await fetch(`https://peer.decentraland.org/lambdas/profiles/${address}`)
    const data = await response.json()
    const ok = !!data?.avatars?.[0]?.hasConnectedWeb3
    wallets.set(address, ok)
    return ok
  } catch (error) {
    console.error('[SERVER] could not check the profile of a voter', error)
    return false
  }
}

function validSpot(i: number): boolean {
  return Number.isInteger(i) && i >= 0 && i < SPOT_COUNT
}

export async function startServer(): Promise<void> {
  contestEntity = engine.addEntity()
  Contest.create(contestEntity, { day: state.day, winnerName: '', winnerLook: '', winnerVotes: 0 })
  syncEntity(contestEntity, [Contest.componentId], 1)
  const heart = engine.addEntity()
  Heartbeat.create(heart, { at: Date.now() })
  for (let i = 0; i < SPOT_COUNT; i++) {
    const entity = engine.addEntity()
    Spot.create(entity, { index: i, owner: '', name: '', look: '', votes: 0 })
    syncEntity(entity, [Spot.componentId], 100 + i)
    spotEntities.push(entity)
  }

  try {
    preview = !!(await getRealm({})).realmInfo?.isPreview
  } catch {
    preview = false
  }
  try {
    const raw = await Storage.get<string>(KEY)
    if (raw) {
      const saved = JSON.parse(raw) as State
      if (Array.isArray(saved.spots) && typeof saved.day === 'number') {
        state = { ...fresh(), ...saved }
        state.spots = Array.from({ length: SPOT_COUNT }, (_, i) => saved.spots[i] ?? null)
      }
    }
  } catch (error) {
    console.error('[SERVER] could not load the contest', error)
  }
  for (let i = 0; i < SPOT_COUNT; i++) publishSpot(i)
  publishContest()
  rollOver()
  // Only now: clients treat the heartbeat as "the server is ready"
  syncEntity(heart, [Heartbeat.componentId], 2)

  room.onMessage('hello', (_data, context) => {
    if (context) sendMine(context.from.toLowerCase())
  })

  room.onMessage('promote', (data, context) => {
    if (!context) return
    const address = context.from.toLowerCase()
    rollOver()
    if (!validSpot(data.spot)) return
    const look = cleanLook(data.look)
    if (!look) return notice(address, "That outfit couldn't be read. Try again.")
    if (state.spots[data.spot]) return notice(address, 'Someone just took that pedestal. Try another one.')
    if (state.spots.some((e) => e?.owner === address)) return notice(address, 'You already have an outfit up. Take it down first.')
    const name = data.name.replace(/[<>]/g, '').trim().slice(0, 24) || `${address.slice(0, 6)}..`
    state.spots[data.spot] = { owner: address, name, look, voters: [] }
    dirty = true
    publishSpot(data.spot)
    notice(address, 'Your outfit is up. Get people to vote!')
  })

  room.onMessage('takeDown', (data, context) => {
    if (!context || !validSpot(data.spot)) return
    const address = context.from.toLowerCase()
    const entry = state.spots[data.spot]
    if (entry?.owner !== address) return
    state.spots[data.spot] = null
    dirty = true
    publishSpot(data.spot)
    // its votes are gone, so the people who cast them no longer show as having voted
    for (const voter of entry.voters) sendMine(voter)
    notice(address, 'Outfit taken down.')
  })

  room.onMessage('vote', async (data, context) => {
    if (!context || !validSpot(data.spot)) return
    const address = context.from.toLowerCase()
    if (!(await hasWallet(address))) return notice(address, 'Sign in with a wallet to vote.')
    rollOver()
    const entry = state.spots[data.spot]
    if (!entry || entry.owner !== data.owner) return notice(address, 'That outfit was just taken down.')
    // In the preview you can vote for yourself, or nobody could test this alone
    if (entry.owner === address && !preview) return notice(address, "You can't vote for your own outfit.")
    if (entry.voters.includes(address)) return notice(address, 'You already voted for this one.')
    if ((state.cast[address] ?? 0) >= VOTES_PER_DAY) return notice(address, 'You used all your votes for today.')
    entry.voters.push(address)
    // Counted per day, so taking an outfit down and back up doesn't refund votes
    state.cast[address] = (state.cast[address] ?? 0) + 1
    dirty = true
    publishSpot(data.spot)
    sendMine(address)
    notice(address, `Voted for ${entry.name}`)
  })

  const looks = new Map<string, Entity>()
  room.onMessage('look', (data, context) => {
    if (!context) return
    const address = context.from.toLowerCase()
    const look = data.look ? cleanLook(data.look) : ''
    let entity = looks.get(address)
    if (entity === undefined || !SharedLook.getOrNull(entity)) {
      entity = engine.addEntity()
      SharedLook.create(entity, { address, look, updatedAt: Date.now() })
      syncEntity(entity, [SharedLook.componentId])
      looks.set(address, entity)
    } else {
      const shared = SharedLook.getMutable(entity)
      shared.look = look
      shared.updatedAt = Date.now()
    }
  })

  let beat = 0
  let flush = 0
  engine.addSystem((dt) => {
    beat += dt
    flush += dt
    if (beat >= 2) {
      beat = 0
      Heartbeat.getMutable(heart).at = Date.now()
      rollOver()
      // forget the outfits of players who left
      const here = new Set<string>()
      for (const [, id] of engine.getEntitiesWith(PlayerIdentityData)) here.add(id.address.toLowerCase())
      for (const [address, entity] of looks) {
        if (here.size > 0 && !here.has(address)) {
          engine.removeEntity(entity)
          looks.delete(address)
        }
      }
    }
    if (flush >= 3) {
      flush = 0
      void save()
    }
  })
  console.log('[SERVER] outfit contest ready')
}
