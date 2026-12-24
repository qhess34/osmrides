// Micro-test : barrière à une fourche de la file (propriétaire 24/12, Vol d'Icare : « les visiteurs ignorent ma barrière ») : fermée, elle barre la boucle ; ouverte, son vantail rabattu barre le raccourci.
// Personne ne traverse le vantail, dans aucune des deux positions ; un vantail ouvert qui ne traverse aucune allée ne barre rien.
require('./lib.js').essai('barriere-aiguillage', async ({ ouvrir, ok }) => {
  const mesure = () => { act('speed', 0); G.wx.next = 1e6; G.crowd = 200; if (!G.open) act('open'); const l = LOOPS[0], b = BARS[0], r = { n: LOOPS.length }; let tr = 0;
    const va = s => { const vu = new Set(); for (let i = 0; i < s * 20; i++) { const p = G.queue.filter(v => v.mode === 'q').map(v => [v, v.x, v.z, v.e]); step(.05); const f = b.open ? b.b : b.a; for (const [v, x, z, e0] of p) { if (v.mode === 'q' && segX([x, z], [v.x, v.z], b.h, f) != null && i > 200) tr++; if (v.e === l.loop) vu.add('boucle'); if (v.e === l.short && e0 !== l.short) vu.add('raccourci'); } } return [...vu].sort().join(); };
    r.route0 = l.r === l.short; r.ferme = va(200); toggleBar(0); r.route1 = l.r === l.loop; r.ouvert = va(200); r.passe = G.stats.riders + G.plat.filter(Boolean).length > 0; toggleBar(0); r.route2 = l.r === l.short; va(60); r.tr = tr; return r; };
  const bar = (o = {}) => ({ fileBoucle: true, jeu: { version: 1, barriers: { b1: Object.assign({ x: -19.2, z: 7.2, ang: 180, len: 1.6, sw: -1 }, o) } } });
  let p = await ouvrir(bar()); const r = await p.evaluate(mesure); await p.close();
  ok('fermée : le raccourci est pris, personne dans la boucle', r.n === 1 && r.route0 && r.ferme === 'raccourci', r);
  ok('ouverte : le vantail barre le raccourci, tout le monde prend la boucle', r.route1 && r.ouvert === 'boucle', r);
  ok('refermée : le raccourci reprend ; aucun visiteur de la file ne traverse le vantail', r.route2 && r.tr === 0, r);
  // file à l'arrêt (gare bloquée), barrière basculée : le visiteur engagé avant le vantail rejoint la boucle, sans saut ni collision, et la boucle se remplit
  // tirages fixes (côté de marche de chacun) : 4, 9 et 12 bloquaient toute la file (24/12 : celui qui recule et celui qui vient d'entrer dans la boucle s'attendaient) ; GRAINES=<a>-<b> : une autre plage
  const [g0, g1] = (process.env.GRAINES || '').split('-').map(Number), graines = g1 ? Array.from({ length: g1 - g0 + 1 }, (_, i) => g0 + i) : [1, 4, 9, 12], S = [];
  for (const n of graines) { p = await ouvrir(bar({ x: -18.9, len: 1.9 })); const s = await p.evaluate(n => { let a = n * 7919; Math.random = () => (a = (a * 16807) % 2147483647) / 2147483647; act('speed', 0); G.wx.next = 1e6; G.crowd = 200; if (!G.open) act('open'); const l = LOOPS[0], b = BARS[0], r = { n, saut: 0, colle: 9 }; let i = 0;
    while (i++ < 8000 && !(l.short.list.length > 4 && SEG_IN.list.length > 6 && SEG_IN.list.every(v => !v.mv))) step(.05); const fige = l.short.bx.find(x => x.o).d; r.avant = l.short.list.filter(v => l.short.len - v.r < fige).length; toggleBar(0);
    for (i = 0; i < 1200; i++) { const p = G.queue.filter(v => v.mode === 'q').map(v => [v, v.x, v.z]); step(.05); for (const [v, x, z] of p) if (v.gl) r.saut = Math.max(r.saut, Math.hypot(v.x - x, v.z - z)); const q = l.loop.list.concat(l.short.list, SEG_IN.list.slice(0, 5)); for (const v of q) if (v.gl) for (const w of q) if (v !== w) r.colle = Math.min(r.colle, Math.hypot(v.x - w.x, v.z - w.z)); }
    r.apres = l.short.list.filter(v => l.short.len - v.r < fige - .05).length; r.boucle = l.loop.list.length; return r; }, n); await p.close(); S.push(s); }
  let k = S.filter(s => !(s.avant > 0 && s.apres === 0 && s.boucle > 10)); ok('file à l\'arrêt : personne ne reste devant le vantail, la boucle se remplit (' + S.length + ' tirages)', !k.length, k);
  k = S.filter(s => !(s.saut > 0 && s.saut < .2 && s.colle > .3)); ok('changement d\'allée à pied : ni saut, ni visiteurs collés', !k.length, k);
  p = await ouvrir(bar({ oa: -90, open: true })); const q = await p.evaluate(() => LOOPS[0].r === LOOPS[0].short); await p.close();
  ok('ouverte sans traverser d\'allée : rien n\'est barré, le plus court est pris', q);
});
