export default async ({ shot, ev }) => {
  await ev(() => run(.1)); await ev(() => run(9.2)); await shot('01_wake')
  await ev(() => { stand(0, 8.2, G.W.pos('window')) }); await shot('02_corridor')
  await ev(() => { stand(0, 4.4, G.W.pos('window')) }); await shot('03_dark_hall')
  console.log(await ev(() => { stand(-3.0, .55, G.game.crank.position); const u = G.game.uCrank; at(u); G.game.down(); run(9, () => G.game.move(9, 7)); G.game.up(); return 'wheel ' + G.game.power.w.toFixed(2) })); await shot('04_crank')
  console.log(await ev(() => { stand(-3.0, 2.0, G.game.knife.position); pull(find('knife'), 0, -9, .8); run(4); return 'power ' + G.game.power.on + ' v ' + G.game.power.v.toFixed(2) })); await shot('05_power')
  await ev(() => { stand(.4, 3.4, G.W.pos('window')); run(3) }); await shot('06_hall')
  await ev(() => { stand(-.9, -2.45, G.game.unitPos()); run(2) }); await shot('07_robbie')
}
