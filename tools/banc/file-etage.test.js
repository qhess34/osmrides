// Micro-test (propriétaire 15/12, Vol d'Icare : « la file en haut de l'escalier ») : un chemin de la file au-dessus du sol (layer 1) n'est pas redessiné en allée de sable à son rang,
// sable qui recouvrait le sol de la file et la coupait ; le même chemin hors de la file reste une allée (passerelle de rang 1).
require('./lib.js').essai('file-etage', async ({ ouvrir, ok }) => {
  const lis = () => { render(1 / 30); const i = LY.footP.findIndex(P => P && P[0][0] === -20 && P[0][1] === 8); return { allee: i >= 0, rk: i >= 0 ? LY.foot[i].rk : null, qwp: QWP.some(q => q[2] === 'w162') }; };
  let page = await ouvrir({ fileEtage: true }), a = await page.evaluate(lis);
  ok('chemin de file au-dessus du sol : pas d\'allée de sable par-dessus, la file le dessine', !a.allee && a.qwp, a);
  await page.close();
  page = await ouvrir({ fileEtage: 'horsFile' }); a = await page.evaluate(lis);
  ok('même chemin hors de la file : allée dessinée à son rang (comportement d\'avant)', a.allee && a.rk > 0, a);
  await page.close();
});
