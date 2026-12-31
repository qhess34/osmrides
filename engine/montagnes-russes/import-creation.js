'use strict';
/* Montagnes russes : création d'une attraction depuis OSM (editor/creation.js, docs/ref/editeur-general.md) : types proposés, lecture du type dans OSM, ce que l'import a trouvé, contrôles et alertes propres,
   configuration de départ. Déclaré à l'import par import.js (chargement : import-circuit.js). Aucun nom de lieu ni d'attraction ici. */
(function (I) {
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
  // premières clés de la configuration ; c : contexte de configTexte (editor/creation.js)
  function debut({ o, kind, lst, lu, est }) {
    const car = Object.assign({}, WAGON[kind]); car.n = Math.max(1, Math.min(car.n, Math.floor((lst - 1) / car.len))); // train plus court que la gare
    lu.push('circuit et gare (' + Math.round(lst) + ' m de gare)'); est.push('type : ' + (o.kindLu ? 'lu dans OSM (' + o.kindLu + ')' : 'choisi dans l\'éditeur'), 'wagons : ' + car.n + ' de ' + car.len + ' m, ' + car.seats + ' places (ESTIMÉ)', 'un seul train, aucun garage (ESTIMÉ)', 'physique, quai, objectif, caméra : défauts (ESTIMÉS)');
    return { car, trains: [{ name: 'Train 1', col: '#3a5a8a', col2: '#d0d4da', wear: 20 }],
      stopBack: .5, phys: { roll: .08, drag: .001, vmin: 3 }, plat: { load: 5, exit: 3, back: .5, front: 1.5 }, catwalks: false };
  }
  // dernières clés : caméras du lift et de la première descente, garage
  function ajuste(S, { O, cps: C, tag, r1, spec, lu, est }) {
    // caméras par défaut sobres (ESTIMÉ : positions lues sur le circuit, cadrage estimé) : gare, file, lift, sommet, pied de la première descente ; à recadrer dans l'éditeur (Vue, limites et caméras)
    est.push('limites de la carte, cadrage et caméras (gare, file, lift, sommet, pied de la première descente) : positions lues sur le circuit, marges et zooms ESTIMÉS (à régler dans l\'éditeur, Vue, limites et caméras)');
    const dp = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), il = tag('lift1') >= 0 ? tag('lift1') : tag('lift0');
    if (il >= 0) { const m = Math.max(0, tag('lift0')), l = C[(m + il) >> 1]; S.cams.lift = { label: 'Lift', x: r1(l[0]), z: r1(l[2]), s: 8 };
      let top = il; for (let i = il; i < C.length; i++) if (C[i][1] > C[top][1]) top = i; // sommet : point le plus haut après le lift
      if (dp(C[top], C[il]) > 15) S.cams.sommet = { label: 'Sommet', x: r1(C[top][0]), z: r1(C[top][2]), s: 6 };
      let low = top; for (let i = top + 1; i < C.length; i++) { if (C[i][1] < C[low][1]) low = i; else if (C[i][1] > C[low][1] + 3) break; } // pied de la première descente : premier creux
      if (low > top && dp(C[low], C[top]) > 15) S.cams.descente = { label: 'Descente', x: r1(C[low][0]), z: r1(C[low][2]), s: 7 }; }
    // garage (SITE.yard) : seulement les voies de garage (rails maintenance / storage d'OSM, propriétaire 17/12). Les rails roller_coaster:track=moving du circuit sont des rails
    // mobiles indépendants (OSM.movs, engine/voies/rails-mobiles.js). Généré aujourd'hui : le pont transbordeur au bout d'un rail moving placé entre la gare et le lift
    // (garagePont, Vol d'Icare) ; autres formes : aucune voie, donc AUCUN appareil (engine/voies/garage.js NOGAR).
    const pont = garagePont(O, C);
    S.yard = pont || { at: 'station', lanes: [] };
    if (pont) { lu.push(pont.lanes.length + ' voie' + (pont.lanes.length > 1 ? 's' : '') + ' de garage (pont transbordeur sur le rail moving, entre la gare et le lift)');
      est.push('pont transbordeur : durée de déplacement et vitesses de manœuvre estimées, un train par voie'); }
    if (O.movs && O.movs.length) lu.push('rail' + (O.movs.length > 1 ? 's' : '') + ' mobile' + (O.movs.length > 1 ? 's' : '') + ' du circuit (roller_coaster:track=moving : positions à régler dans l\'éditeur)');
    if (spec.note_garage && !pont) est.push('voie de garage présente dans OSM mais pas encore utilisée par le jeu');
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
    if (T) (T.kind ? ok : av).push(T.kind ? 'Type lu dans OSM : ' + (TYPES.find(t => t.kind === T.kind) || { nom: T.kind }).nom.toLowerCase() + '.' : 'Type de montagnes russes absent d\'OSM : à choisir ci-dessous.');
    return { ok, av };
  }

  // contrôles simples sur les objets OSM (els) ; messages au même format que deduceSpec
  const ROLES = /^(station|lift_hill|lift|brake_run|block_brake|waiting|storage|transfer|moving|maintenance|yard|siding|unload|launch|track)$/;
  function controles(els, D) {
    const by = new Map(els.map(e => [e.type + e.id, e])), out = [], tw = (D && D.spec.track_ways || []).map(w => by.get('way' + w)).filter(Boolean);
    for (const w of tw) { const r = (w.tags || {})['roller_coaster:track']; if (r && !ROLES.test(r)) out.push('roller_coaster:track inconnu « ' + r + ' » sur w' + w.id); }
    if (tw.length && !tw.some(w => /^lift/.test((w.tags || {})['roller_coaster:track'] || ''))) out.push('aucun lift : aucun tronçon roller_coaster:track=lift_hill sur le circuit (r' + D.site.id + ')');
    if (tw.length && !tw.some(w => /^(brake_run|block_brake|waiting)$/.test((w.tags || {})['roller_coaster:track'] || ''))) out.push('aucune zone de freinage : aucun tronçon brake_run ou waiting (r' + D.site.id + ')');
    const st = D && D.spec.polys && by.get('way' + D.spec.polys.station); if (st && st.tags && !st.tags.height && !st.tags['building:levels']) out.push('bâtiment de la gare w' + st.id + ' sans height');
    return out;
  }

  // alertes « À corriger dans OSM » propres au type (format : REGLES, editor/creation.js)
  const regles = [
    [/garage : appareil non reconnu|voie de garage ramifiée/, 'garage', 'corr', 'Voie de garage présente mais l\'appareil (aiguillage ou pont) n\'est pas reconnu.', 'Marquer le rail mobile en roller_coaster:track=moving et relier la voie de garage au circuit.'],
    [/aucun lift/, 'lift', 'bloq', 'Aucun tronçon de lift marqué : le jeu en a besoin.', 'Poser roller_coaster:track=lift_hill sur le tronçon de la montée.'],
    [/aucune zone de freinage/, 'frein', 'bloq', 'Aucune zone de freinage marquée : le jeu en a besoin.', 'Poser roller_coaster:track=brake_run sur le tronçon des freins avant la gare.'],
    [/roller_coaster:track inconnu/, 'role', 'corr', '', 'Utiliser une valeur connue : station, lift_hill, brake_run, waiting, moving, maintenance.']];

  I.MR = Object.assign(I.MR || {}, { creation: { famille: 'montagnes russes', titre: 'Type de montagnes russes', TYPES, typeDepuisOSM, reconnu, controles, regles, debut, ajuste } });
})(typeof module === 'object' && module.exports ? require('../../editor/import/socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
