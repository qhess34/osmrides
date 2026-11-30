// Micro-test : dropAfter déduit = début de la PREMIÈRE DESCENTE, pas d'une pente douce du plateau qui suit le lift (propriétaire 30/11 : « calculé sur la première descente »).
// Profil `plateau` : 2 m perdus en douceur sur les 40 % premiers de la descente, puis chute de 10 m. Sans plateau (8 m sur toute la descente, moins de 1 m sur 5 m) : pas de descente nette, repli à 14 m.
require('./lib.js').essai('descente', async ({ ouvrir, ok }) => {
  const mesure = async opt => { const page = await ouvrir(opt, { width: 320, height: 240 });
    return page.evaluate(() => { const d = DEDUIT.dropAfter, a = S_LIFT1; let pente = 0; for (let s = a; s < a + 150 && s < L - 6; s += .5) pente = Math.max(pente, hAt(s) - hAt(s + 5));
      let avant = 0; for (let s = a; s < a + d - .25; s += .5) avant = Math.max(avant, hAt(s) - hAt(s + 5)); // plus forte perte sur 5 m AVANT le point déduit
      return { d, apres: +(hAt(a + d) - hAt(a + d + 5)).toFixed(2), avant: +avant.toFixed(2), pente: +pente.toFixed(2) }; }); };
  const r = await mesure({ plateau: true });
  ok('dropAfter = début de la première pente soutenue (après le plateau)', r.d != null && r.apres >= 1 && r.avant < 1, r);
  ok('le plateau doux n\'est pas pris pour la descente', r.d > 8, r);
});
