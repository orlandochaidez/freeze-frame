import { useEffect, useRef, useState } from 'react'
import { useGame, bestFor, isUnlocked, isCleared, CameraMode, Quality } from '../game/store'
import { MPH_PER_MS, mToFt, kmhToMph, CHALLENGES, challengeById, segmentCap } from '../game/challenges'
import { actions } from '../game/actions'
import { rt } from '../game/runtime'
import { audio } from '../effects/audio'
import { GRADE_COLORS } from '../game/scoring'
import { shareCard } from '../game/share'
import { PAINTS } from '../vehicles/CarModel'

const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

export function Overlay({ ready }: { ready: boolean }) {
  const phase = useGame((s) => s.phase)
  const settingsOpen = useGame((s) => s.settingsOpen)
  const helpOpen = useGame((s) => s.helpOpen)
  const showFps = useGame((s) => s.showFps)
  const sound = useGame((s) => s.sound)
  useEffect(() => audio.setMuted(!sound), [sound])
  return (
    <div className="ui">
      {!ready && <Loading />}
      {ready && phase === 'menu' && <MainMenu />}
      {ready && phase !== 'menu' && <Hud />}
      {ready && phase === 'result' && <ResultPanel />}
      {ready && phase === 'free' && isTouch && <TouchDrive />}
      {settingsOpen && <Settings />}
      {helpOpen && <Help />}
      {showFps && <Fps />}
      <Toast />
    </div>
  )
}

function Loading() {
  return (
    <div className="loading">
      <div className="title small">
        Freeze <span>Frame</span>
      </div>
      <div className="loadbar">
        <i />
      </div>
      <div className="muted">Building the town…</div>
    </div>
  )
}

