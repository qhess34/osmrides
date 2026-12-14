// Micro-test : couche du lieu (engine/noyau/base.js coucheLieu, page du lieu de l'éditeur, osmrides#74) : objectif commun et postes de maintenance du lieu (LIEU, comme lieu.js).
// Priorité GAME.site de l'attraction > lieu > SITE ; sans LIEU (ou sans origine de l'attraction pour les postes) : SITE inchangé ; mise à jour à chaud (applyGame {lieu}).
require('./lib.js').essai('lieu-priorite', async ({ ouvrir, ok }) => {
  const O = [49, 2], kx = 111320 * Math.cos(O[0] * Math.PI / 180), deg = (x, z) => [+(O[1] + x / kx).toFixed(7), +(O[0] - z / 111320).toFixed(7)]; // [lon, lat] d'un point du repère du banc
  const obj = v => [{ pour: 'attraction', type: 'passagers', valeur: v }], postes = [{ nom: 'Atelier', pos: deg(21, 37) }, { nom: 'Local technique', pos: deg(-12, -10) }];
  const lit = p => p.evaluate(() => ({ goal: SITE.goal, J: SITE.jobsites, base: SITE_BASE.jobsites, lieu: SITE_LIEU.goal }));
  const near = (a, b) => a && Math.abs(a[0] - b[0]) < .05 && Math.abs(a[1] - b[1]) < .05;
  let p = await ouvrir({}), a = await lit(p);
  ok('sans lieu : objectif et postes de SITE inchangés', a.goal === 100 && JSON.stringify(a.J) === JSON.stringify(a.base) && a.J.liftFix[0] === 20, a); await p.close();
  p = await ouvrir({ lieu: { objectifs: obj(700), postes, origines: { banc: O } } }); a = await lit(p);
  ok('objectif commun du lieu à la place de celui de SITE', a.goal === 700 && a.lieu === 700, a);
  ok('chaque travail au poste du lieu le plus proche de sa position dans SITE', near(a.J.liftFix, [21, 37]) && near(a.J.chainRev, [21, 37]) && near(a.J.brakeFix, [-12, -10]) && near(a.J.trainRev, [-12, -10]) && near(a.J.rearm, [-12, -10]) && a.base.liftFix[0] === 20, a.J);
  const h = await p.evaluate(() => { G.job = { type: 'liftFix', rem: 5, dur: 5, label: 'essai' }; render(.016); const r = applyGame(GM, { lieu: { objectifs: [{ pour: 'attraction', type: 'passagers', valeur: 300 }] } }); render(.016); G.job = null; return { r, goal: SITE.goal, J: SITE.jobsites }; });
  ok('lieu changé à chaud : objectif relu, postes du lieu retirés (retour à SITE), travail en cours dessiné', h.goal === 300 && h.J.liftFix[0] === 20 && h.r.reconstruire.length === 0, h); await p.close();
  p = await ouvrir({ lieu: { objectifs: obj(700), postes, origines: { banc: O } }, jeu: { site: { goal: 250, jobsites: { liftFix: [1, 2] } } } }); a = await lit(p);
  ok('GAME.site de l\'attraction prioritaire sur le lieu (objectif, poste réglé), le lieu pour les autres travaux', a.goal === 250 && a.J.liftFix[0] === 1 && near(a.J.chainRev, [21, 37]), a); await p.close();
  p = await ouvrir({ lieu: { objectifs: [{ pour: 'parc', type: 'satisfaction', valeur: 80 }], postes, origines: { autre: O } } }); a = await lit(p);
  ok('rôle à venir ignoré ; origine de l\'attraction inconnue : postes de SITE gardés', a.goal === 100 && JSON.stringify(a.J) === JSON.stringify(a.base), a); await p.close();
});
