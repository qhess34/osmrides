// Micro-test (propriétaire 22/12, Vol d'Icare : « les barrières ne sont pas continues ») : garde-corps de file continu des deux côtés, angles fermés (coin des deux bords), aussi là où une
// allée d'un autre rang croise la file sans nœud commun (elle passe dessous) ; à rang égal, l'allée est un croisement praticable : le passage reste ouvert.
require('./lib.js').essai('barriere-continue', async ({ ouvrir, ok }) => {
  const lis = () => { render(1 / 30); const L = [QSIDE0, QSIDE, QSIDE2, QRAIL].concat(typeof QUP === 'undefined' ? [] : QUP.flatMap(u => [u.rl, u.rl0]));
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineWidth = .3; const sur = (x, z) => L.some(p => ctx.isPointInStroke(p, x, z)), w = qwAt(4, 14) / 2 + .05, trous = [];
    const ligne = P => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .1); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (!sur(x, z)) trous.push([+x.toFixed(1), +z.toFixed(1)]); } } };
    ligne([[16 + w, 20], [16 + w, 14 - w], [-9 + w, 14 - w], [-9 + w, 10.5]]); ligne([[16 - w, 20], [16 - w, 14 + w], [-9 - w, 14 + w], [-9 - w, 10.5]]); ctx.restore(); // les deux bords, d'un angle à l'autre
    return { w, n: trous.length, passage: trous.filter(q => Math.abs(q[0] - 8) < 1.6).length, ex: trous.slice(0, 6) }; };
  let p = await ouvrir({ fileCroise: 1 }), a = await p.evaluate(lis); await p.close();
  ok('aucun trou : angles fermés, allée de rang inférieur dessous', a.n === 0, a);
  p = await ouvrir({ fileCroise: 0 }); a = await p.evaluate(lis); await p.close();
  ok('à rang égal : seul trou = le passage de l\'allée qui croise', a.passage > 0 && a.n === a.passage, a);
});
