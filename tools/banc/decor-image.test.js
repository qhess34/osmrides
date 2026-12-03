// Micro-test : décors en fichiers image (GAME.decors, propriétaire 03/12, docs/ref/decor.md « Décors images ») : image dessinée à sa place, à l'échelle et tournée ;
// ombre générée depuis la silhouette (canal alpha) dans la direction du soleil (SHX, SHZ), intensité selon la météo, aucune ombre au sol ; ordre vertical commun
// (rang, puis hauteur à rang égal, avec la voie) ; aucune image : rendu sans décor. Option decors du constructeur. CAPTURE=<fichier.jpg> : une vue.
require('./lib.js').essai('decor-image', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ decors: true });
  await page.waitForFunction(() => GM.decors.every(d => decorImg(d.src)), null, { timeout: 5000 });
  // journal d'une image : tronçons de voie (rang, hauteur), décors (id, transformation), ombres de décors (canevas, alpha, position), repère « objets »
  const r = await page.evaluate(() => {
    cam.x = 10; cam.z = 10; cam.s = 6; G.wx.type = 'sun'; wet = 0;
    const seq = [], e = EXTENSIONS.find(x => x.dessinObjet), d0 = e.dessinObjet, a0 = appel, di = ctx.drawImage;
    const imgs = new Set(GM.decors.map(d => decorImg(d.src))), near = (x, z) => GM.decors.reduce((b, d) => Math.hypot(d.x - x, d.z - z) < Math.hypot(b.x - x, b.z - z) ? d : b).id, shs = new Map(GM.decors.map(d => [d, d.id]));
    e.dessinObjet = (o, s) => { if (chunks.includes(o)) seq.push({ t: 'voie', r: o.r || 0, h: o.h }); return d0(o, s); };
    appel = (n, ...a) => { if (n === 'objets') seq.push({ t: 'objets' }); return a0(n, ...a); };
    ctx.drawImage = function (im, ...a) { const T = this.getTransform(), k = DPR * cam.s;
      if (imgs.has(im)) { const cx = (T.e / DPR - VW / 2) / cam.s + cam.x, cz = (T.f / DPR - VH / 2) / cam.s + cam.z; seq.push({ t: 'img', id: near(cx, cz), cx, cz, ang: Math.atan2(T.b, T.a) * 180 / Math.PI, w: a[2], h: a[3] }); }
      else for (const [d, id] of shs) { const o = DECOR_SH.get(d); if (o && o.cv === im) seq.push({ t: 'ombre', id, a: this.globalAlpha, x0: a[0], z0: a[1], w: a[2], h: a[3] }); }
      return di.call(this, im, ...a); };
    render(1 / 30); e.dessinObjet = d0; appel = a0; ctx.drawImage = di;
    const cv = DECOR_SH.get(GM.decors[1]).cv, g = cv.getContext('2d'), px = (x, y) => g.getImageData(x, y, 1, 1).data[3];
    return { seq: seq.map(q => Object.assign({}, q)), SHX, SHZ, dry: 1 - wet * .8, sil: { coin: px(0, 0), centre: px(cv.width >> 1, cv.height >> 1), w: cv.width, h: cv.height }, h1: decorH(GM.decors[0], decorImg(GM.decors[0].src)) };
  });
  const S = r.seq, at = f => S.findIndex(f), img = id => S.find(q => q.t === 'img' && q.id === id), sh = id => S.find(q => q.t === 'ombre' && q.id === id);
  const i1 = img('d1'), i2 = img('d2');
  ok('image dessinée à sa place (centre x, z) et à l\'échelle (m)', i1 && Math.abs(i1.cx + 30) < .01 && Math.abs(i1.cz + 20) < .01 && i1.w === 10, i1);
  ok('h absent : proportions de l\'image (200 x 100 px -> 10 x 5 m)', Math.abs(r.h1 - 5) < 1e-6 && Math.abs(i1.h - 5) < 1e-6, r.h1);
  ok('image tournée de angle degrés (sens horaire vu du ciel)', i2 && Math.abs(i2.ang - 30) < .01, i2);
  ok('au sol (haut 0) : aucune ombre', !sh('d1'));
  const o2 = sh('d2'), ex = (Math.cos(Math.PI / 6) * 10 + Math.sin(Math.PI / 6) * 5) / 2;
  ok('ombre de la silhouette étirée vers le soleil (SHX, SHZ) sur toute la hauteur', o2 && Math.abs(o2.x0 - (20 - ex)) < .01 && Math.abs(o2.w - (2 * ex + 6 * r.SHX)) < .01 && o2.h > 6 * r.SHZ, { o2, ex });
  ok('ombre : intensité des autres ombres selon la météo (0,3 x dry)', o2 && Math.abs(o2.a - .3 * r.dry) < 1e-6, o2 && o2.a);
  ok('ombre : canal alpha de l\'image (coins transparents, centre opaque)', r.sil.coin === 0 && r.sil.centre > 200, r.sil);
  const obj = at(q => q.t === 'objets');
  ok('ombres dessinées avant la voie et les décors (sol)', at(q => q.t === 'ombre') < obj && at(q => q.t === 'img') > obj, { obj });
  const p2 = at(q => q.t === 'img' && q.id === 'd2'), p3 = at(q => q.t === 'img' && q.id === 'd3'), v0 = S.map((q, i) => q.t === 'voie' ? i : -1).filter(i => i >= 0);
  const bas = v0.filter(i => S[i].h < 6), haut = v0.filter(i => S[i].h > 6);
  ok('rang égal : trié avec la voie par la hauteur (après les tronçons plus bas, avant les plus hauts)', bas.length && haut.length && Math.max(...bas) < p2 && Math.min(...haut) > p2, { p2, bas: bas.length, haut: haut.length });
  ok('rang 1 : au-dessus de toute la voie de rang 0', p3 > Math.max(...v0), { p3 });
  const n = await page.evaluate(() => { const L = GM.decors; GM.decors = []; let k = 0; const di = ctx.drawImage; ctx.drawImage = function (...a) { k++; return di.apply(this, a); }; render(1 / 30); ctx.drawImage = di; GM.decors = L; return k; });
  ok('sans décor : aucune image dessinée par le noyau', n === 0, n);
  if (process.env.CAPTURE) { await page.evaluate(() => { cam.x = 16; cam.z = 30; cam.s = 14; render(1 / 30); }); await page.screenshot({ path: process.env.CAPTURE, quality: 70, clip: { x: 150, y: 150, width: 500, height: 300 } }); }
  await page.close();
});
