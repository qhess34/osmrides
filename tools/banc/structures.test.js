// Micro-test : structures man_made=structure (1/12) : ordre vertical par rapport au niveau de la voie sur leur emprise (niveauVoieSous) et rendu en profilés IPN (acier).
require('./lib.js').essai('structures', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ structureNiveaux: true });
  const r = await page.evaluate(() => { const ids = OSM.feats.filter(f => f.k === 'man_made=structure').map(f => f.id), seq = [], f0 = drawStruct, a0 = appel; let objets = false;
    appel = (n, ...a) => { if (n === 'objets') objets = true; return a0(n, ...a); };
    let strokes = 0, styles = new Set(); const cs = ctx.stroke.bind(ctx); ctx.stroke = (...a) => { strokes++; styles.add(ctx.strokeStyle); return cs(...a); };
    drawStruct = o => { seq.push([LY.str.indexOf(o), objets ? 'dessus' : 'dessous']); return f0(o); };
    render(1 / 30); drawStruct = f0; appel = a0; ctx.stroke = cs;
    return { ids, lv: LY.str.map(o => o.lv), vl: LY.str.map(o => fournit('niveauVoieSous', null, o.pts)), seq, strokes, styles: styles.size, geom: LY.str.map(o => !!(o.g && o.g.W && o.g.X)) }; });
  ok('trois structures level 1 lues', r.ids.length === 3 && r.lv.every(l => l === 1), r);
  ok('niveau de voie sous l\'emprise : 2 sous le lift, aucune voie au milieu, 1 sous le retour', r.vl[0] === 2 && r.vl[1] === null && r.vl[2] === 1, r.vl);
  const pos = i => (r.seq.find(q => q[0] === i) || [])[1];
  ok('level 1 sous une voie de niveau 2 : dessinée sous le rail', pos(0) === 'dessous', r.seq);
  ok('level 1 sans voie dessous : au-dessus comme avant', pos(1) === 'dessus', r.seq);
  ok('level 1 sous une voie de niveau 1 : au-dessus', pos(2) === 'dessus', r.seq);
  ok('acier en poutrelles : géométrie de poutres et d\'entretoises, plusieurs profilés (traits, teintes), pas un aplat', r.geom.every(Boolean) && r.strokes >= 15 && r.styles >= 3, { g: r.geom, strokes: r.strokes, styles: r.styles });
  await page.setViewportSize({ width: 360, height: 260 });
  await page.evaluate(() => { cam.x = 14; cam.z = 3; cam.s = 30; render(1 / 30); });
  if (process.env.CAPTURE) await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE });
  await page.close();
});
