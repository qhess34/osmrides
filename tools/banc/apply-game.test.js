// Micro-test : applyGame (engine/noyau/applique.js, éditeur sans rechargement) : une partie en cours (train en ligne, temps de jeu, file) reçoit des modifications de GAME
// (étiquette, barrière, entrée de la file, noms et couleurs des trains, zone de freinage, physique, cadrage, horaires du lieu) appliquées à chaud, sans rien réinitialiser ;
// une clé qui exige une reconstruction (sous-type) est signalée et rien n'est appliqué.
require('./lib.js').essai('apply-game', async ({ ouvrir, ok }) => {
  const p = await ouvrir({ freins: true });
  const etat = () => p.evaluate(() => ({ time: G.time, played: G.played, tr: trains.map(t => [t.st, +t.s.toFixed(3), +t.v.toFixed(3)]), q: G.queue.length, open: G.open }));
  await p.evaluate(() => { act('open'); G.crowd = 3; const t = trains[0]; t.st = 'run'; t.s = S_LIFT1 + 5; t.v = 6; for (let i = 0; i < 400; i++) step(.05); });
  const a = await etat();
  const r = await p.evaluate(() => {
    const n = JSON.parse(JSON.stringify(GM)), Q = queueEntry(), P = SEGS[0].P, m = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2], b = barPlace(m[0], m[1]);
    n.labels = { c1: { t: 'Essai', x: 1, z: 2 } };
    n.barriers = { b1: { x: b.x, z: b.z, ang: b.ang, len: b.len } };
    n.queueEntry = { len: Math.min(Q.max, Q.calc.len + 2), ang: Q.calc.ang };
    n.site = Object.assign({}, n.site, { trains: SITE.trains.map((c, i) => Object.assign({}, c, { name: 'Essai ' + i, col: '#223344' })), zones: { [ZF]: { trim: { v: 3 }, stop: false } }, phys: { roll: .12 },
      view: { x: VIEW.x + 5, z: VIEW.z, w: VIEW.w, h: VIEW.h, bounds: VIEW.bounds.slice() } });
    const res = applyGame(n);
    return { res, lab: etiquettes().some(e => e.k === 'c1' && e.t === 'Essai' && !e.hide), bars: BARS.length, qe: queueEntry(), noms: trains.map(t => [t.name, t.col]), ZFR: Object.assign({}, ZFR), roll: PH.roll, vx: VIEW.x, cx: CAMS.vue.x, qwp: QWP.length };
  });
  const b = await etat();
  ok('modifications appliquées à chaud, aucune reconstruction demandée', r.res.reconstruire.length === 0 && ['labels', 'barriers', 'queueEntry', 'site.trains', 'site.zones', 'site.phys', 'site.view'].every(k => r.res.chaud.includes(k)), r.res);
  ok('le jeu reflète chaque modification (étiquette, barrière, entrée de la file, trains, zone, physique, cadrage, file redessinée)', r.lab && r.bars === 1 && r.qe.game && r.noms.every((t, i) => t[0] === 'Essai ' + i && t[1] === '#223344') && r.ZFR.tr === 3 && !r.ZFR.stop && r.roll === .12 && r.vx === r.cx && r.qwp > 0, r);
  ok('partie gardée : train en ligne à la même abscisse, temps de jeu, file, entrée ouverte', JSON.stringify(a) === JSON.stringify(b) && a.tr[0][0] === 'run' && a.played > 0, [a, b]);
  const c = await p.evaluate(() => { GM.labels.c1.t = 'Autre'; const r1 = applyGame(GM); const h = applyGame(GM, { lieu: { hours: { open: '09:00', close: '18:00' } } });
    const n = JSON.parse(JSON.stringify(GM)); n.site.kind = SITE.kind === 'wood' ? 'steel' : 'wood'; const k0 = SITE.kind, r2 = applyGame(n);
    for (let i = 0; i < 100; i++) step(.05);
    return { r1, t: etiquettes().find(e => e.k === 'c1').t, h, T: [T_OPEN, T_CLOSE], r2, kind: SITE.kind === k0 && GM.site.kind === undefined, time: G.time, tr: trains[0].st }; });
  ok('GAME modifié en place (comme l\'éditeur) : étiquette relue', c.r1.chaud.join() === 'labels' && c.t === 'Autre', c.r1);
  ok('horaires du lieu à chaud (9:00 à 18:00), heure gardée dans la plage', c.h.chaud.includes('lieu.hours') && c.T[0] === 540 && c.T[1] === 1080 && b.time >= 540, c);
  ok('sous-type changé : reconstruction demandée, rien d\'appliqué', c.r2.reconstruire.join() === 'site.kind' && c.kind, c.r2);
  ok('la partie continue (temps de jeu qui avance)', c.time > b.time || c.time < 600, c);
});
