// The things that fly at you. Every model is built in code (no downloads),
// faces +Z (towards the camera when unrotated) and is re-centred on its
// bounding box so poses and silhouettes are easy to reason about.
import * as THREE from 'three'
import { bodyGeometry, cabinGeometry, tireGeometry, rimGeometry, mergeSimple } from '../vehicles/carGeometry'
import type { TownMaterials } from '../assets/materials'

export type Kind = 'sport' | 'van' | 'vespa' | 'bus' | 'cow' | 'cart' | 'rocket' | 'cafe' | 'house'

export type ObjDef = { kind: Kind; name: string; boss?: boolean; group: THREE.Group; size: THREE.Vector3; radius: number }

const MAT = () => ({
  rubber: new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.92 }),
  rim: new THREE.MeshStandardMaterial({ color: '#b9bec6', metalness: 0.95, roughness: 0.25 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#d8dade', metalness: 1, roughness: 0.12 }),
  black: new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.5, metalness: 0.2 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#0a0f14', metalness: 0.3, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.6 }),
  head: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6dd', emissiveIntensity: 4 }),
  tail: new THREE.MeshStandardMaterial({ color: '#330006', emissive: '#ff1030', emissiveIntensity: 2.4 }),
  white: new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: 0.75 }),
  pink: new THREE.MeshStandardMaterial({ color: '#f3a3b0', roughness: 0.8 }),
  horn: new THREE.MeshStandardMaterial({ color: '#e8dcc0', roughness: 0.6 }),
})

function paint(color: string, metal = 0.45, rough = 0.28) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: metal, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 })
}
function mesh(g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0]) {
  const o = new THREE.Mesh(g, m)
  o.position.set(...p)
  o.rotation.set(...r)
  return o
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
function rbox(w: number, h: number, d: number, r = 0.08) {
  // cheap rounded box: a box with bevel via ExtrudeGeometry
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.5, bevelSegments: 3, curveSegments: 4 })
  g.translate(0, 0, -(d - r * 2) / 2)
  return g
}
function wheel(m: ReturnType<typeof MAT>, r: number, w: number, x: number, y: number, z: number) {
  const g = new THREE.Group()
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 24), m.rubber)
  t.rotation.z = Math.PI / 2
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, w + 0.02, 16), m.rim)
  h.rotation.z = Math.PI / 2
  g.add(t, h)
  g.position.set(x, y, z)
  return g
}
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// ---------- the sports car from the 3D rebuild ----------
function sportsCar(m: ReturnType<typeof MAT>) {
  const g = new THREE.Group()
  const p = new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.2, color: '#d81e1e', metalness: 0.5, roughness: 0.28 })
  const b = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0) => {
    const q = new THREE.BoxGeometry(w, h, d)
    q.rotateZ(rz)
    q.rotateY(ry)
    q.translate(x, y, z)
    return q
  }
  g.add(new THREE.Mesh(bodyGeometry(), p))
  g.add(new THREE.Mesh(cabinGeometry(false), m.glass))
  g.add(new THREE.Mesh(cabinGeometry(true), p))
  g.add(
    new THREE.Mesh(
      mergeSimple([b(0.4, 0.035, 1.72, 2.12, -0.575, 0), b(0.3, 0.09, 1.5, -2.18, -0.52, 0), b(0.04, 0.13, 1.0, 2.21, -0.36, 0, 0, 0.45), b(0.14, 0.11, 0.2, 0.62, 0.21, 0.94), b(0.14, 0.11, 0.2, 0.62, 0.21, -0.94)]),
      m.black,
    ),
  )
  g.add(new THREE.Mesh(mergeSimple([b(0.05, 0.045, 0.44, 2.1, -0.1, 0.62, 0.45, 0.2), b(0.05, 0.045, 0.44, 2.1, -0.1, -0.62, -0.45, 0.2)]), m.head))
  g.add(new THREE.Mesh(mergeSimple([b(0.03, 0.035, 1.6, -2.285, 0.05, 0)]), m.tail))
  const tire = tireGeometry(0.355, 0.27)
  const rim = rimGeometry()
  for (const [x, z] of [
    [1.36, -0.84],
    [1.36, 0.84],
    [-1.36, -0.84],
    [-1.36, 0.84],
  ]) {
    const w = new THREE.Group()
    w.position.set(x, -0.46, z)
    w.scale.set(1, 1, z > 0 ? 1 : -1)
    w.add(new THREE.Mesh(tire, m.rubber), new THREE.Mesh(rim, m.rim))
    g.add(w)
  }
  // car frame is +X forward: turn it to face +Z
  const outer = new THREE.Group()
  g.rotation.y = -Math.PI / 2
  outer.add(g)
  return outer
}

