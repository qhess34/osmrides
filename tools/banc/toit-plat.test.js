'use strict';
/* Toit plat ou sans forme : aucun relief sur les bords (propriétaire 30/12 ; textures.js dessineToit) : rive au nord-ouest et rive au sud-est de la même teinte que le milieu. */
require('./lib.js').essai('toit-plat', async ({ ouvrir, ok }) => {
  const p = await ouvrir({}, { width: 640, height: 480 });
  const r = await p.evaluate(() => { const P = [[-10, -8], [10, -8], [10, 8], [-10, 8], [-10, -8]], lit = new Path2D('M-10 8L-10 -8L10 -8'), dark = new Path2D('M10 -8L10 8L-10 8');
    const essai = shape => { const b = { p: mkPath(P, true), pts: P, m: [0, 0], lit, dark, col: '#8a8f96', rf: shape ? roofGeom(P, { t: { 'roof:shape': shape } }) : null };
      cam.x = 0; cam.z = 0; cam.s = 20; render(0); const e = DPR * cam.s; ctx.save(); ctx.setTransform(e, 0, 0, e, cv.width / 2, cv.height / 2); dessineToit(b, b.col, 1); ctx.restore();
      const moy = (x, z, w, h) => { const d = ctx.getImageData(Math.round(cv.width / 2 + x * e), Math.round(cv.height / 2 + z * e), Math.round(w * e), Math.round(h * e)).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return +(s / d.length * 4 / 3).toFixed(1); };
      return { no: moy(-9.7, -5, .8, 10), se: moy(8.9, -5, .8, 10), milieu: moy(-3, -5, 6, 10) }; };
    return { plat: essai('flat'), sansForme: essai(null) }; });
  for (const k of ['plat', 'sansForme']) ok(k + ' : bords de la teinte du milieu', Math.abs(r[k].no - r[k].milieu) < 9 && Math.abs(r[k].se - r[k].milieu) < 9 && r[k].milieu > 100, r[k]);
  await p.close();
});
