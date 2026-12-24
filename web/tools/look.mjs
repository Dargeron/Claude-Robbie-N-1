// node tools/look.mjs <out dir> <w>x<h> view:state ...
import { build } from 'esbuild'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const [out, wh, ...views] = process.argv.slice(2), [w, h] = wh.split('x').map(Number), root = path.resolve(new URL('..', import.meta.url).pathname)
fs.mkdirSync(out, { recursive: true }); await build({ entryPoints: [root + '/src/look.js'], bundle: true, format: 'esm', outfile: root + '/build/look.js', logLevel: 'error' })
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; if (u === '/') { s.setHeader('content-type', 'text/html'); return s.end('<body style="margin:0;background:#000;overflow:hidden"><script type=module src=build/look.js></script>') } fs.readFile(root + u, (e, d) => { if (e) { s.statusCode = 404; return s.end() } s.setHeader('content-type', u.endsWith('.js') ? 'text/javascript' : u.endsWith('.webp') ? 'image/webp' : 'application/octet-stream'); s.end(d) }) }).listen(0)
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h } })
p.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log('[page]', t.slice(0, 1500)) }); p.on('pageerror', e => console.log('[error]', e.message))
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.ready', null, { timeout: 120000 })
for (const v of views) { const [a, s] = v.split(':'), t = Date.now(); console.log(v, await p.evaluate(([a, s]) => shot(a, s), [a, s]), ((Date.now() - t) / 1000).toFixed(1) + 's'); await p.screenshot({ path: `${out}/${a}_${s}.png`, timeout: 120000 }) }
await b.close(); srv.close()
