'use strict';
// Micro-test (propriétaire 30/12 : largeurs de chemin et d'escalier réglables) : une seule fonction (largeurDe) ; réglage de l'éditeur > width > est_width > estimation recopiée > estimation du moteur,
// pour l'allée, la voie, l'escalier, la passerelle et la file ; recopier les estimations ne change rien au dessin ; une largeur changée reconstruit le jeu, une matière non.
require('./lib.js').essai('largeurs', async ({ ouvrir, ok }) => {
  const lire = p => p.evaluate(() => ({ L: Object.fromEntries(largeursEd().map(a => [a.id, a])), sable: Object.fromEntries(LY.foot.filter(f => f.id).map(f => [f.id, f.fw])), path: (LY.road.find(r => r.id === 'w206') || {}).vw,
    esc: STAIRS.find(o => o.id === 'w207').w, pont: +BRIDGES[0].w.toFixed(3), bord: +qwAt(-14, 7.8).toFixed(2), autre: +qwAt(-25, 18).toFixed(2), clic: (cheminA(-35, 70, .2) || {}).id,
    dessin: JSON.stringify([QWS.map(q => +q.w.toFixed(3)), LY.foot.map(f => f.fw), LY.road.map(r => r.vw), STAIRS.map(o => o.w), BRIDGES.map(b => b.w)]) }));
  const a = await lire(await ouvrir({ largeurs: true })), src = Object.fromEntries(Object.entries(a.L).map(([i, o]) => [i, o.src]));
  ok('origines : OSM, est_width, moteur', src.w203 === 'osm' && src.w204 === 'osm_est' && ['w201', 'w202', 'w205', 'w206', 'w207', 'w208'].every(i => src[i] === 'moteur'), src);
  ok('sans réglage : width + 0,4, est_width + 0,4, sinon 3,2 m ; path 1,2 ; escalier 1,2 ; passerelle 2,4', a.sable.w203 === 1.9 && a.sable.w204 === 2.4 && a.sable.w205 === 3.2 && a.path === 1.2 && a.esc === 1.2 && a.pont === 2.4, a);
  ok('largeurs décrites à l\'éditeur, version du way comprise ; passerelle cliquable', a.L.w205.w === 2.8 && a.L.w208.w === 2.1 && a.L.w207.esc === 1 && Object.values(a.L).every(o => o.v === 2) && a.clic === 'w208', a.L);
  // estimations recopiées telles quelles : même dessin partout
  const est = {}; for (const o of Object.values(a.L)) if (o.src === 'moteur') est[o.id] = { w: o.w, est: true };
  est.w203 = est.w204 = { w: 5, est: true }; // une valeur d'OSM passe devant une estimation recopiée
  const b = await lire(await ouvrir({ largeurs: true }, { draft: { look: { ways: est } } }));
  ok('estimations recopiées : dessin identique, marquées estimées, OSM devant', b.dessin === a.dessin && b.L.w205.src === 'estimee' && b.L.w202.src === 'estimee' && b.L.w203.src === 'osm' && b.L.w204.src === 'osm_est', b.L);
  const p = await ouvrir({ largeurs: true }, { draft: { look: { ways: { w202: { w: 1.3 }, w203: { w: 3 }, w204: { w: 1 }, w205: { w: 1 }, w206: { w: 2.5 }, w207: { w: 3 }, w208: { w: 4 } } } } }), c = await lire(p);
  ok('réglages de l\'éditeur devant OSM et le moteur', c.sable.w203 === 3.4 && c.sable.w204 === 1.4 && c.sable.w205 === 1.4 && c.path === 2.5 && c.esc === 3 && c.pont === 4.3 && Object.keys(c.L).every(i => i === 'w201' || c.L[i].src === 'editeur'), c);
  ok('file : le chemin réglé prend sa largeur (visiteurs, garde-corps, barrières : qwAt), l\'autre garde la sienne', c.bord === 1.3 && c.autre === a.autre && c.autre !== 1.3, [c.bord, c.autre, a.autre]);
  const r = await p.evaluate(() => { const g = JSON.parse(JSON.stringify(GM)); g.look.ways.w205.tex = 'deck'; const m = applyGame(g); g.look.ways.w205.w = 2; const w = applyGame(g); return [m, w]; });
  ok('matière : à chaud ; largeur : reconstruction', r[0].chaud.join() === 'look' && !r[0].reconstruire.length && r[1].reconstruire.join() === 'look', r);
});
