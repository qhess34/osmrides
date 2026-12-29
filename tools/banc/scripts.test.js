'use strict';
/* Micro-test : scripts et capteurs (docs/ref/scripts.md ; propriétaire, 24/12). Trains : capteur de présence, rail mobile commandé, refus = attente avec raison, frein retenu puis lâché, si / sinon,
   arrêt d'urgence, Manuel, partie reprise. Bateaux : un seul bateau par passage. Schéma : données refusées. */
const path = require('path'), S = require('../../editor/schema.js'), { ecrireEau } = require('./eau.js');
require('./lib.js').essai('scripts', async ({ ouvrir, ok }) => {
  const C = [40, 10, 40, 2]; let page = await ouvrir({ railMobile: true, movs: [C], freins: true, trains: 1 });
  const p = await page.evaluate(() => { const B = ZONES.find(z => z.id === 'B1'), r = MVR[0], f = frameAt(BLK[0] - 3, mkF()), g = frameAt(r.a + r.len + 15, mkF()); return { b: !!B, r: r.id, f: [f.p.x, f.p.z, f.p.y], g: [g.p.x, g.p.z, g.p.y], blk: BLK[0] }; });
  const movs = { [p.r]: { pos: [{ name: 'Circuit', d: 0 }, { name: 'Voie B', d: -3 }] } }, cap = (id, q) => ({ id, name: 'Capteur ' + id, x: q[0], z: q[1], y: q[2] });
  const jeu = { version: 1, site: { movs, scripts: { capteurs: [cap('c1', p.f), cap('c2', p.g)], liste: [
    { id: 's1', name: 'Essai', quand: { q: 'arret', z: 'B1' }, blocs: [{ b: 'attends', s: 2 }, { b: 'rail', r: p.r, p: 'Voie B' },
      { b: 'si', si: { t: 'rail', r: p.r, p: 'Voie B' }, alors: [{ b: 'rail', r: p.r, p: 'Circuit' }], sinon: [{ b: 'attends', s: 500 }] }, { b: 'frein', z: 'B1', e: 'lache' }, { b: 'jusqua', si: { t: 'capteur', c: 'c1', e: 'libre' } }] },
    { id: 's2', name: 'Début', quand: { q: 'depart' }, blocs: [{ b: 'frein', z: 'B1', e: 'serre' }] }] } } };
  const V = S.validate(jeu, {}); ok('schéma : script valable accepté', !V.errors.length, V.errors);
  const mauvais = f => { const j = JSON.parse(JSON.stringify(jeu)); f(j.site.scripts); return S.validate(j, {}).errors.length > 0; };
  ok('schéma : lift arrêté ou en marche, rien d\'autre', !mauvais(s => { s.liste[0].blocs[0] = { b: 'lift', l: 'Lift', e: 'arret' }; }) && mauvais(s => { s.liste[0].blocs[0] = { b: 'lift', l: 'Lift', e: 'vite' }; }));
  ok('schéma : déclencheurs frein, gare, lift', !mauvais(s => { s.liste[0].quand = { q: 'entre', z: 'B1' }; }) && !mauvais(s => { s.liste[0].quand = { q: 'sort', z: 'Lift' }; }) && mauvais(s => { s.liste[0].quand = { q: 'entre', c: 'c1' }; }));
  ok('schéma : bloc inconnu, capteur inconnu, clé en trop, balise refusés', mauvais(s => { s.liste[0].blocs[0].b = 'eval'; }) && mauvais(s => { s.capteurs.shift(); }) && mauvais(s => { s.liste[0].code = 'x'; }) && mauvais(s => { s.liste[0].name = '<b>'; }));
  ok('schéma : données rendues telles quelles', JSON.stringify(S.normalize(jeu).site.scripts.liste) === JSON.stringify(jeu.site.scripts.liste));
  await page.close(); page = await ouvrir({ railMobile: true, movs: [C], freins: true, trains: 1, jeu });
  const e = await page.evaluate(() => { const t = trains[0], ed = () => scriptsEd(), va = s => { for (let i = 0; i < s * 20; i++) step(.05); }, R = {}; G.auto = true; window.va = va;
    va(.1); R.retenu = G.zs.B1 === true && zK('B1') && !G.zm.B1; t.st = 'run'; t.s = BLK[0] - 12; t.v = 6; let vu = false; for (let i = 0; i < 200 && !(t.v === 0 && t.s > BLK[0] - 1); i++) { step(.05); vu = vu || G.scr.occ.c1; }
    R.arret = t.v === 0; R.capteur = vu; R.bloc = (va(1), ed().etat.s1.ch); va(60); R.toujours = t.v === 0 && Math.abs(t.s - BLK[0]) < 1; R.pos = mvSt(MVR[0]).pos; R.etat = ed().etat.s1; R.zs = G.zs.B1; R.s = t.s; return R; });
  ok('zone retenue par un script dès le départ, zone restée en AUTO ; le train s\'y arrête, capteur allumé à son passage', e.retenu && e.arret && e.capteur, e);
  ok('train arrêté : le script attend 2 s (bloc 0), change le rail deux fois (si / alors), puis laisse repartir le train', e.bloc === '0' && e.pos === 0 && e.zs === false && !e.toujours, e);
  const f = await page.evaluate(() => { const t = trains[0], R = {}; G.scr = null; va(.1); t.st = 'run'; t.s = BLK[0] - 12; t.v = 6; for (let i = 0; i < 400 && t.v; i++) step(.05); const n = () => G.scr.e.s1.pc;
    va(1); G.estop = true; const a = n(), w = G.scr.e.s1.w; va(5); R.fige = n() === a && G.scr.e.s1.w === w; G.estop = false;
    const d = JSON.parse(JSON.stringify(t2zSave.capture())); R.sauve = !!d.g.scr && d.g.scr.e.s1.pc === a && d.g.zs.B1 === true;
    act('auto'); va(.1); R.manuel = !G.auto && G.scr === null && !zK('B1'); act('auto'); va(.1); R.repart = !!G.scr && G.zs.B1 === true;
    G.scr = null; G.zs = {}; t.s = MVR[0].a - 1; t.v = 0; const k = scrRail(MVR[0].id).va(1), L = $('log').children.length; R.refus = typeof k === 'string' && /verrouillé/.test(k); scrRail(MVR[0].id).va(1); R.silence = $('log').children.length === L; return R; });
  ok('arrêt d\'urgence : script figé ; partie sauvegardée avec le bloc en cours ; Manuel : scripts arrêtés et retenue levée, Auto : ils repartent', f.fige && f.sauve && f.manuel && f.repart, f);
  ok('rail verrouillé par un train : demande refusée avec sa raison, sans remplir le journal', f.refus && f.silence, f);
  const h = await page.evaluate(() => { const n = JSON.parse(GM_VU); n.site.scripts.liste = []; const r = applyGame(n); va(.1); return { r, scr: G.scr, zs: G.zs }; });
  ok('scripts changés à chaud, sans recharger ; plus de script : plus de retenue', !h.r.reconstruire.length && h.scr === null && !h.zs.B1, h);
  // moteurs du frein : reculer 3 s, arrêter 2 s, avancer 2 s, puis reculer au-delà de la zone (retenu à son début)
  const m = await page.evaluate(() => { const t = trains[0], R = {}, bl = (e, s) => ({ b: 'moteur', z: 'B1', e, s }); SITE.scripts = { capteurs: [], liste: [{ id: 's1', name: 'm', quand: { q: 'depart' }, blocs: [{ b: 'frein', z: 'B1', e: 'serre' }, bl('ar', 3), bl('stop', 2), bl('av', 2), bl('ar', 60)] }] };
    G.scr = null; G.zs = {}; t.st = 'run'; t.s = BLK[0]; t.v = 0; t.blk = true; const s0 = t.s; va(3); R.ar = s0 - t.s; va(1); const s1 = t.s; va(.8); R.stop = Math.abs(t.s - s1); va(2.2); R.av = t.s - s1; va(20); R.butee = t.s - zPlage('B1')[0]; R.vit = t.v; R.zm = !!G.zm.B1;
    G.scr = null; SITE.scripts.liste[0].blocs = [bl('av', 20)]; t.s = BLK[0] - 1; va(12); R.parti = t.s > BLK[0] + 3 || t.st === 'station'; R.zv = t.zv || 0;
    const o = Object.assign({}, t, { i: 99, name: 'X' }); t.st = 'run'; t.s = BLK[0]; t.v = 0; t.zv = 0; o.st = 'run'; o.s = BLK[0] - 12; trains.push(o); R.derriere = scrZone('B1').moteur.ar(); trains.pop(); return R; });
  ok('moteurs du frein : reculer 3 s, arrêter, avancer ; le train ne recule pas au-delà du début de sa zone', m.ar > 2 && m.ar < 5 && m.stop < .05 && m.av > .5 && Math.abs(m.butee) < .3 && m.vit < .05 && !m.zm, m);
  ok('avancer, section suivante libre : le train repart ; reculer refusé si un train est derrière', m.parti && !m.zv && /derrière/.test(m.derriere), m);
  // lift arrêté par un script (propriétaire, 29/12), en Auto seulement
  const lt = await page.evaluate(() => { const R = {}, t = trains[0]; SITE.scripts = { capteurs: [], liste: [{ id: 's1', name: 'l', quand: { q: 'depart' }, blocs: [{ b: 'lift', l: 'Lift', e: 'arret' }, { b: 'attends', s: 10 }, { b: 'lift', l: 'Lift', e: 'marche' }] }] };
    G.scr = null; t.st = 'run'; t.s = (S_LIFT0 + S_LIFT1) / 2; t.v = 1; t.zv = 0; va(1); const s0 = t.s; R.refus = liftArret(); va(6); R.fixe = Math.abs(t.s - s0); act('auto'); va(2); R.manuel = t.s - s0; act('auto'); va(1); const s1 = t.s; va(4); R.fixe2 = Math.abs(t.s - s1); va(10); R.repart = t.s - s1; return R; });
  ok('lift arrêté puis remis en marche par un script ; en Manuel, le script ne compte plus', lt.refus && lt.fixe < .1 && lt.manuel > .5 && lt.fixe2 < .1 && lt.repart > 1, lt);
  // déclencheurs sans capteur : une entrée et une sortie par passage, rien pour un train déjà là
  const dz = await page.evaluate(() => { const t = trains[0], R = {}, s = (id, q, z) => ({ id, name: id, quand: { q, z }, blocs: [{ b: 'attends', s: .1 }] }), n = {}; SITE.scripts = { capteurs: [], liste: [s('a', 'entre', 'Lift'), s('b', 'sort', 'Lift'), s('c', 'entre', 'B1'), s('d', 'sort', 'B1'), s('e', 'entre', 'St')] };
    G.scr = null; const suit = k => { for (let i = 0; i < k * 20; i++) { step(.05); for (const x of 'abcde') { const o = G.scr.e[x], on = o.pc >= 0; if (on && !(n[x] || {}).on) n[x] = { on, k: ((n[x] || {}).k || 0) + 1 }; else if (n[x]) n[x].on = on; } } };
    t.st = 'run'; t.s = (S_LIFT0 + S_LIFT1) / 2; t.v = 1; t.zv = 0; suit(1); R.deja = !n.a; for (let k = 0; k < 200 && !n.d; k++) suit(1); for (let k = 0; k < 60 && t.st !== 'station'; k++) suit(1); suit(1); R.n = [...'abcde'].map(x => (n[x] || { k: 0 }).k); return R; });
  ok('déclencheurs : lift, frein et gare, une fois par passage', dz.deja && dz.n.join() === '0,1,1,1,1', dz);
  // bateaux
  const fs = require('fs'), os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scr-')), site = ecrireEau(path.join(tmp, 's'), { freins: true, water: { boats: 6, station: 'arret', boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } } });
  await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(site) + '&mode=sandbox'); await page.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined');
  const g = await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; act('open'); G.crowd = 0; const q = frameAt((FREINS[1].hp + 6) % L, mkF()).p, R = {};
    SITE.scripts = { capteurs: [{ id: 'c1', name: 'Après', x: q.x, z: q.z, y: q.y }], liste: [{ id: 's0', name: 'a', quand: { q: 'depart' }, blocs: [{ b: 'frein', z: 'F2', e: 'serre' }, { b: 'attends', s: 60 }, { b: 'frein', z: 'F2', e: 'un' }] }] };
    let n = 0, av = false; const va = s => { for (let i = 0; i < s * 20; i++) { step(.05); const o = !!(G.scr && G.scr.occ.c1); if (o && !av) n++; av = o; } };
    va(50); R.avant = n; R.file = scrZone('F2').dedans().length; va(240); R.apres = n; R.zs = G.zs.F2; return R; });
  ok('bateaux : ligne de frein retenue, puis un seul bateau passe', g.avant <= 1 && g.apres === g.avant + 1 && g.zs === true, g);
  const h2 = await page.evaluate(() => { const va = s => { for (let i = 0; i < s * 20; i++) step(.05); }, bl = e => ({ b: 'lift', l: 'Lift1', e }), R = {}; SITE.scripts = { capteurs: [], liste: [{ id: 's1', name: 'l', quand: { q: 'depart' }, blocs: [bl('arret')] }] };
    G.crowd = 60; va(1); R.arret = !liftMarche(LIFTS[0]) && liftMarche(LIFTS[1]); va(200); const t = bateaux.map(o => o.tours).join(); va(200); R.pied = t === bateaux.map(o => o.tours).join() && bateaux.some(o => o.v < .01 && aval(o.s, LIFTS[0].s0) < 2); act('auto'); R.manuel = liftMarche(LIFTS[0]); act('auto'); va(.1); R.auto = !liftMarche(LIFTS[0]);
    R.noms = tronconsNommes().map(z => z.name).join(); R.ed = scriptsEd().lifts.length; SITE.scripts.liste[0].blocs = [bl('marche')]; va(600); R.tourne = t !== bateaux.map(o => o.tours).join(); return R; });
  ok('bateaux : un lift arrêté par un script, les bateaux attendent au pied, puis repartent', h2.arret && h2.pied && h2.manuel && h2.auto && h2.tourne, h2);
  const dq = await page.evaluate(() => { const Z = ['Lift1', 'Lift2', 'F1', 'F2', 'St'], n = {}; SITE.scripts = { capteurs: [], liste: Z.flatMap(z => ['entre', 'sort'].map(q => ({ id: q + z, name: q, quand: { q, z }, blocs: [{ b: 'attends', s: .1 }] }))) }; const T = bateaux.map(o => o.tours);
    for (let i = 0; i < 12000; i++) { step(.05); for (const k in G.scr.e) { const on = G.scr.e[k].pc >= 0; n[k] = n[k] || { k: 0 }; if (on && !n[k].on) n[k].k++; n[k].on = on; } } return { n: Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v.k])), t: bateaux.reduce((s, o, i) => s + o.tours - T[i], 0) }; });
  ok('bateaux : entrées et sorties des freins, des lifts et de la gare, autant que de passages', dq.t > 3 && Object.values(dq.n).length === 10 && Object.values(dq.n).every(k => Math.abs(k - dq.t) <= 7), dq);
  ok('bateaux : freins, lifts et gare nommés pour la carte de l\'éditeur', h2.noms === 'Frein 1,Frein 2,Lift 1,Lift 2,Gare' && h2.ed === 2, h2);
  fs.rmSync(tmp, { recursive: true, force: true }); await page.close();
});
