// Rendered sports car. Purely visual: it reads the interpolated (or replayed)
// physics transform from the runtime each frame.
import * as THREE from 'three'
import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { bodyGeometry, cabinGeometry, tireGeometry, rimGeometry, mergeSimple } from './carGeometry'
import { CAR_SPEC } from '../physics/vehicleSim'
import { rt } from '../game/runtime'
import { useGame } from '../game/store'

export const PAINTS: Record<string, { color: string; metal: number; rough: number; label: string }> = {
  midnight: { color: '#0d131b', metal: 0.6, rough: 0.3, label: 'Midnight' },
  pink: { color: '#d81b6a', metal: 0.45, rough: 0.28, label: 'Neon Pink' },
  lime: { color: '#79c22a', metal: 0.4, rough: 0.3, label: 'Lime' },
  silver: { color: '#a7adb5', metal: 0.9, rough: 0.25, label: 'Silver' },
  red: { color: '#9e0f19', metal: 0.5, rough: 0.28, label: 'Rosso' },
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.rotateZ(rz)
  g.rotateY(ry)
  g.translate(x, y, z)
  return g
}

export function useCarParts() {
  return useMemo(() => {
    const body = bodyGeometry()
    const glass = cabinGeometry(false)
    const roof = cabinGeometry(true)
    const tire = tireGeometry(CAR_SPEC.wheelRadius, CAR_SPEC.wheelWidth)
    const rim = rimGeometry()
    const disc = new THREE.CylinderGeometry(0.2, 0.2, 0.028, 28)
    disc.rotateX(Math.PI / 2)
    const caliper = box(0.16, 0.11, 0.07, 0, 0, 0)
    caliper.translate(-0.14, 0.12, 0.05)

    // black trim: splitter, skirts, diffuser, grille, mirror stalks
    const trim = mergeSimple([
      box(0.4, 0.035, 1.72, 2.12, -0.575, 0),
      box(2.5, 0.06, 0.05, -0.05, -0.575, 0.975),
      box(2.5, 0.06, 0.05, -0.05, -0.575, -0.975),
      box(0.3, 0.09, 1.5, -2.18, -0.52, 0),
      ...[-0.45, -0.15, 0.15, 0.45].map((z) => box(0.28, 0.12, 0.02, -2.16, -0.5, z)),
      box(0.04, 0.13, 1.0, 2.21, -0.36, 0, 0, 0.45),
      box(0.4, 0.12, 0.03, -0.95, -0.12, 0.985),
      box(0.4, 0.12, 0.03, -0.95, -0.12, -0.985),
      box(0.08, 0.03, 0.14, 0.66, 0.15, 0.86),
      box(0.08, 0.03, 0.14, 0.66, 0.15, -0.86),
      box(0.02, 0.05, 1.62, -2.27, 0.05, 0), // tail light housing
    ])
    const mirrors = mergeSimple([box(0.14, 0.11, 0.2, 0.62, 0.21, 0.94), box(0.14, 0.11, 0.2, 0.62, 0.21, -0.94)])
    const lip = box(0.18, 0.03, 1.66, -2.22, 0.165, 0)
    const head = mergeSimple([
      box(0.05, 0.045, 0.44, 2.1, -0.1, 0.62, 0.45, 0.2),
      box(0.05, 0.045, 0.44, 2.1, -0.1, -0.62, -0.45, 0.2),
      box(0.04, 0.13, 0.035, 2.19, -0.17, 0.44, 0.45),
      box(0.04, 0.13, 0.035, 2.19, -0.17, -0.44, -0.45),
    ])
    const lens = mergeSimple([box(0.16, 0.1, 0.46, 2.08, -0.13, 0.63, 0.42, 0.25), box(0.16, 0.1, 0.46, 2.08, -0.13, -0.63, -0.42, 0.25)])
    const tail = mergeSimple([box(0.03, 0.035, 1.6, -2.285, 0.05, 0), box(0.2, 0.035, 0.03, -2.2, 0.05, 0.88, 0.5), box(0.2, 0.035, 0.03, -2.2, 0.05, -0.88, -0.5)])
    const exhaust = mergeSimple(
      [-0.52, -0.38, 0.38, 0.52].map((z) => {
        const c = new THREE.CylinderGeometry(0.045, 0.05, 0.14, 16, 1, true)
        c.rotateZ(Math.PI / 2)
        c.translate(-2.26, -0.47, z)
        return c
      }),
    )
    const under = box(3.6, 0.04, 1.5, 0, -0.6, 0)
    return { body, glass, roof, tire, rim, disc, caliper, trim, mirrors, lip, head, lens, tail, exhaust, under }
  }, [])
}

