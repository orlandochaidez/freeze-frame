// Fixed-timestep simulation driver. Physics is paused in <Physics> and stepped
// here at exactly 1/60 s per step, scaled by rt.timeScale for slow motion; the
// rendered car is interpolated between the last two physics states.
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import { CarSim } from '../physics/vehicleSim'
import { autopilotStep, newAutopilotState, AutopilotState } from '../physics/autopilot'
import { predictFlight, PHYSICS_DT } from '../physics/predict'
import { CAR_START, CAR_START_YAW, BUILD_PLANE, FINISH_Z, RAMP_LIP } from '../levels/level1'
import { rt, emit } from './runtime'
import { useGame, recordBest, markCleared } from './store'
import { challengeById, launchParams } from './challenges'
import { gradeRun } from './scoring'
import { resetCar, resetRun } from './actions'
import { audio } from '../effects/audio'
import { installInput, updateDriveInput } from './input'

const _q0 = new THREE.Quaternion()
const _q1 = new THREE.Quaternion()

export function GameLoop() {
  const { world, rapier, step } = useRapier()
  const ap = useRef<AutopilotState>(newAutopilotState())
  const prevVel = useRef(new THREE.Vector3())
  const speedTick = useRef(0)
  const introT = useRef(0)

  // create / destroy the car
  useEffect(() => {
    const car = new CarSim(rapier, world, CAR_START, CAR_START_YAW)
    rt.car = car
    rt.prev = car.readState()
    rt.curr = rt.prev
    installInput()
    return () => {
      car.dispose()
      if (rt.car === car) rt.car = null
    }
  }, [world, rapier])

  // trajectory prediction for the active challenge
  const challengeId = useGame((s) => s.challengeId)
  useEffect(() => {
    const ch = challengeById(challengeId)
    const key = ch.id
    if (rt.predictionKey === key) return
    rt.prediction = predictFlight(rapier, launchParams(ch))
    rt.predictionKey = key
    useGame.setState({ barrierVersion: useGame.getState().barrierVersion + 1 })
  }, [challengeId, rapier])

  // phase transitions
  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        if (s.phase === prev.phase) return
        if (s.phase === 'launch') {
          ap.current = newAutopilotState()
          prevVel.current.set(0, 0, 0)
        }
        if (s.phase === 'prepare') introT.current = 0
        if (s.phase === 'free' || s.phase === 'menu' || s.phase === 'draw' || s.phase === 'prepare') {
          rt.targetTimeScale = 1
        }
      }),
    [],
  )

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1) * rt.warp
    const g = useGame.getState()
    const phase = g.phase
    const car = rt.car
    if (!car) return

    rt.fps = rt.fps * 0.95 + (dtRaw > 0 ? 1 / dtRaw : 60) * 0.05

    if (phase === 'prepare') {
      introT.current += dt
      if (introT.current > 3.6) useGame.setState({ phase: 'draw' })
    }

    if (phase === 'replay') {
      replayFrame(dt)
      audio.update({ speed: 0, throttle: 0, slip: 0, airborne: false, timeScale: 0.35, active: false })
      return
    }

    if (phase === 'free') {
      updateDriveInput(dt)
      if (rt.resetRequested) {
        rt.resetRequested = false
        resetRun()
        resetCar()
      }
    }

    // slow-motion time scale (frame-rate independent easing)
    rt.timeScale += (rt.targetTimeScale - rt.timeScale) * (1 - Math.exp(-dt * 7))
    if (Math.abs(rt.timeScale - rt.targetTimeScale) < 0.003) rt.timeScale = rt.targetTimeScale
    const slow = rt.timeScale < 0.8
    if (slow !== g.slowmo) useGame.setState({ slowmo: slow })

    rt.acc += dt * rt.timeScale
    let n = 0
    while (rt.acc >= PHYSICS_DT && n < 6 * rt.warp) {
      rt.prev = rt.curr
      // ----- controls -----
      if (phase === 'launch' || phase === 'flight' || phase === 'result') {
        const ch = challengeById(g.challengeId)
        autopilotStep(car, launchParams(ch), ap.current, PHYSICS_DT)
      } else if (phase === 'free') {
        car.controls.throttle = rt.drive.throttle
        car.controls.brake = rt.drive.brake
        car.controls.steer = rt.drive.steer
        car.controls.handbrake = rt.drive.handbrake
      } else {
        car.controls.throttle = 0
        car.controls.steer = 0
        car.controls.brake = 1
        car.controls.handbrake = true
      }
      car.preStep(PHYSICS_DT)
      step(PHYSICS_DT)
      rt.simTime += PHYSICS_DT
      rt.curr = car.readState()
      afterStep(phase)
      rt.acc -= PHYSICS_DT
      n++
    }
    if (n >= 6 * rt.warp) rt.acc = 0
    rt.alpha = Math.max(0, Math.min(1, rt.acc / PHYSICS_DT))

    // interpolated visual transform
    const a = rt.prev!
    const b = rt.curr!
    const t = rt.alpha
    rt.visPos.set(a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t, a.p[2] + (b.p[2] - a.p[2]) * t)
    _q0.set(a.q[0], a.q[1], a.q[2], a.q[3])
    _q1.set(b.q[0], b.q[1], b.q[2], b.q[3])
    rt.visQuat.copy(_q0).slerp(_q1, t)
    for (let i = 0; i < 4; i++) {
      const w = rt.visWheels[i]
      w.y = a.wheels[i].y + (b.wheels[i].y - a.wheels[i].y) * t
      w.rot = a.wheels[i].rot + (b.wheels[i].rot - a.wheels[i].rot) * t
      w.steer = a.wheels[i].steer + (b.wheels[i].steer - a.wheels[i].steer) * t
      w.contact = b.wheels[i].contact
    }
    const v = car.body.linvel()
    rt.visVel.set(v.x, v.y, v.z)
    rt.slip = car.slip()
    rt.airborne = !car.anyContact()

    // pending result → result phase
    if (rt.pendingResult && rt.resultAt >= 0 && state.clock.elapsedTime >= rt.resultAt && (phase === 'flight' || phase === 'launch')) {
      finishRun()
    }

    const active = phase === 'launch' || phase === 'flight' || phase === 'free' || phase === 'result'
    audio.update({
      speed: car.forwardSpeed(),
      throttle: Math.abs(car.controls.throttle),
      slip: rt.slip,
      airborne: rt.airborne,
      timeScale: rt.timeScale,
      active,
    })
    speedTick.current += dt
    if (speedTick.current > 0.1) {
      speedTick.current = 0
      const kmh = Math.round(car.speed() * 3.6)
      if (kmh !== g.speedKmh) useGame.setState({ speedKmh: kmh })
    }

    function afterStep(ph: string) {
      const p = car!.body.translation()
      const vel = car!.body.linvel()
      const dv = Math.hypot(vel.x - prevVel.current.x, vel.y - prevVel.current.y, vel.z - prevVel.current.z)
      prevVel.current.set(vel.x, vel.y, vel.z)
      if (ph === 'launch' || ph === 'flight' || ph === 'result') {
        rt.recording.push({ ...rt.curr!, t: rt.simTime })
        if (rt.recording.length > 60 * 30) rt.recording.shift()
      }
      // barrier contact: real contact manifolds against colliders on the build plane
      const onBarrier =
        g.segmentCount > 0 && Math.abs(p.z - BUILD_PLANE.z) < 6 && car!.touching((c) => Math.abs(c.translation().z - BUILD_PLANE.z) < 0.05 && c.parent()?.isFixed() === true)
      if (onBarrier && rt.firstBarrierHit < 0 && (ph === 'flight' || ph === 'launch')) {
        rt.firstBarrierHit = rt.simTime
        rt.impactPoint = new THREE.Vector3(p.x, p.y, p.z)
        rt.impactSpeed = Math.hypot(prevVelBefore.x, prevVelBefore.y, prevVelBefore.z) * 3.6
        const strength = Math.max(dv, 8)
        emit({ type: 'impact', pos: new THREE.Vector3(p.x, p.y, p.z), strength, barrier: true })
        audio.impact(strength, true)
        rt.shake = Math.min(0.55, rt.shake + strength * 0.02)
      } else if (dv > 3.2 && ph !== 'menu' && ph !== 'prepare' && ph !== 'draw') {
        // other impacts (velocity change in one step that gravity/suspension can't explain)
        emit({ type: 'impact', pos: new THREE.Vector3(p.x, p.y, p.z), strength: dv, barrier: onBarrier })
        audio.impact(dv, onBarrier)
        rt.shake = Math.min(0.55, rt.shake + dv * 0.02)
      }
      prevVelBefore.set(vel.x, vel.y, vel.z)

      if (ph === 'launch' || ph === 'flight') {
        if (ph === 'launch' && ap.current.launched) {
          useGame.setState({ phase: 'flight' })
          rt.launchTime = rt.simTime
          rt.replayStartIndex = Math.max(0, rt.recording.length - 75)
          emit({ type: 'launch', pos: new THREE.Vector3(0, RAMP_LIP.y, RAMP_LIP.z) })
          audio.launch()
        }
        // slow motion window around the barrier
        if (ap.current.launched && g.segmentCount > 0) {
          const dz = p.z - BUILD_PLANE.z
          if (rt.firstBarrierHit < 0) rt.targetTimeScale = dz > -1.5 && dz < 15 ? 0.28 : 1
          else rt.targetTimeScale = rt.simTime - rt.firstBarrierHit < 0.7 ? 0.28 : 1
        }
        if (!rt.pendingResult) {
          if (p.z < FINISH_Z) {
            rt.crossed = true
            rt.pendingResult = { success: false, reason: 'It crossed the finish line.' }
            rt.resultAt = state.clock.elapsedTime + 1.3
          } else if (ap.current.launched) {
            const sp = car!.speed()
            rt.stillTime = sp < 0.8 ? rt.stillTime + PHYSICS_DT : 0
            const since = rt.simTime - rt.launchTime
            if (rt.stillTime > 0.6) {
              rt.pendingResult = { success: true, reason: 'Stopped short of the line.' }
              rt.resultAt = state.clock.elapsedTime + 0.5
            } else if (since > 9 || p.y < -5 || Math.abs(p.x) > 80) {
              rt.pendingResult = { success: true, reason: 'Never made it to the line.' }
              rt.resultAt = state.clock.elapsedTime + 0.3
            }
          }
        }
      }
    }
  }, -3)

  const prevVelBefore = useRef(new THREE.Vector3()).current

  function finishRun() {
    const g = useGame.getState()
    const ch = challengeById(g.challengeId)
    const pr = rt.pendingResult!
    rt.pendingResult = null
    rt.resultAt = -1
    rt.targetTimeScale = 1
    const streak = pr.success ? g.streak + 1 : 0
    const p = rt.car!.body.translation()
    const r = gradeRun(ch, pr.success, g.inkUsed, Math.round(rt.impactSpeed), p.z, pr.reason, g.streak)
    const newBest = r.score > 0 ? recordBest(ch.id, r.score) : false
    if (pr.success) markCleared(ch.id)
    useGame.setState({ phase: 'result', result: { ...r, newBest }, streak, hasReplay: rt.recording.length > 30 })
    if (pr.success) audio.success(r.grade === 'PERFECT!')
    else audio.fail()
  }

  return null
}

