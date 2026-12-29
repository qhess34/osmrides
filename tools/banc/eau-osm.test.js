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
  const rep = E => { const M2 = I.mergeElements([E]); return I.build(M2, JSON.parse(JSON.stringify(D.spec))).res.cps.flatMap(c => c.slice(4)); };
  ok('descente sur roues (wheeled) repérée pour ses rails, pas une glissière (slide)', tags.includes('r0a') && tags.includes('r0b') && !rep(els.map(e => e.id === 13 ? Object.assign({}, e, { tags: Object.assign({}, e.tags, { 'water_ride:track': 'slide' }) }) : e)).some(t => /^r\d/.test(t)), tags);
  ok('hauteurs : gare au sol, pont à 4 m', h[0] === 0 && Math.max(...h) === 4, [h[0], Math.max(...h)]);
  const nv = JSON.parse(JSON.stringify(B.res.levels || [], (k, v) => typeof v === 'bigint' ? Number(v) : v));
  ok('niveaux : le pont layer=1 (montée et canal) en un seul tronçon', nv.length === 1 && nv[0][2] === 1 && Math.abs(nv[0][0] - 30) < 1 && nv[0][1] > 78 && nv[0][1] < 86, nv);
  const K = CR.pour('aquatique'), T = K.typeDepuisOSM(M, 99);
  ok('bateaux lus dans OSM (river_rafting → bouées)', T.kind === 'bouee', T);
  const data = I.parseData(I.text(B.res)), r = CR.configTexte({ el: 'essai', nom: 'Essai', kind: T.kind, data, spec: D.spec, date: '2000-01-01' });
  ok('configuration : couche aquatique, bateaux, ni train ni garage', /"extensions": \[\s*"aquatique"/.test(r.text) && /"shape": "bouee"/.test(r.text) && !/"trains"|"yard"|"car"/.test(r.text), r.text.slice(0, 600));
  const v = S.validate({ version: 1, site: { water: { boats: 10, belts: { 0: 'planches' } } } }), w = S.validate({ version: 1, site: { water: { belts: { 0: 'bois' } } } }), er = x => (Array.isArray(x) ? x : x.errors || []);
  ok('réglages des bateaux : acceptés, valeur inconnue refusée', !er(v).length && er(w).length === 1, [v, w]);
  { const x = q => er(S.validate({ version: 1, site: { water: { beltSpeeds: q } } })).length; const y = b => er(S.validate({ version: 1, site: { water: { boat: b } } })).length; ok('coque, longueur et rangs acceptés ; inconnus refusés', !y({ look: 'tronc' }) && !y({ look: 'menhir', len: 4, seats: 5, rows: [3, 2] }) && y({ look: 'x' }) === 1 && y({ rows: [0] }) === 1); ok('vitesse par lift : 0,3 à 4 m/s', !x({ 0: 1.2 }) && x({ 0: 9 }) === 1); }
  // « ele » des nœuds de voie (propriétaire 29/12) : lu comme sur les montagnes russes ; nœuds de voie gardés pour le renvoi vers OSM
  { const lire = a => { const E = JSON.parse(JSON.stringify(els)); for (const e of E) if (e.type === 'node' && a[e.id]) e.tags = { ele: String(a[e.id]) }; const M2 = I.mergeElements([E]), R = I.build(M2, JSON.parse(JSON.stringify(D.spec))).res; return JSON.parse(JSON.stringify(R, (k, v) => typeof v === 'bigint' ? Number(v) : v)); };
    const at = (R, x, z) => R.cps.reduce((m, c) => Math.hypot(c[0] - x, c[2] - z) < Math.hypot(m[0] - x, m[2] - z) ? c : m), R = lire({ 1: 80, 2: 80, 3: 89.5 }), sans = lire({}), seul = lire({ 3: 89.5 }), rel = C => C.map(c => +c[1]);
    ok('ele : hauteur exacte au nœud relevé, gare plate, forme gardée ailleurs', Math.abs(at(R, 50, 0)[1] - 9.5) < .01 && R.cps.filter(c => c[2] === 0 && c[0] <= 30).every(c => c[1] === 0) && at(R, 50, 30)[1] > 4 && at(R, 50, 30)[1] < 9.5 && at(R, 0, 60)[1] >= 0, rel(R.cps));
    ok('sans ele, ou sans ele sur la gare : hauteurs estimées inchangées', JSON.stringify(sans.cps) === JSON.stringify(seul.cps) && !sans.ele && Math.max(...rel(sans.cps)) === 4, rel(seul.cps));
    const T = R.trackNodes || []; ok('nœuds de voie gardés : un par nœud, dans l\'ordre, gare repérée, ele lue', T.length === 6 && T.map(q => q[1]).join() === 'n1,n2,n3,n4,n5,n6' && T.every((q, i) => !i || q[0] > T[i - 1][0]) && T[0][4] === 1 && T[1][4] === 1 && T[2][4] === 0 && T[2][3] === 89.5, T); }
  // descente en trois voies, la deuxième remonte (incline=up) : une bosse, sans creux sous l'arrivée ni crête plus haute que le départ
  const E2 = JSON.parse(JSON.stringify(els)); [[7, 50, 44], [8, 50, 52]].forEach(([id, x, z]) => E2.push({ type: 'node', id, lat: 45 - z / 111320, lon: 5 + x / (111320 * Math.cos(45 * Math.PI / 180)), version: 1 }));
  const w13 = E2.find(e => e.id === 13), rel = E2.find(e => e.id === 99); w13.nodes = [4, 7];
  for (const [id, nodes, incline] of [[16, [7, 8], 'up'], [17, [8, 5], 'down']]) { E2.push({ type: 'way', id, nodes, version: 1, tags: Object.assign({}, w13.tags, { incline }) }); rel.members.push({ type: 'way', ref: id, role: '' }); }
  const profil = E => { const M2 = I.mergeElements([E]), c = I.build(M2, JSON.parse(JSON.stringify(I.deduceSpec(M2, { rel: 99 }).spec))).res.cps, i0 = c.findIndex(p => p.includes('d0a')), i1 = c.findIndex(p => p.includes('d0b'));
    return { h: c.slice(i0, i1 + 1).map(p => +p[1]), nb: c.flatMap(p => p.slice(4)).filter(t => /^d\d+a$/.test(t)).length }; };
  const montees = h => h.filter((x, i) => i && x > h[i - 1] + .01).length, b = profil(E2), sans = profil(E2.map(e => e.id === 16 ? Object.assign({}, e, { tags: w13.tags }) : e));
  ok('bosse : une seule descente, qui remonte puis finit au sol', b.nb === 1 && montees(b.h) > 1 && b.h[b.h.length - 1] === 0 && Math.min(...b.h) >= 0 && Math.max(...b.h) === b.h[0], b);
  ok('sans incline=up : pente continue', sans.nb === 1 && montees(sans.h) === 0, sans);
  // sans aucun layer (La Revanche des Pirates) : hauteurs déduites des descentes ; ligne de frein (break ou brake_run) et tunnel lus
  { const E = els.map(e => { if (e.type !== 'way') return e; const t = Object.assign({}, e.tags); delete t.layer; if (e.id === 13) t.incline = 'down'; if (e.id === 14) t['water_ride:track'] = 'break'; if (e.id === 15) t.tunnel = 'yes'; return Object.assign({}, e, { tags: t }); });
    const M2 = I.mergeElements([E]), R = I.build(M2, JSON.parse(JSON.stringify(I.deduceSpec(M2, { rel: 99 }).spec))).res, c = R.cps, H = c.map(p => +p[1]), tg = c.flatMap(p => p.slice(4)), crete = Math.max(...H);
    ok('sans layer : la montée rattrape la descente, gare et fin au sol', crete > 5 && crete < 20 && H[0] === 0 && H[H.length - 1] === 0, [crete, H[0], H[H.length - 1]]);
    ok('ligne de frein et tunnel repérés', tg.includes('f0a') && tg.includes('f0b') && (R.tunnels || []).length === 1 && !(B.res.tunnels || []).length, [tg, R.tunnels]);
    const g = b => er(S.validate({ version: 1, site: { water: b } })).length; ok('gare, cantons et places de front : acceptés, valeurs inconnues refusées', !g({ station: 'arret', cantons: { 0: 3 }, boat: { cols: 4, col: '#b5532e', look: 'large' } }) && g({ station: 'x' }) === 1 && g({ cantons: { 0: 0 } }) === 1 && g({ boat: { col: 'rouge' } }) === 1); }
  // bâtiment de la gare : contient le milieu du tronçon (deux nœuds, un bout dehors) ; le petit toit au-dessus ne passe pas avant lui, mais sert s'il est seul
  const carre = (id, x0, x1, z, building) => { const c = [[x0, -z], [x1, -z], [x1, z], [x0, z]].map(([x, y], i) => ({ type: 'node', id: id * 10 + i, lat: 45 - y / 111320, lon: 5 + x / (111320 * Math.cos(45 * Math.PI / 180)), version: 1 }));
    return c.concat({ type: 'way', id, nodes: [0, 1, 2, 3, 0].map(i => id * 10 + i), version: 1, tags: { building } }); };
  const bat = carre(50, -2, 28, 6, 'yes'), toit = carre(51, 10, 20, 3, 'roof'), gare = E => (I.deduceSpec(I.mergeElements([E]), { rel: 99 }).spec.polys || {}).station;
  ok('gare : vrai bâtiment avant le toit, quel que soit l\'ordre ; toit à défaut', gare(els.concat(bat, toit)) === 50 && gare(els.concat(carre(49, 10, 20, 3, 'roof'), bat)) === 50 && gare(els.concat(toit)) === 51, [gare(els.concat(bat, toit)), gare(els.concat(toit))]);
} catch (e) { fails++; out.push('FAIL exception ' + e.stack.split('\n').slice(0, 3).join(' ')); }
console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