export function useCarMaterials(paint: string) {
  const mats = useMemo(
    () => ({
      paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.2 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#07090c', metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
      trim: new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.35, metalness: 0.3 }),
      carbon: new THREE.MeshStandardMaterial({ color: '#121314', roughness: 0.55, metalness: 0.4 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#d8dade', metalness: 1, roughness: 0.12 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.92 }),
      rim: new THREE.MeshStandardMaterial({ color: '#3d4148', metalness: 0.95, roughness: 0.28 }),
      disc: new THREE.MeshStandardMaterial({ color: '#77797d', metalness: 0.9, roughness: 0.45 }),
      caliper: new THREE.MeshStandardMaterial({ color: '#ff2d86', roughness: 0.4, metalness: 0.2 }),
      head: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e8f4ff', emissiveIntensity: 5 }),
      lens: new THREE.MeshPhysicalMaterial({ color: '#1a1d22', metalness: 0.8, roughness: 0.1, clearcoat: 1 }),
      tail: new THREE.MeshStandardMaterial({ color: '#330006', emissive: '#ff1030', emissiveIntensity: 2.2 }),
    }),
    [],
  )
  useEffect(() => {
    const p = PAINTS[paint] ?? PAINTS.midnight
    mats.paint.color.set(p.color)
    mats.paint.metalness = p.metal
    mats.paint.roughness = p.rough
    mats.paint.needsUpdate = true
  }, [paint, mats])
  return mats
}

export function CarModel() {
  const paint = useGame((s) => s.paint)
  const parts = useCarParts()
  const m = useCarMaterials(paint)
  const root = useRef<THREE.Group>(null!)
  const steerRefs = useRef<THREE.Group[]>([])
  const spinRefs = useRef<THREE.Group[]>([])

  useFrame(() => {
    root.current.position.copy(rt.visPos)
    root.current.quaternion.copy(rt.visQuat)
    for (let i = 0; i < 4; i++) {
      const w = rt.visWheels[i]
      const s = steerRefs.current[i]
      const sp = spinRefs.current[i]
      if (!s || !sp) continue
      s.position.y = w.y
      s.rotation.y = w.steer
      sp.rotation.z = -w.rot
    }
    const braking = (rt.car?.controls.brake ?? 0) > 0.1 && useGame.getState().phase !== 'menu'
    m.tail.emissiveIntensity = braking ? 5 : 2.2
  }, -2)

  return (
    <group ref={root}>
      <mesh geometry={parts.body} material={m.paint} castShadow receiveShadow />
      <mesh geometry={parts.glass} material={m.glass} castShadow />
      <mesh geometry={parts.roof} material={m.paint} castShadow />
      <mesh geometry={parts.trim} material={m.carbon} castShadow />
      <mesh geometry={parts.mirrors} material={m.paint} castShadow />
      <mesh geometry={parts.lip} material={m.carbon} />
      <mesh geometry={parts.lens} material={m.lens} />
      <mesh geometry={parts.head} material={m.head} />
      <mesh geometry={parts.tail} material={m.tail} />
      <mesh geometry={parts.exhaust} material={m.chrome} />
      <mesh geometry={parts.under} material={m.trim} />
      {CAR_SPEC.wheels.map((w, i) => {
        const side = w.z > 0 ? 1 : -1
        return (
          <group key={i} position={[w.x, CAR_SPEC.connY - CAR_SPEC.restLength, w.z + side * 0.02]} ref={(g) => g && (steerRefs.current[i] = g)}>
            <group scale={[1, 1, side]}>
              <mesh geometry={parts.caliper} material={m.caliper} />
              <group ref={(g) => g && (spinRefs.current[i] = g)}>
                <mesh geometry={parts.tire} material={m.rubber} castShadow />
                <mesh geometry={parts.rim} material={m.rim} castShadow />
                <mesh geometry={parts.disc} material={m.disc} />
              </group>
            </group>
          </group>
        )
      })}
    </group>
  )
}
