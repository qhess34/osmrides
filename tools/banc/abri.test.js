// Micro-test (propriétaire 24/12, La Revanche des Pirates : « l'abri de la file d'attente n'est pas matérialisé ») : un amenity=shelter fermé d'OSM est un toit ouvert, comme building=roof :
// rang de son layer / level, teinte lue dans OSM (roof:colour, roof:material, colour, material) sinon gris ESTIMÉ, effacé au zoom avec un contour fin ; rien avec « Toits retirés ».
require('./lib.js').essai('abri', async ({ ouvrir, ok }) => {
  const lis = () => {
    const px = (x, z) => { const c = ctx.getImageData(Math.round((x - cam.x) * cam.s + VW / 2) * DPR, Math.round((z - cam.z) * cam.s + VH / 2) * DPR, 1, 1).data; return [c[0], c[1], c[2]]; };
    const vue = s => { cam.g = null; cam.follow = -1; cam.x = -16; cam.z = 6; cam.s = s; for (let i = 0; i < 80; i++) render(1 / 20); };
    const d = (a, b) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0), B = LY.bld.filter(b => b.abri).map(b => ({ x: b.m[0], r: b.r, h: b.h, col: b.rc || b.col, st: !!b.st, fade: !!b.fade, canopy: b.canopy }));
    vue(9); const loin = px(-16, 6); vue(24); const pres = px(-16, 6), bord = px(-16, 4); act('roof'); vue(24); const bordSans = px(-16, 4);
    return { B, loin, pres, contour: d(bord, bordSans) }; };
  let p = await ouvrir({ abri: { level: '1', 'roof:colour': 'blue' } }), a = await p.evaluate(lis); await p.close();
  ok('abri fermé dessiné comme un toit ouvert, ligne ouverte non', a.B.length === 2 && a.B.every(b => b.canopy && b.fade), a.B);
  const f = a.B.find(b => b.x < -10) || {}, g = a.B.find(b => b.x > -10) || {};
  ok('rang lu dans level, couleur lue dans roof:colour', f.r === 1 && f.col === '#56687a', f);
  ok('abri collé à la gare : ce n\'est pas la gare ; sans tag : gris ESTIMÉ, 3 m', g.st === false && g.col === '#85837c' && g.h === 3, g);
  ok('toit visible de loin (bleu), effacé de près', a.loin[2] - a.loin[0] > 10 && a.pres[2] - a.pres[0] < 10, a);
  ok('de près, contour de l\'emprise ; absent avec « Toits retirés »', a.contour > 40, a.contour);
  p = await ouvrir({ abri: { material: 'wood' } }); a = await p.evaluate(lis); await p.close();
  ok('sans roof:* : matière material de l\'abri, rang 0', a.B.some(b => b.col === '#7a6248' && b.r === 0), a.B);
  p = await ouvrir({ abri: { shelter_type: 'pergola', material: 'wood' } }); a = await p.evaluate(lis); await p.close();
  ok('shelter_type=pergola : végétation, vert même en bois ; effacée de près', a.loin[1] > a.loin[0] + 8 && a.loin[1] > a.loin[2] + 12 && Math.abs(a.loin[1] - a.pres[1]) + Math.abs(a.loin[2] - a.pres[2]) > 20 && a.contour > 40, a);
  p = await ouvrir({ abriBati: true, abri: { amenity: 'shelter', layer: '1' } }); a = await p.evaluate(lis); await p.close();
  ok('building=yes + amenity=shelter (OzIris w1580412870) : abri', a.B.length === 1 && a.B[0].canopy && a.B[0].r === 1 && a.B[0].h === 3, a.B);
  p = await ouvrir({ abriBati: true, abri: { layer: '1' } }); a = await p.evaluate(lis); const file = await p.evaluate(() => LY.bld.map(b => [b.file, b.pts.some(q => SEGS.some(g => dPl(q[0], q[1], g.P) < 9)) && SEGS.some(g => g.P.some((c, i) => i && [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1].some(t => pipXZ(b.pts, g.P[i - 1][0] + (c[0] - g.P[i - 1][0]) * t, g.P[i - 1][1] + (c[1] - g.P[i - 1][1]) * t))))])); await p.close();
  ok('bâtiment ordinaire au-dessus de la file : même contour de près ; toits hors de la file non concernés', a.B.length === 0 && a.contour > 40 && file.some(q => q[0]) && file.every(q => !!q[0] === q[1]), [a.contour, file]);
  p = await ouvrir({ abri: { level: '1' }, abriVoisin: true });
  const m = await p.evaluate(() => { const b = LY.bld.find(b => b.abri && b.m[0] < -10), v = LY.bld.find(o => o.pts.some(q => q[0] === -4 && q[1] === 12));
    const sur = (o, x, z, q) => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineWidth = .3; const r = ctx.isPointInStroke(pourtour(o, q), x, z); ctx.restore(); return r; };
    return ['sol', 'toit'].map(q => [sur(b, -22, 8.1, q), sur(b, -20, 4, q), sur(v, -4, 8.1, q), sur(b, -10, 8.1, q), sur(v, -16, 8.1, q)]); }); await p.close();
  ok('deux toits qui se recouvrent : pourtour de l\'ensemble, aucun mur intérieur', m.every(q => q.join() === 'true,true,true,false,false'), m);
});
