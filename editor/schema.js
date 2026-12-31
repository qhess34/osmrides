'use strict';
/* Éditeur T2Z : format de lieux/<type>/<lieu>/<el>.game.js, validation et diff. Partagé par le serveur (Node, require) et l'interface (navigateur, window.T2ZSchema).
   Format (docs/ARCHITECTURE.md D1) : un en-tête de commentaires, puis `const GAME = <JSON strict>;`. */
(function (root) {
  const HEAD = '// Données du jeu écrites par l\'éditeur T2Z (editor/, docs/ARCHITECTURE.md D1-D3) : priorité sur SITE (lieux/<type>/<lieu>/<el>.js).\n'
    + '// Le corps est du JSON strict : à modifier de préférence avec l\'éditeur (docker compose up -d, http://127.0.0.1:8787/).\n';
  const KNOWN = ['version', 'barriers', 'controlRooms', 'boardAreas', 'queueEntry', 'queueEnd', 'look']; // plus les sections des couches (SECTIONS)
  // Sections de GAME propres à un type d'attraction (docs/ARCHITECTURE.md D14) : déclarées par engine/<couche>/schema.js, section({cle, normalize(v), validate(v, E, W, ctx)}).
  const SECTIONS = {};
  function section(def) { SECTIONS[def.cle] = def; if (!KNOWN.includes(def.cle)) KNOWN.push(def.cle); }
  // GAME.site (docs/ARCHITECTURE.md D9) : surcharges partielles de SITE, liste blanche stricte. Chaque couche déclare ses clés par sitePart({keys, validate(T, E, W, ctx), normalize(t, o)}) ;
  // le noyau (engine/noyau/schema.js : objectif, caméras, textes, éclair, postes de maintenance) et les types (engine/montagnes-russes/schema.js). Toute clé hors liste est refusée.
  // Valeur absente = valeur d'origine de SITE ; GAME.site n'est écrit que par une modification dans l'éditeur.
  const SITE_PARTS = [];
  function sitePart(def) { SITE_PARTS.push(def); }
  section({ cle: 'site',
    validate(T, E, W, ctx) {
      if (!T || typeof T !== 'object' || Array.isArray(T)) { E.push('site : objet attendu'); return; }
      const ok = [].concat(...SITE_PARTS.map(p => p.keys));
      for (const k of Object.keys(T)) if (!ok.includes(k)) E.push('site.' + k + ' : clé refusée (autorisées : ' + ok.join(', ') + ')');
      for (const p of SITE_PARTS) p.validate(T, E, W, ctx || {});
    },
    normalize(t) { const o = {}; for (const p of SITE_PARTS) p.normalize(t, o); return o; } });
  // LIEU (osmrides#53) : lieux/<type>/<lieu>/lieu.js, `const LIEU = {rel?, bbox?, hours?}` ; commun à toutes les attractions du lieu, facultatif (absent = horaires du moteur, 10:00 à 19:00).
  // Le nom du lieu et le registre de ses attractions sont dans le CATALOGUE du jeu (lieux/index.js, ci-dessous ; décision du propriétaire 04/12), pas ici.
  const HM = /^([01]?\d|2[0-3]):([0-5]\d)$/, hm = v => { const m = HM.exec(v); return m ? +m[1] * 60 + +m[2] : NaN; };
  const LIEU_MIN = 120; // ouverture d'au moins 2 h (ESTIMÉ, même borne que le moteur : engine/noyau/base.js)
  const LIEU_DEF = { open: '10:00', close: '19:00' }; // horaires sans lieu.js (même valeur que engine/noyau/base.js T_OPEN, T_CLOSE)
  const ID = /^[a-z0-9-]{1,40}$/, EL_ID = ID, EL_RES = ['lieu', 'plan', 'index'], EL_MAX = 64, EL_NOM = 80, EL_RESUME = 120; // EL_RES : noms de fichiers du lieu (lieu.js, plan.data.js), jamais une attraction
  const RL = typeof ROLE !== 'undefined' ? ROLE : typeof require === 'function' ? require('../engine/noyau/role.js') : null; // rôles et types d'objectifs du lieu (engine/noyau/role.js, étape 6 de docs/ref/lieu-complet.md) : une seule table pour la page du lieu et l'éditeur
  const LIEU_KEYS = ['rel', 'bbox', 'hours', 'objectifs', 'postes', 'origines', 'role']; // relation OSM du lieu (facultative), emprise (degrés, lue dans OSM ou autour d'un point), horaires, page du lieu (ci-dessous)
  /* Page du lieu (osmrides#74, #57 point 1 ; docs/ref/editeur-general.md « Page du lieu ») : réglages communs à TOUTES les attractions du lieu, lus par le moteur (engine/noyau/base.js coucheLieu ;
     priorité : GAME.site de l'attraction > lieu > SITE).
     - objectifs : [{pour, type, valeur}] ; pour 'attraction' (chaque attraction du lieu, lu par le moteur) : type 'passagers' (passagers par heure, comme GAME.site.goal) ;
       pour 'lieu' (objectif du rôle du joueur, lu par la page du lieu seulement, étape 6) : un type de ROLE.OBJECTIFS (engine/noyau/role.js), valeur entière dans ses bornes ; si `role` est défini, un type de ce rôle seulement.
     - role : type de lieu = clé de ROLE.LIEUX ('parc', 'station') : le libellé du rôle du joueur (« Chef de parc », « Chef de station ») et ses actions en dépendent ; absent = pas de rôle.
     - postes : [{nom, pos: [lon, lat]}] (postes de maintenance du lieu, degrés) ; chaque travail d'une attraction va au poste le plus proche de sa position dans SITE.
     - origines : {<attraction>: [lat, lon]} (origine du repère de chaque attraction, lue dans sa fiche d'import) : écrite par le serveur quand il y a des postes, jamais à la main. */
  const LIEU_OBJ = { pour: ['attraction', 'lieu'], type: ['passagers'], valeur: [10, 20000], defaut: 400 }, LIEU_POSTES = 32, POSTE_NOMS = ['Atelier', 'Local technique', 'Poste de maintenance']; // bornes et défaut ESTIMÉS (mêmes que GAME.site.goal et le moteur)
  const TYPES_LIEU = [['parc', 'Parcs d\'attractions']]; // types de lieu proposés à la création d'un lieu (docs/hierarchie.md) ; les autres viendront avec leur couche du moteur
  const IMG = /^img\/[a-z0-9_\/.-]{1,120}\.(jpg|jpeg|png|webp)$/; // vignette de l'écran de choix (fichier du dépôt de jeu)
  const r7 = v => Math.round(v * 1e7) / 1e7, relOk = v => Number.isInteger(v) && v > 0;
  const txt = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !/[\u0000-\u001f<>]/.test(v);
  function validateLieu(L) {
    const E = [], W = [];
    if (!L || typeof L !== 'object' || Array.isArray(L)) return { errors: ['LIEU doit être un objet'], warnings: W };
    for (const k of Object.keys(L)) if (!LIEU_KEYS.includes(k)) E.push('lieu.' + k + ' : clé refusée (autorisées : ' + LIEU_KEYS.join(', ') + ')');
    if ('rel' in L && !relOk(L.rel)) E.push('lieu.rel : identifiant de relation OSM attendu');
    if ('bbox' in L && !(Array.isArray(L.bbox) && L.bbox.length === 4 && L.bbox.every(v => typeof v === 'number' && isFinite(v)) && L.bbox[0] >= -180 && L.bbox[2] <= 180 && L.bbox[1] >= -90 && L.bbox[3] <= 90
      && L.bbox[0] < L.bbox[2] && L.bbox[1] < L.bbox[3] && L.bbox[2] - L.bbox[0] <= 1 && L.bbox[3] - L.bbox[1] <= 1)) E.push('lieu.bbox : emprise [ouest, sud, est, nord] en degrés attendue (1 degré au plus)');
    if ('hours' in L) {
      const H = L.hours, E0 = E.length;
      if (!H || typeof H !== 'object' || Array.isArray(H)) E.push('lieu.hours : objet {open, close} attendu');
      else {
        for (const k of Object.keys(H)) if (k !== 'open' && k !== 'close') E.push('lieu.hours.' + k + ' : clé refusée');
        for (const k of ['open', 'close']) if (typeof H[k] !== 'string' || !HM.test(H[k])) E.push('lieu.hours.' + k + ' : heure hh:mm attendue');
        if (E.length === E0 && hm(H.close) - hm(H.open) < LIEU_MIN) E.push('lieu.hours : ouverture de ' + (LIEU_MIN / 60) + ' h au moins (ESTIMÉ), fermeture avant minuit');
        if (E.length === E0) W.push('lieu.hours : vaut pour TOUTES les attractions du lieu (fichier lieu.js commun)');
      }
    }
    if ('role' in L && !(RL && typeof L.role === 'string' && Object.prototype.hasOwnProperty.call(RL.LIEUX, L.role))) E.push('lieu.role : ' + (RL ? Object.keys(RL.LIEUX).join(', ') : 'rôles indisponibles') + ' attendu');
    if ('objectifs' in L) {
      const O = L.objectifs;
      if (!Array.isArray(O) || O.length > 8) E.push('lieu.objectifs : liste de 8 objectifs au plus attendue');
      else O.forEach((o, i) => { const p = 'lieu.objectifs.' + i;
        if (!o || typeof o !== 'object' || Array.isArray(o)) return E.push(p + ' : objet {pour, type, valeur} attendu');
        for (const k of Object.keys(o)) if (!['pour', 'type', 'valeur'].includes(k)) E.push(p + '.' + k + ' : clé refusée');
        if (!LIEU_OBJ.pour.includes(o.pour)) E.push(p + '.pour : ' + LIEU_OBJ.pour.join(', ') + ' attendu');
        else if (o.pour === 'lieu') { // objectif du rôle : type de la table des rôles, permis par le type de lieu s'il est défini, cible dans les bornes du type
          const D = RL && Object.prototype.hasOwnProperty.call(RL.OBJECTIFS, o.type) ? RL.OBJECTIFS[o.type] : null, R = RL && typeof L.role === 'string' ? RL.LIEUX[L.role] : null;
          if (!D) E.push(p + '.type : ' + (RL ? Object.keys(RL.OBJECTIFS).join(', ') : 'rôles indisponibles') + ' attendu');
          else if (R && !R.objectifs.includes(o.type)) E.push(p + '.type : ' + R.objectifs.join(', ') + ' (types du rôle « ' + R.role + ' »)');
          if (D && !(Number.isInteger(o.valeur) && o.valeur >= D.bornes[0] && o.valeur <= D.bornes[1])) E.push(p + '.valeur : entier de ' + D.bornes.join(' à '));
        } else {
          if (!LIEU_OBJ.type.includes(o.type)) E.push(p + '.type : ' + LIEU_OBJ.type.join(', ') + ' (seul lu pour une attraction)');
          if (!(Number.isInteger(o.valeur) && o.valeur >= LIEU_OBJ.valeur[0] && o.valeur <= LIEU_OBJ.valeur[1])) E.push(p + '.valeur : entier de ' + LIEU_OBJ.valeur.join(' à '));
        }
        if (O.findIndex(q => q && q.pour === o.pour && q.type === o.type) !== i) E.push(p + ' : objectif en double'); });
    }
    const deg = v => Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'number' && isFinite(x)) && Math.abs(v[0]) <= 180 && Math.abs(v[1]) <= 90;
    if ('postes' in L) {
      const P = L.postes;
      if (!Array.isArray(P) || P.length > LIEU_POSTES) E.push('lieu.postes : liste de ' + LIEU_POSTES + ' postes au plus attendue');
      else P.forEach((q, i) => { const p = 'lieu.postes.' + i;
        if (!q || typeof q !== 'object' || Array.isArray(q)) return E.push(p + ' : objet {nom, pos} attendu');
        for (const k of Object.keys(q)) if (!['nom', 'pos'].includes(k)) E.push(p + '.' + k + ' : clé refusée');
        if (!txt(q.nom, 40) || /["\\]/.test(q.nom)) E.push(p + '.nom : texte de 1 à 40 caractères');
        if (!deg(q.pos)) E.push(p + '.pos : [longitude, latitude] en degrés attendu'); });
    }
    if ('origines' in L) {
      const R = L.origines;
      if (!R || typeof R !== 'object' || Array.isArray(R) || Object.keys(R).length > EL_MAX) E.push('lieu.origines : objet {<attraction>: [lat, lon]} attendu');
      else for (const k of Object.keys(R)) if (!ID.test(k) || !(Array.isArray(R[k]) && deg([R[k][1], R[k][0]]))) E.push('lieu.origines.' + k + ' : [latitude, longitude] en degrés attendu');
    }
    return { errors: E, warnings: W };
  }
  const pad2 = n => String(n).padStart(2, '0'), hhmm = v => { const t = hm(v); return pad2(Math.floor(t / 60)) + ':' + pad2(t % 60); };
  const LIEU_HEAD = '// Réglages du lieu, écrits par l\'éditeur OSMrides (écran « Jeu ») : valent pour TOUTES les attractions du lieu. Facultatif ; absent = valeurs par défaut du moteur.\n';
  const textLieu = L => { const o = {}; if (L && L.rel) o.rel = L.rel; if (L && L.bbox) o.bbox = L.bbox.map(r7); if (L && L.hours) o.hours = { open: hhmm(L.hours.open), close: hhmm(L.hours.close) }; if (L && L.role) o.role = L.role;
    if (L && Array.isArray(L.objectifs) && L.objectifs.length) o.objectifs = L.objectifs.map(q => ({ pour: q.pour, type: q.type, valeur: q.valeur }));
    if (L && Array.isArray(L.postes) && L.postes.length) { o.postes = L.postes.map(q => ({ nom: q.nom.trim(), pos: q.pos.map(r7) }));
      if (L.origines && Object.keys(L.origines).length) { o.origines = {}; for (const k of Object.keys(L.origines).sort()) o.origines[k] = L.origines[k].map(r7); } } // origines : seulement avec des postes
    return LIEU_HEAD + 'const LIEU = ' + JSON.stringify(o, null, 2) + ';\n'; };
  // Littéral JS de données (objets, tableaux, chaînes '…' ou "…", nombres, true / false / null, clés sans guillemets, virgule finale) lu sans eval ; rend [valeur, position suivante]
  function lit(src, i) {
    const ws = () => { for (;;) { while (/\s/.test(src[i] || '')) i++; if (src.startsWith('//', i)) { i = src.indexOf('\n', i); if (i < 0) i = src.length; } else if (src.startsWith('/*', i)) { i = src.indexOf('*/', i) + 2; if (i < 2) throw new Error('commentaire non fermé'); } else return; } };
    const str = () => { const q = src[i++]; let o = ''; while (src[i] !== q) { if (i >= src.length) throw new Error('chaîne non fermée'); if (src[i] === '\\') { const c = src[++i]; o += c === 'n' ? '\n' : c === 't' ? '\t' : c === 'u' ? String.fromCharCode(parseInt(src.substr(i + 1, 4), 16)) : c; if (c === 'u') i += 4; i++; } else o += src[i++]; } i++; return o; };
    const val = () => { ws(); const c = src[i];
      if (c === '{') { i++; const o = {}; for (;;) { ws(); if (src[i] === '}') { i++; return o; } let k; if (src[i] === '"' || src[i] === "'") k = str(); else { const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i)); if (!m) throw new Error('clé attendue à ' + i); k = m[0]; i += k.length; }
        ws(); if (src[i++] !== ':') throw new Error('« : » attendu à ' + i); o[k] = val(); ws(); if (src[i] === ',') i++; else if (src[i] !== '}') throw new Error('« , » ou « } » attendu à ' + i); } }
      if (c === '[') { i++; const a = []; for (;;) { ws(); if (src[i] === ']') { i++; return a; } a.push(val()); ws(); if (src[i] === ',') i++; else if (src[i] !== ']') throw new Error('« , » ou « ] » attendu à ' + i); } }
      if (c === '"' || c === "'") return str();
      const m = /^(-?\d+(\.\d+)?([eE][-+]?\d+)?|true|false|null)/.exec(src.slice(i)); if (!m) throw new Error('valeur attendue à ' + i); i += m[0].length; return JSON.parse(m[0]); };
    const v = val(); return [v, i];
  }
  // Lecture : JSON strict (fichier écrit par l'éditeur) ou littéral JS simple écrit à la main ; `elements` d'un lieu.js de la branche précédente lu pour la migration vers le catalogue
  function parseLieu(src) { const m = /const\s+LIEU\s*=\s*/.exec(src); if (!m) throw new Error('`const LIEU =` introuvable'); return lit(src, m.index + m[0].length)[0]; }
  // CATALOGUE du jeu (décision du propriétaire 04/12) : lieux/index.js du dépôt de jeu, DONNÉES seules : `const TYPES = [{id, nom}]; const LIEUX = [{type, id, nom, img?, elements: [{id, nom, rel?, resume?, img?}]}];`
  // = registre des attractions de chaque lieu (ordre du menu ; nom = `name` de la relation OSM type=site `rel`), lu par l'écran de choix du jeu et par l'éditeur. Tout autre code du fichier
  // (fonctions, migration) empêche l'éditeur de l'écrire (`code` : ce qui reste à déplacer côté jeu).
  function parseCat(src) {
    const out = { types: null, lieux: null }, reste = [];
    let i = 0; const re = /const\s+(TYPES|LIEUX)\s*=\s*/g; let m;
    while ((m = re.exec(src))) { reste.push(src.slice(i, m.index)); const [v, j] = lit(src, m.index + m[0].length); out[m[1] === 'TYPES' ? 'types' : 'lieux'] = v; i = j; if (src[i] === ';') i++; re.lastIndex = i; }
    reste.push(src.slice(i));
    const code = reste.join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/['"]use strict['"];?/g, '').trim();
    if (!out.types || !out.lieux) throw new Error('`const TYPES =` ou `const LIEUX =` introuvable');
    return { types: out.types, lieux: out.lieux, code: code ? code.slice(0, 160) : '' };
  }
  // ctx : {lieux: ['<type>/<lieu>' des dossiers existants], fichiers: {'<type>/<lieu>': [<el> qui ont leur <el>.js]}}
  function validateCat(C, ctx) {
    const E = [], W = [], c = ctx || {};
    if (!C || !Array.isArray(C.types) || !Array.isArray(C.lieux)) return { errors: ['catalogue {types, lieux} attendu'], warnings: W };
    const ty = new Set();
    C.types.forEach((t, i) => { const at = 'TYPES[' + i + ']'; if (!t || typeof t !== 'object' || Array.isArray(t)) return E.push(at + ' : objet {id, nom} attendu');
      for (const k of Object.keys(t)) if (k !== 'id' && k !== 'nom') E.push(at + '.' + k + ' : clé refusée');
      if (typeof t.id !== 'string' || !ID.test(t.id) || ty.has(t.id)) E.push(at + '.id : identifiant attendu, unique'); else ty.add(t.id);
      if (!txt(t.nom, EL_NOM)) E.push(at + '.nom : texte de 1 à ' + EL_NOM + ' caractères attendu'); });
    const lx = new Set(), els = new Set();
    C.lieux.forEach((l, i) => { const at = 'LIEUX[' + i + ']'; if (!l || typeof l !== 'object' || Array.isArray(l)) return E.push(at + ' : objet {type, id, nom, elements} attendu');
      for (const k of Object.keys(l)) if (!['type', 'id', 'nom', 'img', 'elements'].includes(k)) E.push(at + '.' + k + ' : clé refusée (autorisées : type, id, nom, img, elements)');
      if ('img' in l && !(typeof l.img === 'string' && IMG.test(l.img))) E.push(at + '.img : image du dépôt de jeu attendue (img/….jpg)');
      if (!ty.has(l.type)) E.push(at + '.type : type absent de TYPES');
      const lid = l.type + '/' + l.id;
      if (typeof l.id !== 'string' || !ID.test(l.id) || lx.has(lid)) E.push(at + '.id : identifiant de dossier attendu, unique'); else lx.add(lid);
      if (Array.isArray(c.lieux) && !c.lieux.includes(lid)) E.push(at + ' : dossier lieux/' + lid + '/ absent');
      if (!txt(l.nom, EL_NOM)) E.push(at + '.nom : texte de 1 à ' + EL_NOM + ' caractères attendu');
      const A = l.elements, F = c.fichiers && c.fichiers[lid];
      if (!Array.isArray(A) || A.length > EL_MAX) return E.push(at + '.elements : liste de ' + EL_MAX + ' attractions au plus attendue');
      if (!A.length) W.push(at + ' : aucune attraction dans le menu du lieu');
      A.forEach((e, j) => { const ae = at + '.elements[' + j + ']';
        if (!e || typeof e !== 'object' || Array.isArray(e)) return E.push(ae + ' : objet {id, nom} attendu');
        for (const k of Object.keys(e)) if (!['id', 'nom', 'rel', 'resume', 'img'].includes(k)) E.push(ae + '.' + k + ' : clé refusée (autorisées : id, nom, rel, resume, img)');
        if ('img' in e && !(typeof e.img === 'string' && IMG.test(e.img) && !e.img.includes('..'))) E.push(ae + '.img : vignette img/….jpg|png|webp du dépôt de jeu attendue');
        if (typeof e.id !== 'string' || !ID.test(e.id) || EL_RES.includes(e.id)) E.push(ae + '.id : identifiant de fichier attendu (a-z, 0-9, -), ni ' + EL_RES.join(', '));
        else if (els.has(e.id)) E.push(ae + '.id : « ' + e.id + ' » déjà dans le jeu (les identifiants des fiches d\'import <el>.fiche.json sont communs à tout le jeu)'); else els.add(e.id);
        if (!txt(e.nom, EL_NOM)) E.push(ae + '.nom : texte de 1 à ' + EL_NOM + ' caractères attendu');
        if ('rel' in e && !relOk(e.rel)) E.push(ae + '.rel : identifiant de relation OSM attendu');
        if ('resume' in e && !txt(e.resume, EL_RESUME)) E.push(ae + '.resume : texte de 1 à ' + EL_RESUME + ' caractères attendu');
        if (F && typeof e.id === 'string' && !F.includes(e.id)) E.push(ae + ' : « ' + e.id + ' » sans fichier de configuration <el>.js dans le lieu'); }); });
    return { errors: E, warnings: W };
  }
  const CAT_HEAD = '// Catalogue du jeu (docs/hierarchie.md), DONNÉES seules, écrit par l\'éditeur OSMrides (écran « Jeu ») : types de lieux, lieux, et pour chaque lieu le registre de ses attractions\n'
    + '// dans l\'ordre du menu (nom = `name` de la relation OSM type=site `rel`). Lu par l\'écran de choix, plan.html, jeu.html et l\'éditeur. Aucun code ici.\n';
  const textCat = C => CAT_HEAD + 'const TYPES = ' + JSON.stringify(C.types.map(t => ({ id: t.id, nom: t.nom.trim() })), null, 2) + ';\nconst LIEUX = '
    + JSON.stringify(C.lieux.map(l => ({ type: l.type, id: l.id, nom: l.nom.trim(), ...(l.img ? { img: l.img } : {}), elements: l.elements.map(e => Object.assign({ id: e.id, nom: e.nom.trim() }, e.rel ? { rel: e.rel } : {}, e.resume ? { resume: e.resume.trim() } : {}, e.img ? { img: e.img } : {})) })), null, 2) + ';\n';
  // GAME.look (issue #45, D11) : apparence de la file et des quais ; textures et matériaux générés par le moteur (engine/render.js mkLook).
  const LOOK = { tex: ['concrete', 'asphalt', 'sand', 'pavers', 'deck', 'metal', 'galva'], rail: ['metal', 'wood', 'stone'], w: [0.5, 15] }; // w : largeur d'un chemin ou d'un escalier (m)
  const LIM = { xz: 5000, ang: 720, len: [0.2, 20], size: [0.5, 40], rooms: 1, barriers: 500, areas: 1, pts: [3, 64], qeLen: [0, 30], qeAng: 360, local: 60 }; // qeLen / qeAng : entrée de file (issue #39), longueur en m (même borne que le moteur, QE_MAX) et orientation en degrés // depth (travées) : engine/montagnes-russes/schema.js

  const HEX = /^#[0-9a-fA-F]{6}$/, RGBA = /^rgba\(\d{1,3},\d{1,3},\d{1,3},(0|1|0?\.\d{1,3})\)$/;

  // Valeurs arrondies (cm, dixième de degré) pour un fichier lisible et un diff stable.
  const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
  function normalize(g) {
    const o = {};
    for (const k of Object.keys(g || {})) {
      if (k === 'barriers') {
        o.barriers = {};
        for (const key of Object.keys(g.barriers).sort()) {
          const b = g.barriers[key];
          if (/^b[0-9]+$/.test(key)) { const q = { x: r2(b.x), z: r2(b.z), ang: r1(b.ang), len: r2(b.len) }; if (b.open === true) q.open = true; if (b.sw === -1) q.sw = -1; if (typeof b.oa === 'number') q.oa = r1(b.oa); o.barriers[key] = q; } // issue #37 ; oa : angle du vantail ouvert (propriétaire 08/12)
          else o.barriers[key] = b.off === true ? { off: true } : { x: r2(b.x), z: r2(b.z), a: { ang: r1(b.a.ang), len: r2(b.a.len) }, b: { ang: r1(b.b.ang), len: r2(b.b.len) } }; // ancien format (lu, converti par le moteur)
        }
      } else if (k === 'controlRooms') {
        o.controlRooms = g.controlRooms.map(r => { const q = { id: r.id, x: r2(r.x), z: r2(r.z), angle: r1(r.angle), w: r2(r.w), d: r2(r.d), main: r.main !== false }; for (const f of ['beacon', 'label']) if (Array.isArray(r[f])) q[f] = [r2(r[f][0]), r2(r[f][1])]; return q; });
      } else if (k === 'boardAreas') {
        o.boardAreas = g.boardAreas.map(a => ({ id: a.id, pts: a.pts.map(p => [r2(p[0]), r2(p[1])]) }));
      } else if (k === 'queueEntry') {
        o.queueEntry = { len: r2(g.queueEntry.len), ang: r1(g.queueEntry.ang) };
      } else if (k === 'queueEnd') {
        o.queueEnd = { x: r2(g.queueEnd.x), z: r2(g.queueEnd.z) };
      } else if (k === 'look') {
        o.look = {}; const L = g.look;
        for (const f of ['queue', 'plat']) if (L[f]) { const q = {}; if (L[f].col) q.col = String(L[f].col).toLowerCase(); if (L[f].tex) q.tex = L[f].tex; if (Object.keys(q).length) o.look[f] = q; }
        if (L.ways) { const W = {}; for (const id of Object.keys(L.ways).sort()) { const q = {}; if (L.ways[id].col) q.col = String(L.ways[id].col).toLowerCase(); if (L.ways[id].tex) q.tex = L.ways[id].tex; if (L.ways[id].w) { q.w = r2(L.ways[id].w); if (L.ways[id].est === true) q.est = true; } if (Object.keys(q).length) W[id] = q; } if (Object.keys(W).length) o.look.ways = W; } // sol par chemin de file OSM (issue #45)
        if (L.rail) o.look.rail = L.rail; if (L.railCol) o.look.railCol = String(L.railCol).toLowerCase(); if (L.gate) o.look.gate = String(L.gate).toLowerCase(); if (L.roof) o.look.roof = String(L.roof).toLowerCase();
      } else if (SECTIONS[k]) o[k] = SECTIONS[k].normalize(g[k]);
      else o[k] = g[k]; // clé inconnue (lot futur) : conservée telle quelle
    }
    return o;
  }

  const num = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;
  // Renvoie {errors:[…], warnings:[…]} ; aucune écriture si errors n'est pas vide.
  // ctx.trainMax (facultatif) : nombre de places où un train peut attendre sur l'attraction (TRAIN_MAX du moteur, issue #32) ; borne site.trains en plus de SL.trains.
  function validate(g, ctx) {
    const E = [], W = [];
    if (!g || typeof g !== 'object' || Array.isArray(g)) return { errors: ['GAME doit être un objet'], warnings: W };
    for (const k of Object.keys(g)) if (!KNOWN.includes(k)) W.push('clé inconnue de cet éditeur, conservée sans modification : ' + k);
    if ('version' in g && g.version !== 1) E.push('version : 1 attendu');
    if ('barriers' in g) {
      const B = g.barriers;
      if (!B || typeof B !== 'object' || Array.isArray(B)) E.push('barriers : objet attendu');
      else {
        const keys = Object.keys(B);
        if (keys.length > LIM.barriers) E.push('barriers : trop de surcharges');
        let legacy = 0;
        for (const key of keys) {
          const b = B[key], p = 'barriers["' + key + '"]';
          if (!b || typeof b !== 'object' || Array.isArray(b)) { E.push(p + ' : objet attendu'); continue; }
          // issue #37 : barrière indépendante posée à la main, clé 'b<n>' : {x, z, ang, len, open?, sw?} (pivot, angle en degrés de la position fermée, longueur,
          // ouverte au début de la partie, sens d'ouverture 1 / -1 ; oa : angle en degrés du vantail ouvert, absent = ang + sw x 90, propriétaire 08/12)
          if (/^b[1-9][0-9]{0,3}$/.test(key)) {
            for (const k of Object.keys(b)) if (!['x', 'z', 'ang', 'len', 'open', 'sw', 'oa'].includes(k)) E.push(p + ' : clé inconnue ' + k);
            if ('oa' in b && !num(b.oa, -LIM.ang, LIM.ang)) E.push(p + '.oa : degrés, de -720 à 720');
            if (!num(b.x, -LIM.xz, LIM.xz) || !num(b.z, -LIM.xz, LIM.xz)) E.push(p + ' : x, z (m) hors bornes');
            if (!num(b.ang, -LIM.ang, LIM.ang)) E.push(p + '.ang : degrés, de -720 à 720');
            if (!num(b.len, LIM.len[0], LIM.len[1])) E.push(p + '.len : de ' + LIM.len[0] + ' à ' + LIM.len[1] + ' m');
            if ('open' in b && typeof b.open !== 'boolean') E.push(p + '.open : true ou false');
            if ('sw' in b && b.sw !== 1 && b.sw !== -1) E.push(p + '.sw : 1 ou -1');
            continue;
          }
          // ancien format (lot 1 à issue #34) : 'entry', 'fork:<tronçon>:<rôle>', 'add:<tronçon>:<n>' = {x, z, a:{ang, len}, b:{ang, len}} ou {off:true} ; accepté,
          // converti par le moteur en barrières indépendantes à la lecture, remplacé par l'éditeur à la première modification d'une barrière
          const isAdd = /^add:[^\n"\\:]{1,80}:[1-9][0-9]{0,2}$/.test(key);
          if (!isAdd && !/^(entry|fork:[^\n"\\]{1,80}:[a-z]+[0-9]+(#[0-9]+)?)$/.test(key)) { E.push(p + ' : clé invalide (b<n> attendu)'); continue; }
          legacy++;
          if ('off' in b) { if (isAdd) E.push(p + ' : une barrière ajoutée se supprime en retirant sa clé (pas de off)'); else if (b.off !== true || Object.keys(b).length !== 1) E.push(p + ' : suppression = {"off": true} seul'); continue; }
          for (const k of Object.keys(b)) if (!['x', 'z', 'a', 'b'].includes(k)) E.push(p + ' : clé inconnue ' + k);
          if (!num(b.x, -LIM.xz, LIM.xz) || !num(b.z, -LIM.xz, LIM.xz)) E.push(p + ' : x, z (m) hors bornes');
          for (const s of ['a', 'b']) {
            const q = b[s];
            if (!q || typeof q !== 'object') { E.push(p + '.' + s + ' : objet {ang, len} attendu'); continue; }
            for (const k of Object.keys(q)) if (!['ang', 'len'].includes(k)) E.push(p + '.' + s + ' : clé inconnue ' + k);
            if (!num(q.ang, -LIM.ang, LIM.ang)) E.push(p + '.' + s + '.ang : degrés, de -720 à 720');
            if (!num(q.len, LIM.len[0], LIM.len[1])) E.push(p + '.' + s + '.len : de ' + LIM.len[0] + ' à ' + LIM.len[1] + ' m');
          }
        }
        if (legacy) W.push('barriers : ' + legacy + ' barrière(s) à l\'ancien format (surcharges, ajouts), converties par le jeu en barrières indépendantes ; réécrites au format b<n> à la première modification d\'une barrière');
      }
    }
    if ('controlRooms' in g) {
      const R = g.controlRooms;
      if (!Array.isArray(R)) E.push('controlRooms : liste attendue');
      else {
        if (R.length > LIM.rooms) E.push('controlRooms : une seule salle de contrôle par attraction (décision du propriétaire, lot 1)');
        const ids = new Set();
        R.forEach((r, i) => {
          const p = 'controlRooms[' + i + ']';
          if (!r || typeof r !== 'object') { E.push(p + ' : objet attendu'); return; }
          for (const k of Object.keys(r)) if (!['id', 'x', 'z', 'angle', 'w', 'd', 'main', 'beacon', 'label'].includes(k)) E.push(p + ' : clé inconnue ' + k);
          if (typeof r.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(r.id)) E.push(p + '.id : lettres, chiffres, - ou _');
          else if (ids.has(r.id)) E.push(p + '.id : en double'); else ids.add(r.id);
          if (!num(r.x, -LIM.xz, LIM.xz) || !num(r.z, -LIM.xz, LIM.xz)) E.push(p + ' : x, z (m) hors bornes');
          if (!num(r.angle, -LIM.ang, LIM.ang)) E.push(p + '.angle : degrés, de -720 à 720');
          if (!num(r.w, LIM.size[0], LIM.size[1]) || !num(r.d, LIM.size[0], LIM.size[1])) E.push(p + ' : w, d de ' + LIM.size[0] + ' à ' + LIM.size[1] + ' m');
          if ('main' in r && typeof r.main !== 'boolean') E.push(p + '.main : booléen');
          for (const f of ['beacon', 'label']) if (f in r && !(Array.isArray(r[f]) && r[f].length === 2 && r[f].every(v => num(v, -LIM.local, LIM.local)))) E.push(p + '.' + f + ' : [x, z] en m dans le repère de la salle (de -' + LIM.local + ' à ' + LIM.local + ')'); // gyrophare (borné à la salle +/- 0,5 m par le moteur) et étiquette du pupitre
        });
      }
    }
    if ('boardAreas' in g) { // zone d'attente du quai d'embarquement (issue #22) : un polygone simple par quai ; le jeu n'a qu'un quai d'embarquement
      const A = g.boardAreas;
      if (!Array.isArray(A)) E.push('boardAreas : liste attendue');
      else {
        if (A.length > LIM.areas) E.push('boardAreas : un seul polygone (un seul quai d\'embarquement par attraction)');
        A.forEach((a, i) => {
          const p = 'boardAreas[' + i + ']';
          if (!a || typeof a !== 'object' || Array.isArray(a)) { E.push(p + ' : objet attendu'); return; }
          for (const k of Object.keys(a)) if (!['id', 'pts'].includes(k)) E.push(p + ' : clé inconnue ' + k);
          if (typeof a.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(a.id)) E.push(p + '.id : lettres, chiffres, - ou _');
          const P = a.pts;
          if (!Array.isArray(P) || P.length < LIM.pts[0] || P.length > LIM.pts[1]) { E.push(p + '.pts : de ' + LIM.pts[0] + ' à ' + LIM.pts[1] + ' sommets [x, z]'); return; }
          if (!P.every(q => Array.isArray(q) && q.length === 2 && num(q[0], -LIM.xz, LIM.xz) && num(q[1], -LIM.xz, LIM.xz))) { E.push(p + '.pts : sommets [x, z] (m) attendus, dans les bornes'); return; }
          let ar = 0; for (let i2 = 0, j = P.length - 1; i2 < P.length; j = i2++) ar += P[j][0] * P[i2][1] - P[i2][0] * P[j][1];
          if (Math.abs(ar) / 2 < 0.5) E.push(p + ' : surface trop petite (0,5 m² au moins)');
          if (selfCross(P)) E.push(p + ' : bords qui se croisent (polygone simple attendu)');
        });
      }
    }
    if ('queueEntry' in g) { // entrée de file (issue #39) : prolongement droit depuis le début du chemin de file OSM, longueur (m) et orientation (degrés, 0 = est, 90 = sud)
      const Q = g.queueEntry;
      if (!Q || typeof Q !== 'object' || Array.isArray(Q)) E.push('queueEntry : objet {len, ang} attendu');
      else {
        for (const k of Object.keys(Q)) if (k !== 'len' && k !== 'ang') E.push('queueEntry : clé inconnue ' + k);
        if (!num(Q.len, LIM.qeLen[0], LIM.qeLen[1])) E.push('queueEntry.len : longueur de ' + LIM.qeLen[0] + ' à ' + LIM.qeLen[1] + ' m');
        if (!num(Q.ang, -LIM.qeAng, LIM.qeAng)) E.push('queueEntry.ang : orientation de -' + LIM.qeAng + ' à ' + LIM.qeAng + ' degrés');
      }
    }
    if ('queueEnd' in g) { // fin de la file : point où les visiteurs la quittent pour le quai
      const Q = g.queueEnd;
      if (!Q || typeof Q !== 'object' || Array.isArray(Q)) E.push('queueEnd : objet {x, z} attendu');
      else {
        for (const k of Object.keys(Q)) if (k !== 'x' && k !== 'z') E.push('queueEnd : clé inconnue ' + k);
        for (const k of ['x', 'z']) if (!num(Q[k], -LIM.xz, LIM.xz)) E.push('queueEnd.' + k + ' : nombre attendu (m)');
      }
    }
    for (const k of Object.keys(SECTIONS)) if (k in g) SECTIONS[k].validate(g[k], E, W, ctx || {}); // sections des couches
    if ('look' in g) { // apparence (issue #45) : {queue:{col, tex}, plat:{col, tex}, rail, railCol, gate, roof}, chaque clé facultative
      const L = g.look;
      if (!L || typeof L !== 'object' || Array.isArray(L)) E.push('look : objet attendu');
      else for (const k of Object.keys(L)) {
        const v = L[k];
        if (k === 'queue' || k === 'plat') {
          if (!v || typeof v !== 'object' || Array.isArray(v)) { E.push('look.' + k + ' : objet {col, tex} attendu'); continue; }
          for (const f of Object.keys(v)) {
            if (f === 'col') { if (typeof v.col !== 'string' || !HEX.test(v.col)) E.push('look.' + k + '.col : couleur #rrggbb attendue'); }
            else if (f === 'tex') { if (!LOOK.tex.includes(v.tex)) E.push('look.' + k + '.tex : ' + LOOK.tex.join(' | ') + ' attendu'); }
            else E.push('look.' + k + ' : clé inconnue ' + f);
          }
        } else if (k === 'rail') { if (!LOOK.rail.includes(v)) E.push('look.rail : ' + LOOK.rail.join(' | ') + ' attendu'); }
        else if (k === 'ways') { // sol par chemin de file : {"w123": {tex, col}}
          if (!v || typeof v !== 'object' || Array.isArray(v)) { E.push('look.ways : objet {"w123": {tex, col}} attendu'); continue; }
          for (const id of Object.keys(v)) { const q = v[id];
            if (!/^w[0-9]{1,12}$/.test(id)) { E.push('look.ways : identifiant de chemin OSM wNNN attendu, reçu ' + id); continue; }
            if (!q || typeof q !== 'object' || Array.isArray(q)) { E.push('look.ways.' + id + ' : objet {col, tex} attendu'); continue; }
            for (const f of Object.keys(q)) {
              if (f === 'col') { if (typeof q.col !== 'string' || !HEX.test(q.col)) E.push('look.ways.' + id + '.col : couleur #rrggbb attendue'); }
              else if (f === 'tex') { if (!LOOK.tex.includes(q.tex)) E.push('look.ways.' + id + '.tex : ' + LOOK.tex.join(' | ') + ' attendu'); }
              else if (f === 'w') { if (!num(q.w, LOOK.w[0], LOOK.w[1])) E.push('look.ways.' + id + '.w : largeur en m attendue (' + LOOK.w.join(' à ') + ')'); }
              else if (f === 'est') { if (typeof q.est !== 'boolean' || q.est && !('w' in q)) E.push('look.ways.' + id + '.est : vrai attendu, avec une largeur w'); } // largeur estimée par le moteur, à vérifier
              else E.push('look.ways.' + id + ' : clé inconnue ' + f); } } }
        else if (k === 'railCol') { if (typeof v !== 'string' || !HEX.test(v)) E.push('look.railCol : couleur #rrggbb attendue'); }
        else if (k === 'gate') { if (typeof v !== 'string' || !HEX.test(v)) E.push('look.gate : couleur #rrggbb attendue'); }
        else if (k === 'roof') { if (typeof v !== 'string' || !HEX.test(v)) E.push('look.roof : couleur #rrggbb attendue'); } // toit du bâtiment de la gare (issue #46)
        else E.push('look : clé inconnue ' + k);
      }
    }
    return { errors: E, warnings: W };
  }
  // deux bords non voisins qui se coupent
  function selfCross(P) {
    const n = P.length, cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n];
      if (cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0) return true;
    }
    return false;
  }

  const text = g => HEAD + 'const GAME = ' + JSON.stringify(normalize(g), null, 2) + ';\n';
  // Lecture d'un game.js : retrait de l'en-tête, JSON.parse du corps (D1).
  function parse(src) {
    const m = /const\s+GAME\s*=\s*/.exec(src);
    if (!m) throw new Error('`const GAME =` introuvable');
    return JSON.parse(src.slice(m.index + m[0].length).replace(/;\s*$/, ''));
  }

  // Diff ligne à ligne (plus longue sous-suite commune) : [{t:' '|'-'|'+', s}]
  function diff(a, b) {
    const A = a ? a.split('\n') : [], B = b.split('\n'), n = A.length, m = B.length, L = [];
    for (let i = 0; i <= n; i++) L.push(new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (A[i] === B[j]) { out.push({ t: ' ', s: A[i] }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: '-', s: A[i++] }); else out.push({ t: '+', s: B[j++] }); }
    while (i < n) out.push({ t: '-', s: A[i++] }); while (j < m) out.push({ t: '+', s: B[j++] });
    return out;
  }


  // ── Écarts GAME ↔ OSM.attrs (issue #46, D12) : ce que l'éditeur pourrait renvoyer vers OSM. Pur (serveur et interface). Un réglage absent de GAME = valeur OSM : aucun écart.
  // attrs = OSM.attrs (import OSM, editor/import-osm.js : [{role, id, v, l, t, h}]) ; ctx.plats = polygones [[x, z], …] du quai calculé (proposition de création, décochée par défaut dans l'interface).
  // Correspondances : textures du jeu <-> surface OSM (concrete, asphalt, sand <-> compacted | fine_gravel, pavers <-> paving_stones | sett, deck <-> wood, metal <-> metal, galva <-> metal_grid), matériau des garde-corps <-> material.
  // Table unique des surfaces (engine/noyau/surfaces.js, chargée aussi par le moteur) : SURF_IN = surface OSM -> texture du jeu, SURF_OUT = texture -> surface renvoyée
  const SF = typeof SURF_OSM !== 'undefined' ? { SURF_OSM, SURF_ENVOI } : typeof require === 'function' ? require('../engine/noyau/surfaces.js') : { SURF_OSM: {}, SURF_ENVOI: {} };
  const SURF_OUT = SF.SURF_ENVOI, SURF_IN = Object.fromEntries(Object.entries(SF.SURF_OSM).filter(([, e]) => e.tex).map(([k, e]) => [k, e.tex]));
  const MAT_IN = { metal: 'metal', steel: 'metal', iron: 'metal', wood: 'wood', stone: 'stone', brick: 'stone', concrete: 'stone' };
  const OSM_TAGS = { queue: ['surface', 'colour'], plat: ['surface', 'colour'], rail: ['material', 'colour'], roof: ['roof:colour'], stair: ['surface', 'colour'], tunnel: ['material'], node: ['ele'], way: ['width', 'est_width'] }; // clés que l'envoi peut écrire, par rôle
  // Matière des tunnels (#74, D12) : valeurs OSM de material connues de la table commune du moteur (ROOF_MAT, engine/noyau/carte.js), libellés français ; GAME.tunnels[<id OSM>] = {material}
  const TUN_MAT = [['concrete', 'béton'], ['stone', 'pierre'], ['brick', 'brique'], ['wood', 'bois'], ['steel', 'acier'], ['metal', 'métal'], ['iron', 'fer'], ['glass', 'verre'], ['plaster', 'enduit']];
  const TUN_ID = /^[wr][1-9]\d{0,14}$/, ELE_TXT = /^-?\d{1,4}(\.\d)?$/;
  const hexOf = (a, k) => ((a.h && a.h[k]) || (a.t && HEX.test(a.t[k] || '') ? a.t[k] : '') || '').toLowerCase();
  function osmDiff(game, attrs, ctx) {
    const out = [], L = (game && game.look) || {}, A = Array.isArray(attrs) ? attrs : [];
    const push = (a, key, from, to) => out.push({ type: 'modify', role: a.role, id: a.id, v: a.v, key, from: from == null ? '' : from, to });
    const tex = (role, o) => { if (!o) return;
      for (const a of A) if (a.role === role) {
        if (o.tex && SURF_IN[(a.t || {}).surface] !== o.tex) push(a, 'surface', (a.t || {}).surface, SURF_OUT[o.tex]);
        if (o.col && hexOf(a, 'colour') !== o.col.toLowerCase()) push(a, 'colour', (a.t || {}).colour, o.col.toLowerCase());
      } };
    const W = L.ways || {}; // sol par chemin (issue #45) : valeur du chemin, sinon celle des allées ; renvoyée sur CE way
    for (const a of A) if (a.role === 'queue') { const w = W[a.id] || {}, g = L.queue || {}, tx = w.tex || g.tex, cl = w.col || g.col;
      if (tx && SURF_IN[(a.t || {}).surface] !== tx) push(a, 'surface', (a.t || {}).surface, SURF_OUT[tx]);
      if (cl && hexOf(a, 'colour') !== cl.toLowerCase()) push(a, 'colour', (a.t || {}).colour, cl.toLowerCase()); }
    tex('plat', L.plat);
    if (L.rail) for (const a of A) if (a.role === 'rail' && MAT_IN[(a.t || {}).material] !== L.rail) push(a, 'material', (a.t || {}).material, L.rail);
    if (L.railCol) for (const a of A) if (a.role === 'rail' && hexOf(a, 'colour') !== L.railCol.toLowerCase()) push(a, 'colour', (a.t || {}).colour, L.railCol.toLowerCase());
    if (L.roof) for (const a of A) if (a.role === 'roof' && hexOf(a, 'roof:colour') !== L.roof.toLowerCase()) push(a, 'roof:colour', (a.t || {})['roof:colour'], L.roof.toLowerCase());
    // escaliers (ctx.stairs = OSM.stairs dessinés [{id, v, t, q (de la file)}]) : même réglage que les chemins, renvoyé sur CE way
    for (const o of (ctx && ctx.stairs) || []) { const w = W[o.id] || {}, g = (o.q && L.queue) || {}, a = { role: 'stair', id: o.id, v: o.v, t: o.t || {} }, tx = w.tex || g.tex, cl = w.col || g.col;
      if (tx && SURF_IN[a.t.surface] !== tx) push(a, 'surface', a.t.surface, SURF_OUT[tx]);
      if (cl && hexOf(a, 'colour') !== cl.toLowerCase()) push(a, 'colour', a.t.colour, cl.toLowerCase()); }
    // largeurs (ctx.larg = largeursEd() du moteur [{id, v, esc, osm (width lue), est (est_width lue)}]) : saisie ou confirmée -> width ; estimée, pas encore confirmée -> est_width
    // (wiki OSM : clé des largeurs estimées), jamais si OSM a déjà l'une ou l'autre ; width envoyée sur un objet qui porte est_width (estTag) : est_width retirée dans la même modification (`retire`, propriétaire 30/12) ; `est` : présentée à part et décochée dans l'interface
    for (const o of (ctx && ctx.larg) || []) { const g = W[o.id]; if (!g || !g.w || !(o.v >= 1) || g.est && (o.osm || o.est)) continue;
      const cur = g.est ? 0 : o.osm; if (cur && r2(cur) === r2(g.w)) continue;
      push({ role: 'way', id: o.id, v: o.v }, g.est ? 'est_width' : 'width', cur ? String(cur) : '', String(r2(g.w)));
      const it = out[out.length - 1]; if (o.esc) it.esc = 1; if (g.est) it.est = true; else if (o.estTag) { it.retire = 'est_width'; it.retireVal = o.est ? String(o.est) : ''; } }
    // matière des tunnels (#74) : GAME.tunnels[<id>].material sur CE way / cette relation (ctx.tunnels = objets OSM des tunnels dessinés [{id, v, t}]) ; material ou tunnel:material déjà égal : aucun écart
    const GT = (game && game.tunnels) || {};
    for (const o of (ctx && ctx.tunnels) || []) { const g = GT[o.id], t = o.t || {}; if (!g || !g.material) continue;
      const cur = String(t.material || t['tunnel:material'] || '').split(';')[0].trim().toLowerCase(); if (cur !== g.material) push({ role: 'tunnel', id: o.id, v: o.v }, 'material', t.material, g.material); }
    // couleurs de la voie (GAME.site.track / trough) : réglage du jeu seulement, jamais renvoyé vers OSM (osmrides#53 lot 2, propriétaire 24/11)
    // polygone de sol du quai : proposé seulement si un réglage de quai existe et qu'aucun polygone n'existe dans OSM (une case par quai, décochée par défaut)
    const P = L.plat || {};
    if ((P.tex || P.col) && !A.some(a => a.role === 'plat')) (ctx && ctx.plats || []).forEach((pts, i) => {
      const tags = { 'area:highway': 'footway', covered: 'yes', level: '0' }; if (P.tex) tags.surface = SURF_OUT[P.tex]; if (P.col) tags.colour = P.col.toLowerCase();
      out.push({ type: 'create', role: 'plat', id: 'new' + (i + 1), v: 0, key: 'polygone du quai ' + (i + 1), from: '', to: Object.keys(tags).map(k => k + '=' + tags[k]).join(', '), tags, pts });
    });
    return out;
  }
  // ── Renvoi de « ele » vers OSM (#74, D12) : altitudes des nœuds de voie dont la hauteur a été changée dans l'éditeur (GAME.profile). Pur (serveur, interface, tests).
  // nodes = [{s, id: 'n<id>', v, ele (m, lue dans OSM, ou null), st (nœud du tronçon de gare), h0 (hauteur d'origine, m, relative à la gare), hs (facultatif : hauteur de départ de l'éditeur), h1 (hauteur réglée)}].
  // Altitude absolue = référence (altitude de la hauteur 0, le sol de la gare) + hauteur relative ; arrondi 0,1 m. Référence lue dans OSM (eleRef : médiane de ele − h0 des nœuds de gare
  // qui ont ele, comme profileFromEle de l'import), sinon donnée par l'utilisateur : ref = {alt, src, node?, nodeAlt?} (node : nœud de gare qui reçoit nodeAlt, pour que l'import la relise).
  // Jamais d'altitude inventée : sans référence, aucun écart (why). Seuls les nœuds où |h1 − h0| ≥ 0,05 m, et dont la nouvelle altitude diffère de ele d'OSM.
  const r1e = x => Math.round(x * 10) / 10, eleTxt = x => r1e(x).toFixed(1);
  function eleRef(nodes) {
    const V = (nodes || []).filter(n => n.st && n.ele != null && isFinite(n.ele)).map(n => n.ele - n.h0).sort((a, b) => a - b);
    return V.length ? { alt: V[V.length >> 1], src: 'osm', n: V.length } : null;
  }
  function eleDiff(nodes, ref) {
    if (!ref || !isFinite(ref.alt)) return { items: [], why: 'aucune altitude de référence : aucun nœud de la gare n\'a « ele » dans OSM ; en choisir une ci-dessous' };
    const out = [], same = (e, v) => e != null && isFinite(e) && eleTxt(e) === v;
    for (const n of nodes || []) {
      if (ref.node && n.id === ref.node) { const v = eleTxt(ref.nodeAlt); if (!same(n.ele, v)) out.unshift({ type: 'modify', role: 'node', id: n.id, v: n.v, key: 'ele', from: n.ele == null ? '' : String(n.ele), to: v, ref: true }); continue; }
      if (!(Math.abs(n.h1 - (n.hs != null ? n.hs : n.h0)) >= 0.05)) continue; // hs : hauteur de départ de l'éditeur (profil de départ), sinon d'origine
      const v = eleTxt(ref.alt + n.h1); if (same(n.ele, v)) continue;
      out.push({ type: 'modify', role: 'node', id: n.id, v: n.v, key: 'ele', from: n.ele == null ? '' : String(n.ele), to: v });
    }
    return { items: out, why: out.length ? '' : 'aucune hauteur de la voie changée par rapport à OSM' };
  }
  // GAME.tunnels (#74) : matière de chaque tunnel, par objet OSM (way ou relation) ; renvoyée vers OSM (material) par osmDiff
  section({ cle: 'tunnels',
    validate(T, E) {
      if (!T || typeof T !== 'object' || Array.isArray(T)) { E.push('tunnels : objet {<id OSM>: {material}} attendu'); return; }
      const K = Object.keys(T); if (K.length > 200) E.push('tunnels : 200 objets au plus');
      for (const k of K) { const o = T[k], p = 'tunnels.' + k;
        if (!TUN_ID.test(k)) { E.push(p + ' : identifiant OSM w<n> ou r<n> attendu'); continue; }
        if (!o || typeof o !== 'object' || Array.isArray(o)) { E.push(p + ' : objet {material} attendu'); continue; }
        for (const f of Object.keys(o)) if (f !== 'material') E.push(p + ' : clé inconnue ' + f);
        if (!TUN_MAT.some(m => m[0] === o.material)) E.push(p + '.material : ' + TUN_MAT.map(m => m[0]).join(', ')); } },
    normalize(T) { const o = {}; for (const k of Object.keys(T).sort()) o[k] = { material: T[k].material }; return o; } });
  // ── GAME.decors (propriétaire 03/12) : décors en fichiers image posés dans l'éditeur, [{id, src, x, z, w, h?, angle, haut, rang?}] ; dessin et ombre : engine/noyau/decor-*.js.
  // src = img/decors/<fichier>.svg|.png du dépôt de jeu (copié par editor/server.js, POST /api/decors) ; w, h en m (h absent : proportions de l'image) ; angle en degrés (sens
  // horaire vu du ciel) ; haut = hauteur de l'objet en m (ombre) ; rang = ordre vertical commun (entier, absent = 0). Bornes ESTIMÉES (sûres pour le moteur, pas des mesures).
  // Aucun équivalent OSM (D12) : jamais envoyé.
  const DEC = { n: 200, size: [0.2, 300], haut: [0, 150], rang: [0, 5], src: /^img\/decors\/[a-z0-9][a-z0-9_-]{0,59}\.(svg|png)$/, haut0: [0, 0.5, 1, 2, 3, 5, 8, 10, 15, 20, 30, 50] };
  section({ cle: 'decors',
    validate(D, E) {
      if (!Array.isArray(D)) { E.push('decors : liste attendue'); return; }
      if (D.length > DEC.n) E.push('decors : ' + DEC.n + ' images au plus');
      const ids = new Set();
      D.forEach((d, i) => {
        const p = 'decors[' + i + ']';
        if (!d || typeof d !== 'object' || Array.isArray(d)) { E.push(p + ' : objet attendu'); return; }
        for (const k of Object.keys(d)) if (!['id', 'src', 'x', 'z', 'w', 'h', 'angle', 'haut', 'rang'].includes(k)) E.push(p + ' : clé inconnue ' + k);
        if (typeof d.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(d.id)) E.push(p + '.id : lettres, chiffres, - ou _'); else if (ids.has(d.id)) E.push(p + '.id : en double'); else ids.add(d.id);
        if (typeof d.src !== 'string' || !DEC.src.test(d.src)) E.push(p + '.src : img/decors/<nom>.svg ou .png attendu (a-z, 0-9, - ou _)');
        if (!num(d.x, -LIM.xz, LIM.xz) || !num(d.z, -LIM.xz, LIM.xz)) E.push(p + ' : x, z (m) hors bornes');
        if (!num(d.w, DEC.size[0], DEC.size[1])) E.push(p + '.w : de ' + DEC.size[0] + ' à ' + DEC.size[1] + ' m');
        if ('h' in d && !num(d.h, DEC.size[0], DEC.size[1])) E.push(p + '.h : de ' + DEC.size[0] + ' à ' + DEC.size[1] + ' m');
        if (!num(d.angle, -LIM.ang, LIM.ang)) E.push(p + '.angle : degrés, de -720 à 720');
        if (!num(d.haut, DEC.haut[0], DEC.haut[1])) E.push(p + '.haut : hauteur de ' + DEC.haut[0] + ' à ' + DEC.haut[1] + ' m');
        if ('rang' in d && !(Number.isInteger(d.rang) && d.rang >= DEC.rang[0] && d.rang <= DEC.rang[1])) E.push(p + '.rang : entier de ' + DEC.rang[0] + ' à ' + DEC.rang[1]);
      });
    },
    normalize(D) { return D.map(d => { const o = { id: d.id, src: d.src, x: r2(d.x), z: r2(d.z), w: r2(d.w) }; if (d.h != null) o.h = r2(d.h); o.angle = r1(((d.angle % 360) + 540) % 360 - 180); o.haut = r2(d.haut); if (d.rang) o.rang = d.rang; return o; }); } });
  // Fichier image envoyé par l'éditeur (POST /api/decors) : nom proposé ramené à a-z 0-9 - _, contenu PNG (signature) ou SVG sans script ni ressource externe.
  function decorFile(name, buf) {
    const m = /^(.*?)\.(svg|png)$/i.exec(String(name || '')), E = [];
    if (!m) return { errors: ['fichier .svg ou .png attendu'] };
    const ext = m[2].toLowerCase(), base = m[1].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+|-+$/g, '').slice(0, 50) || 'decor';
    if (!buf || !buf.length) E.push('fichier vide'); else if (buf.length > 4e6) E.push('fichier de 4 Mo au plus');
    if (ext === 'png' && buf && !(buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)) E.push('PNG illisible (signature absente)');
    if (ext === 'svg' && buf) { const t = buf.toString('utf8');
      if (!/<svg[\s>]/i.test(t)) E.push('SVG illisible (balise <svg> absente)');
      if (/<script|<foreignObject|\son[a-z]+\s*=|javascript:|<!ENTITY|(href|src)\s*=\s*["']\s*(https?:|\/\/|file:|data:text)/i.test(t)) E.push('SVG refusé : script, objet étranger, entité ou ressource externe'); }
    return { errors: E, nom: base + '.' + ext };
  }
  const litteral = (src, i) => lit(src, i)[0]; // littéral JS de données (SITE.jobsites lu par le serveur pour « Reprendre dans le lieu »)
  const api = { DEC, decorFile, sitePart, validateLieu, textLieu, parseLieu, litteral, LIEU_OBJ, LIEU_POSTES, POSTE_NOMS, LIEU_MIN, LIEU_DEF, EL_ID, EL_RES, TYPES_LIEU, LIEU_KEYS, ROLE: RL, parseCat, validateCat, textCat, osmDiff, OSM_TAGS, TUN_MAT, TUN_ID, ELE_TXT, eleRef, eleDiff, SURF_OUT, SURF_IN, MAT_IN, HEAD, KNOWN, LOOK, LIM, HEX, RGBA, num, r1, r2, section, SECTIONS, normalize, validate, text, parse, diff, selfCross };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    // Node (serveur, tests) : sections de chaque couche du moteur de cette version (engine/<couche>/schema.js) ; navigateur : chargées par editor/ed/
    const fs = require('fs'), path = require('path'), ENG = path.join(__dirname, '..', 'engine');
    for (const d of fs.readdirSync(ENG).sort()) { const D = path.join(ENG, d); if (!fs.statSync(D).isDirectory()) continue; for (const n of fs.readdirSync(D).filter(n => /^schema(-[a-z0-9-]+)?\.js$/.test(n)).sort((a, b) => (a.slice(0, -3) > b.slice(0, -3)) - (a.slice(0, -3) < b.slice(0, -3)))) require(path.join(D, n))(api); } // schema.js puis schema-<nom>.js
  } else root.T2ZSchema = api;
})(this);
