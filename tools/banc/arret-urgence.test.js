// Micro-test : l'arrêt d'urgence serre tous les freins (propriétaire 23/12, Vol d'Icare) : train en amont arrêté au premier frein même si la suite est libre, train encore pris dans un frein retenu,
// mâchoires dessinées serrées, reprise au réarmement.
require('./lib.js').essai('arret-urgence', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ montee: true }, { width: 320, height: 240 });
  const r = await page.evaluate(() => { const t = trains[0], res = {}, fr = n => { for (let i = 0; i < n; i++) step(1 / 60); };
    for (const o of trains) if (o !== t) o.st = 'garage';
    const pose = (s, v) => { G.estop = false; t.st = 'run'; t.blk = false; t.brs = t.bgo = t.bst = t.bdn = 0; t.inBrake = t.entering = t.toPre = false; t.s = s; t.v = v; act('estop'); };
    pose(BLK[0] - 20, 7); fr(900); render(.5); render(.5); res.amont = [t.s - BLK[0], t.v]; res.c = BZ.filter(z => z.lane == null).map(z => [z.id, +BZS[z.id].c.toFixed(2)]);
    act('estop'); fr(240); res.reprise = [t.s - BLK[0], t.v];
    pose(BLK[0] + TLEN * .3, 3); fr(300); res.pris = [t.s - BLK[0], t.v, TLEN]; act('estop'); fr(240); res.reprise2 = [t.s - BLK[0], t.v];
    pose(BLK[0] + TLEN - .3, 9); fr(1800); res.trop = [t.s, t.v, BLK[0], S_HOLD]; return res; });
  ok('train en amont : arrêté au premier frein, suite libre', Math.abs(r.amont[0]) < .3 && r.amont[1] === 0, r);
  ok('mâchoires serrées partout', r.c.length > 0 && r.c.every(c => c[1] > .8), r.c);
  ok('réarmement : le train repart', r.reprise[0] > 2, r);
  ok('train encore pris dans le frein : retenu, puis repart', r.pris[1] === 0 && r.pris[0] < r.pris[2] && r.reprise2[0] > r.pris[0] + 2, r);
  ok('train trop rapide pour le frein qu\'il quitte : arrêté au suivant', r.trop[1] === 0 && r.trop[0] > r.trop[2] + 1 && r.trop[0] < r.trop[3] + 1, r);
  await page.close();
});
