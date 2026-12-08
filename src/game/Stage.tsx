// The 3D side of the game: places the flying object on its path every frame,
// renders silhouette masks (target outline + live freeze) and runs the
// fixed street camera, the freeze-frame orbit and the crash shake.
import * as THREE from 'three'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { buildObjects, Kind, ObjDef } from './objects'
import { G, hooks, update, Round, Z0, FREEZE_HOLD, freeze, startGame, toMenu, stepZ } from './engine'
import type { TownMaterials } from '../assets/materials'
import { sfx } from './audio'
import { useUI } from './store'

// Camera on the plaza, looking back up the street towards the viaduct.
export const HOME = { pos: new THREE.Vector3(0, 2.6, -152), look: new THREE.Vector3(0, 6.2, -60) }
export const shadowFocus = new THREE.Vector3(0, 0, -130)
const FREEZE_SHOW = 0.5 // seconds the frozen frame holds before the orbit shot
const SCORE_W = 256

const homeQuat = new THREE.Quaternion()
const basis = { right: new THREE.Vector3(), up: new THREE.Vector3(), fwd: new THREE.Vector3() }
{
  const m = new THREE.Matrix4().lookAt(HOME.pos, HOME.look, new THREE.Vector3(0, 1, 0))
  homeQuat.setFromRotationMatrix(m)
  basis.right.set(1, 0, 0).applyQuaternion(homeQuat)
  basis.up.set(0, 1, 0).applyQuaternion(homeQuat)
  basis.fwd.set(0, 0, -1).applyQuaternion(homeQuat)
}

const proj = { tanV: Math.tan((50 * Math.PI) / 360), aspect: 1, W: 1, H: 1 }

const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _v = new THREE.Vector3()

/** World pose of a round's object at depth z (the original game's z). */
export function poseAt(v: Round, z: number, t: number, obj: THREE.Object3D) {
  const k = (z - 1) / (Z0 - 1)
  const near = 0.1 + 0.9 * Math.min(1, Math.abs(z - 1) / 1.5)
  const D = z * v.dist
  const tx = v.tgt.x * v.dist * proj.tanV * proj.aspect
  const ty = v.tgt.y * v.dist * proj.tanV
  let lx = tx + (v.start.x - tx) * k
  let ly = ty + (v.start.y - ty) * k
  const wobW = v.wob * near * v.size * Math.min(1, z)
  lx += Math.sin(t * v.wobF + v.wobP) * wobW
  ly += Math.cos(t * v.wobF * 1.3 + v.wobP) * wobW * 0.7
  obj.position.copy(HOME.pos).addScaledVector(basis.fwd, D).addScaledVector(basis.right, lx).addScaledVector(basis.up, ly)
  // orientation: camera frame * pose at target * tumble (scaled by distance from the target) * wobble roll
  const dz = z - 1
  const rw = Math.sin(t * v.rotF + v.rotP) * v.rot * near
  _e.set(v.spin.x * dz, v.spin.y * dz, v.spin.z * dz + rw, 'XYZ')
  _q.setFromEuler(_e)
  obj.quaternion.copy(homeQuat).multiply(_q).multiply(v.base)
  if (v.roll) {
    _q.setFromAxisAngle(_v.set(0, 1, 0), v.roll * dz)
    obj.quaternion.multiply(_q)
  }
  obj.updateMatrixWorld(true)
}

function demoRound(): Round {
  return {
    n: 0,
    kind: 'sport',
    boss: false,
    z: 1,
    speed: 0,
    dist: 1,
    sizeJit: 1,
    size: 1,
    tgt: { x: 0, y: 0.2 },
    start: { x: 0, y: -2 },
    wob: 0,
    wobF: 1,
    wobP: 0,
    rot: 0,
    rotF: 1,
    rotP: 0,
    spin: new THREE.Vector3(0, 0.25, 0),
    base: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.55, 0, 'YXZ')),
    fake: false,
    fakeZ: 0,
    fakeDone: true,
    fakeT: 0,
    t: 0,
    roll: 0,
  }
}

