// Pooled impact particles (sparks + debris + dust) and tire marks.
import * as THREE from 'three'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { onFx, rt } from '../game/runtime'
import { CAR_SPEC } from '../physics/vehicleSim'
import { useGame } from '../game/store'

type P = { alive: boolean; pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; size: number; kind: 0 | 1 | 2 }

const N = 260
const dummy = new THREE.Object3D()

export function Particles({ enabled }: { enabled: boolean }) {
  const pool = useMemo<P[]>(() => Array.from({ length: N }, () => ({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1, size: 1, kind: 0 })), [])
  const sparks = useRef<THREE.InstancedMesh>(null!)
  const debris = useRef<THREE.InstancedMesh>(null!)
  const dust = useRef<THREE.InstancedMesh>(null!)
  const mats = useMemo(
    () => ({
      spark: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.8), toneMapped: false }),
      debris: new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.6, metalness: 0.5 }),
      dust: new THREE.MeshStandardMaterial({ color: '#c9bfb0', roughness: 1, transparent: true, opacity: 0.3, depthWrite: false }),
    }),
    [],
  )

  useEffect(
    () =>
      onFx((e) => {
        if (!enabled || e.type !== 'impact') return
        const s = Math.min(1, e.strength / 20)
        const spawn = (kind: 0 | 1 | 2, count: number) => {
          for (let i = 0; i < count; i++) {
            const p = pool.find((q) => !q.alive)
            if (!p) return
            p.alive = true
            p.kind = kind
            p.pos.copy(e.pos).add(new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.3) * 0.8, (Math.random() - 0.5) * 1.5))
            const sp = kind === 0 ? 6 + Math.random() * 14 * s : kind === 1 ? 2 + Math.random() * 6 * s : 0.6 + Math.random() * 1.5
            p.vel.set(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(sp)
            p.vel.addScaledVector(rt.visVel, kind === 2 ? 0.05 : 0.15)
            p.max = p.life = kind === 0 ? 0.35 + Math.random() * 0.5 : kind === 1 ? 1.5 + Math.random() : 1.2 + Math.random() * 1.2
            p.size = kind === 0 ? 1 : kind === 1 ? 0.6 + Math.random() * 0.8 : 0.7 + Math.random() * 0.8
          }
        }
        spawn(0, Math.round(10 + 40 * s))
        if (e.barrier || s > 0.5) spawn(1, Math.round(4 + 10 * s))
        spawn(2, Math.round(2 + 5 * s))
      }),
    [pool, enabled],
  )

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05) * (useGame.getState().phase === 'replay' ? 0.35 : rt.timeScale)
    const counts = [0, 0, 0]
    const meshes = [sparks.current, debris.current, dust.current]
    for (const p of pool) {
      if (!p.alive) continue
      p.life -= dt
      if (p.life <= 0) {
        p.alive = false
        continue
      }
      const g = p.kind === 2 ? -0.3 : 9.81
      p.vel.y -= g * dt
      if (p.kind === 2) p.vel.multiplyScalar(1 - dt * 1.5)
      p.pos.addScaledVector(p.vel, dt)
      if (p.pos.y < 0.03) {
        p.pos.y = 0.03
        p.vel.y *= -0.3
        p.vel.x *= 0.6
        p.vel.z *= 0.6
      }
      const k = p.life / p.max
      dummy.position.copy(p.pos)
      if (p.kind === 0) {
        // stretch sparks along their velocity
        const v = p.vel.length()
        dummy.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z)
        dummy.scale.set(0.03, 0.03, 0.05 + v * 0.025 * k)
      } else if (p.kind === 1) {
        dummy.rotation.set(p.life * 7, p.life * 5, 0)
        dummy.scale.setScalar(0.12 * p.size)
      } else {
        dummy.scale.setScalar(p.size * (0.25 + (1 - k) * 0.75) * 0.75)
      }
      dummy.updateMatrix()
      const m = meshes[p.kind]
      m.setMatrixAt(counts[p.kind]++, dummy.matrix)
    }
    meshes.forEach((m, i) => {
      m.count = counts[i]
      m.instanceMatrix.needsUpdate = true
    })
  })

  return (
    <group>
      <instancedMesh ref={sparks} args={[undefined, mats.spark, N]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={debris} args={[undefined, mats.debris, N]} frustumCulled={false} castShadow>
        <tetrahedronGeometry args={[1, 0]} />
      </instancedMesh>
      <instancedMesh ref={dust} args={[undefined, mats.dust, N]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
      </instancedMesh>
    </group>
  )
}

const MAX_MARKS = 600
export function TireMarks() {
  const mesh = useRef<THREE.InstancedMesh>(null!)
  const st = useRef({ i: 0, last: [null, null, null, null] as (THREE.Vector3 | null)[], count: 0 })
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#0c0c0c', transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useEffect(
    () =>
      useGame.subscribe((s, p) => {
        if (s.phase !== p.phase && (s.phase === 'launch' || s.phase === 'prepare' || s.phase === 'menu')) {
          st.current.count = 0
          st.current.i = 0
          st.current.last = [null, null, null, null]
          if (mesh.current) mesh.current.count = 0
        }
      }),
    [],
  )

  useFrame(() => {
    const car = rt.car
    if (!car || useGame.getState().phase === 'replay') return
    const sliding = rt.slip > 3 || (car.controls.brake > 0.5 && car.speed() > 4) || (car.controls.handbrake && car.speed() > 3)
    for (let w = 0; w < 4; w++) {
      const wc = car.controller.wheelIsInContact(w)
      const cp = wc ? car.controller.wheelContactPoint(w) : null
      if (!sliding || !cp) {
        st.current.last[w] = null
        continue
      }
      const cur = new THREE.Vector3(cp.x, cp.y + 0.015, cp.z)
      const last = st.current.last[w]
      if (last) {
        const d = cur.distanceTo(last)
        if (d > 0.25) {
          tmp.copy(cur).add(last).multiplyScalar(0.5)
          dummy.position.copy(tmp)
          dummy.lookAt(cur)
          dummy.scale.set(CAR_SPEC.wheelWidth * 0.9, 1, d)
          dummy.updateMatrix()
          mesh.current.setMatrixAt(st.current.i, dummy.matrix)
          st.current.i = (st.current.i + 1) % MAX_MARKS
          st.current.count = Math.min(MAX_MARKS, st.current.count + 1)
          mesh.current.count = st.current.count
          mesh.current.instanceMatrix.needsUpdate = true
          st.current.last[w] = cur
        }
      } else st.current.last[w] = cur
    }
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, mat, MAX_MARKS]} frustumCulled={false} count={0}>
      <boxGeometry args={[1, 0.005, 1]} />
    </instancedMesh>
  )
}
