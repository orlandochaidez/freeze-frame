// Grabs a frame shortly after the first big impact (or at a miss) for the share card.
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { onFx, rt } from '../game/runtime'
import { useGame } from '../game/store'
import { snapshot } from '../game/share'

export function Snapshot() {
  const { gl, scene, camera } = useThree()
  rt.renderer = gl
  useEffect(() => {
    const grab = () => {
      try {
        gl.render(scene, camera)
        snapshot.url = gl.domElement.toDataURL('image/jpeg', 0.85)
      } catch {
        /* ignore */
      }
    }
    let armed = true
    const offFx = onFx((e) => {
      if (e.type === 'impact' && e.barrier && armed) {
        armed = false
        setTimeout(grab, 180)
      }
    })
    const offStore = useGame.subscribe((s, p) => {
      if (s.phase === 'launch' && p.phase !== 'launch') {
        armed = true
        snapshot.url = ''
      }
      if (s.phase === 'result' && p.phase !== 'result' && !snapshot.url) setTimeout(grab, 30)
    })
    return () => {
      offFx()
      offStore()
    }
  }, [gl, scene, camera])
  return null
}
