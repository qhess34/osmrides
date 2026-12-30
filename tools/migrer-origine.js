#!/usr/bin/env node
'use strict';
// Migration d'une attraction vers l'origine du repère lue dans OSM (convergence, étape 2 ; docs/ref/import-osm.md « Origine du repère »).
//   node tools/migrer-origine.js <extrait.osm|.json|.json.gz>[,…] <jeu>/lieux/<type>/<lieu>/<el>.fiche.json [--rel=<id>] [--ecrire]
// Origine visée : premier nœud de la gare (editor/import-osm.js origineOSM ; relation = site_rel de la fiche, --rel, sinon celle qui contient le tronçon de départ).
// Tout ce qui est en coordonnées est décalé d'UN bloc (x' = x - px, z' = z - pz ; (px, pz) = nouvelle origine dans l'ancien repère) :
//   fiche (origin, bbox), <el>.data.js (tracé, chemins, bâtiments, décor…), <el>.game.js (barrières, salles, quais, décors, étiquettes, cadrage, caméras, postes),
//   <el>.js (SITE : littéraux de coordonnées, voir decaleSite), lieu.js (LIEU.origines de l'attraction, s'il y en a).
// Ce qui ne dépend pas du repère (abscisses s, profils, longueurs, angles, décalages latéraux des rails mobiles, repère local des salles) n'est pas touché.
// Le changement d'échelle est-ouest dû à la latitude de la nouvelle origine (cos(lat)) est négligé : < 2 mm sur 300 m. Valeurs décalées arrondies à 0,01 m.
// Sans --ecrire : affiche le décalage, les écarts et la vérification de SITE (évalué avant / après), n'écrit rien.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm'), I = require('../editor/import-osm.js');
const r2 = v => Math.round(v * 100) / 100 + 0; // + 0 : pas de -0
const fmt = v => { const r = r2(v); return String(r === 0 ? 0 : r); };

// ── <el>.data.js : structure de l'import (editor/import-osm.js build) ──
const NEUTRE_DATA = ['tunnels', 'inversions', 'elements', 'stations', 'ele', 'trackNodes', 'levels', 'yardLv', 'othersLv', 'src', 'pathTags'];
function decaleData(O, px, pz) {
  const n = { v: 0 }, X = v => { n.v++; return r2(Number(v) - px); }, Z = v => { n.v++; return r2(Number(v) - pz); };
  const pt = p => { const q = p.slice(); q[0] = X(p[0]); q[1] = Z(p[1]); return q; }, pts = P => P.map(pt);
  const o = {};
  for (const k of Object.keys(O)) {
    const v = O[k];
    if (v == null || NEUTRE_DATA.includes(k)) o[k] = v;
    else if (k === 'cps') o[k] = v.map(c => { const q = c.slice(); q[0] = X(c[0]); q[2] = Z(c[2]); return q; });
    else if (k === 'widths' || k === 'estWidths') o[k] = v.map(w => { const q = w.slice(); q[1] = pts(w[1]); return q; });
    else if (k === 'doors' || k === 'barriers' || k === 'trees') o[k] = v.map(pt);
    else if (k === 'pois') o[k] = v.map(w => { const q = w.slice(); q[0] = pt(w[0]); return q; });
    else if (k === 'others') o[k] = v.map(pts);
    else if (k === 'paths' || k === 'polys') { o[k] = {}; for (const j of Object.keys(v)) o[k][j] = pts(v[j]); }
    else if (k === 'ctl') o[k] = v.map(c => Object.assign({}, c, { x: X(c.x), z: Z(c.z) }));
    else if (['feats', 'stairs', 'deco', 'movs', 'attrs'].includes(k)) o[k] = v.map(f => { const q = Object.assign({}, f); if (f.p) q.p = pts(f.p); if (k === 'feats' && Array.isArray(f.h)) q.h = f.h.map(pts); return q; });
    else throw new Error('OSM.' + k + ' : clé inconnue de l\'outil (coordonnées ?) : migration refusée');
  }
  return { data: o, n: n.v };
}

