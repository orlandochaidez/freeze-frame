// Player-built barrier: each simplified segment is a solid cuboid with a real
// Rapier collider; joints get cylinder colliders so the chain is continuous.
import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier'
import { useGame } from '../game/store'
import { allSegments } from './barrierBuild'
import { BARRIER, BUILD_PLANE } from '../levels/level1'

const coreMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', metalness: 0.85, roughness: 0.32 })
const neonMat = new THREE.MeshStandardMaterial({ color: '#ff2d86', emissive: '#ff2d86', emissiveIntensity: 3.2, toneMapped: false })
const unitBox = new THREE.BoxGeometry(1, 1, 1)
const jointGeo = new THREE.CylinderGeometry(BARRIER.thickness / 2, BARRIER.thickness / 2, BARRIER.depth, 16)
jointGeo.rotateX(Math.PI / 2)

export function Barriers() {
  const strokes = useGame((s) => s.strokes)
  const version = useGame((s) => s.barrierVersion)
  const segs = useMemo(() => allSegments(strokes), [strokes])
  const joints = useMemo(() => {
    const out: [number, number][] = []
    for (const s of strokes) for (const p of s.points) out.push(p)
    return out
  }, [strokes])
  const groups = useRef<THREE.Group[]>([])
  const appear = useRef<number[]>([])

  useFrame((state) => {
    const now = state.clock.elapsedTime
    const ap = appear.current
    if (ap.length > segs.length) ap.length = 0
    let k0 = 0
    while (ap.length < segs.length) ap.push(now + 0.035 * k0++)
    groups.current.forEach((g, i) => {
      if (!g || i >= segs.length) return
      const k = Math.max(0, Math.min(1, (now - ap[i]) / 0.22))
      const e = 1 - Math.pow(1 - k, 3)
      g.scale.set(Math.max(0.001, e), Math.max(0.001, e), 1)
    })
  })

  if (!segs.length) return null
  const T = BARRIER.thickness
  const D = BARRIER.depth
  const z = BUILD_PLANE.z
  return (
    <group>
      {/* key forces a fresh fixed body whenever the barrier changes */}
      <RigidBody key={version} type="fixed" colliders={false} name="barrier">
        {segs.map((s, i) => (
          <CuboidCollider key={'s' + i} args={[s.len / 2, T / 2, D / 2]} position={[s.cx, s.cy, z]} rotation={[0, 0, s.angle]} friction={0.55} restitution={0.15} />
        ))}
        {joints.map((p, i) => (
          <CylinderCollider key={'j' + i} args={[D / 2, T / 2]} position={[p[0], p[1], z]} rotation={[Math.PI / 2, 0, 0]} friction={0.55} restitution={0.15} />
        ))}
      </RigidBody>
      {segs.map((s, i) => (
        <group key={i} position={[s.cx, s.cy, z]} rotation={[0, 0, s.angle]} ref={(g) => g && (groups.current[i] = g)}>
          <mesh geometry={unitBox} material={coreMat} scale={[s.len, T, D]} castShadow receiveShadow />
          <mesh geometry={unitBox} material={neonMat} scale={[s.len, 0.06, 0.06]} position={[0, T / 2 - 0.04, D / 2]} />
          <mesh geometry={unitBox} material={neonMat} scale={[s.len, 0.06, 0.06]} position={[0, -T / 2 + 0.04, D / 2]} />
          <mesh geometry={unitBox} material={neonMat} scale={[s.len, 0.06, 0.06]} position={[0, T / 2 - 0.04, -D / 2]} />
          <mesh geometry={unitBox} material={neonMat} scale={[s.len, 0.06, 0.06]} position={[0, -T / 2 + 0.04, -D / 2]} />
        </group>
      ))}
      {joints.map((p, i) => (
        <mesh key={'jm' + i} geometry={jointGeo} material={coreMat} position={[p[0], p[1], z]} castShadow />
      ))}
    </group>
  )
}
