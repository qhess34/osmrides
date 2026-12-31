'use strict';
/* Bassin navigable (propriétaire, 30/12 : « les bouées peuvent aller dans l'ensemble du bassin qui entoure le track ») : les bouées dérivent d'un bord à l'autre, sans sortir de l'eau, toucher l'îlot ni se chevaucher ; elles se touchent et se doublent (propriétaire, 31/12), un bouchon se défait toujours ;
   elles se remettent en file avant le canal ; partie reprise ; sans bassin rien ne change ; import des bassins membres de la relation. Mini-site fabriqué par eau.js (plateau, bassin). */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau, BASSIN: B } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  const attend = p => p.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
  try {
    browser = await pw.chromium.launch();
    const ouvre = async (nom, o) => { const p = await browser.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
      const site = ecrireEau(path.join(tmp, nom), Object.assign({ plateau: true, bassin: true, water: { boats: 14 } }, o)); await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(site) + '&mode=career'); await attend(p);
      await p.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; window.requestAnimationFrame = () => 0; }); return p; };
    // bord de chaque bouée testé contre les contours d'OSM eux-mêmes, pas contre les bornes calculées par le moteur
    const mesure = (p, s) => p.evaluate(s => { const r = { d: 9, sort: 0, ilot: 0, y0: 0, y1: 0, saut: 0, hors: 0, ordre: 0 }, B = OSM.polys.bassin1, I = OSM.polys.ilot1, R = EAU.width / 2; let av = null;
      const rang = () => { const S = bateaux.slice().sort((a, b) => aval(bateaux[0].s, a.s) - aval(bateaux[0].s, b.s)); return S.map(o => o.i).join(); }, o0 = rang();
      for (let i = 0; i < s * 20; i++) { step(.05); if (i % 2) continue; const P = bateaux.map(poseBateau);
        P.forEach((q, k) => { const o = bateaux[k], c = milieu(o); for (let j = 0; j < k; j++) r.d = Math.min(r.d, Math.hypot(q.x - P[j].x, q.z - P[j].z)); if (av) r.saut = Math.max(r.saut, Math.hypot(q.x - av[k].x, q.z - av[k].z)); r.y0 = Math.min(r.y0, o.y); r.y1 = Math.max(r.y1, o.y);
          if (!BASSIN.libre(c)) { if (Math.abs(o.y) > .3) r.hors++; return; }
          for (let j = 0; j < 12; j++) { const x = q.x + Math.cos(j * Math.PI / 6) * R, z = q.z + Math.sin(j * Math.PI / 6) * R; if (pipXZ(I, x, z)) r.ilot++; if (z < -7 && z > -52 && !pipXZ(B, x, z)) r.sort++; } }); av = P; }
      if (rang() !== o0) r.ordre++; return r; }, s);
    const a = await ouvre('a', {}), m = await mesure(a, 900);
    ok('14 bouées, 15 min : dans l\'eau, hors de l\'îlot, sans se chevaucher', !m.sort && !m.ilot && m.d > 2.95, m);
    ok('elles se touchent et se doublent', m.d < 3.1 && m.ordre > 0, m);
    ok('elles dérivent sur la largeur du bassin et reviennent dans l\'axe avant le canal', m.y1 - m.y0 > 2.5 && !m.hors && m.saut < .35, m);
    const des = await a.evaluate(() => { render(.05); const T = TRONCONS.filter(o => o.bassin); return [T.length, T.every(o => o.t === 'canal'), BASSIN.bornes.length]; }); ok('dessin : le canal laisse la place au bassin', des[0] > 5 && des[1] && des[2] === 2, des);
    const jo = await a.evaluate(() => TRONCONS.filter(o => o.joint).map(o => { const n = o.joint.length, bout = [o.joint[0], o.joint[n - 1]]; return bout.some(q => BASSIN.dedans(q.x, q.z)); }));
    ok('raccord : le canal est prolongé dans le bassin, à l\'entrée et à la sortie (31/12)', jo.length >= 2 && jo.every(Boolean), jo);
    // butoir (jetée man_made=pier au bord du bassin) à l'entrée du canal : son mur est entier et le canal ne passe pas dessus (Romus et Rapidus, 31/12)
    const quai = await ouvre('q', { objets: [{ k: 'man_made=pier', n: null, c: 1, p: [[8, -5], [10, -5], [8, -8], [8, -5]], id: 'w190', v: 1, t: { man_made: 'pier' } }] }), qj = await quai.evaluate(() => { const p = horsJetees(), c = document.createElement('canvas').getContext('2d'), h = (x, z) => c.isPointInPath(p, x, z, 'evenodd'); render(.05); return [JETEES.length, h(8.6, -5.6), h(9, -5.15), h(12, -8)]; });
    ok('butoir au bord du bassin : le canal ne le recouvre pas', qj[0] === 1 && !qj[1] && !qj[2] && qj[3] && await a.evaluate(() => JETEES.length === 0), qj);
    const serre = await ouvre('s', { water: { boats: 20 } }), ms = await serre.evaluate(() => { act('lift', 0); G.lifts[0] = false; let d = 9; for (let i = 0; i < 8000; i++) { step(.05); if (i % 5) continue; const P = bateaux.map(poseBateau); P.forEach((q, k) => { for (let j = 0; j < k; j++) d = Math.min(d, Math.hypot(q.x - P[j].x, q.z - P[j].z)); }); }
      const v = bateaux.filter(o => o.v < .01).length; G.lifts[0] = true; const s0 = bateaux.map(o => o.tours); for (let i = 0; i < 8000; i++) step(.05); return [d, v, bateaux.every((o, k) => o.tours > s0[k])]; });
    ok('lift arrêté : les bouées s\'accumulent sans se chevaucher, puis toutes repartent', ms[0] > 2.95 && ms[1] > 3 && ms[2], ms);
    const etat = () => bateaux.map(o => [o.s, o.y, o.vy, poseBateau(o).x]), e0 = await a.evaluate(() => { for (let i = 0; i < 20000 && !bateaux.some(o => Math.abs(o.y) > .6); i++) step(.05); return bateaux.map(o => [o.s, o.y, o.vy, poseBateau(o).x]); }); await a.evaluate(() => t2zSave.save()); await a.reload(); await attend(a); const e1 = await a.evaluate(etat);
    ok('partie reprise : chaque bouée à sa place', e0.some(e => Math.abs(e[1]) > .5) && e0.every((e, i) => e.every((v, k) => Math.abs(v - e1[i][k]) < .02)), [e0, e1]);
    await serre.evaluate(() => { G.lifts[0] = false; for (let i = 0; i < 8000; i++) step(.05); t2zSave.save(); }); const b0 = await serre.evaluate(etat); await serre.reload(); await attend(serre); const b1 = await serre.evaluate(etat);
    ok('partie reprise en plein bouchon : aucune bouée déplacée', b0.every((e, i) => e.every((v, k) => Math.abs(v - b1[i][k]) < .02)), [b0, b1]);
    const n = await ouvre('n', { bassin: false }), sn = await n.evaluate(() => { for (let i = 0; i < 4000; i++) step(.05); render(.05); return [BASSIN, bateaux.every(o => !o.y), TRONCONS.some(o => o.bassin)]; }); ok('sans bassin dans OSM : canal, bouées dans l\'axe', sn[0] === null && sn[1] && !sn[2], sn);
    // import : bassin membre lu, plan d'eau hors relation ou non traversé laissé au décor, multipolygone et son îlot
    const I = require('../../editor/import-osm.js'), els = [], k = 111320 * Math.cos(45 * Math.PI / 180); let id = 0; const pts = P => P.map(([x, z]) => { els.push({ type: 'node', id: ++id, lat: 45 - z / 111320, lon: 5 + x / k, version: 1 }); return id; }), way = (w, nodes, tags) => els.push({ type: 'way', id: w, nodes, version: 1, tags }), clos = (w, P, tags) => { const q = pts(P); way(w, q.concat(q[0]), tags); };
    const c = pts([[0, 0], [0, 10], [10.5, 10], [10.5, -60], [0, -60], [0, -20]]), eau = t => Object.assign({ water_ride: 'track', waterway: 'canal' }, t), bas = { natural: 'water', water: 'basin' };
    way(500, c.slice(0, 2), eau({ 'water_ride:track': 'station' })); way(501, c.slice(1), eau()); way(502, [c[5], c[0]], eau({ 'water_ride:track': 'lift_hill', incline: 'up' })); clos(503, B.bassin1, bas); clos(504, B.ilot1, {}); clos(505, [[40, 0], [50, 0], [50, 9]], bas);
    const R = { type: 'relation', id: 99, version: 1, tags: { type: 'site', name: 'Essai', attraction: 'river_rafting' } }; els.push(R, { type: 'relation', id: 98, version: 1, tags: Object.assign({ type: 'multipolygon' }, bas), members: [{ type: 'way', ref: 503, role: 'outer' }, { type: 'way', ref: 504, role: 'inner' }] });
    const lu = (ways, rel) => { R.members = [500, 501, 502, ...ways].map(ref => ({ type: 'way', ref, role: '' })).concat((rel || []).map(ref => ({ type: 'relation', ref, role: '' }))); const M = I.mergeElements([JSON.parse(JSON.stringify(els))]), s = I.deduceSpec(M, { rel: 99 }).spec; return [s.polys || {}, I.build(M, JSON.parse(JSON.stringify(s))).res.polys]; };
    const l0 = lu([]), l1 = lu([503, 505]), l2 = lu([], [98]);
    ok('import : bassin membre lu ; hors relation ou non traversé, il reste du décor', !l0[0].bassin1 && l1[0].bassin1 === 503 && !l1[0].bassin2 && l1[1].bassin1.length > 5, [l0[0], l1[0]]);
    ok('import : multipolygone membre, son trou est un îlot', l2[0].bassin1 === 503 && l2[0].ilot1 === 504 && l2[1].ilot1.length > 3, l2[0]);
  } catch (e) { ok('exception', false, String(e.stack).slice(0, 400)); }
  ok('aucune erreur de page', !errors.length, errors); if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})();
