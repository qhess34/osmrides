// Micro-test : fontaines OSM (propriétaire 31/12, engine/noyau/fontaines.js) : import des nœuds et contours avec leurs tags ; dans un plan d'eau ou sur sa rive, jet seul ; ailleurs bassin (contour OSM, diameter,
// sinon ESTIMÉ et réduit contre un bâtiment) ; jets animés, rien de loin ; rang et niveaux masqués ; contourné par les visiteurs, sans arbre dedans. Option `fontaines`. Capture : CAPTURE=<fichier.jpg>
const I = require('../../editor/import-osm.js');
require('./lib.js').essai('fontaines', async ({ ouvrir, ok }) => {
  { // import : sans attraction (fiche de décor seul)
    const E = [], ll = (x, z) => ({ lat: 45 - z / 111320, lon: 5 + x / (111320 * Math.cos(45 * Math.PI / 180)) }), nd = (id, x, z, tags) => E.push(Object.assign({ type: 'node', id, version: 1, tags }, ll(x, z)));
    const way = (id, x, tags) => { [[0, 0], [5, 0], [5, 5], [0, 5]].forEach(([a, b], i) => nd(id * 10 + i, x + a, b)); E.push({ type: 'way', id, version: 1, nodes: [0, 1, 2, 3, 0].map(i => id * 10 + i), tags }); };
    nd(1, 0, 20, { amenity: 'fountain', name: 'Source', diameter: '4', height: '3', material: 'stone', fountain: 'nozzle' }); nd(2, 500, 0, { amenity: 'fountain' });
    way(11, 0, { amenity: 'fountain', layer: '1' }); way(12, 10, { natural: 'water', water: 'fountain' }); way(13, 20, { natural: 'water' }); way(14, 30, { building: 'yes', amenity: 'fountain' });
    const S = { origin: [45, 5], bbox: [-50, 50, -50, 50], base: true, track_ways: [] };
    const F = I.build(E, S).res.feats, g = id => F.find(f => f.id === id) || {}, n = g('n1');
    ok('import : nœud à un point, nom et tags utiles', n.k === 'amenity=fountain' && n.p.length === 1 && n.n === 'Source' && JSON.stringify(Object.entries(n.t).sort()) === '[["diameter","4"],["fountain","nozzle"],["height","3"],["material","stone"]]', String(n.k));
    ok('import : contour amenity=fountain (layer) et plan d\'eau water=fountain ; bâtiment et eau ordinaire inchangés ; hors emprise écarté',
      g('w11').k === 'amenity=fountain' && g('w11').t.layer === '1' && g('w12').k === 'amenity=fountain' && g('w13').k === 'natural=water' && g('w14').k === 'building=yes' && !g('n2').k, F.map(f => f.id + ' ' + f.k));
    ok('import : catégorie « Eau »', I.catOfFeat ? I.catOfFeat('amenity=fountain') === 'eau' : true);
  }
  const page = await ouvrir({ fontaines: true }, { width: 900, height: 520 });
  const r = await page.evaluate(() => { if (synOn) toggleSyn(); strollers.length = 0; cam.g = null; cam.follow = -1;
    const o = {}, f = id => FONTAINES.find(q => q.id === id), ray = q => q.P ? +((q.bb[1] - q.bb[0] - 1) / 2).toFixed(2) : 0;
    for (const q of FONTAINES) o[q.id] = { r: ray(q), h: q.h, j: q.jets.length, est: q.est.join(), rk: q.rk, m: q.m, R: q.R };
    const vue = (x, z, s) => { figeMvT = -1e9; cam.x = x; cam.z = z; cam.s = s; for (let i = 0; i < 6; i++) render(1 / 30); };
    const px = (x, z, w) => { const X = (x - cam.x) * cam.s * DPR + cv.width / 2, Y = (z - cam.z) * cam.s * DPR + cv.height / 2, n = Math.max(1, Math.round(w * cam.s * DPR)), d = ctx.getImageData(Math.round(X - n / 2), Math.round(Y - n / 2), n, n).data, m = [0, 0, 0]; for (let k = 0; k < d.length; k++) if (k % 4 < 3) m[k % 4] += d[k]; return m.map(v => Math.round(v / (d.length / 4))); };
    vue(70, 80, 20); o.pierre = px(68.18, 75, .1); o.eau = px(71.35, 75, .1); o.herbe = px(66.5, 73, .3);
    const im = () => { const d = ctx.getImageData(cv.width / 2 - 60, cv.height / 2 - 60, 120, 120).data; let h = 0; for (const v of d) h = (h * 31 + v) | 0; return h; };
    vue(50, 80, 20); const a = im(), c0 = clock; render(.2); const b = im(); clock = c0; render(0); o.anime = a !== b; o.fige = im() === a; // même heure, même image
    vue(90, 90, .5); let arcs = 0; const arc = ctx.arc.bind(ctx); ctx.arc = (...q) => { arcs++; return arc(...q); }; for (const q of FONTAINES) drawFontaine(q); ctx.arc = arc; o.loin = arcs;
    vue(110, 75, 20); const im2 = () => { clock = 5; render(0); return im(); }; NIVM.add(2); const sans = im2(); NIVM.clear(); const tout = im2(); o.masque = sans !== tout;
    o.arbres = trees.filter(t => t.x > 68 && t.x < 90 && t.z > 50 && t.z < 64).length; o.bois = trees.filter(t => t.x > 56 && t.x < 98 && t.z > 46 && t.z < 66).length;
    // trajet des visiteurs à travers la zone piétonne, du bout d'une allée à l'autre
    grapheSortie(); const p = GRAPHE_CH.find(q => Math.hypot(q.x - 40, q.z - 110) < .7), q = p && p.v.find(v => Math.hypot(v.x - 70, v.z - 110) < .7), via = q && p.via && p.via.get(q);
    o.relie = !!q; if (q) { const P = [[p.x, p.z]].concat(via || [], [[q.x, q.z]]); o.dedans = 0; for (let i = 1; i < P.length; i++) for (let k = 0; k <= 50; k++) { const x = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k / 50, z = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k / 50; if (x > 52 && x < 58 && z > 105 && z < 115) o.dedans++; } }
    return o; });
  ok('dans un plan d\'eau, ou sur sa rive : un jet, aucun bassin inventé', ['n970', 'n971'].every(k => r[k].r === 0 && r[k].j === 1), [r.n970, r.n971]);
  ok('nœud isolé : bassin et jet ESTIMÉS, signalés', r.n972.r === 2 && r.n972.j === 1 && r.n972.est === 'diamètre,hauteur du jet', r.n972);
  ok('contre un bâtiment : bassin estimé réduit', r.n973.r === .5, r.n973);
  ok('diameter et height OSM lus, rien d\'estimé', r.n974.r === 3 && r.n974.h === 5 && r.n974.est === '', r.n974);
  ok('splash_pad : plusieurs jets du sol ; drinking : petite vasque sans jet', r.n976.j === 5 && r.n977.j === 0 && r.n977.r === .5, [r.n976, r.n977]);
  ok('contour : matière lue, aucun jet sur l\'îlot ; un nœud dans le contour donne le seul jet', r.w970.m === '#9a9a94' && r.w970.j === 0 && r.w971.j === 0 && r.n978.j === 1 && r.n978.r === 0, [r.w970, r.w971, r.n978]);
  const lum = m => (m[0] + m[1] + m[2]) / 3, sat = m => Math.max(...m) - Math.min(...m);
  ok('margelle de pierre claire, eau sourde', lum(r.pierre) > lum(r.eau) + 25 && sat(r.pierre) < 40 && sat(r.eau) < 60 && r.eau[2] > r.eau[0], [r.pierre, r.eau]);
  ok('eau animée ; même image à la même heure', r.anime && r.fige, [r.anime, r.fige]);
  ok('de très loin : aucun jet tracé', r.loin === 0, r.loin);
  ok('layer 2 : rang 2, masqué avec son niveau', r.n975.rk === 2 && r.masque, r.n975);
  ok('aucun arbre du bois dans le bassin', r.arbres === 0 && r.bois > 0, [r.arbres, r.bois]);
  ok('visiteurs d\'une zone piétonne : le bassin est contourné', r.relie && r.dedans === 0, [r.relie, r.dedans]);
  if (process.env.CAPTURE) { await page.evaluate(() => { cam.x = 86; cam.z = 80; cam.s = 9.5; figeMvT = -1e9; for (let i = 0; i < 40; i++) render(1 / 30); });
    await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 75 }); }
  await page.close();
});
