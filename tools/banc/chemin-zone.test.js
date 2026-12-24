// Micro-test : un chemin dans une zone piétonne n'a pas de bords (propriétaire 24/12 ; horsPieton, engine/noyau/decor-file.js) : allée et voie de service traversant deux zones qui se chevauchent. Option `cheminZone`.
require('./lib.js').essai('chemin-zone', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ cheminZone: true }, { width: 640, height: 480 });
  const r = await page.evaluate(() => { if (synOn) toggleSyn(); strollers.length = 0; cam.g = null; cam.follow = -1; // contraste : profil en travers du chemin ; le bord est entre la surface et le sol
    const prof = (x, z) => { cam.x = x; cam.z = z; cam.s = 20; for (let i = 0; i < 4; i++) render(1 / 30); const W = Math.round(40 * DPR), H = Math.round(120 * DPR), d = ctx.getImageData(Math.round(cv.width / 2 - W / 2), Math.round(cv.height / 2), W, H).data, L = [];
      for (let j = 0; j < H; j++) { let t = 0; for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; t += d[k] + d[k + 1] + d[k + 2]; } L.push(t / W / 3); } const at = m => L[Math.round(m * 20 * DPR)]; return { bord: at(2.35), sol: at(3.6), chemin: at(1.2) }; };
    const o = {}; for (const [n, z] of [['allee', 80], ['voie', 95]]) for (const [k, x] of [['dehors', 30], ['zone', 55], ['double', 75], ['zone2', 95]]) o[n + ' ' + k] = prof(x, z); return o; });
  for (const n of ['allee', 'voie']) { ok(n + ' : bord dessiné hors de la zone piétonne', Math.abs(r[n + ' dehors'].bord - r[n + ' dehors'].sol) > 8 && Math.abs(r[n + ' dehors'].bord - r[n + ' dehors'].chemin) > 8, r[n + ' dehors']);
    for (const k of ['zone', 'double', 'zone2']) ok(n + ' : aucun bord (' + k + '), le sol de la zone touche le chemin', Math.abs(r[n + ' ' + k].bord - r[n + ' ' + k].sol) < 7, r[n + ' ' + k]); }
  await page.close();
});
