// Procedural sports-car body: lofted cross-sections (superellipse rings)
// along a hand-tuned side profile, with wheel arches cut into the flanks.
// Car local frame: +X forward, +Y up, +Z right; ground sits at y = -0.745.
import * as THREE from 'three'

type Table = [number, number][]

/** Catmull-Rom interpolation over a table sorted by x (descending or ascending). */
function curve(tab: Table) {
  const t = [...tab].sort((a, b) => a[0] - b[0])
  return (x: number) => {
    if (x <= t[0][0]) return t[0][1]
    if (x >= t[t.length - 1][0]) return t[t.length - 1][1]
    let i = 0
    while (t[i + 1][0] < x) i++
    const p0 = t[Math.max(0, i - 1)]
    const p1 = t[i]
    const p2 = t[i + 1]
    const p3 = t[Math.min(t.length - 1, i + 2)]
    const u = (x - p1[0]) / (p2[0] - p1[0])
    const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * (p2[0] - p1[0])
    const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * (p2[0] - p1[0])
    const u2 = u * u
    const u3 = u2 * u
    return (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2
  }
}

export const BODY = {
  xFront: 2.32,
  xRear: -2.3,
  wheelY: -0.39,
  archR: 0.44,
  axles: [1.36, -1.36],
}

const halfW = curve([
  [2.32, 0.78],
  [2.22, 0.9],
  [2.0, 0.965],
  [1.36, 0.99],
  [0.5, 0.975],
  [-0.4, 0.98],
  [-1.36, 1.0],
  [-1.95, 0.985],
  [-2.2, 0.94],
  [-2.3, 0.88],
])
const yBot = curve([
  [2.32, -0.52],
  [2.1, -0.585],
  [1.8, -0.6],
  [-1.8, -0.6],
  [-2.05, -0.56],
  [-2.3, -0.49],
])
export const yTop = curve([
  [2.32, -0.3],
  [2.2, -0.13],
  [2.0, -0.04],
  [1.6, 0.03],
  [1.36, 0.06],
  [0.85, 0.1],
  [0.2, 0.125],
  [-0.6, 0.14],
  [-1.36, 0.18],
  [-1.85, 0.17],
  [-2.15, 0.15],
  [-2.25, 0.1],
  [-2.3, 0.0],
])

function superSign(v: number, e: number) {
  return Math.sign(v) * Math.pow(Math.abs(v), e)
}

export function bodyGeometry() {
  const NX = 64
  const M = 48
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= NX; i++) {
    const u = i / NX
    // denser sampling near the ends
    const x = BODY.xRear + (BODY.xFront - BODY.xRear) * (0.5 - 0.5 * Math.cos(u * Math.PI))
    const W = halfW(x)
    const b = yBot(x)
    const tp = yTop(x)
    const mid = b + (tp - b) * 0.42
    for (let j = 0; j < M; j++) {
      const th = (j / M) * Math.PI * 2
      const c = Math.cos(th)
      const s = Math.sin(th)
      const top = s > 0
      const hy = top ? tp - mid : mid - b
      let y = mid + superSign(s, top ? 0.45 : 0.25) * hy
      let z = superSign(c, top ? 0.42 : 0.3) * W
      // tumblehome: flanks pull in towards the top
      if (top) z *= 1 - 0.1 * Math.pow(Math.max(0, (y - mid) / hy), 2)
      // wheel arches
      let dark = 0
      for (const ax of BODY.axles) {
        const dx = x - ax
        if (Math.abs(dx) < BODY.archR && Math.abs(z) > 0.6) {
          const archY = BODY.wheelY + Math.sqrt(BODY.archR * BODY.archR - dx * dx)
          if (y < archY) {
            y = archY
            z = Math.sign(z) * Math.max(0.6, Math.abs(z) * 0.985)
            dark = 1
          }
        }
      }
      pos.push(x, y, z)
      const k = dark ? 0.04 : 1
      col.push(k, k, k)
    }
  }
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < M; j++) {
      const a = i * M + j
      const b2 = i * M + ((j + 1) % M)
      const c = (i + 1) * M + j
      const d = (i + 1) * M + ((j + 1) % M)
      idx.push(a, c, b2, b2, c, d)
    }
  // caps
  for (const [ring, flip] of [
    [0, true],
    [NX, false],
  ] as const) {
    let cx = 0
    let cy = 0
    let cz = 0
    for (let j = 0; j < M; j++) {
      cx += pos[(ring * M + j) * 3]
      cy += pos[(ring * M + j) * 3 + 1]
      cz += pos[(ring * M + j) * 3 + 2]
    }
    const ci = pos.length / 3
    pos.push(cx / M, cy / M, cz / M)
    col.push(1, 1, 1)
    for (let j = 0; j < M; j++) {
      const a = ring * M + j
      const b2 = ring * M + ((j + 1) % M)
      if (flip) idx.push(ci, a, b2)
      else idx.push(ci, b2, a)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  ensureOutward(g)
  return g
}

/** Flip winding if the topmost vertex normal points down. */
function ensureOutward(g: THREE.BufferGeometry) {
  const p = g.attributes.position
  let best = 0
  for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(best)) best = i
  g.computeVertexNormals()
  if (g.attributes.normal.getY(best) < 0) {
    const ix = g.index!
    for (let i = 0; i < ix.count; i += 3) {
      const t = ix.getX(i + 1)
      ix.setX(i + 1, ix.getX(i + 2))
      ix.setX(i + 2, t)
    }
    ix.needsUpdate = true
    g.computeVertexNormals()
  }
}

