// The east street is Emote Street: mannequins that keep performing the emotes selling best.
// The ones with sound only perform while you are near them, so the street isn't noisy.
// Click one and your own avatar does it.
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
  MeshCollider,
  MeshRenderer,
  pointerEventsSystem,
  TextShape,
  Transform
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { playEmote } from './emotes'
import { fetchBestSellers, fetchDailyTop, findEmotesWithSound } from './marketplaceApi'
import { BODY_FEMALE, BODY_MALE } from './outfit'
import { CatalogItem } from './types'
import { CENTER } from './vote/layout'

/** How often a mannequin starts its emote again */
const REPLAY_SECONDS = 9
/** A mannequin whose emote has sound starts when you come this close, and stops once you are this far. In meters. */
const START_WITHIN = 9
const STOP_BEYOND = 13
const TOP = 0.85

const BASE = 'urn:decentraland:off-chain:base-avatars:'
const CLOTHES = {
  [BODY_MALE]: ['eyes_00', 'eyebrows_00', 'mouth_00', 'casual_hair_01', 'green_hoodie', 'brown_pants', 'sneakers'].map((id) => BASE + id),
  [BODY_FEMALE]: ['f_eyes_00', 'f_eyebrows_00', 'f_mouth_00', 'standard_hair', 'f_sweater', 'f_jeans', 'bun_shoes'].map((id) => BASE + id)
}

interface Dancer {
  figure: Entity
  tag: Entity
  box: Entity
  item: CatalogItem | null
  wait: number
  beat: number
  performing: boolean
  noisy: boolean
}

function place(x: number, z: number, yaw: number, scale: number, id: string, female: boolean): Dancer {
  const stand = engine.addEntity()
  Transform.create(stand, { position: Vector3.create(x, 0, z), scale: Vector3.create(0.55 * scale, 0.5 * scale, 0.55 * scale) })
  GltfContainer.create(stand, { src: 'models/crystal/Platform_03.glb', visibleMeshesCollisionMask: ColliderLayer.CL_PHYSICS })
  const figure = engine.addEntity()
  Transform.create(figure, {
    position: Vector3.create(x, TOP * scale, z),
    rotation: Quaternion.fromEulerDegrees(0, yaw, 0),
    scale: Vector3.create(scale, scale, scale)
  })
  const bodyShape = female ? BODY_FEMALE : BODY_MALE
  AvatarShape.create(figure, {
    id,
    name: '',
    emotes: [],
    wearables: CLOTHES[bodyShape],
    bodyShape,
    skinColor: { r: 0.8, g: 0.61, b: 0.47 },
    hairColor: { r: 0.28, g: 0.14, b: 0 }
  })
  const tag = engine.addEntity()
  Transform.create(tag, { position: Vector3.create(x, TOP * scale + 2.35 * scale + 0.3, z) })
  Billboard.create(tag, { billboardMode: BillboardMode.BM_Y })
  TextShape.create(tag, { text: '', fontSize: 2 * scale, outlineWidth: 0.15, outlineColor: Color3.Black() })
  const box = engine.addEntity()
  Transform.create(box, { position: Vector3.create(x, TOP * scale + scale, z), scale: Vector3.create(1.2 * scale, 2.1 * scale, 1.2 * scale) })
  MeshCollider.setBox(box, ColliderLayer.CL_POINTER)
  return { figure, tag, box, item: null, wait: 0, beat: 0, performing: false, noisy: true }
}

function give(dancer: Dancer, item: CatalogItem, text: string, noisy: Set<string> | null): void {
  dancer.item = item
  // if the check failed, assume it makes noise
  dancer.noisy = !noisy || noisy.has(item.urn.toLowerCase())
  dancer.wait = 0
  AvatarShape.getMutable(dancer.figure).emotes = [item.urn]
  TextShape.getMutable(dancer.tag).text = text
  pointerEventsSystem.onPointerDown(
    { entity: dancer.box, opts: { button: InputAction.IA_POINTER, hoverText: 'Do this emote', maxDistance: 12 } },
    () => playEmote(item.urn, { name: item.name, thumbnail: item.thumbnail })
  )
}

