const { open, sleep } = require('./harness.cjs')
const F = require('./frames.cjs')
const Q = process.argv[2] || 'high'
;(async () => {
  const { page, errors, close } = await open({ query: '?q=' + Q, viewport: { width: 960, height: 540 } })
  await F.installFrameCounter(page)
  await page.click('button:has-text("Free drive")')
  await page.evaluate(() => window.__ff.useGame.setState({ cameraMode: 'free' }))
  await F.waitFrames(page, 3)
  const views = [[4.5, 1.2, -5.5, 'front'], [-4, 1.6, 6, 'rear'], [6.5, 0.6, 0.5, 'side']]
  for (const [dx, dy, dz, name] of views) {
    await page.evaluate(([dx, dy, dz]) => { const c = window.__ff.rt.camera; const p = window.__ff.rt.visPos; c.position.set(p.x + dx, p.y + dy, p.z + dz) }, [dx, dy, dz])
    await F.waitFrames(page, 4)
    await page.screenshot({ path: `/workspace/work/impact/shots/car_${name}_${Q}.png`, timeout: 240000 })
  }
  console.log(errors.join('\n'))
  await close()
})().catch((e) => { console.error(e); process.exit(1) })
