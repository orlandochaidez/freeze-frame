// All static colliders for Level 1 (Rapier via @react-three/rapier).
import { RigidBody, CuboidCollider, TrimeshCollider, CylinderCollider } from '@react-three/rapier'
import { useMemo } from 'react'
import { LAUNCH_COLLIDERS, WORLD_COLLIDERS, rampTrimesh, ROAD, RAMP, PLAZA } from './level1'
import { Building, buildingHalf, CHURCH, CLOCK_TOWER, FOUNTAIN } from './town/townData'

export function LevelColliders({ buildings }: { buildings: Building[] }) {
  const tm = useMemo(rampTrimesh, [])
  const piers = useMemo(() => {
    const len = ROAD.zStart - RAMP.zStart
    const pitch = 11
    const n = Math.floor(len / pitch)
    const start = RAMP.zStart + (len - n * pitch) / 2
    const out: number[] = []
    for (let i = 0; i <= n; i++) out.push(start + pitch * i)
    return out
  }, [])
  const zMid = (ROAD.zStart + ROAD.zEnd) / 2
  const zLen = ROAD.zStart - ROAD.zEnd
  return (
    <RigidBody type="fixed" colliders={false}>
      {[...LAUNCH_COLLIDERS, ...WORLD_COLLIDERS].map((c, i) => (
        <CuboidCollider key={'c' + i} args={c.half} position={c.pos} friction={0.9} />
      ))}
      <TrimeshCollider args={[tm.vertices, tm.indices]} friction={0.9} />
      {/* raised sidewalks on the viaduct */}
      <CuboidCollider args={[0.5, 0.075, zLen / 2]} position={[-4, ROAD.y + 0.075, zMid]} />
      <CuboidCollider args={[0.5, 0.075, zLen / 2]} position={[4, ROAD.y + 0.075, zMid]} />
      {/* viaduct piers + arch spandrels */}
      {piers.map((z, i) => (
        <CuboidCollider key={'p' + i} args={[ROAD.halfWidth + 0.5, 4.2, 1.6]} position={[0, 4.2, z]} />
      ))}
      <CuboidCollider args={[ROAD.halfWidth + 0.5, 1.2, zLen / 2]} position={[0, ROAD.y - 2.4, zMid]} />
      {buildings.map((b, i) => {
        const h = buildingHalf(b)
        return <CuboidCollider key={'b' + i} args={h} position={[b.cx, h[1], b.cz]} friction={0.6} />
      })}
      {/* church + towers */}
      <CuboidCollider args={[CHURCH.w / 2, CHURCH.h / 2 + 2, CHURCH.len / 2]} position={[CHURCH.x, CHURCH.h / 2 + 2, CHURCH.z]} />
      <CuboidCollider
        args={[CHURCH.towerW / 2, CHURCH.towerH / 2, CHURCH.towerW / 2]}
        position={[CHURCH.x + CHURCH.towerX, CHURCH.towerH / 2, CHURCH.z + CHURCH.len / 2 - 3]}
      />
      <CuboidCollider args={[CLOCK_TOWER.w / 2 + 0.15, CLOCK_TOWER.h / 2, CLOCK_TOWER.w / 2 + 0.15]} position={[CLOCK_TOWER.x, CLOCK_TOWER.h / 2, CLOCK_TOWER.z]} />
      <CylinderCollider args={[0.4, FOUNTAIN.r + 0.1]} position={[FOUNTAIN.x, 0.4, FOUNTAIN.z]} />
      <CylinderCollider args={[1.1, 0.5]} position={[FOUNTAIN.x, 1.1, FOUNTAIN.z]} />
      {/* plaza retaining walls */}
      <CuboidCollider args={[0.4, 0.7, 25]} position={[-(PLAZA.halfWidth - 0.6), 0.7, PLAZA.zStart - 30]} />
      <CuboidCollider args={[0.4, 0.7, 25]} position={[PLAZA.halfWidth - 0.6, 0.7, PLAZA.zStart - 30]} />
    </RigidBody>
  )
}
