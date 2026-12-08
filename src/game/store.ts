// React-facing UI state. Per-frame game state lives in engine.ts (G).
import { create } from 'zustand'

export type Quality = 'low' | 'medium' | 'high'
const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
const params = typeof window !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams()
const SETTINGS_KEY = 'ff3d_classic_settings'
function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')
  } catch {
    return {}
  }
}
const saved = loadSettings()

export type Stamp = { grade: string; color: string; sub: string; id: number }
export type Over = { title: string; score: number; bestPct: number; perfects: number; hi: number; daily: boolean; rounds: number }

export type UIState = {
  mode: 'menu' | 'play' | 'over'
  ready: boolean
  score: number
  lives: number
  combo: number
  round: number
  roundLabel: string
  stamp: Stamp | null
  toast: { text: string; color: string; sub: string; id: number } | null
  flashId: number
  crackId: number
  over: Over | null
  bests: { best: number; daily: number; pct: number }
  quality: Quality
  sound: boolean
  showFps: boolean
  settingsOpen: boolean
  setSetting: <K extends 'quality' | 'sound' | 'showFps'>(k: K, v: UIState[K]) => void
}

export const useUI = create<UIState>((set, get) => ({
  mode: 'menu',
  ready: false,
  score: 0,
  lives: 3,
  combo: 0,
  round: 0,
  roundLabel: '',
  stamp: null,
  toast: null,
  flashId: 0,
  crackId: 0,
  over: null,
  bests: { best: 0, daily: 0, pct: 0 },
  quality: (params.get('q') as Quality) || saved.quality || (isTouch ? 'medium' : 'high'),
  sound: saved.sound ?? true,
  showFps: params.has('dev') || !!saved.showFps,
  settingsOpen: false,
  setSetting: (k, v) => {
    set({ [k]: v } as Partial<UIState>)
    const s = get()
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ quality: s.quality, sound: s.sound, showFps: s.showFps }))
  },
}))
