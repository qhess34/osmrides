// Micro-test (propriétaire 31/12, Pégase Express : « encore des soucis d'affichage des chemins ») : un couloir couvert ou un escalier d'un AUTRE niveau, sans nœud commun, qui longe un chemin de la file
// ne lui retire ni son sol ni son garde-corps ; un bout libre (débouché sur le quai) est coupé droit, sans arrondi bordé qui le referme.
require('./lib.js').essai('file-voisins', async ({ ouvrir, ok }) => {
  const lis = () => { render(1 / 30); const L = [QSIDE0, QSIDE, QSIDE2, QRAIL].concat(QUP.flatMap(u => [u.rl, u.rl0])), trous = [];
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineWidth = .3; const w = qwAt(-19, 12) / 2 + .05;
    for (const z of [12 - w, 12 + w]) for (let x = -24; x <= -14; x += .1) if (!L.some(p => ctx.isPointInStroke(p, x, z))) trous.push([+x.toFixed(1), +z.toFixed(1)]);
    ctx.restore(); return { w, n: trous.length, ex: trous.slice(0, 4), cv: QWS.filter(q => q.wid === 'w192' && q.cv).length, bout: QUP.flatMap(u => u.B).filter(b => Math.hypot(b[0] + 6, b[1] - 6) < .1).length }; };
  const t = lv => ({ highway: 'footway', layer: String(lv) });
  const essai = async (lvC, lvE) => { const p = await ouvrir({ fileEtages: true, ajout: { feats: [{ id: 'w198', v: 1, k: 'highway=footway', c: 0, cv: 1, lv: lvC, p: [[-22, 12.2], [-16, 12.2]], t: t(lvC) }],
    stairs: [{ p: [[-22, 13], [-16, 13]], up: 1, w: 1.4, id: 'w199', v: 1, t: { layer: String(lvE) } }] } }), r = await p.evaluate(lis); await p.close(); return r; };
  let r = await essai(0, 2);
  ok('autres niveaux : garde-corps complet, chemin non couvert', r.n === 0 && r.cv === 0, r);
  ok('bout libre : coupé droit, rien en travers', r.bout === 0, r);
  const e = await ouvrir({ fileEtages: true, ajout: { stairs: [{ p: [[-20, 8], [-20, 3]], up: 1, w: 1.4, id: 'w199', v: 1, t: { layer: '3' } }] } }), f = await e.evaluate(() => STEPD.map(d => [d.o.id, d.q])); await e.close();
  ok('escalier d\'un autre niveau au-dessus de la file : pas un escalier de la file', f.some(d => d[0] === 'w199' && !d[1]) && f.some(d => d[0] === 'w191' && d[1]), f);
  r = await essai(1, 1);
  ok('même niveau : l\'escalier coupe toujours le garde-corps', r.n > 0, r);
});
