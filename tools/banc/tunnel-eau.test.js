// Micro-test : tunnel sous l'eau (OzIris, propriétaire 31/12) : une tranchée d'OSM au bout du tunnel est sa rampe (aucun mur ajouté), un mur d'OSM (barrier=wall fermé) sa tête de portail ; toits en place, rien n'est
// repeint sur l'eau. Sans ces objets, portails estimés comme avant. Et : aucune dalle sous un échafaudage ; allée raccordée à la file jamais redessinée dans une zone piétonne.
require('./lib.js').essai('tunnel-eau', async ({ ouvrir, ok }) => {
  const carre = (k, t, x, z, r, id) => ({ k, n: null, c: 1, p: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r], [x - r, z - r]], id, v: 1, t });
  const V = [[40, 50]];
  const lire = async objets => { const page = await ouvrir({ tunnelVoie: V, objets });
    const r = await page.evaluate(() => { roofA = 1; const t = TUN[0], b = p => { const c = document.createElement('canvas'); c.width = c.height = 900; const x = c.getContext('2d'); x.translate(450, 450); x.scale(5, 5); x.stroke(p); x.fill(p); return x.getImageData(0, 0, 900, 900).data.some(v => v); };
      let n = 0; const f0 = ctx.fill; ctx.fill = function (p, ...a) { if (p === t.cover) n++; return f0.call(this, p, ...a); }; drawTunnel(t); ctx.fill = f0;
      const q = [t.a, t.b].map(s => { const f = TR[Math.round(s / DS)], g = TR[Math.round(s / DS) + 1]; return [f.p.x, f.p.z, (g.p.x - f.p.x) / DS, (g.p.z - f.p.z) / DS]; });
      return { under: t.under, murs: b(t.walls), tetes: b(t.heads), bouches: t.mouth.length, couvert: n, q, trait: LY.trait.length, sol: LY.aire.length + LY.str.length }; }); await page.close(); return r; };
  const nu = await lire([]), [A, B] = nu.q, eau = carre('natural=water', { natural: 'water' }, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 30, 'w900');
  ok('sans objet OSM : murs et têtes estimés, comme avant', nu.murs && nu.tetes && nu.bouches === 2 && nu.couvert > 0, nu);
  const e = await lire([eau]); ok('sous l\'eau, toits en place : aucune eau repeinte', e.under === 'water' && e.couvert === 0 && e.murs, e);
  const tr = [[A, -1], [B, 1]].flatMap(([q, k], i) => [carre('man_made=excavation', { man_made: 'excavation' }, q[0] + k * q[2] * 5, q[1] + k * q[3] * 5, 4.5, 'w91' + i), carre('barrier=wall', { barrier: 'wall', area: 'yes' }, q[0], q[1], .7, 'w92' + i)]);
  const o = await lire([eau].concat(tr)); ok('tranchées et murs d\'OSM : aucun mur de rampe ajouté, le mur d\'OSM est la tête', !o.murs && o.tetes && o.bouches === 2, o);
  const s = await lire([carre('man_made=scaffold', { man_made: 'scaffold' }, 60, 60, 2, 'w930')]); ok('échafaudage : emprise seulement, aucune dalle', s.trait === nu.trait + 1 && s.sol === nu.sol, [s.trait, nu.trait, s.sol, nu.sol]);
});