export function Stage({ mats }: { mats: TownMaterials }) {
  const { gl, scene, camera, size } = useThree()
  const cam = camera as THREE.PerspectiveCamera
  const defs = useMemo(() => buildObjects(mats), []) // eslint-disable-line react-hooks/exhaustive-deps
  const root = useRef<THREE.Group>(null!)
  const demo = useMemo(demoRound, [])
  const st = useRef({
    shownKind: '' as Kind | '',
    outlineFor: null as Round | null,
    targetMask: null as Uint8Array | null,
    sizeKey: '',
    fall: null as null | { vel: THREE.Vector3; ang: THREE.Vector3; bounced: number },
    pivot: new THREE.Vector3(),
    shake: 0,
    orbitSign: 1,
    lastPhase: '',
  })

  const res = useMemo(() => {
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
    const small = new THREE.WebGLRenderTarget(SCORE_W, SCORE_W, { depthBuffer: true })
    const big = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: true })
    return { white, small, big }
  }, [])

  hooks.defs = defs

  const current = (): Round | null => (G.mode === 'menu' ? demo : G.v)
  const objOf = (v: Round): ObjDef => defs[v.kind]

  function setHomeCamera() {
    cam.position.copy(HOME.pos)
    cam.quaternion.copy(homeQuat)
    cam.updateMatrixWorld(true)
  }

  function updateProjection() {
    const W = size.width
    const H = size.height
    const aspect = W / Math.max(1, H)
    cam.fov = aspect < 0.8 ? 62 : 50
    cam.aspect = aspect
    cam.updateProjectionMatrix()
    proj.tanV = Math.tan((cam.fov * Math.PI) / 360)
    proj.aspect = aspect
    proj.W = W
    proj.H = H
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const bw = Math.round(Math.min(W * dpr, 1400))
    res.big.setSize(bw, Math.round((bw * H) / W))
    res.small.setSize(SCORE_W, Math.round((SCORE_W * H) / W))
  }

  /** Render the object alone (layer 1) as a white silhouette into rt; returns RGBA pixels. */
  function renderMask(rt: THREE.WebGLRenderTarget) {
    const prev = {
      bg: scene.background,
      fog: scene.fog,
      ov: scene.overrideMaterial,
      mask: cam.layers.mask,
      auto: gl.shadowMap.autoUpdate,
      rt: gl.getRenderTarget(),
      clear: gl.getClearColor(new THREE.Color()),
      alpha: gl.getClearAlpha(),
    }
    scene.background = null
    scene.fog = null
    scene.overrideMaterial = res.white
    cam.layers.set(1)
    gl.shadowMap.autoUpdate = false
    gl.setRenderTarget(rt)
    gl.setClearColor(0x000000, 0)
    gl.clear(true, true, false)
    gl.render(scene, cam)
    const px = new Uint8Array(rt.width * rt.height * 4)
    gl.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, px)
    gl.setRenderTarget(prev.rt)
    gl.setClearColor(prev.clear, prev.alpha)
    scene.background = prev.bg
    scene.fog = prev.fog
    scene.overrideMaterial = prev.ov
    cam.layers.mask = prev.mask
    gl.shadowMap.autoUpdate = prev.auto
    return px
  }

  function showKind(k: Kind | '') {
    if (st.current.shownKind === k) return
    for (const d of Object.values(defs)) d.group.visible = d.kind === k
    st.current.shownKind = k
  }

  /** Resolve the round's world scale, then render its target silhouette and the red outline. */
  function prepareRound(v: Round) {
    const def = objOf(v)
    if (v.n > 0) {
      v.size = Math.max(def.size.x, def.size.y, def.size.z * 0.6)
      const px = Math.min(proj.W * 0.62, proj.H * 0.42) * v.sizeJit
      const focal = proj.H / 2 / proj.tanV
      v.dist = (v.size * focal) / px
      // start low on the street (or on the viaduct deck / in the sky when far away)
      const D0 = Z0 * v.dist
      const startZ = HOME.pos.z + basis.fwd.z * D0
      const half = def.size.y / 2
      const wantY = v.boss ? 45 : startZ > -58 && startZ < 95 ? 10 + half + 0.2 : half + 0.3
      v.start.y = (wantY - HOME.pos.y - basis.fwd.y * D0) / basis.up.y
    } else {
      // menu demo: sports car parked in its outline
      v.size = Math.max(def.size.x, def.size.y, def.size.z * 0.6)
      const px = Math.min(proj.W * 0.62, proj.H * 0.42)
      v.dist = (v.size * (proj.H / 2 / proj.tanV)) / px
    }
    showKind(v.kind)
    setHomeCamera()
    poseAt(v, 1, v.t, def.group)
    const small = renderMask(res.small)
    st.current.targetMask = small
    drawOutline(renderMask(res.big), res.big.width, res.big.height)
    st.current.outlineFor = v
    poseAt(v, v.z, v.t, def.group)
  }

  function iouNow() {
    const tm = st.current.targetMask
    if (!tm) return 0
    setHomeCamera()
    const live = renderMask(res.small)
    let inter = 0
    let uni = 0
    for (let i = 0; i < live.length; i += 4) {
      const a = tm[i] > 127
      const b = live[i] > 127
      if (a || b) {
        uni++
        if (a && b) inter++
      }
    }
    return uni ? inter / uni : 0
  }

  function drawOutline(px: Uint8Array, w: number, h: number) {
    const out = document.getElementById('ff-outline') as HTMLCanvasElement | null
    if (!out) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = proj.W
    const H = proj.H
    out.width = Math.round(W * dpr)
    out.height = Math.round(H * dpr)
    // mask as a red image (flip rows: GL is bottom-up)
    const mk = document.createElement('canvas')
    mk.width = w
    mk.height = h
    const mg = mk.getContext('2d')!
    const img = mg.createImageData(w, h)
    for (let y = 0; y < h; y++) {
      const src = (h - 1 - y) * w * 4
      const dst = y * w * 4
      for (let x = 0; x < w * 4; x += 4) {
        if (px[src + x] > 127) {
          img.data[dst + x] = 255
          img.data[dst + x + 1] = 32
          img.data[dst + x + 2] = 32
          img.data[dst + x + 3] = 255
        }
      }
    }
    mg.putImageData(img, 0, 0)
    // ring = dilated mask minus mask
    const ring = document.createElement('canvas')
    ring.width = w
    ring.height = h
    const rg = ring.getContext('2d')!
    const r = Math.max(2, Math.round((3.4 * w) / W))
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      rg.drawImage(mk, Math.cos(a) * r, Math.sin(a) * r)
    }
    rg.globalCompositeOperation = 'destination-out'
    rg.drawImage(mk, 0, 0)
    const o = out.getContext('2d')!
    o.clearRect(0, 0, out.width, out.height)
    o.imageSmoothingEnabled = true
    o.globalAlpha = 0.13
    o.drawImage(mk, 0, 0, out.width, out.height)
    o.globalAlpha = 1
    o.shadowColor = 'rgba(255,20,20,0.95)'
    o.shadowBlur = 16 * dpr
    o.drawImage(ring, 0, 0, out.width, out.height)
    o.shadowBlur = 6 * dpr
    o.drawImage(ring, 0, 0, out.width, out.height)
    o.shadowBlur = 0
    o.drawImage(ring, 0, 0, out.width, out.height)
  }

  function snap() {
    try {
      gl.render(scene, cam)
      const c = document.createElement('canvas')
      c.width = gl.domElement.width
      c.height = gl.domElement.height
      const g = c.getContext('2d')!
      g.drawImage(gl.domElement, 0, 0)
      const out = document.getElementById('ff-outline') as HTMLCanvasElement | null
      if (out) g.drawImage(out, 0, 0, c.width, c.height)
      shot.canvas = c
    } catch {
      /* ignore */
    }
  }

  // register hooks for the engine and a small test/debug API
  useEffect(() => {
    hooks.onRound = (v) => {
      st.current.fall = null
      st.current.orbitSign = Math.random() < 0.5 ? -1 : 1
      prepareRound(v)
    }
    hooks.iou = iouNow
    hooks.snap = snap
    ;(window as any).__ff3d = {
      G,
      startGame,
      freeze,
      toMenu,
      /** Jump the current object to depth z (1 = exactly the target pose). */
      setZ(z: number) {
        if (!G.v) return
        G.v.z = z
        poseAt(G.v, z, G.v.t, objOf(G.v).group)
      },
      /** Freeze with the object placed at depth z, ignoring wobble time drift. */
      freezeAt(z: number) {
        if (!G.v) return
        G.v.z = z
        poseAt(G.v, z, G.v.t, objOf(G.v).group)
        freeze()
      },
      iouAt(z: number) {
        if (!G.v) return 0
        const keep = G.v.z
        poseAt(G.v, z, G.v.t, objOf(G.v).group)
        const r = iouNow()
        poseAt(G.v, keep, G.v.t, objOf(G.v).group)
        return r
      },
      /** Time (s) until the object reaches the target pose if left alone. */
      timeToTarget() {
        if (!G.v) return -1
        const v = { ...G.v }
        let t = 0
        while (v.z > 1 && t < 30) {
          stepZ(v as Round, 1 / 240)
          t += 1 / 240
        }
        return t
      },
      /** Test hook: run the game rules forward by `sec` seconds of game time (60 Hz steps). */
      advance(sec: number) {
        for (let i = 0; i < Math.round(sec * 60); i++) update(1 / 60)
      },
      paused: false,
    }
  }) // re-register every render so closures see the latest size

  // keep the outline/projection right when the viewport changes
  useEffect(() => {
    updateProjection()
    const v = current()
    if (v && (G.mode === 'menu' || G.phase === 'fly')) prepareRound(v)
    else if (v) {
      // frozen/crash frame: keep the outline consistent with the new size
      const keep = v.z
      prepareRound(v)
      v.z = keep
    }
  }, [size.width, size.height]) // eslint-disable-line react-hooks/exhaustive-deps

  // entering the menu: show the demo car in its outline
  useEffect(
    () =>
      useUI.subscribe((s, p) => {
        if (s.mode === 'menu' && p.mode !== 'menu') {
          demo.t = 0
          prepareRound(demo)
        }
        sfx.setMuted(!s.sound)
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )
  useEffect(() => sfx.setMuted(!useUI.getState().sound), [])

  useFrame((state, rawDt) => {
    const dbg = (window as any).__ff3d
    const dt = dbg?.paused ? 0 : Math.min(0.05, rawDt)
    const s = st.current
    update(dt)
    const v = current()
    const outline = document.getElementById('ff-outline') as HTMLCanvasElement | null
    let outlineAlpha = 0
    setHomeCamera()

    if (G.mode === 'menu') {
      if (s.outlineFor !== demo) prepareRound(demo)
      demo.t += dt
      demo.z = 1 / (0.75 + 0.25 * Math.sin(demo.t * 1.4 - 1.2))
      poseAt(demo, demo.z, demo.t, defs.sport.group)
      showKind('sport')
      outlineAlpha = 1
    } else if (v) {
      const g = objOf(v).group
      if (s.outlineFor !== v) prepareRound(v)
      if (G.phase === 'fly') {
        showKind(v.kind)
        poseAt(v, v.z, v.t, g)
        outlineAlpha = 1
        s.pivot.copy(g.position)
      } else if (G.phase === 'frozen') {
        showKind(v.kind)
        const T = G.phaseT
        outlineAlpha = T < FREEZE_SHOW ? 1 : Math.max(0, 1 - (T - FREEZE_SHOW) / 0.3)
        if (G.mode === 'over') outlineAlpha = 0
        // MISS: the frozen object drops out of the air and crashes onto the street
        if (G.lastGrade === 'MISS' && T > FREEZE_SHOW) {
          if (!s.fall) s.fall = { vel: new THREE.Vector3((Math.random() - 0.5) * 2, 1.5, 0), ang: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3), bounced: 0 }
          const f = s.fall
          f.vel.y -= 22 * dt
          g.position.addScaledVector(f.vel, dt)
          _q.setFromEuler(_e.set(f.ang.x * dt, f.ang.y * dt, f.ang.z * dt))
          g.quaternion.premultiply(_q)
          const half = objOf(v).size.y * 0.45
          if (g.position.y - half < 0 && f.vel.y < 0) {
            g.position.y = half
            f.vel.y = -f.vel.y * 0.3
            f.vel.x *= 0.6
            f.ang.multiplyScalar(0.5)
            if (f.bounced++ === 0) {
              sfx.thud()
              s.shake = Math.max(s.shake, 0.25)
            }
          }
          g.updateMatrixWorld(true)
        }
        // freeze-frame shot: slow orbit around the frozen object
        if (T > FREEZE_SHOW && G.mode === 'play') {
          const u = Math.min(1, (T - FREEZE_SHOW) / (FREEZE_HOLD - FREEZE_SHOW))
          const e = u * u * (3 - 2 * u)
          const pivot = s.pivot
          _v.copy(HOME.pos).sub(pivot)
          _v.applyAxisAngle(basis.up, s.orbitSign * 0.55 * e)
          _v.multiplyScalar(1 - 0.12 * e)
          _v.y += 1.2 * e
          cam.position.copy(pivot).add(_v)
          const lookHome = HOME.pos.clone().addScaledVector(basis.fwd, pivot.distanceTo(HOME.pos))
          cam.lookAt(lookHome.lerp(pivot, e))
        }
      } else if (G.phase === 'crash') {
        showKind('')
        if (G.phaseT < 0.05) s.shake = 0.6
      }
      if (G.mode === 'over' && G.phase === 'idle') showKind(s.shownKind)
    }

    // crash / impact shake
    if (s.shake > 0) {
      s.shake = Math.max(0, s.shake - dt * 1.2)
      const a = s.shake * 0.5
      cam.position.x += (Math.random() - 0.5) * a
      cam.position.y += (Math.random() - 0.5) * a
      cam.rotation.z += (Math.random() - 0.5) * a * 0.05
    }
    cam.updateMatrixWorld(true)
    if (outline) outline.style.opacity = String(outlineAlpha)
    shadowFocus.copy(HOME.pos).addScaledVector(basis.fwd, 22)
    shadowFocus.y = 0
    void state
  })

  return (
    <group ref={root}>
      {Object.values(defs).map((d) => (
        <primitive key={d.kind} object={d.group} />
      ))}
    </group>
  )
}

export const shot = { canvas: null as HTMLCanvasElement | null }
