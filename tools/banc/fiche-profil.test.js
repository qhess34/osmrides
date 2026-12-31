'use strict';
// Profil ESTIMÉ d'une attraction à lift sans hauteur dans OSM (docs/ref/import-osm.md, « Profil ») : sans navigateur ni réseau, abscisses synthétiques.
const I = require('../../editor/import-osm.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const T = o => new Map(Object.entries(o));
function parcours(o) { // vitesse la plus basse du haut du lift au frein (roulement et traînée des attractions créées, usure 30)
  const P = o.profile, h = s => { for (let k = 0; k + 1 < P.length; k++) if (s <= P[k + 1][0]) return P[k][1] + (P[k + 1][1] - P[k][1]) * (s - P[k][0]) / (P[k + 1][0] - P[k][0]); return 0; };
  let e = 5.5 * 5.5 / 2, min = 99; for (let s = P[1][0]; s < o.flat[1]; s += .25) { e += (-9.81 * (h(s + .25) - h(s)) / .25 - .089 - .001 * 2 * e) * .25; e = Math.max(0, e); min = Math.min(min, Math.sqrt(2 * e)); }
  return min;
}
for (const [nom, lift1, fin] of [['petit circuit', 45, 385], ['grand circuit', 140, 1150]]) {
  const o = I.types[0].estimateProfile(T({ lift0: 23, lift1, brk: fin }), fin + 10, 0), H = o.profile.map(q => q[1]);
  ok(o.h >= 3 && o.h <= .5 * (lift1 - 23) && Math.max(...H) === o.h, `${nom} : lift de ${o.h} m, pente de 50 % au plus`);
  ok(H[0] === 0 && H[H.length - 1] === 0 && H[2] < H[1] && H[2] > 0, `${nom} : gare et frein au niveau 0, descente sans bosse`);
  ok(parcours(o) >= 4, `${nom} : le train ne descend pas sous 4 m/s (${parcours(o).toFixed(1)})`);
}
ok(I.types[0].estimateProfile(T({ brk: 300 }), 320, 0) === null, 'sans lift : pas de profil estimé');
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
