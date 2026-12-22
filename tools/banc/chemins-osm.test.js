// Micro-test : chemins des visiteurs lus dans OSM (propriétaire 03/12) : promenade autorisée par défaut, interdite seulement par access=private (sur le chemin ou dans une zone) ;
// sortie : après la fin du trajet de sortie, les visiteurs suivent les chemins OSM (aucune clé SITE.exit.tails), jamais un chemin privé ; cadrage par défaut calculé si SITE.view est absent,
// GAME.site.view prioritaire.
require('./lib.js').essai('chemins-osm', async ({ ouvrir, ok }) => {
  // promenade
  let page = await ouvrir({ acces: true });
  const f = await page.evaluate(() => ({ n: FOOT.length, z: FOOT.map(f => Math.round(f.P[0][1])).sort((a, b) => a - b) }));
  ok('promenade : allées libre (z 60), access=permissive (z 90) et access=no (z 96) parcourues, ni la privée (z 70) ni celle dans la zone privée (z 80)', [60, 90, 96].every(z => f.z.includes(z)) && !f.z.includes(70) && !f.z.includes(80), f);
  await page.close();
  page = await ouvrir({});
  const d = await page.evaluate(() => ({ noStroll: SITE.noStroll, tails: SITE.exit.tails, n: FOOT.length }));
  ok('SITE sans clé noStroll ni exit.tails', d.noStroll === undefined && d.tails === undefined, d);
  // sortie sans chemin OSM : le trajet s'arrête à sa fin
  const s0 = await page.evaluate(() => { const e = SITE.exit.path[SITE.exit.path.length - 1]; return { n: suiteSortie(e).length, fin: e }; });
  ok('aucun chemin OSM au bout de la sortie : pas de suite', s0.n === 0, s0);
  await page.close();
  // sortie avec fourche
  page = await ouvrir({ sortieFourche: true });
  const s = await page.evaluate(() => {
    const e = SITE.exit.path[SITE.exit.path.length - 1], fins = new Set(); let privé = 0, hors = 0;
    for (let i = 0; i < 300; i++) { const L = suiteSortie(e); fins.add(L[L.length - 1].join(',')); for (const q of L) { if (q[0] === 22 && q[1] === -24 || q[0] === 30 && q[1] === -30) privé++; if (Math.abs(q[0] - 16) > 20 || q[1] > 0 || q[1] < -30) hors++; } }
    const p = exitPath([[0, 0, 0], [1, 0, 0]]), fin = p[p.length - 1];
    return { fins: [...fins], privé, hors, nPre: p.length, fin: [Math.round(fin[0]), Math.round(fin[2])] };
  });
  ok('à la fourche : les deux chemins ouverts sont suivis jusqu\'au bout (34 ; -22) et (30 ; -2)', s.fins.includes('34,-22') && s.fins.includes('30,-2') && s.fins.length === 2, s);
  ok('jamais le chemin access=private', s.privé === 0, s);
  ok('exitPath : le trajet se prolonge sur le chemin OSM (arrive près d\'un des deux bouts)', s.nPre > 5 && (Math.hypot(s.fin[0] - 34, s.fin[1] + 22) < 3 || Math.hypot(s.fin[0] - 30, s.fin[1] + 2) < 3), s);
  await page.close();
  // sortie qui finit au bord d'une zone piétonne (propriétaire 04/12) : traversée sans trou, bâtiment ni route, puis chemin au-delà
  page = await ouvrir({ sortieZone: true });
  const z = await page.evaluate(() => {
    const e = SITE.exit.path[SITE.exit.path.length - 1], fins = new Set(); let dedans = 0, coupe = 0, n = 0;
    const pin = (P, x, y) => pipXZ(P, x, y);
    for (let i = 0; i < 100; i++) { const L = suiteSortie(e); n += L.length; fins.add(L[L.length - 1].map(Math.round).join(','));
      for (let k = 1; k < L.length; k++) for (let t = 0; t <= 20; t++) { const x = L[k - 1][0] + (L[k][0] - L[k - 1][0]) * t / 20, y = L[k - 1][1] + (L[k][1] - L[k - 1][1]) * t / 20;
        if (x > 18.1 && x < 23.9 && y > -21.9 && y < -17.1) dedans++; if (x > 10 && x < 30 && y < -26.2 && y > -29.9) coupe++; } }
    return { fins: [...fins], dedans, coupe, n };
  });
  ok('zone piétonne : la sortie la traverse et repart par le chemin au-delà, (44 ; -22)', z.fins.includes('44,-22') && z.n > 100, z);
  ok('zone piétonne : jamais dans le bâtiment (trou), jamais au sud de la route', z.dedans === 0 && z.coupe === 0 && !z.fins.includes('20,-40'), z);
  // l'écart au hasard autour du trajet ne fait jamais sortir de la zone traversée (trajet qui longe son bord)
  const b = await page.evaluate(() => {
    const Z = OSM.feats.find(f => f.k === 'highway=pedestrian' && f.c), Q = Z.p[0], R = Z.p[1], t = k => { const q = [Q[0] + (R[0] - Q[0]) * k, Q[1] + (R[1] - Q[1]) * k]; q.Z = Z; return q; }, S0 = suiteSortie; let hors = 0;
    suiteSortie = () => [t(.3), t(.5), t(.7)]; for (let i = 0; i < 100; i++) for (const p of exitPath([[0, 0, 0]]).slice(-3)) if (!pipXZ(Z.p, p[0], p[2])) hors++; suiteSortie = S0; return { hors };
  });
  ok('zone piétonne longée : les visiteurs restent dans la zone', b.hors === 0, b);
  await page.close();
  // cadrage
  page = await ouvrir({ sansVue: true });
  const v = await page.evaluate(() => ({ V: JSON.parse(JSON.stringify(VIEW)), cam: [cam.x, cam.z] , e: vueEmprise() }));
  ok('SITE.view absent : cadrage et limites calculés (emprise de l\'attraction)', v.V.w > 80 && v.V.bounds[0] < -40 && v.V.bounds[1] > 80 && JSON.stringify(v.V) === JSON.stringify(v.e) && v.cam[0] === v.V.x, v);
  await page.close();
  const G = { site: { view: { x: 5, z: 6, w: 150, h: 120, bounds: [-100, 100, -90, 90] } } };
  page = await ouvrir({}, { draft: G });
  const g = await page.evaluate(() => ({ V: JSON.parse(JSON.stringify(VIEW)), cam: [Math.round(cam.x), Math.round(cam.z)], base: SITE_BASE.view }));
  ok('GAME.site.view prioritaire sur SITE.view (cadrage et limites), origine gardée', g.V.x === 5 && g.V.w === 150 && g.V.bounds[1] === 100 && g.cam[0] === 5 && g.cam[1] === 6 && g.base.w === 110, g);
  await page.close();
});
