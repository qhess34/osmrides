'use strict';
// Micro-test (propriétaire 31/12, « des garde-corps qui traversent le chemin », « améliore la texture bois », couleur réglable ; paliers décalés de leurs escaliers ; niveaux du dessous invisibles).
require('./lib.js').essai('garde-corps-matiere', async ({ ouvrir, ok }) => {
  let p = await ouvrir({ fileEtages: 1 });
  const r = await p.evaluate(() => {
    const o = {}, X = QUP.flatMap(u => u.B.filter(b => b[4] != null).map(b => { const e = STAIRS.find(s => [s.p[0], s.p[s.p.length - 1]].some(m => Math.hypot(m[0] - b[0], m[1] - b[1]) < .3)), l = Math.hypot(e.p[0][0] - e.p[e.p.length - 1][0], e.p[0][1] - e.p[e.p.length - 1][1]); return b[5] <= l * .6 + 1e-6 && b[5] <= b[2] / 2 + 1e-6; }));
    o.bouts = X.length > 0 && X.every(Boolean);
    // image : le garde-corps longe la file et ne la traverse pas, quelle que soit la matière
    cam.g = null; cam.follow = -1; cam.s = 40; strollers.length = 0; G.queue.length = 0;
    const q = QWS.filter(q => !q.ug && !q.cv && q.side !== 2 && !(q.wid || '').startsWith('marches') && Math.abs(q.tx) + Math.abs(q.tz) < 1.01 && !QUP.some(u => u.ids.has(q.wid)))[4], px = (x, z) => { const k = cam.s * DPR, d = ctx.getImageData(Math.round((x - cam.x) * k + VW / 2 * DPR), Math.round((z - cam.z) * k + VH / 2 * DPR), 1, 1).data; return d[0] + d[1] + d[2]; };
    for (const m of ['metal', 'wood', 'stone']) { GM.look = { rail: m, queue: { tex: 'concrete' } }; look(); cam.x = q.x; cam.z = q.z; for (let i = 0; i < 2; i++) render(1 / 30); let a = 0; for (let i = -10; i <= 10; i++) a += px(q.x + q.tx * i / 20, q.z + q.tz * i / 20) / 21; let b = 0; for (let i = -10; i <= 10; i++) b += px(q.x + q.tx * i / 20 - q.tz * (q.w / 2 + .05), q.z + q.tz * i / 20 + q.tx * (q.w / 2 + .05)) / 21; o[m] = [Math.round(a), Math.round(b)]; }
    GM.look = { rail: 'wood', railCol: '#4f6b4a' }; look(); o.teinte = LK.rail.c === '#4f6b4a' && LK.rail.grain === 1 && LK.rail.post !== RAILM.wood.post; GM.look = { railCol: '#4f6b4a' }; look(); o.metal2 = LK.rail.c === '#4f6b4a' && !LK.rail.grain; delete GM.look; look(); o.origine = LK.rail === RAILM.metal; return o; });
  ok('bout de chemin en étage : jamais plus long que l\'escalier qui le recouvre (barre en travers)', r.bouts, r);
  ok('métal, bois, pierre : garde-corps au bord, sol dégagé au milieu', ['metal', 'wood', 'stone'].every(m => r[m][0] - r[m][1] > 25), r);
  ok('teinte des garde-corps : toutes matières, retour à l\'origine', r.teinte && r.metal2 && r.origine, r);
  await p.close();
  // palier entre deux escaliers légèrement de biais : son bout suit le flanc extérieur de chacun
  const f = (id, a, b) => ({ k: 'highway=footway', n: null, c: 0, p: [a, b], id, v: 1, lv: 1, t: { highway: 'footway', layer: '1', width: '1.6' } });
  p = await ouvrir({ paliers: 1, objets: [f('w990', [40, 60], [46, 60.4]), { k: 'highway=footway', n: null, c: 0, cv: 1, p: [[-24, 40], [-24, 46]], id: 'w991', v: 1, t: { highway: 'footway', tunnel: 'yes' } }] });
  ok('couloir couvert au bout d\'un escalier : dessiné comme un palier', await p.evaluate(() => { const c = COVD.find(c => c.id === 'w991'); return !!c && !!c.dalle && !!c.gc; }));
  const g = await p.evaluate(() => { const e = LY.foot.find(q => q.id === 'w990'); if (!e) return null; const E = [{ p: [[40, 60], [39.2, 65]], w: 1.4 }, { p: [[46, 60.4], [45.6, 65]], w: 1 }]; e.fw = 1.6;
    const add = Path2D.prototype.lineTo, P = []; Path2D.prototype.lineTo = function (x, z) { P.push([x, z]); return add.call(this, x, z); }; const mv = Path2D.prototype.moveTo; Path2D.prototype.moveTo = function (x, z) { P.push([x, z]); return mv.call(this, x, z); };
    try { palierGeom(e, E); } finally { Path2D.prototype.lineTo = add; Path2D.prototype.moveTo = mv; }
    const flanc = o => { const [a, b] = o.p, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return P.slice(0, 4).map(q => Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / l).filter(d => Math.abs(d - o.w / 2) < .01).length; };
    return E.map(flanc); });
  ok('palier : les deux coins de chaque bout sont sur le flanc extérieur de l\'escalier', g && g[0] === 2 && g[1] === 2, g);
  await p.close();
  // trapèze (« escalier 1 m / chemin 2 m ») : le chemin de 2 m se resserre vers l'escalier de 1 m ; un chemin sans largeur entre 2 m et 1 m passe de l'une à l'autre
  p = await ouvrir({ fileEtages: 1 }, { draft: { look: { ways: { w190: { w: 2 }, w191: { w: 1 }, w192: { w: 2 } } } } });
  const t = await p.evaluate(() => { const D = QWS.map((q, i) => i && QWS[i - 1].pi === q.pi ? Math.abs(q.w - QWS[i - 1].w) / Math.max(.05, ecartFile(q, QWS[i - 1])) : 0), W = [...new Set(QWS.map(q => +q.w.toFixed(1)))];
    const S = [2, null, null, null, null, 1].map((w, i) => ({ x: i, z: 0, pi: 0, wid: 'w1', w: w || 1, ow: w || 0 })); trapezes(S);
    const f = { pts: [[0, 0], [10, 0]] }, esc = { p: [[10, 0], [14, 0]], w: 1 }; STAIRS.push(esc); const [R, N] = trapAllee(f, f.pts, 3); STAIRS.pop();
    return { pente: Math.max(...D), min: Math.min(...W), max: Math.max(...W), entre: W.length, seul: S.map(q => +q.w.toFixed(1)).join(), reste: R[R.length - 1][0], bouts: N.length, fin: Math.min(...N.map(n => n[4])) }; });
  ok('trapèze : aucune marche de largeur, de 2 m à 1 m', t.pente < .75 && t.min === 1 && t.max === 2 && t.entre > 3, t);
  ok('chemin sans largeur entre deux largeurs : interpolé', t.seul === '2,1.8,1.6,1.4,1.2,1', t);
  ok('allée vers un escalier plus étroit : resserrée au bout', t.reste < 8 && t.bouts > 5 && t.fin < 1.2, t);
  await p.close();
  // niveaux : gare au niveau 2, masquée quand on n'affiche que le niveau 0 -> couloirs couverts montrés, plancher retiré
  p = await ouvrir({ escaliers: true });
  const n = await p.evaluate(() => { const v = fournit('niveauGare', 0); for (let i = 0; i < 80; i++) render(.05); const a = hideA; NIVM.add(v); for (let i = 0; i < 80; i++) render(.05); const b = hideA; NIVM.clear(); for (let i = 0; i < 80; i++) render(.05); return { a, b, c: hideA, cache: G.hideSt }; });
  ok('niveau de la gare masqué : ce qui est dessous se voit ; remontré : caché de nouveau', n.a > .95 && n.b === 0 && n.c > .95 && !n.cache, n);
  await p.close();
});
