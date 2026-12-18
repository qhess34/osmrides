// Micro-test : sol d'un chemin dans un bâtiment (04/12, escalier de Zeus way 1353118268) : tout chemin / escalier dans l'emprise d'un bâtiment OSM, ou escalier couvert (building_passage),
// a une bande de sol (SOLB) sous lui : surface OSM (solOf ; asphalt = texture), sinon béton ; largeur = chemin dessiné (bordure comprise) + 0,6 m ; dessinée seulement toit effacé ; hors bâtiment : rien. Capture : CAPTURE=<fichier>
require('./lib.js').essai('sol-batiment', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ solBat: true }, { width: 720, height: 420 });
  const r = await page.evaluate(() => { const o = { n: SOLB.length, items: SOLB.map(s => ({ w: +s.wf().toFixed(2), rk: s.rk, col: typeof s.col === 'string' ? s.col : 'motif' })) };
    const bats = LY.bld.map(b => ({ yd: !!b.yd, m: b.m && b.m.map(v => Math.round(v)) }));
    const strokes = []; const st0 = ctx.stroke.bind(ctx); ctx.stroke = (...a) => { if (Math.abs(ctx.lineWidth - 1.9) < .01 || Math.abs(ctx.lineWidth - 3.6) < .01) strokes.push({ w: ctx.lineWidth, a: ctx.globalAlpha }); return st0(...a); };
    G.roofOff = false; roofA = 1; hideA = 1; render(1 / 30); const ferme = strokes.length; strokes.length = 0;
    G.roofOff = true; for (let i = 0; i < 40; i++) render(1 / 30); ctx.stroke = st0;
    return Object.assign(o, { bats, ferme, ouvert: strokes.length, alphas: strokes.map(s => s.a), roofA, hide: SOLB.map(s => +s.h().toFixed(2)) }); });
  ok('deux bandes de sol : l\'escalier building_passage et le chemin dans le bâtiment (rien hors bâtiment)', r.n === 2, r);
  ok('largeur = chemin dessiné + 0,3 m de chaque côté (escalier 1 m : 1,3 + 0,6 = 1,9 ; allée width 2 lue dans ses tags : 2 + 0,4 + 0,6 + 0,6 = 3,6)', r.items.some(i => Math.abs(i.w - 1.9) < .01) && r.items.some(i => Math.abs(i.w - 3.6) < .01), r.items);
  ok('matière = surface OSM : asphalt -> texture, paving_stones -> pierre (jamais l\'herbe)', r.items.some(i => i.col === 'motif') && r.items.some(i => i.col === '#8f8577'), r.items);
  ok('le bâtiment qui abrite un chemin est effaçable ; celui sans chemin non', r.bats.filter(b => b.yd).length >= 1, r.bats);
  ok('toit fermé : aucune bande ; toit effacé : les deux bandes dessinées, opaques', r.ferme === 0 && r.ouvert >= 2 && r.hide.every(h => h < .05), { ferme: r.ferme, ouvert: r.ouvert, hide: r.hide });
  if (process.env.CAPTURE) { await page.setViewportSize({ width: 360, height: 260 }); await page.evaluate(() => { cam.x = -54; cam.z = 105; cam.s = 16; G.roofOff = true; for (let i = 0; i < 40; i++) render(1 / 30); });
    await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE }); }
  await page.close();
  const p2 = await ouvrir({});
  const q = await p2.evaluate(() => { for (let i = 0; i < 3; i++) render(1 / 30); return SOLB.length; });
  ok('sans chemin dans un bâtiment : aucun sol', q === 0, q);
  await p2.close();
});
