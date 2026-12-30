// Micro-test : abri au-dessus d'un chemin couvert et sous la voie (Pégase Express, propriétaire 30/12 : « y a un bug de layer là ») : si OSM donne à l'abri un niveau inférieur à celui de la voie,
// il est dessiné sous elle ; sans niveau, ou à un niveau égal ou supérieur, l'ordre d'avant est gardé (toit par-dessus).
require('./lib.js').essai('abri-sous-voie', async ({ ouvrir, ok }) => {
  for (const [abri, voie, sous] of [[1, 2, true], [2, 2, false], [3, 2, false], [null, 2, false]]) {
    const page = await ouvrir({ abriSousVoie: abri, niveauCircuit: voie });
    const r = await page.evaluate(() => { const p = OSM.feats.find(f => f.id === 'w195').p, b = LY.bld.find(q => q.pts === p); return { un: !!b.un, cvb: !!b.cvb, r: b.r }; });
    ok(`abri de niveau ${abri}, voie de niveau ${voie} : ${sous ? 'sous' : 'sur'} la voie`, r.cvb && r.un === sous, r); await page.close();
  }
});
