export default async ({ shot, ev }) => {
  await ev(() => { const g = G.game; g.save.won = [0, 1, 2]; g.save.plates = Object.keys(g.pegs); for (const k in g.pegs) if (!g.pegs[k].stack.length) g.stock(k, 3); [0, 1, 2].forEach(i => G.sea.u.bea.value[i].set(...[[-3.1, -.9, -13], [4.4, .3, -18], [-7.5, 1.6, -22]][i], 1)); run(10); g.power.w = 1; g.knifeA = 0; g.close(); run(8)
    const S = (r, i, w, k, n) => { const p = g.pegs[k].stack.pop(); if (n) g.flip(p, true); g.setIn(p, i, w) }; S(0, 0, 'c', 'con_near'); S(0, 0, 'a', 'act_keep'); S(0, 1, 'c', 'con_shut'); S(0, 1, 'a', 'act_stop'); S(0, 2, 'c', 'con_ahead', 1); S(0, 2, 'a', 'act_beacon') })
  await ev(() => { stand(-.75, -3.25, G.W.pos('rack')) }); await shot('a_rack')
  await ev(() => { stand(.55, 3.2, G.W.pos('window').setY(1.7)); run(1) }); await shot('b_hall')
  await ev(() => { stand(1.35, -3.3, G.W.pos('hydro')); run(1) }); await shot('c_hydro')
  await ev(() => { stand(-2.6, -2.5, G.W.pos('peg_14')); run(1) }); await shot('d_board')
  await ev(() => { stand(-3.2, 2.0, G.W.pos('gauge_1')); run(1) }); await shot('e_gauges')
  await ev(() => { stand(.35, 10.9, G.W.pos('hook_2')); run(1) }); await shot('f_cabin')
  await ev(() => { stand(.4, 10.5, G.W.pos('bunk')); run(1) }); await shot('g_bunk')
  await ev(() => { stand(-2.3, -1.0, G.game.unitPos()); run(2) }); await shot('h_robbie')
}
