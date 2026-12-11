// All challenges run on Level 1; they change launch speed, wind (steady and
// gusting), gravity in the air, how much of the predicted arc you are shown,
// how much barrier "ink" you get and how many pieces you may place.
import type { LaunchParams } from '../physics/autopilot'
import { BARRIER } from '../levels/level1'

export type Challenge = {
  id: string
  name: string
  blurb: string
  targetSpeed: number // m/s at the ramp lip
  windX: number // m/s^2 crosswind while airborne (+ = to the right, - = to the left)
  previewFraction: number // 0..1 of the predicted flight arc shown
  ink: number // metres of barrier you may draw
  mult: number // score multiplier
  gust?: { amp: number; period: number } // wind swings +/- amp (m/s^2) every `period` seconds
  gravity?: number // gravity while airborne (m/s^2); Earth is 9.81
  maxSegments?: number // cap on barrier pieces (default BARRIER.maxSegments)
  tag?: string // short label for the special rule, shown in the menu
}

export const CHALLENGES: Challenge[] = [
  {
    id: 'first-flight',
    name: 'First Flight',
    blurb: 'A clean launch at 67 mph. Follow the arc and stop it before the finish line.',
    targetSpeed: 29.8,
    windX: 0,
    previewFraction: 1,
    ink: 16,
    mult: 1,
  },
  {
    id: 'hot-lap',
    name: 'Hot Lap',
    blurb: 'Faster launch at 84 mph and only 33 ft of barrier. The car hits harder and flies higher.',
    targetSpeed: 37.6,
    windX: 0,
    previewFraction: 0.55,
    ink: 10,
    mult: 1.5,
  },
  {
    id: 'crosswind',
    name: 'Crosswind',
    blurb: 'A gust off the sea pushes the car sideways in the air. You only see where it starts.',
    targetSpeed: 33.6,
    windX: 5.5,
    previewFraction: 0.18,
    ink: 12,
    mult: 2,
  },
  {
    id: 'offshore',
    name: 'Offshore',
    blurb: 'The wind turns around and blows off the hills. Same trick, mirrored: the car drifts left.',
    targetSpeed: 31.5,
    windX: -6.5,
    previewFraction: 0.3,
    ink: 11,
    mult: 2.5,
    tag: 'Wind ←',
  },
  {
    id: 'moon-jump',
    name: 'Moon Jump',
    blurb: 'Gravity drops below half once the wheels leave the ramp. Slow launch, long float, soft landing.',
    targetSpeed: 19,
    windX: 0,
    previewFraction: 0.45,
    ink: 12,
    mult: 3,
    gravity: 4,
    tag: 'Low gravity',
  },
  {
    id: 'scrap-metal',
    name: 'Scrap Metal',
    blurb: 'The yard only has three steel beams left. Make every piece count at 78 mph.',
    targetSpeed: 35,
    windX: 0,
    previewFraction: 0.4,
    ink: 10,
    mult: 3.5,
    maxSegments: 3,
    tag: '3 pieces',
  },
  {
    id: 'gusty-harbor',
    name: 'Gusty Harbor',
    blurb: 'The wind can’t make up its mind. It swings left and right while the car is airborne.',
    targetSpeed: 33,
    windX: 0,
    previewFraction: 0.15,
    ink: 10,
    mult: 4,
    gust: { amp: 9, period: 1.6 },
    tag: 'Gusts',
  },
  {
    id: 'redline',
    name: 'Redline',
    blurb: 'Pinned at 94 mph. It arrives high and fast, and you get 26 ft of barrier to catch it.',
    targetSpeed: 42,
    windX: 0,
    previewFraction: 0.25,
    ink: 8,
    mult: 5,
    tag: 'Top speed',
  },
  {
    id: 'mistral',
    name: 'Mistral',
    blurb: 'A hard wind from the left that gusts on top. Six pieces of barrier, almost no preview.',
    targetSpeed: 37,
    windX: 8,
    previewFraction: 0.1,
    ink: 9,
    mult: 6,
    gust: { amp: 4, period: 1.2 },
    maxSegments: 6,
    tag: 'Gusts · 6 pieces',
  },
  {
    id: 'zero-g-storm',
    name: 'Zero-G Storm',
    blurb: 'The finale: low gravity, a swinging gale and five pieces. Read the start of the arc and commit.',
    targetSpeed: 30,
    windX: -4,
    previewFraction: 0.08,
    ink: 9,
    mult: 8,
    gravity: 4.5,
    gust: { amp: 6, period: 2 },
    maxSegments: 5,
    tag: 'Low gravity · Gusts · 5 pieces',
  },
]

export function challengeById(id: string) {
  return CHALLENGES.find((c) => c.id === id) ?? CHALLENGES[0]
}

/** What the autopilot and the predictor need from a challenge. */
export function launchParams(ch: Challenge): LaunchParams {
  return { targetSpeed: ch.targetSpeed, windX: ch.windX, gustAmp: ch.gust?.amp, gustPeriod: ch.gust?.period, gravity: ch.gravity }
}

export function segmentCap(ch: Challenge) {
  return ch.maxSegments ?? BARRIER.maxSegments
}

// Display units ("freedom units"). Physics stays metric internally.
export const MPH_PER_MS = 2.23694
export const FT_PER_M = 3.28084
export const kmhToMph = (k: number) => Math.round(k * 0.621371)
export const mToFt = (m: number) => m * FT_PER_M
