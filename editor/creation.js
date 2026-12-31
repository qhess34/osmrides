'use strict';
/* Éditeur OSMrides — création d'une attraction de bout en bout depuis OSM (osmrides#74, lot 3 ; docs/ref/editeur-general.md « Création de bout en bout »).
   Partagé par le navigateur (écran « Jeu », editor/jeu.js) et le serveur (editor/server.js) :
   - pour(type) : ce qui est propre au type d'attraction (choix proposés, lecture du type dans OSM, ce que l'import a trouvé, contrôles), déclaré par sa couche (engine/<couche>/import*.js) ;
   - configTexte : configuration <el>.js minimale (const SITE) écrite d'après les données importées (<el>.data.js) ; ce qui vient d'OSM y est relu à chaque chargement
     (OSM.paths, OSM.polys), le reste est un défaut ESTIMÉ, signalé dans l'en-tête du fichier ;
   - alertes : ce qui est à corriger dans OSM, en phrases simples (messages de deduceSpec / build, et quelques contrôles de cohérence), avec gravité ;
   - fichier des alertes ignorées du lieu (lieux/<type>/<lieu>/alertes.json) : validerAlertes.
   Aucun nom de lieu ni d'attraction ici. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.CreationOSM = f(); })(typeof self !== 'undefined' ? self : this, function () {
  const I = typeof module === 'object' && module.exports ? require('./import/socle.js') : self.ImportOSMParts; // parties de l'import, types des couches compris (I.types, editor/import/fiche.js)
  const nomType = k => (I.types.flatMap(T => T.creation.TYPES).find(t => t.kind === k) || {}).nom || k;
  // ce que la création fait pour le type d'une fiche (spec.type ; absent = type par défaut) : {famille, titre, TYPES, typeDepuisOSM, reconnu, controles?, regles?, debut?, ajuste} de engine/<couche>/import*.js
  const pour = id => { const T = I.typeDe(id) || I.typeDe(); return Object.assign({ controles: () => [] }, T.creation, { id: T.id }); };

  // ── configuration <el>.js ──
  const plain = v => v && typeof v === 'object' && 's' in v && Object.keys(v).length === 1 ? Number(v.s) : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).map(k => [k, plain(v[k])])) : v;
  const r1 = v => Math.round(v * 10) / 10;
  function configTexte(o) {
    const O = plain(o.data), C = O.cps || [], P = O.paths || {}, spec = o.spec || {}, A = pour(spec.type),
      kind = A.TYPES.some(t => t.kind === o.kind) ? o.kind : A.TYPES[0].kind, lu = [], est = [];
    if (C.length < 3) throw new Error('données importées sans circuit');
    const tag = t => C.findIndex(c => c.slice(4).includes(t)), i0 = Math.max(0, tag('st0')), i1 = tag('st1') > i0 ? tag('st1') : Math.min(C.length - 1, i0 + 4);
    let lst = 0; for (let i = i0 + 1; i <= i1; i++) lst += Math.hypot(C[i][0] - C[i - 1][0], C[i][2] - C[i - 1][2]);
    const a = C[i0], b = C[i1], mid = C[(i0 + i1) >> 1], dl = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, tx = (b[0] - a[0]) / dl, tz = (b[2] - a[2]) / dl, rx = -tz, rz = tx;
    const pt = (q, d, s) => [r1(q[0] + rx * d + tx * (s || 0)), r1(q[2] + rz * d + tz * (s || 0))];
    const c = { o, O, cps: C, kind, spec, lst, tag, r1, lu, est }; // pour le type : données, abscisses et repères de la gare, listes « lu dans OSM » et « estimé » à compléter
    const X = '@@', S = Object.assign({ id: o.el, title: o.nom || o.el, kind, trackName: 'Voie' }, A.debut ? A.debut(c) : null);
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
    S.cams = { gare: { label: 'Gare', x: r1(cx), z: r1(cz), s: 14 } };
    { const f = Q ? Q[Math.floor(Q.length / 2)] : null; if (f) S.cams.file = { label: 'File', x: r1(f[0]), z: r1(f[1]), s: 12 }; }
    if (A.ajuste) A.ajuste(S, c);
    const body = JSON.stringify(S, null, 1).replace(/"@@((?:[^"\\]|\\.)*)"/g, (m, e) => JSON.parse('"' + e + '"'));
    const text = "'use strict';\n/* " + String(o.nom || o.el).replace(/\*\//g, '') + ' : configuration générée par l\'éditeur OSMrides (création depuis OSM, ' + (o.date || '') + ').\n'
      + '   Lu dans OSM (relu à chaque chargement depuis ' + o.el + '.data.js) : ' + lu.join(', ') + '.\n   Défauts : ' + est.join(' ; ') + '.\n'
      + '   Tout se règle ensuite dans l\'éditeur (Modifier) ; ce qui a un équivalent OSM se corrige dans OSM. */\nconst SITE=' + body + ';\n';
    return { text, lu, estime: est, kind };
  }

  // ── alertes « À corriger dans OSM » ──
  // Gravités : 'bloq' (l'attraction ne peut pas se jouer), 'corr' (jouable mais faux ou incomplet), 'info'
  const GRAV = { bloq: 'Bloquante', corr: 'À corriger', info: 'Info' };
  const objs = m => { const r = []; String(m).replace(/\b([nwr])(\d{1,12})\b/g, (x, t, id) => { r.push({ type: { n: 'node', w: 'way', r: 'relation' }[t], id: +id }); return x; }); return r; };
  // règles : motif du message -> [code, gravité, ce qui ne va pas, ce qu'il faut poser ou corriger (texte, ou fonction du message)]
  const REGLES = [
    [/ne forment pas un circuit fermé|circuit fermé/, 'circuit', 'bloq', 'Le circuit n\'est pas fermé : des tronçons de voie manquent ou ne se touchent pas.', m => { const hors = (/hors relation qui touchent un bout libre : ([w\d, ]+)/.exec(m) || [])[1], libres = (/bouts libres : ([n\d, ]+)/.exec(m) || [])[1], nb = t => t.replace(/[nw]/g, '').trim();
      return hors ? 'Ajouter à la relation le ou les chemins ' + nb(hors) + ' : ils touchent la voie sans en être membres.' : libres ? 'La voie s\'arrête aux points ' + nb(libres) + ' : relier les tronçons par des nœuds communs, ou tracer le tronçon manquant et l\'ajouter à la relation.' :
        'Relier les tronçons par des nœuds communs et ajouter à la relation tous les tronçons de voie du circuit.'; }],
    [/aucun tronçon roller_coaster:track=station|aucun tronçon de gare|aucune gare/, 'gare', 'bloq', 'Aucune gare : aucun tronçon de voie n\'est marqué comme gare.', m => 'Poser ' + ((/\((\w+:track=station)\)/.exec(m) || [])[1] || 'roller_coaster:track=station') + ' sur le tronçon de la gare, membre de la relation.'],
    [/aucune relation type=site|absente de l'extrait/, 'relation', 'bloq', 'L\'attraction OSM est introuvable ou n\'a aucun tronçon de voie.', 'Vérifier que la relation porte type=site et contient les tronçons de voie : ' + I.types.map(T => T.tag).join(' ou ') + '.'],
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
    [/^question : /, 'question', 'info', '', 'Répondre à la question dans l\'éditeur, ou préciser le rôle dans OSM.'],
    [/sans height/, 'hauteur', 'info', 'Bâtiment de la gare sans hauteur : hauteur supposée.', 'Poser height=* (en m) sur le bâtiment.'],
    [/à confirmer dans l'éditeur si besoin/, null]];
  // msgs : liste de messages (todo, warnings, notes, contrôles, erreur) ; els : objets OSM pour les noms ; rel : relation de l'attraction
  function alertes(msgs, els, rel) {
    const by = new Map((els || []).map(e => [e.type + e.id, e])), seen = new Set(), out = [], regles = I.types.flatMap(T => T.creation.regles || []).concat(REGLES); // règles propres aux types, puis communes
    for (const m0 of msgs) { const m = String(m0), R = regles.find(r => r[0].test(m)); if (R && !R[1]) continue;
      const [, code, grav, quoi, faire] = R || [null, 'autre', 'corr', '', 'Vérifier cet objet dans OSM.'];
      const ob = objs(m.replace(/^question : /, '')), o = ob[0] || (rel ? { type: 'relation', id: +rel } : null), e = o && by.get(o.type + o.id), cle = (code || 'autre') + ':' + (o ? o.type[0] + o.id : '-') + (R ? '' : ':' + m.slice(0, 40));
      if (seen.has(cle)) continue; seen.add(cle);
      out.push({ cle, grav, objet: o && Object.assign({ nom: e && e.tags && e.tags.name || null }, o), autres: ob.slice(1, 6), quoi: quoi || m.replace(/^question : /, ''), faire: typeof faire === 'function' ? faire(m) : faire, detail: m });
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
  return { nomType, pour, configTexte, alertes, GRAV, validerAlertes, plain };
});
