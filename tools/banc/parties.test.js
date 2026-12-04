// Micro-test : parties de bâtiment building:part (engine/noyau/parties.js, docs/ref/decor.md « Parties de bâtiment ») : volume de min_height à height, rang layer, teinte OSM
// (building:colour > colour > roof:colour > building:material > material > roof:material) sinon poteau rond en bois / gris ESTIMÉS, part sous un toit effaçable visible quand il s'efface,
// part qui coïncide avec son bâtiment non dessiné ; sans part : rien. CAPTURE=<fichier.jpg> : vue des poteaux sous le toit effacé.
require('./lib.js').essai('parties', async ({ ouvrir, ok }) => {
  let page = await ouvrir({ toit: true });
  ok('sans building:part : aucune partie', await page.evaluate(() => LY.part.length) === 0);
  await page.close();
  page = await ouvrir({ parties: true });
  const r = await page.evaluate(() => { const P = {}; for (const o of LY.part) P[o.id] = { col: o.col, src: o.src, rond: o.rond, mh: o.mh, h: o.h, rk: o.rk, par: o.par ? (o.par.st ? 'gare' : 'autre') : null, skip: !!o.skip }; return P; });
  ok('sept parties lues', Object.keys(r).length === 7, r);
  ok('poteau rond sans tag : bois sourd ESTIMÉ, dans la gare', r.w141.rond && r.w141.col === '#6b5541' && r.w141.par === 'gare', r.w141);
  ok('building:material=steel : teinte de la table commune', r.w142.col === '#7d8489' && r.w142.src === 'building:material', r.w142);
  ok('colour prime sur material', r.w143.col === '#d8d6d0' && r.w143.src === 'colour', r.w143);
  ok('part à min_height : 3 à 4 m, rang 1 (layer), hors bâtiment, gris ESTIMÉ', r.w144.mh === 3 && r.w144.h === 4 && r.w144.rk === 1 && r.w144.par === null && r.w144.col === '#8e8f8c', r.w144);
  ok('sans hauteur : 3 m ESTIMÉS', r.w147.h === 3 && r.w147.mh === 0, r.w147);
  ok('part qui coïncide avec son bâtiment : non dessiné', r.w145.skip && r.w145.par === 'autre', r.w145);
  const g = await page.evaluate(() => { const v = id => LY.part.find(x => x.id === id), rr = o => { const c = o.pts.slice(0, -1), m = [c.reduce((a, q) => a + q[0], 0) / c.length, c.reduce((a, q) => a + q[1], 0) / c.length], R = c.map(q => Math.hypot(q[0] - m[0], q[1] - m[1])); return [Math.max(...R) - Math.min(...R), R[0], o.pts.length]; };
    const brut = OSM.feats.find(f => f.id === 'w148').p, a = v('w148'); return { col: rr(a), poteau: rr(v('w141')), rect: v('w147').pts.length, brutN: brut.length, ombre: ctx.isPointInPath(a.sh, -5.2, -6), centre: a.m }; });
  ok('colonne irrégulière (13 sommets à 0,1 m, écart de rayon ~10 %) : cercle lisse, rayon = moyenne ~0,535 m', g.col[0] < 1e-9 && Math.abs(g.col[1] - .535) < .04 && g.col[2] === 49 && Math.abs(g.centre[0] + 5.2) < .05, g);
  ok("colonne dessinée avec ombre et teinte (bois ESTIMÉ), part rectangulaire inchangé (5 sommets)", g.ombre && g.rect === 5 && r.w148.col === '#6b5541', g);
  const o = await page.evaluate(() => { const L = []; const f = drawPart, g = drawBld; drawPart = x => { if (!x.skip) L.push(x.id); return f(x); }; drawBld = (b, s) => { L.push(b.st ? 'gare' : 'bat'); return g(b, s); };
    render(1 / 30); drawPart = f; drawBld = g; const a = LY.part.find(x => x.id === 'w144'), sh = (x, z) => ctx.isPointInPath(a.sh, x, z);
    return { L, ombre: [sh(63 + 3.5 * SHX, 2 + 3.5 * SHZ), sh(60.2, .2)] }; });
  ok('parties dessinées avant les toits (sous le toit de leur parent), dans l\'ordre du rang', o.L.indexOf('w141') < o.L.indexOf('gare') && o.L.indexOf('w144') > o.L.indexOf('w147') && !o.L.includes('w145'), o.L);
  ok('ombre balayée de min_height à height (rien sous le pied)', o.ombre[0] && !o.ombre[1], o.ombre);
  const px = async s => page.evaluate(s => { cam.x = -5.2; cam.z = -10; cam.s = s; for (let i = 0; i < 60; i++) render(1 / 10); const c = document.querySelector('#view canvas'), d = c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data; return [d[0], d[1], d[2]]; }, s);
  const bois = [0x6b, 0x55, 0x41], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const p1 = await px(6), p2 = await px(30);
  ok('toit affiché : poteau caché par le toit de la gare', dist(p1, bois) > 40, p1);
  ok('toit effacé (zoom fort) : poteau en bois visible', dist(p2, bois) < 30, p2);
  if (process.env.CAPTURE) { await page.evaluate(() => { cam.x = -6; cam.z = -6; cam.s = 24; for (let i = 0; i < 30; i++) render(1 / 10); }); await page.locator('#view').screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 70 }); }
  await page.close();
});