const _qa = new THREE.Quaternion()
const _qb = new THREE.Quaternion()
function replayFrame(dt: number) {
  const rec = rt.recording
  if (rec.length < 2) return
  rt.replayHead += dt * 60 * rt.replaySpeed
  if (rt.replayHead >= rec.length - 1) {
    rt.replayHead = rec.length - 1
    useGame.setState({ phase: 'result' })
  }
  const i = Math.floor(rt.replayHead)
  const t = rt.replayHead - i
  const a = rec[i]
  const b = rec[Math.min(rec.length - 1, i + 1)]
  rt.visPos.set(a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t, a.p[2] + (b.p[2] - a.p[2]) * t)
  _qa.set(a.q[0], a.q[1], a.q[2], a.q[3])
  _qb.set(b.q[0], b.q[1], b.q[2], b.q[3])
  rt.visQuat.copy(_qa).slerp(_qb, t)
  rt.visVel.set((b.p[0] - a.p[0]) * 60, (b.p[1] - a.p[1]) * 60, (b.p[2] - a.p[2]) * 60)
  for (let k = 0; k < 4; k++) {
    rt.visWheels[k].y = a.wheels[k].y + (b.wheels[k].y - a.wheels[k].y) * t
    rt.visWheels[k].rot = a.wheels[k].rot + (b.wheels[k].rot - a.wheels[k].rot) * t
    rt.visWheels[k].steer = a.wheels[k].steer
    rt.visWheels[k].contact = a.wheels[k].contact
  }
}
