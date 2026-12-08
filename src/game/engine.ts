// Freeze Frame 3D game rules: a straight port of the original 2D game's
// round logic (speed, wobble, fake-outs, boss rounds, daily seed, scoring,
// lives) onto a 3D flight path. The original's depth variable `z` is kept
// as-is (12 = far, 1 = fits the outline, 0.42 = smashed into the camera),
// so the timing feel matches; it is mapped to a world distance per round.
import * as THREE from 'three'
import type { Kind, ObjDef } from './objects'
import { useUI } from './store'
import { sfx } from './audio'

export function mulberry32(a: number) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const todayKey = () => {
  const d = new Date()
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
}

let rand: () => number = Math.random
const rr = (a: number, b: number) => a + (b - a) * rand()

export const Z0 = 12
export const Z_CRASH = 0.42
export const DAILY_ROUNDS = 10

export type Round = {
  n: number
  kind: Kind
  boss: boolean
  z: number
  speed: number
  dist: number // world distance from the camera at the target moment (z = 1), set by the stage
  sizeJit: number
  size: number // object's reference size (m)
  tgt: { x: number; y: number } // target screen position (NDC)
  start: { x: number; y: number } // lateral start offset (m, camera right / up)
  wob: number
  wobF: number
  wobP: number
  rot: number
  rotF: number
  rotP: number
  spin: THREE.Vector3 // tumble, radians per unit of z
  base: THREE.Quaternion // pose at the target moment, relative to the camera
  fake: boolean
  fakeZ: number
  fakeDone: boolean
  fakeT: number
  t: number
  roll: number // rocket-style spin
}

export type GradeName = 'PERFECT!' | 'GREAT' | 'GOOD' | 'MISS'
export const GRADE_COLORS: Record<string, string> = { 'PERFECT!': '#8cf03c', GREAT: '#5fd3ff', GOOD: '#ffd23b', MISS: '#ff4a4a', 'SMASHED!': '#ff4a4a' }

export function gradeFor(pct: number): GradeName {
  if (pct >= 92) return 'PERFECT!'
  if (pct >= 82) return 'GREAT'
  if (pct >= 65) return 'GOOD'
  return 'MISS'
}

export type Phase = 'idle' | 'fly' | 'frozen' | 'crash'

export const G = {
  mode: 'menu' as 'menu' | 'play' | 'over',
  daily: false,
  score: 0,
  lives: 3,
  round: 0,
  combo: 0,
  perfects: 0,
  bestPct: 0,
  phase: 'idle' as Phase,
  phaseT: 0,
  v: null as Round | null,
  lastPct: 0,
  lastGrade: '' as GradeName | 'SMASHED!' | '',
  log: [] as { n: number; kind: Kind; speed: number; pct?: number; grade?: string }[],
  frozenAt: 0,
}

/** Hooks the 3D stage registers: silhouette scoring, outline, snapshot. */
export const hooks = {
  defs: null as Record<Kind, ObjDef> | null,
  onRound: (_v: Round) => {},
  iou: () => 0,
  snap: () => {},
}

// The same opening sequence and pools as the 2D game, with 3D stand-ins:
// sedan/pickup -> sports car/delivery van, plus the vespa and a café table.
const ORDER: Kind[] = ['sport', 'sport', 'van', 'vespa', 'sport', 'cow', 'van', 'bus', 'cart']
function pickKind(n: number): Kind {
  if (n % 10 === 0) return 'house'
  if (n <= 3) return ORDER[n - 1]
  const pool: Kind[] = n < 8 ? ['sport', 'van', 'vespa', 'cow'] : ['sport', 'van', 'vespa', 'bus', 'cow', 'cart', 'rocket', 'cafe']
  return pool[Math.floor(rand() * pool.length)]
}

function randomQuat(yaw: number, pitch: number, roll: number) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))
}

