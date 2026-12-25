// Micro-test : le chemin de sortie, way OSM, est dessiné d'après ses tags même si SITE.paths ne le liste pas (Menhir Express, propriétaire 25/12), une seule fois s'il y est. Option `sortieOsm`.
require('./lib.js').essai('sortie-osm', async ({ ouvrir, ok }) => {
  for (const cas of [true, 'liste']) { const page = await ouvrir({ sortieOsm: cas });
    const r = await page.evaluate(() => ({ foot: LY.foot.filter(p => p.id === 'w91').map(p => [p.sf, p.fw]), clic: QWAYS.filter(a => a.id === 'w91').length }));
    ok((cas === true ? 'sortie non listée' : 'sortie listée') + ' : dessinée une fois, béton, 1 m et sa marge', r.foot.length === 1 && r.foot[0][0] === 'concrete' && r.foot[0][1] === 1.4, r); ok('cliquable dans l\'éditeur', r.clic === 1, r);
    await page.close(); }
  const page = await ouvrir({}); ok('sortie sans way OSM : non dessinée', await page.evaluate(() => !LY.footP.some(p => JSON.stringify(p) === JSON.stringify(SITE.exit.path)))); await page.close();
});
