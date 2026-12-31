'use strict';
/* Largeurs par défaut qui évitent les chevauchements (propriétaire 31/12 ; docs/ref/decor.md « Largeurs ») -> OSM.impWidths [[largeur (m), chemin, voisin le plus gênant]…].
   Seulement pour un chemin, une file ou un escalier SANS width ni est_width dans OSM. Tout nombre d'ici est ESTIMÉ. Partie de editor/import-osm.js (Node : require ; navigateur : self.ImportOSMParts). */
(function (I) {
  // largeur par défaut et débord dessinés par le moteur : FOOT_EST, FOOT_MARGE, QW_MAX, EXIT_STW, BRIDGE_DEF, VOIES_OSM (path, corridor ; égalité vérifiée par le micro-test largeurs-import)
  const LARG = { allee: 2.8, marge: .4, file: 2.2, escalier: 2, passerelle: 2.1, margeP: .3, path: 1.2, corridor: 2 };
  const REGLE = /^(footway|pedestrian|path|corridor|steps)$/; // les routes ne comptent pas : ni rétrécies, ni voisines gênantes
  const JEU = .25, MIN = .9, MIN_ESC = .8, // place laissée entre deux chemins, largeurs minimales (celles de qwpCalc et stairWidths, decor-file.js)
    PAS = .25, CONTACT = 1, NOEUD = 3, PARA = .995; // pas de mesure ; longueur de contact ignorée ; rayon d'un nœud commun (NIV_R) ; cosinus au-delà duquel deux chemins sont côte à côte (6°)
  // point de Q le plus proche de (x, z) : distance, vecteur, direction
  function proche(x, z, Q) { let b = null;
    for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], ex = Q[i][0] - a[0], ez = Q[i][1] - a[1], l = Math.hypot(ex, ez); if (l < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (l * l))), dx = a[0] + ex * t - x, dz = a[1] + ez * t - z, d = Math.hypot(dx, dz);
      if (!b || d < b.d) b = { d, dx, dz, tx: ex / l, tz: ez / l }; }
    return b; }
  /* Plus petit écart entre les axes de A et B là où ils sont côte à côte à moins de `lim`, null sinon. Un raccord (contact qui touche un nœud commun, ou deux nœuds voisins
     reliés par un troisième chemin : `relie`) ne compte que s'il devient parallèle : une fourche ou une suite n'est pas une collision. Un croisement non plus : la largeur n'y change rien. */
  function ecart(A, B, lim, relie) { const C = A.p.filter((a, i) => B.p.some((b, j) => A.nd[i] === B.nd[j] || Math.hypot(a[0] - b[0], a[1] - b[1]) < NOEUD && relie(A.nd[i], B.nd[j]))); let min = null, run = [];
    const fin = () => { const raccord = run.some(q => q.pres), L = run.filter(q => !q.pres && (!raccord || q.para)); if (L.length * PAS >= CONTACT) min = Math.min(min ?? 1e9, ...L.map(q => q.d)); run = []; };
    for (let i = 1; i < A.p.length; i++) { const a = A.p[i - 1], b = A.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      for (let s = PAS / 2; s < l; s += PAS) { const x = a[0] + tx * s, z = a[1] + tz * s, q = proche(x, z, B.p), pres = C.some(c => Math.hypot(c[0] - x, c[1] - z) < NOEUD), dot = q ? Math.abs(q.tx * tx + q.tz * tz) : 0;
        if (q && q.d < lim && (pres || q.d > .2 && dot > .7 && Math.abs(q.dx * tx + q.dz * tz) < .5 * q.d)) run.push({ d: q.d, pres, para: dot > PARA }); else fin(); } }
    fin(); return min; }
  /* L : [{id, hw (highway), p (tracé), nd (nœuds), r (niveau), br (passerelle), file, w (width ou est_width d'OSM, 0 sinon), we (largeur d'un escalier déduite de ses voisins)}].
     Rend {impWidths, reste : [[chemin, voisin, écart entre axes]…] chevauchements qui restent : largeur d'OSM, jamais changée, ou largeur minimale atteinte}. */
  function largeursImport(L) {
    const wf = Math.min(1e9, ...L.filter(o => o.file && o.w).map(o => o.w)); // la file sans width prend la plus petite de la file (decor-file.js)
    const CH = new Map(); L.forEach((o, k) => o.nd.forEach(n => CH.has(n) ? CH.get(n).add(k) : CH.set(n, new Set([k])))); const relie = (a, b) => [...CH.get(a)].some(k => CH.get(b).has(k));
    const W = []; for (const o of L) { if (!REGLE.test(o.hw)) continue; const allee = /^(footway|pedestrian)$/.test(o.hw), esc = o.hw === 'steps', sol = o.file && !esc && !o.br;
      const def = o.w || (esc ? o.we || LARG.escalier : sol && wf < 1e9 ? wf : o.br ? LARG.passerelle : o.file && o.r > 0 ? LARG.file : allee || o.file ? LARG.allee : LARG[o.hw]);
      const m = o.br ? LARG.margeP : allee && !(o.file && o.r > 0) ? LARG.marge : 0, X = o.p.map(q => q[0]), Z = o.p.map(q => q[1]); // file en étage : sans sable dessous
      W.push(Object.assign({}, o, { def, m, D: def + m, esc, fixe: !!o.w, min: esc ? MIN_ESC : MIN, best: def, b: [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)] })); }
    const reste = [];
    for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) { const A = W[i], B = W[j], lim = (A.D + B.D) / 2;
      if (A.r !== B.r || A.file && B.file && !A.w && !B.w || A.esc && B.esc && !A.w && !B.w) continue; // file contre file, escalier contre escalier : déjà adaptés au dessin, point par point (qwpCalc, stairWidths)
      if (A.b[0] - lim > B.b[1] || B.b[0] - lim > A.b[1] || A.b[2] - lim > B.b[3] || B.b[2] - lim > A.b[3]) continue;
      const a = ecart(A, B, lim, relie), b = ecart(B, A, lim, relie), d = a === null ? b : b === null ? a : Math.min(a, b); if (d === null) continue;
      const m = d - JEU; for (const [o, v] of [[A, B], [B, A]]) if (!o.fixe) { // chacun sa moitié ; plus si le voisin prend moins, le reste s'il est fixe
        const w = Math.max(o.min, Math.floor(((v.fixe || v.D < m ? 2 * m - v.D : m) - o.m) * 10 + 1e-6) / 10); if (w < o.best) { o.best = w; o.v = v.id; } }
      const pris = o => o.fixe ? o.def : o.min; if ((pris(A) + pris(B)) / 2 > d + .05) reste.push([A.w ? A : B, A.w ? B : A, d]); }
    return { impWidths: W.filter(o => o.v).map(o => [o.best, o.id, o.v]), reste };
  }
  Object.assign(I, { LARG, largeursImport });
})(typeof module === 'object' && module.exports ? require('./socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
