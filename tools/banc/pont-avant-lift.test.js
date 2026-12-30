'use strict';
// Micro-test : pont transbordeur au bout d'un rail moving placé ENTRE LA GARE ET LE LIFT (SITE.yard.at:'pont', Vol d'Icare, osmrides#74). Le rail est une zone de freinage 'RB' :
// freins serrés, le train vide parti de la gare s'y arrête ; le pont l'emporte ; il entre dans la voie, en ressort, revient sur le circuit et repart vers le lift.
require('./lib.js').essai('pont-avant-lift', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ movs: [[0, 8, 0, 15]], trains: 1, yard: { at: 'pont', device: 'traverser', single: true, side: -1, laneGap: 0, lanes: [{ name: 'Voie 1', d: 3, len: 7, cap: 1 }] } });
  const run = s => page.evaluate(n => { for (let i = 0; i < n * 20; i++) step(.05); }, s);
  const act = (a, v) => page.evaluate(([a, v]) => window.act(a, v), [a, v]);
  const et = () => page.evaluate(() => { const t = trains[0]; return { st: t.st, s: +t.s.toFixed(1), z: tZone(t), lane: t.lane, anch: +ANCH.toFixed(1), mvr: MVR.length, R: [+R0.toFixed(1), +R1.toFixed(1)] }; });
  let e = await et();
  ok('rail du pont = way moving (8 m), sans rail mobile en double', e.mvr === 0 && Math.abs(e.R[1] - e.R[0] - 7) < .6, e);
  await act('zone', 'RB:m'); await act('zone', 'RB:k'); await act('depart'); await run(20); e = await et();
  ok('freins du rail serrés : le train parti de la gare s\'arrête sur le pont', e.st === 'run' && e.z === 'RB' && Math.abs(e.s - e.anch) < .1, e);
  await act('pos', '1'); await run(20); await act('zone', 'RB:k'); await act('zone', 'L1:d'); await run(20); e = await et();
  ok('pont sur la voie : le train est emporté puis garé', e.st === 'garage' && e.lane === 0 && e.z === 'L1', e);
  await act('depart'); await run(3); ok('rail du pont hors du circuit : aucun départ', (await et()).st === 'garage', await et());
  await act('zone', 'L1:d'); await run(20); await act('pos', '0'); await run(12); e = await et();
  ok('retour : le train retrouve le circuit et repart vers le lift', e.st === 'run' && e.s > e.anch, e);
  const j = await page.evaluate(() => $('log').textContent); ok('journal : aucun nom de variable du code (« VEHICULES », 23/12)', /trains retenus avant le pont/.test(j) && !/VEHICULES/.test(j), j.slice(0, 300));
  await run(120); e = await et(); ok('tour à vide terminé en gare', e.st === 'station', e);
  await page.close();
  // voie pleine (Vol d'Icare, 5 trains, 23/12) : le train arrêté sur le rail du pont n'est pas emporté vers une voie occupée
  const p2 = await ouvrir({ movs: [[0, 8, 0, 15]], trains: 2, yard: { at: 'pont', device: 'traverser', single: true, side: -1, laneGap: 0, lanes: [{ name: 'Voie 1', d: 3, len: 7, cap: 1 }] } });
  const v = await p2.evaluate(() => { const go = s => { for (let i = 0; i < s * 20; i++) step(.05); }; act('auto'); act('zone', 'RB:m'); act('zone', 'RB:k'); act('depart'); go(20); act('pos', '1'); go(15);
    return { g: trains[1].st, st: trains[0].st, v: trains[0].v, dev: G.dev.pos, log: /occupée/.test($('log').textContent) }; });
  ok('voie pleine : le pont ne bouge pas, refus expliqué', v.g === 'garage' && v.st === 'run' && v.v === 0 && v.dev === 0 && v.log, v); await p2.close();
  // bout du rail un peu au-delà du pied du lift (même nœud OSM, écart d'arrondi ; Pégase Express, 30/12) : ramené au pied du lift, le jeu démarre
  const p3 = await ouvrir({}); const z0 = await p3.evaluate(() => { const f = mkF(); frameAt(S_LIFT0 + .6, f); const a = [f.p.x, f.p.z]; frameAt(S_LIFT0 - 7, f); return [f.p.x, f.p.z, a[0], a[1]]; }); await p3.close();
  const p4 = await ouvrir({ movs: [z0], trains: 1, yard: { at: 'pont', device: 'traverser', single: true, side: -1, laneGap: 0, lanes: [{ name: 'Voie 1', d: 3, len: 7, cap: 1 }] } });
  const r = await p4.evaluate(() => typeof R1 === 'number' && typeof LANES !== 'undefined' ? { n: LANES.length, ecart: +(R1 - S_LIFT0).toFixed(2) } : null).catch(e => String(e));
  ok('rail dépassant le pied du lift de 0,6 m : ramené au pied du lift', r && r.n === 1 && Math.abs(r.ecart) < .1, r); await p4.close();
});
