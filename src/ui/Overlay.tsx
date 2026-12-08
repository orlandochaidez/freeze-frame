// All the 2D UI on top of the 3D scene: the red outline layer, menu, HUD,
// grade stamp, flash, crack, game over, settings and the FPS meter.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useUI, Quality } from '../game/store'
import { G, startGame, freeze, toMenu, bests } from '../game/engine'
import { shareCard } from '../game/share'
import { sfx } from '../game/audio'

function isUiTarget(t: EventTarget | null) {
  return t instanceof Element && !!t.closest('button, a, .modal-card, .over-card, .menu-card')
}

function useInput() {
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (G.mode !== 'play' || isUiTarget(e.target) || useUI.getState().settingsOpen) return
      e.preventDefault()
      freeze()
    }
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return
      if (useUI.getState().settingsOpen) return
      if (G.mode === 'play') {
        e.preventDefault()
        freeze()
      } else if (G.mode === 'menu' && useUI.getState().ready && e.code === 'Space') {
        e.preventDefault()
        startGame(false)
      }
    }
    window.addEventListener('pointerdown', down, { passive: false })
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('keydown', key)
    }
  }, [])
}

function Fps() {
  const [fps, setFps] = useState(0)
  useEffect(() => {
    let n = 0
    let t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      n++
      if (t - t0 > 500) {
        setFps(Math.round((n * 1000) / (t - t0)))
        n = 0
        t0 = t
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <div className="fps">{fps} FPS</div>
}

function Stamp() {
  const stamp = useUI((s) => s.stamp)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!stamp) return setShow(false)
    setShow(true)
    const t = setTimeout(() => setShow(false), 1350)
    return () => clearTimeout(t)
  }, [stamp?.id])
  if (!stamp || !show) return null
  return (
    <div className="stamp" key={stamp.id} style={{ color: stamp.color }} data-grade={stamp.grade}>
      {stamp.grade}
      <small>{stamp.sub}</small>
    </div>
  )
}

function Toast() {
  const toast = useUI((s) => s.toast)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!toast) return setShow(false)
    setShow(true)
    const t = setTimeout(() => setShow(false), 1100)
    return () => clearTimeout(t)
  }, [toast?.id])
  if (!toast || !show) return null
  return (
    <div className="toast3 show" key={toast.id} style={{ color: toast.color }}>
      {toast.text}
      <small>{toast.sub}</small>
    </div>
  )
}

function Flash() {
  const id = useUI((s) => s.flashId)
  if (!id) return null
  return <div className="flash" key={id} />
}

function Crack() {
  const id = useUI((s) => s.crackId)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!id) return
    setShow(true)
    const t = setTimeout(() => setShow(false), 1350)
    return () => clearTimeout(t)
  }, [id])
  const lines = useMemo(() => {
    const W = window.innerWidth
    const H = window.innerHeight
    const cx = W / 2 + (Math.random() - 0.5) * 80
    const cy = H * 0.42 + (Math.random() - 0.5) * 80
    const out: string[] = []
    for (let i = 0; i < 16; i++) {
      let a = (i / 16) * 6.28 + (Math.random() - 0.5) * 0.4
      let x = cx
      let y = cy
      let d = `M${x.toFixed(0)},${y.toFixed(0)}`
      for (let j = 0; j < 7; j++) {
        const L = 30 + Math.random() * 70
        x += Math.cos(a) * L
        y += Math.sin(a) * L
        a += (Math.random() - 0.5) * 0.8
        d += ` L${x.toFixed(0)},${y.toFixed(0)}`
      }
      out.push(d)
    }
    return { cx, cy, out }
  }, [id])
  if (!show) return null
  return (
    <svg className="crack" width="100%" height="100%">
      <circle cx={lines.cx} cy={lines.cy} r={42} fill="rgba(255,255,255,.2)" />
      {lines.out.map((d, i) => (
        <path key={i} d={d} stroke="rgba(255,255,255,.9)" strokeWidth={2} fill="none" />
      ))}
    </svg>
  )
}

function Hearts({ lives }: { lives: number }) {
  return (
    <span className="hearts" aria-label={lives + ' lives'}>
      {[0, 1, 2].map((i) => (
        <i key={i} className={i < lives ? 'on' : ''}>
          ♥
        </i>
      ))}
    </span>
  )
}

function Hud() {
  const { score, combo, lives, roundLabel } = useUI()
  return (
    <>
      <div className="hud">
        <div className="hud-l">
          <b className="score">{score.toLocaleString()}</b>
          {combo > 1 && <span className="combo">PERFECT x{Math.min(combo, 5)}</span>}
        </div>
        <div className="hud-r">
          <Hearts lives={lives} />
          <span className="roundlbl">{roundLabel}</span>
        </div>
      </div>
      <div className="playtitle">CAN YOU STOP THIS?</div>
      <div className="hint3">Tap when it fits the red outline</div>
    </>
  )
}

