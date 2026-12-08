// Mobile-size + touch emulation test (Playwright hasTouch/isMobile + CDP touch events).
const { open, sleep } = require('./harness.cjs')
const F = require('./frames.cjs')
const S = '/workspace/work/impact/shots/'
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)
;(async () => {
  const { page, errors, close } = await open({ query: '?q=medium&dev', viewport: { width: 390, height: 844 }, touch: true, mobile: true })
  await F.installFrameCounter(page)
  log('coarse pointer:', await page.evaluate(() => matchMedia('(pointer: coarse)').matches))
  await F.waitFrames(page, 3)
  await page.screenshot({ path: S + 'mobile_menu.png', timeout: 240000 })
  await page.tap('button:has-text("Play")')
  await page.evaluate(() => (window.__ff.rt.warp = 10))
  await F.waitPhase(page, 'draw')
  await page.evaluate(() => (window.__ff.rt.warp = 1))
  log('settled', await F.settleCam(page))
  const hit = await page.evaluate(() => window.__ff.rt.prediction.planeHit)
  // a V-shaped catch net around the crossing point
  const world = [[hit[0] - 2.4, hit[1] + 1.6, hit[2]], [hit[0] - 1.2, hit[1] + 0.2, hit[2]], [hit[0], hit[1] - 0.3, hit[2]], [hit[0] + 1.2, hit[1] + 0.2, hit[2]], [hit[0] + 2.4, hit[1] + 1.6, hit[2]]]
  const scr = await F.projectStroke(page, world)
  const pts = []
  for (let i = 0; i < scr.length - 1; i++) for (let k = 0; k < 4; k++) pts.push([scr[i][0] + (scr[i + 1][0] - scr[i][0]) * k / 4, scr[i][1] + (scr[i + 1][1] - scr[i][1]) * k / 4])
  pts.push(scr[scr.length - 1])
  const cdp = await page.context().newCDPSession(page)
  const tp = (x, y) => [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(...pts[0]) })
  for (const p of pts.slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(...p) }); await sleep(30) }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await F.waitFrames(page, 3)
  const st = await page.evaluate(() => { const s = window.__ff.useGame.getState(); return { segs: s.segmentCount, ink: +s.inkUsed.toFixed(2), pts: s.strokes.map(k => k.points.map(p => p.map(v => +v.toFixed(2)))) } })
  log('TOUCH DRAW', JSON.stringify(st))
  await page.screenshot({ path: S + 'mobile_draw.png', timeout: 240000 })
  await page.tap('button:has-text("Launch")')
  await page.evaluate(() => (window.__ff.rt.warp = 6))
  await F.waitPhase(page, 'result')
  log('RESULT', JSON.stringify(await page.evaluate(() => window.__ff.useGame.getState().result)))
  await page.evaluate(() => (window.__ff.rt.warp = 1)); await F.waitFrames(page, 6)
  await page.screenshot({ path: S + 'mobile_result.png', timeout: 240000 })
  log('ERRORS:\n' + errors.join('\n'))
  await close(); log('DONE')
})().catch((e) => { console.error('FATAL', e); process.exit(1) })
