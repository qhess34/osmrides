// Micro-test : garde-corps ou barrière OSM le long de la file (propriétaire 08/12, Vol d'Icare) : un seul jeu de barrières.
// Barrière OSM (barrier=fence, material wood) à 1 m de l'axe de la file : dessinée avec sa matière, le moteur ne génère pas son garde-corps là où elle passe ; sans barrière OSM : garde-corps du moteur.
// Le bout du garde-corps du moteur est raccordé à la barrière OSM (propriétaire 22/12, continuité) : seul ce point de jonction est à moins de QB_SUP.
require('./lib.js').essai('file-barriere', async ({ ouvrir, ok }) => {
  const mesure = () => { render(1 / 30); const near = (P, q) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / l)); m = Math.min(m, Math.hypot(a[0] + dx * t - q[0], a[1] + dz * t - q[1])); } return m; };
    const B = OSMQB[0]; return { osm: OSMQB.length, moteur: QSIDEP0.length, proche: B ? QSIDEP0.filter(q => near(B.P, q) < QB_SUP && near(B.P, q) > .05).length : -1, trait: LY.trait.filter(t => t.off).length, mat: B ? osmRailM(B) === RAILM.wood : null }; };
  let page = await ouvrir({ barriereFile: 'wood' }), a = await page.evaluate(mesure);
  ok('barrière OSM le long de la file : retenue (une seule)', a.osm === 1, a);
  ok('le moteur ne génère aucun garde-corps à moins de QB_SUP de la barrière OSM', a.proche === 0, a);
  ok('garde-corps du moteur gardé ailleurs sur la file', a.moteur > 5, a);
  ok('matière OSM (bois) pour la barrière dessinée ; trait gris de repli retiré', a.mat === true && a.trait === 1, a);
  await page.close();
  page = await ouvrir({}); a = await page.evaluate(mesure);
  ok('sans barrière OSM : garde-corps du moteur, aucune barrière OSM', a.osm === 0 && a.moteur > 10 && a.trait === 0, a);
  await page.close();
});
