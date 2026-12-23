// Micro-test (Menhir Express, 23/12) : attraction créée par l'éditeur, accès réduit au point d'entrée de la file, qui débouche sur une zone piétonne : les arrivants partent de la
// bouche du couloir et entrent dans la file ; jamais d'aller-retour entrée -> bouche -> entrée (ils se bloquaient face à face).
require('./lib.js').essai('acces-point', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ accesPoint: true });
  const r = await page.evaluate(() => { act('speed', 0); G.wx.next = 1e6; if (!G.open) act('open'); let bloque = 0; const pos = new Map();
    for (let i = 0; i < 20 * 180; i++) { step(.05); if (i % 200 === 0) for (const v of G.queue) { if (v.mode !== 'app') continue; const p = pos.get(v); if (p && Math.hypot(p[0] - v.x, p[1] - v.z) < .05) bloque++; pos.set(v, [v.x, v.z]); } }
    return { bouche: QS.mouthAt, acces: SITE.approach[0].pts, entres: G.queue.filter(v => v.mode === 'q').length + G.stats.riders, bloque }; });
  ok('la file est prolongée dans la zone, l\'accès commence à sa bouche', !!r.bouche && r.acces.length === 1 && Math.hypot(r.acces[0][0] - r.bouche[0], r.acces[0][1] - r.bouche[1]) < .01, r);
  ok('les arrivants entrent dans la file, aucun ne reste bloqué', r.entres > 3 && r.bloque === 0, r);
  await page.close();
});
