'use strict';
// Fiche d'import déduite de la relation type=site (osmrides#54, docs/ref/import-osm.md) : extrait synthétique, sans navigateur ni réseau.
// Circuit fermé de 4 tronçons + une voie de garage et une voie isolée membres hors circuit, gare dans un bâtiment, file (entrance=main), sortie (entrance=exit), escalier.
const I = require('../../editor/import-osm.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const LAT = 45, LON = 5, KX = 111320 * Math.cos(LAT * Math.PI / 180), ll = (x, z) => ({ lat: +(LAT - z / 111320).toFixed(7), lon: +(LON + x / KX).toFixed(7) });
function extrait(o) {
  o = o || {}; const E = [], node = (id, x, z, tags) => E.push(Object.assign({ type: 'node', id, version: 1 }, ll(x, z), tags ? { tags } : {})), way = (id, nodes, tags) => E.push({ type: 'way', id, version: 1, nodes, tags });
  const ring = []; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]); for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
  const ids = ring.map((q, k) => { node(1001 + k, q[0], q[1]); return 1001 + k; }); ids.push(ids[0]);
  const cut = [0, 3, 12, 28, ids.length - 1], role = ['station', 'lift_hill', null, 'brake_run'], rc = t => Object.assign({ roller_coaster: 'track' }, t);
  // o.sens : tronçon de gare dessiné à contresens
  for (let i = 0; i < 4; i++) { const n = ids.slice(cut[i], cut[i + 1] + 1); way(10 + i, o.sens && i === 0 ? n.slice().reverse() : n, rc(role[i] ? { 'roller_coaster:track': role[i] } : {})); }
  node(2001, -5, -8); node(2002, 30, -8); node(2003, 30, 8); node(2004, -5, 8); way(20, [2001, 2002, 2003, 2004, 2001], { building: 'yes' });          // gare
  node(2011, 100, 60); node(2012, 110, 60); node(2013, 110, 70); node(2014, 100, 70); way(24, [2011, 2012, 2013, 2014, 2011], { building: 'yes' });     // autre bâtiment, ne contient pas la gare
  node(2101, -30, -20); node(2102, -10, -20, { entrance: 'main' }); way(21, [2101, 2102], { highway: 'footway', oneway: 'yes' });                       // file
  node(2103, -30, -30); way(25, [2103, 2101], { highway: 'footway', oneway: 'yes' });                                                                   // début de file, chaîné avant w21
  node(2201, 40, -20, { entrance: 'exit' }); node(2202, 60, -20); way(22, [2201, 2202], { highway: 'footway', oneway: 'yes' });                         // sortie
  node(2301, 70, -20); node(2302, 70, -25); way(23, [2301, 2302], { highway: 'steps', oneway: 'yes' });                                                  // escalier
  if (o.ele) { // ele sur la gare (4 nœuds : médiane 10), une montée de 5 m, retour ; o.ele === 'part' : nœuds de la montée sans ele
    const ev = { 1001: 10, 1002: 10, 1003: 10, 1004: 10, 1008: 13, 1013: 15, 1016: 15, 1020: 12, 1030: 11 }; for (const e of E) if (e.type === 'node' && ev[e.id] != null && !(o.ele === 'part' && ev[e.id] > 11 && e.id > 1010)) e.tags = { ele: String(ev[e.id]).replace('13', '13,0 m') };
    if (o.ele === 'sansgare') for (const e of E) if (e.type === 'node' && e.id < 1005) delete e.tags; }
  node(3001, 200, 0); node(3002, 210, 0); way(30, [3001, 3002], rc({ 'roller_coaster:track': 'maintenance' }));                                          // voie de garage, hors circuit
  const mem = [10, 11, 12, 13, 20, 21, 25, 22, 23, 30].map(r => ({ type: 'way', ref: r, role: '' }));
  E.push({ type: 'relation', id: 900, version: 1, members: mem, tags: { type: 'site', attraction: 'roller_coaster', name: 'Essai' } });
  if (o.deux) E.push({ type: 'relation', id: 901, version: 1, members: [{ type: 'way', ref: 11, role: '' }], tags: { type: 'site', name: 'Autre' } });
  if (o.ouvert) E.splice(E.findIndex(e => e.type === 'way' && e.id === 12), 1);
  return E;
}
const D = I.deduceSpec(extrait()), S = D.spec;
ok(JSON.stringify(S.track_ways) === '[10,11,12,13]' && S.start_way === 10 , 'circuit : tronçons dans l\'ordre depuis la gare, la voie de garage reste dehors');
ok(S.polys && S.polys.station === 20, 'gare : plus petit bâtiment qui contient le tronçon de gare');
ok(JSON.stringify(S.paths.queue) === '[25,21]' && S.paths.exit === 22 && S.paths.stair === 23 && JSON.stringify(S.queue_paths) === '["queue"]', 'chemins : file chaînée finissant sur entrance=main, sortie qui part de entrance=exit, escalier à part');
ok(S.bbox[0] < -30 && S.bbox[1] > 120 && S.bbox[2] < -30 && S.bbox[3] > 40 && S.bbox.every(Number.isInteger), 'zone : emprise du circuit, des chemins et de la gare plus une marge');
ok(D.todo.some(t => /profil/.test(t)) && D.site.id === '900', 'le profil reste à confirmer ; relation reconnue');
const B = I.build(extrait(), S);
ok(B.ok.circuit && B.res.cps.length > 30 && B.res.cps[0].includes('st0') && B.res.polys.station && B.warnings.length === 0, 'la fiche déduite suffit à build : circuit lu, gare, aucun avertissement');
ok(JSON.stringify(I.deduceSpec(extrait({ sens: true })).spec.track_ways) === '[10,13,12,11]', 'le sens du circuit est celui du tronçon de gare dans OSM');
const R = I.withAnswers(S, { level: 4, profile: [[0, 4]], paths: { exit: 99 }, bbox: [-1, 1, -1, 1] });
ok(R.level === 4 && R.paths.exit === 99 && R.paths.queue && R.bbox.length === 4 && R.bbox[0] === -1 && R.polys.station === 20, 'réponses de l\'utilisateur prioritaires, le reste de la fiche déduite gardé');
{ // profil depuis « ele »
  const P = I.deduceSpec(extrait({ ele: true })).spec, T = I.deduceSpec(extrait({ ele: true })).todo.join('|');
  ok(P.level === 0 && P.profile[0][0] === 0 && P.profile.some(q => q[1] === 5) && P.profile.some(q => q[1] === 3) && P.profile.every((q, k, a) => !k || q[0] > a[k - 1][0]) && P.flat[1] > P.profile[P.profile.length - 1][0] - 1, 'profil : hauteurs relatives à la gare (médiane ele ; « 13,0 m » lu), abscisses croissantes, circuit fermé, format [s, h]');
  ok(/ESTIMÉ/.test(T) && !/plat \(niveau 0\)/.test(T), 'nœuds sans ele : profil interpolé signalé ESTIMÉ ; plus de « plat » à confirmer');
  const Bp = I.build(extrait({ ele: true }), P);
  ok(Bp.ok.circuit && Math.max(...Bp.res.cps.map(c => c[1])) > 3, 'build lit le profil déduit : la voie monte (hauteurs OSM.cps)');
  const sg = I.deduceSpec(extrait({ ele: 'sansgare' }));
  ok(JSON.stringify(sg.spec.profile) === '[[0,0]]' && /aucun sur la gare/.test(sg.todo.join('|')), 'ele sans référence sur la gare : profil plat signalé, rien d\'inventé');
  ok(JSON.stringify(I.deduceSpec(extrait()).spec.profile) === '[[0,0]]', 'sans ele : profil plat à confirmer comme avant');
}
const err = f => { try { f(); return ''; } catch (e) { return e.message; } };
ok(/plusieurs relations/.test(err(() => I.deduceSpec(extrait({ deux: true })))) && I.deduceSpec(extrait({ deux: true }), { rel: 900 }).site.id === '900', 'deux relations type=site : refus, sauf identifiant donné');
ok(/circuit fermé/.test(err(() => I.deduceSpec(extrait({ ouvert: true })))), 'circuit ouvert : refus avec explication');
ok(/aucune relation/.test(err(() => I.deduceSpec(extrait().filter(e => e.type !== 'relation')))), 'sans relation type=site : refus');
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
