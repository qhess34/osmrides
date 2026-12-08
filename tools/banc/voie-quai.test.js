// Micro-test : voie au-dessus d'un quai (propriétaire 08/12) : la portion de voie qui recouvre le quai se fond au zoom (1 sous VOIE_ZOOM0 = 9 px/m, VOIE_ALPHA = 0,35 à ROOF_ZOOM = 14),
// seulement si elle est de rang supérieur (ou plus haute) que la voie de la gare ; la voie de la gare et la voie ailleurs gardent leur opacité ; seule la portion dans la zone est atténuée.
require('./lib.js').essai('voie-quai', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ quai: true });
  const r = await page.evaluate(() => {
    const Q = quaiZone().box, r0 = rkAt(S_ST), sur = { x0: Q[0] + 1, x1: Q[0] + 3, z0: Q[2] + 1, z1: Q[2] + 3, r: r0 + 1, h: ST_Y + 6 }, out = {};
    const alpha = (o, s) => +voieAlpha(o, s).toFixed(3);
    out.faible = alpha(sur, 5); out.z9 = alpha(sur, 9); out.mi = alpha(sur, 11.5); out.fort = alpha(sur, ROOF_ZOOM); out.tresFort = alpha(sur, 40);
    out.gare = alpha(Object.assign({}, sur, { r: r0, h: ST_Y }), 14); out.hautMemeRang = alpha(Object.assign({}, sur, { r: r0, h: ST_Y + 6 }), 14);
    out.ailleurs = alpha(Object.assign({}, sur, { x0: Q[1] + 20, x1: Q[1] + 22 }), 14);
    // dessin réel : le tronçon de la gare relevé d'un rang (voie qui passe au-dessus) : traits à pleine opacité hors zone, atténués dans la zone
    const o = chunks.find(c => c.x1 >= Q[0] && c.x0 <= Q[1] && c.z1 >= Q[2] && c.z0 <= Q[3] && c.deck), ans = (s) => { const v = []; const st = ctx.stroke; ctx.stroke = function (p) { if (p === o.deck) v.push(+ctx.globalAlpha.toFixed(2)); return st.apply(this, arguments); }; cam.x = (Q[0] + Q[1]) / 2; cam.z = (Q[2] + Q[3]) / 2; cam.s = s; render(1 / 30); ctx.stroke = st; return v; };
    const r1 = o.r, h1 = o.h; o.r = r0 + 1; o.h = ST_Y + 6; out.tracesFaible = ans(5); out.tracesFort = ans(ROOF_ZOOM); o.r = r1; o.h = h1; out.tracesGare = ans(ROOF_ZOOM);
    return out;
  });
  ok('zoom faible : opacité 1', r.faible === 1 && r.z9 === 1, r);
  ok('zoom fort (ROOF_ZOOM) : opacité VOIE_ALPHA 0,35, progressive entre les deux', r.fort === .35 && r.mi > .35 && r.mi < 1 && r.tresFort === .35, r);
  ok('voie de la gare (même rang, même hauteur) : inchangée', r.gare === 1, r);
  ok('même rang mais voie plus haute que la gare : atténuée', r.hautMemeRang === .35, r);
  ok('voie ailleurs (hors du quai) : inchangée', r.ailleurs === 1, r);
  ok('dessin réel : zoom faible une seule passe opaque', JSON.stringify(r.tracesFaible.filter((v, i, a) => a.indexOf(v) === i)) === '[1]', r);
  ok('dessin réel : zoom fort deux passes, hors zone opaque et dans la zone 0,35', r.tracesFort.includes(1) && r.tracesFort.includes(.35), r);
  ok('dessin réel : voie de la gare, jamais atténuée', !r.tracesGare.includes(.35), r);
  await page.close();
});