function van(m: ReturnType<typeof MAT>) {
  const g = new THREE.Group()
  const body = paint('#f4f4f1', 0.1, 0.4)
  const logo = canvasTex(512, 256, (c) => {
    c.fillStyle = '#f4f4f1'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#8cf03c'
    c.fillRect(0, 150, 512, 40)
    c.fillStyle = '#ff2d86'
    c.fillRect(0, 190, 512, 14)
    c.fillStyle = '#14223f'
    c.font = 'italic 900 78px system-ui,sans-serif'
    c.fillText('SPEEDY', 40, 120)
  })
  const side = new THREE.MeshStandardMaterial({ map: logo, roughness: 0.45 })
  // cargo box
  const cargo = mesh(rbox(2.1, 2.3, 3.8, 0.12), body, [0, 0.35, -0.9])
  g.add(cargo)
  for (const s of [-1, 1]) g.add(mesh(new THREE.PlaneGeometry(3.6, 1.8), side, [s * 1.062, 0.35, -0.9], [0, (s * Math.PI) / 2, 0]))
  // cab
  g.add(mesh(rbox(2.06, 1.3, 1.5, 0.15), body, [0, -0.15, 1.55]))
  const ws = mesh(box(1.85, 0.95, 0.06), m.glass, [0, 0.82, 1.35], [-0.45, 0, 0])
  g.add(ws)
  g.add(mesh(box(2.06, 0.7, 0.9), body, [0, 0.95, 0.85]))
  g.add(mesh(box(2.0, 0.3, 0.12), m.black, [0, -0.6, 2.32]))
  g.add(mesh(box(1.4, 0.35, 0.05), m.black, [0, -0.15, 2.31]))
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.42, 0.22, 0.05), m.head, [s * 0.78, -0.12, 2.31]))
    g.add(mesh(box(0.08, 0.3, 0.25), m.black, [s * 1.13, 0.5, 1.6]))
  }
  for (const [x, z] of [
    [-0.95, 1.4],
    [0.95, 1.4],
    [-0.95, -1.9],
    [0.95, -1.9],
  ])
    g.add(wheel(m, 0.42, 0.3, x, -0.85, z))
  return g
}

function vespa(m: ReturnType<typeof MAT>) {
  const g = new THREE.Group()
  const mint = paint('#8fd3c4', 0.3, 0.3)
  const cream = new THREE.MeshStandardMaterial({ color: '#f1e6cc', roughness: 0.6 })
  // rear body (bulbous)
  const rear = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), mint)
  rear.scale.set(0.9, 0.85, 1.4)
  rear.position.set(0, 0.05, -0.45)
  g.add(rear)
  g.add(mesh(rbox(0.5, 0.12, 0.75, 0.05), m.black, [0, 0.45, -0.4])) // seat
  g.add(mesh(box(0.36, 0.06, 0.7), m.black, [0, -0.28, 0.25])) // floorboard
  const shield = mesh(rbox(0.6, 0.95, 0.1, 0.05), mint, [0, 0.15, 0.62], [-0.18, 0, 0])
  g.add(shield)
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9), m.chrome, [0, 0.25, 0.78], [-0.25, 0, 0]))
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75), m.chrome, [0, 0.72, 0.86], [0, 0, Math.PI / 2]))
  const lamp = mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 20), m.chrome, [0, 0.74, 0.95], [Math.PI / 2, 0, 0])
  g.add(lamp)
  g.add(mesh(new THREE.CircleGeometry(0.09, 20), m.head, [0, 0.74, 1.012]))
  const fender = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mint)
  fender.position.set(0, -0.28, 0.86)
  fender.scale.set(0.8, 0.6, 1.2)
  g.add(fender)
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.07, 10, 20), m.rubber, [0, -0.45, 0.86], [0, Math.PI / 2, 0]))
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.07, 10, 20), m.rubber, [0, -0.45, -0.68], [0, Math.PI / 2, 0]))
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16), cream, [0, -0.45, 0.86], [0, 0, Math.PI / 2]))
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16), cream, [0, -0.45, -0.68], [0, 0, Math.PI / 2]))
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), m.chrome, [s * 0.38, 0.72, 0.86]))
  g.add(mesh(box(0.14, 0.05, 0.12), m.tail, [0, 0.2, -1.02]))
  return g
}

