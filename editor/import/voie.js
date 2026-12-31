'use strict';
/* Nœuds de voie, communs à tous les types : altitudes « ele », abscisses. La lecture du circuit est propre à chaque type (engine/<couche>/import*.js). Partie de editor/import-osm.js (Node : require ; navigateur : self.ImportOSMParts). I.x : défini dans un fichier chargé après, lu à l'appel. */
(function (I) {
  const { pyFloat, pyRound } = I; // des fichiers chargés avant
  // ── « ele » des nœuds de voie, commun à tous les types ; chain : nœuds du circuit fermé (le premier répété à la fin) ──
  const fnum = x => pyFloat(String(x == null ? 'None' : x).replace(/,/g, '.').replace(/m/g, '').trim());
  const lusEle = (chain, cumr, NTAG) => { const R = []; for (let i = 0; i < chain.length - 1; i++) { const e = fnum((NTAG.get(chain[i]) || {}).ele); if (e != null) R.push([cumr[i], e]); } return R; }; // [[s au sol, altitude], …]
  // altitude de la hauteur 0 : fiche (ele_ground), sinon médiane des nœuds de la gare (jusqu'à finGare), qui est à la hauteur level ; null = aucune référence
  function solEle(ELE, finGare, level, spec, warn) {
    if (spec.ele_ground != null) return spec.ele_ground;
    const st = ELE.filter(([a]) => a <= finGare + .5).map(q => q[1]).sort((a, b) => a - b); if (st.length) return st[Math.floor(st.length / 2)] - level;
    warn(ELE.length + ' nœuds de voie ont « ele » mais aucune référence du sol (fiche ele_ground, ou ele sur un nœud de la gare) : ignorés'); return null; }
  // nœuds de voie (#74, renvoi de « ele » vers OSM, docs/ref/editeur.md) : [s du moteur, 'n<id>', version, ele lue (m) ou null, 1 = nœud du tronçon de gare de départ]
  const noeudsVoie = (chain, sDe, gare, NODE, NTAG) => chain.slice(0, -1).map((i, k) => [pyRound(sDe(k), 1), 'n' + i, BigInt(NODE.get(i).v || 0), fnum((NTAG.get(i) || {}).ele), gare.has(i) ? 1n : 0n]);
  Object.assign(I, { fnum, lusEle, solEle, noeudsVoie });
})(typeof module === 'object' && module.exports ? require('./socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