// ── <el>.game.js : clés de GAME en coordonnées (editor/schema.js, engine/*/schema*.js) ──
const NEUTRE_GAME = ['version', 'queueEntry', 'look', 'board', 'profile', 'tunnels'];
const NEUTRE_SITE = ['goal', 'text', 'strike', 'kind', 'car', 'lift', 'trains', 'track', 'trough', 'phys', 'lap', 'stopBack', 'maxRun', 'holdBack', 'dropAfter', 'loadSide', 'preBrake', 'zones', 'yard', 'catwalks', 'movs', 'plat', 'station'];
function decaleGame(G, px, pz) {
  const n = { v: 0 }, X = v => { n.v++; return r2(v - px); }, Z = v => { n.v++; return r2(v - pz); }, xz = o => Object.assign({}, o, { x: X(o.x), z: Z(o.z) });
  const o = {};
  for (const k of Object.keys(G)) {
    const v = G[k];
    if (NEUTRE_GAME.includes(k)) o[k] = v;
    else if (k === 'barriers' || k === 'labels') { o[k] = {}; for (const j of Object.keys(v)) o[k][j] = typeof v[j].x === 'number' ? xz(v[j]) : v[j]; } // {off:true}, étiquette sans x : inchangées
    else if (k === 'controlRooms' || k === 'decors') o[k] = v.map(xz); // beacon / label des salles : repère local de la salle, inchangés
    else if (k === 'boardAreas') o[k] = v.map(a => Object.assign({}, a, { pts: a.pts.map(p => [X(p[0]), Z(p[1])]) }));
    else if (k === 'site') {
      o.site = {};
      for (const j of Object.keys(v)) {
        const s = v[j];
        if (NEUTRE_SITE.includes(j)) o.site[j] = s;
        else if (j === 'view') o.site.view = Object.assign({}, s, { x: X(s.x), z: Z(s.z), bounds: [X(s.bounds[0]), X(s.bounds[1]), Z(s.bounds[2]), Z(s.bounds[3])] });
        else if (j === 'cams') { o.site.cams = {}; for (const c of Object.keys(s)) o.site.cams[c] = s[c] && typeof s[c].x === 'number' ? xz(s[c]) : s[c]; }
        else if (j === 'jobsites') { o.site.jobsites = {}; for (const c of Object.keys(s)) o.site.jobsites[c] = [X(s[c][0]), Z(s[c][1])]; }
        else throw new Error('GAME.site.' + j + ' : clé inconnue de l\'outil : migration refusée');
      }
    } else throw new Error('GAME.' + k + ' : clé inconnue de l\'outil : migration refusée');
  }
  return { game: o, n: n.v };
}

