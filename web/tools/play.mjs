// Plays the game in a headless browser. node tools/play.mjs <out> <w>x<h> <script.js> [query]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright'); const [out, wh, script, query = ''] = process.argv.slice(2), [w, h] = wh.split('x').map(Number), root = process.env.ROOT || path.resolve(new URL('..', import.meta.url).pathname); fs.mkdirSync(out, { recursive: true })
const TY = { '.js': 'text/javascript', '.html': 'text/html', '.webp': 'image/webp', '.txt': 'text/plain', '.json': 'application/json' }
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; fs.readFile(root + (u === '/' ? '/index.html' : u), (e, d) => { if (e) { s.statusCode = 404; return s.end() } s.setHeader('content-type', TY[path.extname(u) || '.html'] || 'application/octet-stream'); s.end(d) }) }).listen(0)
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--js-flags=--expose-gc', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: w, height: h } }); let errs = 0
p.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver|deprecated/.test(t)) { console.log('[page]', t.slice(0, 1200)); if (m.type() === 'error') errs++ } }); p.on('pageerror', e => { errs++; console.log('[error]', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')) })
await p.addInitScript('window.manual = true'); await p.goto(`http://localhost:${srv.address().port}/?scale=1&${query}`); await p.waitForFunction('window.ready', null, { timeout: 180000 })
await p.evaluate(() => { document.getElementById('w').style.display = 'none'; G.start() }); await p.waitForFunction('window.live', null, { timeout: 180000 })
await p.evaluate(() => {
  const g = G.game, pl = G.player, V = (x, y, z) => new G.THREE.Vector3(x, y, z)
  window.run = (s, f) => { const n = Math.round(s * 60); for (let i = 0; i < n; i++) { if (f && f(i / 60) === false) return i / 60; G.tick(1 / 60, false) } return s }
  window.stand = (x, z, at) => { pl.p.set(x, 0, z); pl.v.set(0, 0, 0); pl.h = 1.66; pl.up = 1; pl.rise = undefined; pl.lock = 0; pl.collide(pl.p); if (at) lookAt(at); G.tick(1 / 60, false) }
  window.lookAt = q => { const e = V(pl.p.x, pl.h, pl.p.z), d = q.clone().sub(e); pl.yaw = Math.atan2(-d.x, -d.z); pl.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) }
  // hands: look at a thing the way a player would, check it is what would be taken, then drag
  window.at = u => { for (let i = 0; i < 3; i++) { lookAt(u.c()); G.tick(1 / 60, false) } if (g.focus !== u) throw new Error('cannot take it: aiming at ' + (g.focus ? (g.focus.o?.name || JSON.stringify(g.focus.sock || g.focus.peg)) : 'nothing') + ' instead of ' + (u.o?.name || JSON.stringify(u.sock || u.peg)) + ' from ' + pl.p.x.toFixed(2) + ',' + pl.p.z.toFixed(2) + ' dist ' + u.c().distanceTo(G.cam.position).toFixed(2)) }
  window.find = n => g.use.find(u => u.o === n || u.o?.name === n); window.pull = (u, dx, dy, s) => { at(u); g.down(); run(s, () => g.move(dx, dy)); g.up(); G.tick(1 / 60, false) }
  const px = new Uint8Array(4), sync = () => { const c = G.r.getContext(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px) }, nap = () => new Promise(r => setTimeout(r, 30))
  window.see = async (n = 2) => { run(.4); for (let i = 0; i < n; i++) { G.tick(1 / 60); sync(); await nap() } return true }
})
const shot = async n => { await p.evaluate(() => see()); await p.screenshot({ path: `${out}/${n}.png`, timeout: 180000 }); console.log('shot', n) }
try { const f = (await import(path.resolve(script))).default; await f({ p, shot, ev: (fn, a) => p.evaluate(fn, a) }) } catch (e) { errs++; console.log('FAILED', e.message.slice(0, 900)) }
console.log(errs ? errs + ' ERRORS' : 'no errors'); await b.close(); srv.close(); process.exit(errs ? 1 : 0)
