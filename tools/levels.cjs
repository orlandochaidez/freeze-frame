// Browser check of every level in order, starting from a fresh profile so the
// unlock chain is exercised too: place a flat barrier on the predicted plane
// crossing (within ink + piece caps), launch, expect success.
const { open, sleep } = require('./harness.cjs')
const F = require('./frames.cjs')
const S = '/workspace/work/impact/shots/'
const only = process.argv[2]
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)
;(async () => {
  const { page, errors, close } = await open({ query: '?q=low', viewport: { width: 960, height: 540 } })
  await F.installFrameCounter(page)
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('ff3d_cleared') || k.startsWith('ff3d_best_')) localStorage.removeItem(k) })
  const ids = await page.evaluate(() => window.__ff.CHALLENGES ? window.__ff.CHALLENGES.map((c) => c.id) : null)
  log('ids', ids)
  const out = []
  for (const id of ids) {
    if (only && !only.split(',').includes(id)) continue
    const lockedBefore = await page.evaluate((id) => !window.__ff.isUnlocked(id), id)
    await page.evaluate((id) => { window.__ff.actions.play(id); window.__ff.rt.warp = 10 }, id)
    const started = await page.evaluate(() => window.__ff.useGame.getState().challengeId)
    await page.evaluate(() => window.__ff.actions.skipIntro())
    await F.waitPhase(page, 'draw')
    await page.waitForFunction((id) => window.__ff.rt.predictionKey === id && window.__ff.rt.prediction, id, { timeout: 120000, polling: 300 })
    const info = await page.evaluate(() => {
      const g = window.__ff.useGame.getState(); const ch = g.challenge(); const h = window.__ff.rt.prediction.planeHit
      const cap = ch.maxSegments ?? 24
      const w = Math.min(ch.ink * 0.9, 6)
      const y = h[1] + 0.1
      const pts = [[h[0] - w / 2, y], [h[0], y], [h[0] + w / 2, y]]
      g.setStrokes([{ points: pts }], w, Math.min(2, cap))
      return { ch: ch.id, kmh: Math.round(ch.targetSpeed * 3.6), hit: h.map((v) => +v.toFixed(2)), ink: ch.ink, used: w, cap }
    })
    await F.waitFrames(page, 3)
    if (id === 'moon-jump') { await page.evaluate(() => (window.__ff.rt.warp = 1)); await F.settleCam(page, 60000).catch(() => {}); await page.screenshot({ path: S + 'levels_moon_draw.png', timeout: 240000 }) }
    await page.evaluate(() => { window.__ff.actions.launch(); window.__ff.rt.warp = 6 })
    let shot = false
    const t0 = Date.now()
    while (Date.now() - t0 < 400000) {
      const s = await page.evaluate(() => ({ ph: window.__ff.useGame.getState().phase, z: window.__ff.rt.visPos.z, hit: window.__ff.rt.firstBarrierHit }))
      if (id === 'zero-g-storm' && !shot && s.ph === 'flight' && s.z < -74) { await page.evaluate(() => (window.__ff.rt.warp = 0.15)); await F.waitFrames(page, 3); await page.screenshot({ path: S + 'levels_zerog_flight.png', timeout: 240000 }); shot = true; await page.evaluate(() => (window.__ff.rt.warp = 6)) }
      if (s.ph === 'result') break
      await sleep(250)
    }
    const res = await page.evaluate(() => { const r = window.__ff.useGame.getState().result; return r && { success: r.success, grade: r.grade, score: r.score, stopZ: +r.stopZ.toFixed(1), reason: r.reason, impact: r.impactSpeed } })
    const unlockedNext = await page.evaluate((id) => { const L = window.__ff.CHALLENGES; const i = L.findIndex((c) => c.id === id); return L[i + 1] ? window.__ff.isUnlocked(L[i + 1].id) : null }, id)
    const row = { id, lockedBefore, started, ...info, res, unlockedNext, PASS: !!(res && res.success && started === id) }
    out.push(row)
    log(JSON.stringify(row))
    if (id === 'redline' || id === 'scrap-metal') { await page.evaluate(() => (window.__ff.rt.warp = 1)); await F.waitFrames(page, 4); await page.screenshot({ path: S + 'levels_result_' + id + '.png', timeout: 240000 }) }
  }
  log('SUMMARY', out.map((r) => r.id + ':' + (r.PASS ? 'PASS' : 'FAIL')).join(' '))
  require('fs').writeFileSync(S + '../tools/.levels_result.json', JSON.stringify(out, null, 1))
  log('ERRORS:\n' + errors.filter((e) => !/GPU stall|WebGL|swiftshader|THREE.WebGLRenderer/i.test(e)).join('\n'))
  await close()
})().catch((e) => { console.error('FATAL', e); process.exit(1) })
