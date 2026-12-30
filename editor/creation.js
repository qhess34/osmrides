'use strict';
/* Éditeur OSMrides — création d'une attraction de bout en bout depuis OSM (osmrides#74, lot 3 ; docs/ref/editeur-general.md « Création de bout en bout »).
   Partagé par le navigateur (écran « Jeu », editor/jeu.js) et le serveur (editor/server.js) :
   - typeDepuisOSM : type de montagnes russes lu dans les étiquettes OSM (relation, tronçons de voie, nœud ou polygone attraction de la relation), sinon null (choix du propriétaire) ;
   - configTexte : configuration <el>.js minimale (const SITE) écrite d'après les données importées (<el>.data.js) ; ce qui vient d'OSM y est relu à chaque chargement
     (OSM.paths, OSM.polys), le reste est un défaut ESTIMÉ, signalé dans l'en-tête du fichier ;
   - alertes : ce qui est à corriger dans OSM, en phrases simples (messages de deduceSpec / build, et quelques contrôles de cohérence), avec gravité ;
   - reconnu : ce que l'import a trouvé, en phrases simples ;
   - fichier des alertes ignorées du lieu (lieux/<type>/<lieu>/alertes.json) : validerAlertes.
   Aucun nom de lieu ni d'attraction ici. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.CreationOSM = f(); })(typeof self !== 'undefined' ? self : this, function () {
  // Types proposés (valeurs de SITE.kind) ; dessin : petite coupe de la voie et d'un wagon, couleurs sourdes, sans pictogramme
  const TYPES = [
    { kind: 'steel', nom: 'Acier, assis', aide: 'Train posé sur deux rails tubulaires en acier, voyageurs assis au-dessus de la voie.',
      svg: '<rect x="18" y="14" width="44" height="14" rx="3" fill="#5d6f8f"/><rect x="24" y="8" width="8" height="8" rx="2" fill="#a9a08c"/><rect x="46" y="8" width="8" height="8" rx="2" fill="#a9a08c"/><circle cx="26" cy="32" r="3" fill="#8b929c"/><circle cx="54" cy="32" r="3" fill="#8b929c"/><rect x="37" y="34" width="6" height="22" fill="#7d838c"/>' },
    { kind: 'wood', nom: 'Bois', aide: 'Voie posée sur une charpente en bois, train assis au-dessus.',
      svg: '<rect x="18" y="12" width="44" height="14" rx="3" fill="#5d6f8f"/><rect x="24" y="6" width="8" height="8" rx="2" fill="#a9a08c"/><rect x="46" y="6" width="8" height="8" rx="2" fill="#a9a08c"/><rect x="14" y="28" width="52" height="4" fill="#7b6248"/><path d="M18 32 L30 58 M62 32 L50 58 M18 58 L40 32 L62 58 M24 45 H56" stroke="#8a6f52" stroke-width="3" fill="none"/>' },
    { kind: 'inverted', nom: 'Inversé (suspendu)', aide: 'Rail au-dessus, train suspendu dessous, jambes des voyageurs dans le vide.',
      svg: '<rect x="12" y="6" width="56" height="6" fill="#7d838c"/><rect x="37" y="0" width="6" height="8" fill="#7d838c"/><rect x="34" y="12" width="12" height="8" fill="#8b929c"/><rect x="18" y="20" width="44" height="14" rx="3" fill="#5d6f8f"/><rect x="24" y="34" width="6" height="12" fill="#a9a08c"/><rect x="50" y="34" width="6" height="12" fill="#a9a08c"/>' },
    { kind: 'bob', nom: 'Bobsleigh', aide: 'Pas de rail : les wagons roulent librement dans une gouttière en demi-tube.',
      svg: '<path d="M10 20 Q40 62 70 20" stroke="#8b929c" stroke-width="5" fill="none"/><rect x="26" y="26" width="28" height="12" rx="5" fill="#5d6f8f"/><rect x="32" y="20" width="7" height="7" rx="2" fill="#a9a08c"/><rect x="42" y="20" width="7" height="7" rx="2" fill="#a9a08c"/>' }];
  const KINDS = TYPES.map(t => t.kind), nomType = k => (TYPES.concat(...ajouts().map(a => a.creation.TYPES)).find(t => t.kind === k) || {}).nom || k;
  // types d'attraction déclarés par les couches (engine/<couche>/import.js, registre de l'import)
  const ajouts = () => ((typeof module === 'object' && module.exports ? require('./import/socle.js') : (typeof self !== 'undefined' && self.ImportOSMParts) || {}).types || []);
  // ce que la création fait pour le type d'une fiche (spec.type ; absent = montagnes russes)
  const pour = id => { const a = ajouts().find(t => t.id === id), c = a && a.creation;
    return c ? { id, famille: c.famille, titre: c.titre, TYPES: c.TYPES, typeDepuisOSM: c.typeDepuisOSM, reconnu: c.reconnu, controles: () => [] }
      : { id: '', famille: 'montagnes russes', titre: 'Type de montagnes russes', TYPES, typeDepuisOSM, reconnu, controles }; };
  // Étiquettes OSM lues pour le type (osmrides#74) ; les valeurs reconnues seulement, le reste est ignoré
  const TAG_TYPE = [
    ['roller_coaster:type', { inverted: 'inverted', suspended: 'inverted', flying: 'inverted', inverted_coaster: 'inverted', wooden: 'wood', wood: 'wood', bobsled: 'bob', bobsleigh: 'bob', bobsled_coaster: 'bob', sit_down: 'steel', 'sit-down': 'steel', steel: 'steel', family: 'steel', wild_mouse: 'steel', launched: 'steel', hyper: 'steel', giga: 'steel' }],
    ['roller_coaster', { inverted: 'inverted', suspended: 'inverted', bobsled: 'bob', wooden: 'wood' }],
    ['inverted', { yes: 'inverted' }],
    ['material', { wood: 'wood', steel: 'steel', metal: 'steel' }],
    ['construction', { wood: 'wood', wooden: 'wood', steel: 'steel', metal: 'steel' }],
    ['roller_coaster:material', { wood: 'wood', steel: 'steel', metal: 'steel' }]];
  // els : objets OSM (relation complète téléchargée) ; relId : relation type=site ; trackWays : tronçons du circuit
  function typeDepuisOSM(els, relId, trackWays) {
    const by = new Map(els.map(e => [e.type + e.id, e])), rel = by.get('relation' + relId), objs = [];
    if (rel) { objs.push(['la relation', 'r' + relId, rel.tags || {}]);
      for (const m of rel.members || []) { const o = by.get(m.type + m.ref), t = o && o.tags || {}; if (t.attraction || t.roller_coaster === 'yes' || t.roller_coaster === 'structure') objs.push(['l\'objet ' + (t.name ? '« ' + t.name + ' » ' : '') + m.type[0] + m.ref, m.type[0] + m.ref, t]); } }
    const tr = (trackWays || []).map(w => by.get('way' + w)).filter(Boolean);
    for (const [k, map] of TAG_TYPE) {
      for (const [ou, id, t] of objs) if (t[k] && map[t[k]]) return { kind: map[t[k]], lu: k + '=' + t[k] + ' sur ' + ou, objet: id };
      const vals = tr.map(w => (w.tags || {})[k]).filter(v => v && map[v]);
      if (vals.length && vals.length * 2 >= tr.length) { const v = vals[0]; return { kind: map[v], lu: k + '=' + v + ' sur ' + vals.length + ' des ' + tr.length + ' tronçons de voie', objet: 'w' + tr[0].id }; }
    }
    return { kind: null, lu: null, cherche: TAG_TYPE.map(x => x[0]) };
  }

  // ── configuration <el>.js ──
  const plain = v => v && typeof v === 'object' && 's' in v && Object.keys(v).length === 1 ? Number(v.s) : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).map(k => [k, plain(v[k])])) : v;
  const r1 = v => Math.round(v * 10) / 10;
  // Défauts ESTIMÉS par type (aucune mesure) : wagon, places ; un seul train (aucun garage généré)
  const WAGON = { steel: { len: 1.5, n: 6, seats: 2 }, wood: { len: 1.5, n: 6, seats: 2, w: 1.4 }, inverted: { len: 1.8, n: 8, seats: 4, abreast: 4 }, bob: { len: 1.5, n: 4, seats: 2 } };
  // Pont transbordeur à rail unique entre la gare et le lift : voies de garage (OSM.paths.garage, gar1…) qui prolongent le rail moving, décalées sur le côté. null sinon.
  function garagePont(O, C) {
    const P = O.paths || {}, keys = Object.keys(P).filter(k => /^(garage|gar\d+)$/.test(k)).sort(), M = O.movs || [];
    if (!keys.length || M.length !== 1) return null;
    const m = M[0], at = tag => { let s = 0; for (let i = 0; i < C.length; i++) { if (i) s += Math.hypot(C[i][0] - C[i - 1][0], C[i][2] - C[i - 1][2]); if (C[i].slice(4).includes(tag)) return s; } return null; };
    const st = at('st1'), lift = at('lift0'), p0 = m.p[0], p1 = m.p[m.p.length - 1], n = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    if (st == null || lift == null || m.s[0] < st - .5 || m.s[1] > lift + 1) return null; // rail et lift partagent un nœud OSM : 1 m couvre l'écart des abscisses estimées (Pégase Express : 0,7 m)
    const tx = (p1[0] - p0[0]) / n, tz = (p1[1] - p0[1]) / n, u = q => (q[0] - p1[0]) * tx + (q[1] - p1[1]) * tz, v = q => -(q[0] - p1[0]) * tz + (q[1] - p1[1]) * tx;
    const lanes = keys.map(k => { const pts = P[k], us = pts.map(u), vm = pts.reduce((a, q) => a + v(q), 0) / pts.length;
      return { u0: Math.min(...us), u1: Math.max(...us), v: vm }; });
    const side = Math.sign(lanes[0].v);
    if (!lanes.every(l => Math.sign(l.v) === side && Math.abs(l.v) > .8 && l.u0 > -1)) return null; // du même côté, à côté du circuit, au-delà du rail
    lanes.sort((a, b) => Math.abs(a.v) - Math.abs(b.v));
    const r2 = x => Math.round(x * 100) / 100;
    return { at: 'pont', device: 'traverser', single: true, side, laneGap: r2(Math.max(0, lanes[0].u0)), devName: 'Pont transbordeur', devLabel: 'le pont transbordeur',
      lanes: lanes.map((l, i) => ({ name: 'Voie ' + (i + 1), d: r2(Math.abs(l.v)), len: r2(l.u1 - Math.max(0, l.u0)), cap: 1 })) };
  }
  function configTexte(o) {
    const O = plain(o.data), C = O.cps || [], P = O.paths || {}, spec = o.spec || {}, A = (ajouts().find(t => t.id === spec.type) || {}).creation,
      kind = A ? (A.TYPES.some(t => t.kind === o.kind) ? o.kind : A.TYPES[0].kind) : KINDS.includes(o.kind) ? o.kind : 'steel', lu = [], est = [];
    if (C.length < 3) throw new Error('données importées sans circuit');
    const tag = t => C.findIndex(c => c.slice(4).includes(t)), i0 = Math.max(0, tag('st0')), i1 = tag('st1') > i0 ? tag('st1') : Math.min(C.length - 1, i0 + 4);
    let lst = 0; for (let i = i0 + 1; i <= i1; i++) lst += Math.hypot(C[i][0] - C[i - 1][0], C[i][2] - C[i - 1][2]);
    const a = C[i0], b = C[i1], mid = C[(i0 + i1) >> 1], dl = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, tx = (b[0] - a[0]) / dl, tz = (b[2] - a[2]) / dl, rx = -tz, rz = tx;
    const pt = (q, d, s) => [r1(q[0] + rx * d + tx * (s || 0)), r1(q[2] + rz * d + tz * (s || 0))];
    const car = Object.assign({}, WAGON[kind]); car.n = Math.max(1, Math.min(car.n, Math.floor((lst - 1) / car.len))); // train plus court que la gare
    lu.push('circuit et gare (' + Math.round(lst) + ' m de gare)'); est.push('type : ' + (o.kindLu ? 'lu dans OSM (' + o.kindLu + ')' : 'choisi dans l\'éditeur'), 'wagons : ' + car.n + ' de ' + car.len + ' m, ' + car.seats + ' places (ESTIMÉ)', 'un seul train, aucun garage (ESTIMÉ)', 'physique, quai, objectif, caméra : défauts (ESTIMÉS)');
    const X = '@@', S = {
      id: o.el, title: o.nom || o.el, kind, trackName: 'Voie', car,
      trains: [{ name: 'Train 1', col: '#3a5a8a', col2: '#d0d4da', wear: 20 }],
      stopBack: .5, phys: { roll: .08, drag: .001, vmin: 3 }, plat: { load: 5, exit: 3, back: .5, front: 1.5 }, catwalks: false };
    const sp = O.polys && O.polys.station; let cx = mid[0], cz = mid[2];
    if (sp && sp.length > 2) { S.stationPoly = X + 'OSM.polys.station'; cx = sp.reduce((s, q) => s + q[0], 0) / sp.length; cz = sp.reduce((s, q) => s + q[1], 0) / sp.length; lu.push('bâtiment de la gare'); }
    else { S.stationPoly = []; est.push('pas de bâtiment de gare : gare sans toit'); }
    S.stationAt = [r1(cx), r1(cz), 8]; S.fade = [[r1(cx), r1(cz), 8]];
    const qk = (spec.queue_paths || ['queue']).filter(k => Array.isArray(P[k]) && P[k].length > 1), Q = qk.length ? P[qk[0]] : null;
    // entrée : début du morceau de file le plus en amont (la file peut arriver par plusieurs morceaux, avec un raccourci : La Revanche des Pirates, 24/12) ; à égalité, le plus long
    const ent = (() => { let k = qk[0]; if (!k) return k; const vus = [k], d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), l = p => p.slice(1).reduce((n, b, i) => n + d(p[i], b), 0);
      for (;;) { const am = qk.filter(j => !vus.includes(j) && d(P[j][P[j].length - 1], P[k][0]) < .1).sort((a, b) => l(P[b]) - l(P[a]))[0]; if (!am) return k; vus.push(k = am); } })();
    if (Q) { S.queue = { entry0: X + 'OSM.paths.' + ent + '[0]', ways: X + '[' + qk.map(k => 'OSM.paths.' + k).join(',') + ']', parts: [{ pts: X + 'OSM.paths.' + qk[0] }] };
      S.board = { via: [X + 'OSM.paths.' + qk[0] + '[OSM.paths.' + qk[0] + '.length-1]'], walk: 3.5 }; S.approach = [{ w: 1, pts: [X + 'OSM.paths.' + ent + '[0]'] }]; lu.push('file d\'attente'); }
    else { const q = [pt(mid, 22), pt(mid, 12), pt(mid, 5)]; S.queue = { entry0: q[0], parts: [{ pts: q }] }; S.board = { via: [q[2]], walk: 3.5 }; S.approach = [{ w: 1, pts: [q[0]] }]; est.push('file d\'attente : droite de 17 m devant la gare (ESTIMÉ, à tracer dans OSM)'); }
    const xk = Object.keys(P).find(k => /^exit\d*$/.test(k) && Array.isArray(P[k]) && P[k].length > 1);
    if (xk) { S.exit = { door: X + 'OSM.paths.' + xk + '[0]', path: X + 'OSM.paths.' + xk }; lu.push('sortie'); }
    else { const e = [pt(mid, -5), pt(mid, -15)]; S.exit = { door: e[0], path: e }; est.push('sortie : droite de 10 m de l\'autre côté de la gare (ESTIMÉ, à tracer dans OSM)'); }
    S.paths = xk ? [X + 'OSM.paths.' + xk] : []; // chemin de sortie : dessiné par le moteur (comme Trace du Hourra)
    const ip = t => { const i = tag(t); return i >= 0 ? [r1(C[i][0]), r1(C[i][2])] : [r1(mid[0]), r1(mid[2])]; }, cm = [r1(cx), r1(cz)];
    S.jobsites = { liftFix: ip('lift1'), chainRev: ip('lift1'), trackRev: [r1(C[C.length >> 1][0]), r1(C[C.length >> 1][2])], brakeFix: ip('brk'), brakeRev: ip('brk'), trainRev: cm, rearm: cm };
    // limites et cadrage : emprise de l'attraction (circuit, bâtiment de la gare, file, sortie : lue dans OSM) ; marges de vueEmprise (engine/noyau/carte.js) : cadrage 20 m, limites 60 m (ESTIMÉ)
    const pe = [].concat(C.map(c => [c[0], c[2]]), (sp && sp.length > 2) ? sp : [], ...(qk.map(k => P[k])), xk ? P[xk] : []).filter(q => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]));
    const xs = pe.map(c => c[0]), zs = pe.map(c => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    S.view = { x: r1((x0 + x1) / 2), z: r1((z0 + z1) / 2), w: r1(x1 - x0 + 40), h: r1(z1 - z0 + 40), bounds: [r1(x0 - 60), r1(x1 + 60), r1(z0 - 60), r1(z1 + 60)] };
    // caméras par défaut sobres (ESTIMÉ : positions lues sur le circuit, cadrage estimé) : gare, file, lift, sommet, pied de la première descente ; à recadrer dans l'éditeur (Vue, limites et caméras)
    est.push('limites de la carte, cadrage et caméras (gare, file, lift, sommet, pied de la première descente) : positions lues sur le circuit, marges et zooms ESTIMÉS (à régler dans l\'éditeur, Vue, limites et caméras)');
    S.cams = { gare: { label: 'Gare', x: r1(cx), z: r1(cz), s: 14 } };
    { const f = Q ? Q[Math.floor(Q.length / 2)] : null; if (f) S.cams.file = { label: 'File', x: r1(f[0]), z: r1(f[1]), s: 12 };
      const dp = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), il = tag('lift1') >= 0 ? tag('lift1') : tag('lift0');
      if (il >= 0) { const m = Math.max(0, tag('lift0')), l = C[(m + il) >> 1]; S.cams.lift = { label: 'Lift', x: r1(l[0]), z: r1(l[2]), s: 8 };
        let top = il; for (let i = il; i < C.length; i++) if (C[i][1] > C[top][1]) top = i; // sommet : point le plus haut après le lift
        if (dp(C[top], C[il]) > 15) S.cams.sommet = { label: 'Sommet', x: r1(C[top][0]), z: r1(C[top][2]), s: 6 };
        let low = top; for (let i = top + 1; i < C.length; i++) { if (C[i][1] < C[low][1]) low = i; else if (C[i][1] > C[low][1] + 3) break; } // pied de la première descente : premier creux
        if (low > top && dp(C[low], C[top]) > 15) S.cams.descente = { label: 'Descente', x: r1(C[low][0]), z: r1(C[low][2]), s: 7 }; } }
    // garage (SITE.yard) : seulement les voies de garage (rails maintenance / storage d'OSM, propriétaire 17/12). Les rails roller_coaster:track=moving du circuit sont des rails
    // mobiles indépendants (OSM.movs, engine/voies/rails-mobiles.js). Généré aujourd'hui : le pont transbordeur au bout d'un rail moving placé entre la gare et le lift
    // (garagePont, Vol d'Icare) ; autres formes : aucune voie, donc AUCUN appareil (engine/voies/garage.js NOGAR).
    const pont = garagePont(O, C);
    S.yard = pont || { at: 'station', lanes: [] };
    if (pont) { lu.push(pont.lanes.length + ' voie' + (pont.lanes.length > 1 ? 's' : '') + ' de garage (pont transbordeur sur le rail moving, entre la gare et le lift)');
      est.push('pont transbordeur : durée de déplacement et vitesses de manœuvre estimées, un train par voie'); }
    if (O.movs && O.movs.length) lu.push('rail' + (O.movs.length > 1 ? 's' : '') + ' mobile' + (O.movs.length > 1 ? 's' : '') + ' du circuit (roller_coaster:track=moving : positions à régler dans l\'éditeur)');
    if (spec.note_garage && !pont) est.push('voie de garage présente dans OSM mais pas encore utilisée par le jeu');
    if (A) { lu.shift(); est.splice(0, est.length, ...est.filter(t => !/^(wagons|type :|limites|un seul train|physique)/.test(t)), 'limites, cadrage et caméras ESTIMÉS');
      const a = A.ajuste(S, { cps: C, kind }); lu.unshift(...a.lu); est.unshift(...a.est); }
    const body = JSON.stringify(S, null, 1).replace(/"@@((?:[^"\\]|\\.)*)"/g, (m, e) => JSON.parse('"' + e + '"'));
    const text = "'use strict';\n/* " + String(o.nom || o.el).replace(/\*\//g, '') + ' : configuration générée par l\'éditeur OSMrides (création depuis OSM, ' + (o.date || '') + ').\n'
      + '   Lu dans OSM (relu à chaque chargement depuis ' + o.el + '.data.js) : ' + lu.join(', ') + '.\n   Défauts : ' + est.join(' ; ') + '.\n'
      + '   Tout se règle ensuite dans l\'éditeur (Modifier) ; ce qui a un équivalent OSM se corrige dans OSM. */\nconst SITE=' + body + ';\n';
    return { text, lu, estime: est, kind };
  }

  // ── ce qui a été reconnu, en phrases simples (D : deduceSpec, R : données importées build().res, T : type) ──
  function reconnu(D, R, T) {
    const sp = D.spec, P = sp.paths || {}, C = (R && R.cps) || [], has = t => C.some(c => c.slice(4).map(String).includes(t)), ok = [], av = [];
    let L = 0; for (let i = 1; i < C.length; i++) L += Math.hypot(C[i][0] - C[i - 1][0], C[i][2] - C[i - 1][2]);
    ok.push('Circuit trouvé : ' + sp.track_ways.length + ' tronçon(s)' + (L ? ', ' + Math.round(L) + ' m' : '') + '.', 'Gare trouvée.');
    (sp.polys && sp.polys.station ? ok : av).push(sp.polys && sp.polys.station ? 'Bâtiment de la gare trouvé.' : 'Pas de bâtiment autour de la gare : la gare n\'aura pas de toit.');
    (sp.queue_paths ? ok : av).push(sp.queue_paths ? 'File d\'attente trouvée' + (sp.queue_paths.length > 1 ? ' (' + sp.queue_paths.length + ' morceaux)' : '') + '.' : 'Pas de file d\'attente : une file droite provisoire sera posée devant la gare.');
    (Object.keys(P).some(k => /^exit/.test(k)) ? ok : av).push(Object.keys(P).some(k => /^exit/.test(k)) ? 'Sortie trouvée.' : 'Pas de sortie : une sortie droite provisoire sera posée.');
    if (C.length) { (has('lift0') ? ok : av).push(has('lift0') ? 'Lift trouvé.' : 'Pas de lift marqué dans OSM.'); (has('brk') ? ok : av).push(has('brk') ? 'Zone de freinage trouvée.' : 'Pas de zone de freinage marquée dans OSM.'); }
    if (P.stair) ok.push('Escalier trouvé.');
    if (sp.note_garage) av.push('Voie de garage trouvée, mais le jeu ne l\'utilise pas encore (un seul train au départ).');
    (sp.profile && sp.profile.length > 1 ? ok : av).push(sp.profile && sp.profile.length > 1 ? 'Hauteurs lues dans OSM.' : has('lift0') ? 'Pas de hauteurs dans OSM : elles sont estimées, à corriger ensuite (Hauteurs du circuit).' : 'Pas de hauteurs ni de lift dans OSM : circuit plat, à régler ensuite (Hauteurs du circuit).');
    if (T) (T.kind ? ok : av).push(T.kind ? 'Type lu dans OSM : ' + nomType(T.kind).toLowerCase() + '.' : 'Type de montagnes russes absent d\'OSM : à choisir ci-dessous.');
    return { ok, av };
  }

  // ── alertes « À corriger dans OSM » ──
  // Gravités : 'bloq' (l'attraction ne peut pas se jouer), 'corr' (jouable mais faux ou incomplet), 'info'
  const GRAV = { bloq: 'Bloquante', corr: 'À corriger', info: 'Info' };
  const objs = m => { const r = []; String(m).replace(/\b([nwr])(\d{1,12})\b/g, (x, t, id) => { r.push({ type: { n: 'node', w: 'way', r: 'relation' }[t], id: +id }); return x; }); return r; };
  // règles : motif du message -> [code, gravité, ce qui ne va pas, ce qu'il faut poser ou corriger]
  const REGLES = [
    [/ne forment pas un circuit fermé|circuit fermé/, 'circuit', 'bloq', 'Le circuit n\'est pas fermé : des tronçons de voie manquent ou ne se touchent pas.', 'Relier les tronçons par des nœuds communs et ajouter à la relation tous les tronçons roller_coaster=track du circuit.'],
    [/aucun tronçon roller_coaster:track=station|aucune gare/, 'gare', 'bloq', 'Aucune gare : aucun tronçon de voie n\'est marqué comme gare.', 'Poser roller_coaster:track=station sur le tronçon de la gare.'],
    [/aucune relation type=site|absente de l'extrait/, 'relation', 'bloq', 'L\'attraction OSM est introuvable ou n\'a aucun tronçon de voie.', 'Vérifier que la relation porte type=site et contient les tronçons roller_coaster=track.'],
    [/plusieurs tronçons de gare/, 'gares', 'corr', 'Plusieurs tronçons marqués gare : le premier est pris comme départ.', 'Ne garder roller_coaster:track=station que sur la gare de départ.'],
    [/aucun bâtiment ne contient la gare/, 'batgare', 'corr', 'Aucun bâtiment autour de la gare : la gare n\'aura pas de toit.', 'Dessiner le bâtiment de la gare (building=*) autour du tronçon de gare.'],
    [/aucune file/, 'file', 'corr', 'Aucune file d\'attente : aucun chemin de la relation ne mène à un nœud entrance=main.', 'Ajouter les chemins de file (highway=footway, oneway=yes) à la relation et poser entrance=main où la file entre dans la gare.'],
    [/aucune sortie/, 'sortie', 'corr', 'Aucune sortie : aucun chemin de la relation ne part d\'un nœud entrance=exit.', 'Ajouter le chemin de sortie à la relation et poser entrance=exit à la porte de sortie.'],
    [/nœuds entrance=main/, 'entrees', 'corr', 'Plusieurs nœuds entrance=main sur la même file.', 'Ne garder entrance=main que sur la porte d\'entrée du quai.'],
    [/oneway=-1/, 'oneway-1', 'corr', 'Chemin de file en oneway=-1.', 'Retourner le chemin dans le sens de marche et poser oneway=yes.'],
    [/sans oneway=yes/, 'oneway', 'corr', 'Chemins de file ou de sortie sans sens unique : le sens du dessin est supposé.', 'Poser oneway=yes dans le sens de marche des visiteurs.'],
    [/écart de .* sans nœud commun/, 'ecart', 'corr', 'Deux morceaux de file proches ne se touchent pas.', 'Relier les deux morceaux par un nœud commun.'],
    [/hors relation qui touchent un début de file/, 'acces', 'info', 'Des chemins hors de la relation touchent le début de la file.', 'Les ajouter à la relation si ce sont des accès à la file.'],
    [/hors relation qui relie deux morceaux de file/, 'pont', 'info', 'Un chemin hors de la relation relie deux morceaux de file (il est pris quand même).', 'L\'ajouter à la relation.'],
    [/files séparées/, 'files', 'info', 'Plusieurs files séparées : la plus longue est prise comme file principale.', 'Vérifier les nœuds entrance=main des files.'],
    [/sorties séparées/, 'sorties', 'info', 'Plusieurs sorties séparées.', 'Vérifier les nœuds entrance=exit.'],
    [/profil en hauteur ESTIMÉ depuis|tous à la hauteur de la gare|aucun sur la gare/, 'ele', 'info', 'Pas de hauteurs utilisables sur la voie : elles sont estimées (circuit plat sans lift).', 'Poser ele=* (altitude en m) sur les nœuds de voie, gare comprise ; ou régler les hauteurs dans l\'éditeur.'],
    [/profil ESTIMÉ \(interpolé\)/, 'ele-trous', 'info', 'Hauteurs connues sur une partie de la voie seulement : le reste est interpolé.', 'Poser ele=* sur plus de nœuds de voie.'],
    [/layer < 0/, 'layer', 'info', 'Tronçons souterrains (layer<0) sans profondeur connue.', 'Poser ele=* sur leurs nœuds, ou régler la profondeur dans l\'éditeur.'],
    [/garage : appareil non reconnu|voie de garage ramifiée/, 'garage', 'corr', 'Voie de garage présente mais l\'appareil (aiguillage ou pont) n\'est pas reconnu.', 'Marquer le rail mobile en roller_coaster:track=moving et relier la voie de garage au circuit.'],
    [/^question : /, 'question', 'info', '', 'Répondre à la question dans l\'éditeur, ou préciser le rôle dans OSM.'],
    [/aucun lift/, 'lift', 'bloq', 'Aucun tronçon de lift marqué : le jeu en a besoin.', 'Poser roller_coaster:track=lift_hill sur le tronçon de la montée.'],
    [/aucune zone de freinage/, 'frein', 'bloq', 'Aucune zone de freinage marquée : le jeu en a besoin.', 'Poser roller_coaster:track=brake_run sur le tronçon des freins avant la gare.'],
    [/roller_coaster:track inconnu/, 'role', 'corr', '', 'Utiliser une valeur connue : station, lift_hill, brake_run, waiting, moving, maintenance.'],
    [/sans height/, 'hauteur', 'info', 'Bâtiment de la gare sans hauteur : hauteur supposée.', 'Poser height=* (en m) sur le bâtiment.'],
    [/à confirmer dans l'éditeur si besoin/, null]];
  const ROLES = /^(station|lift_hill|lift|brake_run|block_brake|waiting|storage|transfer|moving|maintenance|yard|siding|unload|launch|track)$/;
  // controles : vérifications simples sur les objets OSM (els) ; renvoie des messages au même format que deduceSpec
  function controles(els, D) {
    const by = new Map(els.map(e => [e.type + e.id, e])), out = [], tw = (D && D.spec.track_ways || []).map(w => by.get('way' + w)).filter(Boolean);
    for (const w of tw) { const r = (w.tags || {})['roller_coaster:track']; if (r && !ROLES.test(r)) out.push('roller_coaster:track inconnu « ' + r + ' » sur w' + w.id); }
    if (tw.length && !tw.some(w => /^lift/.test((w.tags || {})['roller_coaster:track'] || ''))) out.push('aucun lift : aucun tronçon roller_coaster:track=lift_hill sur le circuit (r' + D.site.id + ')');
    if (tw.length && !tw.some(w => /^(brake_run|block_brake|waiting)$/.test((w.tags || {})['roller_coaster:track'] || ''))) out.push('aucune zone de freinage : aucun tronçon brake_run ou waiting (r' + D.site.id + ')');
    const st = D && D.spec.polys && by.get('way' + D.spec.polys.station); if (st && st.tags && !st.tags.height && !st.tags['building:levels']) out.push('bâtiment de la gare w' + st.id + ' sans height');
    return out;
  }
  // msgs : liste de messages (todo, warnings, notes, contrôles, erreur) ; els : objets OSM pour les noms ; rel : relation de l'attraction
  function alertes(msgs, els, rel) {
    const by = new Map((els || []).map(e => [e.type + e.id, e])), seen = new Set(), out = [];
    for (const m0 of msgs) { const m = String(m0), R = REGLES.find(r => r[0].test(m)); if (R && !R[1]) continue;
      const [, code, grav, quoi, faire] = R || [null, 'autre', 'corr', '', 'Vérifier cet objet dans OSM.'];
      const ob = objs(m.replace(/^question : /, '')), o = ob[0] || (rel ? { type: 'relation', id: +rel } : null), e = o && by.get(o.type + o.id), cle = (code || 'autre') + ':' + (o ? o.type[0] + o.id : '-') + (R ? '' : ':' + m.slice(0, 40));
      if (seen.has(cle)) continue; seen.add(cle);
      out.push({ cle, grav, objet: o && Object.assign({ nom: e && e.tags && e.tags.name || null }, o), autres: ob.slice(1, 6), quoi: quoi || m.replace(/^question : /, ''), faire, detail: m });
    }
    const rang = { bloq: 0, corr: 1, info: 2 }; return out.sort((a, b) => rang[a.grav] - rang[b.grav]);
  }
  // fichier des alertes du lieu : lieux/<type>/<lieu>/alertes.json = { <el>: { verifie: date ISO, liste: [alerte…], ignorees: { <cle>: motif } } }
  function validerAlertes(A) {
    const E = [], ID = /^[a-z0-9-]{1,40}$/, txt = (v, n) => typeof v === 'string' && v.length <= n;
    if (!A || typeof A !== 'object' || Array.isArray(A)) return ['objet attendu'];
    for (const [el, v] of Object.entries(A)) {
      if (!ID.test(el)) { E.push('identifiant d\'attraction invalide : ' + el); continue; }
      if (!v || typeof v !== 'object' || Array.isArray(v)) { E.push(el + ' : objet attendu'); continue; }
      for (const k of Object.keys(v)) if (!['verifie', 'liste', 'ignorees'].includes(k)) E.push(el + '.' + k + ' : clé inconnue');
      if ('verifie' in v && !txt(v.verifie, 40)) E.push(el + '.verifie : date attendue');
      if ('liste' in v && (!Array.isArray(v.liste) || v.liste.length > 200 || v.liste.some(a => !a || !txt(a.cle, 120) || !GRAV[a.grav] || !txt(a.quoi, 400) || !txt(a.faire, 400)))) E.push(el + '.liste : alertes invalides');
      if ('ignorees' in v && (!v.ignorees || typeof v.ignorees !== 'object' || Array.isArray(v.ignorees) || Object.entries(v.ignorees).some(([c, m]) => c.length > 120 || !txt(m, 200)))) E.push(el + '.ignorees : {clé: motif} attendu');
    }
    return E;
  }
  return { TYPES, KINDS, nomType, pour, typeDepuisOSM, configTexte, reconnu, controles, alertes, GRAV, validerAlertes, plain };
});
