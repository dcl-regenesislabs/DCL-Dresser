// A camera in front of the player, so they can see what they are trying on.
// It frames the avatar inside the editor's avatar column.
import { engine, Entity, MainCamera, Transform, UiCanvasInformation, VirtualCamera } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { FRAME } from './ui/theme'

/** tan(half of the camera's vertical field of view, about 60 degrees) */
const HALF_FOV_TAN = 0.577
/** distance from the player, and the height above their feet that lands in the middle of the frame */
const FULL_BODY = { distance: 3.1, height: 0.9 }
const FACE = { distance: 1.2, height: 1.6 }

let camera: Entity
let active = false
let closeUp = false
let orbit = 0
let anchor = Vector3.Zero()
let facing = Quaternion.Identity()

export function isCloseUp(): boolean {
  return closeUp
}

function place(): void {
  const view = closeUp ? FACE : FULL_BODY
  const canvas = UiCanvasInformation.getOrNull(engine.RootEntity)
  const width = canvas?.width || 1920
  const height = canvas?.height || 1080
  const scale = Math.min(width / 1920, height / 1080)

  // Size of the visible world at the player's distance
  const worldHeight = 2 * view.distance * HALF_FOV_TAN
  const worldWidth = worldHeight * (width / height)
  // Where the frame's center is, measured from the middle of the screen (-0.5 to 0.5)
  const frameX = ((FRAME.left + FRAME.width / 2) * scale) / width - 0.5
  const frameY = (FRAME.top + (height / scale - FRAME.bottom)) / 2 / (height / scale) - 0.5

  // Direction from the player out to the camera, and the camera's right-hand side
  const out = Vector3.rotate(Vector3.Forward(), Quaternion.multiply(Quaternion.fromEulerDegrees(0, orbit, 0), facing))
  const length = Math.sqrt(out.x * out.x + out.z * out.z) || 1
  const dir = { x: out.x / length, z: out.z / length }
  const right = { x: -dir.z, z: dir.x }

  // Aim beside the player so they appear off center, where the frame is
  const aim = Vector3.create(
    anchor.x - right.x * frameX * worldWidth,
    anchor.y + view.height + frameY * worldHeight,
    anchor.z - right.z * frameX * worldWidth
  )

  const transform = Transform.getMutable(camera)
  transform.position = Vector3.create(aim.x + dir.x * view.distance, aim.y, aim.z + dir.z * view.distance)
  // Level camera, turned to look back toward the player
  transform.rotation = Quaternion.fromEulerDegrees(0, (Math.atan2(-dir.x, -dir.z) * 180) / Math.PI, 0)
}

export function setMirror(on: boolean): void {
  if (on) {
    const player = Transform.getOrNull(engine.PlayerEntity)
    if (!player) return
    anchor = { ...player.position }
    facing = { ...player.rotation }
    orbit = 0
    closeUp = false
    place()
  }
  active = on
  MainCamera.createOrReplace(engine.CameraEntity, { virtualCameraEntity: on ? camera : undefined })
}

export function rotateMirror(degrees: number): void {
  orbit += degrees
  place()
}

export function toggleCloseUp(): void {
  closeUp = !closeUp
  place()
}

export function setupMirrorCamera(): void {
  camera = engine.addEntity()
  Transform.create(camera)
  VirtualCamera.create(camera, {
    defaultTransition: { transitionMode: VirtualCamera.Transition.Time(0.4) }
  })

  // The player may still be sliding to a stop, or get pushed, so stay with them
  engine.addSystem(() => {
    if (!active) return
    const player = Transform.getOrNull(engine.PlayerEntity)
    if (!player) return
    if (Vector3.distanceSquared(player.position, anchor) < 0.0004) return
    anchor = { ...player.position }
    facing = { ...player.rotation }
    place()
  })
}
