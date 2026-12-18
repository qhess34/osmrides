'use strict';
// Micro-test : rails mobiles du circuit (engine/voies/rails-mobiles.js ; docs/manoeuvres.md « Rails mobiles du circuit »). Règle générale (propriétaire 17/12) : « un rail moving est
// un rail mobile où on règle ses positions, garage ou pas. L'aspect garage est géré par le rail maintenance uniquement. »
// - étendue = EXACTEMENT le way OSM (OSM.movs, bouts projetés sur le circuit), aucune extension ; données d'avant OSM.movs : repères tr0 → tr1 ;
// - plusieurs rails mobiles indépendants, ET un garage (voie de maintenance) qui garde son propre appareil, inchangé ;
// - sans voie de garage : aucun appareil de garage (plus d'aiguillage « par défaut » de 1 à 9 m après la gare), quelle que soit la forme de SITE.yard ;
// - positions (GAME.site.movs) : position sur le circuit = le train passe ; position décalée = circuit coupé, départs bloqués en gare (retenue), verrou si un train approche.
require('./lib.js').essai('rail-mobile', async ({ ouvrir, ok }) => {
  const C = [40, 10, 40, 2], A = [0, 10, 0, 16]; // way moving de 8 m sur la descente C, way de 6 m entre la gare et le lift (A)
  const ext = p => p.evaluate(() => railsMobilesEd().map(r => ({ id: r.id, gar: r.gar, len: r.len, A: r.pts[0], B: r.pts[r.pts.length - 1], n: r.pos.length, hold: r.hold })));
  const bout = (q, x, z) => Math.hypot(q[0] - x, q[1] - z);
  // 1. un way moving, sans voie de garage, SITE.yard de toutes formes (création : {at, lanes: []} ; anciens fichiers : pont, back, rotary, a/b)
  for (const y of [{}, { device: 'traverser' }, { back: true, rotary: true }, { a: 1, b: 9, slide: 3.4 }]) {
    const page = await ouvrir({ railMobile: true, movs: [C], yard: y }), e = await ext(page), g = await page.evaluate(() => ({ rd: railsEd(), ap: appareilEd(), NOGAR, A: SW_A, B: SW_B }));
    ok('moving sans garage, SITE.yard ' + JSON.stringify(y) + ' : un rail mobile, étendue = way OSM (± 0,5 m), aucun appareil de garage', e.length === 1 && !e[0].gar && bout(e[0].A, C[0], C[1]) <= .5 && bout(e[0].B, C[2], C[3]) <= .5 && Math.abs(e[0].len - 8) <= .5 && !g.rd && !g.ap && g.NOGAR && g.A === g.B, { e, g });
    await page.close(); }
  // 2. données d'avant OSM.movs : repères tr0 → tr1
  { const page = await ouvrir({ railMobile: true }), e = await ext(page), t = await page.evaluate(() => [TAG.tr0, TAG.tr1]);
    ok('données sans OSM.movs : rail mobile tr0 → tr1', e.length === 1 && e[0].id === 'tr' && Math.abs(e[0].len - (t[1] - t[0])) < .3, { e, t }); await page.close(); }
  // 3. deux rails mobiles ET un garage (aiguillage + voie de maintenance) : trois appareils, garage inchangé
  { const page = await ouvrir({ movs: [A, C] }), e = await ext(page), g = await page.evaluate(() => ({ n: railsEd().rails.length, DEVN, A: SW_A, B: SW_B }));
    ok('deux ways moving et un garage : deux rails mobiles indépendants (étendue OSM), garage inchangé (aiguillage, 2 rails réglables)', e.length === 2 && e.every(r => !r.gar) && bout(e[0].A, A[0], A[1]) <= .5 && bout(e[0].B, A[2], A[3]) <= .5 && bout(e[1].A, C[0], C[1]) <= .5 && g.n === 2 && g.DEVN === 'Aiguillage' && g.B > g.A, { e, g });
    await page.close(); }
  // 4. positions : GAME.site.movs ; le train passe sur « Circuit », est retenu en gare sur « Retiré » ; verrou
  const jeu = { version: 1, site: { movs: { w9001: { pos: [{ name: 'Circuit', d: 0 }, { name: 'Retiré', d: -3 }] } } } };
  const page = await ouvrir({ railMobile: 'avant', movs: [A], trains: 1, jeu });
  const b = await page.evaluate(() => { const r = railsMobilesEd()[0]; return { names: r.pos.map(q => q.name), conn: r.pos.map(q => q.conn), hold: r.hold, cur: r.cur }; });
  ok('positions de GAME.site.movs : « Circuit » sur le circuit, « Retiré » décalé ; retenue en gare', JSON.stringify(b.names) === '["Circuit","Retiré"]' && JSON.stringify(b.conn) === '["circuit",null]' && b.hold === 'St' && b.cur === 0, b);
  const c = await page.evaluate(() => { const t = trains[0], r = MVR[0]; t.st = 'run'; t.s = r.a - 5; t.v = 5; let max = 0; for (let i = 0; i < 120; i++) { step(.05); max = Math.max(max, dnS(r.a - 5, t.s)); } return { past: max > r.len + 6 }; });
  ok('position « Circuit » : le train franchit le rail mobile', c.past, c);
  const d = await page.evaluate(() => { const t = trains[0], r = MVR[0]; t.st = 'run'; t.s = r.a - 2; t.v = 4; const ok = mvPos(0, 1); return { ok, to: mvSt(r).to }; });
  ok('commande refusée tant qu\'un train est sur le rail ou s\'en approche (verrou)', !d.ok && d.to === 0, d);
  const e = await page.evaluate(() => { for (let i = 0; i < 400; i++) step(.05); const t = trains[0]; t.st = 'station'; t.s = 0; t.v = 0;
    act('mv', '0:1'); for (let i = 0; i < 200; i++) step(.05); const r = MVR[0], L = document.getElementById('log').firstElementChild;
    return { pos: mvSt(r).pos, d: mvD(r), off: mvOff(r), hold: devHoldIn('St'), br: blockReason(t) || '', warn: L && L.className === 'warn', msg: L && L.textContent, sh: mvShift(0) }; });
  ok('position « Retiré » (pupitre) : rail décalé de 3 m, circuit coupé, départ bloqué en gare, avertissement', e.pos === 1 && Math.abs(Math.abs(e.d) - 3) < .01 && e.off && e.hold && /rail mobile hors du circuit/.test(e.br) && e.warn && /circuit coupé/.test(e.msg) && Math.hypot(...e.sh) > 2.9, e);
  const f = await page.evaluate(() => { act('mv', '0:0'); for (let i = 0; i < 200; i++) step(.05); return { off: mvOff(MVR[0]), br: blockReason(trains[0]) || '' }; });
  ok('retour sur « Circuit » : départ de nouveau permis', !f.off && !/rail mobile/.test(f.br), f);
  await page.close();
});
