'use strict';
// Micro-test : positions des rails mobiles (GAME.site.yard.rails, GAME.site.movs) appliquées à chaud (engine/montagnes-russes/chaud.js ; propriétaire 29/12 : « pourquoi il y a encore des
// rafraîchissements de la page lors de l'édition de ces positions »). Chaque modification donne le même jeu qu'un chargement avec les mêmes données ; la partie continue, le rail reste en place.
require('./lib.js').essai('rails-chaud', async ({ ouvrir, ok }) => {
  const etat = p => p.evaluate(() => { const f = o => [o.x0, o.x1, o.z0, o.z1, o.h, o.r, o.sw, o.mv, o.lk, o.bu.length].map(v => typeof v === 'number' ? +v.toFixed(3) : v);
    return JSON.stringify({ OFF, POS_ORDER, POSN, POSX, RET, RA_NM, CMAX, DEV0, PIT: [PIT_VA, PIT_VB], SWP, ed: Object.assign({}, railsEd(), { c: 0, rails: (railsEd() || { rails: [] }).rails.map(r => [r.id, r.car, r.vo]) }),
      mv: MVR.map(r => [r.pos, r.abr, r.p0, r.cw]), chunks: chunks.map(f), bz: BZ.map(b => [b.id, (b.us || []).length]), cw: CATW.yard.map(g => [g.yd, g.Q]), pup: [$('yPos').innerHTML, $('mvDesk').innerHTML, RM ? $('yA1').title : ''].map(h => h.replace(/ (class|aria-busy|aria-description)="[^"]*"/g, '').replace(/(id="mvS\d+">)[^<]*/g, '$1')) }); }); // état courant du rail exclu : à chaud il reste où il est, un chargement le met au départ
  const cas = async (nom, o, etapes) => { const p = await ouvrir(o); await p.evaluate(() => { window.__vivant = 1; for (let i = 0; i < 40; i++) step(.05); });
    for (const [quoi, site, attendu] of etapes) { const j = { version: 1, site }, t = await p.evaluate(j => { const T = G.played, r = applyGame(j); render(0); return { r, meme: G.played === T, place: [posName(G.dev.pos), devMoving()] }; }, j);
      const q = await ouvrir(Object.assign({}, o, { jeu: j })), a = await etat(p), b = await etat(q); await q.close(); let d = ''; if (a !== b) { const A = JSON.parse(a), B = JSON.parse(b); d = Object.keys(A).filter(k => JSON.stringify(A[k]) !== JSON.stringify(B[k])).join(); }
      ok(nom + ' : ' + quoi + ' à chaud = même jeu qu\'un chargement', t.r.reconstruire.length === 0 && t.meme && !d && (!attendu || await p.evaluate(attendu)), { r: t.r, differe: d, place: t.place }); }
    await p.close(); };
  const base = await ouvrir({}), R = await base.evaluate(() => railsEd()); await base.close(); const vo = R.rails.find(r => r.id === 'garage').vo, g = d => ({ circuit: d, garage: +(d - vo).toFixed(2) });
  const P = [{ name: 'Circuit', d: g(0) }, { name: 'Voie 1', d: g(vo) }], rails = pos => ({ yard: { rails: { groups: [{ rails: ['circuit', 'garage'], pos }] } } });
  await cas('aiguillage', {}, [['noms', rails(P), () => G.dev.pos === 0], ['position ajoutée', rails(P.concat({ name: 'Loin', d: g(6) }))], ['position déplacée', rails(P.concat({ name: 'Loin', d: g(8) }))], ['position renommée', rails(P.concat({ name: 'Au fond', d: g(8) }))],
    ['position supprimée', rails(P)], ['passerelle', { yard: Object.assign({ catwalks: { circuit: 'both' } }, rails(P).yard) }], ['origine', {}, () => !devMoving() && G.dev.pos === 0]]);
  const m = (pos, x) => ({ movs: { w9001: Object.assign({ pos: [{ name: 'Circuit', d: 0 }].concat(pos) }, x) } });
  await cas('rail mobile du circuit', { railMobile: 'avant', movs: [[0, 10, 0, 16]] }, [['position ajoutée', m([{ name: 'A', d: -3 }]), () => MVR[0].pos.length === 2 && mvSt(MVR[0]).pos === 0 && !!$('mv0_1')], ['déplacée et passerelle', m([{ name: 'A', d: -5 }], { cw: 'left' })],
    ['renommée, départ', m([{ name: 'B', d: -5 }], { start: 'B' }), () => mvSt(MVR[0]).pos === 0], ['supprimée', {}, () => MVR[0].pos.length === 1 && !$('mv0_0')]]);
  { const p = await ouvrir({ railMobile: 'avant', movs: [[0, 10, 0, 16]], jeu: { version: 1, site: m([{ name: 'A', d: -3 }]) } });
    const r = await p.evaluate(([j1, j2]) => { const s = () => [mvSt(MVR[0]).pos, mvD(MVR[0])]; Object.assign(mvSt(MVR[0]), { pos: 1, to: 1, k: 1 }); applyGame(j1); const a = s(); applyGame(j2); return [a, s()]; }, [{ version: 1, site: m([{ name: 'A', d: -4 }]) }, { version: 1, site: {} }]);
    ok('rail sur une position déplacée : il la suit ; supprimée : il revient au départ', JSON.stringify(r) === '[[1,-4],[0,0]]', r); await p.close(); }
  { const p = await ouvrir({}); const r = await p.evaluate(j => { const a = JSON.stringify([OFF, POSN]), r = applyGame(j); return { r, meme: a === JSON.stringify([OFF, POSN]) }; }, { version: 1, site: { yard: { rails: { groups: [{ rails: ['circuit'], pos: [{ name: 'En ligne', d: { circuit: 0 } }, { name: 'Retiré', d: { circuit: -3.4 } }] }, { rails: ['garage'], pos: [{ name: 'Hors', d: { garage: 3.4 } }, { name: 'Voie 1', d: { garage: 0 } }] }] } } } });
    ok('rails séparés (autre appareil) : reconstruction demandée, rien de changé', r.r.reconstruire.join() === 'site.yard' && r.meme, r); await p.close(); }
});
