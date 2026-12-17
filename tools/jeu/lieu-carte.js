'use strict';
/* MODÈLE pour un dépôt de jeu (à copier avec lieu.html et lieu.js) : fonctions PURES de la carte de la page du lieu (docs/ref/lieu-complet.md, étape 4). Aucun accès à la page, testées par tools/lieu-carte-test.js.
   Repère de la carte : mètres, x vers l'est, y vers le nord. Une polyligne est un tableau plat [x0, y0, x1, y1, …].
   - niveau(pm) : niveau de dessin selon l'échelle pm (pixels par mètre) : 'lieu' (zoom large : emprise, chemins principaux, bâtiments simplifiés, un symbole par attraction) ou 'quartier'
     (zoom intermédiaire : plan complet et tracé simplifié du circuit de chaque attraction) ; le plein détail n'est pas un niveau de dessin : un clic ouvre l'attraction dans son cadre.
     Seuil S_QUARTIER = 0,3 px/m (ESTIMÉ : un circuit de 500 m y fait 150 px de long, assez pour être lu).
   - simplifier(p, tol) : Douglas-Peucker ; la polyligne rendue ne s'écarte jamais de plus de tol (mètres) de l'originale ; extrémités gardées.
   - grille(cote) : grille de culling (cases de `cote` mètres) : ajouter(id, x0, y0, x1, y1), chercher(x0, y0, x1, y1, f) appelle f(id) une fois par objet dont la boîte touche la fenêtre.
   - planVers(PARK, dx, dy) : plan du lieu (plan.data.js, const PARK du dépôt de jeu : eau, pelouses, forêts, zones piétonnes, bâtiments, routes, chemins, escaliers ; x est, z sud, mètres depuis PARK.origin) converti
     dans le repère de la carte (X = dx + x, Y = dy − z) en éléments {k: couche, p: [polylignes], b: boîte} rangés dans une grille.
   DOMAINE SKIABLE (docs/ref/domaine-skiable.md, étape S2) :
   - niveauDomaine(pm) : 'domaine' (domaine entier, pm < 0,06 px/m), 'secteur' (0,06 à 0,5), 'detail' (≥ 0,5) ; seuils ESTIMÉS (à 0,06 px/m une remontée de 1 km fait 60 px ; à 0,5 deux pylônes à 100 m font 50 px).
   - domaineVers(P, dx, dy, styleDe) : pistes, remontées et emprise de plan.data.js (`PARK.pistes`, `PARK.remontees`, `PARK.emprise`) converties dans le repère de la carte et rangées dans UNE grille de 500 m.
     Piste = {k:'piste', id, nom, diff, type, st (styleDe(diff, type) : teinte, pointille, discret, cle, libelle), p: [polylignes], b, s: {}} ; remontée = {k:'rem', id, nom, cat, p: [tracé], g: [[X, Y]] gares,
     py: [[X, Y]] pylônes, b, mid: [X, Y], long} ; `emprise` = anneaux ; `rem` = remontées par identifiant. `styleDe` = pisteStyle de types-osm.js (sinon gris neutre).
   - tolPow2(rs) : tolérance de simplification (mètres) à 1 pixel près, puissance de 2 ; piste.s[tol] garde le tracé simplifié (calculé une fois par tolérance). */
