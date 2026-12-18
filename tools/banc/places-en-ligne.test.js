// Micro-test : places en ligne groupées par paires (propriétaire 18/12 : « des places en ligne comme la Trace du Hourra mais avec deux paires l'une derrière l'autre par wagon ») :
// car.cols = 1 (4 places l'une derrière l'autre), car.restraintPer 'group', car.group = 2 : 2 lapbars par wagon, l'une devant la place 1 (places 1-2), l'autre devant la place 3 (places 3-4),
// dessinées par groupe, ouvertes avec leur wagon ; embarquement de toutes les places. Témoins inchangés : Hourra (2 places en ligne, inline, pitch, une lapbar par wagon), 2 rangées de 2 (rows).
require('./lib.js').essai('places-en-ligne', async ({ ouvrir, ok }) => {
  const lis = () => { const P = Array.from({ length: CSEATS }, (_, i) => seatOff(i).map(v => +v.toFixed(3)));
    const n = { g: 0, r: 0, c: 0, s: 0 }, o = { g: drawResGroup, r: drawResRow, c: drawResCar, s: drawRes };
    window.drawResGroup = function () { n.g++; return o.g.apply(this, arguments); }; window.drawResRow = function () { n.r++; return o.r.apply(this, arguments); };
    window.drawResCar = function () { n.c++; return o.c.apply(this, arguments); }; window.drawRes = function () { n.s++; return o.s.apply(this, arguments); };
    const t = trains.find(q => q.st === 'station') || trains[0]; t.rc.fill(1); const f = frameAt(t.s - CAR / 2, mkF()); cam.x = f.p.x; cam.z = f.p.z; cam.s = 12; render(1 / 30);
    window.drawResGroup = o.g; window.drawResRow = o.r; window.drawResCar = o.c; window.drawRes = o.s;
    return { rows: S_ROWS, cols: S_COLS, inl: S_INL, per: RES_PER, grp: RES_GRP, n: RES_N, P, barres: RES_BARS.map(b => b.seats.join('')), dessin: n, CAR }; };
  const embarque = () => { const t = trains.find(q => q.st === 'station'); if (!t) return { err: 'pas de train à quai' }; t.phase = 'board'; t.rc.fill(1); G.gatesOpen = true; G.gate = 1;
    for (let i = 0; i < SEATS; i++) G.plat[i] = { on: true, ci: i % 5, w: 1 }; for (let k = 0; k < 600; k++) step(1 / 30);
    const v = new V3(), pos = []; for (let i = 0; i < SEATS; i++) { seatBase(t, i, v); pos.push([v.x, v.z]); }
    let m = 9; for (let i = 0; i < SEATS; i++) for (let j = i + 1; j < SEATS; j++) m = Math.min(m, Math.hypot(pos[i][0] - pos[j][0], pos[i][1] - pos[j][1]));
    return { assis: t.seats.filter(s => s && s.on).length, SEATS, ecart: +m.toFixed(2) }; };
  // 2 wagons de 4 places en ligne, une lap bar par paire
  const p1 = await ouvrir({ sorte: 'bob', wagons: 2, wagon: { len: 2.6, seats: 4, cols: 1, restraintPer: 'group', group: 2, w: .95 } });
  const a = await p1.evaluate(lis);
  ok('4 places en ligne : 1 place par rangée, 4 rangées, géométrie en ligne', a.cols === 1 && a.rows === 4 && a.inl && a.P.every(q => q[1] === 0) && a.P.every((q, i) => !i || q[0] < a.P[i - 1][0]) && Math.abs(a.P[0][0]) < a.CAR / 2 && Math.abs(a.P[3][0]) < a.CAR / 2, a);
  ok('une lap bar par paire : 2 lapbars par wagon, places 1-2 et 3-4', a.per === 'group' && a.grp === 2 && a.n === 2 && a.barres.join() === '01,23', a);
  ok('dessin : une barre de groupe par paire et par wagon dessiné, aucune autre', a.dessin.g > 0 && a.dessin.g % 2 === 0 && a.dessin.g <= 2 * 2 * 3 && a.dessin.c === 0 && a.dessin.s === 0, a.dessin);
  const e = await p1.evaluate(embarque);
  ok('embarquement : les 8 places du train occupées, passagers jamais l\'un sur l\'autre', e.assis === e.SEATS && e.SEATS === 8 && e.ecart >= .3, e);
  await p1.close();
  // témoin Hourra (lieux/parc/asterix/hourra.js : 2 places en ligne, inline, pitch .56, une lapbar par wagon) : inchangé
  const p2 = await ouvrir({ sorte: 'bob', wagons: 7, wagon: { len: 1.55, seats: 2, inline: true, w: .95, pitch: .56 } });
  const b = await p2.evaluate(lis);
  ok('Hourra inchangé : 2 places en ligne à ±0,28 m, une lapbar par wagon (drawResCar)', b.inl && b.cols === 1 && b.P.join() === '0.28,0,-0.28,0' && b.per === 'car' && b.n === 1 && b.dessin.c > 0 && b.dessin.g === 0 && b.dessin.r === 0, b);
  await p2.close();
  // témoin 2 rangées de 2 côte à côte (car.rows, 15/12) et la même disposition par car.cols : identiques
  const p3 = await ouvrir({ bois: true, wagon: { seats: 4, rows: 2 } }), c = await p3.evaluate(lis); await p3.close();
  const p4 = await ouvrir({ bois: true, wagon: { seats: 4, cols: 2 } }), d = await p4.evaluate(lis); await p4.close();
  ok('2 rangées de 2 (rows) inchangées : une lapbar par rangée (drawResRow), aucune barre de groupe', c.rows === 2 && c.cols === 2 && !c.inl && c.per === 'row' && c.n === 2 && c.dessin.r > 0 && c.dessin.g === 0, c);
  ok('cols = 2 donne la même disposition que rows = 2', JSON.stringify([d.P, d.per, d.n, d.barres]) === JSON.stringify([c.P, c.per, c.n, c.barres]), [d, c]);
});