function short(text: string): string {
  return text.length > 24 ? `${text.slice(0, 22)}..` : text
}

function sign(): void {
  const entity = engine.addEntity()
  Transform.create(entity, {
    // on top of the east arch, facing into the square
    position: Vector3.create(CENTER + 39.5, 14.6, CENTER),
    rotation: Quaternion.fromEulerDegrees(0, 90, 0)
  })
  TextShape.create(entity, { text: '<b>EMOTE STREET</b>', fontSize: 14 })
  const board = engine.addEntity()
  Transform.create(board, { position: Vector3.create(CENTER + 40, 14.6, CENTER), scale: Vector3.create(0.5, 3.2, 14) })
  MeshRenderer.setBox(board)
  Material.setPbrMaterial(board, { albedoColor: Color4.create(0.2, 0.03, 0.38, 1), roughness: 1, metallic: 0 })
}

export function setupEmoteStreet(): void {
  sign()
  const dancers: Dancer[] = []
  let n = 0
  for (const out of [44, 72, 104, 136, 164]) {
    for (const side of [-6.2, 6.2]) {
      dancers.push(place(CENTER + out, CENTER + side, side < 0 ? 0 : 180, 1, `emote-street-${n}`, n++ % 2 === 0))
    }
  }

  // Emote of the day, on its own stage at the side of the square
  const [x, z] = [CENTER + 34, CENTER - 10]
  const star = place(x, z, 270, 1.5, 'emote-of-the-day', true)
  TextShape.getMutable(star.tag).text = 'Emote of the day'
  const disc = engine.addEntity()
  Transform.create(disc, { position: Vector3.create(x, 0.06, z), scale: Vector3.create(7, 0.12, 7) })
  MeshRenderer.setCylinder(disc)
  Material.setPbrMaterial(disc, { albedoColor: Color4.create(0.15, 0.75, 1, 1), emissiveColor: Color3.create(0.15, 0.75, 1), emissiveIntensity: 0.8 })

  executeTask(async () => {
    try {
      const items = await fetchBestSellers('emotes', 12)
      const best = (await fetchDailyTop()).emotes[0]
      const urns = [...items, ...(best ? [best.item] : [])].map((item) => item.urn)
      const noisy = await findEmotesWithSound(urns).catch(() => null)
      dancers.forEach((dancer, i) => {
        const item = items[i]
        if (item) give(dancer, item, short(item.name), noisy)
      })
      if (best) give(star, best.item, `Emote of the day\n${short(best.item.name)}\n${best.sales} ${best.sales === 1 ? 'sale' : 'sales'} today`, noisy)
      else if (items[0]) give(star, items[0], `Emote of the day\n${short(items[0].name)}`, noisy)
    } catch (error) {
      console.error('[emote street] could not load the emotes', error)
    }
  })

  const all = [...dancers, star]
  engine.addSystem((dt) => {
    const me = Transform.getOrNull(engine.PlayerEntity)?.position
    if (!me) return
    for (const dancer of all) {
      if (!dancer.item) continue
      const distance = Vector3.distance(me, Transform.get(dancer.figure).position)
      if (dancer.noisy && dancer.performing && distance > STOP_BEYOND) {
        dancer.performing = false
        dancer.wait = 0
        // A new avatar is the only sure way to cut an emote, and its sound, short
        const { id, wearables, bodyShape, skinColor, hairColor, emotes } = AvatarShape.get(dancer.figure)
        AvatarShape.deleteFrom(dancer.figure)
        AvatarShape.create(dancer.figure, { id, name: '', wearables: [...wearables], bodyShape, skinColor, hairColor, emotes: [...emotes] })
        continue
      }
      if (!dancer.performing) {
        if (dancer.noisy && distance > START_WITHIN) continue
        dancer.performing = true
      }
      dancer.wait -= dt
      if (dancer.wait > 0) continue
      dancer.wait = REPLAY_SECONDS
      const shape = AvatarShape.getMutable(dancer.figure)
      shape.expressionTriggerId = dancer.item.urn
      shape.expressionTriggerTimestamp = ++dancer.beat
    }
  })
}
