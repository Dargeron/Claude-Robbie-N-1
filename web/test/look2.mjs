export default async ({ shot, ev }) => {
  await ev(() => run(10)); await shot('a_wake'); await ev(() => { stand(.4, 10.5, G.W.pos('bunk')); run(2) }); await shot('b_bunk'); await ev(() => { stand(.35, 10.9, G.W.pos('hook_2')); run(1) }); await shot('c_hooks')
  await ev(() => { const g = G.game; g.power.w = 1; g.knifeA = 0; g.close(); run(8); stand(-.2, -3.0, G.W.pos('window')); G.game.save.won = [0]; G.game.beastComes(); run(20.5) }); await shot('d_eye')
  await ev(() => { G.game.knifeA = 1; G.game.open(); run(1); stand(1.4, 1.9, G.W.pos('window')); }); await shot('e_silent')
}
