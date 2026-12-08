const { open, sleep } = require('./harness.cjs')
const settle = require('./settle.cjs')
;(async () => {
  const { page, errors, close } = await open({ query: '?q=low&dev', viewport: { width: 960, height: 540 } })
  await page.click('text=Play')
  await page.evaluate(() => (window.__ff.rt.warp = 8))
  await page.waitForFunction(() => window.__ff.useGame.getState().phase === 'draw', null, { timeout: 60000 })
  await page.evaluate(() => (window.__ff.rt.warp = 1))
  console.log('settled', await settle(page))
  const hit = await page.evaluate(() => window.__ff.rt.prediction.planeHit)
  const proj = async () => page.evaluate(([hx, hy, hz]) => {
    const cam = window.__ff.rt.camera
    const out = []
    for (let i = 0; i <= 6; i++) { const v = cam.position.clone().set(hx - 2 + i * 4 / 6, hy, hz).project(cam); out.push([(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]) }
    return { out, cam: cam.position.toArray(), fov: cam.fov }
  }, hit)
  const a = await proj(); await sleep(1500); const b = await proj()
  console.log(JSON.stringify(a)); console.log(JSON.stringify(b))
  const pts = b.out
  await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down()
  for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 4 })
  await page.mouse.up(); await sleep(500)
  console.log(JSON.stringify(await page.evaluate(() => window.__ff.useGame.getState().strokes)))
  console.log(errors.join('\n'))
  await close()
})().catch((e) => { console.error(e); process.exit(1) })
