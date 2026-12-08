import RAPIER from '@dimforge/rapier3d-compat'
import { PHYSICS_DT, addStaticLevel } from '../src/physics/predict'
import { CarSim, rotate } from '../src/physics/vehicleSim'
import { CAR_START, CAR_START_YAW } from '../src/levels/level1'
await RAPIER.init()
const w = new RAPIER.World({x:0,y:-9.81,z:0}); w.timestep=PHYSICS_DT; addStaticLevel(RAPIER,w)
const car = new CarSim(RAPIER,w,CAR_START,CAR_START_YAW)
for(let i=0;i<60;i++){car.preStep(PHYSICS_DT); w.step()}
car.controls.throttle=1
for(let i=0;i<240;i++){ if(i==120) car.controls.steer=0.4; car.preStep(PHYSICS_DT); w.step(); if(i%30==0){const p=car.body.translation(); const f=rotate(car.body.rotation(),{x:1,y:0,z:0}); console.log(i,'pos',p.x.toFixed(2),p.y.toFixed(2),p.z.toFixed(2),'fwd',f.x.toFixed(2),f.z.toFixed(2),'v',car.forwardSpeed().toFixed(1), car.controller.wheelSteering(0)?.toFixed(3))}}
