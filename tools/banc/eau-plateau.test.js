'use strict';
/* Gare à plateau tournant (propriétaire, 30/12 : « la station est un plateau rotatif qui entraîne les bouées, le chargement se fait en mouvement lent ») : disque lu dans OSM, bouées entraînées à sa vitesse angulaire,
   voyageurs portés par lui, jamais l'un sur l'autre ni dans l'eau ; pupitre, arrêt d'urgence, manuel, partie reprise, éditeur, import. Mini-site fabriqué par eau.js (plateau). */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  const attend = p => p.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
  try {
    browser = await pw.chromium.launch();
    const ouvre = async (nom, o, mode = 'sandbox') => { const p = await browser.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
      const site = ecrireEau(path.join(tmp, nom), Object.assign({ plateau: true }, o)); await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(site) + '&mode=' + mode); await attend(p);
      await p.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; window.requestAnimationFrame = () => 0; if (!G.open) act('open'); G.crowd = 60; }); return p; };
    // mesures : écart minimal entre deux personnes sur le plateau et le moyeu, personnes dans l'eau, glissement des bouées sur le plateau, chevauchements
    const mesure = (p, v, s) => p.evaluate(([v, s]) => { G.vGare = v; const r = { min: 9, eau: 0, glisse: 0, chev: 0, inacheve: 0 }, vu = {};
      for (let i = 0; i < s * 20; i++) { step(.05); if (i % 2) continue; const D = (x, z) => Math.hypot(x - PLATEAU.x, z - PLATEAU.z), A = G.mont.map(m => [m.x, m.z, (m.out ? 'sort' : 'entre') + m.e]);
        G.plat.forEach((q, j) => { if (q && q.on) { const c = placeQuai(j); A.push([c[0], c[2], 'attend' + j]); } }); for (const k of G.walkers) if (k.kind !== 'quit' && D(k.x, k.z) < PLATEAU.rm) A.push([k.x, k.z, k.kind + (k.place ?? '')]);
        for (let a = 0; a < A.length; a++) for (let b = a + 1; b < A.length; b++) { const e = Math.hypot(A[a][0] - A[b][0], A[a][1] - A[b][1]); if (e < r.min) { r.min = e; r.qui = [Math.round(i / 20), A[a], A[b]]; } }
        for (const m of G.mont) { const o = poseBateau(bateaux[m.bat]); if (D(m.x, m.z) > PLATEAU.r && Math.hypot(m.x - o.x, m.z - o.z) > EAU.width / 2 + .08) r.eau++; }
        for (const o of bateaux) { const u = dansGare(o); if (i > 100 && u > 3 && u < QUAI.long - 1) { const c = poseBateau(o), q = versPlateau(c.x, c.z), a = Math.atan2(q[1], q[0]); if (vu[o.i] != null) r.glisse = Math.max(r.glisse, Math.abs(ecartA(vu[o.i], a)) * PLATEAU.r); vu[o.i] = a; } else vu[o.i] = null;
          if (u == null && (o.seats.some(s => s && !s.on) || G.mont.some(m => m.bat === o.i))) r.inacheve++; for (const b of bateaux) if (b !== o && aval(o.s, b.s) < EAU.len - .05) r.chev++; } }
      r.riders = G.stats.riders; return r; }, [v, s]);
    const a = await ouvre('a', {}), base = await a.evaluate(() => ({ r: PLATEAU.r, x: PLATEAU.x, z: PLATEAU.z, rm: PLATEAU.rm, sens: PLATEAU.sens, type: typeGare(), libelle: document.querySelector('#bTapisG').closest('.ctl').textContent, dansMoyeu: G.plat.every((x, i) => { const q = placeQuai(i); return Math.hypot(q[0], q[2]) < PLATEAU.rm; }), tours: (() => { const S = bateaux.map(o => o.s).sort((x, y) => x - y); return Math.min(...S.map((s, i) => aval(s, S[(i + 1) % S.length]))); })() }));
    ok('disque d\'OSM : centre, rayon, sens de l\'eau ; moyeu fixe au centre, visiteurs dessus', Math.abs(base.r - 9) < .05 && Math.hypot(base.x, base.z) < .02 && base.sens === -1 && base.rm > 4 && base.rm < 6 && base.dansMoyeu && base.type === 'plateau', base);
    ok('pupitre : marche et arrêt du plateau ; bouées réparties au départ', /Plateau/.test(base.libelle) && base.tours > 3.35, base);
    const lent = await mesure(a, .4, 700), bilan = r => r.min > .5 && !r.eau && r.glisse < .02 && !r.chev && !r.inacheve;
    ok('0,4 m/s : bouées entraînées sans glisser, personne à moins de 0,5 m d\'un autre ni dans l\'eau, embarquement fini avant la sortie', bilan(lent) && lent.riders > 100, lent);
    const vite = await ouvre('v', {}), rv = await mesure(vite, .8, 400); ok('0,8 m/s (borne) : de même', bilan(rv) && rv.riders > 80, rv);
    const b = await a.evaluate(() => { const r = {}, avance = n => { for (let i = 0; i < n * 20; i++) step(.05); }, gare = () => bateaux.filter(o => dansGare(o) > 3).map(o => o.s).join();
      act('tapisGare'); avance(3); const g = gare(), k = G.plA, n = G.mont.length; avance(12); r.arret = g === gare() && k === G.plA && !!g; r.traverse = G.mont.every(m => !m.out); r.note = (appel('ui'), $('opNote').textContent); act('tapisGare'); avance(3); r.repart = g !== gare() && k !== G.plA;
      act('estop'); avance(2); const e = gare(), f = G.plA; avance(3); r.urgence = e === gare() && f === G.plA; act('estop');
      for (let i = 0; i < 20; i++) act('vitesseEau', 'g:+'); r.max = G.vGare; for (let i = 0; i < 20; i++) act('vitesseEau', 'g:-'); r.mini = G.vGare; G.vGare = .4;
      act('auto'); avance(200); const t0 = G.stats.riders; avance(60); r.manuelSeul = G.stats.riders === t0; for (let i = 0; i < 400 && !aDescendre(); i++) step(.05); act('gates'); avance(12); r.descente = G.stats.riders > t0; for (let i = 0; i < 1200 && !aMonter(); i++) step(.05); const v = aMonter(); act('depart'); avance(25); r.montee = !!v && v.seats.some(s => s && s.on); act('auto'); render(.05); return r; });
    ok('plateau arrêté : ni bouée ni plancher ne bouge en gare, puis repart ; arrêt d\'urgence de même', b.arret && b.traverse && b.repart && b.urgence && /Plateau à l'arrêt/.test(b.note), b);
    ok('vitesse bornée de 0,1 à 0,8 m/s', b.max === .8 && b.mini === .1, b);
    ok('manuel : sans ordre un tour de plus ; Descente et Montée obéissent', b.manuelSeul && b.descente && b.montee, b);
    const proche = (x, y) => Array.isArray(x) ? x.length === y.length && x.every((v, i) => proche(v, y[i])) : typeof x === 'number' ? Math.abs(x - y) < .03 : x === y; // arrondis de la sauvegarde
    // partie reprise au milieu d'un embarquement
    const c = await ouvre('c', {}, 'career'), etat = () => JSON.stringify([+G.plA.toFixed(4), G.mont.map(m => [m.bat, m.i, m.e, !!m.out, +m.x.toFixed(3), +m.z.toFixed(3)]), bateaux.map(o => [+o.s.toFixed(3), o.seats.filter(Boolean).length])]);
    await c.evaluate(() => { for (let i = 0; i < 12000 && !(G.mont.length > 5 && i > 6000); i++) step(.05); }); const av = await c.evaluate(etat); await c.evaluate(() => t2zSave.save()); await c.reload(); await attend(c); const ap = await c.evaluate(etat), nb = JSON.parse(av)[1].length;
    ok('partie reprise pendant l\'embarquement : plateau, voyageurs et bouées à leur place', proche(JSON.parse(av), JSON.parse(ap)) && nb > 5, [av, ap]); await c.evaluate(() => { act('speed', 0); G.wx.next = 1e6; }); const rc = await mesure(c, .4, 200); ok('elle continue sans chevauchement', bilan(rc), rc);
    // vitesse : celle du pupitre reste après une reprise ; changée dans l'éditeur depuis, c'est celle de l'éditeur
    await c.evaluate(() => { G.vGare = .5; t2zSave.save(); }); await c.reload(); await attend(c); const v1 = await c.evaluate(() => G.vGare); await c.evaluate(() => t2zSave.save()); ecrireEau(path.join(tmp, 'c'), { plateau: true, water: { stationSpeed: .6 } }); await c.reload(); await attend(c); const v2 = await c.evaluate(() => [G.vGare, G.played > 0]);
    ok('vitesse du pupitre gardée à la reprise ; changée dans l\'éditeur, elle s\'applique à la partie reprise', v1 === .5 && v2[0] === .6 && v2[1], [v1, v2]);
    // escalier d'accès : au-dessus du plateau si son niveau OSM est supérieur, sinon au sol, dessous
    const rang = async (n, l) => (await ouvre(n, { acces: l })).evaluate(() => STAIRS.find(o => o.id === 'w180').rkU), r1 = await rang('e1', 1), r0 = await rang('e0', 0); ok('escalier d\'accès layer=1 dessiné au-dessus du plateau, layer=0 dessous', r1 === 1 && r0 === 0, [r1, r0]);
    // sans disque dans OSM : gare ordinaire
    const d = await ouvre('d', { sansDisque: true, water: { quai: false } }), sd = await d.evaluate(() => { for (let i = 0; i < 2000; i++) step(.05); render(.05); return [PLATEAU, typeGare()]; }); ok('sans disque dans OSM : aucun plateau, roues en gare comme avant', sd[0] === null && sd[1] === 'roues', sd);
    // import : disque et bâtiment reconnus dans la relation, hauteurs d'une rivière sans descente
    const I = require('../../editor/import-osm.js'), els = [], k = 111320 * Math.cos(45 * Math.PI / 180); let id = 0; const pts = P => P.map(([x, z]) => { els.push({ type: 'node', id: ++id, lat: 45 - z / 111320, lon: 5 + x / k, version: 1 }); return id; }), way = (n, nodes, tags) => els.push({ type: 'way', id: n, nodes, version: 1, tags }), rond = (r, n) => Array.from({ length: n }, (x, i) => [r * Math.cos(i * 6.28318 / n), r * Math.sin(i * 6.28318 / n)]);
    const arc = pts(Array.from({ length: 13 }, (x, i) => [10.4 * Math.cos(Math.PI * (1 - i / 12)), 10.4 * Math.sin(Math.PI * (1 - i / 12))])), haut = pts([[10.4, -60], [-10.4, -60], [-10.4, -30]]), eau = t => Object.assign({ water_ride: 'track', waterway: 'canal' }, t);
    way(500, arc, eau({ 'water_ride:track': 'station' })); way(501, [arc[12], haut[0], haut[1], haut[2]], eau({ layer: '-1' })); way(502, [haut[2], arc[0]], eau({ 'water_ride:track': 'lift_hill', incline: 'up' }));
    const di = pts(rond(9, 20)); way(503, di.concat(di[0]), { man_made: 'pier', area: 'yes' }); const ba = pts([[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]); way(504, ba.concat(ba[0]), { building: 'yes' });
    els.push({ type: 'relation', id: 99, version: 1, tags: { type: 'site', name: 'Essai', attraction: 'river_rafting' }, members: [500, 501, 502, 503, 504].map(ref => ({ type: 'way', ref, role: '' })) });
    const M = I.mergeElements([els]), S = I.deduceSpec(M, { rel: 99 }), h = I.build(M, JSON.parse(JSON.stringify(S.spec))).res.cps.map(q => +q[1]);
    ok('import : plateau et bâtiment de la gare lus dans la relation', S.spec.polys && S.spec.polys.plateau === 503 && S.spec.polys.station === 504, S.spec);
    ok('import : l\'eau descend de la gare au pied du lift, qui remonte tout', h[0] === 0 && Math.abs(Math.min(...h) + 4.5) < .1 && Math.max(...h) === 0, [Math.min(...h), Math.max(...h)]);
    // conveying=* et centre fixe : rond(9) est tracé dans le sens des aiguilles d'une montre, l'eau tourne dans l'autre
    const lu = (t, mo) => { const E = JSON.parse(JSON.stringify(els)), R = E.find(e => e.type === 'relation'); Object.assign(E.find(e => e.id === 503 && e.type === 'way').tags, t); if (mo) { const n0 = 9000, P = rond(4.2, 16); P.forEach(([x, z], i) => E.push({ type: 'node', id: n0 + i, lat: 45 - z / 111320, lon: 5 + (x + .6) / k, version: 1 })); /* tracé à la main : 0,6 m de décalage */
      E.push({ type: 'way', id: 505, version: 1, nodes: P.map((q, i) => n0 + i).concat(n0), tags: { man_made: 'pier', area: 'yes' } }); R.members.push({ type: 'way', ref: 505, role: '' }); } const m = I.mergeElements([E]), s = I.deduceSpec(m, { rel: 99 }); return { p: s.spec.polys || {}, t: JSON.stringify(s), r: I.build(m, JSON.parse(JSON.stringify(s.spec))).res.polys }; };
    const c0 = lu({}), c1 = lu({ conveying: 'backward' }, true), c2 = lu({ conveying: 'forward' }), c3 = lu({ conveying: 'no' });
    ok('import : sens attendu proposé, sens juste accepté, sens contraire signalé, conveying=no : gare ordinaire', /conveying=backward sur w503/.test(c0.t) && c0.p.plateau === 503 && !/conveying=/.test(c1.t) && c1.p.plateau === 503 && /contraire au sens de l'eau/.test(c2.t) && c2.p.plateau === 503 && !c3.p.plateau, [c0.p, c1.p, c2.p, c3.p]);
    ok('import : centre fixe lu', c1.p.moyeu === 505 && c1.r.moyeu.length > 15 && /centre fixe du plateau absent/.test(c0.t), c1.p);
    const me = await ouvre('me', { moyeu: 4.4 }), m4 = await mesure(me, .4, 250); ok('centre fixe étroit : embarquement sans chevauchement', bilan(m4) && m4.riders > 20, m4);
    const mo = await ouvre('m', { moyeu: 5.5 }), rmo = await mo.evaluate(() => PLATEAU.rm), mm = await mesure(mo, .4, 300); ok('centre fixe d\'OSM : son rayon, embarquement sans chevauchement', Math.abs(rmo - 5.5) < .05 && bilan(mm) && mm.riders > 30, [rmo, mm]);
    const V = require('../../editor/schema.js'), er = w => { const v = V.validate({ version: 1, site: { water: w } }); return (Array.isArray(v) ? v : v.errors).length; }; ok('schéma : guide en bois accepté, inconnu refusé', !er({ guide: 'bois' }) && er({ guide: 'x' }) === 1);
  } catch (e) { ok('exception', false, String(e.message).slice(0, 300)); }
  ok('aucune erreur de page', !errors.length, errors); if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})();
