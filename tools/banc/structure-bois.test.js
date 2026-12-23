// Micro-test : structure en bois man_made=structure (propriétaire 1/12) : platelage (lames et solives), dessiné APRÈS le sol propre au type et sous le rail.
require('./lib.js').essai('structure-bois', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ structureBois: true, bois: true });
  const r = await page.evaluate(() => { const seq = [], a0 = appel, f0 = drawStruct; appel = (n, ...a) => { if (n === 'dessin' && a[0] === 'sol') seq.push('sol'); return a0(n, ...a); };
    drawStruct = o => { seq.push('struct'); return f0(o); };
    let styles = new Set(), strokes = 0; const cs = ctx.stroke.bind(ctx); ctx.stroke = (...x) => { strokes++; styles.add(ctx.strokeStyle); return cs(...x); };
    let terre = false; const c1 = ctx.stroke; ctx.stroke = (...x) => { if (ctx.strokeStyle === TEX.dirt && ctx.lineWidth > 5) terre = true; return c1(...x); };
    render(1 / 30); appel = a0; drawStruct = f0; ctx.stroke = cs;
    const o = LY.str.find(q => q.m === 'wood');
    return { seq, terre, geom: !!(o && o.gw && o.gw.W && o.gw.X), styles: styles.size, strokes, above: o ? strAbove(o) : null }; });
  ok('structure en bois lue et platelage calculé (lames et solives)', r.geom, r);
  ok('dessinée après le sol propre au type (terre battue)', r.seq.lastIndexOf('struct') > r.seq.indexOf('sol') && r.seq.includes('struct'), r.seq);
  ok('aucune bande de terre ajoutée sous la charpente (herbe d\'OSM gardée, propriétaire 23/12)', !r.terre, r);
  ok('niveau 0 : sous le rail', r.above === false, r);
  ok('plusieurs traits (pas un aplat)', r.styles >= 3 && r.strokes >= 10, { styles: r.styles, strokes: r.strokes });
  await page.close();
});
