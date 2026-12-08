import * as THREE from 'three'
import { useMemo, useEffect } from 'react'
import { TownMaterials } from '../../assets/materials'
import { GeoBucket, boxUV, gableRoof, gableEnd, trs } from './geom'
import { ROAD, RAMP, PLAZA } from '../level1'
import { CHURCH, CLOCK_TOWER, FOUNTAIN } from './townData'

function archShape(w: number, h: number) {
  const s = new THREE.Shape()
  const r = w / 2
  s.moveTo(-r, 0)
  s.lineTo(r, 0)
  s.lineTo(r, h - r)
  s.absarc(0, h - r, r, 0, Math.PI, false)
  s.lineTo(-r, 0)
  return s
}

function viaductArches() {
  const len = ROAD.zStart - RAMP.zStart // 95 -> -40
  const top = ROAD.y - 1.2
  const shape = new THREE.Shape()
  shape.moveTo(RAMP.zStart, 0)
  shape.lineTo(ROAD.zStart, 0)
  shape.lineTo(ROAD.zStart, top)
  shape.lineTo(RAMP.zStart, top)
  shape.lineTo(RAMP.zStart, 0)
  const pitch = 11
  const n = Math.floor(len / pitch)
  const start = RAMP.zStart + (len - n * pitch) / 2
  for (let i = 0; i < n; i++) {
    const cz = start + pitch * (i + 0.5)
    const hole = new THREE.Path()
    const r = 3.9
    hole.moveTo(cz - r, 0)
    hole.lineTo(cz - r, 4.2)
    hole.absarc(cz, 4.2, r, Math.PI, 0, true)
    hole.lineTo(cz + r, 0)
    hole.lineTo(cz - r, 0)
    shape.holes.push(hole)
  }
  const D = ROAD.halfWidth * 2 + 1.0
  const g = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false, curveSegments: 10 })
  g.rotateY(-Math.PI / 2)
  g.translate(D / 2, 0, 0)
  return g
}

