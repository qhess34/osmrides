// Micro-test (propriétaire 24/12, La Revanche des Pirates : « ne cache pas les rochers sous lesquels il n'y a rien ») : « Masquer la gare » n'efface que les rochers qui cachent la file, un chemin couvert ou une voie en tunnel.
require('./lib.js').essai('rochers', async ({ ouvrir, ok }) => {
  let p = await ouvrir({ rochers: true });
  const a = await p.evaluate(() => { const px = () => ROCKS.map(r => { cam.g = null; cam.follow = -1; cam.x = r.m[0]; cam.z = r.m[1]; cam.s = 10; for (let i = 0; i < 60; i++) render(1 / 20);
    const c = ctx.getImageData((VW / 2 + 12) * DPR, (VH / 2 + 12) * DPR, 1, 1).data; return [c[0], c[1], c[2]]; });
    const av = px(); act('hidest'); const ap = px(); return { cov: ROCKS.map(r => r.cov), d: av.map((c, i) => c.reduce((n, v, j) => n + Math.abs(v - ap[i][j]), 0)) }; }); await p.close();
  ok('cachent quelque chose : file, chemin couvert traversant ; pas un chemin arrêté au bord, ni rien', a.cov.join() === 'true,true,false,false', a.cov);
  ok('gare masquée : les deux premiers s\'effacent, les deux autres restent inchangés', a.d[0] > 20 && a.d[1] > 20 && a.d[2] < 6 && a.d[3] < 6, a.d);
  p = await ouvrir({ rocherTunnel: true }); const c = await p.evaluate(() => ROCKS[0].cov); await p.close(); ok('rocher sur la file et les voies : effaçable', c === true, c);
});
