// Deterministic Mediterranean town layout (seeded): building footprints,
// heights, colours and facade options. Used for rendering and colliders.
import { seeded, PLAZA, ROAD } from '../level1'

export type Building = {
  cx: number
  cz: number
  w: number // facade width (local X)
  d: number // depth (local Z)
  floors: number
  rotY: number // local +Z (facade) direction
  color: number
  roof: 'hip' | 'flat'
  balcony: 'none' | 'each' | 'long'
  shutter: string
  shop: boolean
  back: boolean // back-row building (less detail)
}

export const GROUND_FLOOR_H = 4.0
export const FLOOR_H = 3.2
export const buildingHeight = (b: Building) => GROUND_FLOOR_H + b.floors * FLOOR_H + 0.5

const SHUTTERS = ['#3f6b4e', '#2f5d73', '#5b7f6a', '#7a4a2e', '#4e6f88', '#6b8a3a', '#3a4f5c']

export function generateTown() {
  const r = seeded(1977)
  const rnd = (a: number, b: number) => a + (b - a) * r()
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const out: Building[] = []

  const row = (side: -1 | 1, xInner: number, z0: number, z1: number, gaps: [number, number][], opts: { back?: boolean; minF?: number; maxF?: number; face?: number }) => {
    let z = z0
    while (z > z1 + 5) {
      const gap = gaps.find(([a, b]) => z <= a && z > b)
      if (gap) {
        z = gap[1]
        continue
      }
      let w = rnd(7, 12.5)
      const nextGap = gaps.find(([a]) => a < z && a > z - w)
      if (nextGap) w = z - nextGap[0]
      if (z - w < z1) w = z - z1
      if (w < 4.5) {
        z -= w
        continue
      }
      const d = rnd(9, 12)
      const floors = Math.round(rnd(opts.minF ?? 2, opts.maxF ?? 4))
      out.push({
        cx: side * (xInner + d / 2),
        cz: z - w / 2,
        w: w - 0.05,
        d,
        floors,
        rotY: opts.face ?? (side < 0 ? Math.PI / 2 : -Math.PI / 2),
        color: Math.floor(r() * 10),
        roof: r() < 0.68 ? 'hip' : 'flat',
        balcony: opts.back ? (r() < 0.3 ? 'each' : 'none') : pick(['each', 'each', 'long', 'none'] as const),
        shutter: pick(SHUTTERS),
        shop: !opts.back && r() < 0.75,
        back: !!opts.back,
      })
      z -= w
    }
  }

  const crossGaps: [number, number][] = [
    [26, 18],
    [-14, -22],
  ]
  // rows along the viaduct (facades face the viaduct street)
  row(-1, ROAD.halfWidth + 7, 110, -40, crossGaps, { minF: 2, maxF: 4 })
  row(1, ROAD.halfWidth + 7, 110, -52, crossGaps, { minF: 2, maxF: 4 })
  // plaza rows
  const plazaGaps: [number, number][] = [[-124, -132]]
  row(-1, PLAZA.halfWidth + 1.5, -56, -200, plazaGaps, { minF: 3, maxF: 4 })
  row(1, PLAZA.halfWidth + 1.5, -56, -200, plazaGaps, { minF: 3, maxF: 4 })
  // back rows for the skyline
  row(-1, 33, 120, -215, [[26, 18], [-124, -132]], { back: true, minF: 3, maxF: 5, face: -Math.PI / 2 })
  row(1, 33, 120, -215, [[26, 18], [-124, -132]], { back: true, minF: 3, maxF: 5, face: Math.PI / 2 })
  // a row across the far end behind the church and beyond the start
  for (const [z, face] of [
    [-232, 0],
    [130, Math.PI],
  ] as const) {
    let x = -46
    while (x < 46) {
      const w = rnd(8, 12)
      out.push({
        cx: x + w / 2,
        cz: z,
        w,
        d: rnd(9, 11),
        floors: Math.round(rnd(3, 5)),
        rotY: face,
        color: Math.floor(r() * 10),
        roof: r() < 0.6 ? 'hip' : 'flat',
        balcony: 'each',
        shutter: pick(SHUTTERS),
        shop: false,
        back: true,
      })
      x += w + 0.1
    }
  }
  return out
}

/** Axis-aligned half extents of a building box (rotations are multiples of 90 deg). */
export function buildingHalf(b: Building): [number, number, number] {
  const swap = Math.abs(Math.sin(b.rotY)) > 0.5
  const h = buildingHeight(b)
  return swap ? [b.d / 2, h / 2, b.w / 2] : [b.w / 2, h / 2, b.d / 2]
}

export const CHURCH = { x: 0, z: -212, w: 15, len: 26, h: 14, towerX: 11.5, towerW: 5.5, towerH: 31 }
export const CLOCK_TOWER = { x: -16.5, z: -47, w: 4.8, h: 25 }
export const FOUNTAIN = { x: 0, z: -158, r: 3.4 }
