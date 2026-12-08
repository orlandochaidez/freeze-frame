// Full challenge run tests (mouse): draw, launch, success; retries; no-barrier fail; replay.
const { open, sleep } = require('./harness.cjs')
const F = require('./frames.cjs')
const Q = process.argv[2] || 'low'
const S = '/workspace/work/impact/shots/'
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)
;(async () => {
  const { page, errors, close } = await open({ query: '?q=' + Q + '&dev', viewport: { width: 960, height: 540 } })
  await F.installFrameCounter(page)
  await page.click('button:has-text("Play")')
  await page.evaluate(() => (window.__ff.rt.warp = 10))
  await F.waitPhase(page, 'draw')
  await page.evaluate(() => (window.__ff.rt.warp = 1))
  log('draw phase; settling camera', await F.settleCam(page))
  const hit = await page.evaluate(() => window.__ff.rt.prediction.planeHit)
  log('planeHit', hit)
  const world = []
  for (let i = 0; i <= 10; i++) world.push([hit[0] - 2 + (4 * i) / 10, hit[1] + 0.1, hit[2]])
  const pts = await F.projectStroke(page, world)
  await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down()
  for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 4 })
  await page.mouse.up()
  await F.waitFrames(page, 3)
  const st = await page.evaluate(() => { const s = window.__ff.useGame.getState(); return { segs: s.segmentCount, ink: +s.inkUsed.toFixed(2), pts: s.strokes.map(k => k.points.map(p => p.map(v => +v.toFixed(2)))) } })
  log('MOUSE DRAW', JSON.stringify(st))
  await page.screenshot({ path: S + 'run_drawn.png', timeout: 240000 })
  const bodies0 = await page.evaluate(() => window.__ff.rt.car.world.bodies.len() + '/' + window.__ff.rt.car.world.colliders.len())
  log('bodies/colliders', bodies0)
  const results = []
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt === 0) await page.click('button:has-text("Launch")')
    else await page.click('button:has-text("Retry")')
    await page.evaluate(() => (window.__ff.rt.warp = 6))
    let shot = 0, maxY = 0, minZ = 1e9
    for (let k = 0; k < 2000; k++) {
      const s = await page.evaluate(() => { const r = window.__ff.rt; return { ph: window.__ff.useGame.getState().phase, p: r.visPos.toArray(), hit: r.firstBarrierHit, ts: r.timeScale } })
      maxY = Math.max(maxY, s.p[1]); minZ = Math.min(minZ, s.p[2])
      if (attempt === 0 && s.ph === 'flight' && shot === 0 && s.p[2] < -66) { await page.evaluate(() => (window.__ff.rt.warp = 0.15)); await F.waitFrames(page, 4); await page.screenshot({ path: S + 'run_flight.png', timeout: 240000 }); shot = 1; await page.evaluate(() => (window.__ff.rt.warp = 6)) }
      if (attempt === 0 && shot === 1 && s.hit > 0) { await page.evaluate(() => (window.__ff.rt.warp = 0.3)); await F.waitFrames(page, 4); await page.screenshot({ path: S + 'run_impact.png', timeout: 240000 }); shot = 2; await page.evaluate(() => (window.__ff.rt.warp = 6)) }
      if (s.ph === 'result') break
      await sleep(200)
    }
    const res = await page.evaluate(() => { const g = window.__ff.useGame.getState(); return { ...g.result, car: window.__ff.rt.car.body.translation() } })
    results.push(res)
    log('ATTEMPT', attempt, 'maxY', maxY.toFixed(2), 'minZ', minZ.toFixed(2), 'RESULT', JSON.stringify(res))
    log('bodies/colliders', await page.evaluate(() => window.__ff.rt.car.world.bodies.len() + '/' + window.__ff.rt.car.world.colliders.len()), 'geos', await page.evaluate(() => window.__ff.rt.renderer.info.memory.geometries))
    if (attempt === 0) { await page.evaluate(() => (window.__ff.rt.warp = 1)); await F.waitFrames(page, 6); await page.screenshot({ path: S + 'run_result.png', timeout: 240000 }) }
  }
  // replay
  await page.click('button:has-text("Replay")')
  await page.evaluate(() => (window.__ff.rt.warp = 1))
  await F.waitFrames(page, 8)
  log('replay phase', await page.evaluate(() => window.__ff.useGame.getState().phase + ' head ' + window.__ff.rt.replayHead.toFixed(1) + '/' + window.__ff.rt.recording.length))
  await page.screenshot({ path: S + 'run_replay.png', timeout: 240000 })
  await page.evaluate(() => (window.__ff.rt.warp = 20))
  await F.waitPhase(page, 'result')
  log('replay ended back at result')
  // fail case: clear barrier and launch
  await page.click('button:has-text("Redraw")')
  await F.waitPhase(page, 'draw')
  await page.click('button:has-text("Clear")')
  await page.click('button:has-text("Launch")')
  await page.evaluate(() => (window.__ff.rt.warp = 6))
  await F.waitPhase(page, 'result')
  log('NO-BARRIER RESULT', JSON.stringify(await page.evaluate(() => window.__ff.useGame.getState().result)))
  await page.evaluate(() => (window.__ff.rt.warp = 1)); await F.waitFrames(page, 5)
  await page.screenshot({ path: S + 'run_fail.png', timeout: 240000 })
  log('ERRORS:\n' + errors.join('\n'))
  await close()
  log('DONE')
})().catch((e) => { console.error('FATAL', e); process.exit(1) })
