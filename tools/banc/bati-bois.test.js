// Micro-test : bâtiment en bois plat level=1 (05/12, Goudurix way 1585388393 : {building=yes, level=1, roof:shape=flat, roof:material=wood}) : toit bois (matOf), rang = level (ordre vertical seulement),
// et un bâtiment dont le toit s'efface (SITE.fade, abri) a un sol (b.fl : béton sourd ESTIMÉ, ou floor:material / surface) : toit effacé, jamais l'herbe dans son emprise ; non effaçable : pas de sol. Option `batBois`.
require('./lib.js').essai('bati-bois', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ batBois: true }, { width: 720, height: 420 });
  const r = await page.evaluate(() => { const g = id => { const f = OSM.feats.find(f => f.id === id), m = f.p.reduce((a, q) => [a[0] + q[0] / f.p.length, a[1] + q[1] / f.p.length], [0, 0]); return LY.bld.find(b => Math.abs(b.m[0] - m[0]) < .01 && Math.abs(b.m[1] - m[1]) < .01); };
    const a = g('w120'), c = g('w121'), o = { a: { rc: a.rc, r: a.r, fl: a.fl || null, fade: !!a.fade }, c: { rc: c.rc, r: c.r, fl: c.fl || null, fade: !!c.fade } };
    const px = (x, z, sc) => { cam.x = x; cam.z = z; cam.s = sc || 8; for (let i = 0; i < 40; i++) render(1 / 30); const d = ctx.getImageData(Math.round(DPR * VW / 2), Math.round(DPR * VH / 2), 1, 1).data; return [d[0], d[1], d[2]]; };
    G.roofOff = false; roofA = 1; o.toitFerme = px(-54, 149); const q = a.bd, ee = [-q.d[1], q.d[0]], pb = (t, v) => px(q.c[0] + q.d[0] * t + ee[0] * v, q.c[1] + q.d[1] * t + ee[1] * v, 7); o.bandeA = pb(-q.hl + .5, 0); o.bandeB = pb(-q.hl + 1.5, 0); o.bandeC = pb(-q.hl + 2.5, 0); o.bandeAv = pb(-q.hl + .5, 2.5); o.bandeBv = pb(-q.hl + 1.5, -2.5); o.dLong = Math.abs(q.d[0]) > .99 && q.hl > q.hw; o.bd = !!a.bd && a.bd.cols; o.bdC = !!c.bd;
    const gr = g('w122'); o.gare = { st: !!gr.st, pans: gr.rf && gr.rf.pans.length, cols: gr.bd && gr.bd.cols.length, toile: !!gr.toile, rc: gr.rc };
    const dir = gr.bd.d, e = [-dir[1], dir[0]], ps = (t, v) => px(gr.bd.c[0] + dir[0] * t + e[0] * v, gr.bd.c[1] + dir[1] * t + e[1] * v, 3); o.gA = ps(-gr.bd.hl + .5, 2); o.gB = ps(-gr.bd.hl + 1.5, 2); o.gC = ps(-gr.bd.hl + 2.5, 2); o.gAv = ps(-gr.bd.hl + .5, 3.5); o.gBv = ps(-gr.bd.hl + 1.5, 3.5); o.gLong = Math.abs(dir[0]) > .99 && gr.bd.hl > gr.bd.hw;
    G.roofOff = true; o.toitEffaceA = px(-54, 149); o.toitEffaceC = px(-38, 149); o.herbe = px(-30, 160); return o; });
  const vert = p => p[1] > p[0] + 8 && p[1] > p[2] + 8; // dominante verte = gazon
  ok('toit bois plat : teinte matOf(wood) #7a6248 (w121 ; w120 a roof:colour), rang = level 1', r.c.rc === '#7a6248' && r.a.r === 1, r);
  ok('toit fermé : pas de vert', !vert(r.toitFerme), r.toitFerme);
  ok('roof:colour=white;red : bandes alternées blanc / rouge / blanc le long de la longueur, chaque bande traversant toute la largeur (perpendiculaires à la longueur) ; couleur unique ou absente : pas de bandes', r.bd && r.bd.length === 2 && r.bandeA[1] > 180 && r.bandeB[1] < 130 && r.bandeB[0] > 150 && r.bandeC[1] > 180 && r.bandeAv[1] > r.bandeBv[1] + 40 && r.dLong && !r.bdC, r);
  ok('toit de gare (building=roof, gabled, fabric, white;red) : pans lus, bandes blanc / rouge perpendiculaires au faîtage (alternent le long de la longueur, constantes en travers), toile sans texture, roof:colour multiple lu par colsOf', r.gare.st && r.gare.pans > 0 && r.gare.cols === 2 && r.gare.toile && r.gA[1] > r.gB[1] + 40 && r.gC[1] > r.gB[1] + 40 && r.gAv[1] > r.gBv[1] + 40 && r.gLong, r);
  ok('bâtiment effaçable : sol béton sourd ESTIMÉ ; toit effacé : pas d\'herbe dans l\'emprise', r.a.fade && r.a.fl === '#8b8c88' && !vert(r.toitEffaceA), r);
  ok('contrôle : l\'herbe du terrain est bien verte', vert(r.herbe), r.herbe);
  ok('bâtiment non effaçable : sol béton (règle de tout bâtiment) jamais visible, son toit reste opaque : pas de vert', !r.c.fade && r.c.fl === '#8b8c88' && !vert(r.toitEffaceC), r);
  await page.close();
});
