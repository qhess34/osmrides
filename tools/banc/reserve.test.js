// Micro-test : premier arrivé, premier servi sur le quai (zone d'attente éditée avec réserve, docs/ref/quai.md). La réserve est pleine (aucune place libre atteignable :
// resFree() < 0) et une place de portillon est libre : l'arrivant de la file attend son tour, il ne va jamais à cette place devant ceux de la réserve (jumpQ, passQ de check.js).
require('./lib.js').essai('reserve', async ({ ouvrir, ok }) => {
  const page = await ouvrir({});
  const r = await page.evaluate(() => {
    clearQueue(); G.walkers.length = 0; G.open = false;
    const P = boardAreaCalc(), z = P.map(p => p[1]), x = P.map(p => p[0]), mz = (Math.min(...z) + Math.max(...z)) / 2, mx = (Math.min(...x) + Math.max(...x)) / 2;
    GM.boardAreas = [{ id: 'quai', pts: P.map(p => [mx + (p[0] - mx) * 2.2, mz + (p[1] - mz) * 1.1]) }]; reBoard(); // zone élargie : places en plus = réserve
    const essai = plein => {
      G.walkers.length = 0; G.plat = new Array(SEATS).fill(null); G.platR = BRES.map((q, j) => plein || j % 2 ? { ci: 0, w: 1, on: true, ph: 0, n: j + 1 } : null);
      const L = SEG_OUT.list, fr = { x: L.length ? L[0].x : 0, z: 0, ci: 0, w: 1, ph: 0, r: 0, e: SEG_OUT, mode: 'q' }; fr.x = slotPos(0)[0] - 6; fr.z = slotPos(0)[2];
      L.unshift(fr); G.platT = 0; G.platRT = G.platAT = G.platCT = 1e9; // promotions de la réserve suspendues : seul l'arrivant de la file joue
      updatePlatform(.01); const j = L.indexOf(fr); if (j >= 0) L.splice(j, 1);
      return { nRes: BRES.length, rf: plein ? resFree() : null, seat: G.plat.some(r => r), res: G.platR.filter(r => r).length, waits: j >= 0 };
    };
    return { plein: essai(true), partiel: essai(false) };
  });
  ok('zone élargie : une réserve existe', r.plein.nRes > 0, r);
  ok('réserve pleine, portillon libre : l\'arrivant attend dans la file, jamais devant ceux de la réserve', !r.plein.seat && r.plein.waits, r.plein);
  ok('réserve avec de la place : l\'arrivant y entre (pas droit au portillon)', !r.partiel.seat && !r.partiel.waits, r.partiel);
  await page.close();
});
