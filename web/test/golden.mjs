// Every dive the original game recorded must replay here with the same fingerprint, second by second.
import fs from 'node:fs'
import { Room } from '../src/sim/room.js'
import { parse } from '../src/sim/program.js'
import { dive, makeKit } from '../src/sim/world.js'
const C = new URL('../content/', import.meta.url).pathname
let ok = 0, bad = 0
for (const f of fs.readdirSync(C + 'golden').filter(f => f.endsWith('.json'))) {
  const g = JSON.parse(fs.readFileSync(C + 'golden/' + f)), src = fs.readFileSync(C + 'programs/' + g.program, 'utf8')
  const kit = src.match(/#\s*kit:\s*(.+)/)?.[1].split(',').map(s => s.trim()) ?? []
  const d = dive(new Room(fs.readFileSync(`${C}rooms/${g.room}.room`, 'utf8')), parse(src), g.seed, makeKit(kit))
  const at = g.hashes.findIndex((h, i) => h !== d.hashes[i])
  if (d.hash === g.final_hash && d.result === g.result && d.ticks === g.ticks && at < 0) ok++
  else { bad++; console.log(`DIFFERS ${f}: was ${g.result} at ${g.ticks}, now ${d.result} at ${d.ticks}; first at second ${at}`) }
}
console.log(`${ok} recorded dives match, ${bad} differ`)
process.exit(bad ? 1 : 0)
