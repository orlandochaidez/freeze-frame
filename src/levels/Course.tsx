// Gameplay set dressing: launch ramp, finish line + gate, danger zone and the
// café furniture in it (dynamic rigid bodies the car can smash through).
import * as THREE from 'three'
import { useMemo } from 'react'
import { RigidBody, CylinderCollider, CuboidCollider } from '@react-three/rapier'
import { Line } from '@react-three/drei'
import { RAMP, RAMP_PROFILE, ROAD, FINISH_Z, PLAZA } from './level1'
import { TownMaterials } from '../assets/materials'
import { useGame } from '../game/store'

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function rampGeometries() {
  const w = RAMP.halfWidth
  const top: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  let acc = 0
  RAMP_PROFILE.forEach((p, i) => {
    if (i > 0) acc += Math.hypot(p.z - RAMP_PROFILE[i - 1].z, p.y - RAMP_PROFILE[i - 1].y)
    top.push(-w, p.y + 0.02, p.z, w, p.y + 0.02, p.z)
    uv.push(0, acc / 4, 1, acc / 4)
  })
  for (let i = 0; i < RAMP_PROFILE.length - 1; i++) {
    const a = i * 2
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(top, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()

  const shape = new THREE.Shape()
  shape.moveTo(RAMP_PROFILE[0].z, ROAD.y - 0.4)
  RAMP_PROFILE.forEach((p) => shape.lineTo(p.z, p.y + 0.02))
  const lip = RAMP_PROFILE[RAMP_PROFILE.length - 1]
  shape.lineTo(lip.z, lip.y - 0.6)
  shape.lineTo(lip.z + 3, ROAD.y - 0.4)
  shape.lineTo(RAMP_PROFILE[0].z, ROAD.y - 0.4)
  const side = new THREE.ShapeGeometry(shape)
  side.rotateY(-Math.PI / 2)
  return { top: g, side, lip, acc }
}

export function Course({ mats }: { mats: TownMaterials }) {
  const attempts = useGame((s) => s.attempts)
  const ramp = useMemo(rampGeometries, [])
  const res = useMemo(() => {
    const chevron = canvasTex(256, 256, (g) => {
      g.fillStyle = '#17191c'
      g.fillRect(0, 0, 256, 256)
      // diamond plate dots
      g.fillStyle = '#23262a'
      for (let y = 0; y < 256; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < 256; x += 16) g.fillRect(x, y, 9, 3)
      g.strokeStyle = '#8cf03c'
      g.lineWidth = 14
      g.lineCap = 'square'
      g.beginPath()
      g.moveTo(70, 90)
      g.lineTo(128, 40)
      g.lineTo(186, 90)
      g.stroke()
    })
    chevron.wrapS = chevron.wrapT = THREE.RepeatWrapping
    const hatch = canvasTex(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128)
      g.strokeStyle = 'rgba(255,40,80,1)'
      g.lineWidth = 18
      for (let i = -128; i < 256; i += 64) {
        g.beginPath()
        g.moveTo(i, 128)
        g.lineTo(i + 128, 0)
        g.stroke()
      }
    })
    hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping
    hatch.repeat.set(9, 22)
    const checker = canvasTex(256, 32, (g) => {
      for (let x = 0; x < 16; x++)
        for (let y = 0; y < 2; y++) {
          g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'
          g.fillRect(x * 16, y * 16, 16, 16)
        }
    })
    checker.wrapS = THREE.RepeatWrapping
    checker.repeat.set(4.5, 1)
    const label = canvasTex(1024, 192, (g) => {
      g.clearRect(0, 0, 1024, 192)
      g.font = 'italic 900 150px system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = '#ff2d86'
      g.fillText('FINISH', 512, 100)
    })
    return {
      top: new THREE.MeshStandardMaterial({ map: chevron, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide }),
      side: new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.4, metalness: 0.8, side: THREE.DoubleSide }),
      neonLime: new THREE.MeshStandardMaterial({ color: '#8cf03c', emissive: '#8cf03c', emissiveIntensity: 3, toneMapped: false }),
      neonPink: new THREE.MeshStandardMaterial({ color: '#ff2d86', emissive: '#ff2d86', emissiveIntensity: 3, toneMapped: false }),
      hatch: new THREE.MeshBasicMaterial({ map: hatch, transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
      checker: new THREE.MeshStandardMaterial({ map: checker, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4 }),
      label: new THREE.MeshBasicMaterial({ map: label, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, toneMapped: false }),
      curtain: new THREE.MeshBasicMaterial({ color: '#ff2d86', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    }
  }, [])
  res.top.map!.repeat.set(2, 1)

  const lip = ramp.lip
  const W = PLAZA.halfWidth
  const dangerLen = FINISH_Z - (PLAZA.zEnd + 28)
  return (
    <group>
      {/* launch ramp */}
      <mesh geometry={ramp.top} material={res.top} castShadow receiveShadow />
      <mesh geometry={ramp.side} material={res.side} position={[RAMP.halfWidth, 0, 0]} castShadow />
      <mesh geometry={ramp.side} material={res.side} position={[-RAMP.halfWidth, 0, 0]} castShadow />
      <mesh position={[0, lip.y + 0.04, lip.z + 0.1]} material={res.neonLime}>
        <boxGeometry args={[RAMP.halfWidth * 2, 0.06, 0.18]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Line points={RAMP_PROFILE.map((p) => [s * (RAMP.halfWidth + 0.03), p.y - 0.06, p.z] as [number, number, number])} color="#ff2d86" lineWidth={2.5} toneMapped={false} />
          {/* support struts under the overhang */}
          <mesh position={[s * (RAMP.halfWidth - 0.4), (ROAD.y - 0.4 + lip.y) / 2 - 0.3, lip.z + 1.2]} material={mats.steel} castShadow>
            <boxGeometry args={[0.25, lip.y - ROAD.y + 0.2, 0.25]} />
          </mesh>
        </group>
      ))}

      {/* finish line + gate */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, FINISH_Z]} material={res.neonPink}>
        <planeGeometry args={[W * 2, 0.35]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.025, FINISH_Z + 1.0]} material={res.checker} receiveShadow>
        <planeGeometry args={[W * 2, 1.6]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.04, FINISH_Z + 4.2]} material={res.label}>
        <planeGeometry args={[12, 2.25]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={'g' + s}>
          <mesh position={[s * (W - 1.6), 4.5, FINISH_Z]} material={mats.steel} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 9, 12]} />
          </mesh>
          <mesh position={[s * (W - 1.6), 4.5, FINISH_Z]} material={res.neonPink}>
            <boxGeometry args={[0.06, 8.6, 0.42]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 9, FINISH_Z]} material={mats.steel} castShadow>
        <boxGeometry args={[(W - 1.6) * 2 + 0.4, 0.35, 0.35]} />
      </mesh>
      <mesh position={[0, 8.78, FINISH_Z]} material={res.neonPink}>
        <boxGeometry args={[(W - 1.6) * 2, 0.06, 0.4]} />
      </mesh>
      <mesh position={[0, 4.5, FINISH_Z]} material={res.curtain}>
        <planeGeometry args={[(W - 1.6) * 2, 9]} />
      </mesh>
      {/* danger zone hatch */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, FINISH_Z - 0.4 - dangerLen / 2]} material={res.hatch}>
        <planeGeometry args={[W * 2 - 1, dangerLen]} />
      </mesh>

      {/* café terrace in the danger zone (dynamic, reset every attempt) */}
      <group key={attempts}>
        {CAFE.map(([x, z, c], i) => (
          <CafeTable key={i} x={x} z={z} color={c} mats={mats} />
        ))}
      </group>
    </group>
  )
}