const roofTop = curve([
  [0.86, 0.11],
  [0.7, 0.2],
  [0.3, 0.37],
  [0.0, 0.455],
  [-0.35, 0.475],
  [-0.7, 0.44],
  [-1.1, 0.32],
  [-1.42, 0.2],
  [-1.5, 0.17],
])

/** Glass greenhouse, optionally restricted to the roof panel (paint). */
export function cabinGeometry(roofOnly = false) {
  const x0 = roofOnly ? 0.05 : 0.86
  const x1 = roofOnly ? -0.92 : -1.5
  const NX = 40
  const prof: [number, number][] = [] // (zFrac, yFrac) across the cabin section
  const N = 16
  for (let j = 0; j <= N; j++) {
    const a = (j / N) * Math.PI // 0 = right base, PI = left base
    prof.push([Math.cos(a), Math.sin(a)])
  }
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= NX; i++) {
    const x = x0 + ((x1 - x0) * i) / NX
    const base = yTop(x) - 0.03
    const top = roofTop(x) + (roofOnly ? 0.008 : 0)
    const bw = halfW(x) * 0.84
    const tw = 0.6
    for (let j = 0; j <= N; j++) {
      const [c, s] = prof[j]
      const sp = Math.pow(s, 0.55)
      const y = base + (top - base) * sp
      const w = bw + (tw - bw) * Math.pow(s, 1.6)
      let z = c * w * (roofOnly ? 1.0 : 1)
      if (roofOnly && Math.abs(c) > 0.62) z = Math.sign(c) * 0.62 * w
      pos.push(x, roofOnly ? Math.max(y, top - 0.06) : y, z)
    }
  }
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < N; j++) {
      const a = i * (N + 1) + j
      const b = a + 1
      const c = a + N + 1
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  ensureOutward(g)
  return g
}

export function tireGeometry(r = 0.355, w = 0.27) {
  const h = w / 2
  const pts = [
    [0.255, -h + 0.01],
    [0.31, -h],
    [r - 0.02, -h + 0.012],
    [r - 0.003, -h + 0.045],
    [r, -h * 0.4],
    [r, h * 0.4],
    [r - 0.003, h - 0.045],
    [r - 0.02, h - 0.012],
    [0.31, h],
    [0.255, h - 0.01],
  ].map(([a, b]) => new THREE.Vector2(a, b))
  const g = new THREE.LatheGeometry(pts, 40)
  g.rotateX(Math.PI / 2)
  return g
}

/** Ten-spoke forged rim facing +Z. */
export function rimGeometry() {
  const parts: THREE.BufferGeometry[] = []
  const barrel = new THREE.CylinderGeometry(0.255, 0.255, 0.24, 36, 1, true)
  barrel.rotateX(Math.PI / 2)
  parts.push(barrel)
  const lip = new THREE.TorusGeometry(0.247, 0.014, 6, 40)
  lip.translate(0, 0, 0.115)
  parts.push(lip)
  for (let k = 0; k < 10; k++) {
    const sp = new THREE.BoxGeometry(0.2, 0.034, 0.035)
    sp.translate(0.145, 0, 0.1)
    // slight dish
    sp.rotateY(-0.12)
    sp.rotateZ((k / 10) * Math.PI * 2 + (k % 2 ? 0.1 : -0.1))
    parts.push(sp)
  }
  const hub = new THREE.CylinderGeometry(0.075, 0.085, 0.06, 20)
  hub.rotateX(Math.PI / 2)
  hub.translate(0, 0, 0.11)
  parts.push(hub)
  const inner = new THREE.CircleGeometry(0.25, 30)
  inner.translate(0, 0, -0.02)
  parts.push(inner)
  return mergeSimple(parts)
}

export function mergeSimple(parts: THREE.BufferGeometry[]) {
  const pos: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  let off = 0
  for (const g0 of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0
    if (!g.attributes.normal) g.computeVertexNormals()
    const p = g.attributes.position
    const n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      nor.push(n.getX(i), n.getY(i), n.getZ(i))
      idx.push(off + i)
    }
    off += p.count
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  out.setIndex(idx)
  return out
}
