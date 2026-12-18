// Micro-test : angle d'ouverture d'une barrière de file (GAME.barriers.b<n>.oa, propriétaire 08/12 : poignée de rotation de l'éditeur) : sans oa, vantail ouvert à angle droit
// (sens sw) ; avec oa, vantail ouvert dans la direction oa, fermé inchangé ; et ce que l'éditeur lit pour rendre le lift cliquable (freinsEd().lift) et les rails mobiles du circuit
// (railsMobilesEd() : aucun ici, le mini-site n'a ni OSM.movs ni repère tr0 / tr1).
require('./lib.js').essai('barriere-angle', async ({ ouvrir, ok }) => {
  const lire = p => p.evaluate(() => { const g = gateList()[0].g, an = q => Math.round(Math.atan2(q[1] - g.h[1], q[0] - g.h[0]) * 1800 / Math.PI) / 10; return { a: an(g.a), b: an(g.b), lb: Math.hypot(g.b[0] - g.h[0], g.b[1] - g.h[1]), lift: freinsEd().lift, ro: railsMobilesEd().length }; });
  const a = await ouvrir({ jeu: { version: 1, barriers: { b1: { x: -8, z: 6, ang: 0, len: 2 } } } }), o = await lire(a); await a.close();
  ok('sans oa : fermé à 0°, ouvert à 90° (comportement d\'origine)', o.a === 0 && o.b === 90 && Math.abs(o.lb - 2) < 1e-6, o);
  const b = await ouvrir({ jeu: { version: 1, barriers: { b1: { x: -8, z: 6, ang: 0, len: 2, oa: 135 } } } }), g = await lire(b); await b.close();
  ok('avec oa = 135 : ouvert à 135°, fermé et longueur inchangés', g.a === 0 && g.b === 135 && Math.abs(g.lb - 2) < 1e-6, g);
  ok('éditeur : lift décrit (tronçon, vitesse de la chaîne) ; aucun rail moving sans repère', g.lift && g.lift.id === 'Lift' && g.lift.pts.length > 3 && g.lift.v === 5.5 && g.ro === 0, { lift: g.lift && [g.lift.a, g.lift.b, g.lift.v], ro: g.ro });
});
