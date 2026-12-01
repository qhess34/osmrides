// Micro-test : gabarit réel d'une montagne russe en bois (propriétaire 1/12) : travée 3 m, lit des rails 1,4 m, écartement des rails 1 m ; l'acier garde le sien.
require('./lib.js').essai('bois', async ({ ouvrir, ok }) => {
  // Mesure sur le dessin réel : strip() d'un tronçon droit (axe z, normale x), chemins Path2D relevés point par point.
  const mesure = () => { const pts = new Map(), m0 = Path2D.prototype.moveTo, l0 = Path2D.prototype.lineTo;
    const rec = f => function (x, z) { (pts.get(this) || pts.set(this, []).get(this)).push([x, z]); return f.call(this, x, z); };
    Path2D.prototype.moveTo = rec(m0); Path2D.prototype.lineTo = rec(l0);
    const sm = []; for (let i = 0; i < 12; i++) sm.push({ x: 500, y: 2, z: 500 + i * DS, nx: 1, nz: 0, ux: 0, uz: 0, uy: 1, i: 1000 + i }); sm.trk = 1;
    const o = strip(sm); Path2D.prototype.moveTo = m0; Path2D.prototype.lineTo = l0;
    const xs = p => (pts.get(p) || []).map(q => +(q[0] - 500).toFixed(3));
    const r = xs(o.rail), t = xs(o.ties);
    return { rails: [Math.min(...r), Math.max(...r)], ties: t.length ? [Math.min(...t), Math.max(...t)] : null, deck: DECKW }; };
  const page = await ouvrir({ bois: true });
  const w = await page.evaluate(mesure);
  ok('écartement des rails 1 m', w.rails[1] - w.rails[0] === 1, w.rails);
  ok('lit des rails (traverses) 1,4 m', w.ties && Math.abs(w.ties[1] - w.ties[0] - 1.4) < 1e-6, w.ties);
  ok('travée 3 m', w.deck === 3, w.deck);
  ok('constantes nommées', await page.evaluate(() => WOOD_GAUGE === 1 && WOOD_BED === 1.4 && WOOD_DECK === 3 && SITE.car.w === 1.4));
  await page.setViewportSize({ width: 360, height: 260 });
  await page.evaluate(() => { cam.x = 14; cam.z = 3; cam.s = 30; render(1 / 30); });
  if (process.env.CAPTURE) await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE });
  await page.close();
  const a = await ouvrir({});
  const s = await a.evaluate(mesure);
  ok('acier inchangé : rails à 1,2 m, travée 1,5 m', Math.abs(s.rails[1] - s.rails[0] - 1.24) < 1e-6 && s.deck === 1.5, s);
  await a.close();
});
