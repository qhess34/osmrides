// Micro-test : une voie de garage n'est jamais un chemin de visiteurs (propriétaire, 04/12), même déclarée comme chemin (OSM.paths.gar1, SITE.paths) ; option `garageChemin`.
require('./lib.js').essai('garage-non-praticable', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ garageChemin: true });
  const r = await page.evaluate(() => {
    const surGarage = q => Math.abs(q[0] - 5) < 1 && q[1] > 8.5 && q[1] < 24.5;
    render(1 / 30); const dessin = LY.footP.flat(), foot = dessin.filter(q => surGarage(q)).length, allee = dessin.some(q => Math.abs(q[0] - 16) < .1 && Math.abs(q[1] + 14) < .1);
    const e = SITE.exit.path[SITE.exit.path.length - 1]; let sortie = 0;
    for (let i = 0; i < 200; i++) for (const q of suiteSortie(e)) if (surGarage(q)) sortie++;
    const route = LY.road.length;
    return { route, foot, allee, sortie, site: cheminsSite().length, osm: Object.keys(cheminsOSM()).sort().join(','), brut: SITE.paths.length, gar: Object.keys(OSM.paths).includes('gar1') };
  });
  ok('dessin des allées : aucun chemin ni route sur la voie de garage déclarée comme chemin', r.route === 0 && r.gar && r.brut === 2 && r.foot === 0 && r.allee, r);
  ok('sortie : la voie de garage n\'est jamais suivie', r.sortie === 0, r);
  ok('l\'allée voisine reste un chemin ; gar1 sort de cheminsOSM, la file et la sortie restent', r.site === 1 && r.osm === 'prom,queue,xout', r);
  await page.close();
});
