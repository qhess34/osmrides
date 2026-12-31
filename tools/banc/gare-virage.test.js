'use strict';
/* Micro-test (sans navigateur) : virage serré qui bute sur la gare droite (propriétaire, 31/12, Zeus : « un soucis avec ce rail »). Le raccord est une courbe tangente à la gare, qui reste droite ;
   sans virage à l'entrée de la gare, rien ne change (aucun raccord courbe). */
const I = require('../../editor/import-osm.js');
let f = 0; const ok = (n, c, d) => { if (!c) f++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(d))); };
const LAT = 49, LON = 2, kx = 111320 * Math.cos(LAT * Math.PI / 180);
function essai(arrivee) { // gare de 18 m vers l'est depuis (0, 0)
  const N = [], W = []; let nid = 1; const n = q => { N.push({ type: 'node', id: nid, version: 1, lat: LAT - q[1] / 111320, lon: LON + q[0] / kx }); return nid++; };
  const w = (id, nodes, t) => W.push({ type: 'way', id, version: 1, nodes, tags: Object.assign({ roller_coaster: 'track' }, t) });
  const a = n([0, 0]), b = n([18, 0]), c = n([40, 0]), d = n([60, 15]), e = n([60, 60]), g = n([40, 80]), A = arrivee.map(n);
  w(1, [a, b], { 'roller_coaster:track': 'station' }); w(2, [b, c], { 'roller_coaster:track': 'lift_hill' }); w(3, [c, d, e, g, ...A, a]);
  const rel = { type: 'relation', id: 99, version: 1, tags: { type: 'site', name: 'Essai', attraction: 'roller_coaster' }, members: W.map(q => ({ type: 'way', ref: q.id, role: '' })) };
  const els = I.mergeElements([[...N, ...W, rel]]), X = I.build(els, JSON.stringify(I.deduceSpec(els, { rel: 99 }).spec)), C = X.res.cps.map(q => [Number(q[0]), Number(q[2])]), L = C.length;
  const cap = i => { const u = C[(i + L) % L], v = C[(i + 1 + L) % L]; return Math.atan2(v[1] - u[1], v[0] - u[0]); };
  const angle = i => { const q = cap(i) - cap(i - 1); return Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) * 180 / Math.PI; };
  return { arrivee: [-3, -2, -1, 0].map(i => +angle(i).toFixed(1)), gare: Math.max(...[1, 2, 3, 4].map(angle)) };
}
const v = essai([[-20, 60], [-7, 9], [-5.6, 3.8], [-3.4, 1.2]]); // arrivée de Zeus : 76° en 7 m
ok('virage : aucun angle de plus de 33° entre deux points (41° au mètre avant)', Math.max(...v.arrivee) < 33, v);
ok('virage : le dernier angle avant la gare n\'est plus le plus fort', v.arrivee[2] <= Math.max(...v.arrivee.slice(0, 2)) + 1, v);
ok('gare droite', v.gare < 1, v);
const d = essai([[-60, 60], [-60, 10], [-40, 0]]); ok('arrivée droite : reste droite', Math.max(...d.arrivee) < 1, d);
console.log(f ? 'FAIL (' + f + ')' : 'PASS'); process.exit(f ? 1 : 0);
