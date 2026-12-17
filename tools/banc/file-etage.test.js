// Micro-test (propriétaire 15/12 puis 17/12, Vol d'Icare, way 1590758100) : un chemin de la file au-dessus du sol (layer 1) n'est pas redessiné en allée de sable à son rang (le sable recouvrait le sol de la file) ;
// même s'il manque dans OSM.attrs (réimport sélectif sans la catégorie des attributs) : posé sur l'axe de la file, il est déduit chemin de la file, donc cliquable (QWAYS, fenêtre « Allée de file ») ;
// le même chemin loin de la file reste une allée (passerelle de rang 1).
require('./lib.js').essai('file-etage', async ({ ouvrir, ok }) => {
  const lis = () => { render(1 / 30); const i = LY.footP.findIndex(P => P && P[0][0] === -20 && (P[0][1] === 8 || P[0][1] === 40)); return { allee: i >= 0, rk: i >= 0 ? LY.foot[i].rk : null, qwp: QWP.some(q => q[2] === 'w162'), cliquable: QWAYS.some(a => a.id === 'w162'), surface: (OSML.ways && OSML.ways.w162 || {}).tex }; };
  let page = await ouvrir({ fileEtage: true }), a = await page.evaluate(lis);
  ok('chemin de file au-dessus du sol : pas d\'allée de sable par-dessus, la file le dessine', !a.allee && a.qwp && a.cliquable, a);
  await page.close();
  page = await ouvrir({ fileEtage: 'sansAttr' }); a = await page.evaluate(lis);
  ok('même chemin sur l\'axe de la file mais absent de OSM.attrs : ni sable, ni oubli (déduit chemin de la file, cliquable, surface lue dans OSM)', !a.allee && a.qwp && a.cliquable && a.surface === 'asphalt', a);
  await page.close();
  page = await ouvrir({ fileEtage: 'horsFile' }); a = await page.evaluate(lis);
  ok('même chemin loin de la file : allée dessinée à son rang, pas chemin de file', a.allee && a.rk > 0 && !a.cliquable, a);
  await page.close();
});
