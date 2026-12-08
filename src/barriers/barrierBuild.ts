// Turns a freehand stroke on the build plane into a short chain of straight,
// connected segments. Each segment later becomes a solid cuboid collider.
import { BARRIER, BUILD_PLANE } from '../levels/level1'

export type P2 = [number, number] // (x, y) on the build plane
export type BarrierStroke = { points: P2[] } // simplified vertices (connected chain)
export type Segment = { a: P2; b: P2; len: number; angle: number; cx: number; cy: number }

export function clampToPlane(p: P2): P2 {
  return [
    Math.min(BUILD_PLANE.xMax, Math.max(BUILD_PLANE.xMin, p[0])),
    Math.min(BUILD_PLANE.yMax, Math.max(BUILD_PLANE.yMin, p[1])),
  ]
}

export function insidePlane(p: P2) {
  return p[0] >= BUILD_PLANE.xMin && p[0] <= BUILD_PLANE.xMax && p[1] >= BUILD_PLANE.yMin && p[1] <= BUILD_PLANE.yMax
}

const dist = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1])

function perpDist(p: P2, a: P2, b: P2) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  if (l2 === 0) return dist(p, a)
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

/** Ramer-Douglas-Peucker simplification. */
export function simplify(pts: P2[], eps = 0.22): P2[] {
  if (pts.length < 3) return pts.slice()
  let maxD = 0
  let idx = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDist(pts[i], pts[0], pts[pts.length - 1])
    if (d > maxD) {
      maxD = d
      idx = i
    }
  }
  if (maxD > eps) {
    const l = simplify(pts.slice(0, idx + 1), eps)
    const r = simplify(pts.slice(idx), eps)
    return l.slice(0, -1).concat(r)
  }
  return [pts[0], pts[pts.length - 1]]
}

/** Merge too-short pieces, split too-long ones. */
export function normalizeChain(pts: P2[]): P2[] {
  if (pts.length < 2) return pts
  const out: P2[] = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const last = out[out.length - 1]
    const p = pts[i]
    const d = dist(last, p)
    if (d < BARRIER.minSegLen && i < pts.length - 1) continue
    if (d > BARRIER.maxSegLen) {
      const n = Math.ceil(d / BARRIER.maxSegLen)
      for (let k = 1; k < n; k++) out.push([last[0] + ((p[0] - last[0]) * k) / n, last[1] + ((p[1] - last[1]) * k) / n])
    }
    out.push(p)
  }
  // drop a degenerate final piece
  if (out.length > 2 && dist(out[out.length - 1], out[out.length - 2]) < BARRIER.minSegLen * 0.5) out.splice(out.length - 2, 1)
  return out
}

export function chainLength(pts: P2[]) {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i])
  return l
}

/** Trim a chain so its length fits within `maxLen`. */
export function trimChain(pts: P2[], maxLen: number): P2[] {
  const out: P2[] = [pts[0]]
  let l = 0
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i])
    if (l + d <= maxLen) {
      out.push(pts[i])
      l += d
    } else {
      const t = (maxLen - l) / d
      if (t > 0.05) out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t])
      break
    }
  }
  return out
}

export function strokeToSegments(s: BarrierStroke): Segment[] {
  const segs: Segment[] = []
  for (let i = 1; i < s.points.length; i++) {
    const a = s.points[i - 1]
    const b = s.points[i]
    const len = dist(a, b)
    if (len < 0.05) continue
    segs.push({ a, b, len, angle: Math.atan2(b[1] - a[1], b[0] - a[0]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 })
  }
  return segs
}

export function allSegments(strokes: BarrierStroke[]) {
  return strokes.flatMap(strokeToSegments)
}

/**
 * Build a stroke from raw pointer samples, respecting the remaining ink and
 * segment budget. Returns null if nothing usable is left.
 */
export function buildStroke(raw: P2[], inkLeft: number, segsLeft: number): BarrierStroke | null {
  if (raw.length < 2 || inkLeft <= 0.3 || segsLeft <= 0) return null
  let chain = normalizeChain(simplify(raw))
  if (chain.length < 2) return null
  chain = trimChain(chain, inkLeft)
  if (chain.length - 1 > segsLeft) chain = chain.slice(0, segsLeft + 1)
  if (chain.length < 2 || chainLength(chain) < 0.4) return null
  return { points: chain }
}
