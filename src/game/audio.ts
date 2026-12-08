// Synthesized sound (Web Audio, no sample files), carried over from the
// 2D Freeze Frame: an approach whoosh, the freeze "ding" pitched by grade
// and a crash. Sound can be muted from settings.
let ac: AudioContext | null = null
let master: GainNode | null = null
let muted = false
let wh: { n: AudioBufferSourceNode; g: GainNode } | null = null

function noise(dur: number) {
  const c = ac!
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const s = c.createBufferSource()
  s.buffer = b
  return s
}
function stopWh() {
  if (wh && ac) {
    try {
      wh.g.gain.cancelScheduledValues(ac.currentTime)
      wh.g.gain.setValueAtTime(0.0001, ac.currentTime)
      wh.n.stop(ac.currentTime + 0.05)
    } catch {
      /* ignore */
    }
  }
  wh = null
}
function tone(type: OscillatorType, f: number, t0: number, dur: number, vol: number) {
  const c = ac!
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = f
  g.gain.setValueAtTime(0.0001, c.currentTime + t0)
  g.gain.linearRampToValueAtTime(vol, c.currentTime + t0 + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur)
  o.connect(g).connect(master!)
  o.start(c.currentTime + t0)
  o.stop(c.currentTime + t0 + dur + 0.02)
}

export const sfx = {
  setMuted(m: boolean) {
    muted = m
    if (master && ac) master.gain.setValueAtTime(m ? 0 : 0.9, ac.currentTime)
  },
  unlock() {
    try {
      if (!ac) {
        const AC = window.AudioContext || (window as any).webkitAudioContext
        ac = new AC()
        master = ac.createGain()
        master.gain.value = muted ? 0 : 0.9
        master.connect(ac.destination)
      }
      if (ac.state === 'suspended') ac.resume()
    } catch {
      /* no audio */
    }
  },
  whoosh(speed: number) {
    if (!ac || !master) return
    stopWh()
    const n = noise(4)
    const f = ac.createBiquadFilter()
    const g = ac.createGain()
    f.type = 'bandpass'
    f.Q.value = 1.2
    f.frequency.setValueAtTime(300, ac.currentTime)
    f.frequency.exponentialRampToValueAtTime(2200, ac.currentTime + 11 / speed)
    g.gain.setValueAtTime(0.0001, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.35, ac.currentTime + 11 / speed)
    n.connect(f).connect(g).connect(master)
    n.start()
    wh = { n, g }
  },
  freeze(p: number) {
    if (!ac || !master) return
    stopWh()
    // a short "shutter" click, then the grade tone (same pitches as the 2D game)
    const n = noise(0.06)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.4, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.06)
    n.connect(g).connect(master)
    n.start()
    tone('square', p >= 92 ? 880 : p >= 82 ? 660 : p >= 65 ? 520 : 180, 0, 0.35, 0.18)
    if (p >= 92) tone('triangle', 1320, 0.08, 0.45, 0.15)
  },
  crash() {
    if (!ac || !master) return
    stopWh()
    const n = noise(0.8)
    const f = ac.createBiquadFilter()
    const g = ac.createGain()
    f.type = 'lowpass'
    f.frequency.value = 1800
    g.gain.setValueAtTime(0.6, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.8)
    n.connect(f).connect(g).connect(master)
    n.start()
    tone('sine', 70, 0, 0.5, 0.5)
  },
  thud() {
    if (!ac || !master) return
    tone('sine', 90, 0, 0.3, 0.35)
  },
  click() {
    if (!ac || !master) return
    tone('triangle', 1100, 0, 0.06, 0.08)
  },
  stop() {
    stopWh()
  },
}
