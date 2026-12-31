'use strict';
// Test de l'import OSM (editor/import-osm.js, docs/ref/import-osm.md) : node tools/import-osm-test.js — sans réseau.
// 1. nombres comme Python (round, repr, sum, hypot) ; 2. extrait synthétique : circuit, repères, tags transportés f.t, OSM.levels, XML = JSON,
//    réimport sélectif (catégorie non cochée gardée au caractère près), circuit ouvert (avertissement, circuit actuel gardé), compléments à télécharger, tuiles ;
// 3. ligne de commande : fiche d'import lue seulement à son emplacement (lieux/<type>/<lieu>/<el>.fiche.json), ancien emplacement tools/specs/ refusé.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const I = require('../editor/import-osm.js');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

// ── 1. nombres ──
const R = [[2.675, 2, '2.67'], [-0.04, 1, '-0.0'], [0.125, 2, '0.12'], [1.005, 2, '1.0'], [-7.25, 1, '-7.2'], [123.45, 1, '123.5'], [0.5, 0, '0.0'], [1.5, 0, '2.0'], [2.5, 0, '2.0']];
ok(R.every(([x, n, s]) => I.pyRepr(I.pyRound(x, n)) === s), 'round(x, n) et repr comme Python');
ok([[1e16, '1e+16'], [1.5e-05, '1.5e-05'], [0.0001, '0.0001'], [123456789012345.6, '123456789012345.6'], [-0, '-0.0'], [4, '4.0'], [0.1 + 0.2, '0.30000000000000004']].every(([x, s]) => I.pyRepr(x) === s), 'repr des flottants comme Python');
ok(I.pyRepr(I.pysum(Array(10).fill(0.1)).v) === '1.0' && I.pyRepr(I.pysum([1, 0.1, 2, 0.2, 3], [1, 0, 1, 0, 1]).v) === '6.300000000000001', 'sum() de Python 3.12+ (compensée, entiers mêlés)');
ok(I.dumps({ a: 1n, b: 1, c: [0n, -0, 'é"'], d: null }) === '{"a":1,"b":1.0,"c":[0,-0.0,"é\\""],"d":null}', 'texte JSON de json.dumps (séparateurs, entiers, flottants, accents)');

