'use strict';
// Garage et aiguillage de la fiche d'import déduite (osmrides#54, #65 ; docs/ref/import-osm.md, « Garage et aiguillage ») : extraits synthétiques, sans navigateur ni réseau.
// Un circuit rectangulaire de 120 m × 40 m (sens est sur z = 0), gare, lift, et selon le cas : aiguillage coulissant, pont transbordeur à deux rails ou à rail unique,
// aiguillage rotatif à nœud à trois branches, tronçon mobile ambigu.
const I = require('../../editor/import-osm.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const LAT = 45, LON = 5, KX = 111320 * Math.cos(LAT * Math.PI / 180), ll = (x, z) => ({ lat: +(LAT - z / 111320).toFixed(7), lon: +(LON + x / KX).toFixed(7) });
function extrait(cas) {
  const E = [], node = (id, x, z, tags) => E.push(Object.assign({ type: 'node', id, version: 1 }, ll(x, z), tags ? { tags } : {})), mem = [];
  const way = (id, nodes, tags) => { E.push({ type: 'way', id, version: 1, nodes, tags }); mem.push({ type: 'way', ref: id, role: '' }); };
  const ring = []; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]); for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
  const ids = ring.map((q, k) => { node(1001 + k, q[0], q[1], cas === 'rotatif' && k === 30 ? { railway: 'switch' } : null); return 1001 + k; }); ids.push(ids[0]);
  const rc = t => Object.assign({ roller_coaster: 'track' }, t), tr = r => rc(r ? { 'roller_coaster:track': r } : {});
  // tronçons du circuit [début, fin, rôle] (indices de l'anneau) : gare suivie du rail mobile (aiguillage coulissant) ou zone de freinage suivie du rail mobile (pont)
  const pont = /^pont|ambigu/.test(cas), cuts = cas === 'coulissant' ? [[0, 2, 'station'], [2, 3, 'moving'], [3, 12, 'lift_hill'], [12, 28, null], [28, 32, null]]
    : pont ? [[0, 2, 'brake_run'], [2, 4, 'moving'], [4, 6, 'station'], [6, 12, 'lift_hill'], [12, 32, null]]
    : [[0, 3, 'station'], [3, 12, 'lift_hill'], [12, 20, 'brake_run'], [20, 28, null], [28, 32, null]];
  cuts.forEach(([a, b, r], i) => way(10 + i, ids.slice(a, b + 1), tr(r)));
  if (cas === 'coulissant') { // S mobile hors circuit, au contact (1,4 m) du début de la voie ; voie = maintenance + prolongement sans rôle
    node(3001, 21, -3); node(3002, 25, -3.6); node(3003, 28, -4.6); node(3004, 30, -5); way(30, [3001, 3002, 3003, 3004], tr('moving'));
    node(3011, 31, -6); node(3012, 60, -6); node(3013, 90, -6); way(32, [3012, 3013], tr()); way(31, [3011, 3012], tr('maintenance'));
  }
  if (pont) { // voies parallèles au rail mobile du circuit (x 20 → 40), la plus éloignée d'abord dans l'extrait ; rail du chariot à 3,5 m
    node(3021, 20, -10); node(3022, 40, -10); way(41, [3021, 3022], tr('maintenance'));
    node(3023, 20, -7); node(3024, 40, -7); way(40, [3023, 3024], tr('maintenance'));
    if (cas === 'pont') { node(3031, 20, -3.5); node(3032, 40, -3.5); way(42, [3031, 3032], tr('moving')); }
    if (cas === 'ambigu') { node(3031, 22, -3); node(3032, 30, 15); way(42, [3031, 3032], tr('moving')); } // ni au contact d'une voie, ni parallèle
  }
  if (cas === 'rotatif') { // nœud railway=switch (0 ; 20) au milieu d'un tronçon du circuit, S sans rôle tourné vers l'amont, voie de maintenance avec butoir
    node(3041, -3, 26); node(3042, -4, 30); way(50, [1031, 3041, 3042], tr());
    node(3043, -4, 60, { railway: 'buffer_stop' }); way(51, [3043, 3042], tr('maintenance'));
  }
  E.push({ type: 'relation', id: 900, version: 1, members: mem, tags: { type: 'site', name: 'Essai' } });
  return E;
}
const D1 = I.deduceSpec(extrait('coulissant')), P1 = D1.spec.paths;
ok(JSON.stringify(P1.garage) === '[31,32]' && P1.switch === 30 && D1.yard.device === 'switch' && D1.yard.at === 'St' && !D1.yard.rotary && !D1.questions.length, 'aiguillage coulissant : voie (maintenance + prolongement, depuis l\'appareil), S mobile, raccordé à la gare');
ok(/aiguillage coulissant/.test(D1.spec.note_garage || ''), 'la fiche porte une note sur le garage déduit');
ok(JSON.stringify(D1.spec.train_paths) === '["garage","switch"]' && !(D1.spec.queue_paths || []).some(k => D1.spec.train_paths.includes(k)), 'voies de train listées à part (train_paths), jamais dans les chemins de file (queue_paths)');
const D2 = I.deduceSpec(extrait('pont')), P2 = D2.spec.paths;
ok(P2.gar1 === 40 && P2.gar2 === 41 && P2.garB === 42 && P2.garA === 11 && P2.garage == null && D2.yard.device === 'traverser' && D2.yard.at === 'brake' && !D2.yard.single, 'pont à deux rails : voies de la plus proche à la plus éloignée, rail du chariot, rail du circuit, raccordé à la zone de freinage');
const D3 = I.deduceSpec(extrait('pont-unique')), P3 = D3.spec.paths;
ok(P3.gar1 === 40 && P3.gar2 === 41 && P3.garB == null && P3.garA == null && D3.yard.device === 'traverser' && D3.yard.single === true, 'pont à rail unique : voies seules, le rail mobile du circuit porte le train');
const D4 = I.deduceSpec(extrait('rotatif')), P4 = D4.spec.paths;
ok(P4.gS === 50 && P4.garage === 51 && D4.yard.rotary && D4.yard.s && D4.yard.back && D4.yard.at === 'St' && D4.notes.some(n => /railway=switch/.test(n)), 'nœud à trois branches : aiguillage rotatif, S, entrée en marche arrière depuis la gare, sans réglage');
const D5 = I.deduceSpec(extrait('ambigu')), P5 = D5.spec.paths;
ok(P5.garB == null && P5.switch == null && D5.questions.length === 1 && D5.questions[0].choices.length === 3 && JSON.stringify(D5.questions[0].choices[0].answers) === '{}' && D5.todo.some(t => /question/.test(t)), 'tronçon mobile ambigu : question à choix, aucune valeur inventée');
const R5 = I.withAnswers(D5.spec, D5.questions[0].choices[2].answers);
ok(JSON.stringify(R5.train_paths) === '["gar1","garB","garA"]' || (R5.train_paths.includes('garB') && R5.train_paths.includes('garA')), 'la réponse met aussi garB et garA dans train_paths');
ok(R5.paths.garB === 42 && R5.paths.garA === 11 && R5.paths.gar1 === 40, 'la réponse choisie complète la fiche');
const B = I.build(extrait('rotatif'), D4.spec);
ok(B.ok.circuit && B.res.paths.garage && B.res.paths.gS && B.res.paths.garage.length === 2 && B.warnings.length === 0, 'build lit le garage de la fiche déduite (OSM.paths), sans avertissement');
const B1 = I.build(extrait('coulissant'), D1.spec);
ok(B1.res.paths.garage.length === 3 && B1.res.paths.switch.length === 4, 'voie chaînée : trois points, S de quatre points');
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
