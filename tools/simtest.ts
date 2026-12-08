import RAPIER from '@dimforge/rapier3d-compat'
import { predictFlight, PHYSICS_DT, addStaticLevel } from '../src/physics/predict'
import { CarSim } from '../src/physics/vehicleSim'
import { CAR_START, CAR_START_YAW } from '../src/levels/level1'
await RAPIER.init()
for (const s of [30, 34, 38]) {
  const t0 = performance.now()
  const p = predictFlight(RAPIER, { targetSpeed: s, windX: 0 })
  console.log('target', s, 'launch', p.launchSpeed.toFixed(2), 'tLaunch', p.launchTime.toFixed(2), 'plane', p.planeHit?.map(v=>v.toFixed(2)), 'land', p.landing?.map(v=>v.toFixed(1)), 'ms', (performance.now()-t0).toFixed(0))
  console.log('  runup x drift', Math.max(...p.runup.map(r=>Math.abs(r[0]))).toFixed(3), 'min y', Math.min(...p.runup.map(r=>r[1])).toFixed(2))
}
// settle test + steering sign
const w = new RAPIER.World({x:0,y:-9.81,z:0}); w.timestep=PHYSICS_DT; addStaticLevel(RAPIER,w)
const car = new CarSim(RAPIER,w,CAR_START,CAR_START_YAW)
for(let i=0;i<120;i++){car.preStep(PHYSICS_DT); w.step()}
console.log('rest y', car.body.translation().y.toFixed(3), car.readState().wheels.map(x=>x.y.toFixed(3)+(x.contact?'c':'-')).join(' '))
car.controls.throttle=1; car.controls.steer=1
for(let i=0;i<120;i++){car.preStep(PHYSICS_DT); w.step()}
const p=car.body.translation(); console.log('after throttle+steer right: pos', p.x.toFixed(2), p.z.toFixed(2), 'speed', car.forwardSpeed().toFixed(2))
