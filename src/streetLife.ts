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
  TextShape,
  Transform
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { fetchBestSellers, fetchCatalog, thumbnailUrl } from './marketplaceApi'
import { BODY_FEMALE, BODY_MALE, getLook, isWearing, toggleItem, wearLook } from './outfit'
import { CatalogItem, Look, RGB } from './types'

const CENTER = 256
/** Rings of pedestals around the middle of the plaza */
const RINGS = [
  { radius: 19, spots: 8 },
  { radius: 28.5, spots: 16 }
]
/** Every free pedestal position, with its angle. The fountain takes the north of the outer ring. */
const PEDESTALS = RINGS.flatMap(({ radius, spots }) =>
  Array.from({ length: spots }, (_, i) => {
    // Offset by half a step, leaving the four entrances clear
    const angle = ((i + 0.5) / spots) * Math.PI * 2
    return { angle, x: CENTER + Math.sin(angle) * radius, z: CENTER + Math.cos(angle) * radius }
  })
).filter((p) => Math.hypot(p.x - CENTER, p.z - (CENTER + 24)) > 9.5)
const MANNEQUINS = PEDESTALS.length
const WALKERS_PER_BLOCK = 3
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

function buildLooks(pools: CatalogItem[][], count: number): Look[] {
  const looks: Look[] = []
  for (let i = 0; i < count; i++) {
    const female = i % 2 === 0
    const shape = female ? 'BaseFemale' : 'BaseMale'
    const items: Look['items'] = []
    for (const pool of pools) {
      const fitting = pool.filter((item) => item.bodyShapes.length === 0 || item.bodyShapes.includes(shape))
      if (fitting.length === 0) continue
      const { urn, name, category, marketPath } = any(fitting)
      items.push({ urn, name, category, marketPath })
    }
    looks.push({
      items,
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
    const { angle, x, z } = PEDESTALS[i]

    const stand = engine.addEntity()
    Transform.create(stand, { position: Vector3.create(x, 0, z), scale: Vector3.create(0.55, 0.5, 0.55) })
    GltfContainer.create(stand, {
      src: 'models/crystal/Platform_03.glb',
      visibleMeshesCollisionMask: ColliderLayer.CL_PHYSICS
    })

    const figure = engine.addEntity()
    Transform.create(figure, {
      position: Vector3.create(x, PEDESTAL_TOP, z),
      // facing the middle of the plaza
      rotation: Quaternion.fromEulerDegrees(0, (angle * 180) / Math.PI + 180, 0)
    })
    dress(figure, `mannequin-${i}`, look)
    hitBox(figure, 'Wear this outfit', InputAction.IA_PRIMARY, () => copy(look))
  })
}

interface Walker {
  entity: Entity
  path: Array<[number, number]>
  leg: number
  done: number
  speed: number
}

function placeWalkers(looks: Look[]): void {
  const walkers: Walker[] = []
  // Up one lane of the streets around a block and back down the other, turning before
  // the plaza and cutting the outer corner to get around the crystal
  const [a, a2] = [83.8, 81.8]
  const [b, b2] = [252.2, 254.2]
  const end = 212
  const route: Array<[number, number]> = [
    [b, end], [b, a], [88.5, a], [a, 88.5], [a, b], [end, b],
    [end, b2], [a2, b2], [a2, 87.5], [87.5, a2], [b2, a2], [b2, end]
  ]
  let n = 0
  for (const flipX of [false, true]) {
    for (const flipZ of [false, true]) {
      const x = (v: number) => (flipX ? 2 * CENTER - v : v)
      const z = (v: number) => (flipZ ? 2 * CENTER - v : v)
      const loop = route.map(([px, pz]): [number, number] => [x(px), z(pz)])
      for (let k = 0; k < WALKERS_PER_BLOCK; k++, n++) {
        const look = looks[n % looks.length]
        const path = k % 2 === 0 ? loop : [...loop].reverse()
        const entity = engine.addEntity()
        Transform.create(entity, { position: Vector3.create(path[0][0], 0.05, path[0][1]) })
        dress(entity, `walker-${n}`, look)
        hitBox(entity, 'Copy this look', InputAction.IA_POINTER, () => copy(look))
        walkers.push({ entity, path, leg: (k * 4) % path.length, done: Math.random() * 120, speed: 1.3 + Math.random() * 0.5 })
      }
    }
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

const BILLBOARD_SECONDS = 15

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

    const label = engine.addEntity()
    Transform.create(label, { parent: root, position: Vector3.create(0, 4.6, 0) })
    Billboard.create(label, { billboardMode: BillboardMode.BM_Y })
    TextShape.create(label, { text: '', fontSize: 3, outlineWidth: 0.15, outlineColor: Color3.Black() })

    return { picture, label, index: i }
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
      const price = item.price === null ? '' : `\n${Math.round(item.price * 100) / 100} MANA`
      TextShape.getMutable(board.label).text = `${item.name}${price}`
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
  executeTask(async () => {
    try {
      const pools = await Promise.all(
        SLOTS.map(async (category) => {
          const { items } = await fetchCatalog({ kind: 'wearable', category, page: 0, pageSize: 60, sort: 'recently_sold', onSaleOnly: true })
          return items
        })
      )
      const count = MANNEQUINS + WALKERS_PER_BLOCK * 4
      const looks = buildLooks(pools, count)
      placeMannequins(looks.slice(0, MANNEQUINS))
      placeWalkers(looks.slice(MANNEQUINS))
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
