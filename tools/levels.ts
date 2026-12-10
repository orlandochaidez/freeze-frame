// Headless level check: predict each challenge, place a flat barrier centred on the
// plane crossing (within ink + piece budget, built like the game builds it), run the
// real sim and report STOPPED / FAIL.
import RAPIER from '@dimforge/rapier3d-compat'
import { predictFlight, PHYSICS_DT, addStaticLevel } from '../src/physics/predict'
import { CarSim } from '../src/physics/vehicleSim'
import { autopilotStep, newAutopilotState } from '../src/physics/autopilot'
import { CHALLENGES, launchParams, segmentCap } from '../src/game/challenges'
import { CAR_START, CAR_START_YAW, BUILD_PLANE, FINISH_Z, BARRIER } from '../src/levels/level1'
import { buildStroke, allSegments } from '../src/barriers/barrierBuild'
await RAPIER.init()
const only = process.argv[2]
for (const c of CHALLENGES) {
  if (only && c.id !== only) continue
  const lp = launchParams(c)
  const p = predictFlight(RAPIER, lp)
  const h = p.planeHit
  const shown = Math.floor(p.points.length * c.previewFraction)
  const idx = p.points.findIndex((q) => q[2] < BUILD_PLANE.z)
  let line = `${c.id.padEnd(14)} ${(p.launchSpeed * 3.6).toFixed(0)}km/h plane ${h ? h.map((v) => v.toFixed(2)).join(',') : 'NONE'} ghost ${idx > 0 && idx < shown}`
  const inside = h && h[0] > BUILD_PLANE.xMin + 1 && h[0] < BUILD_PLANE.xMax - 1 && h[1] > BUILD_PLANE.yMin + 1 && h[1] < BUILD_PLANE.yMax - 1
  if (!inside) { console.log(line, 'OUTSIDE PLANE'); continue }
  const widths = [0, Math.min(c.ink * 0.9, 6), Math.min(c.ink * 0.6, 4)]
  for (const w of widths) {
    const raw: [number, number][] = []
    for (let i = 0; i <= 20; i++) raw.push([h![0] - w / 2 + (w * i) / 20, h![1] + 0.1])
    const stroke = w ? buildStroke(raw, c.ink, segmentCap(c))! : { points: [] as [number, number][] }
    const segs = w ? allSegments([stroke]) : []
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = PHYSICS_DT; addStaticLevel(RAPIER, world)
    const fb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
    const T = BARRIER.thickness, D = BARRIER.depth, z = BUILD_PLANE.z
    for (const s of segs) {
      const q = { x: 0, y: 0, z: Math.sin(s.angle / 2), w: Math.cos(s.angle / 2) }
      world.createCollider(RAPIER.ColliderDesc.cuboid(s.len / 2, T / 2, D / 2).setTranslation(s.cx, s.cy, z).setRotation(q).setFriction(0.55).setRestitution(0.15), fb)
    }
    for (const pt of stroke.points) {
      const q = { x: Math.sin(Math.PI / 4), y: 0, z: 0, w: Math.cos(Math.PI / 4) }
      world.createCollider(RAPIER.ColliderDesc.cylinder(D / 2, T / 2).setTranslation(pt[0], pt[1], z).setRotation(q).setFriction(0.55).setRestitution(0.15), fb)
    }
    const car = new CarSim(RAPIER, world, CAR_START, CAR_START_YAW); const st = newAutopilotState()
    let minZ = 1e9
    for (let i = 0; i < 60 * 16; i++) { autopilotStep(car, lp, st, PHYSICS_DT); car.preStep(PHYSICS_DT); world.step(); minZ = Math.min(minZ, car.body.translation().z) }
    const f = car.body.translation()
    line += ` | w${w.toFixed(1)} segs${segs.length} minZ ${minZ.toFixed(1)} end ${f.x.toFixed(1)},${f.y.toFixed(1)},${f.z.toFixed(1)} ${minZ < FINISH_Z ? 'FAIL' : 'STOPPED'}`.replace(' | w0.0', ' | none')
    car.dispose(); world.free()
  }
  console.log(line)
}
