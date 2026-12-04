// Micro-test : objets OSM sans dessin propre (propriétaire 3/12, rien d'écarté) : sols teintés (landuse, leisure), aires (pilier, îlot, attraction, wall seul), contours et lignes (amenity, power, boundary, level seul).
require('./lib.js').essai('autres', async ({ ouvrir, ok }) => {
  let page = await ouvrir({});
  const a = await page.evaluate(() => { render(1 / 30); return LY.sol.length + LY.aire.length + LY.trait.length; });
  ok('sans objet OSM : rien', a === 0, a);
  await page.close();
  page = await ouvrir({ autres: true });
  const r = await page.evaluate(() => { let st = 0; const cs = ctx.stroke.bind(ctx); ctx.stroke = (...x) => { st++; return cs(...x); }; render(1 / 30); ctx.stroke = cs;
    return { sol: LY.sol.map(p => p.sc), aire: LY.aire.map(p => p.sc), trait: LY.trait.length, st, bld: LY.bld.length }; });
  ok('sols : commercial et pitch teintés (sourds)', r.sol.join() === '#b3ad9f,#9c9a82', r);
  ok('aires : pilier béton, îlot herbe, attraction (carrousel : sol du type, attractions-types), wall seul gris neutre', r.aire.join() === '#8a8a85,#6a7c55,#a39f92,#8e8f8c', r);
  ok('traits : amenity, power, boundary, level seul', r.trait === 4 && r.st >= 4, r);
  ok('aucun bâtiment ni visiteur ajouté', r.bld === 0, r);
  await page.close();
});
