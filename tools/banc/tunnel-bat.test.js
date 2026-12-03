// Micro-test : galerie (tunnel de voie layer>0, OSM.tunnels 'roof') seulement hors bâtiment et hors rocher / relation (propriétaire 03/12) :
// sous un bâtiment OSM ou un rocher la couverture est l'objet lui-même (under 'bld' / 'rock') et drawTunnel ne dessine RIEN (ni galerie, ni portails, ni ombres d'ouverture) ;
// hors bâtiment et hors rocher la galerie 'roof' est dessinée.
require('./lib.js').essai('tunnel-bat', async ({ ouvrir, ok }) => {
  const lire = async opt => { const page = await ouvrir(Object.assign({ tunnelVoie: [[40, 50, 'roof']] }, opt));
    const r = await page.evaluate(() => { render(1 / 30); let n = 0; const f0 = ctx.fill.bind(ctx), s0 = ctx.stroke.bind(ctx);
      ctx.fill = (...a) => { n++; return f0(...a); }; ctx.stroke = (...a) => { n++; return s0(...a); };
      for (const t of TUN) drawTunnel(t); ctx.fill = f0; ctx.stroke = s0; return { under: TUN.map(t => t.under), traits: n }; }); await page.close(); return r; };
  const dehors = await lire({}), dessous = await lire({ batTunnel: true }), rocher = await lire({ rocherTunnel: true });
  ok('hors bâtiment : galerie roof dessinée', dehors.under.includes('roof') && dehors.traits > 0, dehors);
  ok('sous un bâtiment OSM : couverture = le bâtiment, rien dessiné', dessous.under.includes('bld') && !dessous.under.includes('roof') && dessous.traits === 0, dessous);
  ok('sous un rocher : couverture = le rocher, ni galerie ni portails', rocher.under.includes('rock') && rocher.traits === 0, rocher);
  // le rocher est dessiné AU-DESSUS des voies en tunnel qu'il couvre (même si elles ont un rang de niveau OSM positif)
  const page = await ouvrir({ tunnelVoie: [[40, 50, 'roof']], rocherTunnel: true, niveauCircuit: 1 });
  const R = await page.evaluate(() => { render(1 / 30); return { rk: ROCKS.map(r => r.rk) }; }); await page.close();
  ok('rocher au-dessus des voies en tunnel : son rang égale celui du circuit (niveau 1)', R.rk.length >= 1 && R.rk.every(k => k === 1), R);
});
