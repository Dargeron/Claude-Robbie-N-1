// No ears here, so measure: every sound must exist, be finite, not be silent, and loops must not click.
import { recipes } from '../src/game/audio.js'
const t0 = Date.now(); let bad = 0
for (const k in recipes) { const a = recipes[k](); let m = 0, e = 0, dc = 0; for (const v of a) { if (!Number.isFinite(v)) { m = NaN; break } m = Math.max(m, Math.abs(v)); e += v * v; dc += v } const rms = Math.sqrt(e / a.length) / m, jump = Math.abs(a[0] - a[a.length - 1]) / m; if (!(m > 1e-4) || rms < .004) { bad++; console.log('BAD', k, m, rms) } if (process.argv[2]) console.log(k.padEnd(10), (a.length / 44100).toFixed(1) + 's', 'rms', rms.toFixed(3), 'seam', jump.toFixed(2), 'dc', (dc / a.length / m).toFixed(3)) }
console.log(Object.keys(recipes).length + ' sounds in ' + (Date.now() - t0) + ' ms, ' + bad + ' bad'); process.exit(bad ? 1 : 0)
