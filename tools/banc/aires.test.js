// Micro-test : aires au sol et tube de jeu (playground=tunnel_tube, bambou) area:highway=* non piétonnes (service, parking…) : lues, colorées selon surface (défaut gris neutre ESTIMÉ), layer lu (rang), non praticables ; building:part dessiné comme partie de bâtiment (LY.part, test parties), pas comme bâtiment.
require('./lib.js').essai('aires', async ({ ouvrir, ok }) => {
  let page = await ouvrir({});
  const a = await page.evaluate(() => { render(1 / 30); return LY.aire.length; });
  ok('sans objet OSM : aucune aire', a === 0, a);
  await page.close();
  page = await ouvrir({ aires: true });
  const r = await page.evaluate(() => { let fills = 0; const cf = ctx.fill.bind(ctx); ctx.fill = (...x) => { fills++; return cf(...x); }; const lb = LY.bld.length; render(1 / 30); ctx.fill = cf;
    return { n: LY.aire.length, sc: LY.aire.map(p => p.sc), rk: LY.aire.map(p => p.rk), up: LY.aire.map(p => !!p.up), fills, bld: LY.bld.length, ed: LY.aire.filter(p => p.ed).length, parts: OSM.feats.filter(f => f.k === 'building:part=yes').length, lp: LY.part.length, sol: [solOf('asphalt'), solOf('gravel'), solOf(null), solOf('xyz'), solOf('sand;grass')] }; });
  ok('cinq aires lues (service, parking, layer 1, tube de jeu)', r.n === 5, r);
  ok('couleur selon surface : asphalt = texture, gravel et sand sourds, sans surface = gris neutre', r.sc[0] === null && r.sc[1] === '#a39b8a' && r.sc[2] === '#8e8f8c' && r.sc[3] === '#c6b48f', r.sc);
  ok('layer 1 : rang 1, dessinée avec les surfaces de rang > 0 ; les autres rang 0', r.rk.join() === '0,0,0,1,3' && r.sc[4] === '#8f8156', r);
  ok('building:part : partie de bâtiment (LY.part), aucun bâtiment ajouté', r.parts === 1 && r.lp === 1 && r.bld === 0, r);
  ok("tube de jeu bambou (level 3) : teinte de la table des matières, liseré sombre", r.sc[4] === "#8f8156" && r.ed === 1, r);
  ok("toutes les aires dessinées", r.fills >= 5, r);
  await page.close();
});
