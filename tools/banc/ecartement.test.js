// Micro-test : écartement des rails d'une voie acier (SITE.track.gauge ; Pégase Express, propriétaire 30/12 : « réduit la largeur de voie à 800mm ») : rails, entretoises et bord de voie suivent ; 1,24 m sans réglage.
require('./lib.js').essai('ecartement', async ({ ouvrir, ok }) => {
  for (const [g, osm] of [[null], [.8], [.8, true]]) {
    const page = await ouvrir(g ? osm ? { ecartementOsm: g } : { ecartement: g } : {});
    const r = await page.evaluate(() => { // largeur mesurée : points du tracé des rails d'un tronçon du circuit
      const P = Path2D.prototype.moveTo, X = []; Path2D.prototype.moveTo = function (x, z) { X.push([x, z]); return P.call(this, x, z); };
      reChunks(); Path2D.prototype.moveTo = P; let d = 9; const f = mkF(); frameAt(20, f);
      const l = X.map(q => [Math.abs((q[0] - f.p.x) * f.R.x + (q[1] - f.p.z) * f.R.z)]); return { gauge: STL_GAUGE, w: CW, site: SITE.car.w || 0, bord: DECKW, a: l.some(v => Math.abs(v - STL_GAUGE / 2) < .02) }; });
    ok(`écartement ${g || 'par défaut'}${osm ? ' lu dans OSM' : ''}`, r.gauge === (g || 1.24) && r.bord === (g ? 1.06 : 1.5) && r.a && r.w === (r.site || (g ? 1 : 1.24)), r); await page.close();
  }
});
