// Micro-test : invalidation des couches figées de la carte (decor.js figee, FIGE_GEN ; propriétaire 11/12, latence) par ce que l'éditeur change à chaud (applyGame) : entraînement d'une zone
// ou de la gare, matière d'un tunnel, limites de la carte, caméras, vitesse du lift ; sans quoi la carte en mouvement (couche recopiée) garderait l'ancienne image.
require('./lib.js').essai('couches-figees', async ({ ouvrir, ok }) => {
  const p = await ouvrir({ freins: true, tunnelPoly: [{ layer: '1', material: 'stone' }] });
  const mouvement = () => p.evaluate(() => { for (let i = 0; i < 3; i++) { cam.x += .4; render(1 / 30); } return { gen: FIGE_GEN, sol: FIGE.sol && FIGE.sol.cle, direct: figeDirect }; });
  const m0 = await mouvement();
  ok('caméra en mouvement : couche figée « sol » créée (rendu hors écran), clé = génération courante', m0.direct === false && m0.sol === m0.gen, m0);
  const changer = async (nom, f) => { const r = await p.evaluate(f => { const n = JSON.parse(GM_VU); new Function('n', 'return (' + f + ')(n)')(n); const res = applyGame(n); return { chaud: res.chaud, reco: res.reconstruire }; }, f.toString());
    const g = await p.evaluate(() => FIGE_GEN), m = await mouvement();
    ok(nom + ' : couches figées redessinées (génération et clé du canevas avancées, sans reconstruction)', m.gen > g - 1 && m.sol === m.gen && !r.reco.length && r.chaud.length > 0, { r, g, m }); return m.gen; };
  // propriétaire 15/12 (« flou au mouvement de la carte ») : glissement seul = copie au pixel près, sans rééchantillonnage (décalage entier, échelle 1)
  const c = await p.evaluate(() => { const L = []; for (let i = 0; i < 4; i++) { cam.x += .137; cam.z -= .093; render(1 / 30); L.push(FIGE_COPIE && FIGE_COPIE.slice()); } return { L, direct: figeDirect }; });
  ok('glissement : couche figée recopiée à l\'échelle 1 et à un décalage entier (aucun flou)', !c.direct && c.L.every(q => q && q[0] === 1 && Number.isInteger(q[1]) && Number.isInteger(q[2])), c);
  let g = m0.gen;
  const g1 = await changer('entraînement de la zone B1 (chaîne)', n => { n.site = n.site || {}; n.site.zones = Object.assign({}, n.site.zones, { B1: { drive: 'chain' } }); });
  const g2 = await changer('entraînement de la gare (roues)', n => { n.site = n.site || {}; n.site.station = { drive: { type: 'tyre', v: 3, a: 3 } }; });
  const g3 = await changer('matière du tunnel w20 (brique)', n => { n.tunnels = { w20: { material: 'brick' } }; });
  const g4 = await changer('limites de la carte', n => { n.site = n.site || {}; n.site.view = { x: VIEW.x + 5, z: VIEW.z, w: VIEW.w, h: VIEW.h, bounds: VIEW.bounds.slice() }; });
  ok('chaque changement fait avancer la génération', g1 > g && g2 > g1 && g3 > g2 && g4 > g3, [g, g1, g2, g3, g4]);
  await p.close();
});
