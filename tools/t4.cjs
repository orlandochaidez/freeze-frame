const { open, sleep } = require('./harness.cjs')
;(async () => {
  const { page, errors, close } = await open({ query: '?q=' + (process.argv[2]||'low') + '&dev', viewport: { width: 960, height: 540 } })
  await page.evaluate(() => { window.__frames = 0; const f = () => { window.__frames++; requestAnimationFrame(f) }; f() })
  await page.click('text=Play')
  for (let i = 0; i < 20; i++) {
    await sleep(4000)
    console.log(await page.evaluate(() => JSON.stringify({ f: window.__frames, ph: window.__ff.useGame.getState().phase, cam: window.__ff.rt.camera.position.toArray().map(v => +v.toFixed(1)) })))
  }
  await close()
})()
