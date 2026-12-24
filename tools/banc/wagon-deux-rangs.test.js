// Micro-test (propriétaire 24/12, Vol d'Icare : « le train passe au dessus de la file là ») : un wagon à cheval sur deux tronçons de rangs différents (layer OSM) garde, pour chacune de ses parties,
// le rang de la voie qui la porte : un bout sous le chemin de file layer=1 qui passe sur la voie sans layer, l'autre au-dessus de sa voie layer=1.
require('./lib.js').essai('wagon-deux-rangs', async ({ ouvrir, ok }) => {
  let p = await ouvrir({ fileCroise: 1 }); const s0 = await p.evaluate(() => { let b = 0; for (let i = 1; i < N; i++) if (Math.hypot(TR[i].p.x, TR[i].p.z - 14) < Math.hypot(TR[b].p.x, TR[b].p.z - 14)) b = i; return b * DS; }); await p.close();
  for (const cote of [1, -1]) { // tronçon layer=1 commençant 1,5 m après l'axe du chemin, puis finissant 1,5 m avant
    const a = s0 + cote * 1.5; p = await ouvrir({ fileCroise: 1, niveauxVoie: [cote > 0 ? [a, a + 30, 1] : [Math.max(0, a - 30), a, 1]] });
    const r = await p.evaluate(([a, cote]) => { act('speed', 0); G.crowd = 0; clearQueue(); strollers.length = 0; cam.g = null; cam.follow = -1; const t = trains[0]; trains.forEach(q => { if (q !== t) q.st = 'garage'; });
      const px = s => { const f = frameAt(s, mkF()).p; return [...ctx.getImageData(Math.round(((f.x - cam.x) * cam.s + VW / 2) * DPR), Math.round(((f.z - cam.z) * cam.s + VH / 2) * DPR), 1, 1).data].slice(0, 3); };
      const vue = s => { t.st = 'run'; t.v = 0; t.s = s; cam.x = 0; cam.z = 14; cam.s = 40; for (let i = 0; i < 3; i++) render(1 / 1e4); return [px(a - cote * 1.1), px(a + cote * .6)]; };
      const sans = vue(a + 90), avec = vue(a + CAR / 2), d = avec.map((c, i) => Math.max(...c.map((v, k) => Math.abs(v - sans[i][k])))); return { d, sans, avec }; }, [a, cote]); await p.close();
    ok(`voie layer=1 ${cote > 0 ? 'après' : 'avant'} le chemin : un bout du wagon sous la file, l'autre au-dessus de sa voie`, r.d[0] < 12 && r.d[1] > 12, r); }
});
