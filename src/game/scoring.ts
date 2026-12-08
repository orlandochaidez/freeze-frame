import type { Challenge } from './challenges'
import type { Result } from './store'

// Grades reuse the 2D Freeze Frame words. A stop is graded on how little
// barrier you needed: less ink = cleaner save.
export function gradeRun(ch: Challenge, success: boolean, inkUsed: number, impactKmh: number, stopZ: number, reason: string, streak: number): Omit<Result, 'newBest'> {
  if (!success) return { success, grade: 'MISS', score: 0, inkUsed, impactSpeed: impactKmh, stopZ, reason }
  const frac = Math.min(1, inkUsed / ch.ink)
  const grade: Result['grade'] = frac <= 0.35 ? 'PERFECT!' : frac <= 0.6 ? 'GREAT' : 'GOOD'
  const mult = ch.id === 'first-flight' ? 1 : ch.id === 'hot-lap' ? 1.5 : 2
  const base = 500 + Math.round(500 * (1 - frac))
  const streakBonus = Math.min(streak, 5) * 100
  return { success, grade, score: Math.round((base + streakBonus) * mult), inkUsed, impactSpeed: impactKmh, stopZ, reason }
}

export const GRADE_COLORS: Record<Result['grade'], string> = {
  'PERFECT!': '#8cf03c',
  GREAT: '#5fd3ff',
  GOOD: '#ffd23b',
  MISS: '#ff3b6b',
}
