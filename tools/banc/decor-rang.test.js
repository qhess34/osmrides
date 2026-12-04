// Micro-test : un décor image se compare à l'ordre vertical commun des bâtiments (rang layer / level, puis hauteur à rang égal) : au-dessus d'un toit de rang et de
// hauteur inférieurs, dessous sinon (égalité : ordre d'avant, sous le toit). Cas du « pilier » OSM building=yes sous la statue (propriétaire 04/12). Option decorsBat.
require('./lib.js').essai('decor-rang', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ decorsBat: true });
  await page.waitForFunction(() => GM.decors.every(d => decorImg(d.src)), null, { timeout: 5000 });
  const S = await page.evaluate(() => { // ordre de dessin : toits (w90 à w94) et décors e1 à e5
    cam.x = -32; cam.z = -70; cam.s = 3; G.wx.type = 'sun'; wet = 0;
    let on = false; const a0 = appel, seq = [], dr = ctx.drawImage, f = ctx.fill, roofs = new Map(LY.bld.map(b => [b.p, b])), ids = new Map(OSM.feats.map(q => [q.id, q]));
    const imgs = new Set(GM.decors.map(d => decorImg(d.src))), nom = (x) => GM.decors.reduce((b, d) => Math.hypot(d.x - x, d.z + 70) < Math.hypot(b.x - x, b.z + 70) ? d : b).id;
    appel = (n, ...a) => { if (n === 'objets') on = true; return a0(n, ...a); }; // ombres des bâtiments avant : ignorées
    ctx.fill = function (...a) { const b = roofs.get(a[0]); if (b && on) { const q = OSM.feats.find(q => q.p && q.p[0][0] === b.bb[0] && q.p[0][1] === b.bb[2]); if (q && /^w9/.test(q.id)) seq.push(q.id); } return f.apply(this, a); };
    ctx.drawImage = function (im, ...a) { if (imgs.has(im)) { const T = this.getTransform(); const x = (T.e / DPR - VW / 2) / cam.s + cam.x; const id = nom(x); if (on && /^e/.test(id) && Math.abs(GM.decors.find(d => d.id === id).x - x) < .01) seq.push(id); } return dr.call(this, im, ...a); };
    render(1 / 30); appel = a0; ctx.fill = f; ctx.drawImage = dr; return seq;
  });
  const p = id => S.indexOf(id), apres = (d, b) => p(d) > p(b), avant = (d, b) => p(d) >= 0 && p(d) < p(b);
  ok('journal complet (cinq toits, cinq décors)', ['w90', 'w91', 'w92', 'w93', 'w94', 'e1', 'e2', 'e3', 'e4', 'e5'].every(i => p(i) >= 0), S);
  ok('rang supérieur (e1, rang 1 sur un toit de rang 0) : au-dessus du toit', apres('e1', 'w90'), S);
  ok('rang égal, hauteur supérieure (e2, 5 m sur un toit de 2 m) : au-dessus du toit', apres('e2', 'w91'), S);
  ok('rang égal, au sol (e3, haut 0) : sous le toit', avant('e3', 'w92'), S);
  ok('rang et hauteur égaux (e4) : ordre d\'avant, sous le toit', avant('e4', 'w93'), S);
  ok('rang inférieur au toit (e5 rang 1, toit layer 2) : sous le toit', avant('e5', 'w94'), S);
  await page.close();
});
