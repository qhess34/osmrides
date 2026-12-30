'use strict';
// Micro-test : haies vues du ciel (engine/noyau/textures.js, propriétaire 30/12 : « les haies sont mal dessinées ») : feuillage et non trait uni, rive éclairée au nord-ouest, ombre au sud-est,
// bouts nets, haie fermée vide au milieu, même dessin d'une partie à l'autre. Option `haies`.
require('./lib.js').essai('haies', async ({ ouvrir, ok }) => {
  const mesure = page => page.evaluate(() => { if (synOn) toggleSyn(); cam.g = null; cam.follow = -1; G.wx.next = 1e6; trees.length = 0;
    const px = (x, z, w, h, s = 20) => { figeMvT = -1e9; cam.x = x; cam.z = z; cam.s = s; for (let i = 0; i < 6; i++) render(1 / 30); const W = Math.round(w * s * DPR), H = Math.round(h * s * DPR), d = ctx.getImageData(cv.width / 2 - W / 2, cv.height / 2 - H / 2, W, H).data, m = [0, 0, 0]; let q = 0, n = d.length / 4, k = 0;
      for (let i = 0; i < d.length; i += 4) { for (const c of [0, 1, 2]) m[c] += d[i + c] / n; q += d[i + 1] ** 2 / n; k = (k * 31 + d[i] + d[i + 1] * 7) >>> 0; } return { m, e: Math.sqrt(Math.max(0, q - m[1] ** 2)), k }; };
    return { n: LY.hedge.length, dessus: px(50, 90, 6, .8), nord: px(50, 89.52, 8, .2), sud: px(50, 90.48, 8, .2), ombre: px(50, 91, 6, .2), herbe: px(50, 94, 6, .5), bout: px(39.7, 90, .3, .6), coin: px(80, 85, .5, .5), milieu: px(95, 90, 4, 4), bordF: px(95, 85, 4, .6), massif: px(115, 90, 4, 4), massifN: px(115, 85.15, 6, .2), massifS: px(115, 94.85, 6, .2), massifO: px(109.4, 90, .4, 4) }; });
  const vue = { width: 640, height: 480 }, lum = o => .3 * o.m[0] + .59 * o.m[1] + .11 * o.m[2], p = await ouvrir({ haies: true }, vue), r = await mesure(p); await p.close();
  const L = Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'n').map(([k, v]) => [k, +lum(v).toFixed(1)]));
  ok('haies lues', r.n === 4, r.n); ok('feuillage : vert sourd, jamais uni', r.dessus.e > 6 && r.dessus.m[1] > r.dessus.m[0] && r.dessus.m[1] > r.dessus.m[2] && r.dessus.m[1] < 130, r.dessus);
  ok('rive nord éclairée, rive sud sombre, ombre au sol au sud', L.nord > L.sud + 6 && L.ombre < L.herbe - 12, L);
  ok('bout net : herbe juste après', L.bout > L.herbe - 12, L); ok('angle plein, haie fermée vide au milieu', L.coin < L.herbe - 12 && L.milieu > L.herbe - 12 && L.bordF < L.herbe - 12, L);
  ok('area=yes : massif plein, rive nord éclairée, rien hors du contour', L.massif < L.herbe - 12 && r.massif.e > 6 && L.massifN > L.massifS + 6 && L.massifO > L.herbe - 12, L);
  const q = await ouvrir({ haies: true }, vue), r2 = await mesure(q); await q.close(); ok('même dessin d\'une partie à l\'autre', r.dessus.k === r2.dessus.k);
});
