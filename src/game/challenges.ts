// The three challenges all run on Level 1; they change launch speed, wind,
// how much of the predicted arc you are shown, and how much barrier "ink" you get.
export type Challenge = {
  id: string
  name: string
  blurb: string
  targetSpeed: number // m/s at the ramp lip
  windX: number // m/s^2 crosswind while airborne (+ = to the right)
  previewFraction: number // 0..1 of the predicted flight arc shown
  ink: number // metres of barrier you may draw
}

export const CHALLENGES: Challenge[] = [
  {
    id: 'first-flight',
    name: 'First Flight',
    blurb: 'A clean launch at 107 km/h. Follow the arc and stop it before the finish line.',
    targetSpeed: 29.8,
    windX: 0,
    previewFraction: 1,
    ink: 16,
  },
  {
    id: 'hot-lap',
    name: 'Hot Lap',
    blurb: 'Faster launch at 135 km/h and only 10 m of barrier. The car hits harder and flies higher.',
    targetSpeed: 37.6,
    windX: 0,
    previewFraction: 0.55,
    ink: 10,
  },
  {
    id: 'crosswind',
    name: 'Crosswind',
    blurb: 'A gust off the sea pushes the car sideways in the air. You only see where it starts.',
    targetSpeed: 33.6,
    windX: 5.5,
    previewFraction: 0.18,
    ink: 12,
  },
]

export function challengeById(id: string) {
  return CHALLENGES.find((c) => c.id === id) ?? CHALLENGES[0]
}
