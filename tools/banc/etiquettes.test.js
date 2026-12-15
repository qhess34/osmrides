// Micro-test : étiquettes de la carte RETIRÉES (propriétaire 15/12 : « supprime l'affichage des étiquettes et leur gestion »). Ni les noms OSM, ni SITE.labels, ni GAME.labels
// ne sont dessinés ; d'anciennes données (SITE.labels, GAME.labels) sont lues sans erreur et ignorées, y compris par applyGame. helpGarage / hideNames ne sont plus lus.
require('./lib.js').essai('etiquettes', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ noms: [['Boutique Test', [20, -30, 30, -24], 'w81'], ['Zeus', [-30, -60, -20, -52], 'w82']], siteLabels: [['Quai Origine', -4, -6]] });
  const err = []; page.on('pageerror', e => err.push(e.message));
  const vus = () => page.evaluate(() => { const T = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { T.push(t); return f.call(this, t, ...a); };
    for (const s of [3, 5, 12]) { cam.s = s; render(0); } CanvasRenderingContext2D.prototype.fillText = f; return T; });
  let t = await vus();
  ok('carte : aucun nom OSM ni étiquette de SITE.labels dessinés', !t.includes('Boutique Test') && !t.includes('Zeus') && !t.includes('Quai Origine'), t);
  const r = await page.evaluate(() => { GM.labels = { 'osm:w81': { hide: false, t: 'Boutique' }, c1: { t: 'Rocher', x: 40, z: 8 } }; const a = applyGame(GM); return { a, f: typeof etiquettes }; });
  t = await vus();
  ok('ancien GAME.labels : lu sans erreur, rien dessiné, aucune reconstruction ; plus de fonction etiquettes()', !t.includes('Boutique') && !t.includes('Rocher') && !r.a.reconstruire.length && r.f === 'undefined' && !err.length, { t, r, err });
  const c = await page.evaluate(() => ({ h: typeof SITE.hideNames, hg: !!document.getElementById('helpGarage') }));
  ok('hideNames et helpGarage ne sont plus lus par le moteur (pas d\'élément helpGarage)', c.h === 'undefined' && !c.hg, c);
  await page.close();
});
