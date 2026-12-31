// Micro-test (propriétaire 10/12 : « dès que je modifie un frein, ça régénère les textures, c'est lourd ») : motifs de texture générés une seule fois par page (cache, carte.js motif,
// compteur TEX.__gen) ; moteurs ou freins d'une zone de freinage changés par applyGame : à chaud (ligne du pupitre refaite, roues de propulsion, BDRV), sans reconstruction ni texture régénérée.
require('./lib.js').essai('frein-chaud', async ({ ouvrir, ok }) => {
  const p = await ouvrir({ freins: true });
  const c = await p.evaluate(() => { const g0 = TEX.__gen, a = floorTex('sand', '#c6b48f', 0, false); for (const k of Object.keys(FLOORC)) delete FLOORC[k];
    const g1 = TEX.__gen; floorTex('sand', '#c6b48f', 0, false); floorTex('sand', '#c6b48f', 30, false); texture(256, '204,190,160', 8, [['rgba(170,154,124,.2)', 50, 4, 18], ['rgba(228,218,194,.25)', 50, 4, 16]]);
    return { g0, g1, g2: TEX.__gen, ok: !!a }; });
  ok('motifs générés une seule fois par page (même paramètres : repris du cache, rotation comprise)', c.g0 > 5 && c.g1 >= c.g0 && c.g2 === c.g1 && c.ok, c);
  const r = await p.evaluate(() => { const g = TEX.__gen, n = JSON.parse(JSON.stringify(GM)); n.site = Object.assign({}, n.site, { zones: { B1: { drive: false }, [ZF]: { brake: false } } });
    const res = applyGame(n), B = BZ.find(o => o.id === 'B1'), Z = ZONES.find(z => z.id === 'B1'), F = ZONES.find(z => z.id === ZF);
    return { res, g: TEX.__gen === g, bd: BDRV[0], zd: !!Z.drive, av: /moteurs/.test(document.getElementById('zB1_f').title), frk: /freins/.test(document.getElementById('z' + ZF + '_k').title), fb: !!F.brake, ty: (B.us || []).some(u => u.ty), n: (B.us || []).length,
      r2: applyGame(JSON.parse(JSON.stringify(Object.assign({}, GM, { site: Object.assign({}, GM.site, { zones: { B1: { drive: true } } }) })))), av2: /moteurs/.test(document.getElementById('zB1_f').title), ty2: (B.us || []).some(u => u.ty) }; });
  ok('moteurs et freins d\'une zone changés : appliqués à chaud, aucune reconstruction, aucune texture régénérée', r.res.reconstruire.length === 0 && r.res.chaud.includes('site.zones') && r.g, r);
  ok('le jeu reflète le changement (moteur, infobulles du pupitre sans moteurs ni freins, roues de propulsion retirées), puis rétabli', !r.bd && !r.zd && !r.av && !r.frk && !r.fb && r.n > 2 && !r.ty && r.r2.reconstruire.length === 0 && r.av2 && r.ty2, r);
  await p.close();
});
