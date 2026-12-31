'use strict';
// Attractions OSM d'un lieu proposées par l'assistant « Ajouter une attraction » (osmrides#74, editor/sites.js, docs/ref/import-osm.md) : extrait synthétique, sans navigateur ni réseau.
// Lecture (emprise, tuiles, tuile trop chargée, relation qui dépasse, erreurs) et analyse (prête, incomplète avec la correction précise, type non pris en charge).
const SI = require('../../editor/sites.js'), I = require('../../editor/import-osm.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const LAT = 45, LON = 5, KX = 111320 * Math.cos(LAT * Math.PI / 180), E = [];
const node = (id, x, z, tags) => { E.push(Object.assign({ type: 'node', id, version: 1, lat: +(LAT - z / 111320).toFixed(7), lon: +(LON + x / KX).toFixed(7) }, tags ? { tags } : {})); return id; };
const way = (id, nodes, tags) => { E.push({ type: 'way', id, version: 1, nodes, tags }); return id; };
const rel = (id, ways, tags) => E.push({ type: 'relation', id, version: 1, members: ways.map(ref => ({ type: 'way', ref, role: '' })), tags: Object.assign({ type: 'site' }, tags) });
// circuit rectangulaire de 4 tronçons (gare, lift, courant, frein) à x0 ; sans : tronçon non membre ; o : rôles changés
function circuit(b, x0, sans, o) { o = o || {}; const R = [[0, 0], [30, 0], [60, 0], [60, 30], [30, 30], [0, 30]].map((q, i) => node(b + i, x0 + q[0], q[1])), t = r => Object.assign({ roller_coaster: 'track' }, r ? { 'roller_coaster:track': r } : {});
  const W = [way(b + 10, [R[0], R[1]], t(o.gare === false ? null : 'station')), way(b + 11, [R[1], R[2], R[3]], t(o.lift === false ? null : 'lift_hill')), way(b + 12, [R[3], R[4]], t()), way(b + 13, [R[4], R[5], R[0]], t('brake_run'))];
  return W.filter(w => w !== b + sans); }
rel(901, circuit(1000, 0), { attraction: 'roller_coaster', name: 'Complète' });
rel(902, circuit(2000, 100, 12), { attraction: 'roller_coaster', name: 'Tronçon oublié' });                    // w2012 dans OSM, hors relation
rel(903, circuit(3000, 200, null, { lift: false }), { attraction: 'roller_coaster', name: 'Sans lift' });
rel(904, circuit(4000, 300, null, { gare: false }), { name: 'Sans gare' });
rel(905, [way(5010, [node(5001, 400, 0), node(5002, 410, 0), node(5003, 410, 10), 5001], { building: 'yes' })], { attraction: 'carousel', name: 'Manège' });
rel(906, [way(6010, [node(6001, 500, 0), node(6002, 540, 0), node(6003, 540, 40), 6001], { building: 'yes' })], { attraction: 'roller_coaster', name: 'Sans voie' });
way(6020, [node(6004, 510, 5), node(6005, 530, 10)], { roller_coaster: 'track' });                             // voie dans l'emprise de 906, dans aucune relation
rel(907, [5010], { tourism: 'attraction', name: 'Sans type' }); rel(908, [5010], { name: 'Autre site' });
rel(909, circuit(9000, 600, 12), { attraction: 'roller_coaster', name: 'Trou' }); E.splice(E.findIndex(e => e.id === 9012), 1); // tronçon jamais tracé
rel(950, [5010, 1010], { name: 'Le lieu' });
const A = SI.analyse(E, 950), de = id => A.liste.find(s => s.id === id), m = id => de(id).manques.map(q => q.quoi + ' ' + q.faire).join(' | ');
ok(A.liste.length === 8 && !de(950) && A.autres.map(r => r.id).join() === '908', 'attractions du lieu seulement : ni le lieu lui-même, ni un site sans étiquette d\'attraction (signalé à part)');
ok(de(901).etat === 'prete' && de(901).type === 'montagnes russes' && de(901).emprise.length === 4 && A.liste[0].id === 901, 'relation complète : prête, type déduit, emprise ; en tête de liste');
ok(de(902).etat === 'manque' && /Ajouter à la relation le ou les chemins 2012 /.test(m(902)), 'tronçon oublié dans la relation : son numéro est donné — ' + m(902));
ok(de(909).etat === 'manque' && /aux points 9003, 9004 /.test(m(909)), 'tronçon jamais tracé : les deux bouts libres sont donnés — ' + m(909));
ok(de(903).etat === 'manque' && /roller_coaster:track=lift_hill/.test(m(903)), 'pas de lift : étiquette à poser');
ok(de(904).etat === 'manque' && /Poser roller_coaster:track=station/.test(m(904)), 'pas de gare : étiquette à poser (relation sans attraction=*, reconnue à ses voies)');
ok(de(906).etat === 'manque' && /Aucune voie.*roller_coaster=track.*: 6020\./.test(m(906)), 'relation sans voie : la voie de son emprise est proposée — ' + m(906));
ok(de(905).etat === 'non' && de(905).texte === 'attraction=carousel' && de(907).etat === 'manque' && /attraction=\*/.test(m(907)), 'type non pris en charge signalé ; type absent : étiquette à poser');
ok(I.types.every(T => Array.isArray(T.attractions) && T.attractions.length), 'chaque type d\'attraction déclare ses valeurs de attraction=*');
(async () => {
  const lieu = { bbox: [LON, LAT, LON + .004, LAT + .002] }, J = els => ({ elements: els }), http = (u, c) => { throw new Error(u + ' : ' + c); }, muet = () => { }, err = p => p.then(() => null, e => e);
  // 902 : son dernier tronçon est hors de la zone -> relation complète relue ; la relation du lieu et ses attractions membres donnent l'emprise
  let U = []; const part = E.filter(e => !(e.type === 'way' && e.id === 2013));
  let r = await SI.lire({ rel: 950, bbox: lieu.bbox }, async u => { U.push(u); return J(/relation\/902/.test(u) ? E : part); }, muet);
  ok(U[0] === '/api/0.6/relation/950/full.json' && U.some(u => /map\.json\?bbox=/.test(u)) && U.includes('/api/0.6/relation/902/full.json') && r.els.some(e => e.id === 2013), 'lecture : lieu, tuiles, puis relation qui dépasse de la zone complétée');
  U = []; r = await SI.lire(lieu, async u => { U.push(u); return U.length === 1 ? http(u, 400) : J(E); }, muet);
  ok(U.length === 5 && r.els.length === E.length, 'tuile trop chargée (400) : quatre plus petites, objets réunis sans doublon');
  ok((await SI.lire({ rel: 950, origines: [[LAT, LON]] }, async u => /950/.test(u) ? http(u, 410) : J(E), muet)).els.length === E.length, 'lieu supprimé d\'OSM : emprise des attractions déjà ajoutées');
  ok(/emprise de ce lieu est inconnue/.test((await err(SI.lire({}, async () => J([]), muet))).message) && /trop grand/.test((await err(SI.lire({ bbox: [5, 45, 6, 46] }, async () => J([]), muet))).message), 'emprise inconnue ou lieu trop grand : dit en clair, sans requête');
  ok(/ : 503$/.test((await err(SI.lire(lieu, async u => http(u, 503), muet))).message), 'OSM en panne : l\'erreur remonte');
  console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})();
