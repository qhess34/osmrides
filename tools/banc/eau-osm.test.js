'use strict';
/* Parcours d'eau lu dans OSM (engine/aquatique/import.js, import et création de l'éditeur), sur un extrait fabriqué : fiche déduite de la relation, repères des
   montées et descentes, hauteurs, configuration générée, réglages acceptés. Aucune donnée de parc. */
const I = require('../../editor/import-osm.js'), CR = require('../../editor/creation.js'), S = require('../../editor/schema.js');
let fails = 0; const out = [], ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const els = [], pt = (id, x, z) => els.push({ type: 'node', id, lat: 45 - z / 111320, lon: 5 + x / (111320 * Math.cos(45 * Math.PI / 180)), version: 1 });
[[0, 0], [30, 0], [50, 0], [50, 30], [50, 60], [0, 60]].forEach((p, i) => pt(i + 1, p[0], p[1]));
const way = (id, nodes, tags) => els.push({ type: 'way', id, nodes, version: 1, tags: Object.assign({ water_ride: 'track', waterway: 'canal' }, tags) });
way(10, [1, 2], { 'water_ride:track': 'station' }); way(11, [2, 3], { 'water_ride:track': 'lift_hill', bridge: 'yes', layer: '1', incline: 'up' });
way(12, [3, 4], { bridge: 'yes', layer: '1' }); way(13, [4, 5], { 'water_ride:track': 'wheeled' }); way(14, [6, 5], {}); way(15, [6, 1], {}); // w14 dessinée à l'envers
els.push({ type: 'relation', id: 99, version: 1, tags: { type: 'site', name: 'Essai', attraction: 'river_rafting' }, members: [10, 11, 12, 13, 14, 15].map(ref => ({ type: 'way', ref, role: '' })) });
try {
  const M = I.mergeElements([els]), D = I.deduceSpec(M, { rel: 99 });
  ok('fiche : type aquatique, gare en départ', D.spec.type === 'aquatique' && D.spec.start_way === 10 && D.spec.track_ways.length === 6, D.spec);
  const B = I.build(M, JSON.parse(JSON.stringify(D.spec))), C = B.res.cps, tags = C.flatMap(c => c.slice(4)), h = C.map(c => +c[1]);
  ok('repères de la gare, de la montée et de la descente', ['st0', 'st1', 'm0a', 'm0b', 'd0a', 'd0b'].every(t => tags.includes(t)), tags);
  ok('hauteurs : gare au sol, pont à 4 m', h[0] === 0 && Math.max(...h) === 4, [h[0], Math.max(...h)]);
  const K = CR.pour('aquatique'), T = K.typeDepuisOSM(M, 99);
  ok('bateaux lus dans OSM (river_rafting → bouées)', T.kind === 'bouee', T);
  const data = I.parseData(I.text(B.res)), r = CR.configTexte({ el: 'essai', nom: 'Essai', kind: T.kind, data, spec: D.spec, date: '2000-01-01' });
  ok('configuration : couche aquatique, bateaux, ni train ni garage', /"extensions": \[\s*"aquatique"/.test(r.text) && /"shape": "bouee"/.test(r.text) && !/"trains"|"yard"|"car"/.test(r.text), r.text.slice(0, 600));
  const v = S.validate({ version: 1, site: { water: { boats: 10, belts: { 0: 'planches' } } } }), w = S.validate({ version: 1, site: { water: { belts: { 0: 'bois' } } } }), er = x => (Array.isArray(x) ? x : x.errors || []);
  ok('réglages des bateaux : acceptés, valeur inconnue refusée', !er(v).length && er(w).length === 1, [v, w]);
} catch (e) { fails++; out.push('FAIL exception ' + e.stack.split('\n').slice(0, 3).join(' ')); }
console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
