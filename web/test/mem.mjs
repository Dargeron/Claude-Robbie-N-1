import { execSync } from 'node:child_process'
const rss = () => execSync("ps -eo rss,args --sort=-rss | grep -E '[c]hrom' | head -4 | awk '{t=\"\"; for(i=3;i<=NF;i++) if ($i ~ /--type/) t=$i; printf \"%d%s \", $1/1024, t}'").toString()
export default async ({ shot, ev, p }) => {
  const r = async n => console.log(n.padEnd(12), rss(), await ev(() => JSON.stringify({ heap: performance.memory?.usedJSHeapSize >> 20, ...G.r.info.memory, prog: G.r.info.programs.length })))
  await r('start'); await ev(() => run(10)); await r('run10'); await ev(() => see()); await r('see'); await ev(() => see()); await r('see2'); await ev(() => run(20)); await r('run20')
  await ev(() => { stand(-3.0, .55, G.game.crank.position); G.game.power.w = 1; G.game.knifeA = 0; G.game.close(); run(5) }); await r('power'); await ev(() => see()); await r('see'); await shot('m1'); await r('shot'); for (let k = 0; k < 3; k++) { await ev(() => see(6)); await r('+20 frames') } await ev(async () => { for (let i = 0; i < 4; i++) { G.rig.probe(G.r, []); await see(1) } }); await r('4 probes')
}
