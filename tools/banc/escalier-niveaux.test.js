'use strict';
// Micro-test (propriétaire 31/12, OzIris : un escalier qui sort d'un couloir souterrain « n'apparaît plus ») : layer d'un escalier = niveau du DESSUS (docs/ref/decor.md, « Layer d'un escalier »).
// Import réel d'un petit OSM fabriqué (deux chemins et l'escalier qui les relie, arrondi de l'import compris), puis moteur : l'escalier se voit et son haut est trouvé, avec ou sans incline.
const I = require('../../editor/import-osm.js');
const LAT = 48, LON = 2, KX = 111320 * Math.cos(LAT * Math.PI / 180);
// cas : [bas, haut, layer de l'escalier, incline] ; un escalier tous les 12 m, du bas (x -40) vers le haut (x -36,43 : hors de l'arrondi au décimètre)
const CAS = [[-1, 0, 0, 1], [-1, 0, 0, 0], [-1, 0, -1, 1], [-1, 0, -1, 0], [0, 1, 1, 1], [0, 1, 1, 0], [1, 2, 2, 1], [1, 2, 2, 0], [-2, -1, -1, 1]], Z = i => 60 + 12 * i;
function importer() {
  const els = []; let n = 1; const node = (x, z) => { els.push({ type: 'node', id: n, version: 1, lat: LAT - z / 111320, lon: LON + x / KX }); return n++; };
  const way = (id, nodes, tags) => els.push({ type: 'way', id, version: 1, nodes, tags });
  CAS.forEach(([bas, haut, l, inc], i) => { const z = Z(i) + .04, a = node(-46, z), b = node(-39.96, z), c = node(-36.43, z), d = node(-30, z), t = v => Object.assign({ highway: 'footway', layer: String(v) }, v < 0 ? { tunnel: 'yes' } : {});
    way(1000 + i, [a, b], t(bas)); way(2000 + i, [b, c], Object.assign({ highway: 'steps', layer: String(l) }, inc ? { incline: 'up' } : {})); way(3000 + i, [c, d], t(haut)); });
  const r = I.build(els, JSON.stringify({ origin: [LAT, LON], bbox: [-60, 0, 0, 200], track_ways: [], paths: {}, polys: {}, level: 0 })).res;
  return { stairs: r.stairs, feats: r.feats.filter(f => /^highway=/.test(f.k)) };
}
require('./lib.js').essai('escalier-niveaux', async ({ ouvrir, ok }) => {
  const D = JSON.parse(I.dumps(importer()));
  ok('import : chaque escalier gardé, couvert seulement sous le sol (layer < 0)', D.stairs.length === CAS.length && CAS.every((c, i) => { const s = D.stairs.find(s => s.id === 'w' + (2000 + i)); return s && !!s.cv === c[2] < 0; }), D.stairs);
  const page = await ouvrir({ ajout: D });
  const r = await page.evaluate(({ n, z0 }) => { act('speed', 0); cam.g = null; cam.follow = -1; cam.s = 30; strollers.length = 0;
    const px = z => { cam.x = -38; cam.z = z; for (let i = 0; i < 40; i++) render(.05); const k = cam.s * DPR, d = ctx.getImageData(Math.round(VW / 2 * DPR - 1.4 * k), Math.round(VH / 2 * DPR - .3 * k), Math.round(2.8 * k), Math.round(.6 * k)).data; return d; };
    const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) s++; return +(4 * s / a.length).toFixed(2); };
    return Array.from({ length: n }, (_, i) => { const o = STAIRS.find(o => o.id === 'w' + (2000 + i)), z = z0 + 12 * i, a = px(z), sd = drawSteps, sm = drawMouths; drawSteps = drawMouths = () => {}; const b = px(z); drawSteps = sd; drawMouths = sm;
      return { top: o.top, vu: diff(a, b), tremie: !!o.mouth }; }); }, { n: CAS.length, z0: 60 });
  const nom = (c, i) => c[0] + ' vers ' + c[1] + ', layer=' + c[2] + (c[3] ? '' : ', sans incline');
  CAS.forEach((c, i) => { const v = r[i], sous = c[1] < 0;
    ok(nom(c) + ' : haut trouvé, ' + (sous ? 'caché (tout sous le sol)' : 'visible'), v.top === 1 && (sous ? v.vu === 0 && !v.tremie : v.vu > .2) && v.tremie === (c[2] < 0 && !sous), v); });
  // (niveaux éteints directement : ces chemins, loin de la voie, n'ont pas de bouton) côté du niveau non affiché assombri (propriétaire 31/12) : luminosité moyenne près du bas et près du haut, avec et sans l'ombre
  const o = await page.evaluate(z0 => { const lum = (x, z) => { cam.x = x; cam.z = z; for (let i = 0; i < 60; i++) render(.05); const k = cam.s * DPR, w = Math.round(.6 * k), d = ctx.getImageData(Math.round(VW / 2 * DPR - w / 2), Math.round(VH / 2 * DPR - w / 2), w, w).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; };
    const perte = (i, x) => { const z = z0 + 12 * i, a = lum(x, z), f = ombreEsc; ombreEsc = () => {}; const b = lum(x, z); ombreEsc = f; return Math.round(b - a); }, deux = i => [perte(i, -39.5), perte(i, -37.5)], R = {};
    R.sousSol = deux(0); R.sol = deux(4); G.hideSt = true; R.masque = deux(0); G.hideSt = false; const eteint = (...L) => { NIVM.clear(); for (const n of L) NIVM.add(n); reNiveaux(); }; eteint(0); R.bas = deux(4); eteint(0, -1); R.tous = deux(6); eteint(); return R; }, 60);
  ok('-1 vers 0 : le bas, qui mène au couloir caché, est assombri, pas le haut ; gare masquée (couloir affiché) : rien', o.sousSol[0] > 30 && o.sousSol[1] < o.sousSol[0] / 2 && Math.abs(o.masque[0]) < 3, o);
  ok('0 vers 1 : rien quand tout est affiché ; niveau 0 éteint : le bas est assombri ; deux niveaux affichés : rien', Math.abs(o.sol[0]) < 3 && o.bas[0] > 30 && o.bas[1] < o.bas[0] / 2 && Math.abs(o.tous[0]) < 3, o);
  await page.close();
});
