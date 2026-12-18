// Micro-test (propriétaire 15/12 puis 17/12, Vol d'Icare, way 1590758100 ; règle générale du 18/12, docs/ref/decor.md « Chemins ») : un chemin de la file (topologie de l'import,
// OSM.src.paths des tracés de SITE.queue.ways) au-dessus du sol (layer 1) n'est pas redessiné en allée à son rang (il recouvrait le sol de la file), avec ou sans OSM.attrs ;
// le même chemin loin de la file est une allée ordinaire : dessinée à son rang d'après SES tags (surface asphalt : texture asphalte, width 1 : 1,4 m), cliquable (fenêtre « Chemin »).
require('./lib.js').essai('file-etage', async ({ ouvrir, ok }) => {
  const lis = () => { render(1 / 30); const i = LY.footP.findIndex(P => P && P[0][0] === -20 && (P[0][1] === 8 || P[0][1] === 40)), e = LY.foot[i], a = QWAYS.find(a => a.id === 'w162');
    return { allee: i >= 0, rk: e ? e.rk : null, w: e ? e.fw : null, sable: e ? footFill(e) === TEX.sand : null, qwp: QWP.some(q => q[2] === 'w162'), cliquable: !!a, file: !!(a && a.q), surface: (OSML.ways && OSML.ways.w162 || {}).tex }; };
  let page = await ouvrir({ fileEtage: true }), a = await page.evaluate(lis);
  ok('chemin de file au-dessus du sol : pas d\'allée par-dessus, la file le dessine, cliquable', !a.allee && a.qwp && a.cliquable && a.file, a);
  await page.close();
  page = await ouvrir({ fileEtage: 'sansAttr' }); a = await page.evaluate(lis);
  ok('même chemin absent de OSM.attrs : même rendu (topologie de l\'import), surface lue dans ses tags', !a.allee && a.qwp && a.cliquable && a.file && a.surface === 'asphalt', a);
  await page.close();
  page = await ouvrir({ fileEtage: 'horsFile' }); a = await page.evaluate(lis);
  ok('même chemin loin de la file : allée à son rang, asphalte de 1,4 m (ses tags), pas de sable, cliquable', a.allee && a.rk > 0 && a.w === 1.4 && a.sable === false && a.cliquable && !a.file && a.surface === 'asphalt', a);
  await page.close();
});
