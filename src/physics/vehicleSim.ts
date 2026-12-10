// Vehicle simulation: a Rapier rigid-body chassis driven by Rapier's
// DynamicRayCastVehicleController (raycast suspension + tire friction).
// Pure TS with no React or rendering code, so the same sim runs in the game
// world and in the offline trajectory predictor.
import type RAPIER_NS from '@dimforge/rapier3d-compat'

type RapierModule = typeof RAPIER_NS
type World = RAPIER_NS.World
type RigidBody = RAPIER_NS.RigidBody

// Car local frame: +X forward, +Y up, +Z right.
export const CAR_SPEC = {
  mass: 1380,
  // chassis collider (local, relative to body origin)
  bodyHalf: [2.18, 0.3, 0.92] as const,
  bodyOffsetY: -0.28,
  cabinHalf: [1.05, 0.2, 0.74] as const,
  cabinOffset: [-0.2, 0.18, 0] as const,
  comOffsetY: -0.42,
  wheelRadius: 0.355,
  wheelWidth: 0.27,
  connY: -0.14,
  restLength: 0.32,
  wheels: [
    { x: 1.36, z: -0.82, front: true },
    { x: 1.36, z: 0.82, front: true },
    { x: -1.36, z: -0.82, front: false },
    { x: -1.36, z: 0.82, front: false },
  ],
  maxEngineForce: 6600, // per driven (rear) wheel, N
  maxBrake: 60,
  maxSteer: 0.5,
  topSpeed: 62,
}

export type CarControls = {
  throttle: number // -1..1 (negative = reverse)
  brake: number // 0..1
  steer: number // -1 (left) .. 1 (right)
  handbrake: boolean
}

export type CarState = {
  p: [number, number, number]
  q: [number, number, number, number]
  wheels: { y: number; rot: number; steer: number; contact: boolean }[]
}

export class CarSim {
  R: RapierModule
  world: World
  body: RigidBody
  controller: RAPIER_NS.DynamicRayCastVehicleController
  colliders: RAPIER_NS.Collider[] = []
  controls: CarControls = { throttle: 0, brake: 0, steer: 0, handbrake: false }
  wind = { x: 0, y: 0, z: 0 } // world-space acceleration applied while airborne (m/s^2); y > 0 is 'lift' for low-gravity levels
  private steerSmoothed = 0

  constructor(R: RapierModule, world: World, pos: { x: number; y: number; z: number }, yaw: number) {
    this.R = R
    this.world = world
    const s = CAR_SPEC
    const q = yawQuat(yaw)
    const bd = R.RigidBodyDesc.dynamic()
      .setTranslation(pos.x, pos.y, pos.z)
      .setRotation(q)
      .setCcdEnabled(true)
      .setCanSleep(false)
      .setLinearDamping(0.02)
      .setAngularDamping(0.25)
    this.body = world.createRigidBody(bd)
    const [hx, hy, hz] = s.bodyHalf
    const m = s.mass
    // Box inertia of the main volume (a real car is a little less in yaw).
    const ix = (m / 12) * ((2 * hy + 0.4) ** 2 + (2 * hz) ** 2)
    const iy = (m / 12) * ((2 * hx) ** 2 + (2 * hz) ** 2) * 0.9
    const iz = (m / 12) * ((2 * hx) ** 2 + (2 * hy + 0.4) ** 2) * 0.9
    const main = R.ColliderDesc.cuboid(hx, hy, hz)
      .setTranslation(0, s.bodyOffsetY, 0)
      .setMassProperties(m, { x: 0, y: s.comOffsetY - s.bodyOffsetY, z: 0 }, { x: ix, y: iy, z: iz }, { x: 0, y: 0, z: 0, w: 1 })
      .setFriction(0.5)
      .setRestitution(0.12)
    this.colliders.push(world.createCollider(main, this.body))
    const cabin = R.ColliderDesc.cuboid(...s.cabinHalf)
      .setTranslation(...s.cabinOffset)
      .setDensity(0)
      .setFriction(0.4)
      .setRestitution(0.1)
    this.colliders.push(world.createCollider(cabin, this.body))

    const c = world.createVehicleController(this.body)
    this.controller = c
    // Forward axis 0 (+X) and up axis 1 (+Y) are Rapier's defaults.
    s.wheels.forEach((w, i) => {
      c.addWheel({ x: w.x, y: s.connY, z: w.z }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, s.restLength, s.wheelRadius)
      c.setWheelSuspensionStiffness(i, 32)
      c.setWheelSuspensionCompression(i, 3.4)
      c.setWheelSuspensionRelaxation(i, 2.6)
      c.setWheelMaxSuspensionTravel(i, 0.28)
      c.setWheelMaxSuspensionForce(i, 120000)
      c.setWheelFrictionSlip(i, w.front ? 2.6 : 2.4)
      c.setWheelSideFrictionStiffness(i, 1.0)
    })
  }

