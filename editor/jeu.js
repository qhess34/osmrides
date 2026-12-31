'use strict';
/* Éditeur OSMrides — écran « Jeu » (propriétaire 04/12, refait le 07/12 : « beaucoup plus clair, intuitif » ; docs/ref/editeur-general.md) : étage au-dessus de l'éditeur d'une attraction.
   Pour chaque lieu du dépôt de jeu : une carte par attraction (nom, vignette, état en clair, alertes OSM, actions lisibles), un assistant « Ajouter une attraction » en trois étapes
   (1 Trouver dans OSM, 2 Vérifier, 3 Ajouter au jeu) qui crée l'attraction de bout en bout (données, configuration générée par editor/creation.js, menu du jeu) ; page du lieu (clic sur son nom :
   horaires, postes de maintenance, objectifs communs) ; « Ajouter un lieu ».
   Textes : vouvoiement, sans nom de fichier ni mot technique hors des lignes « Détails » repliées. Le navigateur télécharge depuis OSM (le serveur local peut être sans DNS) ; le serveur
   valide et écrit (editor/server.js). Aucun nom de lieu ni d'attraction ici. */
(function () {
  const T = window.T2ZEd, S = window.T2ZSchema, CR = window.CreationOSM, SI = window.SitesOSM, $ = id => document.getElementById(id), esc = T.esc, api = T.api;
  const put = (u, b) => api(u, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }), post = (u, b) => api(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const ED = () => window.ED;
  let J = null, msg = {}, AL = {}, ouv = {}, term = {}; // J : GET /api/jeu ; msg : dernier message par lieu ; AL : alertes par lieu ; ouv : alertes dépliées ; term : « Terminer l'ajout » en cours (choix du type)
  const slug = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  // registre du lieu = `elements` de son entrée du CATALOGUE lieux/index.js (décision du propriétaire 04/12) ; à défaut (migration) `elements` d'un lieu.js de la version précédente
  // de cet écran, sinon liste déduite des fichiers <el>.js (nom = `name` OSM de la relation de la fiche, sinon SITE.title) ; écrit dans le catalogue à la première modification
  const catL = L => { const C = J.catalogue && J.catalogue.cat; return C ? C.lieux.find(x => x.type + '/' + x.id === L.id) : null; };
  const vieux = L => L.lieu.lieu && Array.isArray(L.lieu.lieu.elements) ? L.lieu.lieu.elements : null;
  const reg = L => { const c = catL(L); return c && Array.isArray(c.elements) ? c.elements : vieux(L); };
  const liste = L => reg(L) || L.els.filter(e => e.js).map(e => Object.assign({ id: e.id, nom: e.relNom || e.title || e.id }, e.rel ? { rel: e.rel } : {}));
  const CAT = 'lieux/index.js';
  const lieuOf = id => J.lieux.find(L => L.id === id);
  const osmUrl = o => 'https://www.openstreetmap.org/' + o.type + '/' + o.id;
  // erreur -> une phrase qui dit quoi faire (détail technique à part)
  function quoiFaire(e) { const m = String(e && e.message || e || ''); let r;
    if ((r = /Écriture impossible : (\S+)/.exec(m))) return 'Écriture impossible dans le dossier « ' + esc(r[1].replace(/\/[^/]*$/, '')) + ' » : rendez-le écrivable (droits du dossier, ou montage en écriture dans compose.yaml), puis réessayez.';
    if (/contient (encore )?du code/.test(m)) return 'Le menu du jeu ne peut pas être modifié ici : son fichier contient encore du programme, à déplacer côté jeu (voir Détails en haut de l\'écran).';
    if (/Failed to fetch|NetworkError|: 5\d\d$|: 429$/.test(m)) return 'OSM ne répond pas : vérifiez la connexion Internet, puis réessayez.';
    if (/déjà pris|déjà sa configuration/.test(m)) return 'Une attraction de ce nom existe déjà : changez son identifiant dans Détails.';
    return 'Opération refusée : ' + esc(m) + '.'; }
  const errLine = (e, detail) => '<span class="err">' + quoiFaire(e) + '</span>' + (detail !== false ? ' <details class="det"><summary>Détails</summary><code>' + esc(String(e && e.message || e)) + '</code></details>' : '');

  async function show() {
    J = await api('/api/jeu'); AL = {};
    await Promise.all(J.lieux.map(async L => { try { AL[L.id] = await api('/api/alertes/' + L.id); } catch (e) { AL[L.id] = {}; } }));
    render(); ED().jeu = { data: () => J, msg: () => msg, alertes: () => AL, assist: () => fi, page: () => ({ page, tab, pSel, pPose }), cadre: lid => cadre(lieuOf(lid)) };
  }
  function render() {
    const K = J.catalogue || {}, h = [`<div class="jhead"><h2>Jeu</h2><p class="note">Vos attractions, dans l'ordre du menu du jeu. Les changements sont écrits dans le dossier du jeu sur cet ordinateur ; rien n'est envoyé sur Internet ni enregistré dans Git : relisez, puis enregistrez vous-même.</p>
      <details class="det"><summary>Détails</summary>Version du moteur : <b>${esc(J.moteur || 'non lue')}</b> (<code>MOTEUR</code> de <code>jeu.html</code>, changée à l'adoption d'une version). Menu du jeu : <code>${CAT}</code>.${K.code ? ' Il contient encore du code (<code>' + esc(K.code.split('\n')[0].slice(0, 90)) + '…</code>) : ne garder que <code>const TYPES</code> et <code>const LIEUX</code> (modèle <code>tools/jeu/choix.js</code>).' : ''}</details></div>`];
    if (K.error) h.push(`<p class="err">Le menu du jeu est illisible : corrigez son fichier avant de le modifier ici. <code>${esc(K.error)}</code></p>`);
    else if (K.code) h.push('<p class="warn">Le menu du jeu ne peut pas être modifié ici : son fichier contient encore du programme, à déplacer côté jeu (voir Détails ci-dessus).</p>');
    for (const w of J.avertissements || []) h.push(`<p class="err" role="alert" data-avert><b>Écriture impossible dans le dossier « ${esc(w.dossier)} » du jeu</b> : rien ne peut y être enregistré (réglages, ajout d'une attraction, données OSM) tant que ce n'est pas corrigé. <details class="det"><summary>Que faire</summary>${esc(w.message)}.</details></p>`);
    const PL = page && lieuOf(page); if (page && !PL) page = null;
    if (PL) h.push(pageHTML(PL)); else {
      for (const L of J.lieux) h.push(lieuHTML(L));
      h.push(`<section><details id="nlDet"${nl.open ? ' open' : ''}><summary><b>Ajouter un lieu</b> (un autre parc)</summary><div id="nlBox">${nlHTML()}</div></details></section>`); }
    $('jeuBox').innerHTML = h.join(''); bind(); if (PL) bindPage(PL);
    for (const L of J.lieux) if (fi && fi.lid === L.id) drawAssist();
    vignettes();
  }
  // état d'une attraction : 'jeu' (au menu), 'todo' (données importées, configuration absente), 'hors' (configuration présente, absente du menu)
  function cartes(L) {
    const A = liste(L), ids = new Set(A.map(e => e.id)), of = id => L.els.find(e => e.id === id) || {};
    return A.map(e => ({ e, f: of(e.id), etat: 'jeu' })).concat(L.els.filter(f => !ids.has(f.id)).map(f => ({ e: { id: f.id, nom: f.relNom || f.title || f.id, rel: f.rel }, f, etat: f.js ? 'hors' : 'todo' })));
  }
  const nonIgn = (lid, id) => { const a = (AL[lid] || {})[id] || {}, ig = a.ignorees || {}; return (a.liste || []).filter(x => !(x.cle in ig)); };
  function carteHTML(L, c, i, n) {
    const { e, f, etat } = c, k = L.id + '/' + e.id, rel = e.rel || f.rel, a = (AL[L.id] || {})[e.id], na = a ? nonIgn(L.id, e.id) : null;
    const ET = { jeu: '<span class="etat e-jeu">Dans le jeu</span>', todo: '<span class="etat e-todo">À terminer : il manque ses réglages de jeu ; « Terminer l\'ajout » les crée et l\'ajoute au menu.</span>', hors: '<span class="etat e-hors">Hors du jeu : absente du menu, rien n\'est effacé.</span>' }[etat];
    const nb = na ? na.filter(x => x.grav !== 'info').length : 0, nbq = na ? na.filter(x => x.grav === 'bloq').length : 0;
    const alh = !rel ? '' : `<div class="al">${!a || !a.liste ? 'Vérification OSM : pas encore faite.' : na.length ? (nbq ? '<b class="err">' + nbq + ' alerte(s) bloquante(s)</b>, ' : '') + nb + ' à corriger dans OSM' + (na.length - nb ? ', ' + (na.length - nb) + ' info(s)' : '') : 'OSM : rien à corriger.'} <button data-act="al" class="lien">${ouv[k] ? 'Masquer' : a && a.liste && a.liste.length ? 'Voir' : 'Vérifier'}</button></div>`;
    const acts = etat === 'jeu' ? `<button data-act="edit" class="go">Modifier</button><button data-act="imp" ${f.spec || rel ? '' : 'disabled title="Attraction OSM inconnue : aucune relation type=site"'}>Mettre à jour depuis OSM</button><button data-act="del">Retirer du jeu</button><span class="ordre"><button data-act="up" ${i ? '' : 'disabled'} title="Monter dans le menu du jeu">Plus haut</button><button data-act="down" ${i < n - 1 ? '' : 'disabled'} title="Descendre dans le menu du jeu">Plus bas</button></span>`
      : etat === 'todo' ? `<button data-act="fin" class="go">Terminer l'ajout</button><button data-act="rm" class="bad">Supprimer définitivement</button>`
      : `<button data-act="add" class="go">Remettre dans le jeu</button><button data-act="edit">Modifier</button><button data-act="rm" class="bad">Supprimer définitivement</button>`;
    const fl = [f.js && e.id + '.js', f.data && e.id + '.data.js', f.game && e.id + '.game.js'].concat(f.specs || []).filter(Boolean).join(', ');
    const img = e.img ? `<img class="vign" src="/${esc(e.img)}" alt="">` : `<canvas class="vign" width="120" height="80" data-v="${k}"${f.data ? '' : ' data-vide="1"'}></canvas>`;
    return `<div class="carte c-${etat}" data-l="${L.id}" data-e="${e.id}">${img}<div class="ci"><b data-nom>${esc(e.nom)}</b> ${ET}${alh}<div class="row">${acts}</div>${term[k] ? termHTML(k) : ''}
      <details class="det"><summary>Détails</summary>Identifiant <code>${esc(e.id)}</code>${rel ? ' ; attraction OSM <a href="' + osmUrl({ type: 'relation', id: rel }) + '" target="_blank" rel="noopener">relation ' + rel + '</a> (le nom du menu est son nom OSM, relu à chaque mise à jour)' : ' ; attraction OSM inconnue'} ; fichiers : <code>${esc(fl || 'aucun')}</code>.</details></div>
      ${ouv[k] ? '<div class="alertes">' + alertesHTML(a && a.liste || [], (a && a.ignorees) || {}, 'c') + '<div class="row"><button data-act="verif">Vérifier à nouveau</button><span class="note" data-am></span></div></div>' : ''}</div>`;
  }
  function lieuHTML(L) {
    const file = 'lieux/' + L.id + '/lieu.js', nom = catL(L) ? catL(L).nom : L.lieu.lieu && L.lieu.lieu.nom, C = cartes(L), n = C.filter(c => c.etat === 'jeu').length;
    const H = L.lieu.lieu && L.lieu.lieu.hours, o = H ? H.open : S.LIEU_DEF.open, c = H ? H.close : S.LIEU_DEF.close;
    const opts = v => { const t = []; for (let m = 6 * 60; m < 24 * 60; m += 30) t.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')); if (!t.includes(v)) t.push(v); return t.sort().map(x => `<option${x === v ? ' selected' : ''}>${x}</option>`).join(''); };
    const tete = `${L.lieu.error ? `<p class="err">Les réglages du lieu sont illisibles : corrigez leur fichier avant de les modifier ici. <code>${esc(file)}</code></p>` : ''}`;
    const att = `<div class="cartes">${C.map((x, i) => carteHTML(L, x, i, n)).join('') || '<p class="note">Aucune attraction : ajoutez-en une depuis OSM.</p>'}</div>
      <p class="note" data-msg>${msg[L.id] || ''}</p>
      ${fi && fi.lid === L.id ? '<div class="assist" data-assist></div>' : `<div class="row"><button data-new="${L.id}" class="go">Ajouter une attraction</button></div>`}`;
    if (pageTab) return { tete, att, hor: `<h3>Horaires du lieu</h3>
      <div class="fld${H ? ' mod' : ''}"><span>Ouverture</span><select data-h="open">${opts(o)}</select><span></span></div>
      <div class="fld${H ? ' mod' : ''}"><span>Fermeture</span><select data-h="close">${opts(c)}</select><button data-h="rev" ${H ? '' : 'disabled'} title="Revenir aux horaires par défaut (${S.LIEU_DEF.open} à ${S.LIEU_DEF.close})">Origine</button></div>
      <p class="note">Communs à toutes les attractions du lieu : l'horloge du jeu tourne de l'ouverture à la fermeture ; ${S.LIEU_MIN / 60} h au moins (ESTIMÉ).</p>` };
    const LL = L.lieu.lieu || {}, np = (LL.postes || []).length, ob = objLieu(L);
    return `<section class="lieu" data-l="${L.id}"><h2><button class="lien lnom" data-page="${L.id}" title="Ouvrir la page du lieu">${esc(nom || L.id)}</button></h2>${tete}${att}
      <p class="note lresume">Ouvert de ${o} à ${c} ; ${np ? np + ' poste(s) de maintenance du lieu' : 'postes de maintenance propres à chaque attraction'} ; ${ob ? 'objectif commun : ' + ob + ' passagers par heure' : 'pas d\'objectif commun'}. <button data-page="${L.id}">Page du lieu</button></p></section>`;
  }
  // ── Page du lieu (osmrides#74, #57 point 1 ; docs/ref/editeur-general.md « Page du lieu ») : un clic sur le nom d'un lieu l'ouvre ; onglets Attractions, Horaires, Postes de maintenance,
  // Objectifs communs ; tout s'écrit dans lieu.js (validé par le serveur, editor/schema.js validateLieu) et vaut pour TOUTES les attractions du lieu (moteur : engine/noyau/base.js coucheLieu).
  let page = null, tab = 'att', pageTab = false, pSel = -1, pPose = false;
  const LT = [['att', 'Attractions'], ['hor', 'Horaires'], ['postes', 'Postes de maintenance'], ['obj', 'Objectifs communs']];
  const objLieu = L => { const O = (L.lieu.lieu || {}).objectifs || [], o = O.find(q => q.pour === 'attraction' && q.type === 'passagers'); return o ? o.valeur : null; };
  function pageHTML(L) {
    pageTab = true; const P = lieuHTML(L); pageTab = false;
    const nom = catL(L) ? catL(L).nom : L.id, B = { att: P.att, hor: P.hor + '<p class="note" data-msg>' + (msg[L.id] || '') + '</p>', postes: postesHTML(L), obj: objHTML(L) }[tab];
    return `<section class="lieu lpage" data-l="${L.id}"><div class="row"><button data-retour>Tous les lieux</button></div><h2>${esc(nom)}</h2>
      <div class="row ltabs" role="tablist" aria-label="Page du lieu">${LT.map(([k, t]) => `<button role="tab" data-ltab="${k}" aria-selected="${k === tab}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div>${P.tete}${B}</section>`;
  }
  // objectif commun : passagers par heure, pour chaque attraction sans objectif propre (curseur borné, départ 400 ESTIMÉ) ; sans objectif commun, le moteur le calcule
  function objHTML(L) {
    const v = objLieu(L), B = S.LIEU_OBJ;
    return `<h3>Objectif commun des attractions</h3>
      <div class="fld${v ? ' mod' : ''}" style="display:block;max-width:440px"><div><span>Passagers par heure</span> : <b data-ov>${v || B.defaut}</b>${v ? '' : ' <span class="note">(aucun objectif commun : calculé pour chaque attraction)</span>'}</div>
      <input data-obj type="range" min="${B.valeur[0]}" max="${B.valeur[1]}" step="10" value="${v || B.defaut}" aria-label="Objectif commun" style="width:100%">
      <div class="row"><button data-orev ${v ? '' : 'disabled'} title="Plus d'objectif commun : chaque attraction garde le sien">Origine</button></div></div>
      <p class="note">Vaut pour chaque attraction du lieu ; sans lui, l'objectif de chacune est 60 % de son débit possible (ESTIMÉ). Un objectif réglé dans l'attraction (fenêtre « Attraction », onglet Général) reste prioritaire. Bornes ${B.valeur[0]} à ${B.valeur[1]}, départ ${B.defaut} (ESTIMÉS).</p>
      ${roleHTML(L)}
      <p class="note" data-msg>${msg[L.id] || ''}</p>`;
  }
  // type de lieu et objectifs du joueur (étape 6, docs/ref/lieu-complet.md) : le type de lieu donne le rôle (« Chef de parc », « Chef de station ») ; chaque objectif = un type choisi dans une liste, sa cible au curseur
  const RL = () => S.ROLE, objsRole = L => (RL() ? RL().objectifs(L.lieu.lieu || {}) : []);
  const valObj = (d, v) => v.toLocaleString('fr-FR') + d.unite;
  function roleHTML(L) {
    const R = RL(); if (!R) return '<p class="warn">Rôles indisponibles (engine/noyau/role.js non chargé).</p>';
    const LL = L.lieu.lieu || {}, r = R.role(LL), O = objsRole(L), pris = O.map(d => d.type), permis = (r ? r.objectifs : Object.keys(R.OBJECTIFS)).filter(t => !pris.includes(t));
    return `<h3>Rôle du joueur et objectifs du lieu</h3>
      <div class="fld${r ? ' mod' : ''}" style="display:block;max-width:440px"><div class="row"><span>Type de lieu</span>
        <select data-role aria-label="Type de lieu"><option value=""${r ? '' : ' selected'}>Non précisé</option>${Object.keys(R.LIEUX).map(k => `<option value="${k}"${r && r.cle === k ? ' selected' : ''}>${esc(R.LIEUX[k].libelle)}</option>`).join('')}</select></div>
        <p class="note">${r ? 'Le joueur est <b>' + esc(r.nom) + '</b> : à la page du lieu, il ouvre et ferme, règle le débit, fait la maintenance et veille à la sécurité' + (r.actions.includes('reglages') ? ' ; il règle aussi la vitesse des remontées' : '') + '.' : 'Sans type de lieu, la page du lieu n\'a ni rôle ni actions : elle se comporte comme avant.'}</p></div>
      ${O.map(d => `<div class="fld mod" style="display:block;max-width:440px" data-lobjet="${d.type}"><div><span>${esc(d.libelle)}</span> : <b data-lov="${d.type}">${valObj(d, d.valeur)}</b> <span class="note">(${d.sens === 'max' ? 'au plus' : 'au moins'})</span></div>
        <input data-lobj="${d.type}" type="range" min="${d.bornes[0]}" max="${d.bornes[1]}" step="${d.pas}" value="${d.valeur}" aria-label="${esc(d.libelle)}" style="width:100%">
        <div class="row"><button data-ldel="${d.type}" title="Retirer cet objectif du lieu">Retirer</button></div></div>`).join('')}
      <div class="row"><span>Ajouter un objectif</span><select data-ladd aria-label="Type d'objectif" ${permis.length ? '' : 'disabled'}>${permis.map(t => `<option value="${t}">${esc(R.OBJECTIFS[t].libelle)}</option>`).join('')}</select>
        <button data-laddgo class="go" ${permis.length ? '' : 'disabled'}>Ajouter</button></div>
      <p class="note">Le joueur les voit à la page du lieu, avec leur progression, jour après jour. La cible se règle au curseur (bornes et départ ESTIMÉS).</p>`;
  }
  const setObj = (n, pour, type, valeur) => { const O = (n.objectifs || []).filter(q => !(q.pour === pour && q.type === type)); if (valeur != null) O.push({ pour, type, valeur }); n.objectifs = O.length ? O : null; }; // un objectif ajouté, réglé ou retiré sans toucher aux autres
  // postes de maintenance du lieu : carte de situation (emprise du lieu, attractions en points), pose au clic, glisser, nom proposé ou libre, suppression, Origine, reprise des postes des attractions
  const PW = 640, PH = 400, PM = 24;
  function cadre(L) { // repère local en m (centre de l'emprise du lieu) ; emprise : bbox du lieu, sinon autour des attractions (300 m, ESTIMÉ)
    const LL = L.lieu.lieu || {}, O = L.els.filter(e => e.origin).map(e => e.origin); let b = LL.bbox;
    if (!b && O.length) { const la = O.map(o => o[0]), lo = O.map(o => o[1]), dl = 300 / 111320; b = [Math.min(...lo) - dl * 1.5, Math.min(...la) - dl, Math.max(...lo) + dl * 1.5, Math.max(...la) + dl]; }
    if (!b) return null;
    const lat0 = (b[1] + b[3]) / 2, lon0 = (b[0] + b[2]) / 2, kx = 111320 * Math.cos(lat0 * Math.PI / 180), w = (b[2] - b[0]) * kx, h = (b[3] - b[1]) * 111320, s = Math.min((PW - 2 * PM) / w, (PH - 2 * PM) / h);
    const ecran = ([lon, lat]) => [PW / 2 + (lon - lon0) * kx * s, PH / 2 - (lat - lat0) * 111320 * s], deg = ([x, y]) => [+(lon0 + (x - PW / 2) / s / kx).toFixed(7), +(lat0 - (y - PH / 2) / s / 111320).toFixed(7)];
    return { b, ecran, deg, s };
  }
  const nomsPostes = L => S.POSTE_NOMS.concat(liste(L).map(e => String(e.nom).slice(0, 28) + ', poste'));
  function postesHTML(L) {
    const LL = L.lieu.lieu || {}, P = LL.postes || [], K = cadre(L), q = P[pSel], rep = repris(L);
    if (pSel >= P.length) pSel = -1;
    return `<h3>Postes de maintenance du lieu</h3>
      <p class="note">Les techniciens de chaque attraction vont au poste du lieu le plus proche de l'endroit du travail. Sans poste du lieu, chaque attraction garde ses propres postes ; un poste déplacé dans l'éditeur d'une attraction reste prioritaire.</p>
      ${K ? `<canvas data-pcarte width="${PW}" height="${PH}" style="max-width:100%;border:1px solid var(--line);border-radius:6px;cursor:${pPose ? 'crosshair' : 'default'};touch-action:none"></canvas>` : '<p class="warn">Emprise du lieu inconnue (ni zone lue dans OSM, ni attraction placée) : la carte ne peut pas être dessinée.</p>'}
      <div class="row"><button data-ppose class="go" ${K ? '' : 'disabled'}>${pPose ? 'Cliquez sur la carte…' : 'Poser un poste'}</button>
        <button data-prep ${rep.length ? '' : 'disabled'} title="Ajoute au lieu les postes de maintenance actuels des attractions, à la même place : rien ne change dans le jeu">Reprendre dans le lieu</button>
        <button data-prev ${P.length ? '' : 'disabled'} title="Retirer tous les postes du lieu : chaque attraction revient à ses propres postes">Origine</button></div>
      ${P.length ? '<div class="plist">' + P.map((p, i) => `<button data-psel="${i}" aria-pressed="${i === pSel}">${esc(p.nom)}</button>`).join(' ') + '</div>' : '<p class="note">Aucun poste du lieu.</p>'}
      ${q ? `<div class="fld" style="display:block;max-width:440px" data-pfen><div><b>Poste « ${esc(q.nom)} »</b></div><p class="note">Glissez son carré sur la carte pour le déplacer.</p>
        <div class="row"><span>Nom</span><select data-pnom>${nomsPostes(L).concat(nomsPostes(L).includes(q.nom) ? [] : [q.nom]).map(n => `<option${n === q.nom ? ' selected' : ''}>${esc(n)}</option>`).join('')}<option value="">Autre nom…</option></select>
        <input data-plibre maxlength="40" placeholder="Autre nom" hidden></div>
        <div class="row"><button data-pdel class="bad">Supprimer ce poste</button></div></div>` : ''}
      <p class="note" data-msg>${msg[L.id] || ''}</p>`;
  }
  // postes des attractions (SITE.jobsites lus par le serveur) en degrés, un par position (travaux au même endroit = un poste) ; ceux déjà au lieu sont sautés
  function repris(L) {
    const P = (L.lieu.lieu || {}).postes || [], R = [], same = (a, b) => Math.abs(a[0] - b[0]) < 2e-7 && Math.abs(a[1] - b[1]) < 2e-7;
    for (const e of liste(L)) { const f = L.els.find(x => x.id === e.id) || {}, o = f.origin, J = f.jobsites; if (!o || !J) continue; const kx = 111320 * Math.cos(o[0] * Math.PI / 180); let k = 0;
      for (const v of Object.values(J)) { const pos = [+(o[1] + v[0] / kx).toFixed(7), +(o[0] - v[1] / 111320).toFixed(7)]; if (P.concat(R).some(q => same(q.pos, pos))) continue;
        R.push({ nom: String(e.nom).slice(0, 28) + ', poste ' + (++k), pos }); } }
    return R;
  }
  const ecrirePostes = (lid, f) => writeLieu(lid, n => { const P = JSON.parse(JSON.stringify(n.postes || [])); f(P); n.postes = P.length ? P : null; });
  function dessinePostes(L, cv, glisse) {
    const K = cadre(L), g = cv.getContext('2d'), P = (L.lieu.lieu || {}).postes || [], [x0, y0] = K.ecran([K.b[0], K.b[3]]), [x1, y1] = K.ecran([K.b[2], K.b[1]]);
    g.fillStyle = '#16203a'; g.fillRect(0, 0, PW, PH); g.fillStyle = '#1f2c48'; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.strokeStyle = '#3a4a6a'; g.lineWidth = 1; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.font = '600 11px system-ui'; g.lineWidth = 3; g.strokeStyle = '#0b1120';
    for (const e of liste(L)) { const f = L.els.find(x => x.id === e.id) || {}; if (!f.origin) continue; const [x, y] = K.ecran([f.origin[1], f.origin[0]]);
      g.fillStyle = '#9fb4d8'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.strokeText(e.nom, x + 7, y + 4); g.fillStyle = '#c9d4ea'; g.fillText(e.nom, x + 7, y + 4); }
    P.forEach((q, i) => { const [x, y] = glisse && glisse.i === i ? glisse.xy : K.ecran(q.pos), on = i === pSel;
      g.fillStyle = on ? '#d9c08a' : '#a89470'; g.fillRect(x - 5, y - 5, 10, 10); g.lineWidth = 1.5; g.strokeRect(x - 5, y - 5, 10, 10);
      if (on || P.length <= 4) { g.lineWidth = 3; g.strokeText(q.nom, x + 8, y + 14); g.fillStyle = on ? '#d9c08a' : '#b8a888'; g.fillText(q.nom, x + 8, y + 14); } }); // nom : poste choisi, ou peu de postes
  }
  function bindPage(L) {
    const B = $('jeuBox'), lid = L.id, q = s => B.querySelector(s), on = (s, f) => { const e = q(s); if (e) e.onclick = f; };
    on('[data-retour]', () => { page = null; pSel = -1; pPose = false; render(); });
    for (const b of B.querySelectorAll('[data-ltab]')) b.onclick = () => { tab = b.dataset.ltab; pPose = false; render(); };
    const r = q('[data-obj]'); if (r) { r.oninput = () => { q('[data-ov]').textContent = r.value; };
      r.onchange = () => writeLieu(lid, n => { setObj(n, 'attraction', 'passagers', Math.round(+r.value)); }); }
    on('[data-orev]', () => writeLieu(lid, n => { setObj(n, 'attraction', 'passagers', null); }));
    const sr = q('[data-role]'); if (sr) sr.onchange = () => writeLieu(lid, n => { n.role = sr.value || null; });
    for (const x of B.querySelectorAll('[data-lobj]')) { const t = x.dataset.lobj, d = S.ROLE.OBJECTIFS[t]; x.oninput = () => { q('[data-lov="' + t + '"]').textContent = valObj(d, Math.round(+x.value)); }; x.onchange = () => writeLieu(lid, n => { setObj(n, 'lieu', t, Math.round(+x.value)); }); }
    for (const x of B.querySelectorAll('[data-ldel]')) x.onclick = () => writeLieu(lid, n => { setObj(n, 'lieu', x.dataset.ldel, null); });
    on('[data-laddgo]', () => { const t = q('[data-ladd]').value; if (t) writeLieu(lid, n => { setObj(n, 'lieu', t, S.ROLE.OBJECTIFS[t].defaut); }); });
    on('[data-ppose]', () => { pPose = !pPose; render(); });
    on('[data-prep]', () => { const R = repris(L); ecrirePostes(lid, P => { P.push(...R); }).then(ok => { if (ok) msg[lid] = R.length + ' poste(s) repris des attractions, à la même place : rien ne change dans le jeu.'; render(); }); });
    on('[data-prev]', async () => { if (await T.ask('Retirer les postes du lieu ?', 'Chaque attraction revient à ses propres postes de maintenance.', 'Retirer')) { pSel = -1; ecrirePostes(lid, P => { P.length = 0; }); } });
    on('[data-pdel]', () => { const i = pSel; pSel = -1; ecrirePostes(lid, P => { P.splice(i, 1); }); });
    for (const b of B.querySelectorAll('[data-psel]')) b.onclick = () => { pSel = +b.dataset.psel; render(); };
    const sn = q('[data-pnom]'), li = q('[data-plibre]');
    if (sn) sn.onchange = () => { if (!sn.value) { li.hidden = false; li.focus(); return; } const i = pSel, v = sn.value; ecrirePostes(lid, P => { P[i].nom = v; }); };
    if (li) li.onchange = () => { const v = li.value.trim().slice(0, 40), i = pSel; if (v) ecrirePostes(lid, P => { P[i].nom = v; }); };
    const cv = q('[data-pcarte]'); if (!cv) return; dessinePostes(L, cv);
    const K = cadre(L), P = (L.lieu.lieu || {}).postes || [], xy = ev => { const R = cv.getBoundingClientRect(); return [(ev.clientX - R.left) * PW / R.width, (ev.clientY - R.top) * PH / R.height]; };
    let gl = null;
    cv.onpointerdown = ev => { const p = xy(ev);
      if (pPose) { pPose = false; const pos = K.deg(p), noms = nomsPostes(L), nom = noms.find(n => !P.some(x => x.nom === n)) || noms[0]; pSel = P.length; ecrirePostes(lid, A => { A.push({ nom, pos }); }); return; }
      const i = P.findIndex(x => { const c = K.ecran(x.pos); return Math.abs(c[0] - p[0]) < 9 && Math.abs(c[1] - p[1]) < 9; });
      if (i < 0) { if (pSel >= 0) { pSel = -1; render(); } return; }
      gl = { i, xy: p, p0: p }; cv.setPointerCapture(ev.pointerId); };
    cv.onpointermove = ev => { if (!gl) return; gl.xy = xy(ev); dessinePostes(L, cv, gl); };
    cv.onpointerup = () => { if (!gl) return; const g = gl; gl = null;
      if (Math.hypot(g.xy[0] - g.p0[0], g.xy[1] - g.p0[1]) < 3) { pSel = g.i; return render(); } // clic : fenêtre du poste
      pSel = g.i; ecrirePostes(lid, A => { A[g.i].pos = K.deg(g.xy); }); };
  }
  // vignette : tracé du circuit lu dans les données importées (dessin du navigateur, aucun fichier écrit)
  const VIG = new Map();
  async function vignettes() {
    for (const cv of document.querySelectorAll('canvas.vign[data-v]')) {
      const id = cv.dataset.v, g = cv.getContext('2d'); g.fillStyle = '#1b2742'; g.fillRect(0, 0, cv.width, cv.height);
      if (cv.dataset.vide) continue;
      try { if (!VIG.has(id)) VIG.set(id, fetch('/lieux/' + id + '.data.js', { cache: 'no-store' }).then(r => r.text()).then(t => CR.plain(ImportOSM.parseData(t)).cps.map(c => [c[0], c[2]])));
        trace(g, cv.width, cv.height, [{ pts: await VIG.get(id), c: '#c9c0a8', w: 2 }], 6); } catch (e) { }
    }
  }
  // dessin : couches {pts, c, w, fill, close} dans un cadre commun (bornes des points de la couche `cadre`, sinon de toutes)
  function trace(g, W, H, couches, marge, cadre) {
    const all = (cadre || couches.flatMap(c => c.pts)).filter(Boolean); if (!all.length) return null;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const s = Math.min((W - 2 * marge) / (x1 - x0 || 1), (H - 2 * marge) / (z1 - z0 || 1)), ox = W / 2 - s * (x0 + x1) / 2, oz = H / 2 - s * (z0 + z1) / 2;
    g.lineJoin = g.lineCap = 'round';
    for (const c of couches) { if (!c.pts || !c.pts.length) continue; g.beginPath(); c.pts.forEach(([x, z], i) => i ? g.lineTo(ox + s * x, oz + s * z) : g.moveTo(ox + s * x, oz + s * z));
      if (c.pts.length === 1) { g.arc(ox + s * c.pts[0][0], oz + s * c.pts[0][1], c.w * 2, 0, 7); g.fillStyle = c.c; g.fill(); continue; }
      if (c.close) g.closePath(); if (c.fill) { g.fillStyle = c.fill; g.fill(); } g.strokeStyle = c.c; g.lineWidth = c.w; g.stroke(); }
    return true;
  }
  // écriture de lieu.js (relation, emprise, horaires) ; validée par le serveur (editor/schema.js validateLieu)
  const lieuMsg = r => r.errors ? '<span class="err">Refusé : ' + esc(r.errors.join(' ; ')) + '</span>' : 'Enregistré.';
  async function writeLieu(lid, fn, garder) {
    const L = lieuOf(lid); if (L.lieu.error) { msg[lid] = '<span class="err">Les réglages du lieu sont illisibles : rien n\'a été écrit.</span>'; return render(); }
    const o = L.lieu.lieu || {}, n = {}; for (const k of S.LIEU_KEYS) if (k in o) n[k] = JSON.parse(JSON.stringify(o[k]));
    fn(n); for (const k of ['hours', 'objectifs', 'postes', 'role']) if (n[k] === null) delete n[k];
    let r; try { r = await put('/api/lieu/' + lid, { lieu: n }); } catch (e) { r = { errors: [e.message] }; }
    if (!garder) msg[lid] = r.errors && r.errors.some(x => /Écriture impossible/.test(x)) ? errLine(r.errors[0]) : lieuMsg(r);
    if (!r.errors && T.lieuChange) T.lieuChange(lid, r.lieu || n); // horaires, objectif commun et postes appliqués au jeu gardé, sans le recharger
    await show(); return !r.errors;
  }
  // écriture du registre : catalogue lieux/index.js entier (types, lieux, attractions) ; validé par le serveur (validateCat : <el>.js présent, identifiants uniques dans le jeu)
  async function writeReg(lid, fn, ok) {
    const L = lieuOf(lid), K = J.catalogue || {}, C = K.cat ? JSON.parse(JSON.stringify(K.cat)) : { types: [], lieux: [] }, [t, l] = lid.split('/');
    if (!C.types.some(x => x.id === t)) C.types.push({ id: t, nom: (S.TYPES_LIEU.find(x => x[0] === t) || [t, t])[1] });
    let e = C.lieux.find(x => x.type === t && x.id === l); if (!e) C.lieux.push(e = { type: t, id: l, nom: (L.lieu.lieu && L.lieu.lieu.nom) || l, elements: null });
    if (!Array.isArray(e.elements)) e.elements = liste(L).map(x => Object.assign({ id: x.id, nom: x.nom }, x.rel ? { rel: x.rel } : {}));
    fn(e.elements);
    let r; try { r = await put('/api/catalogue', { cat: C }); } catch (er) { r = { errors: [er.message] }; }
    msg[lid] = r.errors ? '<span class="err">' + quoiFaire(r.errors.join(' ; ')) + '</span> <details class="det"><summary>Détails</summary><code>' + esc(r.errors.join(' ; ')) + '</code></details>' : (ok || 'Menu du jeu enregistré.');
    if (!r.errors && L.lieu.lieu && ('elements' in L.lieu.lieu || 'nom' in L.lieu.lieu)) await writeLieu(lid, () => { }, true); // migration : registre retiré de lieu.js
    else await show(); return !r.errors;
  }
  function bind() {
    const B = $('jeuBox');
    for (const b of B.querySelectorAll('.carte button[data-act]')) b.onclick = () => act(b.closest('.carte').dataset.l, b.closest('.carte').dataset.e, b.dataset.act, b);
    for (const s of B.querySelectorAll('section.lieu')) {
      const lid = s.dataset.l, hs = () => ({ open: s.querySelector('[data-h=open]').value, close: s.querySelector('[data-h=close]').value });
      for (const x of s.querySelectorAll('select[data-h]')) x.onchange = () => writeLieu(lid, n => { n.hours = hs(); });
      const hr = s.querySelector('button[data-h=rev]'); if (hr) hr.onclick = () => writeLieu(lid, n => { n.hours = null; });
    }
    for (const b of B.querySelectorAll('[data-page]')) b.onclick = () => { page = b.dataset.page; tab = 'att'; pSel = -1; pPose = false; render(); window.scrollTo(0, 0); };
    for (const b of B.querySelectorAll('[data-new]')) b.onclick = () => { fi = { lid: b.dataset.new, step: 1, q: '', ign: {}, ans: {} }; render(); };
    for (const x of B.querySelectorAll('.carte .alertes')) bindAlertes(x, x.closest('.carte').dataset.l, x.closest('.carte').dataset.e);
    for (const x of B.querySelectorAll('.carte .term')) { const c = x.closest('.carte'), k = c.dataset.l + '/' + c.dataset.e;
      for (const t of x.querySelectorAll('[data-kind]')) t.onclick = () => { term[k].kind = t.dataset.kind; render(); };
      x.querySelector('[data-tgo]').onclick = () => terminer(c.dataset.l, c.dataset.e); }
    if (!$('nlDet')) return; // page d'un lieu : pas de « Ajouter un lieu »
    $('nlDet').ontoggle = () => { nl.open = $('nlDet').open; };
    bindNl();
  }
  async function act(lid, id, a) {
    const L = lieuOf(lid), e = liste(L).find(x => x.id === id) || {}, f = L.els.find(x => x.id === id) || {}, k = lid + '/' + id, nom = e.nom || f.relNom || id;
    if (a === 'edit') return T.open(k);
    if (a === 'imp') { // toute attraction issue d'une relation OSM peut être mise à jour (propriétaire 18/12) : fiche d'import absente = déduite de la relation, comme à l'ajout
      const rel = e.rel || f.rel; if (!f.spec && rel) { msg[lid] = 'Fiche d\'import absente : lecture de l\'attraction OSM ' + rel + '…'; render();
        try { await ficheDepuisOsm(k, rel); } catch (er) { msg[lid] = errLine(er); return render(); } msg[lid] = ''; J = await api('/api/jeu'); render(); }
      return showImp(k, nom); }
    if (a === 'up' || a === 'down') return writeReg(lid, A => { const i = A.findIndex(x => x.id === id), j = i + (a === 'up' ? -1 : 1); if (i < 0 || j < 0 || j >= A.length) return; [A[i], A[j]] = [A[j], A[i]]; });
    if (a === 'add') return writeReg(lid, A => { A.push(Object.assign({ id, nom: f.relNom || f.title || id }, f.rel ? { rel: f.rel } : {})); }, '« ' + esc(nom) + ' » est de nouveau dans le jeu.');
    if (a === 'al') { ouv[k] = !ouv[k]; const x = (AL[lid] || {})[id]; render(); if (ouv[k] && !(x && x.liste)) verifierCarte(lid, id); return; }
    if (a === 'verif') return verifierCarte(lid, id);
    if (a === 'fin') { if (term[k]) { delete term[k]; return render(); } return preparerFin(lid, id); }
    if (a === 'del') {
      if (!await T.ask('Retirer « ' + nom + ' » du jeu ?', `Elle disparaît du menu du jeu, mais <b>rien n'est effacé</b> : elle reste ici, « Hors du jeu », et « Remettre dans le jeu » l'y remet telle quelle. Pour l'effacer ensuite, utilisez « Supprimer définitivement ».`, 'Retirer du jeu')) return;
      return writeReg(lid, A => { const i = A.findIndex(x => x.id === id); if (i >= 0) A.splice(i, 1); }, '« ' + esc(nom) + ' » est hors du jeu (rien n\'a été effacé).');
    }
    if (a === 'rm') {
      const fl = [f.js && 'lieux/' + k + '.js', f.data && 'lieux/' + k + '.data.js', f.game && 'lieux/' + k + '.game.js'].concat(f.specs || []).filter(Boolean);
      if (!await T.ask('Supprimer définitivement « ' + nom + ' » ?', `Différent de « Retirer du jeu » : ses données importées et tous ses réglages sont <b>effacés de cet ordinateur</b>. Seule une version déjà enregistrée dans Git pourra être récupérée.<details class="det"><summary>Détails</summary>Fichiers effacés :<br><code>${fl.map(esc).join('<br>')}</code><br>Pour les rendre tant que l'effacement n'est pas commité : <code>git restore ${fl.map(esc).join(' ')}</code>.</details>`, 'Supprimer définitivement')) return;
      let r; try { r = await post('/api/element/' + k + '/supprimer', { confirme: id }); } catch (er) { r = { error: er.message }; }
      msg[lid] = r.deleted ? '« ' + esc(nom) + ' » a été supprimée définitivement.' : errLine(r.error);
      return show();
    }
  }

  // ── alertes « À corriger dans OSM » (editor/creation.js alertes) : liste, objet (lien vers OSM, surbrillance sur la carte de l'aperçu), Ignorer (motif choisi) / Ne plus ignorer ──
  const MOTIFS = ['Voulu ainsi', 'Sans effet sur le jeu', 'À corriger plus tard'];
  function alertesHTML(list, ign, ou) {
    if (!list.length) return '<p class="note">Rien à corriger dans OSM.</p>';
    return '<h4>À corriger dans OSM</h4>' + list.map(a => { const o = a.objet, ig = a.cle in ign;
      return `<div class="alerte g-${a.grav}${ig ? ' ign' : ''}" data-cle="${esc(a.cle)}"><span class="grav">${CR.GRAV[a.grav]}</span> <b>${esc(a.quoi)}</b>
        ${o ? `<div>Objet : ${o.nom ? '« ' + esc(o.nom) + ' » ' : ''}${{ way: 'chemin', node: 'point', relation: 'attraction OSM' }[o.type]} ${o.id} — <a href="${osmUrl(o)}" target="_blank" rel="noopener">ouvrir dans OSM</a>${ou === 'a' ? ' <button class="lien" data-hl="' + o.type + '/' + o.id + '">Voir sur la carte</button>' : ''}</div>` : ''}
        ${a.autres && a.autres.length ? '<div>Aussi : ' + a.autres.map(q => '<a href="' + osmUrl(q) + '" target="_blank" rel="noopener">' + { way: 'chemin', node: 'point', relation: 'attraction OSM' }[q.type] + ' ' + (+q.id) + '</a>').join(', ') + '</div>' : ''}
        ${a.faire ? '<div>À faire : ' + esc(a.faire) + '</div>' : ''}
        <div class="row">${ig ? '<span class="note">Ignorée (' + esc(ign[a.cle]) + ')</span><button data-ret>Ne plus ignorer</button>' : '<button data-ign>Ignorer</button><span data-motifs hidden>' + MOTIFS.map(m => '<button data-motif="' + esc(m) + '">' + esc(m) + '</button>').join('') + '</span>'}</div>
        <details class="det"><summary>Détails</summary><code>${esc(a.detail)}</code></details></div>`; }).join('');
  }
  // x : bloc des alertes ; carte (lid, id) : ignorer / rétablir écrit dans alertes.json du lieu ; assistant : mémorisé jusqu'à l'ajout
  function bindAlertes(x, lid, id) {
    for (const d of x.querySelectorAll('.alerte')) { const cle = d.dataset.cle;
      const ig = d.querySelector('[data-ign]'); if (ig) ig.onclick = () => { d.querySelector('[data-motifs]').hidden = false; ig.hidden = true; };
      for (const m of d.querySelectorAll('[data-motif]')) m.onclick = () => ignorer(lid, id, cle, m.dataset.motif);
      const rt = d.querySelector('[data-ret]'); if (rt) rt.onclick = () => ignorer(lid, id, cle, null);
      const hl = d.querySelector('[data-hl]'); if (hl) hl.onclick = () => { const [t, i] = hl.dataset.hl.split('/'); fi.hl = fi.hl && fi.hl.type === t && fi.hl.id === +i ? null : { type: t, id: +i }; cartesApercu(); }; }
    const v = x.querySelector('[data-act=verif]'); if (v && !x.closest('.carte')) v.onclick = () => chargerRel(fi.rel);
  }
  async function ignorer(lid, id, cle, motif) {
    if (!id) { if (motif) fi.ign[cle] = motif; else delete fi.ign[cle]; return drawAssist(); } // assistant : mémorisé avec l'attraction à l'ajout
    try { AL[lid] = await put('/api/alertes/' + lid, motif ? { el: id, ignorer: { cle, motif } } : { el: id, retablir: cle }); } catch (e) { msg[lid] = errLine(e); }
    render();
  }
  // télécharge la relation et sa zone, déduit la fiche, calcule l'aperçu et les alertes (assistant et « Vérifier à nouveau ») ; rend { els, D, B, T, al } ou { err, al }
  async function analyser(rel, dit) {
    const parts = [await getJson(J.api, '/api/0.6/relation/' + rel + '/full.json')], rt = (parts[0].elements.find(e => e.type === 'relation' && e.id === rel) || {}).tags || {};
    let D; try { D = ImportOSM.deduceSpec(ImportOSM.mergeElements(parts), { rel }); }
    catch (e0) { try { // relation seule insuffisante : relue avec sa zone (gare ou voies voisines oubliées dans la relation, bouts de voie libres)
      const bb = bboxOf(parts[0].elements); if (!bb) throw e0; dit('Téléchargement de la zone de l\'attraction…');
      for (const u of ImportOSM.plan({ osm_bbox: bb }).urls) parts.push(await getJson(J.api, u));
      D = ImportOSM.deduceSpec(ImportOSM.mergeElements(parts), { rel });
    } catch (e) { if (/^\/api\/|Failed to fetch|NetworkError/.test(e.message)) throw e; const els = ImportOSM.mergeElements(parts); return { els, err: e, nom: rt.name, al: CR.alertes([e.message], els, rel) }; } }
    const pl = ImportOSM.plan(D.spec); let k = 0;
    for (const u of pl.urls) { dit('Téléchargement de la zone ' + (++k) + ' sur ' + pl.urls.length + '…'); parts.push(await getJson(J.api, u)); }
    const els = ImportOSM.mergeElements(parts); D = ImportOSM.deduceSpec(els, { rel });
    let B = null, bw = []; try { B = ImportOSM.build(els, JSON.parse(JSON.stringify(D.spec))); bw = B.warnings; } catch (e) { bw = [e.message]; }
    const K = CR.pour(D.spec.type), Ty = K.typeDepuisOSM(els, rel, D.spec.track_ways);
    return { els, D, B, T: Ty, nom: rt.name, al: CR.alertes(D.todo.concat(D.warnings || [], bw, K.controles(els, D)), els, rel) };
  }
  async function verifierCarte(lid, id) {
    const L = lieuOf(lid), f = L.els.find(x => x.id === id) || {}, e = liste(L).find(x => x.id === id) || {}, rel = e.rel || f.rel, k = lid + '/' + id;
    const say = t => { const s = document.querySelector('.carte[data-l="' + lid + '"][data-e="' + id + '"] [data-am]'); if (s) s.innerHTML = t; };
    if (!rel) return; ouv[k] = true; say('Lecture d\'OSM…');
    try { const R = await analyser(rel, say); AL[lid] = await put('/api/alertes/' + lid, { el: id, liste: R.al.map(a => strip(a)) }); render(); say('Vérifié à l\'instant.'); }
    catch (er) { say(quoiFaire(er)); }
  }
  const strip = a => ({ cle: a.cle, grav: a.grav, objet: a.objet, autres: a.autres, quoi: String(a.quoi).slice(0, 400), faire: String(a.faire).slice(0, 400), detail: String(a.detail).slice(0, 400) });

  // ── « Terminer l'ajout » d'une attraction importée sans réglages de jeu : type lu dans OSM (sinon choisi), configuration générée, ajout au menu ──
  const typesHTML = (kind, attr, L) => '<div class="types">' + L.map(t => `<button class="type${t.kind === kind ? ' sel' : ''}" ${attr}="${t.kind}" aria-pressed="${t.kind === kind}" title="${esc(t.aide)}"><svg viewBox="0 0 80 60" width="80" height="60" aria-hidden="true">${t.svg}</svg><span>${esc(t.nom)}</span></button>`).join('') + '</div>';
  function termHTML(k) { const t = term[k];
    return `<div class="term">${t.lu ? '<p class="note">Type lu dans OSM : <b>' + esc(CR.nomType(t.kind)) + '</b> (' + esc(t.lu) + ').</p>' : '<p class="note">' + (t.msg || 'Le type de montagnes russes n\'est pas dans OSM : choisissez-le.') + '</p>'}
      ${typesHTML(t.kind, 'data-kind', CR.pour(t.type).TYPES)}<div class="row"><button class="go" data-tgo ${t.kind ? '' : 'disabled'}>Ajouter au jeu</button></div></div>`; }
  async function preparerFin(lid, id) {
    const L = lieuOf(lid), f = L.els.find(x => x.id === id) || {}, k = lid + '/' + id; term[k] = { kind: null };
    if (f.rel) try { const els = (await getJson(J.api, '/api/0.6/relation/' + f.rel + '/full.json')).elements, rel = els.find(e => e.type === 'relation' && e.id === f.rel) || {},
      mem = new Set((rel.members || []).filter(m => m.type === 'way').map(m => m.ref)), ways = els.filter(e => e.type === 'way' && mem.has(e.id) && e.tags);
      const a = (ImportOSM.types || []).find(T => ways.some(w => T.voie(w.tags))), K = CR.pour(a && a.id), Ty = K.typeDepuisOSM(els, f.rel, ways.filter(w => a && a.voie(w.tags)).map(w => w.id));
      term[k].type = K.id;
      if (Ty.kind) Object.assign(term[k], { kind: Ty.kind, lu: Ty.lu }); } catch (e) { term[k].msg = 'OSM ne répond pas : choisissez le type.'; }
    render();
  }
  // fiche d'import d'une attraction qui n'en a pas (créée avant que l'éditeur l'écrive, fichier perdu) : déduite de sa relation type=site (même analyse que l'ajout), écrite seule
  // (lieux/<type>/<lieu>/<el>.fiche.json) ; les données <el>.data.js ne changent qu'à l'« Écrire » de la mise à jour qui suit
  async function ficheDepuisOsm(k, rel) {
    const R = await analyser(rel, () => { }); if (R.err) throw R.err;
    const sp = Object.assign({}, R.D.spec, { site_rel: +R.D.site.id }, R.D.site.name ? { site_name: R.D.site.name } : {});
    const v = await post('/api/import/' + k + '/fiche-apercu', { elements: R.els, spec: sp }); if (v.error) throw new Error(v.error);
    const w = await post('/api/import/' + k + '/fiche-ecrire', { token: v.token }); if (!w.written) throw new Error(w.error || 'fiche non écrite');
    ED().ficheDeduite = w; return w;
  }
  // création : configuration générée par le serveur (POST …/creer), puis ajout en dernier au menu du jeu (nom = name OSM de la relation)
  async function creer(lid, id, kind, kindLu) {
    const r = await post('/api/element/' + lid + '/' + id + '/creer', { kind, kindLu });
    if (r.error) throw new Error(r.error);
    J = await api('/api/jeu');
    const ok = await writeReg(lid, A => { if (!A.some(x => x.id === id)) A.push(Object.assign({ id, nom: r.nom }, r.rel ? { rel: r.rel } : {})); }, '« ' + esc(r.nom) + ' » est dans le jeu. Réglages provisoires à vérifier ensuite (Modifier) : ' + esc(r.estime.join(' ; ')) + '.');
    return Object.assign(r, { menu: ok });
  }
  async function terminer(lid, id) {
    const k = lid + '/' + id, t = term[k]; if (!t || !t.kind) return;
    try { const r = await creer(lid, id, t.kind, t.lu); ED().termine = r; delete term[k]; render(); }
    catch (e) { msg[lid] = errLine(e); delete term[k]; ED().termine = { error: e.message }; show(); }
  }

  // ── réimport depuis OSM (« Mettre à jour depuis OSM », docs/ref/import-osm.md) : catégories, aperçu des écarts, écriture sur « Écrire » ; puis le jeu est chargé en cadre caché (vérification) ──
  let imp = null, site = '';
  const impCats = () => [...$('iCats').querySelectorAll('input:checked')].map(c => c.value);
  async function showImp(id, nom) {
    site = id; $('iSite').textContent = nom || id; $('modalImp').classList.add('on'); $('iWrite').disabled = true; $('iList').innerHTML = ''; $('iCats').innerHTML = ''; imp = null;
    const r = await api('/api/import/' + id + '/plan');
    if (r.error) { $('iMsg').innerHTML = errLine(r.error); $('iGet').disabled = true; return; }
    imp = Object.assign({ token: null }, r);
    $('iCats').innerHTML = '<b>Ce qu\'il faut reprendre d\'OSM</b> (le reste ne change pas)' + r.cats.map(([c, l]) => `<label><input type="checkbox" value="${c}" checked> ${esc(l)}</label>`).join('');
    for (const c of $('iCats').querySelectorAll('input')) c.onchange = () => { if (imp && imp.token) preview(); };
    $('iMsg').innerHTML = `Téléchargez la zone de l'attraction depuis OSM : l'éditeur montre ce qui change ; rien n'est écrit avant « Écrire ». <details class="det"><summary>Détails</summary>Serveur OSM <code>${esc(r.api)}</code>, ${r.plan.urls.length} tuile(s) ; fichier <code>${esc(r.file)}</code>.</details>`;
    $('iGet').disabled = false;
  }
  const getJson = async (base, u) => { const x = await fetch(base + u, { cache: 'no-store' }); if (!x.ok) throw new Error(u + ' : ' + x.status); return x.json(); };
  async function download() {
    if (!imp) return; $('iGet').disabled = true; $('iWrite').disabled = true;
    try {
      const parts = []; let k = 0;
      for (const u of imp.plan.urls) { $('iMsg').textContent = 'Téléchargement de la zone ' + (++k) + ' sur ' + imp.plan.urls.length + '…'; parts.push(await getJson(imp.api, u)); }
      const ex = ImportOSM.needed(ImportOSM.mergeElements(parts), imp.spec); k = 0;
      for (const u of ex) { $('iMsg').textContent = 'Objets complets ' + (++k) + ' sur ' + ex.length + '…'; try { parts.push(await getJson(imp.api, u)); } catch (e) { } } // objet supprimé (404, 410) : signalé ensuite par l'import
      $('iMsg').textContent = 'Calcul de l\'aperçu…';
      await preview(ImportOSM.mergeElements(parts));
    } catch (e) { $('iMsg').innerHTML = errLine(e); }
    $('iGet').disabled = false;
  }
  const impCounts = (a, b) => Object.keys(b).filter(k => b[k] || (a && a[k])).map(k => k + ' ' + (a && a[k] != null ? (a[k] === b[k] ? b[k] : a[k] + ' → ' + b[k]) : b[k])).join(', ');
  const impList = sm => Object.values(sm).filter(s => s.changes.length).map(s => `<details><summary>${esc(s.label)} : ${s.changes.length} changement(s)</summary><div>${s.changes.map(c => `<div class="${c[0] === '+' ? 'a' : c[0] === '-' ? 'r' : 'c'}">${esc(c)}</div>`).join('')}</div></details>`).join('');
  async function preview(els) {
    $('iWrite').disabled = true;
    const r = await post('/api/import/' + site + '/preview', els ? { elements: els, cats: impCats() } : { token: imp.token, cats: impCats() });
    ED().importView = r;
    if (r.error) { $('iMsg').innerHTML = errLine(r.error) + (r.warnings ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : ''); return; }
    imp.token = r.token;
    $('iMsg').innerHTML = (r.same ? 'Rien ne change pour ce qui est coché.' : 'Ce qui change (+ ajouté, - retiré, ~ modifié) ; rien n\'est écrit avant « Écrire ».')
      + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '') + '<details class="det"><summary>Détails</summary>Objets : ' + esc(impCounts(r.before, r.counts)) + '</details>';
    $('iList').innerHTML = impList(r.summary);
    $('iWrite').disabled = r.same;
  }
  // le jeu de l'attraction chargé dans un cadre caché : se charge-t-il avec le fichier écrit ?
  function checkJeu(id) { return new Promise(ok => { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:-3000px;top:0;width:800px;height:600px;border:0'; f.title = 'vérification';
    let t0 = 0; const w = () => { let r = null; try { r = f.contentWindow.eval("typeof cam==='object'&&typeof OSM==='object'&&typeof render==='function'?{cps:OSM.cps.length,feats:OSM.feats.length}:null"); } catch (e) { }
      if (r || Date.now() - t0 > 30000) { f.remove(); ok(r); } else setTimeout(w, 200); };
    f.onload = () => { if (f.src === 'about:blank') return; t0 = Date.now(); setTimeout(w, 100); }; f.src = T.jeuUrl(id); document.body.appendChild(f); }); }
  async function writeImp() {
    $('iWrite').disabled = true;
    const r = await post('/api/import/' + site + '/write', { token: imp.token, cats: impCats() });
    ED().importWritten = r;
    if (!r.written) { $('iMsg').innerHTML = r.error ? errLine(r.error) : 'Rien à écrire.'; return; }
    if (T.perime) T.perime(site); // données OSM réécrites : le jeu gardé de cette attraction sera rechargé à sa prochaine ouverture
    $('iMsg').innerHTML = 'Données mises à jour. Vérification : chargement du jeu…'; $('iList').innerHTML = '';
    ED().importCheck = null; const c = await checkJeu(site); ED().importCheck = c ? Object.assign({ ok: true }, c) : { ok: false };
    $('iMsg').innerHTML += c ? ` <span class="ok">Le jeu se charge.</span>` + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '') : ' <span class="err">Le jeu ne se charge plus avec ces données : relancez la mise à jour en décochant ce qui pose problème.</span>';
    nomOsm(site); // le nom du menu suit le nom OSM de l'attraction
  }
  async function nomOsm(sid) { const [t, l, id] = sid.split('/'), lid = t + '/' + l, L = lieuOf(lid), e = L && liste(L).find(x => x.id === id), f = L && L.els.find(x => x.id === id) || {}, rel = e && (e.rel || f.rel); if (!rel || !reg(L)) return;
    try { const r = (await getJson(J.api, '/api/0.6/relation/' + rel + '.json')).elements[0], n = r && r.tags && r.tags.name; if (n && n !== e.nom) await writeReg(lid, A => { const x = A.find(q => q.id === id); if (x) { x.nom = n; x.rel = rel; } }, 'Nom du menu relu dans OSM : « ' + esc(n) + ' ».'); } catch (er) { } }
  $('iClose').onclick = () => { $('modalImp').classList.remove('on'); show(); }; $('iGet').onclick = download; $('iWrite').onclick = writeImp;

  // ── désigner un objet OSM sans la carte : identifiant, adresse openstreetmap.org collée (objet ou #map=z/lat/lon), ou recherche par nom (Nominatim, depuis le navigateur) ──
  function osmRef(t) { t = String(t || '').trim(); let m;
    if ((m = /^\d{1,12}$/.exec(t))) return { type: 'relation', id: +t };
    if ((m = /(relation|way|node)[/=](\d{1,12})/.exec(t))) return { type: m[1], id: +m[2] };
    if ((m = /map=\d{1,2}\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/.exec(t))) return { pt: [+m[1], +m[2]] };
    return t.length >= 3 ? { q: t } : null; }
  const bboxOf = els => { const n = els.filter(e => e.type === 'node' && isFinite(e.lat)); if (!n.length) return null; const lo = n.map(e => e.lon), la = n.map(e => e.lat); return [Math.min(...lo), Math.min(...la), Math.max(...lo), Math.max(...la)]; };
  const around = ([lat, lon], d) => [lon - d, lat - d, lon + d, lat + d].map(v => Math.round(v * 1e7) / 1e7);
  async function nominatim(q) { const r = await getJson(J.nominatim, '/search?format=json&limit=8&q=' + encodeURIComponent(q)); return r.filter(x => /^(node|way|relation)$/.test(x.osm_type)).map(x => ({ type: x.osm_type, id: +x.osm_id, name: x.display_name })); }

  // ── assistant « Ajouter une attraction » (osmrides#54, #74) : 1 Trouver dans OSM, 2 Vérifier (aperçu avant / après, ce qui a été reconnu, type, alertes), 3 Ajouter au jeu ──
  //    fi = { lid, step, q, res, rel, nom, R (analyse), kind, kindLu, ans, ign, el, token, hl, msg, fait }
  let fi = null;
  // attractions OSM du lieu (editor/sites.js), lues à l'ouverture de l'assistant et gardées par lieu ; l'affichage ne touche pas au champ de recherche
  const zs = {};
  const dejaLa = rel => { for (const L of J.lieux) for (const c of cartes(L)) if ((c.e.rel || c.f.rel) === rel) return { jeu: 'Déjà dans le jeu', todo: 'Déjà importée : « Terminer l\'ajout » sur sa carte', hors: 'Déjà importée, hors du jeu : « Remettre dans le jeu » sur sa carte' }[c.etat]; return null; };
  function drawSites() { if (!fi || fi.step !== 1) return; const lid = fi.lid; SI.dessiner(document.querySelector('[data-assist] [data-asites]'), zs[lid], { esc, pris: dejaLa, choisir: chargerRel, relire: () => lireSites(lid) }); }
  async function lireSites(lid) {
    const L = lieuOf(lid), LL = L.lieu.lieu || {}, z = zs[lid] = { etat: 'lit' }; drawSites();
    try { const r = await SI.lire({ rel: LL.rel, bbox: LL.bbox, origines: L.els.map(e => e.origin).filter(Boolean) }, u => getJson(J.api, u), t => { z.msg = t; if (zs[lid] === z) drawSites(); });
      Object.assign(z, SI.analyse(r.els, LL.rel), { etat: 'ok', bbox: r.bbox }); }
    catch (e) { z.etat = 'err'; z.msg = e.clair ? esc(e.message) : errLine(e); }
    if (zs[lid] === z) { ED().sites = z; drawSites(); }
  }
  const ETAPES = ['Trouver dans OSM', 'Vérifier', 'Ajouter au jeu'];
  function drawAssist() {
    const box = document.querySelector('section.lieu[data-l="' + fi.lid + '"] [data-assist]'); if (!box) return;
    const st = ETAPES.map((t, i) => `<li class="${i + 1 === fi.step ? 'cur' : i + 1 < fi.step ? 'fait' : ''}"><b>${i + 1}</b> ${t}${i + 1 < fi.step ? ' <span class="note">(fait)</span>' : ''}</li>`).join('');
    let h = `<div class="ahd"><h3>Ajouter une attraction</h3><button data-a="fermer">Fermer</button></div><ol class="etapes">${st}</ol>`;
    if (fi.step === 1) h += `<p class="aide">Choisissez une attraction du lieu, dans la liste ou sur la carte.</p><div data-asites></div>
      <h4>Autre moyen</h4><p class="aide">Donnez le nom de l'attraction, son numéro d'attraction OSM, ou collez son adresse openstreetmap.org (attraction, tronçon de voie ou point de la carte).</p>
      <div class="row"><input id="aQ" type="text" size="40" autocomplete="off" value="${esc(fi.q)}" placeholder="Nom, numéro ou adresse OSM"><button data-a="chercher" class="go">Chercher</button></div>
      ${fi.res ? (fi.res.length ? '<p class="note">Choisissez l\'attraction :</p>' + fi.res.map(r => `<button class="choix" data-rel="${r.id}">« ${esc(r.name || 'sans nom')} » <span class="note">attraction OSM ${r.id}</span></button>`).join('') : '<p class="warn">Aucune attraction OSM trouvée : donnez son numéro, ou collez son adresse openstreetmap.org.</p>') : ''}`;
    else if (fi.step === 2) h += etape2();
    else h += etape3();
    h += `<p class="note" data-amsg>${fi.msg || ''}</p>`;
    box.innerHTML = h; bindAssist(box); if (fi.step === 2) cartesApercu();
    if (fi.step === 1) { if (zs[fi.lid]) drawSites(); else lireSites(fi.lid); }
  }
  const bloquantes = () => (fi.R && fi.R.al || []).filter(a => a.grav === 'bloq' && !(a.cle in fi.ign));
  const pourquoiPas = () => fi.R && fi.R.err && !bloquantes().length ? 'les données ne peuvent pas être importées' : bloquantes().length ? bloquantes().length + ' alerte(s) bloquante(s) à corriger dans OSM (ou à ignorer)' : !fi.kind ? 'choisissez le type de montagnes russes' : !fi.token ? 'aperçu en cours' : '';
  function etape2() {
    const R = fi.R, D = R.D, rc = D ? CR.pour(D.spec.type).reconnu(D, R.B && R.B.res, fi.kind && !fi.kindLu ? null : R.T) : { ok: [], av: [] }, why = pourquoiPas();
    const qs = (D && D.questions || []).map(q => `<div class="fld"><span>${esc(q.text)}</span><select data-q="${esc(q.id)}">${q.choices.map((c, i) => `<option value="${i}"${(fi.ans[q.id] || 0) === i ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></div>`).join('');
    return `<p class="aide">Vérifiez ce qui a été trouvé dans OSM. À gauche la zone telle qu'elle est dans OSM, à droite ce que le jeu en reprend.</p>
      <p><b>« ${esc(fi.nom || 'sans nom')} »</b> <span class="note">attraction OSM ${fi.rel} — <a href="${osmUrl({ type: 'relation', id: fi.rel })}" target="_blank" rel="noopener">ouvrir dans OSM</a></span></p>
      <div class="apercu"><figure><canvas id="aAv" width="300" height="200"></canvas><figcaption>Avant : la zone dans OSM</figcaption></figure><figure><canvas id="aAp" width="300" height="200"></canvas><figcaption>Après : ce que le jeu reprend</figcaption></figure></div>
      ${R.err ? '' : '<ul class="reconnu">' + rc.ok.map(t => '<li class="ok">' + esc(t) + '</li>').join('') + rc.av.map(t => '<li class="warn">À vérifier : ' + esc(t) + '</li>').join('') + '</ul>'}
      ${R.err ? '' : '<h4>' + CR.pour(D.spec.type).titre + '</h4>' + (fi.kindLu ? '<p class="note">Lu dans OSM : <b>' + esc(CR.nomType(fi.kind)) + '</b> (' + esc(fi.kindLu) + '). Vous pouvez le changer :</p>' : '<p class="note">Absent d\'OSM' + (R.T && R.T.cherche ? ' (étiquettes cherchées : ' + esc(R.T.cherche.join(', ')) + ')' : '') + ' : choisissez-le.</p>') + typesHTML(fi.kind, 'data-akind', CR.pour(D.spec.type).TYPES)}
      ${qs ? '<h4>Questions</h4>' + qs : ''}
      <div class="alertes" data-aal>${alertesHTML(R.al, fi.ign, 'a')}<div class="row"><button data-act="verif">Vérifier à nouveau</button></div></div>
      <details class="det"><summary>Détails</summary><label class="note">Identifiant (nom des fichiers : a-z, 0-9, -) <input id="aEl" type="text" size="20" maxlength="40" spellcheck="false" value="${esc(fi.el || '')}"></label>
        ${D ? '<div class="note">' + D.notes.map(esc).join('<br>') + '</div>' : ''}${fi.file ? '<div class="note">Fichiers écrits : <code>' + esc(fi.file.replace(/\.data\.js$/, '.fiche.json')) + '</code>, <code>' + esc(fi.file) + '</code>, <code>' + esc(fi.file.replace(/\.data\.js$/, '.js')) + '</code> ; menu <code>' + CAT + '</code>.</div>' : ''}</details>
      <div class="row"><button data-a="retour">Retour</button><button data-a="suite" class="go" ${why ? 'disabled' : ''}>Continuer</button>${why ? '<span class="note">Pour continuer : ' + esc(why) + '.</span>' : ''}</div>`;
  }
  function etape3() {
    const L = lieuOf(fi.lid), nomL = catL(L) ? catL(L).nom : L.id, n = (fi.R.al || []).filter(a => !(a.cle in fi.ign) && a.grav !== 'info').length;
    if (fi.fait) return `<p class="ok"><b>« ${esc(fi.nom)} » est dans le jeu.</b> Elle est jouable tout de suite, avec des réglages provisoires à vérifier (Modifier).</p>
      <div class="row"><button data-a="modifier" class="go">Modifier</button><button data-a="autre">Ajouter une autre attraction</button><button data-a="fermer">Fermer</button></div>`;
    return `<p class="aide">L'attraction sera ajoutée en dernier au menu du jeu de « ${esc(nomL)} », comme ${CR.pour(fi.R.D && fi.R.D.spec.type).famille} « ${esc(CR.nomType(fi.kind).toLowerCase())} ». Vous pourrez ensuite la régler (Modifier) et changer sa place dans le menu.</p>
      <p class="note">Réglages provisoires : véhicules et vitesses par défaut (estimés).${n ? ' ' + n + ' point(s) restent à corriger dans OSM : ils seront rappelés sur sa carte.' : ''}</p>
      <div class="row"><button data-a="retour">Retour</button><button data-a="ajouter" class="go">Ajouter au jeu</button></div>`;
  }
  function bindAssist(box) {
    const on = (a, f) => { for (const b of box.querySelectorAll('[data-a="' + a + '"]')) b.onclick = f; };
    on('fermer', () => { fi = null; render(); });
    on('chercher', () => chercher(box.querySelector('#aQ').value));
    const q = box.querySelector('#aQ'); if (q) q.onkeydown = e => { if (e.key === 'Enter') chercher(q.value); };
    for (const b of box.querySelectorAll('[data-rel]')) b.onclick = () => chargerRel(+b.dataset.rel);
    on('retour', () => { fi.step--; fi.msg = ''; drawAssist(); });
    on('suite', () => { fi.step = 3; fi.msg = ''; drawAssist(); });
    on('ajouter', ajouter);
    on('modifier', () => T.open(fi.lid + '/' + fi.el));
    on('autre', () => { fi = { lid: fi.lid, step: 1, q: '', ign: {}, ans: {} }; render(); });
    for (const b of box.querySelectorAll('[data-akind]')) b.onclick = () => { fi.kind = b.dataset.akind; if (fi.kind !== (fi.R.T || {}).kind) fi.kindLu = null; else fi.kindLu = fi.R.T.lu; drawAssist(); };
    for (const x of box.querySelectorAll('select[data-q]')) x.onchange = () => { fi.ans[x.dataset.q] = +x.value; apercu(); };
    const el = box.querySelector('#aEl'); if (el) el.onchange = () => { fi.el = el.value.trim(); apercu(); };
    const al = box.querySelector('[data-aal]'); if (al) bindAlertes(al, fi.lid, null);
  }
  // une réponse d'OSM ou du serveur arrivée après la fermeture de l'assistant (ou après une nouvelle recherche) est ignorée : chaque fonction garde son fi (moi)
  const dire = (t, moi = fi) => { if (!fi || fi !== moi) return; fi.msg = t; const s = document.querySelector('[data-amsg]'); if (s) s.innerHTML = t; };
  async function chercher(t) { // nom (Nominatim), objet (relations type=site qui le contiennent), point (relations d'une petite zone autour), numéro (relation directe)
    const moi = fi, q0 = t, vieux = () => fi !== moi || moi.q !== q0;
    fi.q = t; const ref = osmRef(t); if (!ref) return dire('Donnez au moins trois lettres, un numéro ou une adresse OSM.');
    if (ref.type === 'relation') return chargerRel(ref.id);
    dire('Recherche…');
    try { let L = [];
      const parents = async o => o.type === 'relation' ? [o.id] : (await getJson(J.api, '/api/0.6/' + o.type + '/' + o.id + '/relations.json')).elements.filter(r => r.tags && r.tags.type === 'site').map(r => r.id);
      if (ref.pt) L = ImportOSM.siteRelations(await getJson(J.api, '/api/0.6/map.json?bbox=' + around(ref.pt, .002).join(','))).filter(r => r.coaster);
      else { const objs = ref.q ? await nominatim(ref.q) : [ref], seen = new Set();
        for (const o of objs.slice(0, 5)) for (const id of await parents(o)) if (!seen.has(id)) { seen.add(id); const r = (await getJson(J.api, '/api/0.6/relation/' + id + '.json')).elements[0]; if (r && r.tags && r.tags.type === 'site') L.push({ id, name: r.tags.name }); } }
      if (vieux()) return; fi.res = L; fi.msg = ''; drawAssist();
    } catch (e) { if (!vieux()) dire(quoiFaire(e)); }
  }
  async function chargerRel(rel) { // étape 2 : relation téléchargée avec sa zone, fiche déduite, aperçu, alertes
    const moi = fi, vieux = () => fi !== moi || moi.rel !== rel; fi.rel = rel; fi.token = null; fi.file = null; dire('Téléchargement de l\'attraction OSM ' + rel + '…');
    try { const R = await analyser(rel, t => { if (!vieux()) dire(t); }); if (vieux()) return; fi.R = R; fi.nom = R.nom; fi.step = 2; fi.hl = null; fi.msg = '';
      if (R.T && R.T.kind) { fi.kind = R.T.kind; fi.kindLu = R.T.lu; } else { fi.kind = fi.kind && !fi.kindLu ? fi.kind : null; fi.kindLu = null; }
      if (!fi.el) { const pris = new Set(J.lieux.flatMap(L => L.els.map(e => e.id))), b = slug(R.nom) || 'r' + rel; let el = b, k = 2; while (pris.has(el) || S.EL_RES.includes(el)) el = b + '-' + (k++); fi.el = el; }
      ED().assistR = { al: R.al, T: R.T, spec: R.D && R.D.spec, err: R.err && R.err.message };
      drawAssist(); if (!R.err) await apercu();
    } catch (e) { if (!vieux()) dire(quoiFaire(e)); }
  }
  async function apercu() { // fiche proposée (réponses aux questions) : aperçu du serveur (jeton d'écriture), comme avant
    const moi = fi, D = fi.R.D; fi.token = null;
    if (!S.EL_ID.test(fi.el || '') || S.EL_RES.includes(fi.el)) { dire('<span class="err">Identifiant invalide (a-z, 0-9, -) : corrigez-le dans Détails.</span>'); return drawAssist(); }
    let sp = D.spec; for (const q of D.questions || []) { const n = fi.ans[q.id] || 0; if (n > 0) sp = ImportOSM.withAnswers(sp, q.choices[n].answers); }
    sp = Object.assign({}, sp, { site_rel: +D.site.id }, D.site.name ? { site_name: D.site.name } : {}); fi.spec = sp;
    let r; try { r = await post('/api/import/' + fi.lid + '/' + fi.el + '/fiche-apercu?nouveau=1', { elements: fi.R.els, spec: sp }); } catch (e) { r = { error: e.message }; }
    if (fi !== moi) return; ED().ficheView = { spec: sp, view: r };
    if (r.error) { fi.msg = errLine(r.error); return drawAssist(); }
    fi.token = r.token; fi.file = r.file; fi.msg = r.warnings.length ? '<span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : ''; drawAssist();
  }
  // carte avant / après, même cadre (circuit + 40 m) ; objet en surbrillance (fi.hl) au clic sur « Voir sur la carte »
  function cartesApercu() {
    const R = fi.R, av = $('aAv'), ap = $('aAp'); if (!av || !R) return;
    const els = R.els, N = new Map(els.filter(e => e.type === 'node').map(e => [e.id, e])), D = R.D, o = D ? D.spec.origin : null;
    const nd = els.filter(e => e.type === 'node' && isFinite(e.lat)), la0 = o ? o[0] : nd.reduce((s, e) => s + e.lat, 0) / (nd.length || 1), lo0 = o ? o[1] : nd.reduce((s, e) => s + e.lon, 0) / (nd.length || 1), kx = 111320 * Math.cos(la0 * Math.PI / 180);
    const xy = n => [(n.lon - lo0) * kx, -(n.lat - la0) * 111320], wp = w => (w.nodes || []).map(i => N.get(i)).filter(Boolean).map(xy);
    const rel = els.find(e => e.type === 'relation' && e.id === fi.rel) || {}, mem = new Set((rel.members || []).map(m => m.type + m.ref)), hl = fi.hl;
    const tw = new Set(D ? D.spec.track_ways : []), ways = els.filter(e => e.type === 'way'), cadreP = ways.filter(w => tw.size ? tw.has(w.id) : mem.has('way' + w.id)).flatMap(wp);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of cadreP) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const cadre = isFinite(x0) ? [[x0 - 40, z0 - 40], [x1 + 40, z1 + 40]] : null, HL = '#d99a4e';
    const fond = (cv) => { const g = cv.getContext('2d'); g.fillStyle = '#1b2742'; g.fillRect(0, 0, cv.width, cv.height); return g; };
    const hm = hl && hl.type === 'relation' ? new Set(((els.find(e => e.type === 'relation' && e.id === hl.id) || {}).members || []).filter(m => m.type === 'way').map(m => m.ref)) : null; // relation : tous ses tronçons
    const L1 = ways.map(w => { const p = wp(w), t = w.tags || {}, h = hl && (hl.type === 'way' && hl.id === w.id || hm && hm.has(w.id));
      return { pts: p, c: h ? HL : tw.has(w.id) ? '#d8cfb8' : mem.has('way' + w.id) ? '#8fa4c4' : '#46526b', w: h ? 4 : tw.has(w.id) ? 2.4 : mem.has('way' + w.id) ? 1.6 : 1, fill: t.building && !h ? 'rgba(120,110,95,.35)' : null }; });
    L1.sort((a, b) => a.w - b.w); if (hl && hl.type === 'node' && N.get(hl.id)) L1.push({ pts: [xy(N.get(hl.id))], c: HL, w: 3 });
    trace(fond(av), av.width, av.height, L1, 8, cadre);
    const g2 = fond(ap), Rs = R.B && R.B.res; if (!Rs) { g2.fillStyle = '#9aa7c4'; g2.font = '12px system-ui'; g2.fillText('Rien d\'importable.', 12, 24); return; }
    const hid = hl ? hl.type[0] + hl.id : '', L2 = (Rs.feats || []).map(f => ({ pts: f.p, c: f.id === hid ? HL : '#5d6a82', w: f.id === hid ? 4 : 1, fill: f.c && f.id !== hid ? 'rgba(120,110,95,.3)' : null, close: !!f.c }));
    for (const [k, p] of Object.entries(Rs.paths || {})) if (Array.isArray(p) && p.length > 1 && Array.isArray(p[0])) L2.push({ pts: p, c: /^queue/.test(k) ? '#8fb39a' : /^exit/.test(k) ? '#b39a8f' : '#7d8aa5', w: 2 });
    if (Rs.polys && Rs.polys.station) L2.push({ pts: Rs.polys.station, c: '#b8ad94', w: 1.5, fill: 'rgba(184,173,148,.35)', close: true });
    L2.push({ pts: (Rs.cps || []).map(c => [+c[0], +c[2]]), c: '#e3dac2', w: 2.6 });
    trace(g2, ap.width, ap.height, L2, 8, cadre);
  }
  async function ajouter() { // fiche et données (aperçu du serveur), configuration générée, menu du jeu, alertes mémorisées
    const moi = fi, lid = fi.lid, el = fi.el; dire('Ajout en cours…');
    try {
      const w = await post('/api/import/' + lid + '/' + el + '/fiche-ecrire?nouveau=1', { token: moi.token }); ED().ficheWritten = w;
      if (!w.written) throw new Error(w.error || 'rien écrit');
      await put('/api/alertes/' + lid, { el, liste: moi.R.al.map(strip) });
      for (const [cle, motif] of Object.entries(moi.ign)) await put('/api/alertes/' + lid, { el, ignorer: { cle, motif } });
      const r = await creer(lid, el, moi.kind, moi.kindLu); ED().cree = r; if (fi !== moi) return render();
      if (!r.menu) { fi = null; return render(); } // message du menu (refus expliqué) affiché sur le lieu ; l'attraction reste « Hors du jeu »
      fi.fait = true; fi.msg = ''; render();
    } catch (e) { ED().cree = { error: e.message }; dire(errLine(e), moi); }
  }

  // ── nouveau lieu : type, nom, identifiant, emplacement (objet OSM du lieu : identifiant, adresse ou nom ; ou point #map=…) ; le serveur crée lieux/<type>/<lieu>/lieu.js (registre vide) ──
  let nl = { msg: '' };
  const fOpt = (v, l) => `<option value="${v}">${esc(l)}</option>`;
  function nlHTML() {
    return `<p class="aide">Ajoute un lieu (un parc) au menu du jeu ; vous y ajouterez ensuite ses attractions. Le nom et l'emprise sont lus dans OSM quand le lieu y est.</p>
      <div class="fld"><span>Type de lieu</span><select id="nlType">${J.types.map(t => fOpt(t[0], t[1])).join('')}</select><span></span></div>
      <div class="row"><label class="note">Lieu dans OSM : nom, numéro ou adresse openstreetmap.org <input id="nlRef" type="text" size="34" autocomplete="off"></label><button id="nlFind">Chercher dans OSM</button></div>
      <div id="nlRes"></div>
      <div class="row"><label class="note">Nom du lieu <input id="nlNom" type="text" size="26" maxlength="60" value="${esc(nl.nom || '')}"></label></div>
      <details class="det"><summary>Détails</summary><label class="note">Identifiant (dossier) <input id="nlId" type="text" size="18" maxlength="40" spellcheck="false" value="${esc(nl.id || '')}"></label>
        <div class="note">${nl.bbox ? 'Emprise : ' + nl.bbox.join(', ') + (nl.rel ? ' (relation ' + nl.rel + ')' : '') : 'Emprise : aucune (facultative)'}</div></details>
      <div class="row"><button id="nlGo" class="go">Créer le lieu</button></div><p class="note" id="nlMsg">${nl.msg}</p>`;
  }
  function bindNl() {
    const rd = () => { nl.nom = $('nlNom').value; nl.id = $('nlId').value; };
    $('nlNom').oninput = () => { if (!nl.idTouched) $('nlId').value = slug($('nlNom').value); rd(); }; $('nlId').oninput = () => { nl.idTouched = true; rd(); };
    $('nlFind').onclick = async () => { const ref = osmRef($('nlRef').value); if (!ref) return; nl.msg = 'Recherche…'; $('nlMsg').textContent = nl.msg;
      try {
        if (ref.pt) { Object.assign(nl, { bbox: around(ref.pt, .005), rel: null, msg: 'Emprise autour du point choisi (ESTIMÉE).' }); return refresh(); }
        const pick = async o => { const els = (await getJson(J.api, '/api/0.6/' + o.type + '/' + o.id + (o.type === 'node' ? '.json' : '/full.json'))).elements, me = els.find(e => e.type === o.type && e.id === o.id) || {}, tg = me.tags || {};
          const bb = o.type === 'node' ? around([me.lat, me.lon], .005) : bboxOf(els);
          Object.assign(nl, { nom: tg.name || nl.nom, id: nl.idTouched ? nl.id : slug(tg.name || nl.nom), bbox: bb && bb.map(v => Math.round(v * 1e7) / 1e7), rel: o.type === 'relation' ? o.id : null, msg: 'Lu dans OSM' + (tg.name ? ' : « ' + esc(tg.name) + ' »' : '') + '.' }); refresh(); };
        if (!ref.q) return await pick(ref);
        const L = await nominatim(ref.q); nl.msg = L.length ? 'Choisissez :' : 'Aucun résultat : donnez le numéro ou collez l\'adresse OSM.'; refresh();
        $('nlRes').innerHTML = L.map((o, i) => `<label class="note" style="display:block"><input type="radio" name="nlR" value="${i}"> « ${esc(o.name)} »</label>`).join('');
        for (const i of $('nlRes').querySelectorAll('input')) i.onchange = () => pick(L[+i.value]);
      } catch (e) { nl.msg = quoiFaire(e); refresh(); } };
    $('nlGo').onclick = async () => { rd(); const lieu = {}; if (nl.rel) lieu.rel = nl.rel; if (nl.bbox) lieu.bbox = nl.bbox;
      let r; try { r = await post('/api/lieu-nouveau', { type: $('nlType').value, id: nl.id, nom: (nl.nom || '').trim(), lieu }); } catch (e) { r = { errors: [e.message] }; } ED().lieuCree = r;
      if (r.errors) { nl.msg = '<span class="err">' + quoiFaire(r.errors.join(' ; ')) + '</span>'; return refresh(); }
      nl = { msg: 'Lieu créé : ajoutez-y maintenant ses attractions.', open: true };
      show(); };
  }
  function refresh() { const t = $('nlType').value; $('nlBox').innerHTML = nlHTML(); $('nlType').value = t; bindNl(); }

  window.T2ZJeu = { show };
  if (document.body.classList.contains('jeu')) show();
})();
