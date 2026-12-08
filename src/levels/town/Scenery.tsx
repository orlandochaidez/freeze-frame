import * as THREE from 'three'
import { useMemo, useEffect } from 'react'
import { TownMaterials } from '../../assets/materials'
import { seeded, ROAD, PLAZA } from '../level1'
import { Building, buildingHeight } from './townData'
import { GeoBucket, trs } from './geom'

function noise2(x: number, z: number) {
  // cheap smooth value-ish noise from sines (deterministic, no deps)
  return (
    Math.sin(x * 0.011 + 1.3) * Math.cos(z * 0.013 + 0.4) * 0.5 +
    Math.sin(x * 0.027 + z * 0.019) * 0.3 +
    Math.sin(x * 0.061 - z * 0.047 + 2.1) * 0.15 +
    Math.sin(x * 0.13 + z * 0.11) * 0.05
  )
}

function hillsGeometry() {
  const inner = 150
  const outer = 1400
  const rings = 34
  const segs = 160
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const c1 = new THREE.Color('#7f8a4c')
  const c2 = new THREE.Color('#a39b6a')
  const c3 = new THREE.Color('#56653a')
  const tmp = new THREE.Color()
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    const r = inner + (outer - inner) * Math.pow(t, 1.6)
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r - 40
      // rise away from town; lower towards +X ("the coast")
      const coast = 0.55 + 0.45 * Math.cos(a - Math.PI)
      let h = Math.max(0, (r - inner) / 9) * coast
      h += (noise2(x, z) * 0.5 + 0.5) * 70 * Math.min(1, (r - inner) / 300) * coast
      h = Math.min(h, 160)
      pos.push(x, h - 0.3, z)
      const n = noise2(x * 3.1, z * 2.7) * 0.5 + 0.5
      tmp.copy(c1).lerp(c2, n * 0.8).lerp(c3, Math.max(0, noise2(z * 1.7, x * 1.9)))
      col.push(tmp.r, tmp.g, tmp.b)
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j
      const b = a + segs + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function hillHeight(x: number, z: number) {
  const r = Math.hypot(x, z + 40)
  if (r < 150) return 0
  const a = Math.atan2(z + 40, x)
  const coast = 0.55 + 0.45 * Math.cos(a - Math.PI)
  let h = Math.max(0, (r - 150) / 9) * coast
  h += (noise2(x, z) * 0.5 + 0.5) * 70 * Math.min(1, (r - 150) / 300) * coast
  return Math.min(h, 160) - 0.3
}

function cypressGeometry() {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= 12; i++) {
    const t = i / 12
    const r = Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.7 * 0.9 * (1 - t * 0.55) + 0.02
    pts.push(new THREE.Vector2(r, t * 9))
  }
  const g = new THREE.LatheGeometry(pts, 9)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const k = 1 + Math.sin(y * 3.1 + p.getX(i) * 5) * 0.08
    p.setX(i, p.getX(i) * k)
    p.setZ(i, p.getZ(i) * k)
  }
  g.computeVertexNormals()
  return g
}

function pineCanopy() {
  const g = new THREE.IcosahedronGeometry(1, 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const k = 1 + Math.sin(x * 4.1 + z * 3.3) * 0.12 + Math.cos(y * 5 + x * 2) * 0.08
    p.setXYZ(i, x * 4.2 * k, y * 1.3 * k, z * 4.2 * k)
  }
  g.computeVertexNormals()
  return g
}

function shrubGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const k = 1 + Math.sin(x * 7 + y * 5 + z * 3) * 0.18
    p.setXYZ(i, x * k, y * k * 0.8, z * k)
  }
  g.computeVertexNormals()
  return g
}

