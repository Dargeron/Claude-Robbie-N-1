export default async ({ shot, ev }) => {
  const say = async f => console.log(await ev(f)); await ev(() => { run(10); stand(-3.0, .55, G.game.crank.position); at(G.game.uCrank); G.game.down(); run(6, i => G.game.move(Math.cos(i * 9) * 18, Math.sin(i * 9) * 18)); G.game.up(); stand(-3.0, 2.0, G.game.knife.position); pull(find('knife'), 0, -9, .8); run(8) })
  await ev(() => { stand(.55, 3.2, G.W.pos('window').setY(1.7)); run(1) }); await shot('1_hall'); await ev(() => { stand(-.55, -2.45, G.game.unitPos()); run(2) }); await shot('2_robbie')
  await say(() => { const g = G.game, s = k => g.use.find(u => u.plate === g.pegs[k].stack.at(-1)), put = (k, i, w) => { stand(-2.6, -2.4, s(k).c()); at(s(k)); g.down(); g.up(); run(.3); stand(-1.15, -3.35, G.W.pos(`sock_${i}_${w}`)); at(g.use.find(u => u.sock && u.sock[0] === i && u.sock[1] === w)); g.down(); g.up(); run(.3) }; put('act_left', 0, 'a'); put('con_ahead', 1, 'c'); g.alt(); return JSON.stringify(g.rules()) })
  await say(() => { const g = G.game; stand(2.45, -2.85, g.lever.position); pull(find('lever'), 0, -8, .6); run(5.5); pull(find('release'), 0, -9, .4); run(3.4); return g.state + ' ' + !!g.live })
  await ev(() => { stand(3.0, -.75, G.W.pos('chart')); run(30) }); await shot('3_chart'); await ev(() => { stand(.75, -3.25, G.W.pos('scope')); G.game.pingNow(); run(1.2) }); await shot('4_scope')
  await say(() => { const g = G.game, t = run(150, () => { g.power.w = 1; g.leaks.fill(0); g.steam = 1; return !!g.live }); run(3); return g.outcome + ' ' + t.toFixed(0) }); await ev(() => { stand(-.2, -3.0, G.W.pos('window')) }); await shot('5_window')
  await say(() => { const g = G.game; stand(2.45, -2.85, g.lever.position); pull(find('lever'), 0, 9, .7); run(22); return g.state + ' next awake ' + g.unit.awake })
}
