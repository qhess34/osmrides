// Micro-test : ordre vertical commun (propriétaire 27/11, 1/12 : « layer sert juste à savoir les positions verticales », docs/ref/decor.md) : rang (layer / level > 0)
// puis hauteur à rang égal, pour la voie, les voies voisines, les allées et l'eau ; sans aucun niveau, ordre d'avant. Options rangs / rangsSansTags du constructeur.
require('./lib.js').essai('rangs', async ({ ouvrir, ok }) => {
  // journal d'une image : tronçons de voie (rang, hauteur), surfaces de rang > 0 (id OSM), voies voisines (rang), repères « objets » et « quai »
  const journal = () => { const seq = [], e = EXTENSIONS.find(x => x.dessinObjet), d0 = e.dessinObjet, a0 = appel, s0 = ctx.stroke, S0 = Object.assign({}, SURF);
    const id = P => (OSM.feats.find(f => f.p === P) || {}).id, OP = new Map(OTHG.flatMap(g => g.ps.map(p => [p, g.r])));
    e.dessinObjet = (o, s) => { if (chunks.includes(o)) seq.push({ t: 'voie', r: o.r || 0, h: o.h }); return d0(o, s); };
    appel = (n, ...a) => { if (n === 'objets' || n === 'dessin' && a[0] === 'quai') seq.push({ t: n === 'objets' ? 'objets' : 'quai' }); return a0(n, ...a); };
    for (const k of Object.keys(SURF)) SURF[k] = q => { seq.push({ t: 'surf', id: id(q.pts || q) }); return S0[k](q); };
    ctx.stroke = function (...a) { const p = a[0]; if (p && OP.has(p) && !(seq.length && seq[seq.length - 1].t === 'oth' && seq[seq.length - 1].p === p)) seq.push({ t: 'oth', r: OP.get(p), p }); return s0.apply(this, a); };
    render(1 / 30); e.dessinObjet = d0; appel = a0; ctx.stroke = s0; Object.assign(SURF, S0);
    return { seq: seq.map(q => ({ t: q.t, r: q.r, h: q.h, id: q.id })), ups: UPS.map(u => ({ id: (OSM.feats.find(f => f.p === u.e.pts) || {}).id, r: u.r, it: u.it })) }; };
  const pos = (seq, f) => seq.map((q, i) => f(q) ? i : -1).filter(i => i >= 0);

  const page = await ouvrir({ rangs: true });
  await page.evaluate(() => { cam.x = 18; cam.z = 0; cam.s = 3; });
  const r = await page.evaluate(journal), S = r.seq;
  const v1 = pos(S, q => q.t === 'voie' && q.r === 1), v2 = pos(S, q => q.t === 'voie' && q.r === 2), obj = pos(S, q => q.t === 'objets')[0];
  const h1 = Math.max(...S.filter(q => q.t === 'voie' && q.r === 1).map(q => q.h)), h2 = Math.min(...S.filter(q => q.t === 'voie' && q.r === 2).map(q => q.h));
  ok('tronçons de niveau 1 (lift, jusqu\'à ' + h1.toFixed(1) + ' m) et 2 (retour, ' + h2.toFixed(1) + ' m) lus, hauteur de profil contraire', v1.length && v2.length && h1 > h2, { h1, h2 });
  ok('le rang décide : tout tronçon de niveau 2 dessiné après tout tronçon de niveau 1', Math.max(...v1) < Math.min(...v2), { v1, v2 });
  const a70 = pos(S, q => q.id === 'w70');
  ok('allée layer 2 sur le lift de niveau 1 : dans la liste triée (après la voie de niveau 1, avant celle de niveau 2)', r.ups.find(u => u.id === 'w70').it && a70.length === 1 && a70[0] > Math.max(...v1) && a70[0] < Math.min(...v2), { a70, ups: r.ups });
  const c71 = pos(S, q => q.id === 'w71')[0], a72 = pos(S, q => q.id === 'w72')[0];
  ok('canal layer 1 sous l\'allée layer 2 (passe au sol, rang par rang, avant la voie)', c71 >= 0 && a72 > c71 && a72 < obj && !r.ups.find(u => u.id === 'w71').it, { c71, a72, obj });
  ok('allée sans niveau : passe au sol d\'avant (pas une surface de rang > 0)', !r.ups.some(u => u.id === 'w73'), r.ups);
  const o1 = pos(S, q => q.t === 'oth' && q.r === 1), o0 = pos(S, q => q.t === 'oth' && q.r === 0);
  ok('voie voisine layer 1 au-dessus du lift de niveau 1 (rang égal : place d\'avant, après la voie), sous le retour de niveau 2', o1.length === 1 && o1[0] > Math.max(...v1) && o1[0] < Math.min(...v2), { o1 });
  ok('voie voisine sans niveau sous le circuit de niveau 1 et 2', o0.length === 1 && o0[0] < Math.min(...v1), { o0 });
  ok('wagons : rang du tronçon qu\'ils recouvrent', await page.evaluate(() => { const it = []; appel('objets', it, 0, () => true); return it.filter(o => o.t).every(o => typeof o.r === 'number'); }));
  await page.close();

  // sans aucun niveau : ordre d'avant (tri par hauteur seule, voies voisines après la voie et les personnes du quai, aucune surface déplacée)
  const p0 = await ouvrir({ rangsSansTags: true });
  await p0.evaluate(() => { cam.x = 18; cam.z = 0; cam.s = 3; });
  const z = await p0.evaluate(journal), Z = z.seq, hs = Z.filter(q => q.t === 'voie').map(q => q.h);
  ok('sans tag : aucune surface de rang > 0, tous les rangs à 0', !z.ups.length && Z.filter(q => q.t === 'voie').every(q => !q.r), z.ups);
  ok('sans tag : voie triée par hauteur seule', hs.every((h, i) => !i || h >= hs[i - 1]), hs);
  const q0 = pos(Z, q => q.t === 'quai')[0], oz = pos(Z, q => q.t === 'oth');
  ok('sans tag : voies voisines dessinées après la voie et les personnes du quai (place d\'avant)', oz.length > 0 && oz[0] > q0, { oz, q0 });
  if (process.env.CAPTURE) { await p0.close(); const pc = await ouvrir({ rangs: true }, { width: 420, height: 300 });
    await pc.evaluate(() => { if (synOn) toggleSyn(); cam.follow = -1; cam.g = null; cam.x = 16; cam.z = 32; cam.s = 9; render(1 / 30); }); await pc.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 70 }); await pc.close(); }
  else await p0.close();
});
