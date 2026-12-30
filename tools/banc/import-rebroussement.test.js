'use strict';
/* Micro-test (sans navigateur) : import d'un circuit à rebroussement (docs/ref/import-osm.md). Relation synthétique : gare absente de la relation, deux lifts, deux aiguillages (railway=switch) suivis d'une impasse
   finie par railway=buffer_stop, une voie au tag inconnu. */
const I = require('../../editor/import-osm.js');
let f = 0; const ok = (n, c, d) => { if (!c) f++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(d))); };
const LAT = 49, LON = 2, kx = 111320 * Math.cos(LAT * Math.PI / 180), N = [], W = []; let nid = 1;
const n = (x, z, tags) => { N.push({ type: 'node', id: nid, version: 1, lat: LAT - z / 111320, lon: LON + x / kx, tags }); return nid++; };
const w = (id, nodes, t) => { W.push({ type: 'way', id, version: 1, nodes, tags: Object.assign({ roller_coaster: 'track' }, t) }); };
const RT = v => ({ 'roller_coaster:track': v });
const a = n(0, -14), b = n(0, 2), c = n(0, 22), d = n(10, 32), e = n(30, 32), g = n(40, 22), h = n(40, 10), i = n(40, 0), A = n(40, -40, { railway: 'switch' }), bA = n(40, -60, { railway: 'buffer_stop' });
const m1 = n(37, -33), k = n(30, -30), l = n(18, -30), m2 = n(12, -34), B = n(10, -42, { railway: 'switch' }), bB = n(10, -62, { railway: 'buffer_stop' }), r1 = n(7, -36), r = n(0, -30);
w(1, [a, b], RT('station')); w(2, [b, c, d]); w(3, [d, e], RT('lift_hill')); w(4, [e, g, h]); w(5, [h, i], RT('lift_hill')); w(6, [i, A]); w(7, [A, bA], RT('brake_run')); w(8, [A, m1, k]); w(9, [k, l], RT('waiting')); w(10, [l, m2, B]);
w(11, [B, bB], RT('brake_run')); w(12, [B, r1, r]); w(13, [r, a], RT('waiting')); w(14, [n(60, 0), n(60, 20)], RT('garagge'));
const rel = { type: 'relation', id: 99, version: 1, tags: { type: 'site', name: 'Essai', attraction: 'roller_coaster' }, members: W.filter(q => q.id !== 1).map(q => ({ type: 'way', ref: q.id, role: '' })) };
const els = I.mergeElements([[...N, ...W, rel]]);
const D = I.deduceSpec(els, { rel: 99 });
ok('gare absente de la relation : trouvée et signalée', D.spec.start_way === 1 && D.todo.some(t => /gare w1 absente de la relation/.test(t)), D.todo);
ok('circuit reconnu avec ses deux impasses', D.spec.track_ways.length === 13 && [7, 11].every(q => D.spec.track_ways.includes(q)), D.spec.track_ways);
const X = I.build(els, JSON.stringify(D.spec)), O = X.res, c4 = O.cps, at = t => c4.findIndex(q => q.slice(4).includes(t));
ok('repères dans l\'ordre : pointe, butoir, pointe, pour chaque impasse', [1, 2].every(q => at('rsa' + q) < at('reb' + q) && at('reb' + q) < at('rsr' + q)) && at('rsr1') < at('rsa2') && at('rsa1') > 0, c4.filter(q => q.length > 4).map(q => q.slice(4)));
ok('impasses symétriques autour du butoir', [1, 2].every(q => { const R = at('reb' + q), m = at('rsr' + q) - R; return m === R - at('rsa' + q) && Array.from({ length: m + 1 }, (_, j) => [0, 1, 2].every(v => Number(c4[R + j][v]) === Number(c4[R - j][v]))).every(Boolean); }), null);
ok('nœuds railway=switch gardés (OSM.rebs)', (O.rebs || []).map(q => Number(q.id)).join() === [A, B].join(), String((O.rebs || []).map(q => q.id)));
ok('deux lifts séparés, quatre zones de freinage', ['lift0', 'lift1', 'l2a', 'l2b', 'blk1', 'blk2', 'blk3', 'brk', 'fin'].every(t => at(t) >= 0) && at('lift1') < at('l2a') && at('l2b') < at('rsa1'), c4.filter(q => q.length > 4).map(q => q.slice(4)));
ok('chaque nœud de voie une seule fois', !O.trackNodes || new Set(O.trackNodes.map(q => q[1])).size === O.trackNodes.length, O.trackNodes);
ok('valeur roller_coaster:track inconnue : voie dessinée et signalée', X.warnings.some(t => /inconnu.*w14/.test(t)) || (O.deco || []).some(q => q.id === 'w14'), X.warnings);
const Xg = I.build(els.map(q => q.type === 'way' && q.id === 1 ? Object.assign({}, q, { tags: Object.assign({}, q.tags, { gauge: '800' }) }) : q), JSON.stringify(D.spec));
ok('gauge=800 sur la voie : écartement 0,8 m (OSM.gauge) ; sans tag, rien', Number(Xg.res.gauge) === .8 && O.gauge === undefined && /"gauge": ?0\.8/.test(I.text(I.merge(null, Xg, null))), Xg.res.gauge);
ok('texte écrit puis relu', /rsa1/.test(I.text(I.merge(null, X, null))), null);
const seul = els.map(q => q.id === bB && q.type === 'node' ? Object.assign({}, q, { tags: {} }) : q); let er = ''; try { const X2 = I.build(seul, JSON.stringify(D.spec)); er = X2.warnings.join(); } catch (e2) { er = e2.message; }
ok('butoir absent d\'OSM : refus expliqué, rien n\'est inventé', /circuit/.test(er), er);
console.log(f ? 'FAIL (' + f + ')' : 'PASS'); process.exit(f ? 1 : 0);