function MainMenu() {
  const storeSel = useGame((s) => s.challengeId)
  const set = useGame((s) => s.set)
  // never leave a locked challenge selected (e.g. after storage was cleared)
  const selected = isUnlocked(storeSel) ? storeSel : CHALLENGES[0].id
  const sel = challengeById(selected)
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    listRef.current?.querySelector('.ch.on')?.scrollIntoView({ block: 'nearest' })
  }, [])
  const doneCount = CHALLENGES.filter((c) => isCleared(c.id)).length
  return (
    <div className="menu">
      <div className="menu-card glass">
        <div className="kicker">A 3D physics game</div>
        <h1 className="title">
          Freeze <span>Frame</span>
        </h1>
        <div className="tagline">CAN YOU STOP THIS?</div>
        <p className="muted intro">Draw a barrier in the air, launch the car off the ramp, and stop it before the finish line. Real rigid-body physics, no canned crashes.</p>
        <div className="chhead">
          <span>Levels</span>
          <span>
            {doneCount}/{CHALLENGES.length} cleared
          </span>
        </div>
        <div className="challenges" ref={listRef}>
          {CHALLENGES.map((c, i) => {
            const best = bestFor(c.id)
            const open = isUnlocked(c.id)
            return (
              <button
                key={c.id}
                className={'ch ' + (selected === c.id ? 'on ' : '') + (open ? '' : 'locked')}
                disabled={!open}
                aria-disabled={!open}
                title={open ? c.blurb : `Clear ${CHALLENGES[i - 1].name} to unlock`}
                onClick={() => open && (audio.unlock(), audio.click(), set({ challengeId: c.id }))}
              >
                <b>
                  <i className="num">{i + 1}</i> {c.name}
                  {!open && <LockIcon />}
                </b>
                <span>{open ? `${Math.round(c.targetSpeed * MPH_PER_MS)} mph · ${Math.round(mToFt(c.ink))} ft` : `Clear ${i} to unlock`}</span>
                {open && (c.tag || best > 0) && (
                  <span className="meta">
                    {c.tag && <i className="tag">{c.tag}</i>}
                    {best > 0 && <em>★ {best.toLocaleString()}</em>}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <p className="chblurb">
          <b>{sel.name}.</b> {sel.blurb}
        </p>
        <button className="btn primary big" onClick={() => isUnlocked(selected) && actions.play(selected)}>
          Play {sel.name}
        </button>
        <div className="row2">
          <button className="btn" onClick={() => actions.freeDrive()}>
            Free drive
          </button>
          <button className="btn" onClick={() => set({ helpOpen: true })}>
            How to play
          </button>
          <button className="btn" onClick={() => set({ settingsOpen: true })}>
            Settings
          </button>
        </div>
      </div>
    </div>
  )
}

const CAM_LABEL: Record<CameraMode, string> = { auto: 'Auto', chase: 'Chase', reel: 'Launch', free: 'Free look' }
const CAM_ORDER: CameraMode[] = ['auto', 'chase', 'reel', 'free']

function Hud() {
  const phase = useGame((s) => s.phase)
  const ch = useGame((s) => s.challenge())
  const inkUsed = useGame((s) => s.inkUsed)
  const segs = useGame((s) => s.segmentCount)
  const cam = useGame((s) => s.cameraMode)
  const sound = useGame((s) => s.sound)
  const slowmo = useGame((s) => s.slowmo)
  const kmh = useGame((s) => s.speedKmh)
  const set = useGame((s) => s.set)
  const setSetting = useGame((s) => s.setSetting)
  const steps = ['prepare', 'draw', 'launch', 'result']
  const stepIdx = phase === 'flight' ? 2 : phase === 'replay' ? 3 : steps.indexOf(phase)
  const inkLeft = Math.max(0, ch.ink - inkUsed)
  const challengeMode = phase !== 'free'
  return (
    <>
      <div className="topbar">
        <div className="left glass">
          <button className="icon" title="Menu" onClick={() => actions.menu()} aria-label="Menu">
            <MenuIcon />
          </button>
          <div className="chinfo">
            <b>{challengeMode ? ch.name : 'Free drive'}</b>
            {challengeMode && (
              <div className="steps">
                {['Prepare', 'Draw', 'Launch', 'Result'].map((s, i) => (
                  <span key={s} className={i === stepIdx ? 'on' : i < stepIdx ? 'done' : ''}>
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="right glass">
          <button
            className="chip"
            onClick={() => {
              audio.click()
              set({ cameraMode: CAM_ORDER[(CAM_ORDER.indexOf(cam) + 1) % CAM_ORDER.length] })
            }}
          >
            <CamIcon /> <span className="lbl">{CAM_LABEL[cam]}</span>
          </button>
          <button className="icon" aria-label="Sound" onClick={() => setSetting('sound', !sound)}>
            <SpeakerIcon on={sound} />
          </button>
          <button className="icon" aria-label="Settings" onClick={() => set({ settingsOpen: true })}>
            <GearIcon />
          </button>
        </div>
      </div>

      {(phase === 'draw' || phase === 'prepare') && <div className="banner">CAN YOU STOP THIS?</div>}

      {phase === 'prepare' && (
        <div className="bottom">
          <div className="hint glass">{ch.blurb}</div>
          <button className="btn" onClick={() => actions.skipIntro()}>
            Skip intro
          </button>
        </div>
      )}

      {phase === 'draw' && (
        <div className="bottom">
          <div className="hint glass">
            {cam === 'free' ? 'Switch off Free look to draw.' : segs === 0 ? 'Drag on the green build zone to draw a barrier.' : 'Add more strokes, or launch when ready.'}
          </div>
          <div className="actionbar glass">
            <div className="ink">
              <div className="inkbar">
                <i style={{ width: `${(inkLeft / ch.ink) * 100}%` }} />
              </div>
              <span>
                {Math.round(mToFt(inkLeft))} ft left · {segs}/{segmentCap(ch)} pcs
              </span>
            </div>
            <button className="btn" onClick={() => actions.clear()} disabled={segs === 0}>
              Clear
            </button>
            <button className="btn primary" onClick={() => actions.launch()}>
              Launch
            </button>
          </div>
        </div>
      )}

      {(phase === 'launch' || phase === 'flight') && (
        <div className="speedo">
          <b>{kmhToMph(kmh)}</b>
          <span>mph</span>
          {slowmo && <em className="slow">SLOW-MO</em>}
        </div>
      )}

      {phase === 'replay' && (
        <div className="bottom">
          <div className="hint glass">
            <em className="slow">REPLAY · 0.35×</em>
          </div>
          <button className="btn" onClick={() => actions.endReplay()}>
            Skip replay
          </button>
        </div>
      )}

      {phase === 'free' && (
        <div className="bottom">
          <div className="hint glass">{isTouch ? 'Use the pads to drive. Fly off the ramp!' : 'WASD / arrows to drive · Space handbrake · R reset'}</div>
          <div className="actionbar glass">
            <button className="btn" onClick={() => actions.resetFree()}>
              Reset car
            </button>
            <button className="btn primary" onClick={() => actions.play()}>
              Back to challenge
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function ResultPanel() {
  const res = useGame((s) => s.result)
  const ch = useGame((s) => s.challenge())
  const hasReplay = useGame((s) => s.hasReplay)
  const streak = useGame((s) => s.streak)
  const id = ch.id
  if (!res) return null
  const idx = CHALLENGES.findIndex((c) => c.id === id)
  const next = CHALLENGES[idx + 1]
  return (
    <div className="result">
      <div className="result-card glass">
        <div className="grade" style={{ color: GRADE_COLORS[res.grade] }}>
          {res.success ? res.grade : 'MISS'}
        </div>
        <div className="verdict">{res.success ? 'STOPPED!' : 'It got away.'}</div>
        <div className="muted">{res.reason}</div>
        <div className="stats">
          <div>
            <b>{res.score.toLocaleString()}</b>
            <span>score</span>
          </div>
          <div>
            <b>{Math.round(mToFt(res.inkUsed))} ft</b>
            <span>barrier used</span>
          </div>
          <div>
            <b>{res.impactSpeed ? kmhToMph(res.impactSpeed) + ' mph' : '—'}</b>
            <span>impact speed</span>
          </div>
        </div>
        {res.newBest && <div className="best">New best for {ch.name}!</div>}
        {streak > 1 && <div className="best pink">{streak} stops in a row</div>}
        <div className="row2">
          <button className="btn primary" onClick={() => actions.retry()}>
            Retry
          </button>
          <button className="btn" onClick={() => actions.redraw()}>
            Redraw
          </button>
          {hasReplay && (
            <button className="btn" onClick={() => actions.replay()}>
              Replay
            </button>
          )}
        </div>
        <div className="row2">
          <button className="btn ghost" onClick={() => shareCard(res, ch.name)}>
            Share
          </button>
          {res.success && next && (
            <button className="btn ghost" onClick={() => actions.play(next.id)}>
              Next: {next.name} →
            </button>
          )}
          <button className="btn ghost" onClick={() => actions.menu()}>
            Menu
          </button>
        </div>
      </div>
    </div>
  )
}

function Settings() {
  const q = useGame((s) => s.quality)
  const sound = useGame((s) => s.sound)
  const fps = useGame((s) => s.showFps)
  const paint = useGame((s) => s.paint)
  const setSetting = useGame((s) => s.setSetting)
  const set = useGame((s) => s.set)
  return (
    <div className="modal" onClick={() => set({ settingsOpen: false })}>
      <div className="modal-card glass" onClick={(e) => e.stopPropagation()}>
        <h2>Settings</h2>
        <label>Graphics</label>
        <div className="seg">
          {(['low', 'medium', 'high'] as Quality[]).map((k) => (
            <button key={k} className={q === k ? 'on' : ''} onClick={() => setSetting('quality', k)}>
              {k[0].toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
        <label>Car paint</label>
        <div className="seg wrap">
          {Object.entries(PAINTS).map(([k, p]) => (
            <button key={k} className={paint === k ? 'on' : ''} onClick={() => setSetting('paint', k)}>
              <i className="sw" style={{ background: p.color }} /> {p.label}
            </button>
          ))}
        </div>
        <div className="toggles">
          <button className={'tog ' + (sound ? 'on' : '')} onClick={() => setSetting('sound', !sound)}>
            Sound {sound ? 'on' : 'off'}
          </button>
          <button className={'tog ' + (fps ? 'on' : '')} onClick={() => setSetting('showFps', !fps)}>
            FPS meter {fps ? 'on' : 'off'}
          </button>
        </div>
        <p className="muted small">High adds ambient occlusion and soft shadows. The resolution scales down automatically if frames drop.</p>
        <button className="btn primary" onClick={() => set({ settingsOpen: false })}>
          Done
        </button>
      </div>
    </div>
  )
}

function Help() {
  const set = useGame((s) => s.set)
  return (
    <div className="modal" onClick={() => set({ helpOpen: false })}>
      <div className="modal-card glass" onClick={(e) => e.stopPropagation()}>
        <h2>How to play</h2>
        <ol className="howto">
          <li>
            <b>Prepare.</b> The dashed green arc shows where the car will fly. The pink ghost shows where it crosses the build zone.
          </li>
          <li>
            <b>Draw.</b> Drag (mouse or finger) on the green build zone. Each stroke becomes solid steel barrier pieces with real colliders.
          </li>
          <li>
            <b>Launch.</b> The car floors it down the viaduct and jumps. Physics decides the rest.
          </li>
          <li>
            <b>Result.</b> Stop it before the pink finish line. Less barrier = better grade (PERFECT / GREAT / GOOD).
          </li>
        </ol>
        <p className="muted small">Camera button cycles Auto, Chase, Launch and Free look. Free drive lets you drive the car yourself.</p>
        <button className="btn primary" onClick={() => set({ helpOpen: false })}>
          Got it
        </button>
      </div>
    </div>
  )
}

function Fps() {
  const [v, setV] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setV(Math.round(rt.fps)), 500)
    return () => clearInterval(id)
  }, [])
  return <div className="fps">{v} FPS</div>
}

function Toast() {
  const toast = useGame((s) => s.toast)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!toast) return
    setShow(true)
    const t = setTimeout(() => setShow(false), 1400)
    return () => clearTimeout(t)
  }, [toast])
  if (!toast) return null
  return (
    <div className={'toast ' + (show ? 'show' : '')} style={{ color: toast.color }}>
      {toast.text}
      {toast.sub && <small>{toast.sub}</small>}
    </div>
  )
}

function TouchDrive() {
  const bind = (k: keyof typeof rt.touchDrive) => ({
    onPointerDown: (e: React.PointerEvent) => {
      ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
      rt.touchDrive[k] = true
    },
    onPointerUp: () => (rt.touchDrive[k] = false),
    onPointerCancel: () => (rt.touchDrive[k] = false),
  })
  return (
    <div className="touchdrive">
      <div className="pads">
        <button {...bind('left')}>◀</button>
        <button {...bind('right')}>▶</button>
      </div>
      <div className="pads">
        <button className="brake" {...bind('brake')}>
          BRAKE
        </button>
        <button className="gas" {...bind('gas')}>
          GAS
        </button>
      </div>
    </div>
  )
}

const sv = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
function CamIcon() {
  return (
    <svg {...sv} width={15} height={15} style={{ verticalAlign: '-2px', marginRight: 4 }}>
      <rect x="2" y="6" width="14" height="12" rx="2" />
      <path d="M16 10l6-3v10l-6-3z" />
    </svg>
  )
}
function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg {...sv}>
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      {on ? <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
    </svg>
  )
}
function GearIcon() {
  return (
    <svg {...sv}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
    </svg>
  )
}
function LockIcon() {
  return (
    <svg {...sv} width={13} height={13} className="lock" aria-label="Locked">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 018 0v4" />
    </svg>
  )
}
function MenuIcon() {
  return (
    <svg {...sv}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}
