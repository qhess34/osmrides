// Micro-test : versants des toits d'après les faîtages d'OSM (roof:ridge=yes, propriétaire 24/12 ; engine/noyau/faitages.js). Option `faitages`.
require('./lib.js').essai('toit-faitage', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ faitages: true }, { width: 700, height: 400 });
  const r = await page.evaluate(() => { const o = {};
    for (let i = 0; i < 6; i++) { const f = OSM.feats.find(q => q.id === 'w' + (970 + i)), g = roofGeom(f.p, f), X = f.p.map(q => q[0]), Z = f.p.map(q => q[1]), e = { n: g.pans.length, osm: !!g.osm, trous: 0, doubles: 0, montent: 0, pts: 0 };
      for (let x = Math.min(...X) + .13; x < Math.max(...X); x += .37) for (let z = Math.min(...Z) + .17; z < Math.max(...Z); z += .37) { if (!pipXZ(f.p, x, z)) continue; e.pts++; const P = g.pans.filter(p => pipXZ(p.P, x, z)); if (!P.length) e.trous++; if (P.length > 1) e.doubles++;
        if (P.length && g.ridges) { const D = (x, z) => Math.min(...g.ridges.map(s => dPl(x, z, s))); if (D(x + P[0].n[0] * .05, z + P[0].n[1] * .05) < D(x, z) - 1e-6) e.montent++; } } // un versant descend en s'éloignant du faîtage
      e.a = g.pans.filter(p => pipXZ(p.P, X[0] + 1, Z[0] + 5)).map(p => p.n.map(v => Math.round(v))); o[i] = e; }
    o.trait = LY.trait.length; for (let i = 0; i < 3; i++) render(1 / 30); return o; });
  const plein = e => e.osm && e.pts > 100 && e.trous === 0 && e.doubles === 0 && e.montent === 0;
  ok('faîtage en travers de la longueur : deux versants, est et ouest (le rectangle d\'emprise donnait nord et sud)', plein(r[0]) && r[0].n === 2 && r[0].a[0][0] === -1, r[0]);
  ok('L : quatre versants, noue et arêtier, aucun trou ni recouvrement', plein(r[1]) && r[1].n === 4, r[1]);
  ok('T : le faîtage touché en son milieu est partagé, aucun trou ni recouvrement', plein(r[2]), r[2]);
  ok('croupe : quatre versants', r[3].osm && r[3].n === 4 && !r[3].trous && !r[3].doubles, r[3]);
  ok('Y sans roof:shape : le faîtage suffit, six demi-versants', plein(r[4]) && r[4].n === 6, r[4]);
  ok('roof:shape=flat : reste plat', !r[5].osm && r[5].n === 0, r[5]);
  ok('faîtage jamais dessiné en trait gris', r.trait === 0, r.trait);
  await page.close();
});
