import * as THREE from 'three'
import { Suspense, useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { useUI } from '../game/store'
import { SkyAndLight } from './SkyAndLight'
import { PostFX } from './PostFX'
import { useTownMaterials } from '../assets/materials'
import { generateTown } from '../levels/town/townData'
import { Buildings } from '../levels/town/Buildings'
import { Landmarks } from '../levels/town/Landmarks'
import { Scenery } from '../levels/town/Scenery'
import { Stage } from '../game/Stage'

function World() {
  const quality = useUI((s) => s.quality)
  const mats = useTownMaterials(quality)
  const buildings = useMemo(generateTown, [])
  return (
    <>
      <group>
        <Buildings buildings={buildings} mats={mats} quality={quality} />
        <Landmarks mats={mats} />
        <Scenery mats={mats} buildings={buildings} quality={quality} />
      </group>
      <Stage mats={mats} />
    </>
  )
}

const DPR_MAX = { low: 1, medium: 1.5, high: 2 }
const DPR_MIN = { low: 0.6, medium: 0.75, high: 0.9 }

export function Scene() {
  const quality = useUI((s) => s.quality)
  const [factor, setFactor] = useState(1)
  const device = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const dpr = Math.max(DPR_MIN[quality], Math.min(DPR_MAX[quality], device) * factor)
  return (
    <Canvas
      shadows
      dpr={dpr}
      gl={{ antialias: quality === 'low', powerPreference: 'high-performance', stencil: false, toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ fov: 50, near: 0.3, far: 3000, position: [0, 2.6, -152] }}
      style={{ position: 'fixed', inset: 0, touchAction: 'none' }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.0
      }}
    >
      <PerformanceMonitor onDecline={() => setFactor((f) => Math.max(0.6, f - 0.15))} onIncline={() => setFactor((f) => Math.min(1, f + 0.1))} flipflops={4} />
      <Suspense fallback={null}>
        <SkyAndLight quality={quality} />
        <World />
        <PostFX quality={quality} />
        <Ready />
      </Suspense>
    </Canvas>
  )
}

function Ready() {
  const gl = useThree((s) => s.gl)
  useMemo(() => {
    setTimeout(() => useUI.setState({ ready: true }), 50)
  }, [gl])
  return null
}
