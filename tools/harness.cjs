const http = require('http'), fs = require('fs'), path = require('path')
const { chromium } = require('/tmp/pwt/node_modules/playwright')
const BASE = '/arcade/freeze-frame-preview/'
const DIST = path.join(__dirname, '..', 'dist')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.hdr': 'application/octet-stream', '.png': 'image/png', '.wasm': 'application/wasm' }
function serve(port = 4173) {
  return new Promise((res) => {
    const s = http.createServer((req, rsp) => {
      let u = decodeURIComponent(req.url.split('?')[0])
      if (!u.startsWith(BASE)) { rsp.writeHead(404); return rsp.end() }
      let f = path.join(DIST, u.slice(BASE.length) || 'index.html')
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
      if (!fs.existsSync(f)) { rsp.writeHead(404); return rsp.end() }
      rsp.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' })
      fs.createReadStream(f).pipe(rsp)
    }).listen(port, () => res(s))
  })
}
async function open(opts = {}) {
  const server = await serve(opts.port || 4173)
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'] })
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: !!opts.touch, isMobile: !!opts.mobile })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  await page.goto('http://localhost:' + (opts.port || 4173) + BASE + (opts.query || ''))
  await page.waitForFunction(() => !document.querySelector('.loading'), null, { timeout: 120000 })
  return { browser, page, errors, close: async () => { await browser.close(); server.close() } }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
module.exports = { open, sleep }