const CAFE: [number, number, string][] = [
  [-8.5, -124, '#e7e2d6'],
  [-12.5, -131, '#2f6b55'],
  [-8, -139, '#e7e2d6'],
  [8.5, -126, '#b7413e'],
  [12.5, -134, '#e7e2d6'],
  [8, -142, '#b7413e'],
]

const umbrellaGeo = new THREE.ConeGeometry(1.5, 0.55, 12, 1, true)
const topGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.04, 20)
const legGeo = new THREE.CylinderGeometry(0.04, 0.06, 0.74, 8)
const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6)
const chairGeo = new THREE.BoxGeometry(0.42, 0.06, 0.42)
const chairBackGeo = new THREE.BoxGeometry(0.42, 0.45, 0.05)
const umbMats = new Map<string, THREE.MeshStandardMaterial>()

function CafeTable({ x, z, color, mats }: { x: number; z: number; color: string; mats: TownMaterials }) {
  if (!umbMats.has(color)) umbMats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide }))
  const um = umbMats.get(color)!
  return (
    <>
      <RigidBody position={[x, 0, z]} colliders={false} linearDamping={0.3} angularDamping={0.6}>
        <CylinderCollider args={[0.38, 0.42]} position={[0, 0.38, 0]} density={40} friction={0.6} />
        <CuboidCollider args={[0.04, 1.1, 0.04]} position={[0, 1.6, 0]} density={60} />
        <CylinderCollider args={[0.1, 1.3]} position={[0, 2.55, 0]} density={5} />
        <mesh geometry={topGeo} material={mats.ironDark} position={[0, 0.76, 0]} castShadow />
        <mesh geometry={legGeo} material={mats.ironDark} position={[0, 0.37, 0]} castShadow />
        <mesh geometry={poleGeo} material={mats.frame} position={[0, 1.6, 0]} castShadow />
        <mesh geometry={umbrellaGeo} material={um} position={[0, 2.62, 0]} castShadow />
      </RigidBody>
      {[0, Math.PI].map((a, i) => (
        <RigidBody key={i} position={[x + Math.cos(a) * 0.8, 0, z + Math.sin(a) * 0.8]} rotation={[0, -a + Math.PI / 2, 0]} colliders={false} linearDamping={0.3}>
          <CuboidCollider args={[0.21, 0.24, 0.21]} position={[0, 0.24, 0]} density={60} />
          <mesh geometry={chairGeo} material={mats.wood} position={[0, 0.46, 0]} castShadow />
          <mesh geometry={chairBackGeo} material={mats.wood} position={[0, 0.7, -0.19]} castShadow />
          <mesh geometry={legGeo} material={mats.ironDark} position={[0, 0.22, 0]} scale={[1, 0.6, 1]} />
        </RigidBody>
      ))}
    </>
  )
}
