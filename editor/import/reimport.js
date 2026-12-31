'use strict';
/* Réimport sélectif par catégorie, aperçu avant / après, comptes. Partie de editor/import-osm.js (Node : require ; navigateur : self.ImportOSMParts). */
(function (I) {
  const { CATS, parseData, KEYCAT, SRCCAT, catOfFeat, dumps } = I; // des fichiers chargés avant
  // ── Réimport sélectif : fichier actuel (texte) + résultat de build, catégories choisies -> nouvel objet ; ce qui n'est pas choisi reste au caractère près ──
  const fkeys = list => { const seen = {}; return list.map(f => { const b = (f.id || '') + '|' + f.k; seen[b] = (seen[b] || 0) + 1; return b + '|' + seen[b]; }); };
  function merge(oldText, B, cats) {
    const sel = {}; for (const [c] of CATS) sel[c] = !!(cats ? cats.includes(c) : true);
    const N = B.res, circOK = B.ok.circuit;
    const full = CATS.every(([c]) => sel[c]) && circOK && !Object.keys(B.skipped.paths).length && !Object.keys(B.skipped.polys).length;
    if (!oldText) { if (!circOK) throw new Error('premier import impossible sans circuit'); return N; }
    if (full) return N;
    const O = parseData(oldText), out = {}, use = c => sel[c] && (c !== 'circuit' || circOK);
    const order = Object.keys(N).concat(Object.keys(O).filter(k => !(k in N)));
    for (const k of order) {
      const c = KEYCAT[k];
      if (k === 'feats') out.feats = mergeFeats(O.feats || [], N.feats || [], use);
      else if (k === 'src') { const s = {}, os = O.src || {}, ns = N.src || {};
        for (const q of Object.keys(ns).concat(Object.keys(os).filter(q => !(q in ns)))) { const cc = SRCCAT[q]; let v = cc && use(cc) && ns[q] != null ? ns[q] : os[q];
        if (q === 'paths' || q === 'polys') v = mergeDict(os[q], ns[q], use(cc), B.skipped[q]); if (v !== undefined && v !== null) s[q] = v; } out.src = s; }
      else if (k === 'paths' || k === 'polys') { const v = mergeDict(O[k], N[k], use(c), B.skipped[k]); if (v !== undefined) out[k] = v; }
      else if (k === 'attrs') { if (use('tags')) { const tr = circOK ? (N.attrs || []) : (N.attrs || []).concat((O.attrs || []).filter(a => a.role === 'track'));
        if (tr.length) out.attrs = tr; } else if (O.attrs) out.attrs = O.attrs; }
      else if (!c) { if (k in O) out[k] = O[k]; else out[k] = N[k]; }
      else if (use(c)) { if (k in N && N[k] !== null) out[k] = N[k]; }
      else if (k in O) out[k] = O[k];
    }
    // ordre des clés : celui du fichier actuel pour les clés gardées (diff minimal), nouvelles clés à leur place d'origine
    const res = {}; for (const k of Object.keys(O)) if (k in out) res[k] = out[k]; for (const k of Object.keys(out)) if (!(k in res)) res[k] = out[k];
    return res;
  }
  function mergeDict(o, n, use, skip) { if (!use) return o; if (n === undefined && !(skip && Object.keys(skip).length)) return undefined; const r = {};
    for (const k of Object.keys(n || {}).concat(Object.keys(o || {}).filter(k => !(k in (n || {}))))) {
    if (skip && skip[k] && o && k in o) r[k] = o[k]; else if (n && k in n) r[k] = n[k]; } return r; }
  function mergeFeats(OF, NF, use) { // objets gardés tels quels (catégorie non choisie), remplacés (choisie, étiquettes f.t comprises), ajoutés
    const ok = fkeys(OF), nk = fkeys(NF), nby = new Map(nk.map((k, i) => [k, NF[i]])), seen = new Set(), out = [];
    OF.forEach((f, i) => { const n = nby.get(ok[i]); if (!use(catOfFeat(f.k))) out.push(f); else if (n) { out.push(n); seen.add(ok[i]); } });
    NF.forEach((f, i) => { if (use(catOfFeat(f.k)) && !seen.has(nk[i])) out.push(f); });
    return out;
  }

  // ── Libellés lisibles de l'aperçu : nature de l'objet, étiquettes, géométrie ──
  const MAT = { steel: 'acier', metal: 'métal', concrete: 'béton', wood: 'bois', brick: 'brique', stone: 'pierre' };
  const NAT = { 'man_made=structure': 'Structure', 'man_made=tunnel': 'Tunnel', 'man_made=pier': 'Ponton', 'man_made=excavation': 'Tranchée', 'railway=platform': 'Quai',
    'highway=footway': 'Chemin', 'highway=path': 'Chemin', 'highway=steps': 'Escalier',
    'highway=pedestrian': 'Zone piétonne', 'highway=service': 'Voie de service', 'natural=water': 'Eau', 'amenity=fountain': 'Fontaine', 'waterway=canal': 'Canal', 'waterway=stream': 'Cours d\'eau',
      'waterway=river': 'Cours d\'eau', 'building=roof': 'Toit', 'amenity=shelter': 'Abri', 'landuse=grass': 'Pelouse', 'landuse=forest': 'Forêt',
    'natural=wood': 'Bois', 'natural=scrub': 'Broussailles', 'natural=rock': 'Rocher', 'barrier=wall': 'Mur', 'barrier=hedge': 'Haie', 'barrier=fence': 'Clôture',
      'amenity=parking': 'Parking' };
  function nature(f) { const k = f.k || '', m = f.t && MAT[f.t.material],
    b = NAT[k] || (/^building/.test(k) ? 'Bâtiment' :
    /^highway=/.test(k) ? 'Chemin' : /^waterway=/.test(k) ? 'Cours d\'eau' : /^landuse=/.test(k) ? 'Zone' : /^railway=/.test(k) ? 'Voie ferrée' : k || 'Objet');
    return b + (m && /^man_made=(structure|pier)$/.test(k) ? ' en ' + m : ''); }
  const FLAG = { n: 'nom', c: 'zone fermée', cv: 'couvert', lv: 'niveau', bh: 'hauteur du bâtiment', br: 'passerelle', w: 'largeur', in: 'fondu dans une zone piétonne' };
  const val = v => v === undefined || v === null ? '—' : typeof v === 'object' ? dumps(v) : String(v).replace(/\.0$/, '');
  const flat = p => Array.isArray(p) && Array.isArray(p[0]) && Array.isArray(p[0][0]) ? p.flat() : (p || []);
  function geomDiff(o, f) { const a = flat(o.p), b = flat(f.p); if (dumps(o.p) === dumps(f.p) && dumps(o.h) === dumps(f.h)) return null;
    if (a.length !== b.length) return 'tracé modifié : ' + a.length + ' → ' + b.length + ' points';
    let m = 0; a.forEach((q, i) => { m = Math.max(m, Math.hypot(q[0] - b[i][0], q[1] - b[i][1])); });
    return m > 0 ? 'déplacé de ' + (m < .05 ? 'moins de 0,1' : (Math.round(m * 10) / 10).toString().replace('.', ',')) + ' m au plus' : 'hauteurs modifiées'; }
  function featDiff(o, f) { const d = [], g = geomDiff(o, f); if (g) d.push(g);
    for (const q of ['n', 'c', 'cv', 'lv', 'bh', 'br', 'w',
      'in']) if (dumps(o[q]) !== dumps(f[q])) d.push(q === 'n' ? 'nom ' + val(o.n) + ' → ' + val(f.n) : FLAG[q] + ' : ' + val(o[q]) + ' → ' + val(f[q]));
    const ot = o.t || {}, ft = f.t || {};
      for (const q of [...new Set(Object.keys(ot).concat(Object.keys(ft)))].sort()) if (dumps(ot[q]) !== dumps(ft[q])) d.push(q + ' : ' + val(ot[q]) + ' → ' + val(ft[q]));
    if (dumps(o.v) !== dumps(f.v)) d.push('version ' + val(o.v) + ' → ' + val(f.v)); return d; }

  // ── Aperçu lisible avant / après, par catégorie ──
  function summary(oldText, newRes) {
    const O = oldText ? parseData(oldText) : {}, N = newRes, out = {}; for (const [c, l] of CATS) out[c] = { label: l, changes: [] };
    const S = v => dumps(v), nm = f => nature(f) + ' ' + (f.id || '?') + (f.n ? ' « ' + f.n + ' »' : '');
    const of = O.feats || [], nf = N.feats || [], ok = fkeys(of), nk = fkeys(nf), ob = new Map(ok.map((k, i) => [k, of[i]])), nb = new Map(nk.map((k, i) => [k, nf[i]]));
    for (const [k, f] of nb) { const c = catOfFeat(f.k), o = ob.get(k); if (!o) { out[c].changes.push('+ ' + nm(f)); continue; }
      const d = featDiff(o, f); if (d.length) out[c].changes.push('~ ' + nm(f) + ' : ' + d.join(', ')); }
    for (const [k, f] of ob) if (!nb.has(k)) out[catOfFeat(f.k)].changes.push('- ' + nm(f));
    const byId = (key, idOf, cat, label) => { const a = new Map((O[key] || []).map(x => [idOf(x), x])), b = new Map((N[key] || []).map(x => [idOf(x), x]));
      for (const [i, x] of b) { const y = a.get(i);
        if (!y) out[cat].changes.push('+ ' + label + ' ' + i); else if (S(x) !== S(y)) out[cat].changes.push('~ ' + label + ' ' + i); }
      for (const i of a.keys()) if (!b.has(i)) out[cat].changes.push('- ' + label + ' ' + i); };
    byId('stairs', x => x.id, 'chemins', 'escalier'); byId('doors', x => x[x.length - 2], 'chemins', 'entrée');
      byId('barriers', x => x[x.length - 2], 'chemins', 'barrière OSM');
    byId('widths', x => x[2], 'chemins', 'largeur de chemin'); byId('estWidths', x => x[2], 'chemins', 'largeur estimée de chemin'); byId('pois', x => x[x.length - 2], 'decor', 'point nommé');
    { const m = v => String(Number(v)).replace('.', ',') + ' m', a = new Map((O.impWidths || []).map(x => [x[1], x])), b = new Map((N.impWidths || []).map(x => [x[1], x])); // largeurs calculées à l'import (largeurs.js)
      for (const [i, x] of b) if (S(a.get(i)) !== S(x)) out.chemins.changes.push((a.has(i) ? '~' : '+') + ' largeur estimée à l\'import ' + i + ' : ' + (a.has(i) ? m(a.get(i)[0]) + ' → ' : '') + m(x[0]) + ' (pour ne pas chevaucher ' + x[2] + ')');
      for (const i of a.keys()) if (!b.has(i)) out.chemins.changes.push('- largeur estimée à l\'import ' + i); }
      byId('ctl', x => x.id, 'batiments', 'salle nommée'); byId('deco', x => x.id, 'circuit', 'voie décorative');
    byId('attrs', x => x.role + ' ' + x.id, 'tags', 'attribut');
    for (const k of ['paths', 'polys']) { const a = O[k] || {}, b = N[k] || {};
      for (const q of new Set(Object.keys(a).concat(Object.keys(b)))) if (S(a[q]) !== S(b[q])) out[KEYCAT[k]].changes.push((!(q in a) ? '+ ' :
      !(q in b) ? '- ' : '~ ') + (k === 'paths' ? 'chemin ' : 'polygone ') + q); }
    if (S(O.trees) !== S(N.trees)) out.decor.changes.push('~ arbres : ' + (O.trees || []).length + ' → ' + (N.trees || []).length);
    if (S(O.others) !== S(N.others)) out.circuit.changes.push('~ voies voisines : ' + (O.others || []).length + ' → ' + (N.others || []).length);
    if (S(O.cps) !== S(N.cps)) { const rp = c => { const m = {}; (c || []).forEach((r, i) => r.slice(4).forEach(n => { m[n] = i; })); return m; }, a = rp(O.cps),
      b = rp(N.cps);
      const mv = [...new Set(Object.keys(a).concat(Object.keys(b)))].filter(n => a[n] !== b[n]).map(n => n + (n in a ? '' : ' (nouveau)') + (n in b ? '' : ' (retiré)'));
      out.circuit.changes.push('~ tracé : ' + (O.cps || []).length + ' → ' + (N.cps || []).length + ' points de contrôle' + (mv.length ?
        ' ; repères déplacés : ' + mv.join(', ') : '')); }
    const LBL = { tunnels: 'tunnels de la voie', inversions: 'inversions', elements: 'éléments de la voie', stations: 'gares', ele: 'profil de hauteur',
      levels: 'niveaux de la voie' };
    for (const k of ['tunnels', 'inversions', 'elements', 'stations', 'ele',
      'levels']) if (S(O[k]) !== S(N[k])) out.circuit.changes.push('~ ' + LBL[k] + ' modifiés : ' + (O[k] ? (
      Array.isArray(O[k]) ? O[k].length + ' entrée(s)' : 'présents') : 'absents') + ' → ' + (N[k] ? (Array.isArray(N[k]) ? N[k].length + ' entrée(s)' : 'présents') :
      'absents'));
    if (S(O.othersLv) !== S(N.othersLv)) { const f = L => L ? L.map(v => v == null ? '—' : String(v)).join(', ') : '—';
      out.circuit.changes.push('~ Niveaux des voies voisines : ' + f(O.othersLv) + ' → ' + f(N.othersLv)); }
    if (S(O.yardLv) !== S(N.yardLv)) out.circuit.changes.push('~ Niveau des voies de garage : ' + (O.yardLv == null ? '—' : O.yardLv) + ' → ' + (N.yardLv == null ? '—' :
      N.yardLv));
    return out;
  }
  function counts(res) { const c = {}; for (const k of ['cps', 'feats', 'others', 'stairs', 'doors', 'barriers', 'widths', 'estWidths', 'impWidths', 'trees', 'pois', 'tunnels', 'attrs', 'deco',
    'levels']) if (Array.isArray(res[k])) c[k] = res[k].length; c.paths = Object.keys(res.paths || {}).length; c.tags = (res.feats || []).filter(f => f.t).length;
    return c; }
  Object.assign(I, { merge, summary, counts });
})(typeof module === 'object' && module.exports ? require('./socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
