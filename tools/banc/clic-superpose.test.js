'use strict';
/* Deux allées presque superposées, de même rang et de largeurs différentes : le clic prend celle dont l'axe est le plus près (recette du 30/12, OzIris ; decor-file.js cheminA). */
require('./lib.js').essai('clic-superpose', async ({ ouvrir, ok }) => {
  const p = await ouvrir({});
  const r = await p.evaluate(() => { const w = (id, z, hw, rk) => QWAYS.push({ id, p: [[-300, z], [-290, z]], hw, rk, t: {} }), c = z => (cheminA(-295, z, .5) || {}).id; w('large', -300, 1.6, 0); w('etroite', -299.1, .6, 0);
    const o = { etroite: c(-299.1), large: c(-300), bord: c(-301.4), loin: c(-305) || null }; w('dessus', -300, 1.6, 1); o.dessus = c(-299.1); return o; });
  ok('même rang : axe le plus près, étroite ou large', r.etroite === 'etroite' && r.large === 'large' && r.bord === 'large' && r.loin === null, r);
  ok('rang supérieur : celle du dessus', r.dessus === 'dessus', r);
  await p.close();
});