export function newRound() {
  G.round++
  const n = G.round
  const kind = pickKind(n)
  const def = hooks.defs![kind]
  const lvl = Math.min(n - 1, 25)
  const boss = !!def.boss
  const speed = (4.3 + lvl * 0.18) * (boss ? 0.85 : 1) * rr(0.92, 1.1)
  // pose at the target moment: 3/4 views get more extreme as rounds go on
  const yawMax = n <= 2 ? 0.35 : Math.min(0.5 + lvl * 0.04, 1.1)
  let yaw = rr(0.15, yawMax) * (rand() < 0.5 ? -1 : 1)
  let pitch = rr(0.05, 0.28) // a little from above, like looking at it on the street
  let roll = n < 5 ? 0 : rr(-0.25, 0.25)
  if (kind === 'rocket') {
    pitch = rr(-1.2, -0.7) // nose towards the camera, tilted
    yaw = rr(-0.5, 0.5)
  }
  if (kind === 'house') yaw = rr(-0.5, 0.5)
  const spinMag = n < 3 ? 0 : Math.min(0.06 + lvl * 0.022, 0.32)
  const spin = new THREE.Vector3(rr(-0.4, 0.4), rr(0.5, 1) * (rand() < 0.5 ? -1 : 1), rr(-0.5, 0.5)).normalize().multiplyScalar(spinMag)
  const v: Round = {
    n,
    kind,
    boss,
    z: Z0,
    speed,
    dist: 1,
    sizeJit: rr(0.88, 1.08),
    size: Math.max(def.size.x, def.size.y, def.size.z * 0.6),
    tgt: { x: n <= 3 ? rr(-0.05, 0.05) : rr(-0.22, 0.22), y: rr(0.08, 0.26) },
    start: { x: rr(-5, 5), y: 0 },
    wob: n < 3 ? 0 : Math.min(0.02 + lvl * 0.006, 0.12),
    wobF: rr(2.2, 3.6),
    wobP: rr(0, 6.28),
    rot: n < 5 ? 0 : Math.min(lvl * 0.012, 0.22),
    rotF: rr(1.5, 3),
    rotP: rr(0, 6.28),
    spin,
    base: randomQuat(yaw, pitch, roll),
    fake: n >= 6 && rand() < Math.min(0.15 + lvl * 0.03, 0.6),
    fakeZ: rr(2.4, 4.2),
    fakeDone: false,
    fakeT: 0,
    t: 0,
    roll: kind === 'rocket' ? rr(0.6, 1.2) : 0,
  }
  G.v = v
  G.phase = 'fly'
  G.phaseT = 0
  G.log.push({ n, kind, speed: Math.round(speed * 1000) / 1000 })
  hooks.onRound(v) // the stage resolves dist, start height and the outline
  useUI.setState({ round: n, roundLabel: (G.daily ? 'Daily · ' : '') + 'Round ' + n + (G.daily ? '/' + DAILY_ROUNDS : '') + (boss ? ' · BOSS' : '') })
  if (boss) toast('BOSS ROUND', '#ffcf3b', def.name)
  sfx.whoosh(speed)
}

/** Advance the original's depth curve. Returns true while still flying. */
export function stepZ(v: Round, dt: number) {
  v.t += dt
  let sp = v.speed
  if (v.fake && !v.fakeDone && v.z < v.fakeZ) {
    v.fakeT += dt
    sp *= v.fakeT < 0.55 ? 0.12 : 1.9
    if (v.fakeT > 1.3) v.fakeDone = true
  }
  v.z -= sp * dt * Math.max(0.12, Math.min(1, Math.pow(v.z / 3.5, 1.5)))
}

export function update(dt: number) {
  if (G.mode !== 'play') return
  G.phaseT += dt
  const v = G.v
  if (G.phase === 'fly' && v) {
    stepZ(v, dt)
    if (v.z < Z_CRASH) crash()
  } else if ((G.phase === 'frozen' && G.phaseT > FREEZE_HOLD) || (G.phase === 'crash' && G.phaseT > 1.4)) {
    const dailyDone = G.daily && G.round >= DAILY_ROUNDS
    if (G.lives <= 0 || dailyDone) endGame()
    else newRound()
  }
}
export const FREEZE_HOLD = 1.75