const CARTE = (() => {
  const S_QUARTIER = .3, MARGE_CHARGE = 150; // MARGE_CHARGE : une attraction est lue quand son origine est à moins de 150 m de la vue (ESTIMÉ : portée d'un circuit autour de sa gare)
  const niveau = pm => pm >= S_QUARTIER ? 'quartier' : 'lieu';
  const d2seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l > 0 ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = ax + t * dx - px, y = ay + t * dy - py; return x * x + y * y; };
  function simplifier(p, tol) {
    const n = p.length >> 1; if (n <= 2) return Float32Array.from(p);
    const garde = new Uint8Array(n), t2 = tol * tol, pile = [0, n - 1]; garde[0] = garde[n - 1] = 1;
    while (pile.length) { const b = pile.pop(), a = pile.pop(); let dm = -1, im = -1;
      for (let i = a + 1; i < b; i++) { const d = d2seg(p[2 * i], p[2 * i + 1], p[2 * a], p[2 * a + 1], p[2 * b], p[2 * b + 1]); if (d > dm) { dm = d; im = i; } }
      if (dm > t2) { garde[im] = 1; pile.push(a, im, im, b); } }
    let m = 0; for (let i = 0; i < n; i++) m += garde[i]; const r = new Float32Array(2 * m); let j = 0;
    for (let i = 0; i < n; i++) if (garde[i]) { r[j++] = p[2 * i]; r[j++] = p[2 * i + 1]; } return r;
  }
  const boite = p => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < p.length; i += 2) { const x = p[i], y = p[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; };
  const touche = (b, x0, y0, x1, y1) => b[0] <= x1 && b[2] >= x0 && b[1] <= y1 && b[3] >= y0;
  const distPoly = (px, py, p) => { let m = Infinity; for (let i = 2; i < p.length; i += 2) { const d = d2seg(px, py, p[i - 2], p[i - 1], p[i], p[i + 1]); if (d < m) m = d; } return Math.sqrt(m); };
  function grille(cote) {
    const cases = new Map(), vu = []; let marque = 0; const cl = v => Math.floor(v / cote);
    return { ajouter(id, x0, y0, x1, y1) { for (let i = cl(x0); i <= cl(x1); i++) for (let j = cl(y0); j <= cl(y1); j++) { const c = i + ',' + j; let a = cases.get(c); if (!a) cases.set(c, a = []); a.push(id); } },
      chercher(x0, y0, x1, y1, f) { marque++; for (let i = cl(x0); i <= cl(x1); i++) for (let j = cl(y0); j <= cl(y1); j++) { const a = cases.get(i + ',' + j); if (a) for (const id of a) if (vu[id] !== marque) { vu[id] = marque; f(id); } } } };
  }
  const COUCHES = { surface: ['forest', 'lawn', 'plaza', 'water', 'rock', 'bld'], ligne: ['roads', 'paths', 'steps'] };
  function planVers(P, dx, dy) {
    const elts = [], g = grille(150), conv = a => { const r = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { r[i] = dx + a[i]; r[i + 1] = dy - a[i + 1]; } return r; };
    const ajoute = (k, polys, canal) => { const p = polys.filter(a => a && a.length >= 4).map(conv); if (!p.length) return; const b = [Infinity, Infinity, -Infinity, -Infinity];
      for (const a of p) { const c = boite(a); b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[2]); b[3] = Math.max(b[3], c[3]); }
      g.ajouter(elts.length, b[0], b[1], b[2], b[3]); elts.push({ k, p, b }); };
    for (const k of COUCHES.surface) for (const f of (P && P[k]) || []) { if (!Array.isArray(f)) continue; ajoute(k, f.filter(r => Array.isArray(r))); for (const r of f) if (r && !Array.isArray(r) && Array.isArray(r.l)) ajoute('canal', [r.l]); }
    for (const k of COUCHES.ligne) for (const l of (P && P[k]) || []) if (Array.isArray(l)) ajoute(k, [l]);
    return { elts, grille: g };
  }
  const S_SECTEUR = .06, S_DETAIL = .5, niveauDomaine = pm => pm >= S_DETAIL ? 'detail' : pm >= S_SECTEUR ? 'secteur' : 'domaine';
  const tolPow2 = rs => Math.pow(2, Math.max(0, Math.ceil(Math.log2(1.2 / rs))));
  const GRIS = { teinte: '#8a8f96', pointille: null, discret: false, cle: 'inconnue', libelle: 'piste' };
  function domaineVers(P, dx, dy, styleDe) {
    const elts = [], g = grille(500), rem = {}, emprise = [], conv = a => { const r = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { r[i] = dx + a[i]; r[i + 1] = dy - a[i + 1]; } return r; };
    const range = (polys) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const a of polys) { const c = boite(a); b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[2]); b[3] = Math.max(b[3], c[3]); } return b; };
    const ajoute = e => { g.ajouter(elts.length, e.b[0], e.b[1], e.b[2], e.b[3]); elts.push(e); };
    for (const p of (P && P.pistes) || []) { if (!p || !Array.isArray(p.l)) continue; const polys = p.l.filter(a => Array.isArray(a) && a.length >= 4).map(conv); if (!polys.length) continue;
      ajoute({ k: 'piste', id: p.id, nom: p.nom || '', diff: p.diff, type: p.type, st: (styleDe ? styleDe(p.diff, p.type) : null) || GRIS, p: polys, b: range(polys), s: {} }); }
    for (const r of (P && P.remontees) || []) { if (!r || !Array.isArray(r.l) || r.l.length < 4) continue; const t = conv(r.l), pt = a => [dx + a[0], dy - a[1]], k = (t.length >> 2) * 2;
      const e = { k: 'rem', id: r.id, nom: r.nom || '', cat: r.cat || 'autre', p: [t], g: (r.g || []).map(q => [dx + q.x, dy - q.z]), py: (r.py || []).map(pt), b: range([t]), mid: [t[k], t[k + 1]], long: r.long, s: {} };
      rem[r.id] = e; ajoute(e); }
    for (const e of (P && P.emprise) || []) for (const a of e.l || []) if (Array.isArray(a) && a.length >= 6) emprise.push(conv(a));
    return { elts, grille: g, rem, emprise };
  }
  return { S_QUARTIER, MARGE_CHARGE, S_SECTEUR, S_DETAIL, niveau, niveauDomaine, tolPow2, simplifier, boite, touche, distPoly, d2seg, grille, planVers, domaineVers };
})();
if (typeof module !== 'undefined') module.exports = CARTE;
