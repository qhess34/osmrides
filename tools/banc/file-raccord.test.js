// Micro-test (propriétaire 10/12, capture de la file : « chemin mal relié », « barrière métal sur bois ») : file à angles (banc : coudes en (-24 ; 14) et (-20 ; 8)), garde-corps métal.
// 1) Une allée OSM qui rejoint la file (option `allecFile`, w161) est redessinée en sable par-dessus la bordure de la file (QJ.stubs) : à la jonction, sable puis sol de la file, sans trait sombre.
// 2) Bordure de la file sous le garde-corps métal : sol de l'allée assombri, jamais brun bois (RAILM.metal.edge neutre). Capture : CAPTURE=<fichier.jpg> node tools/banc/file-raccord.test.js
require('./lib.js').essai('file-raccord', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ allecFile: true });
  const r = await page.evaluate(() => { if (synOn) toggleSyn(); G.hideSt = true; cam.g = null; cam.follow = -1; cam.key = ''; cam.x = -18; cam.z = 11; cam.s = 30; for (let i = 0; i < 30; i++) render(1 / 30);
    const w = qwAt(-16, 8), px = (x, z) => { const c = document.querySelector('canvas'), g = c.getContext('2d'), d = g.getImageData(Math.round(((x - cam.x) * cam.s + VW / 2) * DPR), Math.round(((z - cam.z) * cam.s + VH / 2) * DPR), 1, 1).data; return [d[0], d[1], d[2]]; };
    const j = QJ.stubs, e = w / 2 + LK.rail.ew / 4; // milieu de la bande de bordure
    return { n: j.length, w, jonction: px(-15.6, 8 + e), allee: px(-15.6, 11), bord: px(-14, 8 - e), sol: px(-14, 8), edge: RAILM.metal.edge };
  });
  const dc = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  ok('allée qui rejoint la file : bout redessiné sur la bordure (QJ.stubs), seulement elle', r.n === 1, r);
  ok('jonction continue : la bordure de la file a la teinte de l\'allée (sable), pas un trait sombre', dc(r.jonction, r.allee) < 28, r);
  const brun = c => c[0] - c[2] > 22; // brun bois : rouge nettement au-dessus du bleu
  ok('bordure sous le garde-corps métal : sol assombri (plus sombre que le sol, pas brune)', !brun(r.bord) && r.bord[0] < r.sol[0] && !brun([1, 3, 5].map(i => parseInt(r.edge.slice(i, i + 2), 16))), r);
  if (process.env.CAPTURE) { await page.evaluate(() => { cam.x = -19; cam.z = 12; cam.s = 22; for (let i = 0; i < 10; i++) render(1 / 30); });
    await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 70 }); }
  await page.close();
});
