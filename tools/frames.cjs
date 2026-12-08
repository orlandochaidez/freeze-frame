// helpers that wait on rendered frames (headless software GL is ~1 fps)
async function installFrameCounter(page) { await page.evaluate(() => { if (window.__frames != null) return; window.__frames = 0; const f = () => { window.__frames++; requestAnimationFrame(f) }; f() }) }
async function waitFrames(page, n, maxMs = 240000) { const f0 = await page.evaluate(() => window.__frames); await page.waitForFunction((t) => window.__frames >= t, f0 + n, { timeout: maxMs, polling: 300 }) }
async function settleCam(page, maxMs = 240000) {
  const t0 = Date.now(); let last = null
  while (Date.now() - t0 < maxMs) {
    await waitFrames(page, 2)
    const p = await page.evaluate(() => window.__ff.rt.camera.position.toArray())
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) < 0.03) return p
    last = p
  }
  return last
}
async function waitPhase(page, ph, maxMs = 400000) { await page.waitForFunction((p) => window.__ff.useGame.getState().phase === p, ph, { timeout: maxMs, polling: 300 }) }
async function projectStroke(page, pts3) {
  return page.evaluate((pts) => { const cam = window.__ff.rt.camera; return pts.map(([x, y, z]) => { const v = cam.position.clone().set(x, y, z).project(cam); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight] }) }, pts3)
}
module.exports = { installFrameCounter, waitFrames, settleCam, waitPhase, projectStroke }
