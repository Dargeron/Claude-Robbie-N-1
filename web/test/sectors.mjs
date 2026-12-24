// Each sector must be winnable with the plates the player owns by then, and not by the obvious first guess.
import fs from 'node:fs'
import { Room } from '../src/sim/room.js'; import { parse } from '../src/sim/program.js'; import { Live, RATE } from '../src/sim/live.js'
const src = fs.readFileSync(new URL('../src/game/game.js', import.meta.url), 'utf8'), grab = n => eval('(' + src.match(new RegExp('const ' + n + ' = ([\\s\\S]*?)\\n(?=const|//|export)'))[1] + ')')
const RULE = grab('RULE'), GIFT = grab('GIFT'), START = grab('START'), SECT = ['dark', 'jellyfish', 'nursery', 'listeners', 'gallery', 'valve', 'lights', 'lock']
const room = n => new Room(fs.readFileSync(new URL(`../data/rooms/${n}.txt`, import.meta.url), 'utf8'))
const run = (n, deck, seed, hand) => { const L = new Live(room(n), parse(deck.join('\n')), seed); let i = 0; while (!L.over && i < 9000) { L.beat(hand ? hand(L, i) : 1); i++ } return [L.home ? 'home' : L.snapped ? 'snap' : L.cause, i / RATE] }
const rate = (n, deck, hand, N = 40) => { let ok = 0, t = 0, why = {}; for (let s = 1; s <= N; s++) { const [c, d] = run(n, deck, s * 7919, hand); if (c === 'exit') { ok++; t += d } else why[c] = (why[c] || 0) + 1 } return [ok / N, ok ? t / ok : 0, why] }
const have = i => new Set([...START, ...GIFT.slice(0, i).flat()])
// single and paired rows from the plates in hand: how many ways through are there?
let bad = 0
SECT.forEach((n, i) => {
  const H = [...have(i)], A = H.filter(k => k.startsWith('act')), C = H.filter(k => k.startsWith('con')), rows = []; for (const a of A) { rows.push(RULE[a]); for (const c of C) { rows.push(`${RULE[a]} if ${RULE[c]}`); rows.push(`${RULE[a]} if not ${RULE[c]}`) } }
  const good = [], one = rows.map(r => [r]); const two = []; for (const a of rows) for (const b of A.map(k => RULE[k])) if (a !== b) two.push([a, b])
  const three = i >= 5 ? A.length && C.flatMap(c1 => C.flatMap(c2 => A.flatMap(a1 => A.map(a2 => [`${RULE[a1]} if ${RULE[c1]}`, `${RULE[a2]} if ${RULE[c2]}`, 'move_towards beacon'])))) : []
  for (const d of [...one, ...two, ...three]) { if (run(n, d, 7919)[0] !== 'exit') continue; const r = rate(n, d, null, 12); if (r[0] >= .75) good.push([d, r]) }
  const naive = rate(n, ['move_towards beacon'], null, 40); if (!good.length) { bad++; } good.sort((a, b) => a[0].length - b[0].length || b[1][0] - a[1][0])
  console.log(`${n.padEnd(10)} ${String(good.length).padStart(4)} ways | first guess wins ${(naive[0] * 100).toFixed(0)}% ${JSON.stringify(naive[2])} | e.g. ` + good.slice(0, 3).map(g => `${g[0].join(' / ')} (${(g[1][0] * 100).toFixed(0)}%, ${g[1][1].toFixed(0)}s)`).join('  ;  '))
})
process.exit(bad ? 1 : 0)
