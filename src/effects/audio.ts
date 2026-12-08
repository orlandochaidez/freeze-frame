// Synthesized sound (Web Audio, no sample files): engine, tire skid, wind,
// launch, impacts, success/fail stings and UI clicks. Grew out of the
// 2D Freeze Frame's sfx block.
let ac: AudioContext | null = null
let master: GainNode
let muffle: BiquadFilterNode
let noiseBuf: AudioBuffer
let engine: { o1: OscillatorNode; o2: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null
let skid: { g: GainNode; f: BiquadFilterNode } | null = null
let wind: { g: GainNode; f: BiquadFilterNode } | null = null
let muted = false

function ensure() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume()
    return true
  }
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    ac = new AC()
  } catch {
    return false
  }
  const c = ac!
  master = c.createGain()
  master.gain.value = muted ? 0 : 0.8
  muffle = c.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.value = 18000
  muffle.connect(master).connect(c.destination)
  noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = noiseBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  // engine
  const o1 = c.createOscillator()
  o1.type = 'sawtooth'
  const o2 = c.createOscillator()
  o2.type = 'square'
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.Q.value = 2
  const g = c.createGain()
  g.gain.value = 0
  const g2 = c.createGain()
  g2.gain.value = 0.5
  o1.connect(f)
  o2.connect(g2).connect(f)
  f.connect(g).connect(muffle)
  o1.start()
  o2.start()
  engine = { o1, o2, f, g }
  skid = loopNoise(1400, 2.5)
  wind = loopNoise(500, 0.7)
  return true
}

function loopNoise(freq: number, q: number) {
  const c = ac!
  const s = c.createBufferSource()
  s.buffer = noiseBuf
  s.loop = true
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  const g = c.createGain()
  g.gain.value = 0
  s.connect(f).connect(g).connect(muffle)
  s.start()
  return { g, f }
}

function oneShotNoise(dur: number, type: BiquadFilterType, f0: number, f1: number, vol: number, delay = 0) {
  if (!ac) return
  const c = ac
  const t = c.currentTime + delay
  const s = c.createBufferSource()
  s.buffer = noiseBuf
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.setValueAtTime(f0, t)
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(muffle)
  s.start(t)
  s.stop(t + dur + 0.05)
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
  if (!ac) return
  const c = ac
  const t = c.currentTime + delay
  const o = c.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(muffle)
  o.start(t)
  o.stop(t + dur + 0.05)
}

const GEARS = [0, 9, 17, 26, 36, 48, 70]

export const audio = {
  unlock: ensure,
  setMuted(m: boolean) {
    muted = m
    if (ac) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.05)
  },
  /** per-frame update of the continuous layers */
  update(o: { speed: number; throttle: number; slip: number; airborne: boolean; timeScale: number; active: boolean }) {
    if (!ac || !engine || !skid || !wind) return
    const t = ac.currentTime
    const v = Math.abs(o.speed)
    let gi = 0
    while (gi < GEARS.length - 2 && v > GEARS[gi + 1]) gi++
    const lo = GEARS[gi]
    const hi = GEARS[gi + 1]
    const rpm = 1000 + ((v - lo) / (hi - lo)) * 5600 * (gi === 0 ? 1 : 0.85) + (gi > 0 ? 1100 : 0) + (o.airborne ? 900 * o.throttle : 0)
    const ts = Math.sqrt(Math.max(0.2, o.timeScale))
    const f = (24 + (rpm / 60) * 1.6) * ts
    engine.o1.frequency.setTargetAtTime(f, t, 0.04)
    engine.o2.frequency.setTargetAtTime(f * 0.5, t, 0.04)
    engine.f.frequency.setTargetAtTime((300 + o.throttle * 1600 + rpm * 0.12) * ts, t, 0.05)
    engine.g.gain.setTargetAtTime(o.active ? 0.05 + o.throttle * 0.11 : 0, t, 0.08)
    const sk = o.airborne ? 0 : Math.min(1, Math.max(0, (o.slip - 2.5) / 6))
    skid.g.gain.setTargetAtTime(o.active ? sk * 0.32 : 0, t, 0.05)
    wind.g.gain.setTargetAtTime(o.active ? Math.min(0.28, (v / 45) ** 2 * 0.28) : 0, t, 0.1)
    wind.f.frequency.setTargetAtTime(300 + v * 18, t, 0.1)
    muffle.frequency.setTargetAtTime(o.timeScale < 0.8 ? 900 : 18000, t, 0.12)
  },
  launch() {
    oneShotNoise(1.4, 'bandpass', 400, 2600, 0.35)
    tone('sine', 90, 40, 0.35, 0.4)
  },
  impact(strength: number, barrier: boolean) {
    const s = Math.min(1, strength / 25)
    oneShotNoise(0.5 + s * 0.6, 'lowpass', 3000 + s * 3000, 200, 0.25 + s * 0.6)
    tone('sine', 110, 35, 0.4 + s * 0.3, 0.25 + s * 0.5)
    if (barrier) tone('square', 1800, 600, 0.18, 0.08 * s + 0.03)
    if (s > 0.3) oneShotNoise(0.25, 'highpass', 5000, 3000, 0.15 * s, 0.03)
  },
  build() {
    tone('triangle', 520, 1040, 0.16, 0.12)
    oneShotNoise(0.2, 'highpass', 2000, 6000, 0.05)
  },
  click() {
    tone('triangle', 900, 700, 0.06, 0.08)
  },
  success(perfect: boolean) {
    const notes = perfect ? [660, 880, 1100, 1320] : [660, 880, 1100]
    notes.forEach((n, i) => tone('triangle', n, n, 0.35, 0.14, i * 0.09))
    tone('square', 880, 880, 0.3, 0.05, notes.length * 0.09)
  },
  fail() {
    tone('sawtooth', 300, 90, 0.7, 0.12)
    tone('square', 180, 70, 0.6, 0.06, 0.08)
  },
}
