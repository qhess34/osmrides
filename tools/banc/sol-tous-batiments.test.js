// Micro-test : sol de TOUT bâtiment (04/12, Zeus : « on ne doit pas voir d'herbe dans un building », way 148160405 min_height 5 + escalier 1353118268) : l'emprise d'un building=* (gare, volume à min_height,
// abri effaçable, bâtiment sur un chemin couvert) a un sol plein (b.fl : béton sourd ESTIMÉ, ou floor:material / surface) dessiné dès que le toit n'est plus opaque ; jamais sous un toit opaque ;
// pas sous un auvent building=roof seul, sauf s'il couvre un chemin. Option `solTous`.
require('./lib.js').essai('sol-tous-batiments', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ solTous: true }, { width: 720, height: 420 });
  const r = await page.evaluate(() => {
    const g = id => { const f = OSM.feats.find(f => f.id === id), m = f.p.reduce((a, q) => [a[0] + q[0] / f.p.length, a[1] + q[1] / f.p.length], [0, 0]); return LY.bld.find(b => Math.abs(b.m[0] - m[0]) < .01 && Math.abs(b.m[1] - m[1]) < .01); };
    const B = {}; for (const id of ['w150', 'w151', 'w152', 'w153', 'w155', 'w157']) { const b = g(id); B[id] = { fl: b.fl || null, r: b.r, st: !!b.st, cvb: !!b.cvb, canopy: !!b.canopy }; }
    const coins = (x0, z0, x1, z1) => [[x0 + 1.5, z0 + 1.5], [x1 - 1.5, z0 + 1.5], [x0 + 1.5, z1 - 1.5], [x1 - 1.5, z1 - 1.5]];
    const zones = { w150: coins(-60, 205, -48, 213), w151: coins(-44, 205, -32, 213), w152: coins(-60, 220, -48, 228), w153: coins(-44, 220, -32, 228), w155: coins(-60, 232, -48, 248), w157: [[-4.5, -16], [4.5, -16], [-4.5, 2], [4.5, 2]] };
    const vert = d => d[1] > d[0] + 8 && d[1] > d[2] + 8;
    const verts = (x0, z0, pts, sc) => { let n = 0; for (const [x, z] of pts) { cam.x = x; cam.z = z; cam.s = sc; for (let i = 0; i < 3; i++) render(1 / 30); const d = ctx.getImageData(Math.round(DPR * VW / 2), Math.round(DPR * VH / 2), 1, 1).data; if (vert(d)) n++; } return n; };
    const mesure = () => { const o = {}; for (const id in zones) { for (let i = 0; i < 30; i++) render(1 / 30); o[id] = verts(0, 0, zones[id], 8); } return o; };
    const fills = []; const cf = ctx.fill.bind(ctx); ctx.fill = (...a) => { if (a[0] && a[0].constructor === Path2D && ctx.fillStyle === '#8b8c88' && LY.bld.some(b => b.p === a[0])) fills.push(1); return cf(...a); };
    G.roofOff = false; G.hideSt = false; roofA = 1; hideA = 1; cam.s = 3; cam.x = -54; cam.z = 209; for (let i = 0; i < 5; i++) render(1 / 30); fills.length = 0; render(1 / 30); const ferme = fills.length;
    const ctl = (() => { cam.x = -30; cam.z = 250; cam.s = 8; for (let i = 0; i < 3; i++) render(1 / 30); const d = ctx.getImageData(Math.round(DPR * VW / 2), Math.round(DPR * VH / 2), 1, 1).data; return vert(d); })();
    G.roofOff = true; const sansToit = mesure();
    G.roofOff = false; G.hideSt = true; const sansGare = mesure();
    ctx.fill = cf;
    return { B, ferme, ctl, sansToit, sansGare };
  });
  const FL = '#8b8c88';
  ok('sol béton sourd sous la gare (min_height, level 2), le volume à min_height, le bâtiment effaçable, l\'abri sur un chemin et le bâtiment sur un chemin couvert', ['w150', 'w151', 'w152', 'w155', 'w157'].every(id => r.B[id].fl === FL), r.B);
  ok('auvent building=roof seul (rien dessous) : aucun sol', r.B.w153.canopy && r.B.w153.fl === null, r.B.w153);
  ok('le sol suit le rang du bâtiment (level 2)', r.B.w151.r === 2 && r.B.w157.r === 2 && r.B.w150.r === 0, r.B);
  ok('toit en place : aucun sol dessiné, sauf sous l\'abri w152 (toit translucide à 0,8, un sol à chaque image)', r.ferme === 1, r.ferme);
  ok('contrôle : l\'herbe du terrain est verte', r.ctl, r.ctl);
  ok('toits retirés : pas de vert dans l\'emprise du bâtiment effaçable, du volume à min_height, de l\'abri sur chemin, de la gare', ['w150', 'w151', 'w152', 'w157'].every(id => r.sansToit[id] === 0), r.sansToit);
  ok('toits retirés : l\'auvent seul laisse voir l\'herbe (pas de mur, rien dessous)', r.sansToit.w153 >= 3, r.sansToit);
  ok('« Masquer la gare » : le bâtiment sur un chemin couvert (toit opaque jusque-là) et la gare n\'ont plus de vert', r.sansGare.w155 === 0 && r.sansGare.w157 === 0, r.sansGare);
  await page.close();
});
