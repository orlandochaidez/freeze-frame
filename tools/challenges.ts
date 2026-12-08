import RAPIER from '@dimforge/rapier3d-compat'
import { predictFlight } from '../src/physics/predict'
import { CHALLENGES } from '../src/game/challenges'
await RAPIER.init()
for (const c of CHALLENGES) {
  const p = predictFlight(RAPIER, { targetSpeed: c.targetSpeed, windX: c.windX })
  const idx = p.points.findIndex((q) => q[2] < -86)
  const shown = Math.floor(p.points.length * c.previewFraction)
  console.log(c.id, 'launch km/h', (p.launchSpeed * 3.6).toFixed(0), 'plane', p.planeHit?.map((v) => v.toFixed(2)).join(','), 'crossIdx', idx, 'shown', shown, 'ghostVisible', idx > 0 && idx < shown, 'landing', p.landing?.map((v) => v.toFixed(1)).join(','))
}
