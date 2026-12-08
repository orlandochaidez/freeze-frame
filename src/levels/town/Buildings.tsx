import * as THREE from 'three'
import { useMemo, useEffect } from 'react'
import { TownMaterials } from '../../assets/materials'
import { Building, buildingHeight, GROUND_FLOOR_H, FLOOR_H } from './townData'
import { GeoBucket, boxUV, hipRoof, trs } from './geom'

type Inst = { m: THREE.Matrix4; c?: string }

const WIN_W = 1.1
const WIN_H = 1.75

function frameGeometry() {
  // flat painted frame (outer rect minus two panes), sits just proud of the glass
  const t = 0.09
  const W2 = WIN_W / 2 + t
  const H2 = WIN_H / 2 + t
  const shape = new THREE.Shape()
  shape.moveTo(-W2, -H2)
  shape.lineTo(W2, -H2)
  shape.lineTo(W2, H2)
  shape.lineTo(-W2, H2)
  shape.lineTo(-W2, -H2)
  const pane = (x0: number, x1: number, y0: number, y1: number) => {
    const h = new THREE.Path()
    h.moveTo(x0, y0)
    h.lineTo(x0, y1)
    h.lineTo(x1, y1)
    h.lineTo(x1, y0)
    h.lineTo(x0, y0)
    shape.holes.push(h)
  }
  const m = 0.025
  pane(-WIN_W / 2, -m, -WIN_H / 2, WIN_H / 2)
  pane(m, WIN_W / 2, -WIN_H / 2, WIN_H / 2)
  const g = new THREE.ShapeGeometry(shape)
  g.translate(0, 0, 0.05)
  return g
}

