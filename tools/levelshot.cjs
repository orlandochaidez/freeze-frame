// In-play screenshots of a new level: draw phase and mid-flight approach.
const { open, sleep } = require('./harness.cjs')
const F = require('./frames.cjs')
const S = '/workspace/work/impact/shots/'
const id = process.argv[2] || 'zero-g-storm'
;(async () => {
  const { page, close } = await open({ query: '?q=medium', viewport: { width: 1280, height: 720 }, port: 4175 })
  await F.installFrameCounter(page)
  await page.evaluate(() => localStorage.setItem('ff3d_cleared', JSON.stringify(window.__ff.CHALLENGES.map((c) => c.id))))
  await page.evaluate((id) => { window.__ff.actions.play(id); window.__ff.rt.warp = 10 }, id)
  await page.evaluate(() => window.__ff.actions.skipIntro())
  await F.waitPhase(page, 'draw')
  await page.waitForFunction((id) => window.__ff.rt.predictionKey === id, id, { timeout: 120000, polling: 300 })
  await page.evaluate(() => {
    const g = window.__ff.useGame.getState(); const h = window.__ff.rt.prediction.planeHit; const y = h[1] + 0.1
    g.setStrokes([{ points: [[h[0] - 3, y + 0.8], [h[0], y], [h[0] + 3, y + 0.8]] }], 6.2, 2)
  })
  await page.evaluate(() => (window.__ff.rt.warp = 1)); await F.settleCam(page, 90000).catch(() => {})
  await page.screenshot({ path: S + 'levels_' + id + '_draw.png', timeout: 240000 })
  await page.evaluate(() => { window.__ff.actions.launch(); window.__ff.rt.warp = 4 })
  let shot = false
  for (let k = 0; k < 2000; k++) {
    const s = await page.evaluate(() => ({ ph: window.__ff.useGame.getState().phase, z: window.__ff.rt.visPos.z }))
    if (!shot && s.ph === 'flight' && s.z < -64) { await page.evaluate(() => (window.__ff.rt.warp = 0.1)); await F.waitFrames(page, 3); await page.screenshot({ path: S + 'levels_' + id + '_flight.png', timeout: 240000 }); shot = true; await page.evaluate(() => (window.__ff.rt.warp = 6)) }
    if (s.ph === 'result') break
    await sleep(150)
  }
  await page.evaluate(() => (window.__ff.rt.warp = 1)); await F.waitFrames(page, 4)
  console.log(JSON.stringify(await page.evaluate(() => window.__ff.useGame.getState().result)))
  await page.screenshot({ path: S + 'levels_' + id + '_result.png', timeout: 240000 })
  await close()
})().catch((e) => { console.error('FATAL', e); process.exit(1) })
