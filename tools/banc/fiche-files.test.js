'use strict';
// Fiche d'import déduite (osmrides#54) : files principale et secondaires, accès alternatif, sorties multiples, escalier terminal, tronçon hors relation qui relie la file, écart de raccord.
// Extrait synthétique, sans navigateur ni réseau. Circuit : anneau fermé de 4 tronçons (gare w10). Chemins en m depuis l'origine (x est, z sud).
const I = require('../../editor/import-osm.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const LAT = 45, LON = 5, KX = 111320 * Math.cos(LAT * Math.PI / 180), ll = (x, z) => ({ lat: +(LAT - z / 111320).toFixed(7), lon: +(LON + x / KX).toFixed(7) });
function extrait() {
  const E = [], node = (id, x, z, tags) => E.push(Object.assign({ type: 'node', id, version: 1 }, ll(x, z), tags ? { tags } : {})), way = (id, nodes, tags) => E.push({ type: 'way', id, version: 1, nodes, tags });
  const ring = []; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]); for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
  const ids = ring.map((q, k) => { node(1001 + k, q[0], q[1]); return 1001 + k; }); ids.push(ids[0]);
  const cut = [0, 3, 12, 28, ids.length - 1], role = ['station', 'lift_hill', null, 'brake_run'];
  for (let i = 0; i < 4; i++) way(10 + i, ids.slice(cut[i], cut[i + 1] + 1), Object.assign({ roller_coaster: 'track' }, role[i] ? { 'roller_coaster:track': role[i] } : {}));
  const foot = { highway: 'footway', oneway: 'yes' };
  // file principale : 25 puis 21 jusqu'à entrance=main ; 26 = raccourci parallèle à 25 (mêmes extrémités)
  node(2101, -30, -20); node(2102, -10, -20, { entrance: 'main' }); node(2103, -30, -30); node(2106, -35, -25);
  way(21, [2101, 2102], foot); way(25, [2103, 2101], foot); way(26, [2103, 2106, 2101], foot);
  // sortie 1 : 22 (entrance=exit) prolongée par 36 sans oneway ; sortie 2 : 35 à part
  node(2201, 40, -20, { entrance: 'exit' }); node(2202, 60, -20); node(2203, 70, -20); way(22, [2201, 2202], foot); way(36, [2202, 2203], { highway: 'footway' });
  node(2401, 80, -60, { entrance: 'exit' }); node(2402, 90, -60); way(35, [2401, 2402], foot);
  // accès alternatif : autre composante avec son entrance=main, finie par un escalier qui porte la porte
  node(2111, 150, -40); node(2112, 160, -40); node(2113, 170, -40, { entrance: 'main' }); way(28, [2111, 2112], foot); way(29, [2112, 2113], { highway: 'steps', oneway: 'yes' });
  // morceau de file sans entrance (33) relié à la file par 34, tronçon HORS relation à sens unique
  node(2131, -60, -30); node(2132, -45, -30); way(33, [2131, 2132], foot); way(34, [2132, 2103], foot);
  // chemin voisin à 3 m de la fin de 25 sans nœud commun
  node(2151, -30, -17); node(2152, -30, 0); way(37, [2152, 2151], foot);
  const mem = [10, 11, 12, 13, 21, 25, 26, 22, 36, 35, 28, 29, 33, 37].map(r => ({ type: 'way', ref: r, role: '' }));
  E.push({ type: 'relation', id: 900, version: 1, members: mem, tags: { type: 'site', attraction: 'roller_coaster', name: 'Essai' } });
  return E;
}
const D = I.deduceSpec(extrait()), S = D.spec, P = S.paths, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok(same(S.queue_paths, ['queue', 'queue2', 'queue3', 'queue4', 'queue5']) && P.queue === 21 && P.queue2 === 25 && P.queue3 === 26 && same(P.queue4, [33, 34]) && P.queue5 === 28, 'files : la principale porte entrance=main, secondaires et accès alternatif rangés après (queue_paths complet)');
const listed = [].concat(...S.queue_paths.map(k => P[k])).sort((a, b) => a - b);
ok(same(listed, [21, 25, 26, 28, 33, 34]), 'queue_paths liste tous les tronçons de file (raccourci 26, accès alternatif 28, morceau 33 relié par 34 hors relation) et pas l\'escalier terminal ni les sorties');
ok(P.stair === 29, 'escalier terminal qui porte entrance=main : écarté de la file par défaut (`stair`)');
ok(same(P.exit, [22, 36]) && P.exit2 === 35, 'sorties : chaîne 22+36 (36 sans oneway) puis 35, dans l\'ordre de la relation');
const q = id => D.questions.find(x => x.id === id);
ok(q('stair:29') && q('bridge:34') && D.questions.every(x => x.choices.length === 2 && x.choices[0].answers && x.choices[1].answers), 'cas ambigus (escalier terminal, tronçon hors relation) : questions à deux choix, avec les réponses de chaque choix');
const noB = I.withAnswers(S, q('bridge:34').choices[1].answers), stp = I.withAnswers(S, q('stair:29').choices[1].answers);
ok(!noB.queue_paths.some(k => [].concat(noB.paths[k]).includes(34)) && [].concat(...Object.values(noB.paths)).includes(33), 'réponse « ne pas relier » : 34 sort de la fiche, 33 reste (autre chemin)');
ok([].concat(...stp.queue_paths.map(k => stp.paths[k])).includes(29) && stp.paths.stair === undefined, 'réponse « escalier dans la file » : 29 passe dans la file, `stair` retiré');
ok(D.warnings.some(w => /files séparées/.test(w)) && D.warnings.some(w => /2 sorties/.test(w)) && D.warnings.some(w => /écart de 3,0 m/.test(w)), 'avertissements : files séparées, sorties multiples, raccord manquant (3,0 m)');
ok(D.notes.some(n => /file secondaire \(accès alternatif\)/.test(n)) && D.notes.some(n => /branche de file/.test(n)) && D.notes.some(n => /hors relation/.test(n)), 'notes : rôle (principale / secondaire) et tronçon hors relation dits');
if (process.env.DBG) console.log(JSON.stringify(S.paths), JSON.stringify(S.queue_paths), D.notes.join(" / "));
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
