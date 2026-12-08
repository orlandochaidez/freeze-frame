// Offline trajectory predictor: runs the same vehicle sim + autopilot in a
// private Rapier world containing only the launch geometry, so the preview arc
// matches what the real run will do (same timestep, same code path).
import type RAPIER_NS from '@dimforge/rapier3d-compat'
import { CarSim } from './vehicleSim'
import { autopilotStep, newAutopilotState, LaunchParams } from './autopilot'
import { CAR_START, CAR_START_YAW, LAUNCH_COLLIDERS, WORLD_COLLIDERS, rampTrimesh, BUILD_PLANE, FINISH_Z } from '../levels/level1'

export const PHYSICS_DT = 1 / 60

export type Prediction = {
  points: [number, number, number][] // centre of the car, from the lip onwards
  runup: [number, number, number][]
  launchSpeed: number
  planeHit: [number, number, number] | null // where the car centre crosses the build plane
  landing: [number, number, number] | null
  launchTime: number
}

export function addStaticLevel(R: typeof RAPIER_NS, world: RAPIER_NS.World, includeWorld = true) {
  const fixed = world.createRigidBody(R.RigidBodyDesc.fixed())
  const all = includeWorld ? [...LAUNCH_COLLIDERS, ...WORLD_COLLIDERS] : LAUNCH_COLLIDERS
  for (const c of all) {
    const d = R.ColliderDesc.cuboid(...c.half).setTranslation(...c.pos).setFriction(0.9)
    world.createCollider(d, fixed)
  }
  const tm = rampTrimesh()
  world.createCollider(R.ColliderDesc.trimesh(tm.vertices, tm.indices).setFriction(0.9), fixed)
}

export function predictFlight(R: typeof RAPIER_NS, params: LaunchParams): Prediction {
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = PHYSICS_DT
  addStaticLevel(R, world)
  const car = new CarSim(R, world, CAR_START, CAR_START_YAW)
  const st = newAutopilotState()
  const points: [number, number, number][] = []
  const runup: [number, number, number][] = []
  let launchSpeed = 0
  let planeHit: Prediction['planeHit'] = null
  let landing: Prediction['landing'] = null
  let prev = car.body.translation()
  let launchTime = 0
  for (let i = 0; i < 60 * 14; i++) {
    autopilotStep(car, params, st, PHYSICS_DT)
    car.preStep(PHYSICS_DT)
    world.step()
    const p = car.body.translation()
    if (st.launched) {
      if (!launchSpeed) (globalThis as any).__lip = [p.x,p.y,p.z]
      if (!launchSpeed) {
        launchSpeed = car.speed()
        launchTime = i * PHYSICS_DT
      }
      points.push([p.x, p.y, p.z])
      if (!planeHit && prev.z >= BUILD_PLANE.z && p.z < BUILD_PLANE.z) {
        const t = (prev.z - BUILD_PLANE.z) / (prev.z - p.z)
        planeHit = [prev.x + (p.x - prev.x) * t, prev.y + (p.y - prev.y) * t, BUILD_PLANE.z]
      }
      if (st.landedAfterLaunch && !landing) landing = [p.x, p.y, p.z]
      if (landing && points.length > 8 && p.z < FINISH_Z - 30) break
      if (st.landedAfterLaunch && car.speed() < 1) break
    } else if (i % 6 === 0) {
      runup.push([p.x, p.y, p.z])
    }
    prev = { x: p.x, y: p.y, z: p.z }
  }
  car.dispose()
  world.free()
  return { points, runup, launchSpeed, planeHit, landing, launchTime }
}
