// Micro-test : eau et arbres vus du ciel (engine/noyau/textures.js, propriétaire 24/12) : eau sourde (bleu-vert, jamais vive) sans couture entre deux carreaux ; houppier éclairé du nord-ouest, irrégulier ;
// ombres qui ne s'additionnent pas ; mêmes arbres et mêmes motifs d'une partie à l'autre. Option `eauArbres`.
require('./lib.js').essai('eau-arbres', async ({ ouvrir, ok }) => {
  const mesure = page => page.evaluate(() => { if (synOn) toggleSyn(); cam.g = null; cam.follow = -1; G.wx.next = 1e6;
    const px = (x, z, w, h, s) => { figeMvT = -1e9; /* saut isolé : dessin direct, jamais la copie d'une couche figée (1 niveau d'écart) */ cam.x = x; cam.z = z; cam.s = s; for (let i = 0; i < 6; i++) render(1 / 30); const W = Math.round(w * s * DPR), H = Math.round(h * s * DPR), d = ctx.getImageData(Math.round(cv.width / 2 - W / 2), Math.round(cv.height / 2 - H / 2), W, H).data; const m = [0, 0, 0]; let q = 0; for (let k = 0; k < d.length; k += 4) { for (const c of [0, 1, 2]) m[c] += d[k + c]; q = (q * 31 + d[k]) % 1000000007; } return { m: m.map(v => v / (W * H)), h: q, d: [...d], W, H }; };
    const saut = c => { const X = c.getContext('2d'), n = c.width, a = X.getImageData(0, 0, n, n).data, D = (i, j, k, l) => { let s = 0; for (const c of [0, 1, 2]) s += Math.abs(a[(j * n + i) * 4 + c] - a[(l * n + k) * 4 + c]); return s; }; let b = 0, r = 0; for (let j = 0; j < n; j++) { b += D(n - 1, j, 0, j) + D(j, n - 1, j, 0); r += D(200, j, 201, j) + D(j, 200, j, 201); } return b / r; };
    const eau = px(60, 90, 12, 12, 8), o = { eau: eau.m, eauH: eau.h, saut: saut(TEXC['mat|eau']), n: trees.length, pos: trees.map(t => [t.x, t.z, t.r].map(v => v.toFixed(2)).join()).join('|').slice(0, 400) };
    const t = trees.find(t => Math.abs(t.x - 100) < .1); const no = px(t.x - t.r * .4, t.z - t.r * .3, 1.4, 1.4, 14), se = px(t.x + t.r * .4, t.z + t.r * .3, 1.4, 1.4, 14); o.no = no.m; o.se = se.m; o.arbreH = no.h;
    const u = trees.filter(t => t.x > 118), s1 = px(u[0].x + u[0].r * 1.9, u[0].z + u[0].r * 1.4, .4, .4, 14); o.ombre = s1.m;
    const g0 = TEX.__gen; for (const s of [3, 6, 12, 20]) px(100, 90, 4, 4, s); o.gen = TEX.__gen - g0; return o; });
  const lum = m => .3 * m[0] + .59 * m[1] + .11 * m[2], opt = { eauArbres: true }, vue = { width: 640, height: 480 }, page = await ouvrir(opt, vue), r = await mesure(page); await page.close();
  ok('eau : bleu-vert sourd', r.eau[2] > r.eau[0] + 15 && Math.max(...r.eau) < 150 && Math.max(...r.eau) - Math.min(...r.eau) < 75, r.eau);
  ok('eau : pas de couture entre deux carreaux (écart au bord comme à l\'intérieur)', r.saut < 1.35, r.saut);
  ok('arbre : vert sourd, éclairé du nord-ouest', lum(r.no) > lum(r.se) + 12 && r.no[1] > r.no[0] && r.no[1] > r.no[2], [r.no, r.se]);
  ok('aucun motif refabriqué en changeant de zoom', r.gen === 0, r.gen);
  const p2 = await ouvrir(opt, vue), r2 = await mesure(p2); await p2.close();
  ok('même eau, mêmes arbres d\'une partie à l\'autre', r.n > 1 && r.pos === r2.pos && r.eauH === r2.eauH && r.arbreH === r2.arbreH, [r.n, r2.n, r.eauH === r2.eauH, r.arbreH === r2.arbreH]);
});
