// Micro-test : toit de chaume (roof:material=thatch, engine/noyau/textures.js, propriétaire 24/12) : brins dans le sens de la pente, pans éclairés selon leur orientation, faîtage plus sombre,
// roof:colour d'OSM respectée, cône OSM (conical) à brins rayonnants, rien d'inventé sans roof:shape, motifs fabriqués une seule fois, même image d'une partie à l'autre.
// Capture facultative : CAPTURE=<fichier.jpg> node tools/banc/toit-chaume.test.js
require('./lib.js').essai('toit-chaume', async ({ ouvrir, ok }) => {
  const th = { 'roof:material': 'thatch', 'roof:height': '3' };
  const M = [{ ...th, 'roof:shape': 'gabled' }, { ...th, 'roof:shape': 'conical' }, { ...th, 'roof:shape': 'gabled', 'roof:colour': '#56687a' }, { 'roof:material': 'thatch' }, { ...th, 'roof:shape': 'skillion' }, { 'roof:shape': 'gabled', 'roof:height': '3' }];
  const mesure = async page => page.evaluate(() => { if (synOn) toggleSyn(); G.roofOff = false; cam.g = null; cam.follow = -1; const px = (x, z, w, h, s) => { cam.x = x; cam.z = z; cam.s = s || 12; for (let i = 0; i < 30; i++) render(1 / 30);
      const c = document.createElement('canvas'), W = c.width = Math.round(w * cam.s * DPR), H = c.height = Math.round(h * cam.s * DPR), X = c.getContext('2d'); X.drawImage(cv, Math.round(cv.width / 2 - W / 2), Math.round(cv.height / 2 - H / 2), W, H, 0, 0, W, H);
      const d = X.getImageData(0, 0, W, H).data, l = (i, j) => { const k = (j * W + i) * 4; return .3 * d[k] + .59 * d[k + 1] + .11 * d[k + 2]; }; let m = [0, 0, 0], gx = 0, gz = 0, n = 0, h_ = 0;
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const k = (j * W + i) * 4; for (const q of [0, 1, 2]) m[q] += d[k + q]; gx += Math.abs(l(i + 1, j) - l(i, j)); gz += Math.abs(l(i, j + 1) - l(i, j)); n++; h_ = (h_ * 31 + d[k] + d[k + 1] * 3) % 1000000007; }
      return { m: m.map(v => v / n), lum: (.3 * m[0] + .59 * m[1] + .11 * m[2]) / n, gx: gx / n, gz: gz / n, h: h_ }; };
    const o = { n: px(8, 62.3, 8, 2), s: px(8, 67.7, 8, 2), fait: px(8, 65, 8, .6), bleu: px(52, 62.5, 8, 2), platN: px(74, 62.5, 6, 2), platS: px(74, 67.5, 6, 2), coneE: px(33.3, 65, 1.6, 1.2), coneS: px(30, 68.3, 1.2, 1.6), loin: px(8, 62.3, 8, 2, 3) };
    const g0 = TEX.__gen; for (const s of [3, 6, 9, 13]) px(30, 65, 4, 4, s); o.gen = TEX.__gen - g0;
    const b = LY.bld.find(q => q.kc && q.kc.omb); o.cone = !!b && b.rf.shape === 'cone'; o.nb = LY.bld.filter(q => q.kc).length; o.platSansFaite = LY.bld.filter(q => q.kc && !q.rf).every(q => !q.kc.faits.length); return o; });
  const vue = { width: 800, height: 600 }, page = await ouvrir({ matieres: M }, vue), r = await mesure(page);
  ok('cinq toits en chaume, le toit sans matière garde son dessin ; conical = cône', r.nb === 5 && r.cone, [r.nb, r.cone]);
  ok('brins dans le sens de la pente (faîtage est-ouest : variation en travers bien plus forte qu\'en long)', r.n.gx > 1.6 * r.n.gz && r.s.gx > 1.6 * r.s.gz, [r.n, r.s]);
  ok('cône : brins rayonnants (à l\'est ils sont est-ouest, au sud nord-sud)', r.coneE.gz > 1.3 * r.coneE.gx && r.coneS.gx > 1.3 * r.coneS.gz, [r.coneE, r.coneS]);
  ok('pan au nord plus éclairé que le pan au sud (lumière du nord-ouest) ; faîtage plus sombre que le pan éclairé', r.n.lum > r.s.lum + 15 && r.fait.lum < r.n.lum - 15, [r.n.lum, r.s.lum, r.fait.lum]);
  ok('roof:colour d\'OSM respectée : un chaume bleu-gris reste bleu-gris', r.bleu.m[2] > r.bleu.m[0] + 8 && r.n.m[0] > r.n.m[2] + 15, [r.bleu.m, r.n.m]);
  ok('sans roof:shape : ni pente ni faîtage inventés', r.platSansFaite && Math.abs(r.platN.lum - r.platS.lum) < 14, [r.platN.lum, r.platS.lum]);
  ok('de loin : motif adouci (pas de scintillement), même teinte', r.loin.gx < r.n.gx * 1.1 && Math.abs(r.loin.lum - r.n.lum) < 12, [r.loin, r.n]);
  ok('aucun motif refabriqué en changeant de zoom', r.gen === 0, r.gen);
  if (process.env.CAPTURE) { await page.evaluate(() => { cam.x = 63; cam.z = 65; cam.s = 6; for (let i = 0; i < 40; i++) render(1 / 30); }); await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 80 }); }
  await page.close();
  const p2 = await ouvrir({ matieres: M }, vue), r2 = await mesure(p2);
  ok('même image d\'une partie à l\'autre (aléa à graine fixe)', ['n', 's', 'bleu', 'coneE'].every(k => r[k].h === r2[k].h), [r.n.h, r2.n.h]);
  await p2.close();
});
