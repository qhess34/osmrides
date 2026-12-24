// Micro-test : taille dessinée de l'axe (poteau-pivot) et des butoirs d'une barrière de file (propriétaire 24/12 : « beaucoup trop gros ») : pour chaque matière et à plusieurs zooms,
// dimensions réelles (poteau 12 cm au plus, pilier de pierre 25 cm au plus) sauf minimum en pixels, au plus 1,5 fois l'épaisseur du vantail, toujours au moins 1,4 px. CAPTURE=<png> : vue en pierre.
require('./lib.js').essai('barriere-poteaux', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ jeu: { version: 1, look: { rail: 'stone' }, barriers: { b1: { x: -8, z: 6, ang: 0, len: 2 } } } });
  const R = await page.evaluate(() => { const g = gateList()[0].g, s0 = cam.s, rail = GM.look.rail, out = [];
    for (const mat of ['metal', 'wood', 'stone']) { GM.look.rail = mat; look();
      for (const s of [4, 8, 14, 30, 60]) { cam.s = s; const q = [], tr = [], fr = ctx.fillRect, st = ctx.stroke;
        ctx.fillRect = (x, z, w, h) => q.push([x + w / 2, z + h / 2, Math.max(w, h)]); ctx.stroke = () => tr.push(ctx.lineWidth);
        try { leaf(g, 1); } finally { ctx.fillRect = fr; ctx.stroke = st; }
        const en = p => (q.find(c => Math.hypot(c[0] - p[0], c[1] - p[1]) < 1e-6) || [])[2];
        out.push({ mat, s, vantail: Math.max(...tr), axe: en(g.h), a: en(g.a), b: en(g.b) }); } }
    cam.s = s0; GM.look.rail = rail; look(); return out; });
  for (const mat of ['metal', 'wood', 'stone']) { const M = R.filter(r => r.mat === mat), max = mat === 'stone' ? .25 : .12, e = 1e-9;
    const tous = f => M.filter(r => ![r.axe, r.a, r.b].every(v => f(v, r)));
    let k = tous((v, r) => v <= Math.max(max, 2 / r.s) + e); ok(mat + ' : axe et butoirs à leur taille réelle (' + max + ' m au plus, ou 2 px)', !k.length, k);
    k = tous((v, r) => v <= 1.5 * r.vantail + e); ok(mat + ' : au plus 1,5 fois l\'épaisseur du vantail', !k.length, k);
    k = tous((v, r) => v * r.s >= 1.4); ok(mat + ' : visibles à tout zoom', !k.length, k);
    k = M.filter(r => !(r.a <= r.axe && r.a === r.b)); ok(mat + ' : butoirs égaux, pas plus gros que l\'axe', !k.length, k); }
  if (process.env.CAPTURE) { const u = await page.evaluate(() => { const g = gateList()[0].g; cam.x = g.h[0] + 1; cam.z = g.h[1]; cam.s = 60; render(0);
    const o = document.createElement('canvas'); o.width = 280; o.height = 200; // le vantail seul, au centre de la carte
    o.getContext('2d').drawImage(ctx.canvas, DPR * VW / 2 - 140, DPR * VH / 2 - 100, 280, 200, 0, 0, 280, 200); return o.toDataURL('image/png'); });
    require('fs').writeFileSync(process.env.CAPTURE, Buffer.from(u.split(',')[1], 'base64')); }
  await page.close();
});