function Settings() {
  const { quality, sound, showFps, setSetting } = useUI()
  const close = () => useUI.setState({ settingsOpen: false })
  return (
    <div className="modal" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal-card glass">
        <h2>Settings</h2>
        <label>Graphics</label>
        <div className="seg">
          {(['low', 'medium', 'high'] as Quality[]).map((q) => (
            <button key={q} className={quality === q ? 'on' : ''} onClick={() => setSetting('quality', q)}>
              {q === 'low' ? 'Low' : q === 'medium' ? 'Med' : 'High'}
            </button>
          ))}
        </div>
        <label>Options</label>
        <div className="seg">
          <button className={sound ? 'on' : ''} onClick={() => setSetting('sound', !sound)}>
            Sound {sound ? 'on' : 'off'}
          </button>
          <button className={showFps ? 'on' : ''} onClick={() => setSetting('showFps', !showFps)}>
            FPS meter {showFps ? 'on' : 'off'}
          </button>
        </div>
        <button className="btn primary" onClick={close}>
          Done
        </button>
      </div>
    </div>
  )
}

function Menu() {
  const b = useUI((s) => s.bests)
  return (
    <div className="menu3">
      <div className="menu-card glass">
        <div className="kicker">Freeze Frame 3D</div>
        <h1 className="title3">
          Can you
          <br />
          stop this?
        </h1>
        <p className="muted">
          Something's flying right at you. Tap to freeze it the moment it fits <b style={{ color: '#ff5a5a' }}>perfectly inside the red outline</b>.
        </p>
        <button className="btn primary big" id="play" onClick={() => startGame(false)}>
          PLAY
        </button>
        <button className="btn big" id="daily" onClick={() => startGame(true)}>
          DAILY CHALLENGE
        </button>
        {(b.best || b.daily || b.pct) > 0 && (
          <p className="muted small bests">
            High score <b>{b.best.toLocaleString()}</b> · Today's daily <b>{b.daily.toLocaleString()}</b> · Best freeze <b>{b.pct}%</b>
          </p>
        )}
        <p className="muted small">Tap anywhere, click or hit Space to freeze. 92%+ is a PERFECT, and perfects in a row stack your combo up to x5.</p>
      </div>
    </div>
  )
}

function GameOver() {
  const over = useUI((s) => s.over)
  const [sharing, setSharing] = useState(false)
  if (!over) return null
  return (
    <div className="over3">
      <div className="over-card glass">
        <div className="grade" style={{ color: over.title === 'Busted!' ? '#ff4a4a' : '#8cf03c' }}>
          {over.title}
        </div>
        <div className="final">{over.score.toLocaleString()}</div>
        <div className="stats">
          <div>
            <b>{over.bestPct}%</b>
            <span>best freeze</span>
          </div>
          <div>
            <b>{over.perfects}</b>
            <span>perfects</span>
          </div>
          <div>
            <b>{over.hi.toLocaleString()}</b>
            <span>{over.daily ? "today's best" : 'high score'}</span>
          </div>
        </div>
        {over.bestPct > 0 && (
          <button
            className="btn share big"
            disabled={sharing}
            onClick={async () => {
              setSharing(true)
              await shareCard()
              setSharing(false)
            }}
          >
            SHARE MY FREEZE
          </button>
        )}
        <button className="btn primary big" id="again" onClick={() => startGame(over.daily)}>
          PLAY AGAIN
        </button>
        <button className="btn big" id="tomenu" onClick={toMenu}>
          MENU
        </button>
      </div>
    </div>
  )
}

export function Overlay() {
  const { mode, ready, showFps, settingsOpen } = useUI()
  useInput()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      useUI.setState({ bests: bests() })
    }
  }, [])
  return (
    <>
      <canvas id="ff-outline" className="outline" />
      <div className="ui">
        {mode === 'play' && <Hud />}
        <Stamp />
        <Toast />
        <Crack />
        <Flash />
        {mode === 'menu' && ready && <Menu />}
        {mode === 'over' && <GameOver />}
        {ready && (
          <div className="corner">
            <a className="chip back" href="/directory/">
              ← Arcade
            </a>
            <button
              className="icon gear"
              aria-label="Settings"
              onClick={() => {
                sfx.click()
                useUI.setState({ settingsOpen: true })
              }}
            >
              ⚙
            </button>
          </div>
        )}
        {settingsOpen && <Settings />}
        {showFps && <Fps />}
        {!ready && (
          <div className="loading">
            <h1 className="title3">Freeze Frame 3D</h1>
            <div className="loadbar">
              <i />
            </div>
          </div>
        )}
      </div>
    </>
  )
}
