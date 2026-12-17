'use strict';
/* Domaine skiable FICTIF du banc d'essai (docs/ref/domaine-skiable.md, étape S1) : un extrait OSM synthétique (format JSON de l'API 0.6), aucune donnée de station réelle.
     construire(opt) -> { elements, attendu }   elements : tableau d'objets OSM ; attendu : ce que l'import doit retrouver (nombres, difficultés, écarts, objet écarté).
   Contenu : 7 remontées (télésiège débrayable, télécabine, téléski à sens unique, tapis, téléphérique à deux gares d'entrée, remontée sans débit ni durée, valeur `aerialway` inconnue) avec gares
   et pylônes (dont `ele` en texte, un pylône posé à côté du câble, un pylône loin de tout), 15 pistes (vertes, bleues, rouges, noires, hors-piste, une relation de piste, un polygone, une sans difficulté,
   un fil de fond, une luge), l'emprise (`landuse=winter_sports` et relation `site=piste`), du décor (forêts dont un multipolygone en deux tronçons, lac, bâtiments, chemins, routes, escalier, restaurant,
   sommet), un bâtiment `demolished:building` (seul objet à écarter) et un chemin sans étiquette. Tracés à 120 à 300 sommets (simplifiables). Graine fixe : même extrait à chaque appel. */
