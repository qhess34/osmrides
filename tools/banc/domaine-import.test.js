'use strict';
// Micro-test Node (sans navigateur) : import d'un domaine skiable (docs/ref/domaine-skiable.md, étape S1 ; editor/import-osm.js `domaine`) sur le domaine FICTIF du banc (domaine-fictif.js).
// Vérifie : nombre d'éléments, difficultés, tags lus (débit, places, durée, débrayable, sens, ele), écarts signalés, ni perte ni doublon (bilan), seul `demolished:building` écarté, taille du plan,
// simplification bornée, plan lisible SANS le moteur (vm vide + carte du lieu), résultat reproductible. Lancer : node tools/banc/domaine-import.test.js
const vm = require('vm'), path = require('path'), I = require('../../editor/import-osm.js'), D = require('./domaine-fictif.js'), T = require('../../engine/noyau/types-osm.js');
let fails = 0; const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const { elements, attendu: A } = D.construire(), R = I.domaine(elements, { origine: [D.LAT, D.LON], nom: 'Domaine fictif' }), P = R.park, F = R.fiche, rem = id => P.remontees.find(r => r.id === id);
const lecture = new Function(R.texte + '; return PARK;')(); // le plan se lit seul : aucune dépendance au moteur
const nomRem = n => P.remontees.find(r => r.nom === n);

ok('remontées : ' + A.remontees + ' lues (aerialway=*, hors gares et pylônes)', P.remontees.length === A.remontees && F.remontees.length === A.remontees, P.remontees.length);
ok('pistes : ' + A.pistes + ' lues, dont l\'une décrite par une relation et l\'un des polygones', P.pistes.length === A.pistes && P.pistes.filter(p => p.poly).length === 1 && P.pistes.filter(p => p.id[0] === 'r').length === 1, P.pistes.length);
const dif = {}; for (const p of P.pistes) { const k = p.diff || 'nonDonnee'; dif[k] = (dif[k] || 0) + 1; }
ok('difficultés : ' + JSON.stringify(A.difficultes), JSON.stringify(Object.keys(A.difficultes).sort().map(k => [k, A.difficultes[k]])) === JSON.stringify(Object.keys(dif).sort().map(k => [k, dif[k]])), dif);
ok('toutes les pistes de difficulté connue ont une teinte, freeride en pointillé, sans difficulté = gris neutre', P.pistes.every(p => !p.diff || T.PISTES[p.diff]) && T.PISTES.freeride.pointille && T.PISTES.inconnue.teinte);
ok('gares et pylônes rattachés à leur remontée : ' + A.gares + ' gares, ' + A.pylones + ' pylônes (dont 1 par proximité) ; 1 pylône éloigné gardé comme point',
  P.remontees.reduce((a, r) => a + r.g.length, 0) === A.gares && P.remontees.reduce((a, r) => a + r.py.length, 0) === A.pylones && P.pois.some(q => q[2] === 'aerialway=pylon'), [F.remontees.map(r => r.gares), F.remontees.map(r => r.pylones)]);
ok('proximité : le pylône voisin du câble est marqué', P.remontees.some(r => r.py.some(q => q[4] === 1 && q[2] === 2000)));
const tel = nomRem('Télésiège des Mélèzes'), gon = nomRem('Télécabine du Grand Pré');
ok('télésiège : débit 2400, 4 places, 5 min, débrayable, oneway=yes, catégorie siège, sens 1 d\'après oneway', tel.cap === 2400 && tel.pl === 4 && tel.dur === 5 && tel.deb === 1 && tel.oneway === 'yes' && tel.cat === 'siege' && tel.sens === 1 && F.remontees.find(r => r.id === tel.id).sens.source === 'oneway', tel);
ok('télécabine : durée « 8:30 » lue 8,5 min', gon.dur === 8.5 && gon.cat === 'cabine', gon.dur);
ok('tag non prévu gardé (aerialway:bubble) ; rien de perdu', tel.o && tel.o['aerialway:bubble'] === 'yes', tel.o);
ok('ele des gares et des pylônes lues (« 1925 m » = 1925), dénivelé donné par les gares seulement', tel.g.every(g => typeof g.ele === 'number') && tel.py.some(q => q[2] === 1925) && F.remontees.find(r => r.id === tel.id).denivele_m > 400, tel.py.slice(0, 2));
const cab = nomRem('Téléphérique de la Crête'), inc = nomRem('Remontée de type inconnu'), mix = nomRem('Télémixte du Col');
ok('écarts signalés, jamais corrigés en silence : oneway=no, deux gares d\'entrée, capacité illisible, type inconnu, piste sans difficulté',
  F.ecarts.some(e => /oneway=no/.test(e)) && F.ecarts.some(e => /2 gares aerialway:access=entry/.test(e)) && F.ecarts.some(e => /aerialway:capacity=beaucoup/.test(e)) && F.ecarts.some(e => /teleporteur/.test(e)) && F.ecarts.some(e => /piste:difficulty absente/.test(e)), F.ecarts);
