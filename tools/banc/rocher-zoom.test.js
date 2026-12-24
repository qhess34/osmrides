// Micro-test (propriétaire 24/12, La Revanche des Pirates : « la roche de la file d'attente ne disparaît pas au zoom ») : un rocher au-dessus de la file s'efface au zoom et par « Toits », comme un toit ;
// un rocher qui ne couvre ni file, ni voie, ni chemin ne change pas.
require('./lib.js').essai('rocher-zoom', async ({ ouvrir, ok }) => {
  const p = await ouvrir({ rocherFile: true }), r = await p.evaluate(() => {
    const a = (s, x, z) => { cam.g = null; cam.follow = -1; cam.x = x; cam.z = z; cam.s = s; for (let i = 0; i < 80; i++) render(1 / 20); return ROCKS.map(r => +rocheA(r).toFixed(2)); };
    const sol = () => { const c = ctx.getImageData(Math.round((-20.5 - cam.x) * cam.s + VW / 2) * DPR, Math.round((11 - cam.z) * cam.s + VH / 2) * DPR, 1, 1).data; return c[1] - Math.max(c[0], c[2]); }; // vert dominant = herbe
    const o = { cov: ROCKS.map(r => r.cov), loin: a(9, -16, 8), pres: a(24, -16, 8) }; o.vert = sol(); act('roof'); o.toits = a(9, -16, 8); return o; });
  await p.close();
  ok('rocher sur la file reconnu, rocher isolé non', r.cov.length === 2 && r.cov[0] && !r.cov[1], r);
  ok('visible de loin, effacé de près et par « Toits »', r.loin[0] === 1 && r.pres[0] < .1 && r.toits[0] === 0, r);
  ok('rocher effacé : sol en béton gris, pas d\'herbe', r.vert < 6, r.vert);
  ok('rocher isolé inchangé', [r.loin, r.pres, r.toits].every(v => v[1] === 1), r);
});