const LAT = 45.5, LON = 6.5, KX = 111320 * Math.cos(LAT * Math.PI / 180);
function construire(opt) {
  opt = opt || {}; let s = (opt.graine || 7) >>> 0; const A = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const E = [], ll = (x, z) => ({ lat: +(LAT - z / 111320).toFixed(7), lon: +(LON + x / KX).toFixed(7) });
  let nid = 1000, wid = 5000, rid = 90;
  const node = (x, z, tags) => { const id = ++nid; E.push(Object.assign({ type: 'node', id, version: 1 }, ll(x, z), tags ? { tags } : {})); return id; };
  const way = (nodes, tags) => { const id = ++wid; E.push({ type: 'way', id, version: 1, nodes, tags }); return id; };
  const ligne = (P, tags, n) => { const ids = P.map(q => node(q[0], q[1])); return way(ids, tags); };
  const zig = (x0, z0, x1, z1, n, amp) => { const P = []; for (let i = 0; i <= n; i++) { const u = i / n, nx = -(z1 - z0), nz = x1 - x0, l = Math.hypot(nx, nz) || 1; const w = Math.sin(u * 17) * amp + (A() - .5) * amp * .3; P.push([x0 + (x1 - x0) * u + nx / l * w, z0 + (z1 - z0) * u + nz / l * w]); } return P; };
  const att = { remontees: 0, pistes: 0, difficultes: {}, gares: 0, pylones: 0, pois: 0, ecartes: [], ecarts: {} };
  // ── remontées : [type, tags, bas, haut, gares (access bas, haut), nombre de pylônes] ──
  const REM = [
    ['chair_lift', { name: 'Télésiège des Mélèzes', 'aerialway:capacity': '2400', 'aerialway:occupancy': '4', 'aerialway:duration': '5', 'aerialway:detachable': 'yes', oneway: 'yes', 'aerialway:bubble': 'yes' }, [-1500, 1200], [-300, -200], ['entry', 'exit'], 9],
    ['gondola', { name: 'Télécabine du Grand Pré', 'aerialway:capacity': '2000', 'aerialway:occupancy': '8', 'aerialway:duration': '8:30', 'aerialway:detachable': 'yes', oneway: 'yes' }, [-1700, 1400], [200, -600], ['entry', 'exit'], 12],
    ['drag_lift', { name: 'Téléski des Lacs', 'aerialway:capacity': '800', 'aerialway:occupancy': '1', 'aerialway:duration': '3', oneway: 'yes' }, [300, 900], [900, 300], ['entry', 'exit'], 6],
    ['magic_carpet', { name: 'Tapis des Débutants', 'aerialway:capacity': '600' }, [-1650, 1450], [-1560, 1390], ['entry', 'exit'], 0],
    ['cable_car', { name: 'Téléphérique de la Crête', 'aerialway:capacity': '1500', 'aerialway:occupancy': '80', 'aerialway:duration': '9', oneway: 'no' }, [800, 1100], [1700, -900], ['entry', 'entry'], 3],
    ['mixed_lift', { name: 'Télémixte du Col' }, [-800, 700], [600, -300], ['entry', 'exit'], 8],
    ['rope_tow_fictif', { name: 'Remontée de type inconnu', 'aerialway:capacity': 'beaucoup' }, [1200, 1300], [1400, 1150], ['entry', 'exit'], 2]];
  REM.forEach(([ty, tags, b, h, acc, np], k) => {
    const P = [b].concat(Array.from({ length: np }, (x, i) => [b[0] + (h[0] - b[0]) * (i + 1) / (np + 1), b[1] + (h[1] - b[1]) * (i + 1) / (np + 1)]), [h]);
    const ids = P.map(q => node(q[0], q[1]));
    // gares : nœuds de la remontée aux deux bouts ; pylônes : nœuds intermédiaires (ele en texte pour un sur deux)
    E.find(e => e.id === ids[0]).tags = { aerialway: 'station', name: 'Gare aval ' + (k + 1), 'aerialway:access': acc[0], ele: String(1800 + k * 20) };
    E.find(e => e.id === ids[ids.length - 1]).tags = { aerialway: 'station', name: 'Gare amont ' + (k + 1), 'aerialway:access': acc[1], ele: k === 3 ? '1830' : String(2300 + k * 30) };
    for (let i = 1; i < ids.length - 1; i++) E.find(e => e.id === ids[i]).tags = { aerialway: 'pylon', ele: i % 2 ? String(1900 + i * 25) + ' m' : String(1900 + i * 25) };
    way(ids, Object.assign({ aerialway: ty === 'rope_tow_fictif' ? 'teleporteur' : ty }, tags)); att.remontees++; att.gares += 2; att.pylones += np;
  });
  att.ecarts.oneway = 1; att.ecarts.deuxEntrees = 1; att.ecarts.capaciteIllisible = 1; att.ecarts.typeInconnu = 1;
  // un pylône posé à côté du câble du télésiège (10 m) : rattaché par proximité ; un pylône loin de tout : gardé comme point
  node(-895, 503, { aerialway: 'pylon', ele: '2000' }); att.pylones++;
  node(2500, 2500, { aerialway: 'pylon' }); att.pois++;
  // ── pistes : [difficulté, nom, départ, arrivée, type, tags en plus] ──
  const PIS = [['novice', 'Les Pâquerettes', [-1560, 1390], [-1650, 1450]], ['novice', 'Premiers Pas', [-1500, 1200], [-1560, 1390]], ['novice', 'La Prairie', [-300, -200], [-900, 400]],
    ['easy', 'Le Replat', [-300, -200], [-1000, 800]], ['easy', 'Les Sapins', [200, -600], [-500, 300]], ['easy', 'Belle Vue', [900, 300], [300, 900]],
    ['intermediate', 'Grand Pré', [200, -600], [-1700, 1400]], ['intermediate', 'Le Col', [600, -300], [-800, 700]], ['intermediate', 'Les Lacs', [900, 300], [500, 800]],
    ['advanced', 'La Crête', [1700, -900], [800, 1100]], ['advanced', 'Mur du Loup', [600, -300], [100, 400]], ['expert', 'Couloir Nord', [1700, -900], [1300, 100]],
    ['freeride', 'Face Ouest', [600, -300], [-200, 900]]];
  for (const [d, nom, a, b] of PIS) { ligne(zig(a[0], a[1], b[0], b[1], 120 + Math.floor(A() * 180), 40), Object.assign({ 'piste:type': 'downhill', 'piste:difficulty': d, name: nom }, d === 'freeride' ? {} : { 'piste:grooming': 'classic' })); att.pistes++; att.difficultes[d] = (att.difficultes[d] || 0) + 1; }
  // piste sans difficulté, fil de fond, luge, polygone (snow park) : lues telles quelles
  ligne(zig(-1000, 800, -1300, 1000, 150, 30), { 'piste:type': 'downhill', name: 'Piste sans difficulté' }); att.pistes++; att.difficultes.nonDonnee = 1; att.ecarts.sansDifficulte = 1;
  ligne(zig(-1200, 1500, -300, 1600, 200, 25), { 'piste:type': 'nordic', 'piste:difficulty': 'easy', name: 'Boucle de fond' }); att.pistes++; att.difficultes.easy++;
  ligne(zig(900, 300, 1000, 700, 100, 15), { 'piste:type': 'sled', 'piste:difficulty': 'novice', name: 'Piste de luge' }); att.pistes++; att.difficultes.novice++;
  { const c = [[-600, 500], [-500, 480], [-480, 560], [-590, 580]].map(q => node(q[0], q[1])); c.push(c[0]); way(c, { 'piste:type': 'snow_park', 'piste:difficulty': 'intermediate', area: 'yes', name: 'Snowpark' }); att.pistes++; att.difficultes.intermediate++; }
  // piste décrite par une relation (tronçons sans étiquette)
  { const a = ligne(zig(1000, -100, 800, 200, 60, 20), undefined), b = ligne(zig(800, 200, 700, 500, 60, 20), undefined); delete E.find(e => e.id === a).tags; delete E.find(e => e.id === b).tags;
    E.push({ type: 'relation', id: ++rid, version: 1, members: [{ type: 'way', ref: a, role: '' }, { type: 'way', ref: b, role: '' }], tags: { type: 'route', route: 'piste', 'piste:type': 'downhill', 'piste:difficulty': 'easy', name: 'Piste en relation' } }); att.pistes++; att.difficultes.easy++; att.relationsPiste = 1; att.consommes = 2; }
  // ── emprise ──
  { const c = [[-2000, -1100], [2100, -1100], [2100, 1700], [-2000, 1700]].map(q => node(q[0], q[1])); c.push(c[0]); way(c, { landuse: 'winter_sports', name: 'Domaine fictif' }); att.emprise = 1; }
  { const m = ligne([[-300, -200], [-200, -150]], { highway: 'track' }); E.push({ type: 'relation', id: ++rid, version: 1, members: [{ type: 'way', ref: m, role: '' }], tags: { type: 'site', site: 'piste', name: 'Station fictive' } }); att.emprise++; att.decor = 1; }
  // ── décor ──
  const blob = (cx, cz, r, n) => { const ids = []; for (let i = 0; i < n; i++) { const t = i / n * 6.2832, rr = r * (.75 + .25 * Math.sin(3 * t)); ids.push(node(cx + rr * Math.cos(t), cz + rr * Math.sin(t))); } ids.push(ids[0]); return ids; };
  way(blob(-1200, -300, 250, 80), { landuse: 'forest' }); way(blob(1300, 400, 180, 60), { natural: 'wood' }); att.decor += 2;
  { const o = blob(0, 1000, 220, 40); o.pop(); const w1 = way(o.slice(0, 21), undefined), w2 = way(o.slice(20).concat(o[0]), undefined); delete E.find(e => e.id === w1).tags; delete E.find(e => e.id === w2).tags;
    E.push({ type: 'relation', id: ++rid, version: 1, members: [{ type: 'way', ref: w1, role: 'outer' }, { type: 'way', ref: w2, role: 'outer' }], tags: { type: 'multipolygon', landuse: 'forest' } }); att.decor++; att.consommes += 2; }
  way(blob(1500, 900, 90, 30), { natural: 'water', water: 'lake' }); att.decor++;
  way(blob(-400, 1250, 30, 20), { natural: 'scree' }); att.decor++;
  { const B = (x, z, w, tags) => { const c = [[x, z], [x + w, z], [x + w, z + w], [x, z + w]].map(q => node(q[0], q[1])); c.push(c[0]); return way(c, tags); };
    B(-320, -230, 22, { building: 'yes', name: 'Gare du télésiège' }); B(-340, -200, 16, { building: 'commercial', amenity: 'restaurant', name: 'Restaurant d\'altitude' }); att.decor += 2;
    B(2000, 1600, 10, { 'demolished:building': 'yes', name: 'Ancien chalet' }); att.ecartes.push('demolished:building'); }
  ligne(zig(-1650, 1450, -1300, 1100, 80, 10), { highway: 'service' }); ligne(zig(-300, -200, 100, -100, 50, 8), { highway: 'footway' }); ligne([[-1500, 1210], [-1490, 1200]], { highway: 'steps' }); att.decor += 3;
  ligne([[0, 0], [10, 10]], undefined); att.sansEtiquette = 1; // chemin sans étiquette, hors relation
  node(-1580, 1380, { amenity: 'cafe', name: 'Buvette', ele: '1830' }); node(1650, -880, { natural: 'peak', name: 'Sommet fictif', ele: '2890' }); att.pois += 2;
  return { elements: E, attendu: att, origine: [LAT, LON] };
}
// Domaine fictif de la taille d'un grand domaine (50 remontées, 206 pistes de 300 à 600 sommets, 2000 forêts et 2500 bâtiments sur 10 x 11 km) pour mesurer la taille du plan (ESTIMÉ : ordre de grandeur de Vars)
function grand(graine) {
  let s = (graine || 3) >>> 0; const A = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const E = [], ll = (x, z) => ({ lat: +(LAT - z / 111320).toFixed(7), lon: +(LON + x / KX).toFixed(7) }); let nid = 1e6, wid = 5e6;
  const node = (x, z, tags) => { E.push(Object.assign({ type: 'node', id: ++nid, version: 1 }, ll(x, z), tags ? { tags } : {})); return nid; };
  const way = (nodes, tags) => { E.push({ type: 'way', id: ++wid, version: 1, nodes, tags }); return wid; };
  const X = () => (A() - .5) * 10000, Z = () => (A() - .5) * 11000;
  for (let i = 0; i < 50; i++) { const x = X(), z = Z(), dx = (A() - .5) * 1500, dz = (A() - .5) * 1500, ids = []; for (let k = 0; k <= 12; k++) ids.push(node(x + dx * k / 12, z + dz * k / 12, k === 0 || k === 12 ? { aerialway: 'station', 'aerialway:access': k ? 'exit' : 'entry', ele: String(2000 + k * 20) } : { aerialway: 'pylon', ele: '2100' }));
    way(ids, { aerialway: i % 3 ? 'chair_lift' : 'gondola', name: 'Remontée ' + i, 'aerialway:capacity': '2000', 'aerialway:occupancy': '4', 'aerialway:duration': '6', oneway: 'yes' }); }
  const D = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride'];
  for (let i = 0; i < 206; i++) { const x = X(), z = Z(), n = 300 + Math.floor(A() * 300), ids = []; let px = x, pz = z, d = A() * 6.28; for (let k = 0; k < n; k++) { d += (A() - .5) * .5; px += Math.cos(d) * 4; pz += Math.sin(d) * 4; ids.push(node(px, pz)); } way(ids, { 'piste:type': 'downhill', 'piste:difficulty': D[i % 6], name: 'Piste ' + i }); }
  const poly = (cx, cz, r, n) => { const ids = []; for (let k = 0; k < n; k++) { const t = k / n * 6.2832, rr = r * (.8 + .2 * Math.sin(5 * t + cx)); ids.push(node(cx + rr * Math.cos(t), cz + rr * Math.sin(t))); } ids.push(ids[0]); return ids; };
  for (let i = 0; i < 2000; i++) way(poly(X(), Z(), 60 + A() * 300, 60), { landuse: 'forest' });
  for (let i = 0; i < 2500; i++) way(poly(X(), Z(), 6 + A() * 8, 8), { building: 'yes' });
  way(poly(0, 0, 5000, 400), { landuse: 'winter_sports' });
  return { elements: E, origine: [LAT, LON] };
}
module.exports = { construire, grand, LAT, LON };
