// Micro-test : entraînement des zones de freinage et de la gare (propriétaire 11/12, zones.js drvCfg, exploitation.js drvPush) : GAME.site.zones.B<k>.drive et GAME.site.station.drive
// = false | 'tyre' | 'chain' | {type, v, a}. Frein seul (aucun) : le train n'est pas entraîné ; roues : ramené à la vitesse choisie (dans les deux sens) ; chaîne : tiré jusqu'à elle,
// jamais ralenti ; gare à roues : départ à la vitesse choisie ; ancien drive:true = roues sans vitesse réglée (comportement d'avant) ; passage à chaud (applyGame) et chaîne dessinée.
require('./lib.js').essai('entrainement', async ({ ouvrir, ok }) => {
  const traverse = (p, vin) => p.evaluate(vin => { const t = trains[0]; trains[1].st = 'garage'; G.wear.brake = G.wear.track = 0; G.brakeFault = false;
    Object.assign(t, { st: 'run', s: BZ0[0] - 1, v: vin, wear: 0, blk: false, brs: 0, bgo: 0, bst: 0, bdn: 0, bvi: -1 }); let vmax = 0, n = 0, dz = '';
    while (t.s < BLK[0] + TLEN && n < 4000) { step(.02); if (t.s >= BZ0[0]) { vmax = Math.max(vmax, t.v); dz = dz || t.dz; } n++; }
    return { vout: +t.v.toFixed(2), vmax: +vmax.toFixed(2), dz, drv: BDV[0] }; }, vin);
  const zone = d => ouvrir({ freins: true, jeu: { version: 1, site: { zones: { B1: { drive: d } } } } });
  // frein seul
  let p = await zone(false); const a = await traverse(p, 3); await p.close();
  ok('B1 frein seul (drive:false) : train non entraîné (3 m/s en entrée, pas plus de 3,5 en sortie)', a.drv.type === 'none' && a.vout < 3.5 && !a.dz, a);
  // roues de traction, 6 m/s
  p = await zone({ type: 'tyre', v: 6 }); const b1 = await traverse(p, 3), b2 = await traverse(p, 9); await p.close();
  ok('B1 roues à 6 m/s : train lent entraîné à 6 m/s', b1.drv.type === 'tyre' && Math.abs(b1.vout - 6) < .1 && b1.vmax <= 6.01 && b1.dz === 'tyre', b1);
  ok('B1 roues à 6 m/s : train rapide (9 m/s) ramené vers 6 m/s', b2.vout < 8.4, b2);
  // chaîne, 6 m/s
  p = await zone({ type: 'chain', v: 6, a: 2 }); const c1 = await traverse(p, 3), c2 = await traverse(p, 9);
  ok('B1 chaîne à 6 m/s (2 m/s²) : train lent tiré à 6 m/s', c1.drv.type === 'chain' && Math.abs(c1.vout - 6) < .1 && c1.dz === 'chain', c1);
  ok('B1 chaîne : train rapide jamais ralenti par la chaîne (passe sur les taquets)', c2.vout > 8.4, c2);
  const ch = await p.evaluate(() => { let n = 0; const d0 = drawChaine; window.drawChaine = function (P) { n++; return d0.apply(this, arguments); };
    const b = BZ.find(o => o.id === 'B1'), f = frameAt((b.r0 + b.r1) / 2, mkF()); cam.x = f.p.x; cam.z = f.p.z; cam.s = 10; render(1 / 30); window.drawChaine = d0;
    return { n, ty: b.us.some(u => u.ty), lift: LIFT.type }; });
  ok('B1 chaîne dessinée (maillons), pas de roues', ch.n > 0 && !ch.ty, ch);
  await p.close();
  // migration : drive:true = roues sans vitesse réglée (comportement d'avant), relance d'origine
  p = await zone(true); const m = await p.evaluate(() => ({ drv: BDV[0], bd: BDRV[0], e: freinsEd().zones[0].eff.drv }));
  ok('migration drive:true -> roues de traction, sans vitesse d\'entraînement (comportement d\'avant)', m.drv.type === 'tyre' && m.drv.v === 0 && m.bd === true && m.e.type === 'tyre', m);
  const h = await p.evaluate(() => { const n = JSON.parse(JSON.stringify(GM)); n.site.zones.B1.drive = 'chain'; n.site.station = { drive: { type: 'tyre', v: 3, a: 3 } }; const r = applyGame(n);
    const b = BZ.find(o => o.id === 'B1'); return { r, drv: BDV[0], st: Object.assign({}, STDRV), ty: b.us.some(u => u.ty), bd: b.drv.type }; });
  ok('à chaud (applyGame) : chaîne sur B1 (3 m/s par défaut, ESTIMÉ) et roues en gare, sans reconstruction', h.r.reconstruire.length === 0 && h.drv.type === 'chain' && h.drv.v === 3 && h.bd === 'chain' && !h.ty && h.st.type === 'tyre' && h.st.v === 3, h);
  await p.close();
  // gare à roues de traction : départ entraîné à 3 m/s (d'origine : 1,5 m/s² jusqu'à 5 m/s, environ 4,3 m/s quand la queue quitte la gare)
  const depart = p => p.evaluate(() => { const t = trains[0]; trains[1].st = 'garage'; Object.assign(t, { st: 'run', s: S_ST, v: .5 }); let son = null;
    while (t.s < S_ST + TLEN) { step(.02); if (!son) son = Object.assign({ lift: null }, ...appel('sons')).lift; } return { v: +t.v.toFixed(2), son, st: STDRV }; });
  p = await ouvrir({ freins: true, jeu: { version: 1, site: { station: { drive: { type: 'tyre', v: 3, a: 3 } } } } }); const g = await depart(p); await p.close();
  p = await ouvrir({ freins: true }); const g0 = await depart(p); await p.close();
  ok('gare à roues à 3 m/s : le train quitte la gare à 3 m/s, son du lift (roues)', Math.abs(g.v - 3) < .05 && g.son && g.son.roue === true, g);
  ok('gare sans réglage : départ d\'origine inchangé (vers 4,3 m/s)', g0.v > 4 && g0.v < 4.6 && g0.st.v === 0, g0);
});
