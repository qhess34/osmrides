'use strict';
// Origine du repère (0, 0) lue dans OSM seul (convergence, étape 2 ; docs/ref/import-osm.md « Origine du repère ») : VRAIES données OSM figées de la recette
// (tools/recette/fixtures/<id>.osm.json.gz). Règle : premier nœud de la gare (début de la suite de tronçons roller_coaster:track=station, sens du circuit).
// 1) création par l'éditeur (deduceSpec) et fiche écrite à la main (tronçon de départ des fiches des parcs, sans relation) : même origine, exactement le nœud OSM ;
// 2) OSM complété à côté (chemin et bâtiment ajoutés à la relation, membres réordonnés, tronçon de gare redécoupé) : origine inchangée ;
// 3) mise à jour depuis OSM : l'origine de la fiche est gardée (données identiques d'une mise à jour à l'autre, pas de saut).
const fs = require('fs'), path = require('path'), zlib = require('zlib'), I = require('../../editor/import-osm.js'), A = require('../recette/attractions.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const fx = id => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '..', 'recette', 'fixtures', id + '.osm.json.gz')))).elements;
// tronçon de départ des fiches écrites à la main (osmrides_parks, lieux/parc/asterix/<el>.fiche.json ; OzIris : tronçon forcé en gare par la fiche, pas celui d'OSM)
const MAIN = { zeus: 421677659, goudurix: 937067647, hourra: 1580086184, oziris: 1580412873 };
const egal = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
for (const a of A) {
  const els = fx(a.id), N = new Map(els.filter(e => e.type === 'node').map(e => [e.id, e])), D = I.deduceSpec(els, { rel: a.rel }), O = I.origineOSM(els, { rel: a.rel }), n = N.get(O.node);
  const W = new Map(els.filter(e => e.type === 'way').map(e => [e.id, e])), wg = W.get(O.way);
  ok(egal(D.spec.origin, O.origin) && egal(O.origin, [n.lat, n.lon]) && wg.tags['roller_coaster:track'] === 'station' && wg.nodes[0] === O.node,
    a.id + ' : création = premier nœud de la gare n' + O.node + ' (w' + O.way + '), coordonnées OSM sans arrondi');
  if (MAIN[a.id]) { const H = I.origineOSM(els, { start_way: MAIN[a.id] }); ok(egal(H.origin, O.origin) && H.rel === a.rel, a.id + ' : fiche écrite à la main (départ w' + MAIN[a.id] + ', sans relation) : même origine'); }
  // OSM complété à côté
  const X = JSON.parse(JSON.stringify(els)), R = X.find(e => e.type === 'relation' && e.id === a.rel), maxId = Math.max(...X.map(e => e.id)) + 10;
  X.push({ type: 'node', id: maxId, version: 1, lat: n.lat + .002, lon: n.lon + .002 }, { type: 'node', id: maxId + 1, version: 1, lat: n.lat + .0021, lon: n.lon + .0021, tags: { entrance: 'yes' } },
    { type: 'way', id: maxId + 2, version: 1, nodes: [maxId, maxId + 1], tags: { highway: 'footway' } });
  R.members.push({ type: 'way', ref: maxId + 2, role: '' }); R.members.reverse();
  const s = X.find(e => e.type === 'way' && e.id === O.way);
  if (s.nodes.length > 2) { const k = s.nodes.length >> 1, s2 = Object.assign({}, s, { id: maxId + 3, nodes: s.nodes.slice(k) }); s.nodes = s.nodes.slice(0, k + 1); X.push(s2); R.members.unshift({ type: 'way', ref: s2.id, role: '' }); } // aval listé d'abord
  else { const a0 = N.get(s.nodes[0]), a1 = N.get(s.nodes[1]), m = { type: 'node', id: maxId + 4, version: 1, lat: (a0.lat + a1.lat) / 2, lon: (a0.lon + a1.lon) / 2 }; X.push(m); const s2 = Object.assign({}, s, { id: maxId + 3, nodes: [m.id, s.nodes[1]] }); s.nodes = [s.nodes[0], m.id]; X.push(s2); R.members.unshift({ type: 'way', ref: s2.id, role: '' }); }
  let D2 = null; try { D2 = I.deduceSpec(X, { rel: a.rel }); } catch (e) { }
  ok(D2 && egal(D2.spec.origin, O.origin) && egal(I.origineOSM(X, { rel: a.rel }).origin, O.origin), a.id + ' : OSM complété à côté (chemin ajouté, membres réordonnés, tronçon de gare redécoupé) : origine inchangée');
  // mise à jour depuis OSM : origine de la fiche gardée, même une autre que la règle (ancienne fiche) ; deux mises à jour donnent le même fichier
  const fiche = Object.assign({}, D.spec, { site_rel: a.rel }), t1 = I.text(I.merge(null, I.build(els, JSON.stringify(fiche)), null)), t2 = I.text(I.merge(t1, I.build(els, JSON.stringify(fiche)), null));
  const autre = Object.assign({}, fiche, { origin: [O.origin[0] + .0001, O.origin[1] - .0001] }), Da = I.deduceSpec(els, { rel: a.rel, origin: autre.origin });
  const c0 = I.parseData(t1).cps[0], c1 = I.parseData(I.text(I.merge(null, I.build(els, JSON.stringify(autre)), null))).cps[0], kx = 111320 * Math.cos(O.origin[0] * Math.PI / 180);
  ok(t1 === t2 && egal(Da.spec.origin, autre.origin) && Math.abs(c1[0] - c0[0] - .0001 * kx) < .02 && Math.abs(c1[2] - c0[2] - .0001 * 111320) < .02,
    a.id + ' : mise à jour : origine de la fiche gardée (pas de saut), fichier identique d\'une mise à jour à l\'autre');
}
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
