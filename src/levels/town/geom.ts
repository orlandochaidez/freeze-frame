import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** BoxGeometry whose UVs are in metres (so tiling textures keep real scale). */
export function boxUV(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv as THREE.BufferAttribute
  // face order: px, nx, py, ny, pz, nz (4 verts each)
  const dims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ]
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k
      uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1])
    }
  }
  return g
}

/** Hip roof with eaves overhang; UVs in metres along the slope. */
export function hipRoof(w: number, d: number, h: number, over = 0.45) {
  const W = w / 2 + over
  const D = d / 2 + over
  const ridge = Math.max(0, W - D) // ridge runs along X when wider than deep
  const ridgeZ = Math.max(0, D - W)
  const pos: number[] = []
  const uvs: number[] = []
  const tri = (a: number[], b: number[], c: number[]) => {
    pos.push(...a, ...b, ...c)
  }
  const A = [-W, 0, D]
  const B = [W, 0, D]
  const C = [W, 0, -D]
  const Dd = [-W, 0, -D]
  const R1 = [-ridge, h, ridgeZ]
  const R2 = [ridge, h, -ridgeZ]
  const R1b = [-ridge, h, -ridgeZ]
  const R2b = [ridge, h, ridgeZ]
  // front (+z): A B R2b R1
  tri(A, B, R2b)
  tri(A, R2b, R1)
  // back (-z): C D R1b R2
  tri(C, Dd, R1b)
  tri(C, R1b, R2)
  // right (+x): B C R2 R2b
  tri(B, C, R2)
  tri(B, R2, R2b)
  // left (-x): D A R1 R1b
  tri(Dd, A, R1)
  tri(Dd, R1, R1b)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  // planar-ish UVs: project each triangle onto its own plane
  const p = g.attributes.position
  const n = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i)
    const nz = n.getZ(i)
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const slope = Math.hypot(y, 0)
    if (Math.abs(nz) > Math.abs(nx)) uvs.push(x, (nz > 0 ? D - z : z + D) + slope * 0.3)
    else uvs.push(z, (nx > 0 ? W - x : x + W) + slope * 0.3)
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  return toIndexed(g)
}

/** Gable roof: ridge along X. */
export function gableRoof(w: number, d: number, h: number, over = 0.4) {
  const W = w / 2 + over
  const D = d / 2 + over
  const pos = [
    // front slope
    -W, 0, D, W, 0, D, W, h, 0, -W, 0, D, W, h, 0, -W, h, 0,
    // back slope
    W, 0, -D, -W, 0, -D, -W, h, 0, W, 0, -D, -W, h, 0, W, h, 0,
  ]
  const s = Math.hypot(D, h)
  const uv = [0, 0, 2 * W, 0, 2 * W, s, 0, 0, 2 * W, s, 0, s, 0, 0, 2 * W, 0, 2 * W, s, 0, 0, 2 * W, s, 0, s]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return toIndexed(g)
}

/** Triangular gable end wall (for gable roofs), facing +Z. */
export function gableEnd(w: number, h: number) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, h, 0], 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute([-w / 2, 0, w / 2, 0, 0, h], 2))
  g.computeVertexNormals()
  return toIndexed(g)
}

export function toIndexed(g: THREE.BufferGeometry) {
  if (g.index) return g
  const n = g.attributes.position.count
  const idx = new Array(n)
  for (let i = 0; i < n; i++) idx[i] = i
  g.setIndex(idx)
  return g
}

/** Keep only position/normal/uv and make indexed so geometries can be merged. */
export function clean(g: THREE.BufferGeometry) {
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', g.attributes.position)
  out.setAttribute('normal', g.attributes.normal ?? (g.computeVertexNormals(), g.attributes.normal))
  if (g.attributes.uv) out.setAttribute('uv', g.attributes.uv)
  else out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
  out.setIndex(g.index ? g.index : null)
  return toIndexed(out)
}

/** Collects geometries per material key and merges them into single meshes. */
export class GeoBucket {
  map = new Map<string, THREE.BufferGeometry[]>()
  add(key: string, g: THREE.BufferGeometry, m?: THREE.Matrix4) {
    const c = clean(g)
    if (m) c.applyMatrix4(m)
    if (!this.map.has(key)) this.map.set(key, [])
    this.map.get(key)!.push(c)
  }
  merged() {
    const out: { key: string; geometry: THREE.BufferGeometry }[] = []
    this.map.forEach((list, key) => {
      const g = mergeGeometries(list, false)
      if (g) {
        g.computeBoundingSphere()
        out.push({ key, geometry: g })
      }
      list.forEach((x) => x.dispose())
    })
    return out
  }
}

export const M4 = () => new THREE.Matrix4()
export function trs(x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  const m = new THREE.Matrix4()
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz))
  return m
}
