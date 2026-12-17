// The square is where the daily challenge happens: pedestals for players' outfits, arrows that
// lead to a free one, yesterday's winner and the leaderboard.
import {
  AvatarShape,
  Billboard,
  BillboardMode,
  ColliderLayer,
  engine,
  Entity,
  GltfContainer,
  InputAction,
  Material,
  MeshCollider,
  MeshRenderer,
  pointerEventsSystem,
  TextShape,
  Transform,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { Look } from '../types'
import { challengeFor, dayOf, timeLeft } from './challenges'
import { contest } from './client'
import { CENTER, POSITIONS } from './layout'

const TOP = 0.85
/** Pedestals shown before anyone joins, and how many free ones we keep ahead of the players */
const MIN_SHOWN = 10
const FREE_AHEAD = 4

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

function stand(x: number, z: number, scale: number): Entity {
  const entity = engine.addEntity()
  Transform.create(entity, { position: Vector3.create(x, 0, z), scale: Vector3.create(0.55 * scale, 0.5 * scale, 0.55 * scale) })
  GltfContainer.create(entity, { src: 'models/crystal/Platform_03.glb', visibleMeshesCollisionMask: ColliderLayer.CL_PHYSICS })
  return entity
}

function label(x: number, y: number, z: number, fontSize: number): Entity {
  const entity = engine.addEntity()
  Transform.create(entity, { position: Vector3.create(x, y, z) })
  Billboard.create(entity, { billboardMode: BillboardMode.BM_Y })
  TextShape.create(entity, { text: '', fontSize, outlineWidth: 0.15, outlineColor: Color3.Black() })
  return entity
}

interface Pedestal {
  stand: Entity
  tag: Entity
  box: Entity
  figure: Entity | null
  shown: string
  text: string
}

function build(i: number): Pedestal {
  const { x, z } = POSITIONS[i]
  const box = engine.addEntity()
  Transform.create(box, { position: Vector3.create(x, TOP + 1, z), scale: Vector3.create(1.2, 2.2, 1.2) })
  MeshCollider.setBox(box, ColliderLayer.CL_POINTER)
  pointerEventsSystem.onPointerDown(
    { entity: box, opts: { button: InputAction.IA_POINTER, hoverText: 'Open pedestal', maxDistance: 12 } },
    () => contest.open(i)
  )
  return { stand: stand(x, z, 1), tag: label(x, TOP + 2.55, z, 2), box, figure: null, shown: '', text: '' }
}

function glow(entity: Entity): void {
  Material.setPbrMaterial(entity, {
    albedoColor: Color4.create(1, 0.18, 0.33, 1),
    emissiveColor: Color3.create(1, 0.18, 0.33),
    emissiveIntensity: 2
  })
}

function cone(scale: Vector3): Entity {
  const entity = engine.addEntity()
  Transform.create(entity, { scale })
  MeshRenderer.setCylinder(entity, 0.5, 0)
  glow(entity)
  VisibilityComponent.create(entity, { visible: false })
  return entity
}

function show(entity: Entity, visible: boolean): void {
  if (VisibilityComponent.get(entity).visible !== visible) VisibilityComponent.getMutable(entity).visible = visible
}

function leaderboardText(): string {
  const theme = challengeFor(contest.day() || dayOf(Date.now()))
  const top = contest.top().slice(0, 5)
  const rows = Array.from({ length: 5 }, (_, place) => {
    const spot = top[place]
    return spot ? `${place + 1}.  ${spot.name}  -  ${spot.votes}` : `${place + 1}.  ---`
  })
  return [`Today: ${theme.title}`, '', ...rows, '', contest.isLive() ? `Ends in ${timeLeft(Date.now())}` : 'Connecting...'].join('\n')
}

/** A big sign on top of the south arch, readable from the whole square */
function placeLeaderboard(): Entity {
  const root = engine.addEntity()
  Transform.create(root, { position: Vector3.create(CENTER, 0, CENTER - 40), rotation: Quaternion.fromEulerDegrees(0, 180, 0) })
  const part = (position: Vector3, scale: Vector3, color: Color4) => {
    const entity = engine.addEntity()
    Transform.create(entity, { parent: root, position, scale })
    MeshRenderer.setBox(entity)
    Material.setPbrMaterial(entity, { albedoColor: color, roughness: 1, metallic: 0 })
  }
  part(Vector3.create(0, 17, 0), Vector3.create(15, 8.4, 0.5), Color4.create(1, 0.18, 0.33, 1))
  part(Vector3.create(0, 17, -0.1), Vector3.create(14.5, 7.9, 0.5), Color4.create(0.2, 0.03, 0.38, 1))
  const write = (y: number, fontSize: number) => {
    const entity = engine.addEntity()
    Transform.create(entity, { parent: root, position: Vector3.create(0, y, -0.42) })
    TextShape.create(entity, { text: '', fontSize })
    return entity
  }
  TextShape.getMutable(write(19.9, 8)).text = '<b>BEST FITS TODAY</b>'
  return write(16, 5)
}

export function setupSquare(): void {
  const pedestals = new Map<number, Pedestal>()
  const board = placeLeaderboard()
  let boardText = ''

  const pointer = cone(Vector3.create(1, 1.3, 1))
  const trail = Array.from({ length: 12 }, () => cone(Vector3.create(0.55, 0.9, 0.12)))

  let podium: { figure: Entity; tag: Entity } | null = null
  let podiumLook = ''
  let elapsed = 1
  let time = 0

  engine.addSystem((dt) => {
    time += dt
    const target = contest.target()
    show(pointer, target >= 0)
    if (target >= 0) {
      const p = POSITIONS[target]
      const t = Transform.getMutable(pointer)
      t.position = Vector3.create(p.x, 3.6 + Math.sin(time * 3) * 0.35, p.z)
      t.rotation = Quaternion.fromEulerDegrees(180, time * 60, 0)
    }
    const me = Transform.getOrNull(engine.PlayerEntity)?.position
    const distance = target >= 0 && me ? Math.hypot(POSITIONS[target].x - me.x, POSITIONS[target].z - me.z) : 0
    trail.forEach((arrow, n) => {
      // chevrons on the ground, flowing from the player to the pedestal
      const along = 1.8 + n * 2.2 + (time * 1.5) % 2.2
      const visible = !!me && target >= 0 && along < distance - 1.5
      show(arrow, visible)
      if (!visible || !me) return
      const p = POSITIONS[target]
      const t = Transform.getMutable(arrow)
      t.position = Vector3.create(me.x + ((p.x - me.x) / distance) * along, 0.15, me.z + ((p.z - me.z) / distance) * along)
      t.rotation = Quaternion.multiply(
        Quaternion.fromEulerDegrees(0, (Math.atan2(p.x - me.x, p.z - me.z) * 180) / Math.PI, 0),
        Quaternion.fromEulerDegrees(90, 0, 0)
      )
    })

    elapsed += dt
    if (elapsed < 0.3) return
    elapsed = 0

    // Every claimed pedestal, plus enough free ones: more appear as the square fills up
    const claimed = contest.top().map((s) => s.index)
    const wanted = new Set(claimed)
    const total = Math.max(MIN_SHOWN, claimed.length + FREE_AHEAD)
    for (let i = 0; i < POSITIONS.length && wanted.size < total; i++) wanted.add(i)

    for (const [i, pedestal] of pedestals) {
      if (wanted.has(i)) continue
      for (const e of [pedestal.stand, pedestal.tag, pedestal.box, pedestal.figure]) if (e !== null) engine.removeEntity(e)
      pedestals.delete(i)
    }
    for (const i of wanted) {
      let pedestal = pedestals.get(i)
      if (!pedestal) {
        pedestal = build(i)
        pedestals.set(i, pedestal)
      }
      const spot = contest.spot(i)
      const look = spot.owner ? spot.look : null
      if (spot.json !== pedestal.shown) {
        pedestal.shown = spot.json
        if (pedestal.figure !== null) engine.removeEntity(pedestal.figure)
        pedestal.figure = null
        if (look) {
          const { x, z, yaw } = POSITIONS[i]
          pedestal.figure = engine.addEntity()
          Transform.create(pedestal.figure, { position: Vector3.create(x, TOP, z), rotation: Quaternion.fromEulerDegrees(0, yaw, 0) })
          dress(pedestal.figure, `contest-${i}`, look)
        }
      }
      const text = spot.owner ? `${spot.name}\n${spot.votes} ${spot.votes === 1 ? 'vote' : 'votes'}` : 'Free spot'
      if (text !== pedestal.text) {
        pedestal.text = text
        TextShape.getMutable(pedestal.tag).text = text
      }
    }

    const latest = leaderboardText()
    if (latest !== boardText) {
      boardText = latest
      TextShape.getMutable(board).text = latest
    }

    const winner = contest.winner()
    if (!winner.look || winner.json === podiumLook) return
    podiumLook = winner.json
    if (!podium) {
      const [x, z] = [CENTER - 34, CENTER + 10]
      stand(x, z, 1.5)
      const figure = engine.addEntity()
      // facing into the square
      Transform.create(figure, { position: Vector3.create(x, TOP * 1.5, z), rotation: Quaternion.fromEulerDegrees(0, 90, 0), scale: Vector3.create(1.5, 1.5, 1.5) })
      const gold = engine.addEntity()
      Transform.create(gold, { position: Vector3.create(x, 0.06, z), scale: Vector3.create(7, 0.12, 7) })
      MeshRenderer.setCylinder(gold)
      Material.setPbrMaterial(gold, { albedoColor: Color4.create(1, 0.72, 0.15, 1), emissiveColor: Color3.create(1, 0.6, 0.1), emissiveIntensity: 0.8 })
      podium = { figure, tag: label(x, TOP * 1.5 + 3.7, z, 3) }
    }
    dress(podium.figure, 'winner', winner.look)
    TextShape.getMutable(podium.tag).text = `Outfit of the day\n${winner.name}`
  })
}