export function Buildings({ buildings, mats, quality }: { buildings: Building[]; mats: TownMaterials; quality: string }) {
  const data = useMemo(() => {
    const bucket = new GeoBucket()
    const glass: Inst[] = []
    const frames: Inst[] = []
    const shutters: Inst[] = []
    const trims: Inst[] = []
    const rails: Inst[] = []
    const doors: Inst[] = []
    const awnings: Inst[] = []
    const lite = quality === 'low'

    for (const b of buildings) {
      const H = buildingHeight(b)
      const B = trs(b.cx, 0, b.cz, b.rotY)
      const local = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) => B.clone().multiply(trs(x, y, z, ry, sx, sy, sz, rx))
      // body
      bucket.add('plaster' + b.color, boxUV(b.w, H, b.d), local(0, H / 2, 0))
      // stone base
      bucket.add('limestone', boxUV(b.w + 0.12, 1.1, b.d + 0.12), local(0, 0.55, 0))
      // floor cornices
      for (let f = 0; f < b.floors; f++) {
        const y = GROUND_FLOOR_H + f * FLOOR_H
        bucket.add('trim', boxUV(b.w + 0.16, 0.16, b.d + 0.16), local(0, y, 0))
      }
      bucket.add('trim', boxUV(b.w + 0.5, 0.32, b.d + 0.5), local(0, H - 0.1, 0))
      // roof
      if (b.roof === 'hip') {
        bucket.add('roof', hipRoof(b.w, b.d, Math.min(b.w, b.d) * 0.24, 0.35), local(0, H + 0.06, 0))
      } else {
        const p = 0.25
        bucket.add('plaster' + b.color, boxUV(b.w, 0.9, p), local(0, H + 0.45, b.d / 2 - p / 2))
        bucket.add('plaster' + b.color, boxUV(b.w, 0.9, p), local(0, H + 0.45, -b.d / 2 + p / 2))
        bucket.add('plaster' + b.color, boxUV(p, 0.9, b.d), local(b.w / 2 - p / 2, H + 0.45, 0))
        bucket.add('plaster' + b.color, boxUV(p, 0.9, b.d), local(-b.w / 2 + p / 2, H + 0.45, 0))
        bucket.add('trim', boxUV(b.w + 0.1, 0.12, b.d + 0.1), local(0, H + 0.95, 0))
        // little roof stair hut
        bucket.add('plaster' + b.color, boxUV(2.2, 2.3, 2.4), local(b.w / 4, H + 1.15, -b.d / 5))
      }

      // facades: 0 front(+z) 1 back(-z) 2 right(+x) 3 left(-x)
      const faces = [
        { ry: 0, off: b.d / 2, width: b.w, front: true },
        { ry: Math.PI, off: b.d / 2, width: b.w, front: false },
        { ry: Math.PI / 2, off: b.w / 2, width: b.d, front: false },
        { ry: -Math.PI / 2, off: b.w / 2, width: b.d, front: false },
      ]
      faces.forEach((fc, fi) => {
        if (lite && fi > 0 && b.back) return
        if (b.back && fi === 1) return
        const n = Math.max(1, Math.floor((fc.width - 1.0) / 2.7))
        const sp = fc.width / n
        const F = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0) => local(0, 0, 0, fc.ry).multiply(trs(x, y, fc.off + z, 0, sx, sy, sz, rx))
        for (let i = 0; i < n; i++) {
          const x = -fc.width / 2 + sp * (i + 0.5)
          // ground floor
          if (fc.front && b.shop) {
            if (i % 2 === 0) {
              doors.push({ m: F(x, 1.35, 0.02, 1.3, 2.6, 1) })
              trims.push({ m: F(x, 2.8, 0.06, 1.7, 0.25, 0.14) })
            } else {
              glass.push({ m: F(x, 1.55, 0.02, Math.min(2.2, sp - 0.6), 2.3, 1) })
              trims.push({ m: F(x, 2.82, 0.06, Math.min(2.5, sp - 0.3), 0.22, 0.14) })
              awnings.push({ m: F(x, 3.25, 0.62, Math.min(2.6, sp - 0.2), 1, 1.25, 0.55), c: b.shutter })
            }
          } else if (fi < 2 || i === 0) {
            glass.push({ m: F(x, 2.0, 0.02, 0.9, 1.4, 1) })
            frames.push({ m: F(x, 2.0, 0.0, 0.82, 0.8, 1) })
          }
          // upper floors
          for (let f = 0; f < b.floors; f++) {
            const y = GROUND_FLOOR_H + f * FLOOR_H + 1.45
            glass.push({ m: F(x, y, 0.02, WIN_W, WIN_H, 1) })
            frames.push({ m: F(x, y, 0.0) })
            trims.push({ m: F(x, y - WIN_H / 2 - 0.1, 0.07, WIN_W + 0.35, 0.1, 0.16) })
            trims.push({ m: F(x, y + WIN_H / 2 + 0.16, 0.04, WIN_W + 0.4, 0.14, 0.1) })
            if (!lite || fc.front) {
              const open = (i + f + b.floors) % 3 !== 0
              const sx = WIN_W / 2 + (open ? 0.33 : -0.28)
              const sz = open ? 0.06 : 0.1
              shutters.push({ m: F(-sx, y, sz, 1, 1, 1), c: b.shutter })
              shutters.push({ m: F(sx, y, sz, 1, 1, 1), c: b.shutter })
            }
            if (fc.front && b.balcony === 'each' && (f + i) % 2 === 0) {
              trims.push({ m: F(x, y - WIN_H / 2 - 0.12, 0.48, 1.7, 0.14, 0.95) })
              rails.push({ m: F(x, y - WIN_H / 2 + 0.43, 0.94, 1.0, 1.0, 1) })
              rails.push({ m: F(x - 0.84, y - WIN_H / 2 + 0.43, 0.5, 1, 1.0, 0.55).multiply(trs(0, 0, 0, Math.PI / 2)) })
              rails.push({ m: F(x + 0.84, y - WIN_H / 2 + 0.43, 0.5, 1, 1.0, 0.55).multiply(trs(0, 0, 0, Math.PI / 2)) })
            }
          }
        }
        if (fc.front && b.balcony === 'long') {
          const y = GROUND_FLOOR_H + 1.45 - WIN_H / 2
          trims.push({ m: F(0, y - 0.12, 0.55, fc.width - 0.6, 0.16, 1.1) })
          const mods = Math.floor((fc.width - 0.6) / 1.6)
          for (let k = 0; k < mods; k++) rails.push({ m: F(-((mods - 1) * 1.6) / 2 + k * 1.6, y + 0.43, 1.08, 1, 1, 1) })
        }
      })
    }

    const merged = bucket.merged()
    const frameGeo = frameGeometry()
    const shutterGeo = new THREE.BoxGeometry(0.56, WIN_H, 0.04)
    const unitBox = new THREE.BoxGeometry(1, 1, 1)
    const plane = new THREE.PlaneGeometry(1, 1)
    const railGeo = new THREE.PlaneGeometry(1.6, 1.0)
    const awningGeo = new THREE.PlaneGeometry(1, 1)
    awningGeo.rotateX(-Math.PI / 2.6)

    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, list: Inst[], cast = false) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length))
      const col = new THREE.Color()
      list.forEach((it, i) => {
        im.setMatrixAt(i, it.m)
        if (it.c) im.setColorAt(i, col.set(it.c))
      })
      im.count = list.length
      im.castShadow = cast
      im.receiveShadow = true
      im.instanceMatrix.needsUpdate = true
      im.computeBoundingSphere()
      return im
    }
    const instanced = [
      make(plane, mats.glass, glass),
      make(frameGeo, mats.frame, frames),
      make(shutterGeo, mats.shutter, shutters),
      make(unitBox, mats.trim, trims, true),
      make(railGeo, mats.railing, rails, true),
      make(plane, mats.wood, doors),
      make(awningGeo, mats.awning, awnings, true),
    ]
    return { merged, instanced, geos: [frameGeo, shutterGeo, unitBox, plane, railGeo, awningGeo] }
  }, [buildings, mats, quality])

  useEffect(
    () => () => {
      data.merged.forEach((m) => m.geometry.dispose())
      data.geos.forEach((g) => g.dispose())
      data.instanced.forEach((im) => im.dispose())
    },
    [data],
  )

  const matFor = (key: string): THREE.Material => {
    if (key.startsWith('plaster')) return mats.plaster[+key.slice(7)]
    return (mats as any)[key]
  }
  return (
    <group>
      {data.merged.map((m) => (
        <mesh key={m.key} geometry={m.geometry} material={matFor(m.key)} castShadow receiveShadow />
      ))}
      {data.instanced.map((im, i) => (
        <primitive key={i} object={im} />
      ))}
    </group>
  )
}
