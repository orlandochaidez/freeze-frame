// Challenge-mode driver: floors it down the viaduct, holds the target launch
// speed, keeps the car centred, then lets physics take over after the lip.
import { CarSim, rotate } from './vehicleSim'
import { RAMP_LIP } from '../levels/level1'

export type LaunchParams = {
  targetSpeed: number // m/s at the lip
  windX: number // lateral acceleration while airborne (m/s^2)
  gustAmp?: number // extra lateral wind that swings +/- this much (m/s^2)
  gustPeriod?: number // seconds per full gust cycle
  gravity?: number // effective gravity while airborne (m/s^2, default 9.81)
}

export const EARTH_G = 9.81

/** Wind (incl. gusts and low-gravity lift) at `t` seconds after leaving the lip. */
export function windAt(p: LaunchParams, t: number) {
  const gust = p.gustAmp && p.gustPeriod ? p.gustAmp * Math.sin((2 * Math.PI * t) / p.gustPeriod) : 0
  return { x: p.windX + gust, y: p.gravity != null ? EARTH_G - p.gravity : 0, z: 0 }
}

export type AutopilotState = {
  launched: boolean
  landedAfterLaunch: boolean
  airTime: number
  flightT: number // seconds since leaving the lip
}

export function newAutopilotState(): AutopilotState {
  return { launched: false, landedAfterLaunch: false, airTime: 0, flightT: 0 }
}

export function autopilotStep(car: CarSim, p: LaunchParams, st: AutopilotState, dt: number) {
  const pos = car.body.translation()
  const q = car.body.rotation()
  const fwd = rotate(q, { x: 1, y: 0, z: 0 })
  if (!st.launched && pos.z < RAMP_LIP.z - 0.3) {
    st.launched = true
    st.flightT = 0
    car.wind = windAt(p, 0)
  }
  if (!st.launched) {
    const v = car.forwardSpeed()
    const err = p.targetSpeed - v
    car.controls.throttle = Math.max(0, Math.min(1, err * 0.9 + 0.08))
    car.controls.brake = err < -1.5 ? Math.min(1, -err * 0.2) : 0
    // centre-line keeping: lateral error is world X, heading error is fwd.x
    const steer = -(pos.x * 0.12 + fwd.x * 2.2)
    car.controls.steer = Math.max(-1, Math.min(1, steer))
    car.controls.handbrake = false
  } else {
    st.flightT += dt
    car.wind = windAt(p, st.flightT)
    car.controls.throttle = 0
    car.controls.steer = 0
    if (!car.anyContact()) st.airTime += dt
    else if (st.airTime > 0.25) st.landedAfterLaunch = true
    // driver stands on the brakes once the wheels touch again
    car.controls.brake = st.landedAfterLaunch ? 1 : 0
  }
}
