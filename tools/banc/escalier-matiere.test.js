'use strict';
// Micro-test (propriétaire 24/12 : « je ne peux pas sélectionner un escalier et lui mettre une texture sur l'éditeur ») : un escalier OSM se clique comme un chemin (cheminA), l'objet dessiné
// au-dessus prend le clic ; sa matière est lue dans SA surface OSM, réglée par GAME.look.ways[id] ; les marches restent visibles sur toutes les matières.
require('./lib.js').essai('escalier-matiere', async ({ ouvrir, ok }) => {
  const p = await ouvrir({ fileEtage: true, escaliers: true });
  const c = await p.evaluate(() => { const id = (x, z) => (cheminA(x, z, .2) || {}).id, E = Object.fromEntries(escOsm().map(e => [e.id, e]));
    return { file: id(-16, 8), chemin: id(-19.3, 8), sol: id(-35, 50), allee: id(-35, 53), dessus: id(5, 14), seul: id(-38, 50), rien: id(-38, 54), bout: id(-18.3, 8), esc: Object.keys(E), q: E.w170.q, t: E.w170.t }; });
  ok('escalier superposé à une allée de la file : l\'escalier prend le clic, l\'allée ailleurs', c.file === 'w170' && c.chemin === 'w162' && c.bout === 'w162', c);
  ok('escalier hors de la file : cliquable, même croisé au sol par une allée de rang supérieur', c.sol === 'w171' && c.seul === 'w171' && c.allee === 'w172' && !c.rien, c);
  ok('allée dessinée au-dessus de l\'escalier (passe sur la voie) : l\'allée prend le clic', c.dessus === 'w174', c);
  ok('escaliers décrits à l\'éditeur : identifiant, tags OSM, appartenance à la file', c.esc.length === 4 && c.q && c.t.surface === 'wood', c);
  const m = await p.evaluate(() => { cam.g = null; cam.follow = -1; cam.s = 40; strollers.length = 0; const out = {}, sol = id => { const e = STEPD.find(e => e.o.id === id); return solEsc(e.o, e.q); };
    // contraste des marches : luminosité moyenne en travers de l'escalier, le long de son axe
    const marches = (x0, x1, z) => { cam.x = (x0 + x1) / 2; cam.z = z; G.queue.length = 0; for (let i = 0; i < 2; i++) render(1 / 30); const L = [], k = cam.s * DPR, X = x => Math.round((x - cam.x) * k + VW / 2 * DPR), y = Math.round(VH / 2 * DPR - .3 * k), h = Math.round(.6 * k);
      for (let x = X(x0); x < X(x1); x++) { const d = ctx.getImageData(x, y, 1, h).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; L.push(s / h / 3); } return Math.round(Math.max(...L) - Math.min(...L)); };
    out.osm = [OSML.ways.w170.tex, sol('w170') === LK.qw.w170 && sol('w170') !== TEX.stone, sol('w171') === TEX.sand];
    out.c = {}; for (const t of ['concrete', 'asphalt', 'sand', 'pavers', 'deck']) { GM.look = { ways: { w170: { tex: t }, w171: { tex: t } } }; look(); out.c[t] = [marches(-17.5, -14.5, 8), marches(-39.5, -36.5, 50)]; }
    out.regle = sol('w171') === LK.qw.w171;
    GM.look = { queue: { tex: 'pavers' } }; look(); out.tous = [sol('w170') === LK.q, sol('w170') === LK.qw.w170, sol('w171') === TEX.sand];
    delete GM.look; look(); out.origine = [sol('w170') === LK.qw.w170, sol('w171') === TEX.sand]; return out; });
  ok('matière lue dans surface OSM (bois) ; sans tag : sol d\'origine', m.osm[0] === 'deck' && m.osm[1] && m.osm[2], m.osm);
  ok('réglage de l\'escalier appliqué à chaud', m.regle);
  ok('marches visibles pour chaque matière', Object.values(m.c).every(a => a.every(v => v > 15)), m.c);
  ok('réglage de toute la file : escalier de la file compris, les autres non', m.tous[0] && m.tous[1] && m.tous[2], m.tous);
  const u = await p.evaluate(() => { const px = () => { cam.x = -35; cam.z = 60; cam.s = 40; for (let i = 0; i < 60; i++) render(.05); const L = [], X = Math.round(VW / 2 * DPR), y = Math.round(VH / 2 * DPR);
      for (let i = 0; i < 40; i++) { const d = ctx.getImageData(X + i, y, 1, 1).data; L.push(d[0] - d[2]); } return L.reduce((a, b) => a + b) / L.length; };
    const clic = () => (cheminA(-38, 60, .2) || {}).id || null, a = clic(); G.hideSt = true; const bois = px(), b = clic(); GM.look = { ways: { w175: { tex: 'asphalt' } } }; const asph = px(); delete GM.look; G.hideSt = false; return { a, b, bois, asph }; });
  ok('escalier souterrain : caché il ne prend pas le clic ; gare masquée, cliquable et sa matière se voit', u.a !== 'w175' && u.b === 'w175' && u.bois - u.asph > 25, u);
  ok('retour à l\'origine', m.origine.every(Boolean), m.origine);
  await p.close();
});
