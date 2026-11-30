// Micro-test : toits OSM (roof:shape et clés associées, engine/noyau/carte.js roofGeom, docs/ref/decor.md « Toits lus dans OSM ») sur un bâtiment 16 x 10 m par valeur ; géométrie
// (nombre de pans, hauteur de faîtage, orientation, direction du skillion, matériau), repli plat des valeurs inconnues, rendu sans erreur de page.
// Capture facultative : CAPTURE=<fichier.jpg> node tools/banc/toits.test.js
require('./lib.js').essai('toits', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ toits: true }, { width: 1000, height: 460 });
  const r = await page.evaluate(() => { const o = {}, fs = OSM.feats.filter(f => /^w1\d$/.test(f.id) || /^w2\d$/.test(f.id));
    for (const f of fs) { const g = roofGeom(f.p, f), R = g && g.ridge; o[f.id] = { sh: f.t['roof:shape'], g: g && g.shape, n: g && g.pans.length, rh: g && g.rh, d: g && g.d.map(v => +v.toFixed(2)), hl: g && g.hl, hw: g && g.hw,
      L: R ? Math.hypot(R[1][0] - R[0][0], R[1][1] - R[0][1]) : null, nl: g && g.lines.length, nd: g && g.pans[0] && g.pans[0].n.map(v => +v.toFixed(2)), rc: colOf(tagOf(f, 'roof:colour')) || matOf(tagOf(f, 'roof:material')), bad: g && g.pans.some(p => p.P.some(q => !isFinite(q[0] + q[1])) || !isFinite(p.sl)) }; }
    const rf = LY.bld.filter(b => b.rf).length; for (let i = 0; i < 3; i++) render(1 / 30); return { o, rf, nb: LY.bld.length }; });
  const o = r.o, n = id => o['w' + id];
  const att = { flat: 0, skillion: 1, gabled: 2, 'half-hipped': 4, hipped: 4, pyramidal: 4, gambrel: 4, mansard: 5, saltbox: 2, dome: 48, round: 8, onion: 72, cone: 12 };
  const bad = Object.keys(att).filter((s, i) => n(10 + i).g !== s || n(10 + i).n !== att[s] || n(10 + i).bad);
  ok('une forme par roof:shape : nom et nombre de pans attendus, aucun point non fini', bad.length === 0, bad.map((s, i) => n(10 + Object.keys(att).indexOf(s))));
  ok('quadruple_saltbox (non prise en charge) et valeur inconnue : toit plat, sans pan', n(23).g === 'flat' && n(23).n === 0 && n(24).g === 'flat' && n(24).n === 0, [n(23), n(24)]);
  ok('hauteur de toit = roof:height (3) pour les formes à faîtage ; faîtage along = est-ouest, longueur : gabled 16, hipped 6 (= longueur - largeur), pyramidal sans faîtage',
    [12, 14, 16, 18, 20].every(i => n(i).rh === 3) && Math.abs(n(12).d[0]) > .99 && Math.abs(n(12).L - 16) < .1 && Math.abs(n(14).L - 6) < .1 && n(15).L < .01, [n(12), n(14), n(15)]);
  ok('roof:orientation=across : faîtage nord-sud ; roof:angle 40 sans roof:height : hauteur = demi-largeur × tan(40°) (ESTIMÉ sinon 30°)', Math.abs(n(25).d[1]) > .99 && Math.abs(n(25).rh - n(25).hw * Math.tan(40 * Math.PI / 180)) < .01, n(25));
  ok('skillion : direction 90 = pente descendant vers l\'est, N = vers le nord ; sans direction : perpendiculaire au faîtage', n(26).nd[0] > .99 && n(27).nd[1] < -.99 && Math.abs(n(11).nd[1]) > .99, [n(26), n(27), n(11)]);
  ok('roof:levels 1 sans roof:height : 2,5 m ESTIMÉ ; sans rien : pente 30° ESTIMÉE (hipped : hw × tan 30°)', n(27).rh === 2.5 && Math.abs(n(28).rh - 5 * Math.tan(Math.PI / 6)) < .01, [n(27), n(28)]);
  ok('couleur : roof:material metal / slate = teinte sourde, roof:colour prioritaire, matériau inconnu = null', n(26).rc === '#7d8489' && n(28).rc === '#5d6066' && n(27).rc === '#7a5a44' && n(29).rc === null, [n(26).rc, n(28).rc, n(27).rc, n(29).rc]);
  ok('calque : une géométrie de toit par bâtiment OSM à roof:shape (20), rendu sans erreur', r.rf === 20 && r.nb === 20, { rf: r.rf, nb: r.nb });
  if (process.env.CAPTURE) { await page.evaluate(() => { if (synOn) toggleSyn(); cam.x = 108; cam.z = 62; cam.s = 3.3; G.roofOff = false; for (let i = 0; i < 40; i++) render(1 / 30); });
    await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 70 }); }
  await page.close();
});
