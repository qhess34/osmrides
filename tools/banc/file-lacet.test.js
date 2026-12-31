// Micro-test (propriétaire 31/12, La Trace du Hourra : « ils doivent rester le long des chemins et fusionner si les chemins se touchent ») : deux allées parallèles de 1 m : écartées, chacune son garde-corps
// à son bord, rien au milieu ; bords qui se touchent, un seul garde-corps au milieu.
require('./lib.js').essai('file-lacet', async ({ ouvrir, ok }) => {
  const lis = e => { const part = z => { let n = 0; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineWidth = .12; const L = [QSIDE0, QSIDE, QSIDE2, QRAIL].concat(QUP.flatMap(u => [u.rl, u.rl0]));
      for (let x = -24; x <= -16; x += .1) if (L.some(p => ctx.isPointInStroke(p, x, z))) n++; ctx.restore(); return +(n / 81).toFixed(2); };
    render(1 / 30); return { haut: part(20 - .55), milieu: part(20 - e / 2), bas: part(20 - e + .55), dehors: [part(20.55), part(20 - e - .55)], w: qwAt(-20, 20) }; };
  for (const [e, un] of [[1.9, 0], [1.6, 0], [1.3, 1]]) { const p = await ouvrir({ fileLacet: e }), r = await p.evaluate(lis, e); await p.close();
    ok(un ? 'bords qui se touchent : un seul garde-corps au milieu' : 'allées écartées de ' + (e - 1).toFixed(1) + ' m : chacune le sien', r.dehors.every(v => v > .95) && (un ? r.milieu > .95 && r.haut < .1 && r.bas < .1 : r.haut > .95 && r.bas > .95 && r.milieu < .1), r); }
});
