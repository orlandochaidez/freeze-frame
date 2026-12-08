// Level 1 layout data: shared by the renderer, the physics colliders and the
// trajectory predictor. Units are meters. The car drives along -Z.

export const ROAD = {
  y: 10, // deck top height
  halfWidth: 4.5,
  zStart: 95,
  zEnd: -40,
}

// Curved launch ramp: pitch angle grows linearly from 0 to maxAngle over `length`.
export const RAMP = {
  zStart: -40,
  length: 20,
  maxAngleDeg: 22,
  halfWidth: 4,
  segments: 24,
}

export function rampProfile(): { z: number; y: number }[] {
  const pts: { z: number; y: number }[] = []
  const n = RAMP.segments
  const th = (RAMP.maxAngleDeg * Math.PI) / 180
  let y = ROAD.y
  let z = RAMP.zStart
  pts.push({ z, y })
  const ds = RAMP.length / n
  for (let i = 0; i < n; i++) {
    const a = th * ((i + 0.5) / n)
    z -= Math.cos(a) * ds
    y += Math.sin(a) * ds
    pts.push({ z, y })
  }
  return pts
}
export const RAMP_PROFILE = rampProfile()
export const RAMP_LIP = RAMP_PROFILE[RAMP_PROFILE.length - 1]

/** Ramp surface as a trimesh (top surface + side skirts) for the collider. */
export function rampTrimesh() {
  const v: number[] = []
  const idx: number[] = []
  const w = RAMP.halfWidth
  RAMP_PROFILE.forEach((p) => {
    v.push(-w, p.y, p.z, w, p.y, p.z)
  })
  for (let i = 0; i < RAMP_PROFILE.length - 1; i++) {
    const a = i * 2
    // top face, wound so the normal faces +Y (CCW seen from above)
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  return { vertices: new Float32Array(v), indices: new Uint32Array(idx) }
}

// Vertical build plane the player draws barriers on (perpendicular to travel).
export const BUILD_PLANE = {
  z: -86,
  xMin: -11,
  xMax: 11,
  yMin: 7,
  yMax: 27,
}
export const BARRIER = {
  thickness: 0.5,
  depth: 1.4,
  maxSegments: 24,
  minSegLen: 0.6,
  maxSegLen: 3.5,
}

export const FINISH_Z = -110
export const PLAZA = { zStart: -60, zEnd: -170, halfWidth: 18 }

export const CAR_START = { x: 0, y: ROAD.y + 0.75, z: 58 }
export const CAR_START_YAW = Math.PI / 2 // car local +X (forward) -> world -Z

export type Cuboid = {
  pos: [number, number, number]
  half: [number, number, number]
  rotY?: number
}

/** Colliders that matter for the run-up and launch (used by the predictor too). */
export const LAUNCH_COLLIDERS: Cuboid[] = [
  // viaduct deck
  {
    pos: [0, ROAD.y - 0.6, (ROAD.zStart + ROAD.zEnd) / 2],
    half: [ROAD.halfWidth + 0.6, 0.6, (ROAD.zStart - ROAD.zEnd) / 2],
  },
  // parapets
  {
    pos: [-(ROAD.halfWidth + 0.3), ROAD.y + 0.55, (ROAD.zStart + ROAD.zEnd) / 2],
    half: [0.3, 0.55, (ROAD.zStart - ROAD.zEnd) / 2],
  },
  {
    pos: [ROAD.halfWidth + 0.3, ROAD.y + 0.55, (ROAD.zStart + ROAD.zEnd) / 2],
    half: [0.3, 0.55, (ROAD.zStart - ROAD.zEnd) / 2],
  },
  // end-stop wall at the start of the road
  { pos: [0, ROAD.y + 0.8, ROAD.zStart + 0.3], half: [ROAD.halfWidth, 0.8, 0.3] },
]

/** Ground / bastion colliders that are not needed for prediction. */
export const WORLD_COLLIDERS: Cuboid[] = [
  { pos: [0, -1, -40], half: [260, 1, 320] }, // ground
  // stone bastion under the ramp
  { pos: [0, (ROAD.y - 0.4) / 2, RAMP.zStart - 9], half: [RAMP.halfWidth + 1, (ROAD.y - 0.4) / 2, 9] },
]

export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