export function Landmarks({ mats }: { mats: TownMaterials }) {
  const merged = useMemo(() => {
    const b = new GeoBucket()
    const add = (k: string, g: THREE.BufferGeometry, m?: THREE.Matrix4) => b.add(k, g, m)
    const zMid = (ROAD.zStart + ROAD.zEnd) / 2
    const zLen = ROAD.zStart - ROAD.zEnd

    // ---------- viaduct ----------
    add('slates', viaductArches())
    add('slates', boxUV(ROAD.halfWidth * 2 + 1.2, 1.2, zLen), trs(0, ROAD.y - 0.6, zMid))
    add('trim', boxUV(ROAD.halfWidth * 2 + 1.5, 0.25, zLen), trs(0, ROAD.y - 1.25, zMid))
    add('asphalt', boxUV(7, 0.02, zLen), trs(0, ROAD.y + 0.01, zMid))
    for (const s of [-1, 1]) {
      add('sidewalk', boxUV(1, 0.15, zLen), trs(s * 4.0, ROAD.y + 0.075, zMid))
      add('trim', boxUV(0.12, 0.16, zLen), trs(s * 3.5, ROAD.y + 0.08, zMid))
      add('slates', boxUV(0.6, 1.0, zLen), trs(s * 4.8, ROAD.y + 0.5, zMid))
      add('limestone', boxUV(0.78, 0.14, zLen), trs(s * 4.8, ROAD.y + 1.07, zMid))
    }
    // end wall at the start
    add('slates', boxUV(ROAD.halfWidth * 2 + 1.2, 1.6, 0.6), trs(0, ROAD.y + 0.8, ROAD.zStart + 0.3))
    // road markings: dashed centre + edge lines
    for (let z = ROAD.zStart - 2; z > ROAD.zEnd + 2; z -= 6) add('paintWhite', boxUV(0.15, 0.01, 3), trs(0, ROAD.y + 0.03, z - 1.5))
    for (const s of [-1, 1]) add('paintWhite', boxUV(0.12, 0.01, zLen - 2), trs(s * 3.25, ROAD.y + 0.03, zMid))

    // ---------- bastion under the ramp ----------
    const bz0 = RAMP.zStart
    const bz1 = RAMP.zStart - 18
    add('slates', boxUV(RAMP.halfWidth * 2 + 2, ROAD.y - 0.4, bz0 - bz1), trs(0, (ROAD.y - 0.4) / 2, (bz0 + bz1) / 2))
    add('limestone', boxUV(RAMP.halfWidth * 2 + 2.4, 0.3, bz0 - bz1 + 0.4), trs(0, ROAD.y - 0.4, (bz0 + bz1) / 2))
    // buttresses
    for (const z of [bz0 - 4, bz0 - 10, bz0 - 16])
      for (const s of [-1, 1]) add('slates', boxUV(1.2, ROAD.y - 2, 1.6), trs(s * (RAMP.halfWidth + 1.4), (ROAD.y - 2) / 2, z))

    // ---------- ground ----------
    add('cobble', boxUV(96, 0.02, 380), trs(0, -0.01, -55))
    add('asphalt', boxUV(23, 0.02, 150), trs(0, 0.005, 35))
    for (const z of [22, -18]) add('asphalt', boxUV(110, 0.02, 8), trs(0, 0.008, z))
    for (const s of [-1, 1]) {
      add('sidewalk', boxUV(1.5, 0.15, 150), trs(s * 10.75, 0.075, 35))
      add('trim', boxUV(0.14, 0.17, 150), trs(s * 10.0, 0.085, 35))
    }
    for (let z = 108; z > -38; z -= 6) add('paintWhite', boxUV(0.14, 0.01, 3), trs(-7.2, 0.02, z))
    for (let z = 108; z > -38; z -= 6) add('paintWhite', boxUV(0.14, 0.01, 3), trs(7.2, 0.02, z))
    // plaza stone border bands
    for (let z = PLAZA.zStart - 10; z > PLAZA.zEnd; z -= 10) add('trim', boxUV(PLAZA.halfWidth * 2, 0.02, 0.35), trs(0, 0.012, z))
    // low stone retaining walls along the plaza
    for (const s of [-1, 1]) {
      add('slates', boxUV(0.8, 1.3, 50), trs(s * (PLAZA.halfWidth - 0.6), 0.65, PLAZA.zStart - 30))
      add('limestone', boxUV(1.0, 0.16, 50), trs(s * (PLAZA.halfWidth - 0.6), 1.36, PLAZA.zStart - 30))
    }

    // ---------- church ----------
    const C = CHURCH
    const cz = C.z
    add('limestone', boxUV(C.w, C.h, C.len), trs(C.x, C.h / 2, cz))
    const roof = gableRoof(C.len, C.w, 5, 0.5)
    add('roof', roof, trs(C.x, C.h, cz, Math.PI / 2))
    add('limestone', gableEnd(C.w, 5), trs(C.x, C.h, cz + C.len / 2))
    add('limestone', gableEnd(C.w, 5), trs(C.x, C.h, cz - C.len / 2, Math.PI))
    add('trim', boxUV(C.w + 0.4, 0.4, C.len + 0.4), trs(C.x, C.h, cz))
    const fz = cz + C.len / 2
    for (const s of [-1, 1]) add('limestone', boxUV(1.0, C.h + 0.2, 0.5), trs(C.x + s * (C.w / 2 - 0.2), C.h / 2, fz + 0.2))
    add('limestone', boxUV(4.6, 6.6, 0.5), trs(C.x, 3.3, fz + 0.15))
    // steps
    for (let i = 0; i < 3; i++) add('limestone', boxUV(8 - i * 0.8, 0.18, 1.2 - i * 0.35), trs(C.x, 0.09 + i * 0.18, fz + 1.1 - i * 0.2))
    // bell tower
    const tx = C.x + C.towerX
    const tz = cz + C.len / 2 - 3
    const tw = C.towerW
    add('limestone', boxUV(tw, C.towerH - 7, tw), trs(tx, (C.towerH - 7) / 2, tz))
    add('trim', boxUV(tw + 0.5, 0.35, tw + 0.5), trs(tx, C.towerH - 7, tz))
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      add('limestone', boxUV(1.0, 5, 1.0), trs(tx + x * (tw / 2 - 0.5), C.towerH - 4.5, tz + z * (tw / 2 - 0.5)))
    add('limestone', boxUV(tw * 0.45, 5, tw * 0.45), trs(tx, C.towerH - 4.5, tz))
    add('trim', boxUV(tw + 0.6, 0.45, tw + 0.6), trs(tx, C.towerH - 1.8, tz))
    const pyr = new THREE.ConeGeometry(tw * 0.78, 5.5, 4, 1)
    pyr.rotateY(Math.PI / 4)
    add('roof', pyr, trs(tx, C.towerH + 1.0, tz))
    add('ironDark', boxUV(0.15, 2.2, 0.15), trs(tx, C.towerH + 4.6, tz))
    add('ironDark', boxUV(1.1, 0.15, 0.15), trs(tx, C.towerH + 5.0, tz))

    // ---------- clock tower ----------
    const K = CLOCK_TOWER
    add('limestone', boxUV(K.w, K.h - 5, K.w), trs(K.x, (K.h - 5) / 2, K.z))
    add('slates', boxUV(K.w + 0.3, 3.5, K.w + 0.3), trs(K.x, 1.75, K.z))
    add('trim', boxUV(K.w + 0.5, 0.3, K.w + 0.5), trs(K.x, K.h - 5, K.z))
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      add('limestone', boxUV(0.8, 4, 0.8), trs(K.x + x * (K.w / 2 - 0.4), K.h - 3, K.z + z * (K.w / 2 - 0.4)))
    add('trim', boxUV(K.w + 0.5, 0.35, K.w + 0.5), trs(K.x, K.h - 1, K.z))
    const kp = new THREE.ConeGeometry(K.w * 0.74, 3.6, 4, 1)
    kp.rotateY(Math.PI / 4)
    add('roof', kp, trs(K.x, K.h + 0.8, K.z))

    // ---------- fountain ----------
    const F = FOUNTAIN
    const basin = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(F.r, 0),
        new THREE.Vector2(F.r + 0.15, 0.2),
        new THREE.Vector2(F.r + 0.1, 0.75),
        new THREE.Vector2(F.r - 0.25, 0.8),
        new THREE.Vector2(F.r - 0.3, 0.45),
        new THREE.Vector2(0.5, 0.45),
        new THREE.Vector2(0.45, 1.8),
        new THREE.Vector2(1.4, 2.0),
        new THREE.Vector2(1.45, 2.25),
        new THREE.Vector2(1.2, 2.3),
        new THREE.Vector2(0.3, 2.2),
        new THREE.Vector2(0.22, 3.0),
        new THREE.Vector2(0.35, 3.15),
        new THREE.Vector2(0, 3.3),
      ],
      28,
    )
    add('limestone', basin, trs(F.x, 0, F.z))
    const water = new THREE.CircleGeometry(F.r - 0.28, 28)
    water.rotateX(-Math.PI / 2)
    add('water', water, trs(F.x, 0.62, F.z))
    const w2 = new THREE.CircleGeometry(1.25, 20)
    w2.rotateX(-Math.PI / 2)
    add('water', w2, trs(F.x, 2.2, F.z))

    return b.merged()
  }, [])

  const decor = useMemo(() => {
    // arched dark openings (portal, belfry, clock faces) as separate small meshes
    const g = new GeoBucket()
    const C = CHURCH
    const fz = C.z + C.len / 2
    g.add('wood', new THREE.ShapeGeometry(archShape(3.0, 5.0), 12), trs(C.x, 0.55, fz + 0.42))
    const rose = new THREE.CircleGeometry(1.7, 32)
    g.add('glass', rose, trs(C.x, 10.2, fz + 0.05))
    const ring = new THREE.TorusGeometry(1.8, 0.2, 8, 40)
    g.add('trim', ring, trs(C.x, 10.2, fz + 0.1))
    const tx = C.x + C.towerX
    const tz = fz - 3
    for (let k = 0; k < 4; k++) {
      const ry = (k * Math.PI) / 2
      const m = trs(tx, 0, tz, ry).multiply(trs(0, C.towerH - 7.0 + 0.2, C.towerW / 2 - 0.35))
      g.add('ironDark', new THREE.ShapeGeometry(archShape(2.4, 4.3), 10), m)
    }
    // town-gate arch on the bastion face below the ramp
    g.add('wood', new THREE.ShapeGeometry(archShape(3.4, 5.2), 12), trs(0, 0, RAMP.zStart - 18 - 0.03, Math.PI))
    g.add('trim', new THREE.TorusGeometry(1.95, 0.22, 6, 24, Math.PI), trs(0, 3.5, RAMP.zStart - 18 - 0.12, Math.PI))
    const K = CLOCK_TOWER
    for (let k = 0; k < 4; k++) {
      const ry = (k * Math.PI) / 2
      g.add('ironDark', new THREE.ShapeGeometry(archShape(2.2, 3.4), 10), trs(K.x, 0, K.z, ry).multiply(trs(0, K.h - 4.9, K.w / 2 - 0.3)))
      g.add('frame', new THREE.CircleGeometry(1.25, 32), trs(K.x, 0, K.z, ry).multiply(trs(0, K.h - 7.6, K.w / 2 + 0.02)))
      g.add('ironDark', new THREE.TorusGeometry(1.3, 0.08, 6, 32), trs(K.x, 0, K.z, ry).multiply(trs(0, K.h - 7.6, K.w / 2 + 0.03)))
      g.add('ironDark', boxUV(0.08, 0.9, 0.03), trs(K.x, 0, K.z, ry).multiply(trs(0, K.h - 7.25, K.w / 2 + 0.05)))
      g.add('ironDark', boxUV(0.7, 0.08, 0.03), trs(K.x, 0, K.z, ry).multiply(trs(0.28, K.h - 7.6, K.w / 2 + 0.06, 0, 1, 1, 1, 0, 0.5)))
      g.add('wood', new THREE.ShapeGeometry(archShape(1.4, 2.6), 8), trs(K.x, 0, K.z, ry).multiply(trs(0, 0.0, K.w / 2 + 0.17)))
    }
    return g.merged()
  }, [])

  useEffect(
    () => () => {
      merged.forEach((m) => m.geometry.dispose())
      decor.forEach((m) => m.geometry.dispose())
    },
    [merged, decor],
  )

  const mat = (k: string) => (mats as any)[k] as THREE.Material
  return (
    <group>
      {merged.map((m) => (
        <mesh key={m.key} geometry={m.geometry} material={mat(m.key)} castShadow={m.key !== 'cobble' && m.key !== 'asphalt' && m.key !== 'paintWhite'} receiveShadow />
      ))}
      {decor.map((m) => (
        <mesh key={'d' + m.key} geometry={m.geometry} material={mat(m.key)} receiveShadow />
      ))}
    </group>
  )
}
