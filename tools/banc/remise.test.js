// Micro-test : sol intérieur des remises (1/12) : un bâtiment OSM qui contient une voie hors circuit (garage, voie décorative OSM.deco) a une dalle sous les rails (b.fl, drawFloors,
// crochet voiesHorsCircuit) ; sans voie dedans, ou voie hors bâtiment : aucun sol ; rail mobile sur man_made=structure inchangé. Capture facultative : CAPTURE=<fichier.png>
require('./lib.js').essai('remise', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ remise: true }, { width: 720, height: 420 });
  const r = await page.evaluate(() => { const o = {}; for (const f of OSM.feats) { const b = LY.bld.find(b => b.p && OSM.feats.indexOf(f) >= 0 && b.m && Math.abs(b.m[0] - f.p.reduce((a, q) => a + q[0], 0) / f.p.length) < .01 && Math.abs(b.m[1] - f.p.reduce((a, q) => a + q[1], 0) / f.p.length) < .01); if (b) o[f.id] = { fl: b.fl || null, yd: !!b.yd }; }
    const fills = []; const cf = ctx.fill.bind(ctx); ctx.fill = (...a) => { if (a[0] && a[0].constructor && ctx.fillStyle === '#8b8c88') fills.push(1); return cf(...a); };
    G.roofOff = true; for (let i = 0; i < 40; i++) render(1 / 30); ctx.fill = cf;
    return { o, fills: fills.length, hook: [].concat(...appel('voiesHorsCircuit')).length, roofA: roofA }; });
  ok('bâtiment sur la voie de garage : sol béton sourd, toit effaçable', r.o.w40 && r.o.w40.fl === '#8b8c88' && r.o.w40.yd, r.o);
  ok('bâtiment sans aucune voie : sol béton aussi (règle de tout bâtiment, 04/12) mais toit jamais effacé (non effaçable : sol jamais dessiné)', r.o.w41 && r.o.w41.fl === '#8b8c88' && !r.o.w41.yd, r.o);
  ok('bâtiment sur une voie décorative immobile : sol et toit effaçable ; voie décorative hors bâtiment : aucun bâtiment, aucun sol de plus', r.o.w42 && r.o.w42.fl === '#8b8c88' && r.o.w42.yd && Object.values(r.o).filter(v => v.fl).length === 3, r.o);
  ok('crochet voiesHorsCircuit : garage + deux voies décoratives ; dalles des deux remises dessinées toit effacé, pas celle du bâtiment non effaçable (2 par image, 40 images au plus)', r.hook === 3 && r.fills >= 2 && r.fills <= 80 && r.roofA < .01, { hook: r.hook, fills: r.fills, roofA: r.roofA });
  if (process.env.CAPTURE) { await page.setViewportSize({ width: 360, height: 260 }); await page.evaluate(() => { cam.x = 4; cam.z = 14; cam.s = 14; G.roofOff = true; for (let i = 0; i < 40; i++) render(1 / 30); });
    await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE }); }
  await page.close();
  const p2 = await ouvrir({});
  const q = await p2.evaluate(() => { for (let i = 0; i < 3; i++) render(1 / 30); return { fl: LY.bld.filter(b => b.fl).length, lanes: LANES.length, fr: chunks.reduce((n, o) => n + o.bu.filter(u => LANES.some(l => dPl(u.x, u.z, l.path.filter(q => q.d > 20).map(q => [q.x, q.z])) < .3)).length, 0), bz: BZ.filter(b => /^L\d/.test(b.id)).length, circ: chunks.reduce((n, o) => n + o.bu.length, 0) }; });
  ok('voie de garage hors de tout bâtiment : aucun sol', q.lanes === 1 && q.fl === 0, q);
  ok('voie de garage : rail nu, ni frein ni pneu inventé (31/12) ; ceux du circuit restent', q.fr === 0 && q.bz === 0 && q.circ > 0, q);
  await p2.close();
  const p3 = await ouvrir({ pont: true, structure: true });
  const t = await p3.evaluate(() => { for (let i = 0; i < 3; i++) render(1 / 30); return { fl: LY.bld.filter(b => b.fl).length, str: LY.str.length }; });
  ok('rail mobile (pont transbordeur) sur man_made=structure : structures dessinées comme avant, aucun sol de remise', t.fl === 0 && t.str === 2, t);
  const w = await p3.evaluate(() => { const t = trains[1], o = Object.assign({}, t); chunks.forEach(c => { if (c.sw) c.r = 2; }); RK_SW = null; t.st = 'garage'; t.g = VL; const sur = rkHors(t, 0); t.g = LANES[0].end; const voie = rkHors(t, 0); Object.assign(t, o); return { sur, voie, yd: RK_YD }; });
  ok('rail mobile sur une couche plus haute que les voies de garage : le train qu\'il porte passe au-dessus de lui (31/12)', w.sur === 2 && w.voie === w.yd, w);
  await p3.close();
});
