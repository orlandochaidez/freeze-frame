// Build plane: visual panel + pointer (mouse / touch / pen) drawing.
// Pointer rays are intersected with the mathematical plane z = BUILD_PLANE.z
// and samples outside its bounds are rejected, so drawing is confined to it.
import * as THREE from 'three'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { useGame } from '../game/store'
import { segmentCap } from '../game/challenges'
import { rt } from '../game/runtime'
import { BUILD_PLANE } from '../levels/level1'
import { P2, insidePlane, buildStroke, chainLength } from './barrierBuild'
import { audio } from '../effects/audio'

const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -BUILD_PLANE.z)
const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()
const hit = new THREE.Vector3()

function gridMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 1 }, uTime: { value: 0 }, uSize: { value: new THREE.Vector2(BUILD_PLANE.xMax - BUILD_PLANE.xMin, BUILD_PLANE.yMax - BUILD_PLANE.yMin) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uOpacity; uniform float uTime; uniform vec2 uSize; varying vec2 vUv;
      void main(){
        vec2 p = vUv*uSize;
        vec2 g = abs(fract(p-0.5)-0.5)/fwidth(p);
        float line = 1.0-min(min(g.x,g.y),1.0);
        vec2 e = min(vUv, 1.0-vUv)*uSize;
        float edge = 1.0-smoothstep(0.0,0.35,min(e.x,e.y));
        float scan = smoothstep(0.0,0.04,abs(fract(vUv.y*0.5 - uTime*0.12)-0.5)) ;
        vec3 lime = vec3(0.55,0.94,0.24);
        float a = 0.05 + line*0.16 + edge*0.75;
        a *= mix(0.75,1.0,scan);
        gl_FragColor = vec4(mix(lime*0.9, lime*1.6, edge), a*uOpacity);
      }`,
  })
}

export function DrawPlane() {
  const { gl, camera } = useThree()
  const phase = useGame((s) => s.phase)
  const camMode = useGame((s) => s.cameraMode)
  const mat = useMemo(gridMaterial, [])
  const [live, setLive] = useState<P2[]>([])
  const drawing = useRef(false)
  const raw = useRef<P2[]>([])
  const opacity = useRef(0)

  useEffect(() => {
    const el = gl.domElement
    const toPlane = (e: PointerEvent): P2 | null => {
      const r = el.getBoundingClientRect()
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      if (!ray.ray.intersectPlane(plane, hit)) return null
      const p: P2 = [hit.x, hit.y]
      return insidePlane(p) ? p : null
    }
    const canDraw = () => {
      const s = useGame.getState()
      return s.phase === 'draw' && s.cameraMode !== 'free' && !s.settingsOpen
    }
    const inkLeft = () => {
      const s = useGame.getState()
      return s.challenge().ink - s.inkUsed
    }
    const down = (e: PointerEvent) => {
      if (!canDraw() || (e.pointerType === 'mouse' && e.button !== 0)) return
      const p = toPlane(e)
      if (!p) return
      if (inkLeft() <= 0.3 || useGame.getState().segmentCount >= segmentCap(useGame.getState().challenge())) {
        useGame.getState().showToast('Out of barrier', 'Clear it to redraw', '#ff3b6b')
        return
      }
      audio.unlock()
      drawing.current = true
      raw.current = [p]
      el.setPointerCapture?.(e.pointerId)
      setLive([p])
      e.preventDefault()
    }
    const move = (e: PointerEvent) => {
      if (!drawing.current) return
      const p = toPlane(e)
      if (!p) return // outside the plane: ignore (drawing is confined to it)
      const last = raw.current[raw.current.length - 1]
      const d = Math.hypot(p[0] - last[0], p[1] - last[1])
      if (d < 0.12) return
      if (chainLength(raw.current) + d > inkLeft() + 0.6) return
      raw.current.push(p)
      setLive(raw.current.slice())
    }
    const up = () => {
      if (!drawing.current) return
      drawing.current = false
      const s = useGame.getState()
      const stroke = buildStroke(raw.current, s.challenge().ink - s.inkUsed, segmentCap(s.challenge()) - s.segmentCount)
      raw.current = []
      setLive([])
      if (!stroke) return
      const len = chainLength(stroke.points)
      s.setStrokes([...s.strokes, stroke], Math.min(s.challenge().ink, s.inkUsed + len), s.segmentCount + stroke.points.length - 1)
      audio.build()
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [gl, camera])

  useFrame((state, dt) => {
    const target = phase === 'draw' && camMode !== 'free' ? 1 : phase === 'prepare' ? 0.8 : phase === 'launch' || phase === 'flight' ? 0.05 : 0
    opacity.current += (target - opacity.current) * (1 - Math.exp(-dt * 4))
    mat.uniforms.uOpacity.value = opacity.current
    mat.uniforms.uTime.value = state.clock.elapsedTime
  })

  const W = BUILD_PLANE.xMax - BUILD_PLANE.xMin
  const H = BUILD_PLANE.yMax - BUILD_PLANE.yMin
  const cx = (BUILD_PLANE.xMax + BUILD_PLANE.xMin) / 2
  const cy = (BUILD_PLANE.yMax + BUILD_PLANE.yMin) / 2
  const z = BUILD_PLANE.z
  return (
    <group>
      <mesh position={[cx, cy, z]} material={mat} renderOrder={5}>
        <planeGeometry args={[W, H]} />
      </mesh>
      {live.length > 1 && <Line points={live.map((p) => [p[0], p[1], z - 0.05] as [number, number, number])} color="#ff2d86" lineWidth={6} toneMapped={false} />}
    </group>
  )
}
