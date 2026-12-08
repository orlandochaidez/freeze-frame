// Camera director: chase, cinematic launch ("reel") view, replay and free-look.
// Every mode only produces a *desired* pose; the actual camera follows with
// critically-damped smoothing so transitions are weighted, never snapped.
import * as THREE from 'three'
import { useRef, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { rt } from '../game/runtime'
import { useGame } from '../game/store'
import { BUILD_PLANE, RAMP_LIP, CAR_START } from '../levels/level1'

const v = () => new THREE.Vector3()
const desiredPos = v()
const desiredLook = v()
const tmp = v()
const dir = v()

export function reelView(aspect: number, fovDeg: number, outPos: THREE.Vector3, outLook: THREE.Vector3) {
  const P = BUILD_PLANE
  const cy = (P.yMin + P.yMax) / 2
  const halfW = (P.xMax - P.xMin) / 2 + 1
  const halfH = (P.yMax - P.yMin) / 2 + 1
  const tanV = Math.tan((fovDeg * Math.PI) / 360)
  const d = Math.max(halfH / tanV, halfW / (tanV * aspect)) * 1.05 + 1
  outPos.set(0, cy + 0.6, P.z - d)
  outLook.set(0, cy + 0.3, P.z)
  return d
}

function damp(cur: THREE.Vector3, target: THREE.Vector3, k: number, dt: number) {
  cur.lerp(target, 1 - Math.exp(-k * dt))
}

export function CameraRig() {
  const { camera, size } = useThree()
  const cam = camera as THREE.PerspectiveCamera
  const look = useRef(new THREE.Vector3(0, 12, -60))
  const t = useRef(0)
  const phaseT = useRef(0)
  const lastPhase = useRef('')
  const orbitA = useRef(0)
  const mode = useGame((s) => s.cameraMode)
  const controls = useRef<any>(null)
  const followDir = useRef(new THREE.Vector3(0, 0, -1))

  useEffect(() => {
    if (mode === 'free' && controls.current) {
      controls.current.target.copy(look.current)
      controls.current.update()
    }
  }, [mode])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1)
    rt.camera = cam
    const g = useGame.getState()
    const phase = g.phase
    if (phase !== lastPhase.current) {
      lastPhase.current = phase
      phaseT.current = 0
    }
    phaseT.current += dt
    t.current += dt
    const aspect = size.width / Math.max(1, size.height)
    const baseFov = aspect < 0.8 ? 60 : aspect < 1.2 ? 54 : 48
    let fov = baseFov
    let kPos = 3.2
    let kLook = 6
    const car = rt.visPos
    const speed = rt.visVel.length()

    // smoothed travel direction (horizontal), stable even when the car tumbles
    if (speed > 2) {
      dir.set(rt.visVel.x, 0, rt.visVel.z)
      if (dir.lengthSq() > 1) followDir.current.lerp(dir.normalize(), 1 - Math.exp(-dt * 2.5)).normalize()
    } else {
      dir.set(1, 0, 0).applyQuaternion(rt.visQuat)
      dir.y = 0
      if (dir.lengthSq() > 0.01) followDir.current.lerp(dir.normalize(), 1 - Math.exp(-dt * 1.5)).normalize()
    }
    const fd = followDir.current

    const chase = () => {
      desiredPos.copy(car).addScaledVector(fd, -7.4)
      desiredPos.y += 2.35
      desiredLook.copy(car).addScaledVector(fd, 3.5)
      desiredLook.y += 0.6
      fov = baseFov + Math.min(10, speed * 0.25)
      kPos = 5
      kLook = 9
    }
    const reel = (trackCar: number, zoom = 1) => {
      reelView(aspect, baseFov, desiredPos, desiredLook)
      if (zoom !== 1) desiredPos.z = BUILD_PLANE.z - (BUILD_PLANE.z - desiredPos.z) * zoom
      if (trackCar > 0) desiredLook.lerp(car, trackCar)
      kPos = 2.2
      kLook = 4
    }
    const orbit = (center: THREE.Vector3, radius: number, height: number, speedA: number) => {
      orbitA.current += dt * speedA
      desiredPos.set(center.x + Math.cos(orbitA.current) * radius, center.y + height, center.z + Math.sin(orbitA.current) * radius)
      desiredLook.copy(center)
      kPos = 1.6
      kLook = 3
    }

    if (mode === 'free' && phase !== 'menu') {
      // OrbitControls owns the camera; keep it targeting the car loosely
      if (controls.current && (phase === 'launch' || phase === 'flight' || phase === 'free')) {
        controls.current.target.lerp(car, 1 - Math.exp(-dt * 3))
        controls.current.update()
      }
      look.current.copy(controls.current?.target ?? car)
      return
    }

    switch (phase) {
      case 'menu': {
        orbitA.current += dt * 0.05
        const a = orbitA.current
        // slow drone sweep over the plaza, looking down the launch line with sky in frame
        desiredPos.set(Math.sin(a) * 34, 24 + Math.sin(a * 0.7) * 3, -150 + Math.cos(a) * 22)
        desiredLook.set(0, 14, -60)
        kPos = 1.2
        kLook = 1.5
        break
      }
      case 'prepare': {
        const p = Math.min(1, phaseT.current / 3.4)
        const e = p * p * (3 - 2 * p)
        const a0 = tmp.set(2.5, ROAD_Y() + 4.5, CAR_START.z + 13)
        const a1 = v().set(7, 26, -30)
        const rp = v()
        const rl = v()
        reelView(aspect, baseFov, rp, rl)
        if (e < 0.5) desiredPos.copy(a0).lerp(a1, e * 2)
        else desiredPos.copy(a1).lerp(rp, (e - 0.5) * 2)
        desiredLook.set(0, ROAD_Y(), CAR_START.z).lerp(rl, Math.min(1, e * 1.6))
        kPos = 3.5
        kLook = 4
        break
      }
      case 'draw':
        reel(0)
        break
      case 'launch':
      case 'flight': {
        const nearLip = car.z < RAMP_LIP.z + 14
        const past = car.z < BUILD_PLANE.z - 3 || (rt.firstBarrierHit > 0 && rt.simTime - rt.firstBarrierHit > 1.0)
        if (mode === 'chase') chase()
        else if (mode === 'reel') reel(0.45, 0.7)
        else if (!nearLip) chase()
        else if (!past) reel(0.5, 0.62)
        else {
          // follow the aftermath from a high side angle
          desiredPos.copy(car).add(tmp.set(10, 6, -9))
          desiredLook.copy(car)
          kPos = 1.8
          kLook = 3.5
        }
        break
      }
      case 'result': {
        if (mode === 'chase') chase()
        else {
          orbit(car, 12, 6.5, 0.16)
          desiredLook.y -= 2.6 // keep the car above the result card
        }
        break
      }
      case 'replay': {
        // trackside camera: sits ahead of the car and to the side, so it flies past
        const s = phaseT.current
        const side = 9 + Math.sin(s * 0.3) * 2
        desiredPos.set(car.x + side, Math.max(2, car.y + 1.5), car.z - 10)
        if (rt.impactPoint && car.z < rt.impactPoint.z + 25) desiredPos.set(rt.impactPoint.x + 11, rt.impactPoint.y + 1.5, rt.impactPoint.z - 7)
        desiredLook.copy(car)
        kPos = 2.2
        kLook = 8
        fov = baseFov - 4
        break
      }
      case 'free':
        chase()
        break
    }

    damp(cam.position, desiredPos, kPos, dt)
    damp(look.current, desiredLook, kLook, dt)
    // keep the camera above the ground
    if (cam.position.y < 1.2) cam.position.y = 1.2
    cam.lookAt(look.current)
    // restrained shake on impacts
    if (rt.shake > 0.001) {
      const s = rt.shake * Math.min(1, rt.timeScale + 0.2)
      const tt = state.clock.elapsedTime * 38
      cam.position.x += Math.sin(tt * 1.1) * s * 0.35
      cam.position.y += Math.sin(tt * 1.7 + 1) * s * 0.25
      cam.rotation.z += Math.sin(tt * 0.9 + 2) * s * 0.015
      rt.shake *= Math.exp(-dt * 4.5)
    }
    const nf = cam.fov + (fov - cam.fov) * (1 - Math.exp(-dt * 3))
    if (Math.abs(nf - cam.fov) > 0.01) {
      cam.fov = nf
      cam.updateProjectionMatrix()
    }
  }, -1)

  return mode === 'free' ? <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} maxDistance={140} minDistance={3} maxPolarAngle={Math.PI * 0.49} /> : null
}

function ROAD_Y() {
  return 10.8
}
