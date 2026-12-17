// The player's side of the outfit contest: reads what the server says and asks it for changes.
import { AvatarBase, engine, PlayerIdentityData, Transform } from '@dcl/sdk/ecs'
import { POSITIONS } from './layout'
import { isStateSyncronized } from '@dcl/sdk/network'
import { describeWearables } from '../marketplaceApi'
import { getLook } from '../outfit'
import { Look } from '../types'
import { Contest, Heartbeat, room, Spot, SPOT_COUNT, VOTES_PER_DAY } from './shared'

export interface SpotView {
  owner: string
  name: string
  votes: number
  look: Look | null
  json: string
}

const empty = (): SpotView => ({ owner: '', name: '', votes: 0, look: null, json: '' })
const spots: SpotView[] = Array.from({ length: SPOT_COUNT }, empty)
/** Where the player is in today's challenge */
export type Step = 'idle' | 'dressing' | 'placing'
let step: Step = 'idle'
let explaining = false
/** A street mannequin's outfit being looked at. These are just to try on. */
let display: Look | null = null
let winner: SpotView = empty()
let day = 0
let voted: string[] = []
let votesLeft = VOTES_PER_DAY
let alive = false
let selected = -1
let message = ''
let messageUntil = 0

function parse(json: string): Look | null {
  if (!json) return null
  try {
    const data = JSON.parse(json)
    const look: Look = { ...data, items: data.items.map((i: { urn: string }) => ({ urn: i.urn, name: i.urn.split(':').pop() ?? i.urn })) }
    void describeWearables(look.items)
    return look
  } catch {
    return null
  }
}

export const contest = {
  isLive: () => alive,
  day: () => day,
  spot: (i: number) => spots[i],
  winner: () => winner,
  votesLeft: () => votesLeft,
  me: () => PlayerIdentityData.getOrNull(engine.PlayerEntity)?.address.toLowerCase() ?? '',
  hasVoted: (owner: string) => voted.includes(owner),
  mySpot: () => spots.findIndex((s) => s.owner !== '' && s.owner === contest.me()),
  top: () =>
    spots
      .map((spot, index) => ({ ...spot, index }))
      .filter((s) => s.owner)
      .sort((a, b) => b.votes - a.votes),
  step: (): Step => (contest.mySpot() >= 0 ? 'idle' : step),
  setStep: (value: Step) => {
    step = value
    explaining = false
    selected = -1
    display = null
  },
  isExplaining: () => explaining,
  explain: (value: boolean) => {
    explaining = value
    selected = -1
    display = null
  },
  /** The free pedestal closest to the player, while they are looking for one. -1 otherwise. */
  target: (): number => {
    if (contest.step() !== 'placing') return -1
    const me = Transform.getOrNull(engine.PlayerEntity)?.position
    let best = -1
    let bestDistance = Infinity
    // only among the first pedestals, which are the ones being shown
    const shown = Math.min(POSITIONS.length, Math.max(10, contest.top().length + 4))
    for (let i = 0; i < shown; i++) {
      if (spots[i].owner) continue
      const d = me ? Math.hypot(POSITIONS[i].x - me.x, POSITIONS[i].z - me.z) : i
      if (d < bestDistance) {
        bestDistance = d
        best = i
      }
    }
    return best
  },
  distanceTo: (i: number): number => {
    const me = Transform.getOrNull(engine.PlayerEntity)?.position
    return me ? Math.hypot(POSITIONS[i].x - me.x, POSITIONS[i].z - me.z) : Infinity
  },
  selected: () => selected,
  display: () => display,
  open: (i: number) => {
    selected = i
    display = null
    explaining = false
  },
  openDisplay: (look: Look) => {
    void describeWearables(look.items)
    display = look
    selected = -1
    explaining = false
  },
  close: () => {
    selected = -1
    display = null
  },
  message: () => (Date.now() < messageUntil ? message : ''),

  promote(i: number): void {
    const look = getLook()
    if (!look || !ready()) return
    room.send('promote', { spot: i, name: AvatarBase.getOrNull(engine.PlayerEntity)?.name ?? '', look: JSON.stringify(look) })
  },
  takeDown(i: number): void {
    if (ready()) room.send('takeDown', { spot: i })
  },
  vote(i: number): void {
    if (ready()) room.send('vote', { spot: i, owner: spots[i].owner })
  }
}

function say(text: string): void {
  message = text
  messageUntil = Date.now() + 4000
}

function ready(): boolean {
  if (alive) return true
  say('The voting server is waking up, give it a few seconds.')
  return false
}

export function setupContest(): void {
  room.onMessage('mine', (data) => {
    voted = data.voted
    votesLeft = data.votesLeft
  })
  room.onMessage('notice', (data) => say(data.text))

  let beatValue = 0
  let beatSeen = 0
  let lastHello = 0
  let elapsed = 0
  engine.addSystem((dt) => {
    elapsed += dt
    if (elapsed < 0.3) return
    elapsed = 0

    // Alive means we saw the heartbeat change recently. The first value may be an old snapshot.
    for (const [, beat] of engine.getEntitiesWith(Heartbeat)) {
      if (beat.at !== beatValue) {
        if (beatValue !== 0) beatSeen = Date.now()
        beatValue = beat.at
      }
    }
    alive = isStateSyncronized() && Date.now() - beatSeen < 7000

    for (const [, data] of engine.getEntitiesWith(Spot)) {
      const view = spots[data.index]
      if (!view) continue
      if (view.json !== data.look) {
        view.json = data.look
        view.look = parse(data.look)
      }
      view.owner = data.owner
      view.name = data.name
      view.votes = data.votes
    }
    for (const [, data] of engine.getEntitiesWith(Contest)) {
      if (data.day !== day) {
        day = data.day
        lastHello = 0
      }
      if (winner.json !== data.winnerLook) winner = { ...empty(), json: data.winnerLook, look: parse(data.winnerLook) }
      winner.name = data.winnerName
      winner.votes = data.winnerVotes
    }

    if (alive && Date.now() - lastHello > 30000) {
      lastHello = Date.now()
      room.send('hello', { at: lastHello })
    }
  })
}