// ── 2. extrait synthétique (aucun lieu réel) ──
const LAT = 45, LON = 5, KX = 111320 * Math.cos(LAT * Math.PI / 180), ll = (x, z) => ({ lat: +(LAT - z / 111320).toFixed(7), lon: +(LON + x / KX).toFixed(7) });
function extrait(o) {
  o = o || {}; const E = [], node = (id, x, z, tags) => E.push(Object.assign({ type: 'node', id, version: 1 }, ll(x, z), tags ? { tags } : {}));
  const way = (id, nodes, tags, v) => E.push({ type: 'way', id, version: v || 1, nodes, tags });
  // circuit : rectangle 120 x 40 m, 4 tronçons (gare, lift, parcours, frein), nœuds tous les 10 m
  const ring = []; let k = 1000; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]); for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
  const ids = ring.map(q => { node(++k, q[0], q[1] + (o.bouge && k === 1006 ? 3 : 0)); return k; }); ids.push(ids[0]);
  const cut = [0, 3, 12, 28, ids.length - 1], role = ['station', 'lift_hill', null, 'brake_run'];
  for (let i = 0; i < 4; i++) if (!(o.ouvert && i === 2)) way(10 + i, ids.slice(cut[i], cut[i + 1] + 1), Object.assign({ roller_coaster: 'track' }, role[i] ? { 'roller_coaster:track': role[i] } : {}, i === 2 ? { layer: '1' } : {}));
  node(2001, -5, -8); node(2002, 30, -8); node(2003, 30, 8); node(2004, -5, 8);
  way(20, [2001, 2002, 2003, 2004, 2001], Object.assign({ building: 'yes', 'roof:shape': 'gabled' }, o.haut ? { height: '9' } : {}), o.haut ? 2 : 1); // gare
  node(2101, -30, -20); node(2102, -10, -20, { entrance: 'main' }); way(21, [2101, 2102], { highway: 'footway', surface: 'asphalt' }); // file
  node(2201, 40, 15); node(2202, 80, 15); node(2203, 80, 25); node(2204, 40, 25); way(22, [2201, 2202, 2203, 2204, 2201], { natural: 'water', layer: '-1' }); // eau
  node(2301, 50, -10); node(2302, 60, -10); node(2303, 60, -5); node(2304, 50, -5); way(23, [2301, 2302, 2303, 2304, 2301], { man_made: 'structure', material: 'steel' });
  node(2401, 90, -15, { natural: 'tree' });
  { const c = []; for (let i = 0; i < 12; i++) { const a = Math.PI * 2 * i / 12; node(2501 + i, 70 + .535 * Math.cos(a), -5 + .535 * Math.sin(a)); c.push(2501 + i); } c.push(2501); way(24, c, { 'building:part': 'yes', height: '5' }); } // colonne ronde de 1,07 m (précision 0,01 m)
  E.push({ type: 'relation', id: 30, version: 1, members: [{ type: 'way', ref: 22, role: 'outer' }, { type: 'way', ref: 999, role: 'outer' }], tags: { type: 'multipolygon', landuse: 'grass' } });
  return { elements: E };
}
const FICHE = JSON.stringify({ origin: [LAT, LON], bbox: [-60, 160, -40, 60], track_ways: [10, 11, 12, 13], start_way: 10, profile: [[0, 4], [30, 4, 'lin'], [60, 20], [200, 4]], level: 4, flat: [25, 300], paths: { queue: 21 }, queue_paths: ['queue'], polys: { station: 20 } });
const B = I.build(extrait(), FICHE), t1 = I.text(B.res), O = B.res;
// gare droite dans OSM juste après un virage : droite dans le jeu, départ au premier nœud (Zeus, 23/12 : 26 cm de courbure dus au lissage)
{ const c = O.cps, i = c.findIndex(q => q.includes('st1')), G = c.slice(0, i + 1).map(q => [Number(q[0]), Number(q[2])]), z = Math.max(...G.map(q => Math.abs(q[1]))); ok(i > 0 && z < .03 && Math.abs(G[0][0]) < .03, 'gare droite gardée droite (écart ' + z.toFixed(2) + ' m), départ au premier nœud'); }
ok(B.ok.circuit && O.cps.length > 30 && O.cps[0].includes('st0') && O.cps.some(r => r.includes('lift1')) && O.cps.some(r => r.includes('brk')), 'circuit assemblé, repères gare / lift / frein lus dans OSM (' + O.cps.length + ' points)');
ok(O.cps[0][1] === 4n && /"cps":\[\[-?[\d.]+,4,/.test(t1), 'hauteur de la gare écrite en entier (format des .data.js)');
{ const col = O.feats.find(f => f.id === 'w24'), gr = O.feats.find(f => f.id === 'w20'), dec = (P, n) => P.every(q => q.every(v => Math.abs(v * 10 ** n - Math.round(v * 10 ** n)) < 1e-6));
  const cx = col.p.slice(1).reduce((a, q) => a + q[0], 0) / (col.p.length - 1), cz = col.p.slice(1).reduce((a, q) => a + q[1], 0) / (col.p.length - 1), R = col.p.map(q => Math.hypot(q[0] - cx, q[1] - cz)), mR = R.reduce((a, b) => a + b) / R.length;
  ok(dec(col.p, 2) && !dec(col.p, 1) && Math.max(...R.map(r => Math.abs(r - mR) / mR)) < .05, 'petit polygone (colonne de 1,07 m, emprise < 8 m) : 2 décimales, cercle fidèle à 5 % près');
  ok(dec(gr.p, 1) && dec(O.feats.find(f => f.k === 'man_made=structure').p, 1), 'grand polygone (gare 35 m, structure 10 m) : 1 décimale'); }
{ const E = extrait(); E.elements.push({ type: 'way', id: 25, version: 1, nodes: [2001, 2003], tags: { 'roof:ridge': 'yes', level: '1' } }); const g = I.build(E, FICHE).res.feats.find(f => f.id === 'w25');
  ok(g && g.k === 'roof:ridge=yes' && g.c === 0n && g.p.length === 2 && I.build(E, FICHE, { sansNouveaux: true }).res.feats.every(f => f.k !== 'roof:ridge=yes'), 'faîtage roof:ridge=yes importé (versants des toits)'); }
const bat = O.feats.find(f => f.id === 'w20'), st = O.feats.find(f => f.k === 'man_made=structure');
ok(bat && bat.t && bat.t['roof:shape'] === 'gabled' && st.t && st.t.material === 'steel' && O.feats.find(f => f.k === 'natural=water').t.layer === '-1', 'tags transportés f.t (toit, structure, niveau)');
ok(Array.isArray(O.levels) && O.levels.length === 1 && O.levels[0][2] === 1n && O.levels[0][0] > 0, 'OSM.levels : tronçon du circuit à layer=1 (s du moteur)');
ok(Array.isArray(O.trackNodes) && O.trackNodes.length === 32 && O.trackNodes[0][1] === 'n1001' && O.trackNodes[0][4] === 1n && O.trackNodes[5][4] === 0n && O.trackNodes.every((q, k) => k === 0 || q[0] > O.trackNodes[k - 1][0]), 'OSM.trackNodes : nœuds de voie (s du moteur croissante, id, gare de départ ; #74 renvoi de ele)');
{ const E = extrait(); E.elements.find(e => e.id === 12).tags.tunnel = 'yes'; E.elements.find(e => e.id === 12).tags.material = 'brick'; const A = I.build(E, FICHE).res.attrs.filter(a => a.role === 'tunnel');
  ok(A.length === 1 && A[0].id === 'w12' && A[0].t.material === 'brick' && A[0].s[1] > A[0].s[0], 'OSM.attrs rôle tunnel : way du circuit tagué tunnel, matière et abscisses (#74)'); }
ok(O.paths.queue.length === 2 && O.doors.length === 1 && O.trees.length === 1 && O.attrs.some(a => a.role === 'queue') && O.attrs.some(a => a.role === 'roof'), 'chemins, entrées, arbres, attributs');
// OSM.yardLv : niveau OSM des voies hors circuit (clés garA / gar1 de la fiche ; layer sinon level, max) ; absent sans niveau
{ const E = extrait(), N = (id, x, z) => E.elements.push(Object.assign({ type: 'node', id }, ll(x, z))); N(4001, 0, 50); N(4002, 20, 50); N(4003, 0, 56); N(4004, 20, 56);
  E.elements.push({ type: 'way', id: 400, version: 1, nodes: [4001, 4002], tags: { railway: 'rail', layer: '2' } }, { type: 'way', id: 401, version: 1, nodes: [4003, 4004], tags: { railway: 'rail', level: '1' } });
  const F = Object.assign(JSON.parse(FICHE), {}); F.paths = Object.assign({}, F.paths, { garA: 400, gar1: 401 });
  const R = I.build(E, JSON.stringify(F)).res, R0 = I.build(E, FICHE).res, RS = I.build(E, JSON.stringify(F), { sansNouveaux: true }).res;
  ok(R.yardLv === 2n && /"yardLv":2[,}]/.test(I.text(R)) && R0.yardLv === undefined && RS.yardLv === undefined, 'OSM.yardLv : max des layer / level des voies de garage de la fiche (2) ; absent sans voie ni niveau');
  const d = I.summary(I.text(R0), R); ok(JSON.stringify(d).includes('Niveau des voies de garage : — → 2'), 'diff lisible : Niveau des voies de garage : — → 2'); }
// OSM.othersLv : niveau des voies voisines (roller_coaster hors circuit), parallèle à OSM.others ; absent si aucune n'a de niveau ; diff en une ligne
{ const E = extrait(), N = (id, x, z) => E.elements.push(Object.assign({ type: 'node', id }, ll(x, z))); N(4101, 10, 20); N(4102, 30, 20); N(4103, 20, 25); N(4104, 40, 20); N(4105, 60, 20); N(4106, 50, 25); // deux petites boucles (voies voisines fermées)
  E.elements.push({ type: 'way', id: 410, version: 1, nodes: [4101, 4102, 4103, 4101], tags: { roller_coaster: 'track', layer: '1' } }, { type: 'way', id: 411, version: 1, nodes: [4104, 4105, 4106, 4104], tags: { roller_coaster: 'track' } });
  const R = I.build(E, FICHE).res, RS = I.build(E, FICHE, { sansNouveaux: true }).res, R0 = I.build(extrait(), FICHE).res;
  ok(R.others.length === 2 && JSON.stringify(R.othersLv.map(v => v === null ? null : Number(v))) === '[1,null]' && /"othersLv":\[1,null\]/.test(I.text(R)) && RS.othersLv === undefined && R0.othersLv === undefined, 'OSM.othersLv : niveau des voies voisines ([1, null]) ; absent sans niveau ou --sans-nouveaux');
  const old = I.text(Object.assign({}, R, { othersLv: undefined })), d = I.summary(old, R); ok(JSON.stringify(d).includes('Niveaux des voies voisines : — → 1, —'), 'diff lisible : Niveaux des voies voisines : — → 1, —'); }
// abri amenity=shelter : tags du toit transportés même sans layer ni level (propriétaire 24/12, La Revanche des Pirates)
{ const E = extrait(), N = (id, x, z) => E.elements.push(Object.assign({ type: 'node', id }, ll(x, z))); N(4201, 60, 30); N(4202, 70, 30); N(4203, 70, 38); N(4204, 60, 38);
  E.elements.push({ type: 'way', id: 420, version: 1, nodes: [4201, 4202, 4203, 4204, 4201], tags: { amenity: 'shelter', 'roof:shape': 'gabled', 'roof:material': 'thatch' } });
  const f = I.build(E, FICHE).res.feats.find(f => f.id === 'w420'); ok(f && f.k === 'amenity=shelter' && f.t && f.t['roof:shape'] === 'gabled' && f.t['roof:material'] === 'thatch', 'amenity=shelter : roof:shape et roof:material transportés sans layer');
  E.elements[E.elements.length - 1].tags.building = 'yes'; const g = I.build(E, FICHE).res.feats.find(f => f.id === 'w420'); ok(g.k === 'building=yes' && g.t.amenity === 'shelter', 'building=yes + amenity=shelter : abri gardé dans les tags');
  E.elements[E.elements.length - 1].tags.shelter_type = 'pergola'; ok(I.build(E, FICHE).res.feats.find(f => f.id === 'w420').t.shelter_type === 'pergola', 'shelter_type=pergola : gardé dans les tags'); }
// area:highway : seules les valeurs piétonnes donnent une zone piétonne ; service et autres : aire au sol area:highway=<valeur> avec surface (t), rien d'écarté (1/12) ; playground=tunnel_tube importé
{ const E = extrait(), N = (id, x, z) => E.elements.push(Object.assign({ type: 'node', id }, ll(x, z)));
  for (const [i, v] of ['service', 'footway'].entries()) { const b = 3000 + i * 10; N(b + 1, 60, 30 + i * 12); N(b + 2, 70, 30 + i * 12); N(b + 3, 70, 38 + i * 12); N(b + 4, 60, 38 + i * 12);
    E.elements.push({ type: 'way', id: 300 + i, version: 1, nodes: [b + 1, b + 2, b + 3, b + 4, b + 1], tags: i ? { 'area:highway': v } : { 'area:highway': v, surface: 'asphalt' } }); }
  { const b = 3100; N(b + 1, 60, 60); N(b + 2, 66, 60); N(b + 3, 66, 66); N(b + 4, 60, 66); E.elements.push({ type: 'way', id: 310, version: 1, nodes: [b + 1, b + 2, b + 3, b + 4, b + 1], tags: { area: 'yes', playground: 'tunnel_tube', material: 'bamboo', level: '3' } }); }
  { const b = 3200; N(b + 1, 90, 40); N(b + 2, 96, 40); N(b + 3, 96, 46); N(b + 4, 90, 46); const cl = [b + 1, b + 2, b + 3, b + 4, b + 1];
    E.elements.push({ type: 'way', id: 320, version: 1, nodes: cl, tags: { 'demolished:building': 'yes', wall: 'no' } }, { type: 'way', id: 321, version: 1, nodes: cl, tags: { landuse: 'commercial' } }, { type: 'way', id: 322, version: 1, nodes: [b + 1, b + 2, b + 3], tags: { level: '2' } }, { type: 'way', id: 323, version: 1, nodes: cl, tags: { 'bridge:support': 'pier' } }); }
  const R = I.build(E, FICHE).res, S = R.feats.find(f => f.id === 'w300'); ok(S && S.k === 'area:highway=service' && S.t.surface === 'asphalt' && R.feats.some(f => f.id === 'w301' && f.k === 'highway=pedestrian'), 'area:highway=service : aire importée (surface transportée), pas zone piétonne ; footway : zone piétonne'); const T = R.feats.find(f => f.id === 'w310'); ok(T && T.k === 'playground=tunnel_tube' && T.t.material === 'bamboo' && T.t.level === '3', 'playground=tunnel_tube : importé avec material et level'); const KK = id => (R.feats.find(f => f.id === id) || {}).k; ok(!KK('w320') && KK('w321') === 'landuse=commercial' && KK('w322') === 'level=2' && KK('w323') === 'bridge:support=pier', 'demolished:building seul écarté ; landuse=commercial, level seul, bridge:support importés'); }
const xml = '<osm>' + extrait().elements.map(e => e.type === 'node' ? `<node id="${e.id}" version="1" lat="${e.lat}" lon="${e.lon}">${Object.entries(e.tags || {}).map(([k, v]) => `<tag k="${k}" v="${v}"/>`).join('')}</node>`
  : e.type === 'way' ? `<way id="${e.id}" version="${e.version}">${e.nodes.map(n => `<nd ref="${n}"/>`).join('')}${Object.entries(e.tags).map(([k, v]) => `<tag k="${k}" v="${v}"/>`).join('')}</way>`
  : `<relation id="${e.id}" version="1">${e.members.map(m => `<member type="${m.type}" ref="${m.ref}" role="${m.role}"/>`).join('')}${Object.entries(e.tags).map(([k, v]) => `<tag k="${k}" v="${v}"/>`).join('')}</relation>`).join('') + '</osm>';
ok(I.text(I.build(xml, FICHE).res) === t1, 'extrait XML (.osm) et JSON de l\'API : même fichier');
ok(I.dumps(I.parseData(t1)) === t1.slice(t1.indexOf('const OSM=') + 10, -2), 'relecture d\'un fichier au caractère près (nombres gardés tels quels)');
// réimport sélectif : la gare est rehaussée et un nœud du circuit bouge dans OSM ; seuls les bâtiments sont cochés
const B2 = I.build(extrait({ bouge: true, haut: true }), FICHE), oldO = I.parseData(t1);
const m1 = I.merge(t1, B2, ['batiments']), T1 = I.text(m1), M1 = I.parseData(T1), D = v => I.dumps(v);
ok(D(M1.cps) === D(oldO.cps) && D(M1.levels) === D(oldO.levels) && D(M1.paths) === D(oldO.paths), 'bâtiments seuls : circuit, niveaux et chemins gardés au caractère près');
const b2 = M1.feats.find(f => f.id === 'w20');
ok(D(b2.v) === '2' && D(b2.bh) === '9.0' && b2.t && b2.t.height === '9', 'bâtiments seuls : gare mise à jour (version, hauteur), ses étiquettes f.t suivent la catégorie');
ok(D(M1.feats.filter(f => f.id !== 'w20')) === D(oldO.feats.filter(f => f.id !== 'w20')), 'bâtiments seuls : autres objets du décor inchangés');
const m2 = I.merge(t1, B2, ['structures']), b3 = m2.feats.find(f => f.id === 'w20');
ok(!(b3.t && b3.t.height) && D(m2.feats.find(f => f.id === 'w20')) === D(oldO.feats.find(f => f.id === 'w20')), 'structures seules : bâtiment gardé au caractère près');
ok(I.text(I.merge(t1, B2, null)) === I.text(B2.res), 'tout coché : exactement le résultat de l\'import');
const sm = I.summary(t1, m1);
ok(sm.batiments.changes.some(c => /w20 .*version 1 → 2/.test(c)) && !sm.circuit.changes.length, 'aperçu : écart de la gare listé, aucun écart de circuit');
const sm2 = I.summary(t1, B2.res);
ok(sm2.circuit.changes.some(c => /tracé/.test(c)), 'aperçu tout coché : tracé modifié signalé');
// changement d'étiquette seul sur une structure (level -> layer) : une ligne lisible, appliquée avec « Structures » seule
{ const E2 = extrait(); E2.elements.find(e => e.id === 23).tags = { man_made: 'structure', material: 'steel', layer: '1' }; E2.elements.find(e => e.id === 23).version = 2;
  const E1 = extrait(); E1.elements.find(e => e.id === 23).tags = { man_made: 'structure', material: 'steel', level: '1' };
  const T0 = I.text(I.build(E1, FICHE).res), B4 = I.build(E2, FICHE), m4 = I.merge(T0, B4, ['structures']), l4 = I.summary(T0, m4), s4 = l4.structures.changes;
  ok(s4.length === 1 && /Structure en acier w23 : layer : — → 1, level : 1 → —, version 1 → 2/.test(s4[0]) && !s4[0].includes('{') && !l4.tags.changes.length, 'aperçu : une ligne lisible par objet (nature, id, étiquettes, version), sans JSON');
  const f4 = m4.feats.find(f => f.id === 'w23'); ok(f4.t.layer === '1' && !('level' in f4.t) && f4.v === 2n, 'structures seules : étiquette appliquée');
  ok(I.text(I.merge(T0, B4, ['batiments'])) === T0, 'structures non cochées : fichier actuel au caractère près'); }
// circuit ouvert (tronçon supprimé dans OSM)
const B3 = I.build(extrait({ ouvert: true, haut: true }), FICHE);
ok(!B3.ok.circuit && B3.warnings.some(w => /absent/.test(w)), 'tronçon de voie supprimé : avertissement, pas d\'arrêt');
const m3 = I.merge(t1, B3, null);
ok(D(m3.cps) === D(oldO.cps) && D(m3.src.track) === D(oldO.src.track) && m3.feats.find(f => f.id === 'w20').v === 2n, 'circuit ouvert : circuit actuel gardé, le reste importé');
let thrown = false; try { I.merge(null, B3, null); } catch (e) { thrown = true; } ok(thrown, 'premier import sans circuit refusé');
// téléchargement
const nd = I.needed(extrait().elements, JSON.parse(FICHE));
ok(nd.length === 1 && nd[0] === '/api/0.6/relation/30/full.json', 'compléments : multipolygone coupé par la zone relu en entier');
ok(I.needed(extrait({ ouvert: true }).elements, JSON.parse(FICHE)).includes('/api/0.6/way/12/full.json'), 'compléments : tronçon de la fiche absent relu en entier');
const P = I.plan(Object.assign(JSON.parse(FICHE), { bbox: [-2000, 2000, -1000, 1000] }));
ok(P.urls.length === 4 * 3 && P.urls.every(u => /^\/api\/0\.6\/map\.json\?bbox=[\d.,-]+$/.test(u)), 'zone découpée en tuiles (' + P.urls.length + ')');
ok(I.mergeElements([{ elements: [{ type: 'way', id: 5, version: 1 }] }, { elements: [{ type: 'way', id: 2, version: 1 }, { type: 'way', id: 5, version: 3 }] }]).map(e => e.id + ':' + e.version).join() === '2:1,5:3', 'extraits fusionnés : un objet par id, version la plus récente, par id croissant');

// largeurs : width dans OSM.widths, est_width (largeur estimée) dans OSM.estWidths même à côté de width (retirée à l'envoi de width), 0 si illisible ; absent sans est_width et dans l'ancien format
{ const avec = t => { const E = extrait(); Object.assign(E.elements.find(e => e.id === 21).tags, t); return E; }, L = R => (R || []).map(o => [Number(o[0]), o[2], Number(o[3])].join()).join('|');
  const a = I.build(avec({ est_width: '2.4' }), FICHE).res, b = I.build(avec({ width: '2', est_width: '2.4' }), FICHE).res, c = I.build(avec({ est_width: 'large' }), FICHE).res;
  ok(L(a.estWidths) === '2.4,w21,1' && a.widths === undefined && L(b.widths) === '2,w21,1' && L(b.estWidths) === '2.4,w21,1' && L(c.estWidths) === '0,w21,1' && O.estWidths === undefined
    && I.build(avec({ est_width: '2.4' }), FICHE, { sansNouveaux: true }).res.estWidths === undefined, 'est_width importée à part (OSM.estWidths), aussi à côté de width, 0 si illisible'); }

// largeurs par défaut contre les chevauchements (OSM.impWidths, editor/import/largeurs.js) : allée à 2 m de la file ; width d'OSM gardée et signalée ; niveaux différents, ancien format : rien ; réimport et aperçu
{ const avec = (t, f) => { const E = extrait(); Object.assign(E.elements.find(e => e.id === 21).tags, f); for (const [i, x] of [[4101, -30], [4102, -10]]) E.elements.push(Object.assign({ type: 'node', id: i, version: 1 }, ll(x, -22)));
    E.elements.push({ type: 'way', id: 410, version: 1, nodes: [4101, 4102], tags: Object.assign({ highway: 'footway' }, t) }); return E; }, L = R => (R || []).map(o => [Number(o[0]), o[1], o[2]].join()).join('|');
  const A = I.build(avec(), FICHE), w = I.build(avec({ width: '3' }, { width: '2' }), FICHE), T = I.text(A.res), sm = JSON.stringify(I.summary(t1, A.res));
  ok(L(A.res.impWidths) === '1.3,w21,w410|1.3,w410,w21' && !A.warnings.length && O.impWidths === undefined && L(I.parseData(T).impWidths) === L(A.res.impWidths), 'allée trop proche de la file : largeur par défaut des deux ' + L(A.res.impWidths));
  ok(w.res.impWidths === undefined && w.warnings.some(m => /se chevauchent encore \(largeur OSM gardée\) : w21 \(2 m\) et w410 \(3 m\)/.test(m)) && L(w.res.widths.map(q => [q[0], q[2], ''])) === '2,w21,|3,w410,', 'width d\'OSM jamais changée, chevauchement signalé ' + w.warnings.join());
  ok(I.build(avec({ layer: '1' }), FICHE).res.impWidths === undefined && I.build(avec(), FICHE, { sansNouveaux: true }).res.impWidths === undefined, 'autre niveau, ancien format : aucune largeur calculée');
  ok(/largeur estimée à l'import w410 : 1,3 m \(pour ne pas chevaucher w21\)/.test(sm) && I.merge(t1, A, ['eau']).impWidths === undefined && L(I.merge(t1, A, ['chemins']).impWidths) === L(A.res.impWidths), 'aperçu lisible, catégorie « Chemins » du réimport'); }

// ── 3. fiche d'import à un seul endroit : la ligne de commande refuse l'ancien emplacement tools/specs/<el>.json (l'éditeur le migre, editor-test.js « serveur ») ──
{ const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'import-osm-')), sp = path.join(tmp, 'tools', 'specs'), ex = path.join(tmp, 'x.json'); fs.mkdirSync(sp, { recursive: true });
  fs.writeFileSync(path.join(sp, 'x.json'), FICHE); fs.writeFileSync(ex, JSON.stringify(extrait())); let code = 0, err = '';
  try { execFileSync(process.execPath, [path.join(__dirname, 'import-osm.js'), ex, path.join(sp, 'x.json'), path.join(tmp, 'x.data.js')], { stdio: 'pipe' }); } catch (e) { code = e.status; err = String(e.stderr); }
  ok(code === 1 && /ancien emplacement/.test(err) && !fs.existsSync(path.join(tmp, 'x.data.js')), 'ligne de commande : fiche à l\'ancien emplacement tools/specs/ refusée');
  fs.copyFileSync(path.join(sp, 'x.json'), path.join(tmp, 'x.fiche.json')); execFileSync(process.execPath, [path.join(__dirname, 'import-osm.js'), ex, path.join(tmp, 'x.fiche.json'), path.join(tmp, 'x.data.js')], { stdio: 'pipe' });
  ok(fs.readFileSync(path.join(tmp, 'x.data.js'), 'utf8') === I.text(I.build(extrait().elements, FICHE).res), 'ligne de commande : fiche <el>.fiche.json lue, même fichier que l\'éditeur');
  fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(fails ? 'ÉCHEC : ' + fails : 'PASS'); process.exit(fails ? 1 : 0);
