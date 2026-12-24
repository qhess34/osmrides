// Micro-test : toits ordinaires (engine/noyau/textures.js, propriétaire 24/12) : motif choisi d'après roof:material (sinon ESTIMÉ d'après teinte et forme), nervures du métal dans la pente, rangs de tuiles en travers,
// roof:colour respectée, plus de rayures horizontales sur un toit plat, même image d'une partie à l'autre. Capture facultative : CAPTURE=<fichier.jpg> node tools/banc/toit-matieres.test.js
require('./lib.js').essai('toit-matieres', async ({ ouvrir, ok }) => {
  const M = [{ 'roof:shape': 'gabled', 'roof:material': 'roof_tiles' }, { 'roof:shape': 'gabled', 'roof:material': 'metal' }, { 'roof:shape': 'flat', 'roof:material': 'concrete' }, { 'roof:shape': 'gabled', 'roof:material': 'wood' }, { 'roof:shape': 'gabled', 'roof:material': 'metal', 'roof:colour': '#56687a' }, { 'roof:shape': 'flat', 'roof:colour': 'red' }, { 'roof:shape': 'gabled', 'roof:colour': 'red' }];
  const mesure = page => page.evaluate(() => { if (synOn) toggleSyn(); G.roofOff = false; cam.g = null; cam.follow = -1;
    const px = (x, z) => { cam.x = x; cam.z = z; cam.s = 13; for (let i = 0; i < 25; i++) render(1 / 30); const W = Math.round(6 * 13 * DPR), H = Math.round(2 * 13 * DPR), d = ctx.getImageData(Math.round(cv.width / 2 - W / 2), Math.round(cv.height / 2 - H / 2), W, H).data;
      const l = (i, j) => { const k = (j * W + i) * 4; return (d[k] + d[k + 1] + d[k + 2]) / 3; }; let gx = 0, gz = 0, n = 0, h = 0, m = [0, 0, 0]; for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { gx += Math.abs(l(i + 1, j) - l(i, j)); gz += Math.abs(l(i, j + 1) - l(i, j)); n++; const k = (j * W + i) * 4; for (const q of [0, 1, 2]) m[q] += d[k + q]; h = (h * 31 + d[k]) % 1000000007; }
      // régularité par ligne : écart-type des moyennes de ligne (rayures horizontales)
      const L = []; for (let j = 0; j < H; j++) { let t = 0; for (let i = 0; i < W; i++) t += l(i, j); L.push(t / W); } const mo = L.reduce((a, b) => a + b, 0) / H; return { gx: gx / n, gz: gz / n, m: m.map(v => v / n), h, ray: Math.sqrt(L.reduce((a, b) => a + (b - mo) ** 2, 0) / H) }; };
    const X = i => (i % 6) * 22 + 8, Z = i => 62.5 + Math.floor(i / 6) * 18, bs = OSM.feats.filter(f => /^w90/.test(f.id)).map(f => LY.bld.find(b => b.pts === f.p));
    return { motifs: bs.map(b => motifToit(b, b.rc || b.col)), p: bs.map((b, i) => px(X(i), Z(i))) }; });
  const vue = { width: 640, height: 480 }, page = await ouvrir({ matieres: M }, vue), r = await mesure(page), p = r.p;
  ok('motif : matière OSM ; sans matière, estimé (toit plat rouge : jamais des tuiles ; à pans rouge : tuiles)', r.motifs.join() === 'tuiles,metal,etancheite,planches,metal,etancheite,tuiles', r.motifs);
  ok('métal : nervures dans la pente (variation surtout en travers)', p[1].gx > 1.5 * p[1].gz, p[1]);
  ok('tuiles : rangs en travers de la pente visibles', p[0].ray > 3, p[0]);
  ok('toit plat : plus de rayures horizontales', p[2].ray < 2, p[2]);
  ok('roof:colour respectée : le métal bleu-gris reste bleu-gris', p[4].m[2] > p[4].m[0] + 12, p[4].m);
  if (process.env.CAPTURE) { await page.evaluate(() => { cam.x = 63; cam.z = 72; cam.s = 4.6; for (let i = 0; i < 40; i++) render(1 / 30); }); await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 80 }); }
  await page.close();
  const p2 = await ouvrir({ matieres: M }, vue), r2 = await mesure(p2); ok('même image d\'une partie à l\'autre', p.every((q, i) => q.h === r2.p[i].h)); await p2.close();
});
