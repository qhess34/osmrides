// Micro-test (propriétaire 23/12, Menhir Express : « j'ai corrigé le niveau des toits ») : deux toits qui se recouvrent se dessinent selon leur layer ; sans layer, dans l'ordre de la liste OSM.
require('./lib.js').essai('toits-rang', async ({ ouvrir, ok }) => {
  const lis = () => { cam.g = null; cam.follow = -1; cam.x = 69; cam.z = 73; cam.s = 9; for (let i = 0; i < 3; i++) render(1 / 30);
    const c = ctx.getImageData(Math.round(VW / 2 * DPR) + 5, Math.round(VH / 2 * DPR) + 5, 1, 1).data; return c[2] - c[0]; }; // bleu moins rouge au centre du petit toit
  for (const [r, bleu, nom] of [[[5, 4], true, 'petit toit layer=5 au-dessus du grand layer=4'], [[4, 5], false, 'petit toit layer=4 sous le grand layer=5'], [[0, 0], false, 'sans layer : ordre de la liste']]) {
    const p = await ouvrir({ toitsRang: r }), v = await p.evaluate(lis); await p.close(); ok(nom, bleu ? v > 10 : v < -10, v); }
});
