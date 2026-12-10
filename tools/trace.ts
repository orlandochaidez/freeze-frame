import RAPIER from '@dimforge/rapier3d-compat'
import { PHYSICS_DT, addStaticLevel, predictFlight } from '../src/physics/predict'
import { CarSim } from '../src/physics/vehicleSim'
import { autopilotStep, newAutopilotState } from '../src/physics/autopilot'
import { challengeById, launchParams } from '../src/game/challenges'
import { CAR_START, CAR_START_YAW, BUILD_PLANE } from '../src/levels/level1'
await RAPIER.init()
const c = challengeById(process.argv[2]); const lp = launchParams(c)
const pr = predictFlight(RAPIER, lp); const h = pr.planeHit!
const w = +(process.argv[3] || 6), dy = +(process.argv[4] || 0.1)
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = PHYSICS_DT; addStaticLevel(RAPIER, world)
const fb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, 0.25, 0.7).setTranslation(h[0], h[1] + dy, BUILD_PLANE.z).setFriction(0.55).setRestitution(0.15), fb)
const car = new CarSim(RAPIER, world, CAR_START, CAR_START_YAW); const st = newAutopilotState()
for (let i = 0; i < 60 * 12; i++) { autopilotStep(car, lp, st, PHYSICS_DT); car.preStep(PHYSICS_DT); world.step(); const p = car.body.translation(), v = car.body.linvel()
 if (st.launched && i % 6 === 0) console.log(i, p.x.toFixed(1), p.y.toFixed(1), p.z.toFixed(1), 'v', v.x.toFixed(1), v.y.toFixed(1), v.z.toFixed(1), 'wind', car.wind.y.toFixed(1), car.anyContact()) }
