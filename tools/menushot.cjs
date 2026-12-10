// Menu screenshots: phone (390x844) and desktop, with a partly-cleared profile.
const { open, sleep } = require('./harness.cjs')
const F = require('./frames.cjs')
const S = '/workspace/work/impact/shots/'
;(async () => {
  for (const [name, vp, mobile] of [['levels_menu.png', { width: 390, height: 844 }, true], ['levels_menu_desktop.png', { width: 1280, height: 720 }, false]]) {
    const { page, close } = await open({ query: '?q=low', viewport: vp, mobile, touch: mobile, port: 4174 })
    await page.evaluate(() => {
      localStorage.setItem('ff3d_best_first-flight', '1180'); localStorage.setItem('ff3d_best_hot-lap', '1320')
      localStorage.setItem('ff3d_cleared', JSON.stringify(['first-flight', 'hot-lap', 'crosswind', 'offshore']))
      localStorage.removeItem('ff3d_best_crosswind')
      window.__ff.useGame.setState({ challengeId: 'moon-jump', phase: 'free' })
    })
    await sleep(300)
    await page.evaluate(() => window.__ff.useGame.setState({ phase: 'menu' }))
    await F.installFrameCounter(page); await F.waitFrames(page, 4)
    const geo = await page.evaluate(() => { const l = document.querySelector('.challenges'); const c = document.querySelector('.menu-card'); const play = [...document.querySelectorAll('button')].find(b => b.textContent.startsWith('Play')); const r = play.getBoundingClientRect(); return { listH: l.clientHeight, listScroll: l.scrollHeight, card: c.getBoundingClientRect().height, playBottom: r.bottom, vh: innerHeight, locked: document.querySelectorAll('.ch.locked').length, overflowX: [...document.querySelectorAll('.ch')].some(b => b.scrollWidth > b.clientWidth + 1) } })
    console.log(name, JSON.stringify(geo))
    // try clicking a locked one: selection must not change
    await page.locator('.ch.locked').first().click({ force: true }).catch(() => {})
    console.log('after locked click sel =', await page.evaluate(() => window.__ff.useGame.getState().challengeId))
    await page.screenshot({ path: S + name, timeout: 240000 })
    await close()
  }
})().catch((e) => { console.error('FATAL', e); process.exit(1) })
