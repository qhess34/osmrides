// Micro-test (propriétaire 22/12, Vol d'Icare, way 1590758100 : « mon chemin est en layer=1, mon rail en layer=0 et pourtant le rail est au même niveau ») : un chemin de la file de rang
// supérieur à la voie qu'il croise est dessiné au-dessus d'elle et prend le clic ; à rang égal, la voie reste au-dessus et prend le clic (ordre d'avant).
require('./lib.js').essai('rang-file', async ({ ouvrir, ok }) => {
  const lis = () => { cam.g = null; cam.follow = -1; cam.x = 0; cam.z = 14; cam.s = 40; strollers.length = 0; for (let i = 0; i < 3; i++) render(1 / 30);
    const px = (x, z) => ctx.getImageData(Math.round(((x - cam.x) * cam.s + VW / 2) * DPR), Math.round(((z - cam.z) * cam.s + VH / 2) * DPR), 1, 1).data; let e = 0; // saturation la plus forte en travers de la voie : asphalte gris (chemin) ou rail coloré
    for (let x = -1.2; x <= 1.2; x += .05) { const c = px(x, 14); e = Math.max(e, Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2])); }
    const w = cheminA(0, 14, .2); return { teinte: e, sur: !!(w && w.sur), id: w && w.id, loin: !!(cheminA(4, 14, .2) || {}).sur }; };
  let p = await ouvrir({ fileCroise: 1 }), a = await p.evaluate(lis); await p.close();
  ok('chemin de file layer=1 sur une voie sans layer : dessiné au-dessus (aucun rail visible)', a.teinte < 30, a);
  ok('il prend le clic avant la voie', a.sur && a.id === 'w162' && a.loin, a);
  p = await ouvrir({ fileCroise: 0 }); a = await p.evaluate(lis); await p.close();
  ok('à rang égal : la voie reste dessinée au-dessus et prend le clic', a.teinte > 60 && !a.sur && a.id === 'w162', a);
});
