// Sky (Poly Haven HDRI, CC0), image-based lighting, sun with a shadow
// frustum that follows the action, and atmospheric fog.
import * as THREE from 'three'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, useLoader } from '@react-three/fiber'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { assetUrl } from '../assets/materials'
import { rt } from '../game/runtime'
import { useGame, Quality } from '../game/store'

// Sun direction measured from the HDRI (azimuth/elevation of the sun disc),
// then the whole sky is rotated so the sun sits behind the drawing camera.
const SKY_ROT_Y = -1.43
const SUN_ELEV = 46 * (Math.PI / 180)
const SUN_AZ = 32 * (Math.PI / 180) // atan2(z, x) in the unrotated equirect

export function sunDirection() {
  const d = new THREE.Vector3(Math.cos(SUN_ELEV) * Math.cos(SUN_AZ), Math.sin(SUN_ELEV), Math.cos(SUN_ELEV) * Math.sin(SUN_AZ))
  // three applies backgroundRotation to the lookup direction; the visible
  // sun therefore moves by the inverse rotation
  d.applyAxisAngle(new THREE.Vector3(0, 1, 0), -SKY_ROT_Y)
  return d.normalize()
}

export function SkyAndLight({ quality }: { quality: Quality }) {
  const { scene, gl } = useThree()
  const bg = useLoader(THREE.TextureLoader, assetUrl('sky/sky_bg.jpg'))
  const hdr = useLoader(RGBELoader, assetUrl('sky/sky_env.hdr'))
  const sun = useRef<THREE.DirectionalLight>(null!)
  const target = useMemo(() => new THREE.Object3D(), [])
  const dir = useMemo(sunDirection, [])

  useEffect(() => {
    bg.mapping = THREE.EquirectangularReflectionMapping
    bg.colorSpace = THREE.SRGBColorSpace
    bg.anisotropy = 4
    hdr.mapping = THREE.EquirectangularReflectionMapping
    scene.background = bg
    scene.environment = hdr
    scene.backgroundRotation.set(0, SKY_ROT_Y, 0)
    scene.environmentRotation.set(0, SKY_ROT_Y, 0)
    scene.backgroundIntensity = 1.0
    scene.environmentIntensity = 0.85
    scene.fog = new THREE.Fog('#bcd0e4', 160, 1300)
    return () => {
      scene.background = null
      scene.environment = null
      scene.fog = null
    }
  }, [bg, hdr, scene])

  // shadow quality per preset
  useEffect(() => {
    const l = sun.current
    const size = quality === 'high' ? 2048 : quality === 'medium' ? 1536 : 1024
    l.castShadow = true
    l.shadow.mapSize.set(size, size)
    const ext = quality === 'low' ? 60 : 70
    const c = l.shadow.camera as THREE.OrthographicCamera
    c.left = -ext
    c.right = ext
    c.top = ext
    c.bottom = -ext
    c.near = 1
    c.far = 400
    c.updateProjectionMatrix()
    l.shadow.bias = -0.0004
    l.shadow.normalBias = 0.04
    if (l.shadow.map) {
      l.shadow.map.dispose()
      ;(l.shadow as any).map = null
    }
    gl.shadowMap.type = quality === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
    gl.shadowMap.needsUpdate = true
  }, [quality, gl])

  const focus = useMemo(() => new THREE.Vector3(), [])
  useFrame((state) => {
    // shadow frustum follows the camera's focus area, snapped to texels to avoid shimmer
    const phase = useGame.getState().phase
    const cam = state.camera
    if (phase === 'menu') focus.set(0, 8, -70)
    else if (phase === 'draw' || phase === 'prepare') focus.set(0, 10, -80)
    else focus.copy(rt.visPos)
    // bias toward what the camera looks at
    const fwd = new THREE.Vector3()
    cam.getWorldDirection(fwd)
    focus.addScaledVector(fwd, 12)
    const l = sun.current
    const ext = (l.shadow.camera as THREE.OrthographicCamera).right
    const texel = (ext * 2) / l.shadow.mapSize.x
    const fx = Math.round(focus.x / texel) * texel
    const fz = Math.round(focus.z / texel) * texel
    target.position.set(fx, 0, fz)
    l.position.set(fx + dir.x * 180, dir.y * 180, fz + dir.z * 180)
    target.updateMatrixWorld()
  })

  return (
    <>
      <primitive object={target} />
      <directionalLight ref={sun} target={target} color="#fff1dc" intensity={3.1} />
      <hemisphereLight args={['#cfe3ff', '#8a7a62', 0.35]} />
    </>
  )
}
