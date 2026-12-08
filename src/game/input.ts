// Keyboard + on-screen touch input for free-drive mode.
import { rt } from './runtime'

const keys = new Set<string>()
let installed = false

export function installInput() {
  if (installed) return
  installed = true
  window.addEventListener('keydown', (e) => {
    keys.add(e.code)
    if (e.code === 'KeyR') rt.resetRequested = true
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => keys.clear())
}

/** Merge keyboard and touch into rt.drive, with smoothed steering. */
export function updateDriveInput(dt: number) {
  const t = rt.touchDrive
  const up = keys.has('KeyW') || keys.has('ArrowUp') || t.gas
  const down = keys.has('KeyS') || keys.has('ArrowDown') || t.brake
  const left = keys.has('KeyA') || keys.has('ArrowLeft') || t.left
  const right = keys.has('KeyD') || keys.has('ArrowRight') || t.right
  const hb = keys.has('Space')
  const fwd = rt.car ? rt.car.forwardSpeed() : 0
  let throttle = 0
  let brake = 0
  if (up) throttle = 1
  if (down) {
    if (fwd > 1) brake = 1
    else throttle = -0.6
  }
  const target = (right ? 1 : 0) - (left ? 1 : 0)
  rt.drive.steer += (target - rt.drive.steer) * Math.min(1, dt * 6)
  rt.drive.throttle = throttle
  rt.drive.brake = brake
  rt.drive.handbrake = hb
}
