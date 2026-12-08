module.exports = async function settle(page, maxMs = 60000) {
  const t0 = Date.now(); let last = null
  while (Date.now() - t0 < maxMs) {
    const p = await page.evaluate(() => window.__ff.rt.camera.position.toArray())
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) < 0.02) return p
    last = p; await new Promise(r => setTimeout(r, 700))
  }
  return last
}
