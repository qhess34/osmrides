// Micro-test : disposition des places (propriétaire 10/12, train.js car.rows, RES_PER 'row') : 4 places en 2 rangées = 2 lapbars par wagon, sièges 2 x 2 alignés par rangée ;
// sans car.rows (bob de 4 places) : comportement d'avant (une lapbar par wagon, places de car.abreast).
require('./lib.js').essai('rangees-lapbars', async ({ ouvrir, ok }) => {
  const lis = () => { const P = Array.from({ length: CSEATS }, (_, i) => seatOff(i).map(v => +v.toFixed(3)));
    let barres = 0; const d = drawResRow, dc = drawResCar, dr = drawRes; window.drawResRow = function () { barres++; return d.apply(this, arguments); }; window.drawResCar = function () { barres++; return dc.apply(this, arguments); }; window.drawRes = function () { barres++; return dr.apply(this, arguments); };
    const t = trains.find(o => o.st === 'station') || trains[0]; t.rc.fill(1); const f = frameAt(t.s - CAR / 2, mkF()); cam.x = f.p.x; cam.z = f.p.z; cam.s = 12; render(1 / 30);
    window.drawResRow = d; window.drawResCar = dc; window.drawRes = dr;
    return { rows: S_ROWS, cols: S_COLS, per: RES_PER, n: RES_N, P, barres, wagons: NCARS }; };
  const p1 = await ouvrir({ bois: true, wagon: { seats: 4, rows: 2 } });
  const a = await p1.evaluate(lis);
  const xs = [...new Set(a.P.map(q => q[0]))], ys = [...new Set(a.P.map(q => q[1]))];
  ok('4 places en 2 rangées : 2 lapbars par wagon (une par rangée)', a.rows === 2 && a.cols === 2 && a.per === 'row' && a.n === 2, a);
  ok('sièges 2 x 2 : deux rangées (même abscisse par rangée), deux places côte à côte', xs.length === 2 && ys.length === 2 && a.P[0][0] === a.P[1][0] && a.P[2][0] === a.P[3][0], a.P);
  ok('dessin : une barre par rangée et par wagon dessiné', a.barres > 0 && a.barres % 2 === 0 && a.barres <= 2 * a.wagons * 3, a);
  await p1.close();
  const p2 = await ouvrir({ sorte: 'bob', wagon: { seats: 4, abreast: 4 } });
  const b = await p2.evaluate(lis);
  ok('bob 4 places sans car.rows : comportement d\'avant (1 rangée de 4, une lapbar par wagon)', b.rows === 1 && b.cols === 4 && b.per === 'car' && b.n === 1, b);
  await p2.close();
});
