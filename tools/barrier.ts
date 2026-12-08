import RAPIER from '@dimforge/rapier3d-compat'
import { PHYSICS_DT, addStaticLevel } from '../src/physics/predict'
import { CarSim } from '../src/physics/vehicleSim'
import { autopilotStep, newAutopilotState } from '../src/physics/autopilot'
import { CAR_START, CAR_START_YAW, BUILD_PLANE, FINISH_Z } from '../src/levels/level1'
await RAPIER.init()
function run(segs: {x:number,y:number,len:number,ang:number}[], speed:number){
  const w = new RAPIER.World({x:0,y:-9.81,z:0}); w.timestep=PHYSICS_DT; addStaticLevel(RAPIER,w)
  const fb = w.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  for(const s of segs){ const q={x:0,y:0,z:Math.sin(s.ang/2),w:Math.cos(s.ang/2)}; w.createCollider(RAPIER.ColliderDesc.cuboid(s.len/2,0.25,0.7).setTranslation(s.x,s.y,BUILD_PLANE.z).setRotation(q).setFriction(0.6).setRestitution(0.2),fb)}
  const car=new CarSim(RAPIER,w,CAR_START,CAR_START_YAW); const st=newAutopilotState()
  let minZ=1e9, maxDv=0, pv=car.body.linvel(), firstTouch=-1
  for(let i=0;i<60*14;i++){autopilotStep(car,{targetSpeed:speed,windX:0},st,PHYSICS_DT); car.preStep(PHYSICS_DT); w.step(); const p=car.body.translation(); minZ=Math.min(minZ,p.z); if(firstTouch<0 && car.touching(c=>Math.abs(c.translation().z-BUILD_PLANE.z)<0.05)) firstTouch=i; const v=car.body.linvel(); const dv=Math.hypot(v.x-pv.x,v.y-pv.y,v.z-pv.z); maxDv=Math.max(maxDv,dv); pv=v}
  const p=car.body.translation()
  console.log(JSON.stringify(segs.map(s=>[s.y,s.len])), speed, 'minZ',minZ.toFixed(1),'final',p.x.toFixed(1),p.y.toFixed(1),p.z.toFixed(1),'speed',car.speed().toFixed(2),'maxDv',maxDv.toFixed(1),'touchStep',firstTouch, minZ<FINISH_Z?'FAIL':'STOPPED')
}
run([],30)
run([{x:-1.8,y:21.0,len:2.5,ang:-0.6},{x:0,y:20.2,len:2.0,ang:0},{x:1.8,y:21.0,len:2.5,ang:0.6}],30)
run([{x:0,y:20.4,len:4,ang:0}],30)
run([{x:0,y:21.2,len:3,ang:0}],30)
run([{x:0,y:19.6,len:4,ang:0}],30)
run([{x:0,y:20.0,len:5,ang:0.4}],30)
run([{x:-2,y:21.5,len:3,ang:-1.2},{x:0,y:20.5,len:3,ang:0},{x:2,y:21.5,len:3,ang:1.2}],38)
