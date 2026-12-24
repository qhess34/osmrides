'use strict';
/* Mini-site aquatique du banc (docs/ref/aquatique.md) : boucle fictive, gare, montée à tapis et sa descente, montée à planches et sa descente.
   Reprend le mini-site commun (constructeur.js) et remplace le circuit. Options : shape ('bouee'), boats, water (objet fusionné dans SITE.water),
   passerelle n (file qui franchit la voie d'eau à z = 10 : way w171 en asphalte de x = 10 à 5, puis w170 en bois jusqu'à x = -12, layer = n) ; dessous : la file repasse ensuite sous w170, sans nœud commun (way w172, sans niveau, x = 0) ; escalier : w170 commence par un escalier OSM w173 (même layer) de x = 3 à -3, au-dessus de w172 ; freins (deux lignes de frein et un tunnel) ; niveauEau n (toute la voie d'eau au niveau OSM n). */
const fs = require('fs'), path = require('path');
const { source } = require('./constructeur.js');
const X0 = -4, X1 = 56, Z0 = -40, Z1 = 36, R = 9;
function parcours() { // points tous les 2 m sur un rectangle arrondi, gare sur le côté ouest (vers le sud)
  const pts = [];
  const droit = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); };
  const arc = (cx, cz, a0, a1) => { const n = Math.ceil(Math.abs(a1 - a0) * R / 2); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + R * Math.cos(a), cz + R * Math.sin(a)]); } };
  droit(X0, Z0 + R, X0, Z1 - R); arc(X0 + R, Z1 - R, Math.PI, Math.PI / 2); droit(X0 + R, Z1, X1 - R, Z1); arc(X1 - R, Z1 - R, Math.PI / 2, 0);
  droit(X1, Z1 - R, X1, Z0 + R); arc(X1 - R, Z0 + R, 0, -Math.PI / 2); droit(X1 - R, Z0, X0 + R, Z0); arc(X0 + R, Z0 + R, -Math.PI / 2, -Math.PI);
  return pts;
}
// File, quai et sortie de la gare (côté ouest de la boucle) : file à l'ouest, sortie à l'est ; tout est fictif
const DESSOUS = [[-12, 10], [-12, 16], [0, 16], [0, 4], [-10, 4], [-10, -1]];
function gare(o) {
  const file = [[-28, 6], [-18, 6], [-10, -1], [-6.6, -7.4]], acces = [[-32, 22], [-28, 6]], sortie = [[-1.2, -9], [8, -9], [15, 0], [17, 20]];
  if (o.passerelle != null) { file.splice(0, 2, [10, 20], [10, 10], [5, 10], [-12, 10], ...(o.dessous ? DESSOUS.slice(1) : [])); acces.splice(0, 2, [17, 24], [10, 20]); }
  return 'SITE.queue=' + JSON.stringify({ entry0: file[0], link: [o.passerelle != null ? [12, 21] : [-28, 22]], ways: [file], parts: [{ pts: file }] }) + ';\nSITE.approach=' + JSON.stringify([{ w: 1, pts: acces }]) +
    ';\nSITE.board=' + JSON.stringify({ via: [file[file.length - 1]] }) + ';\nSITE.exit=' + JSON.stringify({ door: sortie[0], path: sortie }) +
    ';\nSITE.stationPoly=' + JSON.stringify([[-6.4, -12], [-1.6, -12], [-1.6, -8.4], [-6.4, -8.4]]) + ';\nSITE.stationAt=[-4,-10,7];\nSITE.fade=[];\nSITE.paths=[];\n';
}
function niveaux(o) { let t = o.niveauEau ? 'OSM.levels=[[0,1e5,' + o.niveauEau + ']];\n' : '';
  if (o.freins) t += 'OSM.tunnels=[[96,108]];\n';
  if (o.escalier) t += 'OSM.stairs=[].concat(OSM.stairs||[],' + JSON.stringify({ p: [[3, 10], [-3, 10]], up: 0, w: 2, id: 'w173', v: 1, t: { surface: 'wood', layer: String(o.passerelle) } }) + ');\n';
  if (o.passerelle != null) { for (const [id, p, surface] of [['w171', [[10, 10], [o.escalier ? 3 : 5, 10]], 'asphalt'], ['w170', [[o.escalier ? -3 : 5, 10], [-12, 10]], 'wood'], ...(o.dessous ? [['w172', DESSOUS, 'concrete']] : [])])
    t += 'OSM.feats.push(' + JSON.stringify({ k: 'highway=footway', n: null, c: 0, p, id, v: 1, t: { highway: 'footway', layer: id === 'w172' ? undefined : String(o.passerelle), surface, width: '2' } }) + ');\nOSM.attrs=[].concat(Array.isArray(OSM.attrs)?OSM.attrs:[],' + JSON.stringify({ role: 'queue', id, v: 1, l: 20, t: { surface }, p }) + ');\n';
    t += 'OSM.paths.queue=SITE.queue.ways[0];OSM.src=Object.assign({},OSM.src,{paths:{queue:' + JSON.stringify((o.dessous ? ['w171', 'w170', 'w172'] : ['w171', 'w170']).map(i => [i, 1])) + '}});\n'; }
  return t; }
function sourceEau(o = {}) {
  const P = parcours(), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = S[S.length - 1] + Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]);
  // profil (abscisse en fraction du tour, hauteur en m)
  const H = [[0, 0], [.14, 0], [.26, 5], [.30, 5], [.35, 0], [.52, 0], [.68, 9], [.74, 9], [.81, 0], [1, 0]];
  const h = s => { const u = s / L; let i = 1; while (H[i][0] < u) i++; const [a, ha] = H[i - 1], [b, hb] = H[i]; return ha + (hb - ha) * (u - a) / (b - a); };
  const cps = P.map((p, i) => [+p[0].toFixed(2), +h(S[i]).toFixed(2), +p[1].toFixed(2), 0]);
  const t = (a, b, type, belt) => Object.assign({ t: type, s0: +(a * L).toFixed(1), s1: +(b * L).toFixed(1) }, belt ? { belt } : {});
  const water = Object.assign({ boats: o.boats || 8, boat: o.shape ? { shape: o.shape } : {},
    sections: [t(.02, .09, 'station'), t(.14, .26, 'lift', 'tapis'), t(.30, .35, 'drop'), t(.52, .68, 'lift', 'planches'), t(.74, .81, 'drop'), ...(o.freins ? [t(.095, .135, 'frein'), t(.40, .48, 'frein')] : [])] }, o.water || {});
  return source({ eauArbres: o.eauArbres }) + '\nOSM.cps=' + JSON.stringify(cps) + ';\nSITE.extensions=["aquatique"];\nSITE.water=' + JSON.stringify(water) +
    ';\n' + gare(o) + niveaux(o) + 'SITE.view=' + JSON.stringify({ x: 26, z: -2, w: 70, h: 84, bounds: [-20, 72, -56, 52] }) + ';\n';
}
function ecrireEau(dossier, o) { fs.mkdirSync(dossier, { recursive: true }); const f = path.join(dossier, 'site.js'); fs.writeFileSync(f, sourceEau(o)); return f; }
module.exports = { sourceEau, ecrireEau };
