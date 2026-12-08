import * as THREE from 'three'
import { Suspense, useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { PerformanceMonitor } from '@react-three/drei'
import { useGame } from '../game/store'
import { GameLoop } from '../game/GameLoop'
import { SkyAndLight } from './SkyAndLight'
import { PostFX } from './PostFX'
import { CameraRig } from '../camera/CameraRig'
import { CarModel } from '../vehicles/CarModel'
import { Barriers } from '../barriers/Barriers'
import { DrawPlane } from '../barriers/DrawPlane'
import { Trajectory } from '../effects/Trajectory'
import { Particles, TireMarks } from '../effects/Particles'
import { useTownMaterials } from '../assets/materials'
import { generateTown } from '../levels/town/townData'
import { Buildings } from '../levels/town/Buildings'
import { Landmarks } from '../levels/town/Landmarks'
import { Scenery } from '../levels/town/Scenery'
import { LevelColliders } from '../levels/LevelColliders'
import { Course } from '../levels/Course'
import { PHYSICS_DT } from '../physics/predict'
import { Snapshot } from '../effects/Snapshot'

function Level() {
  const quality = useGame((s) => s.quality)
  const mats = useTownMaterials(quality)
  const buildings = useMemo(generateTown, [])
  return (
    <group>
      <Buildings buildings={buildings} mats={mats} quality={quality} />
      <Landmarks mats={mats} />
      <Scenery mats={mats} buildings={buildings} quality={quality} />
      <Course mats={mats} />
      <LevelColliders buildings={buildings} />
    </group>
  )
}

const DPR_MAX = { low: 1, medium: 1.5, high: 2 }
const DPR_MIN = { low: 0.6, medium: 0.75, high: 0.9 }

export function Scene({ onReady }: { onReady: () => void }) {
  const quality = useGame((s) => s.quality)
  const [factor, setFactor] = useState(1)
  const device = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const dpr = Math.max(DPR_MIN[quality], Math.min(DPR_MAX[quality], device) * factor)
  return (
    <Canvas
      shadows
      dpr={dpr}
      gl={{ antialias: quality === 'low', powerPreference: 'high-performance', stencil: false, toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ fov: 50, near: 0.3, far: 3000, position: [60, 40, -20] }}
      style={{ position: 'fixed', inset: 0, touchAction: 'none' }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.0
      }}
    >
      {/* adaptive pixel ratio: drop resolution when frames are slow, raise it back when there is headroom */}
      <PerformanceMonitor
        onDecline={() => setFactor((f) => Math.max(0.6, f - 0.15))}
        onIncline={() => setFactor((f) => Math.min(1, f + 0.1))}
        flipflops={4}
      />
      <Suspense fallback={null}>
        <SkyAndLight quality={quality} />
        <Physics paused timeStep={PHYSICS_DT} gravity={[0, -9.81, 0]}>
          <Level />
          <Barriers />
          <GameLoop />
        </Physics>
        <CarModel />
        <Trajectory />
        <DrawPlane />
        <Particles enabled />
        <TireMarks />
        <CameraRig />
        <PostFX quality={quality} />
        <Snapshot />
        <Ready onReady={onReady} />
      </Suspense>
    </Canvas>
  )
}

function Ready({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl)
  useMemo(() => {
    setTimeout(onReady, 50)
  }, [gl])
  return null
}
