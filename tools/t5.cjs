const { open, sleep } = require('./harness.cjs')
;(async () => {
  const { page, errors, close } = await open({ query: '?q=' + (process.argv[2]||'low') + '&dev', viewport: { width: 960, height: 540 } })
  await sleep(3000)
  console.log(await page.evaluate(() => { const r = window.__ff.rt.renderer; r.info.autoReset = true; return JSON.stringify(r.info.render) + ' prog ' + r.info.programs.length + ' geo ' + r.info.memory.geometries + ' tex ' + r.info.memory.textures }))
  console.log(errors.join('\n'))
  await close()
})()