ok('sens inconnu quand OSM ne le dit pas (téléphérique oneway=no et deux entrées) ; capacité illisible gardée dans « o », catégorie « autre »', cab.sens === 0 && inc.cap === undefined && inc.o['aerialway:capacity'] === 'beaucoup' && inc.cat === 'autre', [cab.sens, inc.o]);
ok('rien d\'inventé : débit, places, durée absents d\'OSM listés (« manque »), jamais remplis', mix.cap === undefined && mix.pl === undefined && mix.dur === undefined && F.remontees.find(r => r.id === mix.id).manque.length === 4, mix.manque || F.remontees.find(r => r.id === mix.id).manque);
ok('emprise : landuse=winter_sports et relation site=piste, boîte donnée', P.emprise.length === A.emprise && P.emprise.every(e => e.bbox && e.bbox[2] > e.bbox[0]), P.emprise.map(e => e.bbox));
// ── ni perte ni doublon ──
const b = F.bilan;
ok('bilan : objets lus = objets rangés (une catégorie chacun) ; entrées ' + b.total_entrees, b.total_entrees === b.total_sorties, b);
const nbTags = elements.filter(e => e.tags && Object.keys(e.tags).length).length, nbSans = elements.filter(e => e.type === 'way' && !(e.tags && Object.keys(e.tags).length)).length;
ok('chaque objet étiqueté de l\'extrait est compté une fois (' + nbTags + ' étiquetés + ' + nbSans + ' chemins sans étiquette = ' + (nbTags + nbSans) + ')', b.entrees.ways_etiquetes + b.entrees.relations + b.entrees.noeuds_etiquetes + b.entrees.ways_sans_etiquette === nbTags + nbSans, [b.entrees, nbTags, nbSans]);
ok('seul demolished:building est écarté (1 objet) ; chemins des relations repris dans leur relation (' + A.consommes + ')', F.ecartes.length === 1 && F.ecartes[0].motif === 'demolished:building' && b.sorties.ecartes === 1 && b.sorties.dans_une_relation === A.consommes && b.sorties.sans_etiquette === A.sansEtiquette, [F.ecartes, b.sorties]);
const ids = [...P.remontees.flatMap(r => [r.id, ...r.g.map(g => g.id)]), ...P.pistes.map(p => p.id), ...P.emprise.map(e => e.id), ...P.pois.map(q => q[5])];
ok('aucun doublon d\'identifiant OSM dans les remontées, gares, pistes, emprise et points', new Set(ids).size === ids.length, ids.length);
const nCouches = ['forest', 'lawn', 'plaza', 'water', 'rock', 'bld', 'paths', 'roads', 'steps'].reduce((a, k) => a + P[k].length, 0);
ok('décor : ' + A.decor + ' objets dans les couches (forêt, lac, éboulis, bâtiments, chemins, routes, escalier), multipolygone assemblé en un anneau', nCouches === b.sorties.decor && nCouches === A.decor && P.forest.some(f => f.length === 1 && f[0].length >= 70), [nCouches, b.sorties.decor]);
ok('points : restaurant/buvette et sommet gardés avec leur ele', P.pois.some(q => q[2] === 'amenity=cafe' && q[4] === 1830) && P.pois.some(q => q[2] === 'natural=peak' && q[4] === 2890) && b.sorties.pois === A.pois, P.pois.map(q => q[2]));
// ── taille, précision, simplification ──
ok('taille du plan : ' + F.taille_octets + ' octets ≤ 1 Mo, tolérance ' + F.tolerance + ' m', F.taille_octets === Buffer.byteLength(R.texte) && F.taille_octets <= 1048576 && F.tolerance === 2, F.taille_octets);
ok('précision 0,1 m : toute coordonnée est un multiple de 0,1', P.pistes.every(p => p.l.every(a => a.every(v => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6))) && tel.l.every(v => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6));
const brut = I.domaine(elements, { origine: [D.LAT, D.LON], tolerance: 0.0001 }), pBrut = brut.park.pistes[0], pSimp = P.pistes[0];
const dseg = (x, z, a, b2) => { const dx = a[2] - a[0], dz = a[3] - a[1], l = dx * dx + dz * dz; let u = l ? ((x - a[0]) * dx + (z - a[1]) * dz) / l : 0; u = Math.max(0, Math.min(1, u)); return Math.hypot(a[0] + u * dx - x, a[1] + u * dz - z); };
let dmax = 0; { const S = pSimp.l[0], B = pBrut.l[0]; for (let i = 0; i < B.length; i += 2) { let m = 1e9; for (let k = 2; k < S.length; k += 2) m = Math.min(m, dseg(B[i], B[i + 1], [S[k - 2], S[k - 1], S[k], S[k + 1]])); dmax = Math.max(dmax, m); } }
ok('simplification à 2 m : la piste perd des points (' + (pBrut.l[0].length >> 1) + ' → ' + (pSimp.l[0].length >> 1) + ') et ne s\'écarte jamais de plus de 2,2 m ; extrémités gardées', pSimp.l[0].length < pBrut.l[0].length && dmax <= 2.2 && pSimp.l[0][0] === pBrut.l[0][0] && pSimp.l[0].at(-1) === pBrut.l[0].at(-1), dmax);
ok('remontées jamais simplifiées (même nombre de points avec ou sans tolérance)', brut.park.remontees.every((r, i) => r.l.length === P.remontees[i].l.length));
const petit = I.domaine(elements, { origine: [D.LAT, D.LON], max_octets: 20000 });
ok('plan trop gros : la tolérance est relevée par paliers et le dit (' + petit.fiche.tolerance + ' m, ' + petit.fiche.taille_octets + ' octets)', petit.fiche.tolerance > 2 && petit.fiche.taille_octets < F.taille_octets && petit.log.some(l => /relevée/.test(l)), petit.fiche.tolerance);
// ── lisible par la page du lieu, sans le moteur ──
ok('plan.data.js se lit seul (const PARK) et égale le plan calculé', JSON.stringify(lecture) === JSON.stringify(P));
const CARTE = require(path.join(__dirname, '..', 'jeu', 'lieu-carte.js')), pl = CARTE.planVers(lecture, 0, 0);
ok('la carte du lieu actuelle lit ce plan (forêts, lac, bâtiments, chemins) : ' + pl.elts.length + ' éléments', pl.elts.length >= 10 && ['forest', 'water', 'bld', 'paths', 'roads'].every(k => pl.elts.some(e => e.k === k)), pl.elts.length);
ok('catalogue proposé : un élément par remontée, origine en degrés', F.elements.length === A.remontees && Object.values(F.origines).every(o => Math.abs(o[0] - D.LAT) < .05 && Math.abs(o[1] - D.LON) < .05), F.elements[0]);
ok('résultat reproductible (même texte à chaque import)', I.domaine(elements, { origine: [D.LAT, D.LON], nom: 'Domaine fictif' }).texte === R.texte);
const G = D.grand(), t0 = Date.now(), RG = I.domaine(G.elements, { origine: G.origine }), dt = Date.now() - t0;
ok('grand domaine fictif (50 remontées, 206 pistes, 2000 forêts, 2500 bâtiments) : plan de ' + RG.fiche.taille_octets + ' octets ≤ 1 Mo, tolérance ' + RG.fiche.tolerance + ' m, calculé en ' + dt + ' ms',
  RG.fiche.remontees.length === 50 && RG.fiche.pistes.total === 206 && RG.fiche.taille_octets <= 1048576 && RG.fiche.bilan.total_entrees === RG.fiche.bilan.total_sorties, [RG.fiche.taille_octets, RG.fiche.tolerance]);
ok('tables : remontée de type générique par catégorie, valeur inconnue = « autre »', T.aerialType('chair_lift').cat === 'siege' && T.aerialType('drag_lift').cat === 'perche' && T.aerialType('???').cat === 'autre');
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
