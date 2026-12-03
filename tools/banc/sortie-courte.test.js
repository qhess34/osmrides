// Micro-test : un court chemin OSM entre la porte de sortie et le palier d'un escalier reste dessiné (Goudurix, way 1580112210, 1,7 m : trou dans la sortie).
require('./lib.js').essai('sortie-courte', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ sortieCourte: true });
  const g = await page.evaluate(() => { render(1 / 30); return { top: STAIRS.map(o => o.top), foot: LY.footP.map(p => [p.length, p[0].map(v => +v.toFixed(1)), p[p.length - 1].map(v => +v.toFixed(1))]) }; });
  ok('tronçon court tronçon → palier dessiné', g.foot.some(q => q[1][0] === 6.5 && q[2][0] < 7.5), g);
  await page.close();
});