  /** Called once per fixed physics step, before world.step(). */
  preStep(dt: number) {
    const s = CAR_SPEC
    const c = this.controller
    const ctl = this.controls
    const speed = c.currentVehicleSpeed()
    // speed-sensitive steering, smoothed so it behaves like a real rack
    const steerLimit = s.maxSteer * (1 / (1 + Math.abs(speed) * 0.045))
    const target = -ctl.steer * steerLimit
    this.steerSmoothed += (target - this.steerSmoothed) * Math.min(1, dt * 9)
    let engine = ctl.throttle * s.maxEngineForce
    if (speed > s.topSpeed && engine > 0) engine = 0
    for (let i = 0; i < 4; i++) {
      const w = s.wheels[i]
      c.setWheelSteering(i, w.front ? this.steerSmoothed : 0)
      c.setWheelEngineForce(i, w.front ? 0 : engine)
      let b = ctl.brake * s.maxBrake * (w.front ? 0.6 : 0.4)
      if (ctl.handbrake && !w.front) b = s.maxBrake
      c.setWheelBrake(i, b)
      // looser rear grip under handbrake so it can slide
      c.setWheelSideFrictionStiffness(i, ctl.handbrake && !w.front ? 0.35 : 1.0)
    }
    // Rapier forces persist until reset, so reset every step and re-apply
    this.body.resetForces(false)
    if ((this.wind.x || this.wind.y || this.wind.z) && !this.anyContact()) {
      // low-gravity lift only while the chassis is truly free (not resting on a barrier or the ground)
      const lift = this.wind.y && !this.touching(() => true) ? this.wind.y : 0
      this.body.addForce({ x: this.wind.x * s.mass, y: lift * s.mass, z: this.wind.z * s.mass }, true)
    }
    c.updateVehicle(dt)
  }

  /** True if the chassis is touching a collider accepted by `filter` (real contact points, not just AABB overlap). */
  touching(filter: (c: RAPIER_NS.Collider) => boolean) {
    let hit = false
    for (const own of this.colliders) {
      this.world.contactPairsWith(own, (other) => {
        if (hit || !filter(other)) return
        this.world.contactPair(own, other, (m) => {
          if (m.numContacts() > 0) hit = true
        })
      })
    }
    return hit
  }

  anyContact() {
    for (let i = 0; i < 4; i++) if (this.controller.wheelIsInContact(i)) return true
    return false
  }
  contactCount() {
    let n = 0
    for (let i = 0; i < 4; i++) if (this.controller.wheelIsInContact(i)) n++
    return n
  }
  speed() {
    const v = this.body.linvel()
    return Math.hypot(v.x, v.y, v.z)
  }
  forwardSpeed() {
    return this.controller.currentVehicleSpeed()
  }

  /** Lateral slip (m/s) per wheel, used for skid sound and tire marks. */
  slip(): number {
    const v = this.body.linvel()
    const q = this.body.rotation()
    const right = rotate(q, { x: 0, y: 0, z: 1 })
    return Math.abs(v.x * right.x + v.y * right.y + v.z * right.z)
  }

  reset(pos: { x: number; y: number; z: number }, yaw: number) {
    const b = this.body
    b.setTranslation(pos, true)
    b.setRotation(yawQuat(yaw), true)
    b.setLinvel({ x: 0, y: 0, z: 0 }, true)
    b.setAngvel({ x: 0, y: 0, z: 0 }, true)
    b.resetForces(true)
    b.resetTorques(true)
    this.controls = { throttle: 0, brake: 0, steer: 0, handbrake: false }
    this.steerSmoothed = 0
    this.wind = { x: 0, y: 0, z: 0 }
    for (let i = 0; i < 4; i++) {
      this.controller.setWheelEngineForce(i, 0)
      this.controller.setWheelBrake(i, 0)
      this.controller.setWheelSteering(i, 0)
    }
    b.wakeUp()
  }

  readState(): CarState {
    const t = this.body.translation()
    const r = this.body.rotation()
    const c = this.controller
    const wheels = CAR_SPEC.wheels.map((_, i) => ({
      y: CAR_SPEC.connY - (c.wheelSuspensionLength(i) ?? CAR_SPEC.restLength),
      rot: c.wheelRotation(i) ?? 0,
      steer: c.wheelSteering(i) ?? 0,
      contact: c.wheelIsInContact(i),
    }))
    return { p: [t.x, t.y, t.z], q: [r.x, r.y, r.z, r.w], wheels }
  }

  dispose() {
    try {
      this.world.removeVehicleController(this.controller)
      this.world.removeRigidBody(this.body)
    } catch {
      /* world already freed */
    }
  }
}

export function yawQuat(yaw: number) {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }
}

export function rotate(q: { x: number; y: number; z: number; w: number }, v: { x: number; y: number; z: number }) {
  // v' = q * v * q^-1
  const ix = q.w * v.x + q.y * v.z - q.z * v.y
  const iy = q.w * v.y + q.z * v.x - q.x * v.z
  const iz = q.w * v.z + q.x * v.y - q.y * v.x
  const iw = -q.x * v.x - q.y * v.y - q.z * v.z
  return {
    x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
    y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
    z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
  }
}
