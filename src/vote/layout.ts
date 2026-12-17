// Where the challenge pedestals go in the square, inner ring first. Used by the server (how many
// spots exist) and by the client (where to draw them).
export const CENTER = 256
const FOUNTAIN_Z = CENTER + 24

export interface Position {
  x: number
  z: number
  /** Degrees, so whoever stands here faces the middle of the square */
  yaw: number
}

const RINGS = [
  { radius: 16, spots: 10 },
  { radius: 23, spots: 14 },
  { radius: 30, spots: 18 }
]

export const POSITIONS: Position[] = RINGS.flatMap(({ radius, spots }) =>
  Array.from({ length: spots }, (_, i) => {
    // Offset by half a step, leaving the four entrances clear
    const angle = ((i + 0.5) / spots) * Math.PI * 2
    return {
      x: CENTER + Math.sin(angle) * radius,
      z: CENTER + Math.cos(angle) * radius,
      yaw: (angle * 180) / Math.PI + 180
    }
  })
).filter((p) => Math.hypot(p.x - CENTER, p.z - FOUNTAIN_Z) > 9.5)
