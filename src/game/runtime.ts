// Mutable per-frame simulation/runtime state shared by the game loop, the
// car renderer, the camera and the effects. Deliberately not React state.
import * as THREE from 'three'
import type { CarSim, CarState } from '../physics/vehicleSim'
import type { Prediction } from '../physics/predict'

export type Frame = CarState & { t: number }

export type FxEvent =
  | { type: 'impact'; pos: THREE.Vector3; strength: number; barrier: boolean }
  | { type: 'launch'; pos: THREE.Vector3 }

export const rt = {
  car: null as CarSim | null,
  prev: null as CarState | null,
  curr: null as CarState | null,
  alpha: 1,
  acc: 0,
  simTime: 0,
  timeScale: 1,
  targetTimeScale: 1,
  // visual car transform (interpolated, or from replay)
  visPos: new THREE.Vector3(),
  visQuat: new THREE.Quaternion(),
  visVel: new THREE.Vector3(),
  visWheels: [0, 0, 0, 0].map(() => ({ y: -0.45, rot: 0, steer: 0, contact: true })),
  // recording for replay
  recording: [] as Frame[],
  replayHead: 0,
  replayStartIndex: 0,
  replaySpeed: 0.35,
  // run bookkeeping
  runStartTime: 0,
  launchTime: -1,
  firstBarrierHit: -1,
  impactPoint: null as THREE.Vector3 | null,
  impactSpeed: 0,
  crossed: false,
  stillTime: 0,
  resultAt: -1,
  pendingResult: null as null | { success: boolean; reason: string },
  shake: 0,
  prediction: null as Prediction | null,
  predictionKey: '',
  // driving input for free-drive mode
  drive: { throttle: 0, brake: 0, steer: 0, handbrake: false },
  touchDrive: { left: false, right: false, gas: false, brake: false },
  resetRequested: false,
  slip: 0,
  airborne: false,
  // live drawing (raw samples, plane coords)
  liveStroke: [] as [number, number][],
  liveVersion: 0,
  fps: 0,
  // test hook: simulate N x faster than real time (fixed steps, so results are identical)
  warp: 1,
  camera: null as THREE.Camera | null,
  renderer: null as THREE.WebGLRenderer | null,
}

const fxListeners = new Set<(e: FxEvent) => void>()
export function onFx(cb: (e: FxEvent) => void) {
  fxListeners.add(cb)
  return () => {
    fxListeners.delete(cb)
  }
}
export function emit(e: FxEvent) {
  fxListeners.forEach((cb) => cb(e))
}
