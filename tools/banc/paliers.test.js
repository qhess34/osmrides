// Micro-test : paliers en étage (propriétaire 30/12, Pégase Express : « pourquoi y a encore des chemins en terre et larges en étage ? ») : une allée de niveau 1 sans width au bout d'un
// escalier a la largeur de l'escalier, jamais celle d'une allée extérieure (3,2 m) ; un tracé de SITE.paths qui la suit ne la redessine pas en sable ; sa width OSM, si elle existe, est gardée.
require('./lib.js').essai('paliers', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ paliers: true });
  const r = await page.evaluate(() => {
    const de = id => LY.foot.filter(f => f.id === id), haut = LY.foot.filter((f, i) => !f.id && LY.footP[i].some(q => q[0] > -23.5 && q[0] < -13 && q[1] > 39 && q[1] < 47));
    return { sol: de('w180').map(f => [f.fw, f.pal | 0]), pal: de('w182').map(f => [f.fw, f.pal | 0]), large: de('w183').map(f => [f.fw, f.pal | 0]), haut: haut.length, esc: STAIRS.find(o => o.id === 'w181').w, clic: QWAYS.find(a => a.id === 'w182').hw };
  });
  ok('palier sans width : largeur de son escalier (1,4 m)', r.pal.length === 1 && r.pal[0][1] === 1 && Math.abs(r.pal[0][0] - r.esc) < .01 && r.esc < 2.01 && r.clic < 1.1, r);
  ok('palier avec width OSM : sa largeur', r.large.length === 1 && r.large[0][0] === 1.4 && !r.large[0][1], r);
  ok('allée au sol inchangée (3,2 m)', r.sol[0][0] === 3.2 && !r.sol[0][1], r);
  ok('aucune seconde allée de sable à l\'étage', r.haut === 0, r);
  await page.close();
});
