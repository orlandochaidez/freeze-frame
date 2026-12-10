// High-level game actions used by the UI. They flip the challenge state in
// the store; GameLoop reacts to phase changes and resets the simulation.
import { useGame, isUnlocked } from './store'
import { rt } from './runtime'
import { audio } from '../effects/audio'
import { CAR_START, CAR_START_YAW } from '../levels/level1'

export function resetCar() {
  if (!rt.car) return
  rt.car.reset(CAR_START, CAR_START_YAW)
  rt.prev = rt.car.readState()
  rt.curr = rt.prev
  rt.acc = 0
}

export function resetRun() {
  rt.recording = []
  rt.launchTime = -1
  rt.firstBarrierHit = -1
  rt.impactPoint = null
  rt.impactSpeed = 0
  rt.crossed = false
  rt.stillTime = 0
  rt.resultAt = -1
  rt.pendingResult = null
  rt.targetTimeScale = 1
  rt.timeScale = 1
  rt.shake = 0
  rt.runStartTime = rt.simTime
}

export const actions = {
  play(id?: string) {
    audio.unlock()
    audio.click()
    const s = useGame.getState()
    const target = id ?? s.challengeId
    s.startChallenge(isUnlocked(target) ? target : 'first-flight')
    resetRun()
    resetCar()
  },
  skipIntro() {
    if (useGame.getState().phase === 'prepare') useGame.setState({ phase: 'draw' })
  },
  launch() {
    audio.unlock()
    const s = useGame.getState()
    if (s.phase !== 'draw' && s.phase !== 'result') return
    resetRun()
    resetCar()
    useGame.setState({ phase: 'launch', attempts: s.attempts + 1, result: null, hasReplay: false })
  },
  retry() {
    // same barrier, immediate relaunch
    actions.launch()
  },
  redraw() {
    audio.click()
    resetRun()
    resetCar()
    useGame.setState({ phase: 'draw', result: null })
  },
  clear() {
    audio.click()
    useGame.getState().clearBarrier()
  },
  replay() {
    if (rt.recording.length < 10) return
    audio.click()
    rt.replayHead = rt.replayStartIndex
    useGame.setState({ phase: 'replay' })
  },
  endReplay() {
    useGame.setState({ phase: 'result' })
  },
  menu() {
    audio.click()
    resetRun()
    resetCar()
    useGame.setState({ phase: 'menu', result: null, settingsOpen: false })
  },
  freeDrive() {
    audio.unlock()
    audio.click()
    resetRun()
    resetCar()
    useGame.setState({ phase: 'free', result: null })
  },
  resetFree() {
    resetRun()
    resetCar()
  },
}