function bus(m: ReturnType<typeof MAT>) {
  const g = new THREE.Group()
  const yel = paint('#f2b705', 0.15, 0.35)
  g.add(mesh(rbox(2.5, 2.6, 8.4, 0.18), yel, [0, 0.4, -1]))
  g.add(mesh(rbox(2.4, 1.3, 1.6, 0.18), yel, [0, -0.25, 3.9]))
  g.add(mesh(box(2.2, 1.0, 0.06), m.glass, [0, 1.05, 3.22]))
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.06, 0.85, 7.6), m.glass, [s * 1.26, 1.05, -1]))
    g.add(mesh(box(0.06, 0.12, 8.2), m.black, [s * 1.26, 0.05, -1]))
    g.add(mesh(box(0.06, 0.08, 8.2), m.black, [s * 1.26, -0.3, -1]))
    g.add(mesh(box(0.4, 0.25, 0.05), m.head, [s * 0.8, -0.2, 4.71]))
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), m.tail, [s * 0.9, 1.6, 3.25], [Math.PI / 2, 0, 0]))
  }
  g.add(mesh(box(1.2, 0.35, 0.05), m.black, [0, -0.45, 4.71]))
  g.add(mesh(box(2.5, 0.25, 0.15), m.black, [0, -0.85, 4.72]))
  const stop = canvasTex(128, 128, (c) => {
    c.fillStyle = '#c4161c'
    c.beginPath()
    for (let i = 0; i < 8; i++) c.lineTo(64 + 60 * Math.cos((i + 0.5) * (Math.PI / 4)), 64 + 60 * Math.sin((i + 0.5) * (Math.PI / 4)))
    c.fill()
    c.fillStyle = '#fff'
    c.font = 'bold 36px system-ui'
    c.textAlign = 'center'
    c.fillText('STOP', 64, 77)
  })
  g.add(mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshStandardMaterial({ map: stop, transparent: true, side: THREE.DoubleSide }), [-1.4, 0.7, 2.6], [0, -Math.PI / 2, 0]))
  for (const [x, z] of [
    [-1.05, 3.2],
    [1.05, 3.2],
    [-1.05, -3.6],
    [1.05, -3.6],
  ])
    g.add(wheel(m, 0.5, 0.35, x, -1.0, z))
  return g
}

function cow(m: ReturnType<typeof MAT>) {
  const g = new THREE.Group()
  const hide = canvasTex(256, 256, (c) => {
    c.fillStyle = '#f4f1ea'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#171717'
    const blobs = [
      [40, 60, 34, 22],
      [150, 40, 30, 26],
      [200, 150, 40, 30],
      [80, 170, 36, 28],
      [130, 230, 26, 18],
      [230, 240, 20, 14],
    ]
    for (const [x, y, rx, ry] of blobs) {
      c.beginPath()
      c.ellipse(x, y, rx, ry, x * 0.03, 0, Math.PI * 2)
      c.fill()
    }
  })
  const skin = new THREE.MeshStandardMaterial({ map: hide, roughness: 0.85 })
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.2, 8, 16), skin)
  body.rotation.x = Math.PI / 2
  g.add(body)
  const head = mesh(rbox(0.5, 0.55, 0.65, 0.12), skin, [0, 0.35, 1.25], [0.35, 0, 0])
  g.add(head)
  g.add(mesh(rbox(0.46, 0.28, 0.2, 0.08), m.pink, [0, 0.16, 1.6], [0.35, 0, 0]))
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.25, 8), m.horn, [s * 0.2, 0.7, 1.18], [0, 0, -s * 0.6]))
    g.add(mesh(box(0.22, 0.08, 0.12), skin, [s * 0.33, 0.52, 1.15], [0, 0, s * 0.3]))
    g.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), m.black, [s * 0.16, 0.5, 1.53]))
    for (const z of [-0.6, 0.6]) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.9, 10), skin, [s * 0.3, -0.75, z]))
  }
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7), skin, [0, -0.05, -1.25], [0.5, 0, 0]))
  g.add(mesh(new THREE.SphereGeometry(0.14, 10, 8), m.pink, [0, -0.5, -0.1]))
  return g
}

