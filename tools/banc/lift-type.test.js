// Micro-test : type de lift (propriétaire 10/12, train.js LIFT, SITE.lift / GAME.site.lift) : chaîne (défaut, 5,5 m/s, chaîne à taquets dessinée, cliquetis des anti-retours)
// ou roues de traction (8 m/s ESTIMÉ, paires de pneus dessinées, pas de chaîne ni d'anti-retour) ; le train est monté dans les deux cas ; passage à chaud par applyGame.
require('./lib.js').essai('lift-type', async ({ ouvrir, ok }) => {
  const mesure = () => {
    const vu = { roues: 0, taquets: 0 }, st0 = CanvasRenderingContext2D.prototype.stroke, dw = drawLiftWheels;
    CanvasRenderingContext2D.prototype.stroke = function (p) { if (p && ['#d6d0b8', '#9c9889'].includes(this.strokeStyle)) vu.taquets++; return st0.apply(this, arguments); };
    window.drawLiftWheels = function () { vu.roues++; return dw.apply(this, arguments); };
    const m = Math.floor((S_LIFT0 + S_LIFT1) / 2), f = frameAt(m, mkF()); cam.x = f.p.x; cam.z = f.p.z; cam.s = 10;
    const t = trains[0]; trains[1].st = 'garage'; G.wear.chain = 0; G.liftBroken = false; t.st = 'run'; t.s = S_LIFT0 + .5; t.v = 0; t.wait = false; t.failAt = -1; t.inLift = true;
    let vmax = 0, n = 0; while (t.s < S_LIFT1 && n < 3000) { step(1 / 30); vmax = Math.max(vmax, t.v); n++; } render(1 / 30);
    CanvasRenderingContext2D.prototype.stroke = st0; window.drawLiftWheels = dw;
    return { type: LIFT.type, v: LIFT_V, vmax: +vmax.toFixed(3), monte: t.s >= S_LIFT1, temps: n / 30, vu, sonClic: SITE.kind !== 'bob' };
  };
  const p1 = await ouvrir({}, { mode: 'career', width: 320, height: 240 });
  const a = await p1.evaluate(mesure);
  ok('chaîne par défaut : 5,5 m/s, train monté, chaîne à taquets dessinée, aucune roue', a.type === 'chain' && a.v === 5.5 && Math.abs(a.vmax - 5.5) < .01 && a.monte && a.vu.taquets > 0 && a.vu.roues === 0, a);
  const h = await p1.evaluate(() => { const n = JSON.parse(JSON.stringify(GM)); n.site = Object.assign({}, n.site, { lift: { type: 'tyre' } }); return applyGame(n); });
  const b = await p1.evaluate(mesure);
  ok('à chaud (applyGame) : roues de traction, 8 m/s, sans reconstruction', h.reconstruire.length === 0 && h.chaud.includes('site.lift') && b.type === 'tyre' && b.v === 8, [h, b]);
  ok('roues : train monté plus vite, roues dessinées, aucune chaîne', b.monte && Math.abs(b.vmax - 8) < .01 && b.temps < a.temps && b.vu.roues > 0 && b.vu.taquets === 0, [a, b]);
  await p1.close();
  const p2 = await ouvrir({ lift: { type: 'tyre', v: 6.5 } }, { mode: 'career', width: 320, height: 240 });
  const c = await p2.evaluate(mesure);
  const s = await p2.evaluate(() => { trains[0].st = 'run'; trains[0].s = (S_LIFT0 + S_LIFT1) / 2; trains[0].v = 6; const o = Object.assign({ rumble: 0, wind: 0, lift: null }, ...appel('sons')); return o.lift; });
  ok('SITE.lift {tyre, 6,5 m/s} lu au chargement : vitesse réglée, train monté, roues dessinées', c.type === 'tyre' && c.v === 6.5 && Math.abs(c.vmax - 6.5) < .01 && c.monte && c.vu.roues > 0 && c.vu.taquets === 0, c);
  ok('son : lift à roues signalé (pas d\'anti-retour, moteurs)', s && s.roue === true, s);
  await p2.close();
});
