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
  // polygone layer=1 posé sur un tunnel de voie sans galerie : c'est la voie qui décide (remblai), comme avant ; Zeus (propriétaire 30/11, non-régression)
  const page = await ouvrir({ tunnelPoly: [{ layer: '1' }], tunnelVoie: [[0, 9999]] });
  const V = await page.evaluate(() => { render(1 / 30); return TUN.filter(t => t.poly).map(t => t.under); }); await page.close();
  ok('polygone layer=1 sur un tunnel de voie sans galerie : remblai ground (la voie décide)', V.length >= 1 && V.every(u => u === 'ground'), V);
});
