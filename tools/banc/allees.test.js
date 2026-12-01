// Micro-test : largeur du sable d'une allée (osmrides, propriétaire 1/12) : width OSM + 0,4 m (ESTIMÉ) quand OSM la donne, sinon FOOT_W (3,2 m).
require('./lib.js').essai('allees', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ allees: true });
  const g = await page.evaluate(() => { render(1 / 30); return { w: footGroups().map(([w]) => w).sort((a, b) => a - b), n: LY.foot.length, f: FOOT_W }; });
  ok('allée avec width 1 : sable 1,4 m, plus étroit que 3,2', g.w.includes(1.4) && g.w[0] < g.f, g);
  ok('allée sans width : sable FOOT_W inchangé', g.w.includes(g.f) && g.f === 3.2, g);
  ok('deux groupes de largeur seulement', g.w.length === 2, g);
  await page.close();
});
