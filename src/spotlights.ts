// Two stages at the sides of the square that follow the Marketplace: whoever sold the most today,
// and the wearable that sold the most today, big and turning.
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
import { creatorName, fetchDailyTop, fetchProfiles } from './marketplaceApi'
import { BODY_FEMALE, BODY_MALE, isWearing, toggleItem } from './outfit'
import { browseCreator } from './ui'
import { CENTER } from './vote/layout'

const REFRESH_SECONDS = 1800
/** Face items are textures, so there is nothing to show on a stage */
const FLAT = ['eyes', 'eyebrows', 'mouth', 'facial_hair', 'skin']

/** How much to enlarge a wearable, and how high it sits on a standing avatar */
const FIT: Record<string, { scale: number; height: number }> = {
  feet: { scale: 7.5, height: 0.1 },
  lower_body: { scale: 2.4, height: 0.6 },
  upper_body: { scale: 2.7, height: 1.25 },
  hands_wear: { scale: 2.7, height: 1.05 },
  hair: { scale: 4, height: 1.75 },
  hat: { scale: 4, height: 1.8 },
  helmet: { scale: 4, height: 1.7 },
  top_head: { scale: 3.5, height: 1.9 },
  tiara: { scale: 4.5, height: 1.8 },
  mask: { scale: 4.5, height: 1.65 },
  eyewear: { scale: 5, height: 1.7 },
  earring: { scale: 5, height: 1.65 }
}

interface Stage {
  tag: Entity
  box: Entity
  content: Entity | null
}

function stage(x: number, z: number, color: Color3): Stage {
  const stand = engine.addEntity()
  Transform.create(stand, { position: Vector3.create(x, 0, z), scale: Vector3.create(0.82, 0.75, 0.82) })
  GltfContainer.create(stand, { src: 'models/crystal/Platform_03.glb', visibleMeshesCollisionMask: ColliderLayer.CL_PHYSICS })
  const disc = engine.addEntity()
  Transform.create(disc, { position: Vector3.create(x, 0.06, z), scale: Vector3.create(7, 0.12, 7) })
  MeshRenderer.setCylinder(disc)
  Material.setPbrMaterial(disc, { albedoColor: Color4.create(color.r, color.g, color.b, 1), emissiveColor: color, emissiveIntensity: 0.8 })
  const tag = engine.addEntity()
  Transform.create(tag, { position: Vector3.create(x, 5, z) })
  Billboard.create(tag, { billboardMode: BillboardMode.BM_Y })
  TextShape.create(tag, { text: '', fontSize: 3, outlineWidth: 0.15, outlineColor: Color3.Black() })
  const box = engine.addEntity()
  Transform.create(box, { position: Vector3.create(x, 2.8, z), scale: Vector3.create(2.4, 3.4, 2.4) })
  MeshCollider.setBox(box, ColliderLayer.CL_POINTER)
  return { tag, box, content: null }
}

function short(text: string): string {
  return text.length > 26 ? `${text.slice(0, 24)}..` : text
}

export function setupSpotlights(): void {
  const [cx, cz] = [CENTER + 34, CENTER + 10]
  const [wx, wz] = [CENTER - 34, CENTER - 10]
  const creatorStage = stage(cx, cz, Color3.create(0.55, 0.15, 1))
  const itemStage = stage(wx, wz, Color3.create(1, 0.18, 0.33))
  TextShape.getMutable(creatorStage.tag).text = 'Creator of the day'
  TextShape.getMutable(itemStage.tag).text = 'Most popular today'

  const load = () => {
    executeTask(async () => {
      try {
        const top = await fetchDailyTop()
        if (top.creator) {
          const { address, sales } = top.creator
          const profile = (await fetchProfiles([address]))[0]
          if (creatorStage.content !== null) engine.removeEntity(creatorStage.content)
          creatorStage.content = null
          if (profile) {
            const figure = engine.addEntity()
            Transform.create(figure, { position: Vector3.create(cx, 1.27, cz), rotation: Quaternion.fromEulerDegrees(0, 270, 0), scale: Vector3.create(1.5, 1.5, 1.5) })
            AvatarShape.create(figure, {
              id: 'creator-of-the-day',
              name: '',
              emotes: [],
              wearables: profile.look.items.map((i) => i.urn),
              bodyShape: profile.look.bodyShape,
              skinColor: profile.look.skinColor,
              hairColor: profile.look.hairColor,
              eyeColor: profile.look.eyeColor
            })
            creatorStage.content = figure
          }
          const name = profile?.name ?? creatorName(address)
          TextShape.getMutable(creatorStage.tag).text = `Creator of the day\n${short(name)}\n${sales} ${sales === 1 ? 'sale' : 'sales'} today`
          pointerEventsSystem.onPointerDown(
            { entity: creatorStage.box, opts: { button: InputAction.IA_POINTER, hoverText: 'See their items', maxDistance: 14 } },
            () => browseCreator(address)
          )
        }
        const best = top.wearables.find((w) => !FLAT.includes(w.item.category))
        if (best) {
          const { item, sales } = best
          if (itemStage.content !== null) engine.removeEntityWithChildren(itemStage.content)
          const pivot = engine.addEntity()
          Transform.create(pivot, { position: Vector3.create(wx, 0, wz) })
          const fit = FIT[item.category] ?? { scale: 2.5, height: 1.2 }
          const figure = engine.addEntity()
          Transform.create(figure, {
            parent: pivot,
            position: Vector3.create(0, 2.9 - fit.height * fit.scale, 0),
            scale: Vector3.create(fit.scale, fit.scale, fit.scale)
          })
          AvatarShape.create(figure, {
            id: 'wearable-of-the-day',
            name: '',
            emotes: [],
            wearables: [item.urn],
            bodyShape: item.bodyShapes.includes('BaseMale') || item.bodyShapes.length === 0 ? BODY_MALE : BODY_FEMALE,
            showOnlyWearables: true
          })
          itemStage.content = pivot
          TextShape.getMutable(itemStage.tag).text = `Most popular today\n${short(item.name)}\n${sales} ${sales === 1 ? 'sale' : 'sales'} today`
          pointerEventsSystem.onPointerDown(
            { entity: itemStage.box, opts: { button: InputAction.IA_POINTER, hoverText: 'Try it on', maxDistance: 14 } },
            () => {
              if (!isWearing(item.urn)) toggleItem(item)
            }
          )
        }
      } catch (error) {
        console.error('[spotlights] could not load today on the Marketplace', error)
      }
    })
  }
  load()

  let since = 0
  engine.addSystem((dt) => {
    since += dt
    if (since > REFRESH_SECONDS) {
      since = 0
      load()
    }
    if (itemStage.content !== null) {
      const t = Transform.getMutable(itemStage.content)
      t.rotation = Quaternion.multiply(t.rotation, Quaternion.fromEulerDegrees(0, 35 * dt, 0))
    }
  })
}
