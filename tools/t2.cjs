// Full challenge run: draw with the mouse across the predicted crossing, launch, check result.
const { open, sleep } = require('./harness.cjs')
const Q = process.argv[2] || 'low'
const W = +(process.argv[3] || 960), H = +(process.argv[4] || 540)
;(async () => {
  const { page, errors, close } = await open({ query: '?q=' + Q + '&dev', viewport: { width: W, height: H } })
  await page.click('text=Play')
  await page.evaluate(() => (window.__ff.rt.warp = 8))
  await page.waitForFunction(() => window.__ff.useGame.getState().phase === 'draw', null, { timeout: 120000 })
  await page.evaluate(() => (window.__ff.rt.warp = 1))
  await sleep(6000) // let the camera settle
  await page.screenshot({ path: `/workspace/work/impact/shots/t2_draw_${Q}.png`, timeout: 180000 })
  const hit = await page.evaluate(() => window.__ff.rt.prediction.planeHit)
  console.log('planeHit', hit)
  // project a horizontal stroke 4 m wide at the crossing height onto the screen
  const pts = await page.evaluate(([hx, hy, hz]) => {
    const cam = window.__ff.rt.camera
    const out = []
    for (let i = 0; i <= 12; i++) {
      const x = hx - 2.2 + (4.4 * i) / 12
      const y = hy + 0.15 + Math.sin(i / 12 * Math.PI) * 0.4
      const v = cam.position.clone().set(x, y, hz).project(cam)
      out.push([(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight])
    }
    return out
  }, hit)
  await page.mouse.move(pts[0][0], pts[0][1])
  await page.mouse.down()
  for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 3 })
  await page.mouse.up()
  await sleep(1500)
  const st = await page.evaluate(() => { const s = window.__ff.useGame.getState(); return { segs: s.segmentCount, ink: s.inkUsed, strokes: s.strokes.map(k => k.points.length) } })
  console.log('after mouse draw', JSON.stringify(st))
  await page.screenshot({ path: `/workspace/work/impact/shots/t2_drawn_${Q}.png`, timeout: 180000 })
  await page.click('text=Launch')
  await page.evaluate(() => (window.__ff.rt.warp = 3))
  // sample the flight
  let shots = 0
  for (let k = 0; k < 400; k++) {
    const s = await page.evaluate(() => { const r = window.__ff.rt; return { ph: window.__ff.useGame.getState().phase, p: r.visPos.toArray().map(v => +v.toFixed(2)), hit: r.firstBarrierHit, ts: +r.timeScale.toFixed(2) } })
    if (k % 5 === 0) console.log(JSON.stringify(s))
    if (s.ph === 'flight' && shots === 0 && s.p[2] < -70) { await page.evaluate(() => (window.__ff.rt.warp = 1)); await page.screenshot({ path: `/workspace/work/impact/shots/t2_flight_${Q}.png`, timeout: 180000 }); shots++; await page.evaluate(() => (window.__ff.rt.warp = 3)) }
    if (s.ph === 'flight' && shots === 1 && s.hit > 0) { await page.evaluate(() => (window.__ff.rt.warp = 1)); await sleep(800); await page.screenshot({ path: `/workspace/work/impact/shots/t2_impact_${Q}.png`, timeout: 180000 }); shots++; await page.evaluate(() => (window.__ff.rt.warp = 3)) }
    if (s.ph === 'result') break
    await sleep(250)
  }
  const res = await page.evaluate(() => window.__ff.useGame.getState().result)
  console.log('RESULT', JSON.stringify(res))
  await sleep(1500)
  await page.screenshot({ path: `/workspace/work/impact/shots/t2_result_${Q}.png`, timeout: 180000 })
  console.log('fps', await page.evaluate(() => window.__ff.rt.fps.toFixed(1)))
  console.log('ERRORS:\n' + errors.join('\n'))
  await close()
})().catch((e) => { console.error(e); process.exit(1) })