function cart(m: ReturnType<typeof MAT>) {
  const g = new THREE.Group()
  const grid = canvasTex(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128)
    c.strokeStyle = '#fff'
    c.lineWidth = 5
    for (let i = 0; i <= 128; i += 16) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i, 128)
      c.stroke()
      c.beginPath()
      c.moveTo(0, i)
      c.lineTo(128, i)
      c.stroke()
    }
  })
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping
  grid.repeat.set(3, 2)
  const wire = new THREE.MeshStandardMaterial({ color: '#c8cfd8', metalness: 0.9, roughness: 0.3, alphaMap: grid, alphaTest: 0.5, side: THREE.DoubleSide })
  const red = paint('#d81e1e', 0.2, 0.4)
  const W = 0.6
  const L = 0.95
  const H = 0.55
  const by = 0.2
  g.add(mesh(new THREE.PlaneGeometry(L, H), wire, [-W / 2, by, 0], [0, Math.PI / 2, 0]))
  g.add(mesh(new THREE.PlaneGeometry(L, H), wire, [W / 2, by, 0], [0, Math.PI / 2, 0]))
  g.add(mesh(new THREE.PlaneGeometry(W, H), wire, [0, by, L / 2]))
  g.add(mesh(new THREE.PlaneGeometry(W, H), wire, [0, by, -L / 2]))
  g.add(mesh(new THREE.PlaneGeometry(W, L), wire, [0, by - H / 2, 0], [Math.PI / 2, 0, 0]))
  g.add(mesh(box(W + 0.06, 0.05, 0.05), red, [0, by + H / 2 + 0.12, -L / 2 - 0.1]))
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9), m.chrome, [s * 0.27, -0.2, -0.2], [0.35, 0, 0]))
    g.add(mesh(box(0.03, 0.03, L), m.chrome, [s * W * 0.45, -0.52, 0]))
    for (const z of [-0.42, 0.42]) g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), m.black, [s * W * 0.45, -0.6, z], [0, 0, Math.PI / 2]))
  }
  return g
}

function rocket(m: ReturnType<typeof MAT>) {
  const g = new THREE.Group()
  const hull = paint('#eef1f6', 0.3, 0.3)
  const red = paint('#e2232f', 0.2, 0.35)
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.45, 2.4, 28), hull))
  g.add(mesh(new THREE.ConeGeometry(0.42, 1.1, 28), red, [0, 1.75, 0]))
  g.add(mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.18, 28), red, [0, -0.2, 0]))
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.3, 20), m.black, [0, -1.35, 0]))
  g.add(mesh(new THREE.ConeGeometry(0.26, 0.7, 16), new THREE.MeshBasicMaterial({ color: '#ffb347' }), [0, -1.8, 0], [Math.PI, 0, 0]))
  const port = mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 20), m.chrome, [0, 0.55, 0.43])
  g.add(port)
  g.add(mesh(new THREE.CircleGeometry(0.15, 20), m.glass, [0, 0.55, 0.44]))
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4
    const f = new THREE.Shape()
    f.moveTo(0, 0)
    f.lineTo(0.55, -0.45)
    f.lineTo(0.55, -0.85)
    f.lineTo(0, -0.55)
    const fg = new THREE.ExtrudeGeometry(f, { depth: 0.06, bevelEnabled: false })
    fg.translate(0.38, -0.55, -0.03)
    const fm = new THREE.Mesh(fg, red)
    fm.rotation.y = a
    g.add(fm)
  }
  return g
}

function cafe(m: ReturnType<typeof MAT>, mats: TownMaterials) {
  const g = new THREE.Group()
  const iron = mats.ironDark
  g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24), iron, [0, 0, 0]))
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.74), iron, [0, -0.38, 0]))
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.04, 16), iron, [0, -0.74, 0]))
  // parasol
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9), mats.frame, [0, 0.9, 0]))
  const stripes = canvasTex(256, 64, (c) => {
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 ? '#ffffff' : '#1f7a5a'
      c.fillRect(i * 16, 0, 16, 64)
    }
  })
  const cloth = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.9, side: THREE.DoubleSide })
  g.add(mesh(new THREE.ConeGeometry(1.25, 0.5, 16, 1, true), cloth, [0, 1.85, 0]))
  // two chairs
  for (const s of [-1, 1]) {
    const c = new THREE.Group()
    c.position.set(s * 0.75, -0.35, 0)
    c.rotation.y = (s * Math.PI) / 2
    c.add(mesh(box(0.42, 0.04, 0.42), mats.wood, [0, 0, 0]))
    c.add(mesh(box(0.42, 0.45, 0.04), mats.wood, [0, 0.24, -0.2]))
    for (const [x, z] of [
      [-0.18, -0.18],
      [0.18, -0.18],
      [-0.18, 0.18],
      [0.18, 0.18],
    ])
      c.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42), iron, [x, -0.21, z]))
    g.add(c)
  }
  // a cup and a croissant-ish thing
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 12), m.white, [0.12, 0.06, 0.05]))
  return g
}

