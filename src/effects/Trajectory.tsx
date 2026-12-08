// Predicted launch arc + a ghost of the car where it will cross the build plane.
import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { useGame } from '../game/store'
import { rt } from '../game/runtime'
import { useCarParts } from '../vehicles/CarModel'
import { BUILD_PLANE } from '../levels/level1'

export function Trajectory() {
  const phase = useGame((s) => s.phase)
  const version = useGame((s) => s.barrierVersion)
  const ch = useGame((s) => s.challenge())
  const parts = useCarParts()
  const ghostMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff2d86', transparent: true, opacity: 0.22, depthWrite: false }), [])
  const ghostWire = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff6fb0', wireframe: true, transparent: true, opacity: 0.25, depthWrite: false }), [])
  const group = useRef<THREE.Group>(null!)

  const data = useMemo(() => {
    const pr = rt.prediction
    if (!pr || pr.points.length < 3) return null
    const n = Math.max(3, Math.floor(pr.points.length * ch.previewFraction))
    const pts = pr.points.slice(0, n).filter((_, i) => i % 2 === 0)
    // ghost pose at the plane crossing
    let ghost: { pos: THREE.Vector3; quat: THREE.Quaternion } | null = null
    if (pr.planeHit) {
      const idx = pr.points.findIndex((p) => p[2] < BUILD_PLANE.z)
      if (idx > 0 && idx < n) {
        const a = pr.points[idx - 1]
        const b = pr.points[idx]
        const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
        const right = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize()
        const up = new THREE.Vector3().crossVectors(right, d).normalize()
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, up, right))
        ghost = { pos: new THREE.Vector3(...pr.planeHit), quat: q }
      }
    }
    return { pts: pts.map((p) => new THREE.Vector3(p[0], p[1] - 0.2, p[2])), ghost, full: ch.previewFraction >= 1 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ch])

  useFrame((state) => {
    if (group.current) {
      const pulse = 0.18 + Math.sin(state.clock.elapsedTime * 3) * 0.06
      ghostMat.opacity = pulse
    }
  })

  const visible = phase === 'prepare' || phase === 'draw'
  if (!data || !visible) return null
  return (
    <group ref={group}>
      <Line points={data.pts} color="#8cf03c" lineWidth={4} dashed dashSize={0.9} gapSize={0.6} toneMapped={false} transparent opacity={0.9} />
      {data.ghost && (
        <group position={data.ghost.pos} quaternion={data.ghost.quat}>
          <mesh geometry={parts.body} material={ghostMat} />
          <mesh geometry={parts.glass} material={ghostMat} />
          <mesh geometry={parts.body} material={ghostWire} />
        </group>
      )}
    </group>
  )
}
