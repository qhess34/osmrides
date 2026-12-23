'use strict';
// « Mettre à jour depuis OSM » après un redécoupage des tronçons dans OSM (propriétaire 17/12, Vol d'Icare, rail moving w1590758112 toujours pas réglable) : VRAIES données OSM
// (tools/banc/osm/vol-d-icare-voie.json : tronçons de voie de la relation 22754616, aujourd'hui et le 07/12 au matin, avant le tracé du rail moving). La fiche d'un ajout
// fait le 07/12 au matin liste les tronçons d'alors ; ils ne forment plus un circuit : avant, la mise à jour gardait l'ancien circuit (sans tr0 / tr1 : rien à régler ni à cliquer).
const fs = require('fs'), path = require('path'), I = require('../../editor/import-osm.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const X = JSON.parse(fs.readFileSync(path.join(__dirname, 'osm', 'vol-d-icare-voie.json'), 'utf8')), REL = 22754616, MOV = 1590758112;
// ajout du 07/12 au matin : fiche déduite de la relation d'alors (site_rel ajouté comme l'assistant de l'écran « Jeu », editor/jeu.js), données écrites
const D2 = I.deduceSpec(X.v2, { rel: REL }), fiche = Object.assign({}, D2.spec, { site_rel: REL, site_name: D2.site.name }), avant = I.text(I.merge(null, I.build(X.v2, JSON.stringify(fiche)), null));
ok(!fiche.track_ways.includes(MOV) && !/"tr0"/.test(avant), 'ajout du 07/12 au matin : rail moving pas encore dans OSM (fiche ' + fiche.track_ways.length + ' tronçons)');
// mise à jour depuis OSM aujourd'hui, avec cette fiche
const B = I.build(X.actuel, JSON.stringify(fiche)), P = I.parseData(I.text(I.merge(avant, B, null)));
const rep = k => P.cps.find(c => c[4] === k), t0 = rep('tr0'), t1 = rep('tr1');
ok(B.ok.circuit && !B.warnings.some(w => /circuit non importé/.test(w)) && B.warnings.some(w => /relue dans la relation r22754616/.test(w)), 'mise à jour : circuit relu (tronçons pris dans la relation), avertissement en clair');
ok(B.fiche && B.fiche.track_ways.includes(MOV) && B.fiche.site_rel === REL && B.fiche.origin.join() === fiche.origin.join(), 'fiche à jour rendue (w' + MOV + ' dans le circuit, origine et relation gardées)');
// repères du rail mobile : aux deux bouts du tronçon moving réel (nœuds n14461112934 → n14461112935), au rééchantillonnage près (1 m) : tout le rail est cliquable
// (avant : posés sur le point de contrôle d'avant, pas de 3 m : le rail du jeu s'arrêtait 2,4 m avant le bout du way)
const nd = new Map(X.actuel.filter(e => e.type === 'node').map(e => [e.id, e])), [lat0, lon0] = fiche.origin, kx = 111320 * Math.cos(lat0 * Math.PI / 180);
const xz = id => { const n = nd.get(id); return [(n.lon - lon0) * kx, -(n.lat - lat0) * 111320]; }, d = (c, q) => Math.hypot(c[0] - q[0], c[2] - q[1]);
const w = X.actuel.find(e => e.type === 'way' && e.id === MOV), a = xz(w.nodes[0]), b = xz(w.nodes[w.nodes.length - 1]);
ok(t0 && t1 && d(t0, a) <= .6 && d(t1, b) <= .6, 'repères tr0 → tr1 = rail moving w' + MOV + ' (écarts ' + (t0 && t1 ? d(t0, a).toFixed(1) + ' / ' + d(t1, b).toFixed(1) : '?') + ' m)');
// rail droit dans OSM : droit dans le jeu (propriétaire 23/12, « rails de travers dans le garage » : le lissage du virage du lift courbait le bout du rail, voies de garage tournées)
const i0 = P.cps.indexOf(t0), i1 = P.cps.indexOf(t1), ec = c => Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[2] - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
const pire = Math.max(...P.cps.slice(i0, i1 + 2).map(ec)); ok(i1 > i0 && pire < .05, 'rail moving droit, bouts compris (écart à la droite d\'OSM ' + pire.toFixed(2) + ' m)');
// sans relation dans la fiche (fiche écrite à la main) : rien ne change, circuit actuel gardé
const Bm = I.build(X.actuel, JSON.stringify(Object.assign({}, fiche, { site_rel: undefined })));
ok(!Bm.ok.circuit && !Bm.fiche && Bm.warnings.some(w => /circuit non importé/.test(w)), 'fiche sans relation : circuit actuel gardé comme avant');
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
