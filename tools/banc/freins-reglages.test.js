// Micro-test : réglages des zones de freinage sans canton propre (ZF ; #57 point 4, toutes les zones identiques) : défauts d'avant (arrêt obligatoire, 1 s, approche à 6 m/s),
// GAME.site.zones.<ZF> = {stop:false} (le train continue, gare libre), {hold} (temps d'arrêt), {trim:{v}} (vitesse limite) ; freinsEd() (éditeur) : zones nommées Frein 1…n et gare.
require('./lib.js').essai('freins-reglages', async ({ ouvrir, ok }) => {
  const tour = p => p.evaluate(() => { const t = trains[0], o = trains[1]; o.st = 'garage'; t.st = 'run'; t.s = S_ST; t.v = 0; t.wear = 0; G.wear.chain = G.wear.brake = G.wear.track = 0;
    let arr = 0, vmax = 0, done = false; const a = Math.min(S_BRK + 9, S_HOLD - 3), b = S_HOLD - 2.5;
    for (let i = 0; i < 8000 && !done; i++) { step(.05); if (t.st === 'run' && t.s > S_BRK && t.s < S_HOLD + .5) { if (t.v === 0) arr += .05; if (t.s > a && t.s < b) vmax = Math.max(vmax, t.v); } if (t.st === 'station' && i > 20) done = true; }
    return { ZF, arr: +arr.toFixed(2), vmax: +vmax.toFixed(2), st: t.st, ZFR }; });
  const a = await ouvrir({ freins: true });
  const d = await tour(a), fe = await a.evaluate(() => freinsEd());
  await a.close();
  ok('défaut : le train s\'arrête à ' + d.ZF + ' (au moins 1 s), approche à 6 m/s au plus', d.arr >= 1 && d.vmax <= 6.01 && d.st === 'station' && d.ZFR.stop && d.ZFR.hold === 1, d);
  ok('freinsEd : zones Frein 1, Frein 2 (tronçons sur la carte) et gare, défauts du moteur', fe.zones.map(z => z.name).join() === 'Frein 1,Frein 2' && fe.zones.every(z => z.pts.length > 2) && fe.zones[1].def.stop === true && fe.zones[0].def.stop === false && fe.gare.pts.length > 2, fe.zones.map(z => [z.id, z.name, z.pts.length, z.def]));
  const z = d.ZF, run = async (r) => { const p = await ouvrir({ freins: true, jeu: { version: 1, site: { zones: { [z]: r } } } }); const o = await tour(p); await p.close(); return o; };
  const s = await run({ stop: false });
  ok('stop:false : le train traverse ' + z + ' sans s\'arrêter (gare libre)', s.arr === 0 && s.st === 'station' && !s.ZFR.stop, s);
  const h = await run({ stop: true, hold: 6 });
  const c = await run({ stop: true, hold: 0.5 });
  ok('hold:0,5 : arrêt de moins de 1 s possible', c.arr >= .4 && c.arr < 1 && c.st === 'station', c);
  ok('hold:6 : arrêt de 6 s au moins', h.arr >= 6 && h.arr < 8 && h.st === 'station', h);
  const v = await run({ trim: { v: 3 } });
  ok('trim.v:3 : approche à 3 m/s au plus', v.vmax <= 3.01 && v.vmax > 0 && v.arr >= 1, v);
});
