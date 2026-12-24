export default async ({ shot, ev }) => {
  await ev(() => { const g = G.game; run(10); g.power.w = 1; g.knifeA = 0; g.close(); run(6); stand(-.15, -3.0, G.W.pos('window')); G.cam.fov = 50; G.cam.updateProjectionMatrix() }); await shot('1_window')
  await ev(() => { G.sea.u.bea.value[0].set(-3.1, -.9, -13, 1); G.sea.u.bea.value[1].set(4.4, .3, -18, 1); G.sea.u.bea.value[2].set(-7.5, 1.6, -22, 1); G.sea.u.bea.value[3].set(1.3, -1.9, -11.5, 1); G.game.save.won = [0, 1]; G.game.beastComes(); run(12) }); await shot('2_beast12'); await ev(() => run(7)); await shot('3_beast19')
  console.log(await ev(() => { run(8); return 'struck ' + G.game.beast.hit + ' power ' + G.game.power.on + ' leaks ' + G.game.leaks })); await ev(() => { G.cam.fov = 68; G.cam.updateProjectionMatrix(); stand(.4, 3.4, G.W.pos('window')) }); await shot('4_struck')
  await ev(() => { G.game.leaks.fill(0); G.game.save.lost = 31; run(20); G.game.ending(); stand(-.15, -3.0, G.W.pos('window')); run(27) }); await shot('5_ending')
}
