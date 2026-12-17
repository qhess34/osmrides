'use strict';
// Micro-test (osmrides#74, propriétaire 08/12) : rail mobile du circuit SANS voie de garage (docs/manoeuvres.md « Rail mobile du circuit sans garage »).
// Tronçon moving lu dans OSM (repères tr0 → tr1), SITE.yard = {at:'station', device:'switch', lanes:[]} : le rail est l'appareil, réglable dans l'éditeur (railsEd) ;
// position en face du circuit = le train passe ; position non connectée = circuit coupé, départs bloqués (règle de retenue), message d'avertissement.
require('./lib.js').essai('rail-mobile', async ({ ouvrir, ok }) => {
  let page = await ouvrir({ railMobile: true });
  const a = await page.evaluate(() => { const R = railsEd(); return { MOB, A: SW_A, B: SW_B, t0: TAG.tr0, t1: TAG.tr1, osm: railOSM(), n: R && R.rails.length, id: R && R.rails[0].id, car: R && R.rails[0].car, lockable: R && R.lockable, ord: POS_ORDER, DEVN }; });
  ok('tronçon moving sans garage : rail mobile réglable (un rail, porté par le chariot, non groupable), appareil = tr0 → tr1', a.MOB && a.A === a.t0 && a.B === a.t1 && !a.osm && a.n === 1 && a.id === 'circuit' && a.car && !a.lockable && JSON.stringify(a.ord) === '[0]' && a.DEVN === 'Rail mobile', a);
  await page.close();
  const rails = { groups: [{ rails: ['circuit'], pos: [{ name: 'Circuit', d: { circuit: 0 } }, { name: 'Coupé', d: { circuit: -3 } }] }] };
  page = await ouvrir({ railMobile: true, trains: 1, yard: { rails } });
  const b = await page.evaluate(() => { const R = railsEd(); return { ord: POS_ORDER, X: PX0, conn: R.car.map(q => q.conn), names: R.car.map(q => q.name), off: devOff() }; });
  ok('deux positions enregistrées : « Circuit » en face du circuit, « Coupé » non connectée', JSON.stringify(b.ord) === JSON.stringify([0, b.X]) && JSON.stringify(b.conn) === '["circuit",null]' && JSON.stringify(b.names) === '["Circuit","Coupé"]' && !b.off, b);
  const c = await page.evaluate(() => { const t = trains[0]; t.st = 'run'; t.s = SW_A - 12; t.v = 6; let max = 0; for (let i = 0; i < 80; i++) { step(.05); if (dnS(SW_A - 12, t.s) > max) max = dnS(SW_A - 12, t.s); } return { past: max > (SW_B - SW_A) + 12 + 1, s: t.s, B: SW_B }; });
  ok('position « Circuit » : le train franchit le rail mobile', c.past, c);
  const d = await page.evaluate(() => { const t = trains[0]; t.st = 'run'; t.s = SW_A - 12; t.v = 6; const r = yardPos(PX0); return { r, to: G.dev.to }; });
  ok('commande refusée tant qu\'un train roule vers le rail mobile (verrou)', !d.r && d.to === 0, d);
  const e = await page.evaluate(() => { for (let i = 0; i < 400; i++) step(.05); const t = trains[0]; t.st = 'station'; t.s = 0; t.v = 0; // train remis en gare (aucun train sur le circuit)
    const r = yardPos(PX0); for (let i = 0; i < 200; i++) step(.05); const L = document.getElementById('log').firstElementChild;
    return { r, pos: G.dev.pos, off: devOff(), hold: devHoldOn(), HZ: HOLD_Z, br: blockReason(t) || '', warn: L && L.className === 'warn', msg: L && L.textContent }; });
  ok('position « Coupé » (non connectée) : circuit coupé, départ bloqué en gare, avertissement au journal', e.r === true && e.pos === b.X && e.off && e.hold && e.HZ === 'St' && /hors de P, aucune zone/.test(e.br) && e.warn && /non connectée/.test(e.msg), e);
  await page.close();
  // moving entre la gare et le lift (Vol d'Icare, propriétaire 15/12) : même rail mobile, le train le franchit
  page = await ouvrir({ railMobile: 'avant', trains: 1 });
  const g = await page.evaluate(() => { const t = trains[0], a = { MOB, A: SW_A, B: SW_B, lift: TAG.lift0 }; t.st = 'run'; t.s = SW_A - 5; t.v = 5; let max = 0; for (let i = 0; i < 120; i++) { step(.05); max = Math.max(max, dnS(SW_A - 5, t.s)); } return Object.assign(a, { past: max > SW_B - SW_A + 6 }); });
  ok('moving entre la gare et le lift : rail mobile réglable, le train le franchit', g.MOB && g.A < g.B && g.B < g.lift && g.past, g);
  await page.close();
  // règle générale (propriétaire 17/12) : moving sans voie de garage = rail mobile réglable, quelle que soit la forme de SITE.yard (ancien fichier : pont, back, rotary…)
  for (const y of [{ device: 'traverser' }, { back: true, rotary: true }]) {
    page = await ouvrir({ railMobile: true, yard: y });
    const h = await page.evaluate(() => { const R = railsEd(); return { MOB, A: SW_A, B: SW_B, t0: TAG.tr0, t1: TAG.tr1, osm: railOSM(), id: R && R.rails[0].id, n: R && R.rails.length }; });
    ok('moving sans garage, SITE.yard ' + JSON.stringify(y) + ' : rail mobile réglable (avant : lecture seule ou erreur)', h.MOB && h.A === h.t0 && h.B === h.t1 && !h.osm && h.n === 1 && h.id === 'circuit', h);
    await page.close(); }
  page = await ouvrir({});
  const f = await page.evaluate(() => ({ MOB, n: railsEd().rails.length, DEVN }));
  ok('aiguillage coulissant avec voie de garage : inchangé (pas de rail mobile sans garage)', !f.MOB && f.n === 2 && f.DEVN === 'Aiguillage', f);
  await page.close();
});
