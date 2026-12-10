// UI / challenge state (React-facing). Per-frame simulation data lives in
// `runtime.ts` instead, so the 60 Hz loop never triggers React renders.
import { create } from 'zustand'
import { CHALLENGES, challengeById, Challenge } from './challenges'
import type { BarrierStroke } from '../barriers/barrierBuild'

export type Phase = 'menu' | 'prepare' | 'draw' | 'launch' | 'flight' | 'result' | 'replay' | 'free'
export type CameraMode = 'auto' | 'chase' | 'reel' | 'free'
export type Quality = 'low' | 'medium' | 'high'

export type Result = {
  success: boolean
  grade: 'PERFECT!' | 'GREAT' | 'GOOD' | 'MISS'
  score: number
  inkUsed: number
  impactSpeed: number // km/h at first barrier hit (0 if never touched)
  stopZ: number
  reason: string
  newBest: boolean
}

const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
const params = typeof window !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams()

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem('ff3d_settings') || '{}')
  } catch {
    return {}
  }
}
const saved = loadSettings()

export type GameStore = {
  phase: Phase
  challengeId: string
  strokes: BarrierStroke[]
  barrierVersion: number
  inkUsed: number
  segmentCount: number
  result: Result | null
  attempts: number
  streak: number
  cameraMode: CameraMode
  quality: Quality
  sound: boolean
  showFps: boolean
  paint: string
  settingsOpen: boolean
  helpOpen: boolean
  toast: { text: string; sub?: string; color?: string; id: number } | null
  hasReplay: boolean
  slowmo: boolean
  speedKmh: number
  // actions
  set: (p: Partial<GameStore>) => void
  challenge: () => Challenge
  startChallenge: (id: string) => void
  setStrokes: (s: BarrierStroke[], ink: number, segs: number) => void
  clearBarrier: () => void
  setSetting: <K extends 'quality' | 'sound' | 'showFps' | 'paint'>(k: K, v: GameStore[K]) => void
  showToast: (text: string, sub?: string, color?: string) => void
}

export const useGame = create<GameStore>((set, get) => ({
  phase: 'menu',
  challengeId: CHALLENGES[0].id,
  strokes: [],
  barrierVersion: 0,
  inkUsed: 0,
  segmentCount: 0,
  result: null,
  attempts: 0,
  streak: 0,
  cameraMode: 'auto',
  quality: (params.get('q') as Quality) || saved.quality || (isTouch ? 'medium' : 'high'),
  sound: saved.sound ?? true,
  showFps: params.has('dev') || import.meta.env.DEV || !!saved.showFps,
  paint: saved.paint || 'midnight',
  settingsOpen: false,
  helpOpen: false,
  toast: null,
  hasReplay: false,
  slowmo: false,
  speedKmh: 0,
  set: (p) => set(p),
  challenge: () => challengeById(get().challengeId),
  startChallenge: (id) =>
    set({
      challengeId: id,
      phase: 'prepare',
      strokes: [],
      inkUsed: 0,
      segmentCount: 0,
      barrierVersion: get().barrierVersion + 1,
      result: null,
      hasReplay: false,
    }),
  setStrokes: (s, ink, segs) => set({ strokes: s, inkUsed: ink, segmentCount: segs, barrierVersion: get().barrierVersion + 1 }),
  clearBarrier: () => set({ strokes: [], inkUsed: 0, segmentCount: 0, barrierVersion: get().barrierVersion + 1 }),
  setSetting: (k, v) => {
    set({ [k]: v } as Partial<GameStore>)
    const s = get()
    localStorage.setItem('ff3d_settings', JSON.stringify({ quality: s.quality, sound: s.sound, showFps: s.showFps, paint: s.paint }))
  },
  showToast: (text, sub, color) => set({ toast: { text, sub, color, id: Date.now() } }),
}))

// Best scores (keys carried over from the 2D Freeze Frame: ff_best is the overall best).
export function bestFor(id: string) {
  return +(localStorage.getItem('ff3d_best_' + id) || 0)
}
export function recordBest(id: string, score: number) {
  const prev = bestFor(id)
  if (score > prev) localStorage.setItem('ff3d_best_' + id, String(score))
  const overall = +(localStorage.getItem('ff_best') || 0)
  if (score > overall) localStorage.setItem('ff_best', String(score))
  return score > prev
}

// Progression: a challenge unlocks once the one before it has been cleared.
// A saved best on a challenge also counts as cleared (players from before
// progression existed keep what they have already beaten).
const CLEARED_KEY = 'ff3d_cleared'
function clearedSet(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]')
    return new Set(Array.isArray(v) ? v : [])
  } catch {
    return new Set()
  }
}
export function isCleared(id: string) {
  return clearedSet().has(id) || bestFor(id) > 0
}
export function markCleared(id: string) {
  const s = clearedSet()
  if (s.has(id)) return
  s.add(id)
  localStorage.setItem(CLEARED_KEY, JSON.stringify([...s]))
}
export function isUnlocked(id: string) {
  const i = CHALLENGES.findIndex((c) => c.id === id)
  if (i <= 0) return true
  return isCleared(id) || isCleared(CHALLENGES[i - 1].id)
}
