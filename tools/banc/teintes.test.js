'use strict';
// Micro-test (propriétaire 30/12 : « il faudrait clarifier les couleurs des chemins vs textures ») : une teinte réglée sans matière garde la matière lue dans OSM ; béton seulement sans surface connue ;
// solEtat (éditeur) dit ce qui est dessiné et d'où cela vient. Sans réglage, rien ne change.
require('./lib.js').essai('teintes', async ({ ouvrir, ok }) => {
  const p = await ouvrir({ teintes: true });
  const r = await p.evaluate(() => { const I = ['w221', 'w222', 'w223', 'w224', 'w225', 'w226'], C = '#7a5c40', out = {}, pose = L => { if (L) GM.look = L; else delete GM.look; look(); };
    const etat = () => Object.fromEntries(I.map(i => { const e = solEtat(i); return [i, [e.m || e.s, e.src, e.c, e.csrc, e.h].join()]; }));
    pose(); out.sans = I.map(i => LK.qw[i] === undefined ? 0 : LK.qw[i] === floorTex('asphalt', FLOOR_DEF.asphalt, 0, false) ? 'asphalt' : 1).join(); out.e0 = etat();
    pose({ ways: Object.fromEntries(I.map(i => [i, { col: C }])) }); const T = t => floorTex(t, C, 0, false);
    out.teinte = I.map(i => LK.qw[i] === C ? 'aplat' : LK.qw[i] === T('asphalt') ? 'asphalt' : LK.qw[i] === T('concrete') ? 'concrete' : '?').join(); out.e1 = etat();
    pose({ ways: { w222: { col: C, tex: 'pavers' } } }); out.deux = LK.qw.w222 === T('pavers'); out.e2 = etat().w222; const o = solEtat('w222', true); out.orig = [o.m || o.s, o.src, o.c].join();
    pose({ plat: { col: C } }); const q = solEtat('plat'); out.quai = [q.m, q.src, q.c, q.csrc, LK.pf].join(); pose(); render(1 / 30); return out; });
  ok('sans réglage : sols d\'origine', r.sans === 'asphalt,0,0,0,0,0', r.sans);
  ok('sans réglage : matière lue dans OSM ou ESTIMÉE', r.e0.w221 === 'asphalt,osm,,,#6f7175' && r.e0.w222 === 'gravel,osm,,,#a39b8a' && r.e0.w223 === 'sand,moteur,,,#ccbea0' && r.e0.w224.startsWith('asphalt,osm') && r.e0.w225.startsWith('neutre,moteur') && r.e0.w226 === 'gravel,osm,,,#a39b8a', r.e0);
  ok('teinte seule : matière OSM gardée (texture, sinon aplat), béton sans surface connue', r.teinte === 'asphalt,aplat,concrete,asphalt,concrete,aplat', r.teinte);
  ok('teinte seule : état annoncé = ce qui est dessiné', r.e1.w221 === 'asphalt,osm,#7a5c40,editeur,#7a5c40' && r.e1.w222.startsWith('gravel,osm,#7a5c40') && r.e1.w223.startsWith('concrete,moteur,#7a5c40'), r.e1);
  ok('matière et teinte réglées ; origine = OSM', r.deux && r.e2 === 'pavers,editeur,#7a5c40,editeur,#7a5c40' && r.orig === 'gravel,osm,', r);
  ok('quai : teinte seule sur le béton lissé', r.quai === 'lisse,moteur,#7a5c40,editeur,#7a5c40', r.quai);
  await p.close();
});
