// Micro-test : attraction=* dessinées par type (propriétaire 04/12, engine/noyau/types-osm.js, table ATT_TYPES) : un dessin dédié par type connu, emprise OSM respectée (clip),
// alias, type inconnu = emprise à liseré, nœud = rien, height lue (ombre du mât), table extensible par une entrée. Option `attractions`. Capture : CAPTURE=<fichier.jpg> node tools/banc/attractions-types.test.js
require('./lib.js').essai('attractions-types', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ attractions: true }, { width: 1000, height: 560 });
  const r = await page.evaluate(() => { let clip = 0, st = 0; const cl = ctx.clip.bind(ctx), cs = ctx.stroke.bind(ctx); ctx.clip = (...x) => { clip++; return cl(...x); }; ctx.stroke = (...x) => { st++; return cs(...x); };
    render(1 / 30); ctx.clip = cl; ctx.stroke = cs;
    const A = LY.aire.filter(p => p.att), types = Object.keys(ATT_TYPES), inconnu = LY.aire.filter(p => !p.att);
    // chaque type dessiné seul dans un canevas : au moins un trait ou un remplissage, aucune erreur ; les dessins dépassent-ils le rectangle ? (clip = emprise)
    const seul = {}; for (const t of types) { const c = document.createElement('canvas').getContext('2d'); let n = 0; for (const m of ['fill', 'stroke', 'fillRect', 'strokeRect']) { const o = c[m].bind(c); c[m] = (...x) => { n++; return o(...x); }; }
      try { ATT_TYPES[t].draw(c, { hw: 10, hh: 8, r: 8, h: null }); seul[t] = n; } catch (e) { seul[t] = 'ERR ' + e.message; } }
    return { types, nAtt: A.length, inconnu: inconnu.length, seul, clip, st, att: LY.attO, g: A.map(p => ({ w: +p.att.g.hw.toFixed(1), h: +p.att.g.hh.toFixed(1), sc: p.sc, cl: p.cl })), alias: [attType('pirate_ship') === ATT_TYPES.swing_ship, attType('ferris_wheel') === ATT_TYPES.big_wheel, attType('bumper_boat') === ATT_TYPES.bumper_boats, attType('zzz')],
      node: LY.aire.filter(p => !p.att).map(p => p.pts.length), nodes: LY.aire.filter(p => p.pts && p.pts.length === 25).length, rc: LY.aire.filter(p => p.att && p.att.T === ATT_TYPES.roller_coaster).length, rcT: !!ATT_TYPES.roller_coaster }; });
  ok('table : 13 types dont carrousel, grande roue, tour de chute, bateau pirate, autos tamponneuses', r.types.length === 13 && ['carousel', 'big_wheel', 'drop_tower', 'swing_ship', 'bumper_car'].every(t => r.types.includes(t)), r.types);
  ok('chaque type a un dessin propre (traits ou remplissages, sans erreur)', r.types.every(t => typeof r.seul[t] === 'number' && r.seul[t] > 0), r.seul);
  ok('14 dessins : polygones de type connu (dont l\'alias pirate_ship) ; aucun nœud dessiné', r.nAtt === 14, r.nAtt);
  ok('emprise respectée : un clip par dessin', r.clip >= r.nAtt, [r.clip, r.nAtt]);
  ok('alias : pirate_ship, ferris_wheel, bumper_boat ; type inconnu : null', r.alias[0] && r.alias[1] && r.alias[2] && r.alias[3] === null, r.alias);
  ok('type inconnu (polygone) : emprise à liseré, sans dessin ; roller_coaster : même liseré, ni rail ni gare', r.inconnu === 2 && !r.rcT && r.rc === 0, [r.inconnu, r.rcT]);
  ok('nœud attraction=* (carrousel, inconnu, roller_coaster) : rien dessiné (pas de disque)', r.nodes === 0 && r.node.every(n => n > 3 || n === 5), [r.nodes, r.node]);
  ok('height 40 lue : une ombre de mât (tour de chute) ; les autres types sans height : aucune', r.att.length === 1 && r.att[0].h === 40, r.att);
  ok('rendu : des traits sont dessinés sans erreur de page', r.st > 100, r.st);
  if (process.env.CAPTURE) { await page.evaluate(() => { if (synOn) toggleSyn(); cam.x = 36; cam.z = 207; cam.s = 3.9; for (let i = 0; i < 40; i++) render(1 / 30); });
    await page.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 70 }); }
  await page.close();
});
