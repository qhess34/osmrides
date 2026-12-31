'use strict';
/* Micro-test : circuit à rebroussement (docs/ref/voie.md ; propriétaire, 30/12). Deux impasses : le train y entre, l'aiguillage change, il repart dans l'autre sens. Une journée de quatre trains sans collision
   ni blocage, aiguillage jamais déplacé sous un train, scripts visibles, partie reprise avec un train dans une impasse, second lift. */
const S = require('../../editor/schema.js');
const imp = (n, z, r) => ({ id: 's' + n, name: 'Impasse ' + n, quand: { q: 'arret', z }, blocs: [{ b: 'rail', r, p: 'Départ' }, { b: 'repart', z }, { b: 'jusqua', si: { t: 'degage', r } }, { b: 'rail', r, p: 'Arrivée' }] });
const jeu = { version: 1, site: { scripts: { liste: [imp(1, 'B1', 'ag101'), imp(2, 'B3', 'ag102')] } } };
require('./lib.js').essai('rebroussement', async ({ ouvrir, ok }) => {
  const V = S.validate(jeu, {}); ok('schéma : blocs « repartir » et « aiguillage dégagé » acceptés', !V.errors.length, V.errors);
  const page = await ouvrir({ impasses: true, trains: 4, jeu });
  const g = await page.evaluate(() => { const f = mkF(), R = { reb: REBS.length, nan: TR.some(q => [q.p.x, q.T.x, q.R.z, q.U.y].some(v => !isFinite(v)) || Math.abs(Math.hypot(q.T.x, q.T.y, q.T.z) - 1) > .01) };
    R.ecart = Math.max(...REBS.flatMap(q => [2, 5, 9, 14].map(d => { const a = frameAt(q.r - d, mkF()).p, b = frameAt(q.r + d, f).p; return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); })));
    R.ag = aiguillagesEd().map(a => [a.id, a.zone, a.hold, a.cur, a.len]); R.sens = [sens(1), sens(REBS[0].r + 5), sens(L - 1)]; R.lifts = scriptsEd().lifts.map(l => l.id); R.vides = chunks.filter(o => o.vide).length; R.br = chunks.filter(o => o.ag).length;
    R.caches = chunks.filter(o => o.ag && devHide(o)).every(o => o.ag[3] === 1); R.trains = trains.map(t => [t.st, +t.s.toFixed(1)]); return R; });
  ok('trajet déplié : deux butoirs, aller et retour confondus, aucune direction invalide', g.reb === 2 && !g.nan && g.ecart < .1, g);
  const ang = await page.evaluate(() => { const A = mkF(), B = mkF(), d = (a, b) => { frameAt(a, A); frameAt(b, B); return Math.acos(Math.min(1, Math.max(-1, A.T.x * B.T.x + A.T.y * B.T.y + A.T.z * B.T.z))) * 180 / Math.PI; };
    return REBS.map(q => [d(q.a - .25, q.a + .75), d(q.b - .75, q.b + .25)]); });
  ok('chaque branche part de l\'aiguillage dans l\'axe de l\'impasse, sans angle (propriétaire, 31/12)', ang.flat().every(v => v < 8), ang);
  ok('deux aiguillages sur « Arrivée », retenus par le lift et par la zone d\'avant', g.ag.length === 2 && g.ag[0][1] === 'B1' && g.ag[0][2] === 'Lift' && g.ag[1][1] === 'B3' && g.ag[1][2] === 'B2' && g.ag.every(a => a[3] === 0), g.ag);
  ok('sens de marche : avant, arrière, avant ; second lift connu des scripts', g.sens.join() === '1,-1,1' && g.lifts.join() === 'Lift,Lift2', g);
  ok('dessin : retour d\'impasse jamais redessiné, seule la branche en place est montrée', g.vides > 2 && g.br >= 4 && g.caches, g);
  const j = await page.evaluate(() => { const R = { col: 0, sous: 0, saut: 0, tours: 0, ar: 0, dehors: 0 }, f = mkF(), av = {}; G.auto = true; act('open'); G.crowd = 0; let seg = trains.map(() => null);
    const pos = t => { const P = []; for (let k = 0; k < NCARS; k++) { carFrame(t, k, f); P.push([f.p.x, f.p.z, f.p.y, f.T.x, f.T.z]); } return P; };
    for (let i = 0; i < 1500 * 20; i++) { const mv = AIG.map(agMoving); step(.05); if (i % 2) continue; const P = trains.map(pos);
      const s = trains.find(o => o.st === 'station' && o.phase === 'board' && !o.depReq); if (s && !G.gatesOpen && i % 40 === 0) { s.phase = 'ready'; s.depReq = true; }
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) if (P[a].some(p => P[b].some(q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < CAR * .6))) R.col++;
      P.forEach((p, a) => { const o = av[a]; if (o) { const d = Math.max(...p.map((q, k) => Math.hypot(q[0] - o[k][0], q[1] - o[k][1]))); if (d > 2.6) { R.saut++; R.ou = [trains[a].s, d]; } if (p.some((q, k) => q[3] * o[k][3] + q[4] * o[k][4] < .3)) R.demi = (R.demi || 0) + 1; } av[a] = p;
        const t = trains[a], v = t.st === 'run' && sens(t.s) < 0 && t.v > 1; if (v && !seg[a]) R.ar++; seg[a] = v; });
      AIG.forEach((r, k) => { if (!agMoving(r)) return; for (const t of trains) if (t.st === 'run' && r.br.some(b => t.s > b[0] && t.s - TLEN < b[1] && !(t.s <= r.r && t.s - TLEN > r.a))) R.sous++; }); }
    R.n = G.stats.disp; R.et = trains.map(t => [t.st, +t.s.toFixed(1), t.v]); R.log = $('log').textContent.slice(0, 200); return R; });
  ok('quatre trains pendant 25 min : aucune collision, aucun saut, aucun demi-tour sur place', !j.col && !j.saut && !j.demi, j);
  ok('aucun aiguillage déplacé sous un train', !j.sous, j);
  ok('aucun blocage : les trains tournent, chaque tour comporte une marche arrière', j.n > 30 && j.ar > 25, j);
  // partie reprise avec un train arrêté dans l'impasse A, puis en Manuel : départ en mettant l'aiguillage sur « Départ »
  const r = await page.evaluate(() => { const R = {}; let t; for (let i = 0; i < 6000; i++) { step(.05); t = trains.find(o => o.st === 'run' && Math.abs(o.s - BLK[0]) < .25 && o.v === 0); if (t) break; const s = trains.find(o => o.st === 'station' && o.phase === 'board' && !o.depReq); if (s && i % 40 === 0) { s.phase = 'ready'; s.depReq = true; } }
    for (let i = 0; i < 20; i++) step(.05); R.dans = !!t; R.i = t.i; R.s = t.s; R.mv = agMoving(AIG[0]); R.key = t2zSave.KEY; R.d = JSON.stringify(t2zSave.capture()); return R; });
  await page.addInitScript(([k, d]) => localStorage.setItem(k, d), [r.key, r.d]); await page.reload(); await page.waitForFunction(() => window.G && window.t2zSave && typeof act === 'function'); await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; }); delete r.d;
  const q = await page.evaluate(i => { const R = { s: trains[i].s, mv: agMoving(AIG[0]) }; const n = G.stats.disp; for (let k = 0; k < 300 * 20; k++) { step(.05); const s = trains.find(o => o.st === 'station' && o.phase === 'board' && !o.depReq); if (s && !G.gatesOpen && k % 40 === 0) { s.phase = 'ready'; s.depReq = true; } } R.n = G.stats.disp - n; return R; }, r.i);
  ok('partie reprise avec un train dans une impasse : il en repart, l\'exploitation continue', r.dans && r.mv && q.mv && Math.abs(q.s - r.s) < .5 && q.n > 5, [r, q]);
  const m = await page.evaluate(() => { const R = {}; let t; const F = () => trains.find(o => o.st === 'run' && Math.abs(o.s - BLK[0]) < .25 && o.v === 0); for (let i = 0; i < 9000 && !(t = F()); i++) { step(.05); const s = trains.find(o => o.st === 'station' && o.phase === 'board' && !o.depReq); if (s && i % 40 === 0) { s.phase = 'ready'; s.depReq = true; } }
    act('auto'); AIG.forEach(a => { const s = agSt(a); if (s.pos !== s.to) { s.pos = s.to = 0; s.k = 1; } }); Object.assign(agSt(AIG[0]), { pos: 0, to: 0, k: 1 }); const va = s => { for (let i = 0; i < s * 20; i++) step(.05); }; va(60); R.reste = Math.abs(t.s - BLK[0]) < .3; act('ag', '0:1'); va(2); R.mv = agMoving(AIG[0]); va(4); R.parti = t.s > REBS[0].r; act('ag', '0:0'); R.refus = agSt(AIG[0]).to === 1;
    va(60); act('ag', '0:0'); va(4); R.fin = agSur(AIG[0], 0); act('estop'); act('ag', '0:1'); R.au = agSt(AIG[0]).to === 0; act('estop'); R.btn = !!document.getElementById('ag0_1'); return R; });
  ok('Manuel : le train reste dans l\'impasse tant que l\'aiguillage n\'est pas sur « Départ » ; aiguillage verrouillé tant que le train y passe', m.reste && m.mv && m.parti && m.refus && m.fin && m.au && m.btn, m);
  // simulation de l'éditeur : le véhicule fictif est retourné par le bloc
  const s = await page.evaluate(() => { const R = {}; act('auto'); simOuvre(); const o = SIM.V[0]; o.s = REBS[0].a - 6; for (let i = 0; i < 30; i++) { simAvance(0, 1); simTemps(1); if (o.s > REBS[0].r) break; } R.retour = o.s > REBS[0].r; R.log = SIM.log.map(q => q.m); simFerme(); return R; });
  ok('simulation des scripts : le véhicule fictif repart de l\'impasse', s.retour && s.log.some(t => /repart dans l'autre sens/.test(t)), s);
  await page.close();
});
