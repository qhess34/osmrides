// Micro-test : polygone man_made=tunnel sans tunnel de voie (osmrides#68, #63) : couverture par défaut 'ground' (remblai enherbé), 'roof' (galerie) seulement si layer>0 ;
// matière de la galerie lue dans material / tunnel:material (table commune ROOF_MAT), absente ou inconnue : gris neutre ESTIMÉ sans texture béton.
require('./lib.js').essai('tunnel-poly', async ({ ouvrir, ok }) => {
  const lire = async tags => { const page = await ouvrir({ tunnelPoly: tags });
    const r = await page.evaluate(() => { render(1 / 30); return TUN.filter(t => t.poly).map(t => ({ u: t.under, m: t.mat, c: t.col, conc: t.conc })); }); await page.close(); return r; };
  const A = await lire([{}, { layer: '0' }, { layer: '1' }, { layer: '-1' }, { material: 'brick' }]);
  ok('cinq polygones lus', A.length === 5, A);
  ok('sans layer (ou layer <= 0) : remblai enherbé ground, même avec material', A.filter((_, i) => i !== 2).every(t => t.u === 'ground'), A);
  ok('layer 1 sans material : galerie roof, gris d\'avant #77746c sans texture béton', A[2].u === 'roof' && A[2].c === '#77746c' && !A[2].conc, A[2]);
  const M = ['concrete', 'stone', 'brick', 'wood', 'metal', 'steel', 'iron', 'glass', 'plaster', 'inconnu'];
  const B = [...await lire(M.slice(0, 5).map(material => ({ layer: '1', material }))), ...await lire(M.slice(5).map(material => ({ layer: '1', material })).concat([{ layer: '1', 'tunnel:material': 'stone' }]))];
  ok('chaque matière en galerie roof', B.length === 11 && B.every(t => t.u === 'roof'), B);
  const col = B.slice(0, 10).map(t => t.c), connu = col.slice(0, 9);
  ok('matière reconnue : teinte propre (au moins 7 teintes distinctes, aucune égale au gris par défaut)', new Set(connu).size >= 7 && connu.every(c => c !== '#77746c'), col);
  ok('matière inconnue : gris neutre par défaut', col[9] === '#77746c', col);
  ok('texture béton seulement pour concrete', B[0].conc && B.slice(1).every(t => !t.conc), B.map(t => t.conc));
  ok('tunnel:material lu quand material absent', B[10].c === B[1].c, B[10]);
  { const pf = await ouvrir({ tunnelPoly: [{ layer: '1' }] }); // couverture effacée au zoom, comme les toits (propriétaire 23/12)
    const F = await pf.evaluate(() => { const t = TUN.find(t => t.poly), f0 = ctx.fill, op = z => { let a = null; cam.g = null; cam.follow = -1; cam.s = z; for (let i = 0; i < 60; i++) render(1 / 20); ctx.fill = function (p) { if (p === t.cover) a = Math.max(a || 0, ctx.globalAlpha); return f0.apply(ctx, arguments); }; drawTunnel(t); ctx.fill = f0; return a; }; return [op(6), op(24)]; }); await pf.close();
    ok('couverture du tunnel opaque de loin, effacée au zoom', F[0] > .95 && F[1] !== null && F[1] < .2, F); }
  // polygone layer=1 posé sur un tunnel de voie sans galerie : c'est la voie qui décide (remblai), comme avant ; Zeus (propriétaire 30/11, non-régression)
  const page = await ouvrir({ tunnelPoly: [{ layer: '1' }], tunnelVoie: [[0, 9999]] });
  const V = await page.evaluate(() => { render(1 / 30); return TUN.filter(t => t.poly).map(t => t.under); }); await page.close();
  ok('polygone layer=1 sur un tunnel de voie sans galerie : remblai ground (la voie décide)', V.length >= 1 && V.every(u => u === 'ground'), V);
  // matière réglée dans l'éditeur (#74) : GAME.tunnels[<id OSM>].material prime sur OSM, appliquée à chaud (applyGame), retirée = valeur OSM ; tunnel de voie : matière de son way (OSM.attrs rôle tunnel)
  { const pg = await ouvrir({ tunnelPoly: [{ layer: '1', material: 'stone' }], jeu: { tunnels: { w20: { material: 'brick' } } } });
    const R = await pg.evaluate(() => { render(1 / 30); const t = TUN.find(t => t.poly), a = [t.mat, t.col, t.ids.map(o => o.id).join()], g = JSON.parse(JSON.stringify(GM)); g.tunnels = { w20: { material: 'glass' } };
      const r1 = applyGame(g); render(1 / 30); const b = [t.mat, t.col]; delete g.tunnels; const r2 = applyGame(g); return { a, b, c: [t.mat, t.col], r1, r2, osm: t.osm }; }); await pg.close();
    ok('GAME.tunnels prime sur material d\'OSM (brique), id w20', R.a[0] === 'brick' && R.a[1] === '#8a6558' && R.a[2] === 'w20' && R.osm === 'stone', R);
    ok('changée à chaud (verre), retirée = pierre d\'OSM, sans reconstruction', R.b[0] === 'glass' && R.b[1] === '#7f9aa3' && R.c[0] === 'stone' && R.r1.chaud.includes('tunnels') && !R.r1.reconstruire.length && !R.r2.reconstruire.length, R); }
  { const pg = await ouvrir({ tunnelVoie: [[100, 130]], tunnelAttrs: [{ role: 'tunnel', id: 'w31', v: 2, l: 30, t: { 'tunnel:material': 'brick' }, s: [99, 131] }], jeu: { tunnels: { w31: { material: 'wood' } } } });
    const R = await pg.evaluate(() => { const t = TUN.find(t => !t.poly); return t && { ids: t.ids.map(o => o.id).join(), osm: t.osm, mat: t.mat, col: t.col }; }); await pg.close();
    ok('tunnel de voie : objet OSM (way w31) et matière lus (tunnel:material), réglage de l\'éditeur appliqué (bois)', R && R.ids === 'w31' && R.osm === 'brick' && R.mat === 'wood' && R.col === '#7a6248', R); }
});