// ── <el>.js (SITE écrit à la main) : réécriture des littéraux de coordonnées, le reste au caractère près ──
// Règles (convention du moteur : x est, z sud, mètres) : objet littéral à clés x et z numériques (caméras, étiquettes, cadrage) ; tableau littéral de 2 nombres = point [x, z]
// (hors clés d'abscisses NON_POINT) ; [x, z, r] de stationAt, fade, booth ; bounds [x0, x1, z0, z1] ; appel d'une fonction locale déclarée avec des paramètres nommés x / z
// (« at(x, z) », « onGarage(x) ») ; « p[0] ± c » / « p[1] ± c » (distance à un point écrit en dur). Le résultat est vérifié en évaluant SITE avant / après (verifieSite).
const NON_POINT = ['s', 'keep', 'flat', 'profile', 'lo', 'hi', 'range', 'trim', 'zones', 'car', 'trains', 'phys', 'track', 'trough', 'lift', 'plat', 'tunnels', 'inversions'];
const TRIPLE = ['stationAt', 'fade', 'booth'];
function tokens(src) {
  const T = []; let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === '"' || c === '\'' || c === '`') { let j = i + 1; while (src[j] !== c) j += src[j] === '\\' ? 2 : 1; T.push({ t: 'str', v: src.slice(i, j + 1), s: i, e: j + 1 }); i = j + 1; continue; }
    const m = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(src.slice(i, i + 40));
    if (m) { T.push({ t: 'num', v: m[0], s: i, e: i + m[0].length }); i += m[0].length; continue; }
    const id = /^[A-Za-z_$][\w$]*/.exec(src.slice(i, i + 80));
    if (id) { T.push({ t: 'id', v: id[0], s: i, e: i + id[0].length }); i += id[0].length; continue; }
    const op = /^(=>|===|!==|==|!=|<=|>=|&&|\|\||\?\?|\.\.\.|[-+*/%<>=!?:.,;(){}\[\]&|^~])/.exec(src.slice(i, i + 3));
    T.push({ t: 'op', v: op ? op[0] : c, s: i, e: i + (op ? op[0].length : 1) }); i += op ? op[0].length : 1;
  }
  return T;
}
// arbre des parenthèses : groupe = {g: '(' '[' '{', k: indice du jeton ouvrant, segs: [[élément…]…] séparés par les virgules}, élément = jeton ou groupe
function groupes(T) {
  let k = 0; const CL = { '(': ')', '[': ']', '{': '}' };
  function seq(close) { const segs = [[]]; while (k < T.length) { const t = T[k]; if (t.t === 'op' && t.v === close) { k++; return segs; } if (t.t === 'op' && t.v === ',') { segs.push([]); k++; continue; } if (t.t === 'op' && CL[t.v]) { const g = { g: t.v, k }; k++; g.segs = seq(CL[t.v]); segs[segs.length - 1].push(g); continue; } segs[segs.length - 1].push(t); k++; } return segs; }
  return seq(null);
}
function decaleSite(src, px, pz) {
  const T = tokens(src), racine = groupes(T), rep = [], vus = new Set(); let n = 0;
  const num = seg => { const s = seg.filter(e => !e.g); if (seg.length === 1 && seg[0].t === 'num') return { v: Number(seg[0].v), s: seg[0].s, e: seg[0].e }; if (seg.length === 2 && seg[0].t === 'op' && (seg[0].v === '-' || seg[0].v === '+') && seg[1].t === 'num') return { v: (seg[0].v === '-' ? -1 : 1) * Number(seg[1].v), s: seg[0].s, e: seg[1].e }; return s && null; };
  const pose = (q, d) => { if (!q || vus.has(q.s)) return; vus.add(q.s); rep.push({ s: q.s, e: q.e, v: fmt(q.v - d) }); n++; };
  // fonctions locales à paramètres x / z : « nom=(x,z)=> » ou « nom=x=> »
  const fx = {}; for (let k = 0; k + 2 < T.length; k++) if (T[k].t === 'id' && T[k + 1].v === '=') {
    if (T[k + 2].t === 'id' && T[k + 3] && T[k + 3].v === '=>' && /^[xz]$/.test(T[k + 2].v)) fx[T[k].v] = [T[k + 2].v];
    else if (T[k + 2].v === '(') { const P = []; let j = k + 3; while (T[j] && T[j].v !== ')') { if (T[j].t === 'id') P.push(T[j].v); j++; } if (T[j + 1] && T[j + 1].v === '=>' && P.some(p => /^[xz]$/.test(p))) fx[T[k].v] = P; } }
  const prev = (seg, i) => i > 0 ? seg[i - 1] : null;
  function walk(segs, cle) {
    for (const seg of segs) for (let i = 0; i < seg.length; i++) {
      const el = seg[i]; if (!el.g) continue;
      const av = prev(seg, i), indice = el.g === '[' && av && (av.g === '[' || av.g === '(' || (av.t === 'id') || (av.t === 'op' && av.v === ']'));
      if (el.g === '{') {
        const bloc = av && ((av.t === 'op' && av.v === '=>') || av.g === '(');
        if (bloc) { walk(el.segs, cle); continue; }
        const E = el.segs.map(s => s.length > 2 && (s[0].t === 'id' || s[0].t === 'str') && s[1].t === 'op' && s[1].v === ':' ? { k: s[0].v.replace(/^['"]|['"]$/g, ''), val: s.slice(2) } : null);
        const ex = E.find(x => x && x.k === 'x'), ez = E.find(x => x && x.k === 'z');
        if (ex && ez && num(ex.val) && num(ez.val)) { pose(num(ex.val), px); pose(num(ez.val), pz); }
        el.segs.forEach((s, j) => walk([E[j] ? E[j].val : s], E[j] ? E[j].k : cle));
      } else if (el.g === '[' && !indice) {
        const V = el.segs.map(num), tous = V.length && V.every(Boolean);
        if (tous && V.length === 4 && cle === 'bounds') { pose(V[0], px); pose(V[1], px); pose(V[2], pz); pose(V[3], pz); }
        else if (tous && V.length === 3 && TRIPLE.includes(cle)) { pose(V[0], px); pose(V[1], pz); }
        else if (tous && V.length === 2 && !NON_POINT.includes(cle)) { pose(V[0], px); pose(V[1], pz); }
        else walk(el.segs, cle);
      } else if (el.g === '[' && indice) {
        const V = el.segs.length === 1 ? num(el.segs[0]) : null, op = seg[i + 1], c = seg[i + 2];
        if (V && (V.v === 0 || V.v === 1) && op && op.t === 'op' && (op.v === '+' || op.v === '-') && c && c.t === 'num' && !(seg[i + 3] && seg[i + 3].t === 'op' && /^[*/]$/.test(seg[i + 3].v))) {
          const d = V.v === 0 ? px : pz, k0 = Number(c.v) * (op.v === '+' ? 1 : -1), k1 = r2(k0 + d); // p[0] + k : k = -X ; X' = X - d -> k' = k + d
          if (!vus.has(op.s)) { vus.add(op.s); rep.push({ s: op.s, e: c.e, v: (k1 < 0 ? '-' : '+') + fmt(Math.abs(k1)) }); n++; }
        } else walk(el.segs, cle);
      } else if (el.g === '(' && av && av.t === 'id' && fx[av.v]) {
        const P = fx[av.v]; el.segs.forEach((s, j) => { const q = num(s); if (q && P[j] === 'x') pose(q, px); else if (q && P[j] === 'z') pose(q, pz); else walk([s], cle); });
      } else walk(el.segs, cle);
    }
  }
  walk(racine, null);
  rep.sort((a, b) => b.s - a.s); let out = src; for (const r of rep) out = out.slice(0, r.s) + r.v + out.slice(r.e);
  return { src: out, n };
}

// ── vérification : SITE évalué avec les anciennes données et l'ancien texte, puis avec les nouvelles ; chaque point [x, z(, …)] et chaque objet {x, z} doit être décalé de (-px, -pz),
// tout autre nombre inchangé. Rend les écarts (chemin, avant, après).
function evalue(data, site, lieu) { const c = { console }; vm.createContext(c); for (const t of [data, lieu, site].filter(Boolean)) vm.runInContext(t.replace(/^\s*const (SITE|OSM|GAME|LIEU)\s*=/m, 'globalThis.$1='), c); return c.SITE; }
function verifieSite(A, B, px, pz) {
  const E = [], nb = v => typeof v === 'number', tol = 1e-6; // décalage au cm, valeurs au cm : exact
  (function cmp(a, b, p) {
    if (nb(a) && nb(b)) { if (Math.abs(a - b) > 1e-9) E.push({ p, a, b, quoi: 'nombre changé' }); return; }
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) { E.push({ p, a: a.length, b: b.length, quoi: 'longueur' }); return; }
      const der = (/\.([A-Za-z_$][\w$]*)$/.exec(p) || [])[1]; if (NON_POINT.includes(der)) { a.forEach((v, i) => cmp(v, b[i], p + '[' + i + ']')); return; } // abscisses, couleurs : inchangées
      if (a.length >= 2 && a.length <= 3 && nb(a[0]) && nb(a[1]) && nb(b[0]) && nb(b[1])) { const k = /bounds$/.test(p) ? null : 1; if (k) { if (Math.abs(b[0] - a[0] + px) > tol || Math.abs(b[1] - a[1] + pz) > tol) E.push({ p, a, b, quoi: 'point non décalé d\'un bloc' }); if (a.length === 3 && Math.abs(a[2] - b[2]) > 1e-9) E.push({ p, a, b, quoi: '3e valeur changée' }); return; } }
      if (/bounds$/.test(p) && a.length === 4) { const d = [px, px, pz, pz]; a.forEach((v, i) => { if (Math.abs(b[i] - v + d[i]) > tol) E.push({ p, a, b, quoi: 'bounds' }); }); return; }
      a.forEach((v, i) => cmp(v, b[i], p + '[' + i + ']')); return;
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      const K = Object.keys(a); if (K.join() !== Object.keys(b).join()) E.push({ p, quoi: 'clés', a: K.join(), b: Object.keys(b).join() });
      if (nb(a.x) && nb(a.z)) { if (Math.abs(b.x - a.x + px) > tol || Math.abs(b.z - a.z + pz) > tol) E.push({ p, a: [a.x, a.z], b: [b.x, b.z], quoi: '{x, z} non décalé' }); }
      for (const k of K) if (!((k === 'x' || k === 'z') && nb(a.x) && nb(a.z))) cmp(a[k], b[k], p + '.' + k);
      return;
    }
    if (typeof a === 'function' || typeof b === 'function') return;
    if (a !== b) E.push({ p, a, b, quoi: 'valeur' });
  })(A, B, 'SITE');
  return E;
}

// ── migration d'une attraction ──
function migre(els, fichePath, opt) {
  opt = opt || {};
  const dir = path.dirname(fichePath), el = path.basename(fichePath).replace(/\.fiche\.json$/, ''), lu = f => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch (e) { return null; } };
  const ficheTxt = fs.readFileSync(fichePath, 'utf8'), F = JSON.parse(ficheTxt);
  const R = I.origineOSM(els, Number.isInteger(F.site_rel) || opt.rel ? { rel: opt.rel || F.site_rel } : { start_way: F.start_way, track_ways: F.track_ways });
  // décalage arrondi au centimètre : UNE translation exacte pour toutes les valeurs (les données de l'import sont au cm ou au dm : aucune n'est réarrondie, formes et distances
  // gardées au caractère près) ; la nouvelle origine est le nœud OSM exact : l'écart (≤ 5 mm) est sous la précision de l'import
  const [lat0, lon0] = F.origin, kx = 111320 * Math.cos(lat0 * Math.PI / 180), pxE = (R.origin[1] - lon0) * kx, pzE = -(R.origin[0] - lat0) * 111320, px = r2(pxE), pz = r2(pzE);
  const res = { el, regle: R, avant: F.origin, px, pz, pxE, pzE, fichiers: {}, ecarts: [], nData: 0, nSite: 0 };
  if (Math.hypot(px, pz) < .005) return res; // déjà dans le repère de la règle
  // fiche : origin et bbox, réécrits à leur place (le reste au caractère près)
  // bbox (zone gardée à l'import, m) : même zone, arrondie vers l'extérieur au mètre comme la fiche déduite (deduceSpec)
  const B = F.bbox, nb = [Math.floor(r2(B[0] - px)), Math.ceil(r2(B[1] - px)), Math.floor(r2(B[2] - pz)), Math.ceil(r2(B[3] - pz))], F2 = Object.assign({}, F, { origin: R.origin.slice(), bbox: nb });
  // nombres remplacés un à un dans le texte des tableaux origin et bbox (mise en page de la fiche gardée, le reste au caractère près)
  const place = (t, cle, V) => t.replace(new RegExp('("' + cle + '"\\s*:\\s*)\\[[^\\]]*\\]'), m => { let k = 0; return m.replace(/-?\d+(\.\d+)?(e[+-]?\d+)?(?![^\[]*")/gi, () => String(V[k++])); });
  res.fichiers[el + '.fiche.json'] = place(place(ficheTxt, 'origin', F2.origin), 'bbox', nb);
  if (JSON.stringify(JSON.parse(res.fichiers[el + '.fiche.json'])) !== JSON.stringify(F2)) throw new Error('fiche : réécriture de origin / bbox incorrecte');
  const data = lu(el + '.data.js'), D = decaleData(I.parseData(data), px, pz), dataN = I.text(D.data); // en-tête du fichier : celui de l'import (aller-retour exact vérifié)
  res.fichiers[el + '.data.js'] = dataN; res.nData = D.n;
  const game = lu(el + '.game.js'); if (game) { const k = game.indexOf('const GAME = '), G = decaleGame(JSON.parse(game.slice(k + 13).replace(/;\s*$/, '')), px, pz); res.fichiers[el + '.game.js'] = game.slice(0, k) + 'const GAME = ' + JSON.stringify(G.game, null, 2) + ';\n'; res.nGame = G.n; }
  const site = lu(el + '.js'), S = decaleSite(site, px, pz), lieu = lu('lieu.js');
  // une ligne en tête de SITE : les coordonnées citées dans les commentaires écrits à la main restent dans l'ancien repère
  const sg = v => (v <= 0 ? '+ ' : '- ') + String(Math.abs(r2(v))).replace('.', ','), note = '// Repère (0, 0) : premier nœud de la gare OSM n' + R.node + ' (tools/migrer-origine.js, ' + (opt.date || new Date().toISOString().slice(0, 10)) + ' : x ' + sg(px) + ', z ' + sg(pz) + ' m) ; les coordonnées citées dans les commentaires plus bas sont dans l\'ancien repère.\n';
  const kS = S.src.indexOf('const SITE='), siteN = S.n && kS >= 0 && !S.src.includes('// Repère (0, 0) : premier nœud de la gare') ? S.src.slice(0, kS) + note + S.src.slice(kS) : S.src;
  res.fichiers[el + '.js'] = siteN; res.nSite = S.n;
  if (lieu && /"origines"/.test(lieu)) { const k = lieu.indexOf('const LIEU = '), L = JSON.parse(lieu.slice(k + 13).replace(/;\s*$/, '')); if (L.origines && L.origines[el]) { L.origines[el] = R.origin.slice(); res.fichiers['lieu.js'] = lieu.slice(0, k) + 'const LIEU = ' + JSON.stringify(L, null, 2) + ';\n'; } }
  res.ecarts = verifieSite(evalue(data, site, lieu), evalue(dataN, siteN, lieu), px, pz);
  if (opt.ecrire) for (const [f, t] of Object.entries(res.fichiers)) if (t !== lu(f)) fs.writeFileSync(path.join(dir, f), t);
  return res;
}
const lit = f => /\.gz$/.test(f) ? zlib.gunzipSync(fs.readFileSync(f)).toString('utf8') : fs.readFileSync(f, 'utf8');
module.exports = { decaleData, decaleGame, decaleSite, verifieSite, evalue, migre, lit };

if (require.main === module) {
  const a = process.argv.slice(2), pos = a.filter(x => !x.startsWith('--')), opt = k => (a.find(x => x.startsWith('--' + k + '=')) || '').slice(k.length + 3);
  if (pos.length < 2) { console.error('usage : node tools/migrer-origine.js <extrait.osm|.json|.json.gz>[,…] <jeu>/lieux/<type>/<lieu>/<el>.fiche.json [--rel=<id>] [--ecrire]'); process.exit(2); }
  const els = I.mergeElements(pos[0].split(',').map(lit));
  const r = migre(els, pos[1], { rel: opt('rel') ? Number(opt('rel')) : null, ecrire: a.includes('--ecrire') });
  console.log(r.el + ' : origine ' + r.avant.join(', ') + ' -> ' + r.regle.origin.join(', ') + ' (premier nœud de la gare n' + r.regle.node + ', w' + r.regle.way + ', relation r' + r.regle.rel + ')');
  const sg = v => (v <= 0 ? '+ ' : '- ') + Math.abs(v).toFixed(2);
  console.log('décalage : x\' = x ' + sg(r.px) + ', z\' = z ' + sg(r.pz) + ' m (' + Math.hypot(r.px, r.pz).toFixed(2) + ' m ; exact : ' + (r.pxE || 0).toFixed(4) + ', ' + (r.pzE || 0).toFixed(4) + ') ; valeurs décalées : data ' + r.nData + ', GAME ' + (r.nGame || 0) + ', SITE ' + r.nSite);
  console.log('vérification de SITE évalué (avant / après) : ' + (r.ecarts.length ? r.ecarts.length + ' écart(s)' : 'tout décalé d\'un bloc, le reste identique'));
  for (const e of r.ecarts.slice(0, 40)) console.log('  ' + e.quoi + ' ' + e.p + ' : ' + JSON.stringify(e.a) + ' -> ' + JSON.stringify(e.b));
  if (!Object.keys(r.fichiers).length) console.log('déjà dans le repère de la règle : rien à faire');
  else console.log(a.includes('--ecrire') ? 'écrit : ' + Object.keys(r.fichiers).join(', ') : '(rien écrit : --ecrire pour écrire)');
  process.exit(r.ecarts.length ? 1 : 0);
}
