// What makes the city a dress-up city: mannequins and passers-by wearing outfits
// built from Marketplace items that are selling, and billboards of best sellers.
import {
  AvatarShape,
  Billboard,
  BillboardMode,
  ColliderLayer,
  engine,
  Entity,
  executeTask,
  GltfContainer,
  InputAction,
  Material,
  MaterialTransparencyMode,
  MeshCollider,
  MeshRenderer,
  pointerEventsSystem,
  TextAlignMode,
  TextShape,
  Transform
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { fetchBestSellers, fetchCatalog, thumbnailUrl } from './marketplaceApi'
import { BODY_FEMALE, BODY_MALE, getLook, isWearing, toggleItem, wearLook } from './outfit'
import { CatalogItem, Look, RGB } from './types'
import { placeChatter, TALKERS_PER_STREET } from './chatter'
import { contest } from './vote/client'

const CENTER = 256
/**
 * Display mannequins along three of the streets that leave the square (the east one is Emote Street).
 * They are only for trying things on. They go north, south, west, north, south, west...
 * which is Old but Gold, Trending, Fresh.
 */
const PEDESTALS = [44, 72, 104, 136, 164].flatMap((out) =>
  [-6.2, 6.2].flatMap((side) => [
    { x: CENTER + side, z: CENTER + out, yaw: side < 0 ? 90 : 270 },
    { x: CENTER + side, z: CENTER - out, yaw: side < 0 ? 90 : 270 },
    { x: CENTER - out, z: CENTER + side, yaw: side < 0 ? 0 : 180 }
  ])
)
const MANNEQUINS = PEDESTALS.length
const PER_STREET = MANNEQUINS / 3
const SQUARE_WALKERS = 6
const WALKERS_PER_STREET = 3
/** Benches with someone on them, in each street */
const SITTERS_PER_STREET = 3
type StreetName = 'gold' | 'trending' | 'emotes' | 'fresh'
const PEDESTAL_TOP = 0.85

const SLOTS = ['upper_body', 'lower_body', 'feet', 'hair']
/** Slots a player keeps when they put on someone else's outfit */
const FACE = ['eyes', 'eyebrows', 'mouth', 'facial_hair']

const SKIN: RGB[] = [
  { r: 0.95, g: 0.76, b: 0.65 },
  { r: 0.8, g: 0.61, b: 0.47 },
  { r: 0.6, g: 0.46, b: 0.36 },
  { r: 0.36, g: 0.24, b: 0.18 }
]
const HAIR: RGB[] = [
  { r: 0.1, g: 0.08, b: 0.06 },
  { r: 0.28, g: 0.14, b: 0 },
  { r: 0.85, g: 0.7, b: 0.4 },
  { r: 0.6, g: 0.15, b: 0.1 },
  { r: 0.45, g: 0.3, b: 0.75 }
]

function any<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

function buildLooks(pools: CatalogItem[][], count: number, street?: Look['street']): Look[] {
  const looks: Look[] = []
  const used = new Map<string, number>()
  for (let i = 0; i < count; i++) {
    const female = i % 2 === 0
    const shape = female ? 'BaseFemale' : 'BaseMale'
    const items: Look['items'] = []
    for (const pool of pools) {
      const fitting = pool.filter((item) => item.bodyShapes.length === 0 || item.bodyShapes.includes(shape))
      if (fitting.length === 0) continue
      // one of the pieces worn least so far, so outfits only start repeating once a pool runs out
      const least = Math.min(...fitting.map((item) => used.get(item.urn) ?? 0))
      const { urn, name, category, marketPath, price } = any(fitting.filter((item) => (used.get(item.urn) ?? 0) === least))
      used.set(urn, least + 1)
      items.push({ urn, name, category, marketPath, forSale: price !== null })
    }
    looks.push({
      items,
      street,
      bodyShape: female ? BODY_FEMALE : BODY_MALE,
      skinColor: any(SKIN),
      hairColor: any(HAIR),
      eyeColor: { r: 0.37, g: 0.22, b: 0.1 }
    })
  }
  return looks
}

/** Puts the outfit on the player, who keeps their own face */
function copy(look: Look): void {
  const mine = getLook()
  if (!mine) return
  wearLook({ ...look, items: [...mine.items.filter((i) => i.category && FACE.includes(i.category)), ...look.items] })
}

function dress(entity: Entity, id: string, look: Look): void {
  AvatarShape.createOrReplace(entity, {
    id,
    name: '',
    emotes: [],
    wearables: look.items.map((i) => i.urn),
    bodyShape: look.bodyShape,
    skinColor: look.skinColor,
    hairColor: look.hairColor,
    eyeColor: look.eyeColor
  })
}

/** An invisible box around an avatar, since avatars themselves can't be clicked */
function hitBox(parent: Entity, label: string, button: InputAction, onUse: () => void): void {
  const box = engine.addEntity()
  Transform.create(box, { parent, position: Vector3.create(0, 1, 0), scale: Vector3.create(0.9, 2, 0.9) })
  MeshCollider.setBox(box, ColliderLayer.CL_POINTER)
  pointerEventsSystem.onPointerDown(
    { entity: box, opts: { button, hoverText: label, maxDistance: 10 } },
    onUse
  )
}

function placeMannequins(looks: Look[]): void {
  looks.forEach((look, i) => {
    const { x, z, yaw } = PEDESTALS[i]
    const stand = engine.addEntity()
    Transform.create(stand, { position: Vector3.create(x, 0, z), scale: Vector3.create(0.55, 0.5, 0.55) })
    GltfContainer.create(stand, {
      src: 'models/crystal/Platform_03.glb',
      visibleMeshesCollisionMask: ColliderLayer.CL_PHYSICS
    })
    const figure = engine.addEntity()
    Transform.create(figure, {
      position: Vector3.create(x, PEDESTAL_TOP, z),
      rotation: Quaternion.fromEulerDegrees(0, yaw, 0)
    })
    dress(figure, `mannequin-${i}`, look)
    hitBox(figure, 'See this outfit', InputAction.IA_POINTER, () => contest.openDisplay(look))
  })
}

interface Walker {
  entity: Entity
  path: Array<[number, number]>
  leg: number
  done: number
  speed: number
}

function placeWalkers(looks: Record<StreetName, Look[]>, square: Look[]): void {
  const walkers: Walker[] = []
  // Each street has its own walkers, dressed for it. They go out along one side of the
  // planters and come back along the other, turning where there is a gap between them.
  const [near, far, off] = [43.5, 168, 2.8]
  const streets: Array<[StreetName, (out: number, side: number) => [number, number]]> = [
    ['gold', (out, side) => [CENTER + side, CENTER + out]],
    ['trending', (out, side) => [CENTER - side, CENTER - out]],
    ['emotes', (out, side) => [CENTER + out, CENTER - side]],
    ['fresh', (out, side) => [CENTER - out, CENTER + side]]
  ]
  let n = 0
  for (const [name, at] of streets) {
    const loop = [at(near, -off), at(far, -off), at(far, off), at(near, off)]
    const length = 2 * (far - near) + 4 * off
    for (let k = 0; k < WALKERS_PER_STREET; k++, n++) {
      const look = looks[name][k % looks[name].length]
      // spread evenly around the loop
      let leg = 0
      let done = (length * k) / WALKERS_PER_STREET
      for (;;) {
        const [from, to] = [loop[leg], loop[(leg + 1) % loop.length]]
        const span = Math.hypot(to[0] - from[0], to[1] - from[1])
        if (done < span) break
        done -= span
        leg = (leg + 1) % loop.length
      }
      const entity = engine.addEntity()
      Transform.create(entity, { position: Vector3.create(loop[leg][0], 0.05, loop[leg][1]) })
      dress(entity, `walker-${n}`, look)
      hitBox(entity, 'Copy this look', InputAction.IA_POINTER, () => copy(look))
      walkers.push({ entity, path: loop, leg, done, speed: 1.5 })
    }
  }

  // And some around the square, between the rings of pedestals, stepping in to pass the fountain
  // Two lanes, one for each direction
  const lane = (normal: number, byFountain: number): Array<[number, number]> =>
    Array.from({ length: 24 }, (_, i) => {
      const angle = (i / 24) * Math.PI * 2
      const radius = Math.cos(angle) > 0.8 ? byFountain : normal
      return [CENTER + Math.sin(angle) * radius, CENTER + Math.cos(angle) * radius]
    })
  const lanes = [lane(18.5, 11.3), lane(20.7, 13.5).reverse()]
  for (let k = 0; k < SQUARE_WALKERS; k++, n++) {
    const look = square[k % square.length]
    const path = lanes[k % 2]
    const entity = engine.addEntity()
    Transform.create(entity, { position: Vector3.create(path[0][0], 0.05, path[0][1]) })
    dress(entity, `walker-${n}`, look)
    hitBox(entity, 'Copy this look', InputAction.IA_POINTER, () => copy(look))
    walkers.push({ entity, path, leg: (Math.floor(k / 2) * 8) % path.length, done: 0, speed: 1.2 })
  }

  engine.addSystem((dt) => {
    for (const w of walkers) {
      let from = w.path[w.leg]
      let to = w.path[(w.leg + 1) % w.path.length]
      let length = Math.hypot(to[0] - from[0], to[1] - from[1])
      w.done += w.speed * dt
      if (w.done >= length) {
        w.done -= length
        w.leg = (w.leg + 1) % w.path.length
        from = w.path[w.leg]
        to = w.path[(w.leg + 1) % w.path.length]
        length = Math.hypot(to[0] - from[0], to[1] - from[1])
      }
      const t = Math.min(w.done / length, 1)
      const transform = Transform.getMutable(w.entity)
      transform.position = Vector3.create(from[0] + (to[0] - from[0]) * t, 0.05, from[1] + (to[1] - from[1]) * t)
      transform.rotation = Quaternion.fromEulerDegrees(0, (Math.atan2(to[0] - from[0], to[1] - from[1]) * 180) / Math.PI, 0)
    }
  })
}

/**
 * Looping sitting emotes with no prop. Each pose sits differently, so each has its own offset
 * from the middle of a bench: meters forward, up and to the side, and degrees turned.
 */
const EMOTE = 'urn:decentraland:matic:collections-v2:'
export const SITS = [
  { name: 'Ponder', urn: EMOTE + '0xedabe0283a5f87c2ca3d9a6326781c9125d6e556:1', forward: 0.88, up: -0.16, side: 0, turn: 0 },
  { name: 'Eased', urn: EMOTE + '0xd6b836dc71523785435b02494f5d2f18f8300983:0', forward: 0.71, up: -0.18, side: 0, turn: 0 },
  { name: 'Chillin', urn: EMOTE + '0xc7625c0cbde77cbe927572893be3cb6b53c2cb5c:0', forward: 0.27, up: -0.16, side: 0, turn: 60 },
  { name: 'Campfire', urn: EMOTE + '0xf9d6b233594b56fde782a247b4647a4a689f50fe:0', forward: 0.12, up: 0.43, side: 0, turn: 0 }
]
type Sit = (typeof SITS)[number]

/** How much taller than the original model the benches are. The sits are measured on the original. */
export const BENCH = { height: 1.45 }
const SEAT_TOP = 0.43

function seatTransform(x: number, z: number, yaw: number, sit: Sit) {
  const facing = (yaw * Math.PI) / 180
  return {
    position: Vector3.create(
      x + Math.sin(facing) * sit.forward + Math.cos(facing) * sit.side,
      sit.up + SEAT_TOP * (BENCH.height - 1),
      z + Math.cos(facing) * sit.forward - Math.sin(facing) * sit.side
    ),
    rotation: Quaternion.fromEulerDegrees(0, yaw + sit.turn, 0)
  }
}

/** Benches around the edge of the square, facing in, clear of the arches, trees and stages */
const SQUARE_BENCHES = [-1, 1].flatMap((end) => [
  { x: CENTER + end * 13, z: CENTER - 35.5, yaw: 0 },
  { x: CENTER + end * 13, z: CENTER + 35.5, yaw: 180 },
  { x: CENTER - 35.5, z: CENTER + end * 16, yaw: 90 },
  { x: CENTER + 35.5, z: CENTER + end * 16, yaw: 270 }
])

function placeSquareBenches(): void {
  for (const { x, z, yaw } of SQUARE_BENCHES) {
    const bench = engine.addEntity()
    Transform.create(bench, { position: Vector3.create(x, 0, z), rotation: Quaternion.fromEulerDegrees(0, yaw, 0), scale: Vector3.create(1, BENCH.height, 1) })
    GltfContainer.create(bench, { src: 'models/plaza/bench.glb', visibleMeshesCollisionMask: ColliderLayer.CL_PHYSICS })
  }
}

/** People on the benches of the square and of each street. Street bench positions come from the street model. */
function streetSign(text: string, color: Color4, x: number, y: number, z: number, yaw: number): void {
  const root = engine.addEntity()
  Transform.create(root, { position: Vector3.create(x, y, z), rotation: Quaternion.fromEulerDegrees(0, yaw, 0) })
  const board = engine.addEntity()
  Transform.create(board, { parent: root, scale: Vector3.create(14, 2.8, 0.5) })
  MeshRenderer.setBox(board)
  Material.setPbrMaterial(board, { albedoColor: color, roughness: 1, metallic: 0 })
  const words = engine.addEntity()
  Transform.create(words, { parent: root, position: Vector3.create(0, 0, -0.4) })
  TextShape.create(words, { text: `<b>${text}</b>`, fontSize: 12 })
}

function placeStreetSigns(): void {
  streetSign('OLD BUT GOLD', Color4.create(0.62, 0.42, 0.02, 1), CENTER, 14.6, CENTER + 40, 0)
  // the south arch has the leaderboard, so that street stays Trending without a sign
  streetSign('FRESH', Color4.create(0.02, 0.5, 0.3, 1), CENTER - 40, 14.6, CENTER, 270)
}

/** Outfits from a part of the catalog. A slot it has nothing for is filled from `rest`. */
async function streetLooks(
  rest: CatalogItem[][],
  count: number,
  street: 'gold' | 'fresh',
  query: { network?: 'ETHEREUM'; sort: 'newest' | 'recently_sold'; onSaleOnly: boolean }
): Promise<Look[]> {
  const pools = await Promise.all(
    SLOTS.map(async (category, i) => {
      try {
        const { items } = await fetchCatalog({ kind: 'wearable', category, page: 0, pageSize: 100, ...query })
        return items.length > 0 ? items : rest[i]
      } catch {
        return rest[i]
      }
    })
  )
  return buildLooks(pools, count, street)
}

function placeSitters(looks: Record<StreetName, Look[]>, square: Look[]): void {
  const inStreets = [
    { out: 48, side: -5 }, { out: 80, side: 5 }, { out: 112, side: -5 }
  ].flatMap(({ out, side }, n) => {
    // after the outfits this street's walkers have
    const wear = (name: StreetName) => looks[name][(WALKERS_PER_STREET + n) % looks[name].length]
    return [
      { x: CENTER + side, z: CENTER + out, yaw: side < 0 ? 90 : 270, look: wear('gold') },
      { x: CENTER - side, z: CENTER - out, yaw: side < 0 ? 270 : 90, look: wear('trending') },
      { x: CENTER + out, z: CENTER + side, yaw: side < 0 ? 0 : 180, look: wear('emotes') },
      { x: CENTER - out, z: CENTER - side, yaw: side < 0 ? 180 : 0, look: wear('fresh') }
    ]
  })
  const onSquare = SQUARE_BENCHES.map((bench, i) => ({ ...bench, look: square[(i + SQUARE_WALKERS) % square.length] }))
  const sitters = [...onSquare, ...inStreets].map(({ x, z, yaw, look }, i) => {
    const sit = any(SITS)
    const entity = engine.addEntity()
    Transform.create(entity, seatTransform(x, z, yaw, sit))
    dress(entity, `sitter-${i}`, look)
    AvatarShape.getMutable(entity).emotes = [sit.urn]
    hitBox(entity, 'Copy this look', InputAction.IA_POINTER, () => copy(look))
    return { entity, emote: sit.urn }
  })
  // The emote loops, but a mannequin that was still loading misses it, so it is sent again now and then
  let wait = 2
  let beat = 0
  engine.addSystem((dt) => {
    wait -= dt
    if (wait > 0) return
    wait = 20
    beat++
    for (const { entity, emote } of sitters) {
      const shape = AvatarShape.getMutable(entity)
      shape.expressionTriggerId = emote
      shape.expressionTriggerTimestamp = beat
    }
  })
}

const BILLBOARD_SECONDS = 15

/** A flat picture with transparent parts, lit by itself so it reads the same from anywhere */
function plateMaterial(entity: Entity, src: string): void {
  Material.setPbrMaterial(entity, {
    texture: Material.Texture.Common({ src }),
    emissiveTexture: Material.Texture.Common({ src }),
    emissiveColor: Color3.White(),
    emissiveIntensity: 0.6,
    roughness: 1,
    metallic: 0,
    specularIntensity: 0,
    albedoColor: Color4.White(),
    transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST
  })
}

function placeBillboards(items: CatalogItem[]): void {
  const spots: Array<[number, number, number]> = []
  for (const side of [-27.5, 27.5]) {
    spots.push([CENTER + side, CENTER + 36, 180], [CENTER + side, CENTER - 36, 0])
    spots.push([CENTER + 36, CENTER + side, 270], [CENTER - 36, CENTER + side, 90])
  }

  const boards = spots.map(([x, z, yaw], i) => {
    const root = engine.addEntity()
    Transform.create(root, { position: Vector3.create(x, 0, z), rotation: Quaternion.fromEulerDegrees(0, yaw, 0) })

    const frame = engine.addEntity()
    Transform.create(frame, { parent: root, scale: Vector3.create(1.7, 1.7, 1.7) })
    GltfContainer.create(frame, { src: 'models/crystal/SciFi_PictureFrame.glb' })

    const picture = engine.addEntity()
    Transform.create(picture, {
      parent: root,
      position: Vector3.create(0, 2.04, 0.22),
      rotation: Quaternion.fromEulerDegrees(0, 180, 0),
      scale: Vector3.create(3.5, 3.5, 1)
    })
    MeshRenderer.setPlane(picture)
    MeshCollider.setPlane(picture, ColliderLayer.CL_POINTER)

    // Name and price on a plate on top of the frame, in the style of the UI
    const plate = engine.addEntity()
    Transform.create(plate, { parent: root, position: Vector3.create(0, 4.75, 0.22), rotation: Quaternion.fromEulerDegrees(0, 180, 0) })
    const back = engine.addEntity()
    Transform.create(back, { parent: plate, scale: Vector3.create(3.6, 1.1, 1) })
    MeshRenderer.setPlane(back)
    plateMaterial(back, 'assets/images/ui/label.png')
    const name = engine.addEntity()
    Transform.create(name, { parent: plate, position: Vector3.create(0, 0.2, -0.03) })
    TextShape.create(name, { text: '', fontSize: 2.3, textColor: Color4.White() })
    const icon = engine.addEntity()
    Transform.create(icon, { parent: plate })
    MeshRenderer.setPlane(icon)
    plateMaterial(icon, 'assets/images/icon-mana.png')
    const price = engine.addEntity()
    Transform.create(price, { parent: plate })
    TextShape.create(price, { text: '', fontSize: 2.6, textColor: Color4.White(), textAlign: TextAlignMode.TAM_MIDDLE_LEFT })

    return { picture, name, icon, price, index: i }
  })

  let offset = 0
  const show = () => {
    for (const board of boards) {
      const item = items[(board.index + offset) % items.length]
      const src = thumbnailUrl(item.urn)
      Material.setPbrMaterial(board.picture, {
        texture: Material.Texture.Common({ src }),
        emissiveTexture: Material.Texture.Common({ src }),
        emissiveColor: Color3.White(),
        emissiveIntensity: 0.7,
        roughness: 1,
        metallic: 0,
        specularIntensity: 0,
        albedoColor: Color4.White(),
        transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST
      })
      TextShape.getMutable(board.name).text = `<b>${item.name.length > 26 ? `${item.name.slice(0, 24)}..` : item.name}</b>`
      const price = item.price === null ? 'Not for sale' : String(Math.round(item.price * 100) / 100)
      TextShape.getMutable(board.price).text = price
      // the icon and the number are centered together
      const icon = item.price === null ? 0 : 0.34
      const gap = item.price === null ? 0 : 0.1
      const left = -(icon + gap + price.length * 0.145) / 2
      const iconTransform = Transform.getMutable(board.icon)
      iconTransform.position = Vector3.create(left + icon / 2, -0.23, -0.03)
      iconTransform.scale = Vector3.create(icon, icon, icon)
      Transform.getMutable(board.price).position = Vector3.create(left + icon + gap, -0.23, -0.03)
      pointerEventsSystem.onPointerDown(
        {
          entity: board.picture,
          opts: { button: InputAction.IA_POINTER, hoverText: isWearing(item.urn) ? 'Take off' : 'Try it on', maxDistance: 14 }
        },
        () => toggleItem(item)
      )
    }
  }
  show()

  let elapsed = 0
  engine.addSystem((dt) => {
    elapsed += dt
    if (elapsed < BILLBOARD_SECONDS) return
    elapsed = 0
    offset = (offset + boards.length) % items.length
    show()
  })
}

function placeDrone(): void {
  const drone = engine.addEntity()
  Transform.create(drone, { scale: Vector3.create(1.6, 1.6, 1.6) })
  GltfContainer.create(drone, { src: 'models/crystal/SciFi_Drone.glb' })
  let time = 0
  engine.addSystem((dt) => {
    time += dt
    const angle = time * 0.25
    const transform = Transform.getMutable(drone)
    transform.position = Vector3.create(
      CENTER + Math.sin(angle) * 26,
      15 + Math.sin(time * 1.1) * 1.2,
      CENTER + Math.cos(angle) * 26
    )
    transform.rotation = Quaternion.fromEulerDegrees(0, (angle * 180) / Math.PI + 90, 0)
  })
}

export function setupStreetLife(): void {
  placeDrone()
  placeSquareBenches()
  placeStreetSigns()
  executeTask(async () => {
    try {
      const pools = await Promise.all(
        SLOTS.map(async (category) => {
          const { items } = await fetchCatalog({ kind: 'wearable', category, page: 0, pageSize: 60, sort: 'recently_sold', onSaleOnly: true })
          return items
        })
      )
      const people = WALKERS_PER_STREET + SITTERS_PER_STREET + TALKERS_PER_STREET
      const onSquare = SQUARE_WALKERS + SQUARE_BENCHES.length
      const trending = buildLooks(pools, PER_STREET + 2 * people + onSquare)
      const [gold, fresh] = await Promise.all([
        // the first wearables are mostly not listed any more, so these don't have to be for sale
        streetLooks(pools, PER_STREET + people, 'gold', { network: 'ETHEREUM', sort: 'recently_sold', onSaleOnly: false }),
        streetLooks(pools, PER_STREET + people, 'fresh', { sort: 'newest', onSaleOnly: true })
      ])
      const mannequins = [gold, trending, fresh]
      placeMannequins(Array.from({ length: MANNEQUINS }, (_, i) => mannequins[i % 3][Math.floor(i / 3)]))
      const byStreet: Record<StreetName, Look[]> = {
        gold: gold.slice(PER_STREET),
        trending: trending.slice(PER_STREET, PER_STREET + people),
        emotes: trending.slice(PER_STREET + people, PER_STREET + 2 * people),
        fresh: fresh.slice(PER_STREET)
      }
      const square = trending.slice(PER_STREET + 2 * people)
      placeWalkers(byStreet, square)
      placeSitters(byStreet, square)
      placeChatter(
        (street, i) => byStreet[street][(WALKERS_PER_STREET + SITTERS_PER_STREET + i) % byStreet[street].length],
        (id, look, position, rotation) => {
          const entity = engine.addEntity()
          Transform.create(entity, { position, rotation })
          dress(entity, id, look)
          hitBox(entity, 'Copy this look', InputAction.IA_POINTER, () => copy(look))
          return entity
        }
      )
    } catch (error) {
      console.error('[street life] could not dress the city', error)
    }
  })
  executeTask(async () => {
    try {
      const items = await fetchBestSellers('wearables', 32)
      if (items.length > 0) placeBillboards(items)
    } catch (error) {
      console.error('[street life] could not load the billboards', error)
    }
  })
}
