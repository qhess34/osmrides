// Micro-test : highway=* dessinés par type (propriétaire 04/12, engine/noyau/types-osm.js) : largeur (width OSM, sinon table ESTIMÉE), surface (tag surface, sinon par type), marquage,
// ordre vertical (layer), inconnu = gris neutre 2 m, rien sur la file ni sur les allées. Option `voies`. Capture facultative : CAPTURE=<fichier.jpg> node tools/banc/voies-types.test.js
require('./lib.js').essai('voies-types', async ({ ouvrir, ok }) => {
  let page = await ouvrir({});
  const a = await page.evaluate(() => { render(1 / 30); return LY.road.length; });
  ok('sans objet OSM : aucune voie', a === 0, a);
  await page.close();
  page = await ouvrir({ voies: true }, { width: 900, height: 420 });
  const r = await page.evaluate(() => { let st = 0; const cs = ctx.stroke.bind(ctx); ctx.stroke = (...x) => { st++; return cs(...x); }; render(1 / 30); ctx.stroke = cs;
    const R = LY.road.map(p => ({ w: p.vw, c: p.vc, m: p.vm, rk: p.rk, n: p.pts.length, z: p.pts[0][1] })), by = z => R.find(q => q.z === z);
    return { n: R.length, res: by(120), path: by(126), cyc: by(132), trk: by(138), svc: by(144), ter: by(150), inc: by(156), file: R.filter(q => q.n === 5).length, foot: LY.foot.length, st, asph: solOf('asphalt'), gravel: solOf('gravel'), ground: solOf('ground'), cw: solOf('concrete') }; });
  ok('sept voies dessinées (file et allée exclues)', r.n === 7 && r.file === 0, r);
  ok('residential : 5,5 m ESTIMÉ, asphalte texturé, axe discontinu', r.res.w === 5.5 && r.res.c === null && r.res.m === 'axe', r.res);
  ok('path width 1,8 + surface gravel : largeur et teinte OSM', r.path.w === 1.8 && r.path.c === r.gravel && r.path.m === null, r.path);
  ok('cycleway : 2,2 m asphalte ; track : 3 m terre, bande d\'herbe', r.cyc.w === 2.2 && r.cyc.c === null && r.trk.w === 3 && r.trk.c === r.ground && r.trk.m === 'herbe', [r.cyc, r.trk]);
  ok('service width 6 : 6 m (OSM) au lieu de 3,5 m', r.svc.w === 6 && r.svc.c === null, r.svc);
  ok('tertiary layer 2 : rang 2 (ordre vertical commun)', r.ter.rk === 2 && r.ter.w === 6, r.ter);
  ok('type inconnu : 2 m gris neutre', r.inc.w === 2 && r.inc.c === '#8e8f8c', r.inc);
  ok('footway : allée du moteur (LY.foot), pas dans LY.road', r.foot >= 1, r.foot);
  ok('rendu : des traits sont dessinés', r.st > 10, r.st);
  if (process.env.CAPTURE) { await page.evaluate(() => { if (synOn) toggleSyn(); cam.x = -25; cam.z = 141; cam.s = 9; for (let i = 0; i < 40; i++) render(1 / 30); });
    await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 70 }); }
  await page.close();
});