export function freeze() {
  if (G.mode !== 'play' || G.phase !== 'fly' || !G.v) return
  const iou = hooks.iou()
  const pct = Math.round(Math.max(0, Math.min(1, iou)) * 100)
  G.phase = 'frozen'
  G.phaseT = 0
  G.frozenAt = performance.now()
  const grade = gradeFor(pct)
  let pts = 0
  let lose = false
  if (grade === 'PERFECT!') {
    G.combo++
    G.perfects++
    pts = 1000
  } else if (grade === 'GREAT') {
    G.combo = 0
    pts = 500
  } else if (grade === 'GOOD') {
    G.combo = 0
    pts = 200
  } else {
    G.combo = 0
    lose = true
  }
  const mult = Math.min(1 + G.combo - (G.combo > 0 ? 1 : 0), 5)
  pts = Math.round(pts * (grade === 'PERFECT!' ? Math.max(1, mult) : 1) * (G.v.boss ? 2 : 1))
  G.score += pts
  if (lose) G.lives--
  G.lastPct = pct
  G.lastGrade = grade
  const last = G.log[G.log.length - 1]
  if (last) {
    last.pct = pct
    last.grade = grade
  }
  if (pct > G.bestPct) {
    G.bestPct = pct
    hooks.snap()
  }
  useUI.setState({ stamp: { grade, color: GRADE_COLORS[grade], sub: pct + '% match' + (pts ? '  +' + pts.toLocaleString() : ''), id: Date.now() }, flashId: Date.now() })
  sfx.freeze(pct)
  hud()
}

function crash() {
  G.phase = 'crash'
  G.phaseT = 0
  G.combo = 0
  G.lives--
  G.lastGrade = 'SMASHED!'
  const last = G.log[G.log.length - 1]
  if (last) last.grade = 'SMASHED!'
  useUI.setState({ stamp: { grade: 'SMASHED!', color: '#ff4a4a', sub: 'too late', id: Date.now() }, crackId: Date.now() })
  sfx.crash()
  try {
    navigator.vibrate?.(200)
  } catch {
    /* ignore */
  }
  hud()
}

function hud() {
  useUI.setState({ score: G.score, lives: G.lives, combo: G.combo })
}
function toast(text: string, color: string, sub: string) {
  useUI.setState({ toast: { text, color, sub, id: Date.now() } })
}

const KEY = 'ff3d_classic_'
export const storeKeys = {
  best: KEY + 'best',
  daily: () => KEY + 'daily_' + todayKey(),
  bestPct: KEY + 'bestpct',
}
const num = (k: string) => +(localStorage.getItem(k) || 0)
export function bests() {
  return { best: num(storeKeys.best), daily: num(storeKeys.daily()), pct: num(storeKeys.bestPct) }
}

export function startGame(daily: boolean) {
  sfx.unlock()
  G.daily = daily
  rand = daily ? mulberry32(todayKey()) : Math.random
  Object.assign(G, { mode: 'play', score: 0, lives: 3, round: 0, combo: 0, perfects: 0, bestPct: 0, phase: 'idle', phaseT: 0, v: null, log: [] })
  useUI.setState({ mode: 'play', over: null, stamp: null, crackId: 0, toast: null })
  hud()
  newRound()
}

function endGame() {
  G.mode = 'over'
  G.phase = 'idle'
  const hk = G.daily ? storeKeys.daily() : storeKeys.best
  const prev = num(hk)
  if (G.score > prev) localStorage.setItem(hk, String(G.score))
  if (G.bestPct > num(storeKeys.bestPct)) localStorage.setItem(storeKeys.bestPct, String(G.bestPct))
  const title = G.daily && G.round >= DAILY_ROUNDS && G.lives > 0 ? 'Daily done!' : G.score > prev ? 'New best!' : 'Busted!'
  useUI.setState({
    mode: 'over',
    over: { title, score: G.score, bestPct: G.bestPct, perfects: G.perfects, hi: Math.max(prev, G.score), daily: G.daily, rounds: G.round },
    bests: bests(),
  })
  sfx.stop()
}

export function toMenu() {
  G.mode = 'menu'
  G.phase = 'idle'
  G.v = null
  useUI.setState({ mode: 'menu', over: null, stamp: null, bests: bests() })
}
