// Micro-test : étiquettes de la carte (engine/noyau/etiquettes.js). Les noms OSM sont des étiquettes MASQUÉES par défaut (règle : aucun nom sur la carte, sauf au synoptique),
// SITE.labels (Origine) reste affichée, GAME.labels règle chaque étiquette (texte, position, afficher / masquer), clé sans origine = étiquette propre au jeu ; helpGarage / hideNames ne sont plus lus.
require('./lib.js').essai('etiquettes', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ noms: [['Boutique Test', [20, -30, 30, -24], 'w81'], ['Zeus', [-30, -60, -20, -52], 'w82']], siteLabels: [['Quai Origine', -4, -6]] });
  const vus = () => page.evaluate(() => { const T = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { T.push(t); return f.call(this, t, ...a); };
    cam.s = 5; render(0); CanvasRenderingContext2D.prototype.fillText = f; return T; });
  const a = await page.evaluate(() => etiquettes().map(e => [e.k, e.t, e.src, e.hide, e.mod]));
  ok('noms OSM = étiquettes masquées (clé osm:<id>), SITE.labels = Origine affichée', JSON.stringify(a) === '[["osm:w81","Boutique Test","osm",true,false],["osm:w82","Zeus","osm",true,false],["s1","Quai Origine","site",false,false]]', a);
  let t = await vus();
  ok('carte : aucun nom OSM, l\'étiquette d\'origine « Quai Origine » est dessinée', !t.includes('Boutique Test') && !t.includes('Zeus') && t.includes('Quai Origine'), t);
  await page.evaluate(() => { GM.labels = { 'osm:w81': { hide: false, t: 'Boutique' }, s1: { hide: true }, c1: { t: 'Rocher', x: 40, z: 8 } }; reEtiq(); });
  t = await vus();
  ok('GAME.labels : nom OSM affiché et renommé, Origine masquée, étiquette propre au jeu dessinée', t.includes('Boutique') && !t.includes('Boutique Test') && !t.includes('Quai Origine') && t.includes('Rocher') && !t.includes('Zeus'), t);
  const b = await page.evaluate(() => { GM.labels = { 'osm:w82': { x: 5, z: 6 } }; reEtiq(); const e = etiquettes().find(q => q.k === 'osm:w82'); const c = cen(OSM.feats.find(f => f.id === 'w82').p); return { x: e.x, z: e.z, o: e.o, c }; });
  ok('position par défaut = centroïde de l\'objet OSM ; GAME.labels la replace, origine gardée', Math.abs(b.o.x - b.c[0]) < .01 && Math.abs(b.o.z - b.c[1]) < .01 && b.x === 5 && b.z === 6, b);
  const c = await page.evaluate(() => ({ h: typeof SITE.hideNames, hg: !!document.getElementById('helpGarage') }));
  ok('hideNames et helpGarage ne sont plus lus par le moteur (pas d\'élément helpGarage)', c.h === 'undefined' && !c.hg, c);
  await page.close();
});
