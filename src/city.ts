// Genesis City streets around a central plaza. The models are cut from the
// Decentraland road tiles (a 32 m street piece and a 16 m four-way crossing)
// and the buildings from Genesis Plaza 2025, each on a 16 m lot.
import { ColliderLayer, engine, GltfContainer, Transform } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'

/** middle of the 512 m scene */
const CENTER = 256
/** half the width of the paved square in the middle */
const PLAZA_HALF = 40
/** center lines of the streets, the same on both axes: west/south ring road, avenue, east/north ring road */
const LINES = [80, 256, 432]
const STREET_LENGTH = 32

/** Momus Park trees (CC0, Polygonal Mind), scaled to similar sizes */
const TREES = [
  { model: 'tree-01', scale: 0.75 },
  { model: 'tree-02', scale: 0.75 },
  { model: 'tree-03', scale: 3 },
  { model: 'tree-04', scale: 0.7 }
]

function place(model: string, x: number, z: number, yaw = 0, scale = 1, folder = 'plaza', solid = false): void {
  const entity = engine.addEntity()
  Transform.create(entity, {
    position: Vector3.create(x, 0, z),
    rotation: Quaternion.fromEulerDegrees(0, yaw, 0),
    scale: Vector3.create(scale, scale, scale)
  })
  GltfContainer.create(entity, {
    src: `models/${folder}/${model}.glb`,
    visibleMeshesCollisionMask: solid ? ColliderLayer.CL_PHYSICS : 0
  })
}

/** centers of the street pieces that fill from `start` to `end` */
function pieces(start: number, end: number): number[] {
  const out: number[] = []
  for (let at = start + STREET_LENGTH / 2; at < end; at += STREET_LENGTH) out.push(at)
  return out
}

export function setupCity(): void {
  for (const line of LINES) {
    // The two avenues stop at the plaza, the ring roads run straight through
    const inner =
      line === CENTER
        ? [...pieces(88, CENTER - PLAZA_HALF), ...pieces(CENTER + PLAZA_HALF, 424)]
        : [...pieces(88, 248), ...pieces(264, 424)]
    for (const at of [...pieces(8, 72), ...inner, ...pieces(440, 504)]) {
      place('street', at, line)
      place('street', line, at, 90)
    }
  }

  for (const x of LINES) {
    for (const z of LINES) {
      if (x !== CENTER || z !== CENTER) place('crossing', x, z)
    }
  }

  place('plaza-floor', CENTER, CENTER)
  place('fountain', CENTER, CENTER + 24, 0, 1.2)

  // Trees around the edge of the plaza, leaving the four avenue entrances open
  const edge = 35
  let t = 0
  const tree = (x: number, z: number, yaw: number) => {
    const { model, scale } = TREES[t++ % TREES.length]
    place(model, x, z, yaw, scale)
  }
  for (const offset of [-35, -20, 20, 35]) {
    tree(CENTER + offset, CENTER - edge, offset * 7)
    tree(CENTER + offset, CENTER + edge, offset * 11)
    if (Math.abs(offset) === edge) continue
    tree(CENTER - edge, CENTER + offset, offset * 5)
    tree(CENTER + edge, CENTER + offset, offset * 13)
  }

  placeBuildings()
  placeCrystals()
}

/** Pieces from Crystal Crossroads (CC0, Polygonal Mind) */
function placeCrystals(): void {
  // A crystal in the middle of each corner intersection
  for (const x of [80, 432]) {
    for (const z of [80, 432]) place('Crystal_ClusterSurrounded', x, z, x + z, 1, 'crystal', true)
  }
  // A gate where each avenue enters the plaza
  place('Arc', CENTER, CENTER - PLAZA_HALF, 0, 3.6, 'crystal', true)
  place('Arc', CENTER, CENTER + PLAZA_HALF, 0, 3.6, 'crystal', true)
  place('Arc', CENTER - PLAZA_HALF, CENTER, 90, 3.6, 'crystal', true)
  place('Arc', CENTER + PLAZA_HALF, CENTER, 90, 3.6, 'crystal', true)
  // Either side of the fountain
  place('Vase_Large', CENTER - 7.5, CENTER + 24, 0, 1.5, 'crystal', true)
  place('Vase_Large', CENTER + 7.5, CENTER + 24, 0, 1.5, 'crystal', true)
}

/** buildings that line the streets. j, the green one, has no door and fills the inside of the blocks */
const BUILDINGS = 'bcefghi'
const LOT = 16
/** buildings whose door is on the back face of the model (h has no door) */
const DOOR_AT_BACK = 'bcefgi'

/**
 * Rows of buildings around each of the four blocks between the ring roads and the avenues.
 * Lots are counted from the block's outer corner (i along x, j along z) toward the plaza,
 * which takes the last 2x2 lots.
 */
function placeBuildings(): void {
  const first = 88 + LOT / 2
  let n = 0
  for (const flipX of [false, true]) {
    for (const flipZ of [false, true]) {
      // yaw that turns a building's front toward or away from the plaza on each axis
      const inX = flipX ? 270 : 90
      const inZ = flipZ ? 180 : 0
      // The inside of the block, in buildings twice as wide, so the streets are the only way through
      for (let i = 1; i <= 7; i += 2) {
        for (let j = 1; j <= 7; j += 2) {
          if (i === 7 && j === 7) continue
          const x = 88 + (i + 1) * LOT
          const z = 88 + (j + 1) * LOT
          const entity = engine.addEntity()
          Transform.create(entity, {
            position: Vector3.create(flipX ? 2 * CENTER - x : x, 0, flipZ ? 2 * CENTER - z : z),
            scale: Vector3.create(2, 1.1 + ((i + 2 * j) % 5) * 0.12, 2)
          })
          GltfContainer.create(entity, { src: 'models/plaza/building-j.glb' })
        }
      }

      for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 10; j++) {
          if (i >= 8 && j >= 8) continue
          let yaw: number
          if (i === 7 && j >= 8) yaw = inX
          else if (j === 7 && i >= 8) yaw = inZ
          else if (j === 0) yaw = (inZ + 180) % 360
          else if (i === 0) yaw = (inX + 180) % 360
          else if (i === 9 && j < 7 && j > 0) yaw = inX
          else if (j === 9 && i < 7 && i > 0) yaw = inZ
          else continue
          const x = first + i * LOT
          const z = first + j * LOT
          const model = BUILDINGS[(n++ * 3) % BUILDINGS.length]
          place(`building-${model}`, flipX ? 2 * CENTER - x : x, flipZ ? 2 * CENTER - z : z, yaw + (DOOR_AT_BACK.includes(model) ? 180 : 0))
        }
      }
    }
  }
}
