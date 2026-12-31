'use strict';
// Micro-test (propriétaire 31/12, Pégase Express : « en cas de collisions il faut que tu configure par defaut les bonnes largeurs sur l'editeur à l'import ») : editor/import/largeurs.js calcule une largeur
// par défaut pour les chemins d'un même niveau trop proches ; le moteur la lit après width et est_width, l'éditeur la montre avec son origine.
const I = require('../../editor/import-osm.js');
require('./lib.js').essai('largeurs-import', async ({ ouvrir, ok }) => {
  const c = (id, z, x) => Object.assign({ id, hw: 'footway', p: [[0, z], [20, z]], nd: [id + 'a', id + 'b'], r: 0, w: 0 }, x), calc = (...L) => { const R = I.largeursImport(L); return Object.assign(Object.fromEntries(R.impWidths.map(q => [q[1], q[0]])), { reste: R.reste.length }); };
  const vu = (n, r, v) => ok(n, JSON.stringify(r) === JSON.stringify(v), r);
  vu('deux allées à 2 m : 1,3 m chacune (dessinées à 1,7 m, 0,25 m entre elles)', calc(c('a', 0), c('b', 2)), { a: 1.3, b: 1.3, reste: 0 });
  vu('assez loin, ou de niveaux différents : rien', [calc(c('a', 0), c('b', 3.3)), calc(c('a', 0), c('b', 2, { r: 1 }))], [{ reste: 0 }, { reste: 0 }]);
  vu('voisin de width 1 : jamais changé, l\'autre prend le reste', calc(c('a', 0, { w: 1 }), c('b', 2)), { b: 1.7, reste: 0 });
  vu('deux width qui se chevauchent : gardées et signalées', calc(c('a', 0, { w: 3 }), c('b', 2, { w: 2 })), { reste: 1 });
  vu('largeur minimale : 0,9 m, 0,8 m pour un escalier, reste signalé', calc(c('a', 0), c('b', .6, { hw: 'steps' })), { a: .9, b: .8, reste: 1 });
  vu('file contre sortie : les deux ; file contre file : adaptée au dessin', [calc(c('a', 0, { file: true }), c('b', 2)), calc(c('a', 0, { file: true }), c('b', 2, { file: true }))], [{ a: 1.3, b: 1.3, reste: 0 }, { reste: 0 }]);
  vu('fourche, suite et croisement : pas de collision', [calc(c('a', 0, { nd: ['n', 'a'] }), c('b', 0, { nd: ['n', 'b'], p: [[0, 0], [20, 6]] })), calc(c('a', 0, { nd: ['a', 'n'] }), c('b', 0, { nd: ['n', 'b'], p: [[20, 0], [40, 0]] })), calc(c('a', 0), c('b', 0, { p: [[10, -9], [10, 9]] }))], [{ reste: 0 }, { reste: 0 }, { reste: 0 }]);
  vu('nœud commun, puis côte à côte à 2 m : collision', calc(c('a', 0, { nd: ['n', 'a'] }), c('b', 0, { nd: ['n', 'm', 'b'], p: [[0, 0], [1, 2], [20, 2]] })), { a: 1.3, b: 1.3, reste: 0 });
  // moteur : largeur de l'import lue après OSM et l'éditeur, maximum pour la file
  const imp = ['w201', 'w203', 'w204', 'w205', 'w206', 'w207', 'w208'].map(i => [1, i, 'w1']), lire = p => p.evaluate(() => ({ L: Object.fromEntries(largeursEd().map(a => [a.id, [a.src, a.w, a.imp]])), sable: (LY.foot.find(f => f.id === 'w205') || {}).fw,
    esc: STAIRS.find(o => o.id === 'w207').w, pont: +BRIDGES[0].w.toFixed(2), file: +qwAt(-24.8, 17).toFixed(2), autre: +qwAt(-13, 8).toFixed(2), K: [FOOT_EST, FOOT_MARGE, QW_MAX, EXIT_STW, BRIDGE_DEF[0].w, voieStyle('path', 0).w, voieStyle('corridor', 0).w] }));
  const sans = await lire(await ouvrir({ largeurs: true })), a = await lire(await ouvrir({ largeurs: true, ajout: { impWidths: imp } })), K = I.LARG;
  vu('largeurs par défaut de l\'import : celles du moteur', [K.allee, K.marge, K.file, K.escalier, +(K.passerelle + K.margeP).toFixed(2), K.path, K.corridor], sans.K);
  ok('jeu : allée, escalier, passerelle et file à la largeur de l\'import ; width et est_width devant', a.sable === 1.4 && a.esc === 1 && a.pont === 1.3 && a.file === 1 && a.autre > 1.5 && a.L.w203[0] === 'osm' && a.L.w204[0] === 'osm_est', a);
  ok('éditeur : largeur montrée, origine « import »', ['w201', 'w205', 'w206', 'w207', 'w208'].every(i => a.L[i].join() === 'import,1,1') && sans.L.w205[0] === 'moteur', a.L);
  const e = await lire(await ouvrir({ largeurs: true, ajout: { impWidths: imp } }, { draft: { look: { ways: { w205: { w: 2 }, w201: { w: 1.6 } } } } }));
  ok('réglage de l\'éditeur devant l\'import', e.L.w205[0] === 'editeur' && e.sable === 2.4 && e.file === 1.6, e);
});
