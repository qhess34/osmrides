// Micro-test : plateforme man_made=platform (propriétaire 3/12, OzIris) : plancher plein praticable (pas ajouré), ordre vertical comme les structures (niveauVoieSous, strAbove) ; sans objet OSM : rien.
require('./lib.js').essai('plateforme', async ({ ouvrir, ok }) => {
  let page = await ouvrir({});
  const a = await page.evaluate(() => { let n = 0; const f0 = drawPlancher; drawPlancher = o => { n++; return f0(o); }; render(1 / 30); drawPlancher = f0; return { n, pf: LY.str.filter(o => o.pf).length }; });
  ok('sans objet OSM : aucune plateforme lue ni dessinée', a.n === 0 && a.pf === 0, a);
  await page.close();
  page = await ouvrir({ plateforme: true });
  const r = await page.evaluate(() => { const seq = [], f0 = drawPlancher, a0 = appel; let objets = false; appel = (n, ...x) => { if (n === 'objets') objets = true; return a0(n, ...x); };
    drawPlancher = o => { seq.push([o.m, o.lv, objets ? 'dessus' : 'dessous']); return f0(o); };
    let strokes = 0, fills = 0; const cs = ctx.stroke.bind(ctx), cf = ctx.fill.bind(ctx); ctx.stroke = (...x) => { strokes++; return cs(...x); }; ctx.fill = (...x) => { fills++; return cf(...x); };
    render(1 / 30); drawPlancher = f0; appel = a0; ctx.stroke = cs; ctx.fill = cf;
    const pf = LY.str.filter(o => o.pf); return { seq, n: pf.length, plein: pf.every(o => !o.g), gp: pf.map(o => !!(o.gp && o.gp.W)), strokes, fills, vl: pf.map(o => fournit('niveauVoieSous', null, o.pts)) }; });
  ok('deux plateformes lues et dessinées', r.n === 2 && r.seq.length >= 2, r);
  ok('plancher plein : maille de caillebotis, pas de charpente de poutres (drawIPN)', r.plein && r.gp.every(Boolean) && r.fills >= 2, r);
  ok('level 0 sans voie dessous : sous les trains', r.seq.find(q => q[1] === 0)[2] === 'dessous', r.seq);
  ok('level 1 sous une voie de niveau 2 : sous le rail', r.vl[1] === 2 && r.seq.find(q => q[1] === 1)[2] === 'dessous', { vl: r.vl, seq: r.seq });
  await page.close();
});