function flowerGeometry() {
  // clustered blossom clump with vertex colours (magenta blossoms over green leaves)
  const g = new THREE.IcosahedronGeometry(1, 2)
  const p = g.attributes.position
  const col: number[] = []
  const pink = new THREE.Color('#c8287a')
  const pink2 = new THREE.Color('#e0559c')
  const leaf = new THREE.Color('#3d5a2a')
  for (let i = 0; i < p.count; i += 3) {
    const tri = Math.sin(i * 12.9898) * 43758.5453
    const r = tri - Math.floor(tri)
    const c = r < 0.28 ? leaf : r < 0.65 ? pink : pink2
    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k)
      const y = p.getY(i + k)
      const z = p.getZ(i + k)
      const n = 1 + Math.sin(x * 9 + y * 7) * 0.22 + Math.cos(z * 11 + x * 3) * 0.15
      p.setXYZ(i + k, x * n, y * n, z * n)
      col.push(c.r, c.g, c.b)
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

export function Scenery({ mats, buildings, quality }: { mats: TownMaterials; buildings: Building[]; quality: string }) {
  const hills = useMemo(hillsGeometry, [])
  const hillMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), [mats])

  const inst = useMemo(() => {
    const r = seeded(4242)
    const cypress: THREE.Matrix4[] = []
    const pines: THREE.Matrix4[] = []
    const trunks: THREE.Matrix4[] = []
    const shrubs: THREE.Matrix4[] = []
    const flowers: THREE.Matrix4[] = []
    const lamps: THREE.Matrix4[] = []
    const pots: THREE.Matrix4[] = []
    const n = quality === 'low' ? 260 : 620
    // cypress + pines on the hills
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2
      const rad = 160 + Math.pow(r(), 1.4) * 520
      const x = Math.cos(a) * rad
      const z = Math.sin(a) * rad - 40
      const y = hillHeight(x, z)
      const s = 0.8 + r() * 0.9
      if (r() < 0.55) cypress.push(trs(x, y - 0.2, z, r() * 6, s, s * (0.9 + r() * 0.5), s))
      else {
        pines.push(trs(x, y + 7 * s, z, r() * 6, s, s, s))
        trunks.push(trs(x, y, z, 0, s, s, s))
      }
    }
    // cypress lines at the town edge and around the church
    for (let z = 120; z > -250; z -= 7) {
      for (const s of [-1, 1]) {
        const x = s * (50 + r() * 3)
        cypress.push(trs(x, 0, z + r() * 2, r() * 6, 1, 0.95 + r() * 0.3, 1))
      }
    }
    for (const x of [-14, -10, 10, 14, 22, -22]) cypress.push(trs(x, 0, -244 + (x % 3), 0, 1.1, 1.2, 1.1))
    // potted orange trees + shrubs along the plaza
    for (let z = PLAZA.zStart - 6; z > PLAZA.zEnd + 6; z -= 9) {
      for (const s of [-1, 1]) {
        if (z < -122 && z > -134) continue
        const x = s * (PLAZA.halfWidth - 2.0)
        pots.push(trs(x, 0, z, 0, 1, 1, 1))
        shrubs.push(trs(x, 2.0, z, r() * 6, 1.05, 1.0, 1.05))
      }
    }
    // bougainvillea clumps climbing some facades
    buildings.forEach((b, i) => {
      if (b.back || i % 3 !== 0) return
      const H = buildingHeight(b)
      const side = i % 2 ? 1 : -1
      const B = trs(b.cx, 0, b.cz, b.rotY)
      for (let k = 0; k < 4; k++) {
        if (k > 2) break
        const m = B.clone().multiply(trs(side * (b.w / 2 - 0.5 - r() * 0.6), 1.0 + k * 1.5, b.d / 2 + 0.18, r() * 0.4, 0.75 + r() * 0.3, 0.85 + r() * 0.5, 0.28))
        flowers.push(m)
      }
    })
    // street lamps on the viaduct parapets
    for (let z = ROAD.zStart - 8; z > ROAD.zEnd; z -= 16) for (const s of [-1, 1]) lamps.push(trs(s * 4.8, ROAD.y + 1.1, z, s < 0 ? 0 : Math.PI))
    for (let z = PLAZA.zStart - 10; z > PLAZA.zEnd; z -= 18) for (const s of [-1, 1]) lamps.push(trs(s * (PLAZA.halfWidth - 0.6), 1.4, z, s < 0 ? 0 : Math.PI))
    return { cypress, pines, trunks, shrubs, flowers, lamps, pots }
  }, [buildings, quality])

  const meshes = useMemo(() => {
    const cyp = cypressGeometry()
    const canopy = pineCanopy()
    const trunk = new THREE.CylinderGeometry(0.22, 0.35, 7.5, 6)
    trunk.translate(0, 3.75, 0)
    const shrub = shrubGeometry()
    const pot = new THREE.CylinderGeometry(0.6, 0.45, 1.0, 12)
    pot.translate(0, 0.5, 0)
    const lampB = new GeoBucket()
    const post = new THREE.CylinderGeometry(0.07, 0.1, 3.6, 8)
    post.translate(0, 1.8, 0)
    lampB.add('i', post)
    const arm = new THREE.BoxGeometry(0.06, 0.06, 0.9)
    arm.translate(0, 3.5, 0.45)
    lampB.add('i', arm)
    const lantern = new THREE.CylinderGeometry(0.18, 0.12, 0.45, 6)
    lantern.translate(0, 3.2, 0.85)
    lampB.add('i', lantern)
    const lampGeo = lampB.merged()[0].geometry
    const potMat = new THREE.MeshStandardMaterial({ color: '#b5643c', roughness: 0.85 })
    const fruitMat = new THREE.MeshStandardMaterial({ color: '#3c5a2a', roughness: 0.9 })
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, list: THREE.Matrix4[], cast = true) => {
      const im = new THREE.InstancedMesh(g, m, Math.max(1, list.length))
      list.forEach((x, i) => im.setMatrixAt(i, x))
      im.count = list.length
      im.castShadow = cast
      im.receiveShadow = true
      im.computeBoundingSphere()
      return im
    }
    return [
      mk(cyp, mats.cypress, inst.cypress),
      mk(canopy, mats.foliage, inst.pines),
      mk(trunk, mats.bark, inst.trunks),
      mk(shrub, fruitMat, inst.shrubs),
      mk(pot, potMat, inst.pots),
      mk(flowerGeometry(), mats.flowers, inst.flowers),
      mk(lampGeo, mats.ironDark, inst.lamps),
    ]
  }, [inst, mats])

  useEffect(
    () => () => {
      meshes.forEach((m) => {
        m.geometry.dispose()
        m.dispose()
      })
      hills.dispose()
    },
    [meshes, hills],
  )

  return (
    <group>
      <mesh geometry={hills} material={hillMat} receiveShadow />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, -40]} material={mats.grass} receiveShadow>
        <circleGeometry args={[155, 48]} />
      </mesh>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  )
}