function house(m: ReturnType<typeof MAT>, mats: TownMaterials) {
  const g = new THREE.Group()
  const W = 8
  const D = 7
  const H = 5.6
  const wall = mats.plaster[1]
  const walls = new THREE.Mesh(box(W, H, D), wall)
  g.add(walls)
  // pitched roof (gable facing the camera)
  const s = new THREE.Shape()
  s.moveTo(-W / 2 - 0.5, 0)
  s.lineTo(0, 3.4)
  s.lineTo(W / 2 + 0.5, 0)
  s.lineTo(-W / 2 - 0.5, 0)
  const roofG = new THREE.ExtrudeGeometry(s, { depth: D + 0.8, bevelEnabled: false })
  roofG.translate(0, H / 2, -(D + 0.8) / 2)
  g.add(new THREE.Mesh(roofG, mats.roof))
  g.add(mesh(box(0.8, 2.2, 0.8), mats.limestone, [W / 4, H / 2 + 2.4, -1.2])) // chimney
  // door, windows, shutters, balcony
  g.add(mesh(box(1.3, 2.4, 0.15), mats.wood, [0, -H / 2 + 1.2, D / 2 + 0.03]))
  const shutter = mats.shutter.clone()
  shutter.color = new THREE.Color('#3f6b4e')
  for (const x of [-2.6, 2.6]) {
    for (const y of [-0.9, 1.6]) {
      g.add(mesh(box(1.1, 1.4, 0.1), mats.glass, [x, y, D / 2 + 0.02]))
      g.add(mesh(box(1.3, 0.12, 0.25), mats.trim, [x, y - 0.76, D / 2 + 0.08]))
      for (const sx of [-1, 1]) g.add(mesh(box(0.55, 1.4, 0.06), shutter, [x + sx * 0.85, y, D / 2 + 0.06]))
    }
  }
  g.add(mesh(box(1.1, 1.3, 0.1), mats.glass, [0, 1.6, D / 2 + 0.02]))
  g.add(mesh(new THREE.CircleGeometry(0.55, 24), mats.glass, [0, H / 2 + 1.3, D / 2 + 0.36]))
  g.add(mesh(box(W + 0.2, 0.3, D + 0.2), mats.trim, [0, H / 2, 0]))
  g.add(mesh(box(W + 0.3, 0.5, D + 0.3), mats.limestone, [0, -H / 2 + 0.25, 0]))
  // a chunk of ground still attached, ripped out of the street
  const dirt = new THREE.MeshStandardMaterial({ color: '#6b5236', roughness: 1 })
  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 2.0, 2.2, 9), dirt)
  base.position.set(0, -H / 2 - 1.1, 0)
  g.add(base)
  return g
}

export const KIND_NAMES: Record<Kind, string> = {
  sport: 'Sports car',
  van: 'Delivery van',
  vespa: 'Vespa',
  bus: 'School bus',
  cow: 'Cow',
  cart: 'Shopping cart',
  rocket: 'Rocket',
  cafe: 'Café table',
  house: 'A WHOLE HOUSE',
}

export function buildObjects(mats: TownMaterials): Record<Kind, ObjDef> {
  const m = MAT()
  const raw: Record<Kind, THREE.Group> = {
    sport: sportsCar(m),
    van: van(m),
    vespa: vespa(m),
    bus: bus(m),
    cow: cow(m),
    cart: cart(m),
    rocket: rocket(m),
    cafe: cafe(m, mats),
    house: house(m, mats),
  }
  const out = {} as Record<Kind, ObjDef>
  for (const k of Object.keys(raw) as Kind[]) {
    const inner = raw[k]
    const bb = new THREE.Box3().setFromObject(inner)
    const c = bb.getCenter(new THREE.Vector3())
    inner.position.sub(c)
    const group = new THREE.Group()
    group.add(inner)
    group.traverse((o) => {
      o.layers.enable(1) // layer 1 = "silhouette" layer used for the masks
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    group.visible = false
    const size = bb.getSize(new THREE.Vector3())
    out[k] = { kind: k, name: KIND_NAMES[k], boss: k === 'house', group, size, radius: size.length() / 2 }
  }
  return out
}
