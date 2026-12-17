'use strict';
/* MODÈLE pour un dépôt de jeu (comme tools/jeu/choix.js) : page du lieu générique, étape 1 de docs/ref/lieu-complet.md. À copier dans le dépôt de jeu avec lieu.html.
   Adresse : lieu.html?type=<type>&lieu=<lieu>[&mode=career|sandbox][&moteur=<version ou dossier, transmis tel quel à jeu.html>]
   Lit seulement des DONNÉES : le catalogue lieux/index.js (const TYPES, LIEUX) et, facultatif, lieux/<type>/<lieu>/lieu.js (const LIEU : bbox, origines). Aucun moteur de jeu, aucun <el>.data.js chargé ici.
   Carte du lieu : emprise = LIEU.bbox [ouest, sud, est, nord] (degrés) ; sinon emprise des attractions positionnées + 300 m (ESTIMÉ, comme la page du lieu de l'éditeur) ; sinon un cadre neutre de 1000 x 600 m.
   Position d'une attraction = LIEU.origines[<id>] = [lat, lon] (écrite par l'éditeur) ; sans position : point creux sur une rangée au bas de la carte, « Position non renseignée ».
   État « Dans le jeu » (plus « Partie en cours » lue dans la sauvegarde du lieu : t2z.save.<type>.<lieu>.<el>.lieu-<mode>)
   Un clic sur une attraction (point ou liste) l'ouvre dans UN SEUL cadre (iframe) plein écran : jeu.html?type=&lieu=&el=&mode=&dans=lieu ; le moteur y affiche « Retour au lieu » et envoie postMessage
   {quoi:'pret'|'ferme', el} à cette page (engine/noyau/demarrage.js). Fermer (bouton du jeu, bouton de la page ou Échap) DÉTRUIT le cadre ; ouvrir une autre attraction détruit d'abord l'ancien.
   ÉTAT COMMUN du lieu (étape 2) : GL = {time, played, day, speed, sandbox, money, sat, wx, stats, statsJour, horaires, el}, tenu ici et simulé même sans attraction ouverte (TICK_MS) :
   horloge de jeu comme le moteur (30 s de jeu par seconde réelle × vitesse, de l'ouverture à la fermeture de LIEU.hours puis retour à l'ouverture : jour suivant, bilan du jour remis à zéro),
   météo du moteur (METEO de engine/noyau/meteo.js, chargé par lieu.html ; absent : beau temps fixe), argent et satisfaction communs (départ : mêmes valeurs que le moteur, 3000 € et 75 %).
   RÉGIME ESTIMÉ (étape 3, ESTIME de engine/noyau/estime.js, chargé par lieu.html ; absent : pas de régime estimé) : GL.el[id] = {etat, p, profil} ; chaque pas fait vivre toutes les
   attractions qui ne sont pas à l'écran (ESTIME.pas : arrivées, départs, usure, pannes, orage, recettes, salaires) ; p = fiche lue dans les données de l'attraction (cadre jetable, une à la
   fois, sans moteur : ESTIME.fiche), remplacée par le profil mesuré dès qu'elle a été ouverte. À l'ouverture, la page envoie {quoi:'etat-attraction', el, etat} juste après 'pret' (le jeu
   refait sa file et reprend pannes, barrières, entrée, affluence, usures) ; à la fermeture, elle demande {quoi:'fermer'}, reçoit le dernier 'profil' puis 'ferme', et reprend l'état réel
   (ESTIME.reprendre). Liste : état en texte sobre (« Ouverte · file 34 · affluence 100 % », « Fermée », « En panne », « Ouverte à l'écran »).
   Attraction ouverte : la page lui envoie {quoi:'etat', el, heure, jour, wx, argent, satisfaction, vu} à chaque pas (vu : propre à chaque cadre) ; le moteur l'adopte (heure, météo) et renvoie {quoi:'delta', el, n, argent,
   satisfaction, bilan, vitesse} (variations, ajoutées ici ; vitesse choisie dans le jeu, reprise ici). Fermer l'attraction garde GL ; sa partie propre reste dans sa sauvegarde
   (t2z.save.<type>.<lieu>.<el>.lieu-<mode>, séparée de la partie « un élément »).
   SAUVEGARDE DU LIEU (étape 5, lieu-sauve.js à copier avec cette page) : GL (heure, argent, météo, bilans, état et fiche de chaque attraction, attraction ouverte) est écrit sous t2z.lieu.<type>.<lieu>.<mode>
   au plus toutes les 5 s, à la fermeture d'une attraction, à l'ouverture, et à la fermeture de la page. Une sauvegarde trouvée au chargement : bandeau « Reprendre / Nouvelle partie » (la page attend, rien n'avance
   ni ne s'écrit) ; ?reprise=oui ou ?reprise=non (nouvelle partie) évite la question. Attraction ouverte : son état (profil reçu chaque seconde) fait foi et est versé dans ce qui s'écrit ; la page ne le copie
   pas ailleurs. Sauvegarde absente, illisible, d'une autre version ou stockage indisponible : partie neuve, sans erreur ; attractions ajoutées ou retirées du lieu : ignorées ou neuves.
   CARTE PAR NIVEAUX (étape 4, lieu-carte.js à copier avec cette page ; plan.data.js du lieu facultatif) : niveau « lieu » (zoom large : plan simplifié, un symbole par type de voie, nom, état en couleur, file en trait) puis « quartier »
   (tracé simplifié de chaque attraction, lu à la demande dans <el>.data.js quand son origine entre dans la vue) ; deux canevas déplacés par transformation CSS (couche statique figée, surcouche d'états à 4 images/s au plus) ; détail dans docs/ref/lieu-complet.md.
   RÔLE ET OBJECTIFS (étape 6, engine/noyau/role.js chargé par lieu.html, facultatif : sans lui, comportement d'avant) : LIEU.role (type de lieu, écrit par l'éditeur : 'parc', 'station') donne le rôle du joueur
   (ROLE.role : « Chef de parc », « Chef de station »), affiché sobrement dans l'en-tête, et les actions de la page qui sont les siennes : sous chaque attraction qui n'est pas à l'écran, des boutons agissent sur son état
   estimé (ouvrir / fermer, débit = affluence par paliers, maintenance = pannes et usures remises à zéro, sécurité = fermer l'accès à la file, vitesse de la remontée pour une station). Sans LIEU.role : aucun bouton.
   LIEU.objectifs {pour:'lieu', type, valeur} (ROLE.objectifs) sont évalués à chaque pas sur GL (passagers et abandons du jour, satisfaction, argent, débit et pannes dérivés), avec progression ; état atteint / manqué
   conservé par jour de jeu (GL.obj, ROLE.avancer) et dans la sauvegarde du lieu (obj, version 2). Sans rôle ni objectifs : rien de plus à l'écran.
   DOMAINE SKIABLE (étape S2 de docs/ref/domaine-skiable.md ; plan.data.js avec `pistes` et `remontees`, écrit par l'import S1 ; types-osm.js du moteur chargé par lieu.html) : le repère de la carte est celui du plan (mètres depuis
   PARK.origin), emprise = bbox du lieu, sinon emprise OSM, sinon tout ce qui est dessiné + 300 m ; les remontées (éléments du lieu) sont placées au milieu de leur tracé. Trois niveaux (CARTE.niveauDomaine) : « domaine » (tout le domaine :
   pistes simplifiées, remontées en trait fin, gares), « secteur » (noms des remontées et des grandes pistes), « détail » (pylônes, toutes les pistes nommées). Pistes : teinte par difficulté (PISTES de types-osm.js, convention française en teintes
   sourdes), hors-piste en pointillé gris, ski de fond / luge / snowpark estompés ; tout est dans la couche STATIQUE figée (culling par grille de 500 m, un tracé groupé par teinte), la surcouche garde symboles, noms et sélection. Remontée : symbole par catégorie,
   couleur « régime estimé » (pas encore de fiche : S3) ; clic = bulle « Remontée en régime estimé », aucun cadre. Piste : survol ou clic = bulle « nom — piste bleue » (lecture seule). Légende des couleurs en bas à gauche.
   Usage : const p = lieuPage({ carte: <div>, liste: <div>, titre: <élément>, sous: <élément>, etat: <élément>, cadre: <div caché>, retour: 'index.html' }) ; p.ouvrir(id), p.fermer(), p.ouverte() (id ou ''), p.points, p.GL.
   Rien de propre à un lieu ni à une attraction. */
function lieuPage(o) {
  const q = n => { const m = new RegExp('[?&]' + n + '=([^&]+)').exec(location.search); return m ? decodeURIComponent(m[1]) : ''; };
  const type = /^[a-z0-9_-]+$/i.test(q('type')) ? q('type') : '', lieu = /^[a-z0-9_-]+$/i.test(q('lieu')) ? q('lieu') : '', mode = q('mode') === 'sandbox' ? 'sandbox' : 'career';
  const L = (typeof LIEUX !== 'undefined' ? LIEUX : []).find(l => l.type === type && l.id === lieu);
  if (!L) { o.carte.textContent = 'Lieu inconnu : ' + type + ' / ' + lieu + '.'; return { points: [], ouvrir() { }, fermer() { }, ouverte: () => '' }; }
  const D = typeof LIEU !== 'undefined' && LIEU ? LIEU : {}, OR = D.origines && typeof D.origines === 'object' ? D.origines : {};
  const MARGE = 300, M_LAT = 110574; // mètres par degré de latitude ; la longitude dépend de la latitude (ci-dessous)
  const geo = ll => Array.isArray(ll) && ll.length === 2 && isFinite(ll[0]) && isFinite(ll[1]);
  const connus = L.elements.filter(e => geo(OR[e.id]));
  const bb = Array.isArray(D.bbox) && D.bbox.length === 4 && D.bbox.every(isFinite) && D.bbox[0] < D.bbox[2] && D.bbox[1] < D.bbox[3] ? D.bbox : null;
  const DOM = typeof PARK !== 'undefined' && PARK && geo(PARK.origin) && (Array.isArray(PARK.remontees) || Array.isArray(PARK.pistes)) ? PARK : null; // domaine skiable (plan.data.js de l'import S1)
  const DF = DOM ? (() => { const kxO = Math.cos(DOM.origin[0] * Math.PI / 180) * 111320; let r = null; // cadre [x0, z0, x1, z1] en mètres du plan (même convention que l'import : 111320 m par degré de latitude)
    const un = b => { r = r ? [Math.min(r[0], b[0]), Math.min(r[1], b[1]), Math.max(r[2], b[2]), Math.max(r[3], b[3])] : b.slice(); };
    if (bb) r = [(bb[0] - DOM.origin[1]) * kxO, -(bb[3] - DOM.origin[0]) * 111320, (bb[2] - DOM.origin[1]) * kxO, -(bb[1] - DOM.origin[0]) * 111320];
    else { for (const e of DOM.emprise || []) if (e && Array.isArray(e.bbox) && e.bbox.length === 4 && e.bbox.every(isFinite)) un(e.bbox);
      if (!r) { const plat = (a, f) => { if (a && typeof a[0] === 'number') f(a); else if (Array.isArray(a)) for (const b of a) plat(b, f); }; // tout ce qui est dessiné + 300 m
        for (const x of (DOM.remontees || []).concat(DOM.pistes || [])) plat(x.l, a => { for (let i = 0; i < a.length; i += 2) un([a[i] - 300, a[i + 1] - 300, a[i] + 300, a[i + 1] + 300]); }); } }
    return r && r[2] > r[0] && r[3] > r[1] ? r : null; })() : null, DXD = DF ? -DF[0] : 0, DYD = DF ? DF[3] : 0; // DXD, DYD : plan → carte (X = DXD + x, Y = DYD − z)
  const lat0 = bb ? (bb[1] + bb[3]) / 2 : connus.length ? connus.reduce((s, e) => s + OR[e.id][0], 0) / connus.length : 0, kx = Math.cos(lat0 * Math.PI / 180) * 111320;
  // repère de la carte : mètres, x vers l'est, y vers le nord, origine = coin sud-ouest de l'emprise
  let W, S, E, N, X0, Y0; // emprise en mètres, origine géographique (degrés)
  if (DF) { X0 = 0; Y0 = 0; W = 0; S = 0; E = DF[2] - DF[0]; N = DF[3] - DF[1]; }
  else if (bb) { X0 = bb[0]; Y0 = bb[1]; W = 0; S = 0; E = (bb[2] - bb[0]) * kx; N = (bb[3] - bb[1]) * M_LAT; }
  else if (connus.length) { const la = connus.map(e => OR[e.id][0]), lo = connus.map(e => OR[e.id][1]); X0 = Math.min(...lo) - MARGE / kx; Y0 = Math.min(...la) - MARGE / M_LAT;
    W = 0; S = 0; E = (Math.max(...lo) - X0) * kx + MARGE; N = (Math.max(...la) - Y0) * M_LAT + MARGE; }
  else { X0 = 0; Y0 = 0; W = 0; S = 0; E = 1000; N = 600; }
  const nInc = L.elements.length - connus.length; let k = 0;
  const remP = {}; if (DF) for (const r of DOM.remontees || []) if (r && Array.isArray(r.l) && r.l.length >= 4) remP[r.id] = r; // remontées du plan : placées au milieu de leur tracé
  const points = L.elements.map(e => { const ll = OR[e.id], ok = !DF && geo(ll), rp = remP[e.id], k2 = rp ? (rp.l.length >> 2) * 2 : 0;
    if (rp) return { id: e.id, nom: e.nom, connu: true, x: DXD + rp.l[k2], y: DYD - rp.l[k2 + 1] };
    return { id: e.id, nom: e.nom, connu: ok, x: ok ? (ll[1] - X0) * kx : (E - W) * (++k) / (nInc + 1), y: ok ? (ll[0] - Y0) * M_LAT : (N - S) * .06 }; });
  const styleP = typeof pisteStyle === 'function' ? pisteStyle : null, dom = DF ? CARTE.domaineVers(DOM, DXD, DYD, styleP) : null; // dom : pistes, remontées, emprise (types-osm.js absent : pistes en gris neutre)
  const aer = t => typeof aerialType === 'function' ? aerialType(t) : { nom: 'Remontée' };
  const descr = {}; if (dom) for (const r of DOM.remontees || []) { const a = aer(r.t), n = v => Math.round(v).toLocaleString('fr-FR'); // texte de la liste : seulement ce qu'OSM donne
    descr[r.id] = a.nom + (r.long ? ' · ' + n(r.long) + ' m' : '') + (r.cap ? ' · ' + n(r.cap) + ' pers./h' : '') + ' · régime estimé'; }
  const kindDe = id => dom && dom.rem[id] ? dom.rem[id].cat : (GL.el[id] && GL.el[id].kind);
  const fmt = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m) % 60).padStart(2, '0'); // heure de jeu (G.time, en minutes)
  const partie = id => { try { const d = JSON.parse(localStorage.getItem('t2z.save.' + type + '.' + lieu + '.' + id + '.lieu-' + mode) || 'null'); return d && d.time != null ? 'Partie en cours — ' + fmt(d.time) : ''; } catch (x) { return ''; } };

  // ── état commun du lieu (GL)
  const heures = (() => { const h = D.hours || {}, p = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v)); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : NaN; }, a = p(h.open), b = p(h.close);
    return a >= 0 && b <= 1439 && b - a >= 120 ? [a, b] : [600, 1140]; })(); // même règle que horaires() du moteur (engine/noyau/base.js) : défaut 10:00 à 19:00, au moins 2 h
  const [T_OPEN, T_CLOSE] = heures, METEO_OK = typeof METEO !== 'undefined', ESTIME_OK = typeof ESTIME !== 'undefined';
  const bilan0 = () => ({ riders: 0, quits: 0, income: 0, costs: 0, disp: 0, fines: 0, turned: 0 }); // mêmes compteurs que G.stats du moteur
  const GL = { time: T_OPEN, played: 0, day: 1, speed: 1, sandbox: mode === 'sandbox', money: 3000, sat: 75, wx: METEO_OK ? METEO.neuve() : { type: 'clear', t: 0, next: 1e6 }, stats: bilan0(), statsJour: bilan0(), horaires: heures, el: {} };
  // régime estimé (étape 3) : chaque attraction a son état (etat), ses paramètres (p : fiche lue dans ses données, puis profil mesuré en plein détail) et son dernier profil reçu
  const ROLE_OK = typeof ROLE !== 'undefined', ROLEL = ROLE_OK ? ROLE.role(D) : null, OBJ = ROLE_OK ? ROLE.objectifs(D) : []; // rôle et objectifs du lieu (étape 6)
  GL.obj = ROLE_OK ? ROLE.neuf() : null;
  for (const e of L.elements) GL.el[e.id] = { etat: ESTIME_OK ? ESTIME.neuf() : null, p: null, profil: null };
  const TICK_MS = 250;
  let t0 = performance.now();
  function ajoute(d) { // variations d'argent, de satisfaction et de bilan (message 'delta' d'une attraction ouverte, ou régime estimé)
    if (isFinite(d.argent)) GL.money += d.argent; if (isFinite(d.satisfaction)) GL.sat = Math.max(0, Math.min(100, GL.sat + d.satisfaction));
    for (const k in d.bilan || {}) if (k in GL.stats && isFinite(d.bilan[k])) { GL.stats[k] += d.bilan[k]; GL.statsJour[k] += d.bilan[k]; } }
  function pasLieu() { // un pas de la page : horloge, météo, attractions estimées, puis état envoyé à l'attraction ouverte
    if (attente) { t0 = performance.now(); return; } // bandeau « Reprendre / Nouvelle partie » affiché : rien n'avance
    const now = performance.now(), dt = Math.min(1, (now - t0) / 1000) * GL.speed, m = dt * .5; t0 = now; // dt en secondes de simulation ; plafonné (onglet en arrière-plan)
    GL.time += m; GL.played += m; if (GL.time >= T_CLOSE) { objectifs(true); GL.time -= T_CLOSE - T_OPEN; GL.day++; GL.statsJour = bilan0(); } // la journée se termine : objectifs conclus avant de remettre le bilan du jour à zéro
    if (GL.sandbox || !METEO_OK) { GL.wx.type = 'clear'; GL.wx.next = 1e6; } else METEO.pas(GL.wx, dt);
    if (ESTIME_OK) for (const id in GL.el) { const E = GL.el[id]; if (E.p && !enDetail(id)) ajoute(ESTIME.pas(E.etat, E.p, dt, GL)); } // l'attraction ouverte (ou qui se ferme) n'est pas estimée
    objectifs(false); envoyer(); afficher(); etats();
    if (now - dernier >= SAUVE_MS) sauver();
  }
  // ── objectifs du lieu (étape 6) : mesures prises sur GL, évaluation pure dans ROLE
  const panneProfil = pr => Object.values(pr.pannes || {}).some(Boolean) || (pr.trains || []).some(t => t && t.panne);
  function enPanne() { let n = 0; for (const id in GL.el) { const E = GL.el[id]; if (!E.p) continue; const pr = enDetail(id) && E.profil; if (pr ? panneProfil(pr) : ESTIME_OK && E.etat && ESTIME.bloque(E.etat, E.p)) n++; } return n; }
  const mesures = () => ({ passagers: GL.statsJour.riders, abandons: GL.statsJour.quits, satisfaction: GL.sat, argent: GL.money, heures: (GL.time - T_OPEN) / 60, pannes: enPanne(), bacASable: GL.sandbox });
  function objectifs(fin) { if (!OBJ.length || attente) return; ROLE.avancer(GL.obj, OBJ, mesures(), GL.day, fin); }
  function afficher() { if (!o.etat) return;
    o.etat.textContent = 'Jour ' + GL.day + ' · ' + fmt(GL.time) + ' · ' + (METEO_OK ? METEO.nom[GL.wx.type] : 'Beau temps') + (GL.sandbox ? ' · Bac à sable' : ' · ' + Math.round(GL.money).toLocaleString('fr-FR') + ' €') + ' · Satisfaction ' + Math.round(GL.sat) + ' %'; objAff(); }
  function envoyer() { if (!cour || !cour.pret) return;
    try { cour.f.contentWindow.postMessage({ quoi: 'etat', el: cour.el, heure: GL.time, jour: GL.day, wx: Object.assign({}, GL.wx), argent: GL.money, satisfaction: GL.sat, vu: cour.vu }, '*'); } catch (x) { } }
  function recoit(c, d) { // variations envoyées par une attraction ouverte (numérotées par cadre)
    if (!(d.n > c.vu)) return; c.vu = d.n; ajoute(d);
    if (c === cour && d.vitesse >= 0 && d.vitesse <= 10) GL.speed = d.vitesse; afficher();
  }
  // fiche de chaque attraction jamais ouverte : ses données (<el>.data.js facultatif, <el>.js, <el>.game.js facultatif) lues une à une dans un cadre jetable, sans moteur ; ESTIME.fiche
  function fiches(ids) { if (!ESTIME_OK || !o.moteur || !ids.length || dom) return; const id = ids[0], b = 'lieux/' + type + '/' + lieu + '/' + id, f = document.createElement('iframe');
    let fini = false; const suite = () => { if (fini) return; fini = true; removeEventListener('message', ecoute); f.remove(); fiches(ids.slice(1)); };
    const ecoute = ev => { if (ev.source !== f.contentWindow || !ev.data || ev.data.quoi !== 'fiche') return; const E = GL.el[id]; if (!E.p && ev.data.fiche) { E.p = ev.data.fiche; E.etat.prochain = E.p.intervalle / 2; } if (ev.data.kind) E.kind = ev.data.kind; suite(); };
    addEventListener('message', ecoute); setTimeout(suite, 8000);
    f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.dataset.fiche = id;
    f.srcdoc = '<!doctype html><meta charset="utf-8"><script>(function(){var c=function(s,n,opt){var e=document.createElement("script");e.src=s;e.onload=n;e.onerror=opt?n:function(){parent.postMessage({quoi:"fiche",fiche:null},"*");};document.head.appendChild(e);};'
      + 'c(' + JSON.stringify(b + '.data.js') + ',function(){c(' + JSON.stringify(b + '.js') + ',function(){c(' + JSON.stringify(b + '.game.js') + ',function(){c(' + JSON.stringify(o.moteur + 'noyau/estime.js') + ',function(){'
      + 'parent.postMessage({quoi:"fiche",kind:typeof SITE!=="undefined"&&SITE?SITE.kind:"",fiche:ESTIME.fiche(typeof SITE!=="undefined"?SITE:null,typeof OSM!=="undefined"?OSM:null,typeof GAME!=="undefined"?GAME:null)},"*");});},1);});},1);})();<\/script>';
    document.body.appendChild(f); }

  if (o.titre) o.titre.textContent = L.nom;
  if (o.sous) o.sous.textContent = L.elements.length + ' attraction(s)';

  // ── liste (une ligne par attraction : nom, état, partie en cours)
  o.liste.textContent = '';
  const lignes = {}, texte = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  // rôle du joueur dans l'en-tête, panneau des objectifs en tête de la liste
  if (ROLEL && o.etat && o.etat.parentNode) { const r = document.createElement('span'); r.id = 'role'; r.className = 'role'; r.title = 'Votre rôle'; r.textContent = ROLEL.nom; o.etat.after(r); }
  const lObj = {};
  if (OBJ.length) { const g = document.createElement('div'); g.className = 'objectifs'; g.id = 'objectifs'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Objectifs du lieu');
    const h = document.createElement('b'); h.textContent = 'Objectifs du lieu'; g.appendChild(h);
    for (const d of OBJ) { const r = document.createElement('div'); r.className = 'obj'; r.dataset.obj = d.type; r.innerHTML = '<span class="on"></span><span class="ov"></span><span class="barre" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></span><small class="oe"></small>';
      r.querySelector('.on').textContent = d.libelle; g.appendChild(r); lObj[d.type] = r; }
    o.liste.appendChild(g); }
  const nb = v => Math.round(v).toLocaleString('fr-FR');
  function objAff() { for (const d of OBJ) { const r = lObj[d.type], c = GL.obj.r[d.type] || { e: '', ok: 0, ko: 0 }, v = ROLE.mesure(d.type, mesures()), cible = d.valeur;
      texte(r.querySelector('.ov'), (v === null ? '—' : nb(v) + d.unite) + ' sur ' + nb(cible) + d.unite);
      const pr = Math.round(100 * ROLE.progression(d.sens, v, cible)), b = r.querySelector('.barre'); b.setAttribute('aria-valuenow', pr); b.firstChild.style.width = pr + '%';
      r.dataset.etat = c.e || 'cours'; texte(r.querySelector('.oe'), (c.e === 'atteint' ? 'Atteint' : c.e === 'echoue' ? 'Manqué' : 'En cours') + (c.ok + c.ko ? ' · jours : ' + c.ok + ' atteint(s), ' + c.ko + ' manqué(s)' : '')); } }
  // actions du rôle (sous chaque attraction qui n'est pas à l'écran) : elles agissent sur son état estimé, sans valeur à saisir ; sans rôle défini, aucune
  const PALIERS = { debit: [.3, .6, 1, 1.5, 2], vitesse: [.75, 1, 1.25] }, pal = (P, v, s) => { let i = P.reduce((b, x, j) => Math.abs(x - v) < Math.abs(P[b] - v) ? j : b, 0); return P[Math.max(0, Math.min(P.length - 1, i + s))]; };
  const BOUTONS = { ouvrir: [['ouvrir', 'Ouvrir']], debit: [['debit-', 'Débit −'], ['debit+', 'Débit +']], maintenance: [['maintenance', 'Réviser']], securite: [['securite', 'Fermer l\'accès']], reglages: [['vitesse-', 'Vitesse −'], ['vitesse+', 'Vitesse +']] };
  const usé = e => Object.values(e.pannes).some(Boolean) || Object.values(e.usures).some(v => v > 0) || e.trains.some(t => t.panne || t.usure > 0 || t.hs);
  function agir(id, a) { const E = GL.el[id]; if (!ESTIME_OK || !ROLEL || !E || !E.etat || enDetail(id) || attente || !ROLEL.actions.some(k => BOUTONS[k].some(b => b[0] === a))) return false; const e = E.etat;
    if (a === 'ouvrir') e.ouvert = !e.ouvert; else if (a === 'securite') e.fileOuverte = e.fileOuverte === false;
    else if (a === 'debit-' || a === 'debit+') e.affluence = pal(PALIERS.debit, e.affluence, a === 'debit+' ? 1 : -1);
    else if (a === 'vitesse-' || a === 'vitesse+') e.vitesse = pal(PALIERS.vitesse, e.vitesse > 0 ? e.vitesse : 1, a === 'vitesse+' ? 1 : -1);
    else if (a === 'maintenance') { e.pannes = {}; e.usures = {}; for (const t of e.trains) { t.panne = ''; t.usure = 0; t.hs = false; } } // révision complète : coût non modélisé (ESTIMÉ)
    etats(); sauver(); return true; }
  function majActions(id) { const d = lignes[id].nextSibling; if (!d || !d.classList.contains('act')) return; const E = GL.el[id], e = E.etat, plein = enDetail(id) || !ESTIME_OK || !e;
    for (const b of d.querySelectorAll('button')) { const a = b.dataset.act; let t = null, off = plein;
      if (a === 'ouvrir') t = !plein && e.ouvert ? 'Fermer' : 'Ouvrir'; else if (a === 'securite') t = !plein && e.fileOuverte === false ? 'Rouvrir l\'accès' : 'Fermer l\'accès';
      else if (a === 'maintenance') off = plein || !usé(e); else if (a === 'debit-') off = plein || e.affluence <= PALIERS.debit[0] + 1e-9; else if (a === 'debit+') off = plein || e.affluence >= PALIERS.debit[PALIERS.debit.length - 1] - 1e-9;
      else if (a === 'vitesse-') off = plein || e.vitesse <= PALIERS.vitesse[0] + 1e-9; else if (a === 'vitesse+') off = plein || e.vitesse >= PALIERS.vitesse[PALIERS.vitesse.length - 1] - 1e-9;
      if (t) texte(b, t); if (b.disabled !== off) b.disabled = off; } }
  for (const p of points) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'el'; b.dataset.el = p.id; b.onclick = () => ouvrir(p.id);
    const n = document.createElement('b'); n.textContent = p.nom; b.appendChild(n);
    const s = document.createElement('small'); s.className = 'etat'; s.textContent = 'Dans le jeu' + (p.connu ? '' : ' · Position non renseignée'); b.appendChild(s);
    const pc = document.createElement('small'); pc.className = 'prog'; pc.textContent = partie(p.id); b.appendChild(pc);
    o.liste.appendChild(b); lignes[p.id] = b;
    if (ROLEL && ESTIME_OK && !dom) { const d = document.createElement('div'); d.className = 'act'; d.dataset.el = p.id; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Actions : ' + p.nom);
      for (const k of ROLEL.actions) for (const [a, t] of BOUTONS[k]) { const x = document.createElement('button'); x.type = 'button'; x.className = 'ac'; x.dataset.act = a; x.title = ROLE.ACTIONS[k]; x.textContent = t; x.onclick = () => agir(p.id, a); d.appendChild(x); }
      o.liste.appendChild(d); }
  }
  // état de chaque attraction en texte sobre : estimé (ESTIME.libelle), ou ouverte à l'écran
  let sigO = '';
  function etats() { let sg = ''; for (const p of points) { const E = GL.el[p.id], s = lignes[p.id].querySelector('.etat');
    const t = (enDetail(p.id) ? 'Ouverte à l\'écran' : ESTIME_OK && E.p ? ESTIME.libelle(E.etat, E.p) + (ROLEL && ROLEL.actions.includes('reglages') ? ' · vitesse ' + Math.round((E.etat.vitesse > 0 ? E.etat.vitesse : 1) * 100) + ' %' : '') : descr[p.id] || 'Dans le jeu') + (p.connu ? '' : ' · Position non renseignée'); if (s.textContent !== t) s.textContent = t;
      if (ROLEL) majActions(p.id);
      sg += etat(p.id) + (ESTIME_OK && E.p ? Math.floor(ESTIME.attente(E.etat)) : 0) + ','; }
    if (sg !== sigO) { sigO = sg; saleO = true; } if (saleO && R.ok && !naif && !cour) surcouche(); } // surcouche des états : redessinée seulement si un état ou une file a changé, à chaque pas de la page (4 par seconde au plus), jamais pendant qu'une attraction est ouverte (la carte est cachée : le processeur est au jeu)
  // ── carte par niveaux (étape 4 ; fonctions pures dans lieu-carte.js : CARTE). Caméra cam = {x, y, s} : centre en mètres, échelle en pixels par mètre.
  // Deux canevas plus grands que la vue (marge M), déplacés par transformation CSS : un glissement ne redessine rien. COUCHE STATIQUE figée (sol, emprise, grille, plan du lieu s'il existe) :
  // redessinée seulement si la vue sort de la marge, si l'échelle s'écarte de plus de × 1,25 de celle du dessin (comme FIGE_ECHELLE du moteur) ou si le niveau change. SURCOUCHE D'ÉTATS (tracés des
  // circuits au niveau « quartier », symboles, noms, files) : redessinée au plus 4 fois par seconde (pas de la page), sauf quand la vue sort de la marge. Le niveau ne dessine et ne charge que ce qui est dans la vue.
  const naif = q('naif') === '1'; // essai de mesure seulement : tout redessiné à chaque image, sans couche figée
  const plan = typeof PARK !== 'undefined' && PARK && geo(PARK.origin) && (DF || bb || connus.length) ? (DF ? CARTE.planVers(PARK, DXD, DYD) : CARTE.planVers(PARK, (PARK.origin[1] - X0) * kx, (PARK.origin[0] - Y0) * M_LAT)) : null;
  const cvS = document.createElement('canvas'), cvO = document.createElement('canvas'), cS = cvS.getContext('2d'), cO = cvO.getContext('2d');
  cvS.setAttribute('role', 'img'); cvS.setAttribute('aria-label', 'Carte du lieu : ' + L.nom); cvO.setAttribute('aria-hidden', 'true');
  for (const c of [cvS, cvO]) { c.style.cssText = 'position:absolute;display:block;transform-origin:50% 50%;will-change:transform;pointer-events:none'; o.carte.appendChild(c); }
  Object.assign(o.carte.style, { position: 'relative', overflow: 'hidden', touchAction: 'none' });
  const ech = document.createElement('div'), zm = document.createElement('div'); ech.className = 'echelle'; zm.className = 'zoom';
  for (const [t, n, f] of [['+', 'Zoom avant', 1.6], ['−', 'Zoom arrière', 1 / 1.6]]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', n); b.onclick = () => zoomer(f, cw / 2, ch / 2); zm.appendChild(b); }
  o.carte.appendChild(ech); o.carte.appendChild(zm);
  // domaine : bulle d'information (lecture seule) et légende des couleurs (tirées de PISTES, types-osm.js)
  const bulle = document.createElement('div'); bulle.className = 'info'; bulle.setAttribute('role', 'status'); bulle.hidden = true;
  let selPiste = '', selRem = '', survolP = '', choisi = ''; // piste survolée ou choisie, remontée choisie, texte gardé après un clic
  const texteP = f => (f.nom || 'Piste sans nom') + ' — ' + f.st.libelle;
  function majBulle() { const f = survolP && dom.elts.find(x => x.id === survolP && x.k === 'piste'), t = f ? texteP(f) : choisi; if (bulle.textContent !== t) bulle.textContent = t; bulle.hidden = !t; }
  function choisir(piste, rem) { // clic sur une piste ou une remontée ; chaîne vide = rien
    choisi = ''; selRem = rem || ''; selPiste = piste || '';
    if (piste) choisi = texteP(dom.elts.find(x => x.id === piste && x.k === 'piste')); else if (rem) { const r = dom.rem[rem]; choisi = (r.nom || 'Remontée') + ' — Remontée en régime estimé'; }
    majBulle(); saleO = true; planifier(); }
  if (dom) { o.carte.appendChild(bulle); const lg = document.createElement('div'); lg.className = 'legende'; lg.setAttribute('role', 'group'); lg.setAttribute('aria-label', 'Légende des pistes');
    const ligne = (teinte, texte, pointille, fin) => { const r = document.createElement('div'), t = document.createElement('i'); t.style.borderTop = (fin ? 2 : 3) + 'px ' + (pointille ? 'dashed ' : 'solid ') + teinte; r.appendChild(t); r.appendChild(document.createTextNode(texte)); lg.appendChild(r); };
    const sty = d => styleP ? styleP(d) : { teinte: '#8a8f96', pointille: null };
    for (const [d, n] of [['novice', 'Verte'], ['easy', 'Bleue'], ['intermediate', 'Rouge'], ['advanced', 'Noire'], ['freeride', 'Hors-piste']]) { const t = sty(d); ligne(t.teinte, n, t.pointille); }
    ligne('#8a8f96', 'Fond, luge, snowpark', false, true); ligne('#d8d3c3', 'Remontée', false, true); o.carte.appendChild(lg); }
  const cam = { x: (W + E) / 2, y: (S + N) / 2, s: 1 }, R = { x: 0, y: 0, s: 1, niv: '', ok: false }; // R : vue de la dernière image des couches
  let cw = 0, ch = 0, M = 0, sFit = 1, libre = false, saleO = true, survol = '', raf = 0, calme = 0;
  const stats = { statique: 0, surcouche: 0, msStatique: 0, msSurcouche: 0, premier: 0 }, dpr = () => Math.max(1, Math.min(2, window.devicePixelRatio || 1, Math.sqrt(PIXELS / ((cw + 2 * M) * (ch + 2 * M))))), clamp = (v, a, b) => Math.max(a, Math.min(b, v)); // dpr : densité des couches = celle de l'écran, au plus 2, et pas plus de PIXELS pixels par couche (10 Mo)
  const PIXELS = 2.5e6, COUL = { ouverte: '#7f9a5c', fermee: '#8b9298', panne: '#b5683f', suspendue: '#b3a24e', ecran: '#e3c26a', inconnu: '#c9a24a', estime: '#9aa89a' }; // états en teintes sourdes, sans pictogramme
  const etat = id => { const E = GL.el[id]; if (enDetail(id)) return 'ecran'; if (!ESTIME_OK || !E.p || !(E.p.capacite > 0)) return dom && dom.rem[id] ? 'estime' : 'inconnu';
    return ESTIME.bloque(E.etat, E.p) ? 'panne' : !E.etat.ouvert ? 'fermee' : E.etat.suspendu ? 'suspendue' : 'ouverte'; };
  const ecr = p => [cw / 2 + (p.x - cam.x) * cam.s, ch / 2 - (p.y - cam.y) * cam.s]; // position d'un point de la carte dans la vue (pixels)
  const niv = () => dom ? CARTE.niveauDomaine(cam.s) : CARTE.niveau(cam.s);
  function mesure() { const r = o.carte.getBoundingClientRect(), w = Math.max(200, Math.round(r.width)), h = Math.max(160, Math.round(r.height)); if (w === cw && h === ch && cvS.width) return;
    cw = w; ch = h; M = Math.round(clamp(Math.max(cw, ch) * .3, 100, 200)); /* marge des couches : un glissement ne redessine rien tant que la vue reste dans 80 % de la marge */ const pad = 36, d = dpr(); sFit = Math.min((cw - 2 * pad) / (E - W), (ch - 2 * pad) / (N - S));
    for (const c of [cvS, cvO]) { c.width = Math.round((cw + 2 * M) * d); c.height = Math.round((ch + 2 * M) * d); c.style.width = (cw + 2 * M) + 'px'; c.style.height = (ch + 2 * M) + 'px'; c.style.left = c.style.top = -M + 'px'; }
    if (!libre) { cam.s = sFit; cam.x = (W + E) / 2; cam.y = (S + N) / 2; } else borne(); R.ok = false; planifier(); }
  function borne() { cam.s = clamp(cam.s, sFit * .6, Math.max(8, sFit * 2)); const mx = (E - W) * .25, my = (N - S) * .25; cam.x = clamp(cam.x, W - mx, E + mx); cam.y = clamp(cam.y, S - my, N + my); }
  function planifier() { if (!raf) raf = requestAnimationFrame(maj); }
  function poser(k, tx, ty) { const t = k === 1 && !tx && !ty ? 'none' : 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + k.toFixed(4) + ')'; cvS.style.transform = cvO.style.transform = t; }
  function maj() { raf = 0; if (!cw) return; const k = cam.s / R.s, tx = (R.x - cam.x) * cam.s, ty = (cam.y - R.y) * cam.s;
    if (naif || !R.ok || niv() !== R.niv || k > 1.25 || k < .8 || Math.abs(tx) > M * .8 || Math.abs(ty) > M * .8) redessiner();
    else { poser(k, tx, ty); if (Math.abs(k - 1) > .02) { clearTimeout(calme); calme = setTimeout(redessiner, 160); } } // zoom en cours : image agrandie, nette dès que la molette s'arrête
    chargerVue(); if (naif) planifier(); }
  function redessiner() { clearTimeout(calme); R.x = cam.x; R.y = cam.y; R.s = cam.s; R.niv = niv(); R.ok = true; poser(1, 0, 0); statique(); surcouche(); if (!stats.premier) stats.premier = Math.round(performance.now()); }
  // fenêtre de la couche, en mètres
  const fen = () => { const w = (cw / 2 + M) / R.s, h = (ch / 2 + M) / R.s; return [R.x - w, R.y - h, R.x + w, R.y + h]; };
  const MIN_PX = { domaine: 14, secteur: 8, detail: 4 }; // domaine : taille minimale (pixels) d'une piste dessinée
  const ORDRE = ['~inconnue', '~novice', '~easy', '~intermediate', '~advanced', 'inconnue', 'freeride', 'novice', 'easy', 'intermediate', 'advanced']; // discrètes d'abord, puis du plus clair au plus dur
  const LARG = { domaine: 2, secteur: 2.6, detail: 3.6 }; // largeur des pistes (pixels)
  function dessinerDomaine(c, x0, y0, x1, y1, rs, nv) { // couche statique : emprise, pistes (un tracé groupé par teinte), remontées, gares, pylônes ; seul ce qui touche la fenêtre est vu (grille de 500 m)
    const px = 1 / rs, tol = CARTE.tolPow2(rs), minPx = MIN_PX[nv], par = {}, lifts = [], w0 = LARG[nv]; let nP = 0; c.lineJoin = c.lineCap = 'round';
    if (dom.emprise.length) { const p = new Path2D(); for (const a of dom.emprise) { p.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) p.lineTo(a[i], a[i + 1]); p.closePath(); }
      c.strokeStyle = 'rgba(138,150,120,.55)'; c.lineWidth = 1.5 * px; c.setLineDash([8 * px, 6 * px]); c.stroke(p); c.setLineDash([]); }
    dom.grille.chercher(x0, y0, x1, y1, id => { const f = dom.elts[id]; if (f.k === 'rem') { lifts.push(f); return; }
      if (Math.max(f.b[2] - f.b[0], f.b[3] - f.b[1]) * rs < minPx) return; nP++; const g = par[f.st.cle] || (par[f.st.cle] = { st: f.st, p: new Path2D() }), parts = f.s[tol] || (f.s[tol] = f.p.map(a => CARTE.simplifier(a, tol)));
      for (const a of parts) { g.p.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) g.p.lineTo(a[i], a[i + 1]); } });
    for (const k of ORDRE) { const g = par[k]; if (!g) continue; const st = g.st, w = (st.discret ? .55 : st.pointille ? .75 : 1) * w0;
      if (!st.discret && !st.pointille) { c.strokeStyle = st.cle === 'advanced' ? 'rgba(214,210,196,.6)' : 'rgba(18,22,27,.65)'; c.lineWidth = (w + 2) * px; c.stroke(g.p); } // liseré : lisible sur la forêt, la noire sur fond sombre
      c.strokeStyle = st.teinte; c.globalAlpha = st.discret ? .6 : 1; c.lineWidth = w * px; if (st.pointille) c.setLineDash(st.pointille.map(v => v * px)); c.stroke(g.p); c.setLineDash([]); c.globalAlpha = 1; }
    if (lifts.length) { const ligne = new Path2D(), gares = new Path2D(), pyl = new Path2D(), rg = (nv === 'detail' ? 4 : nv === 'secteur' ? 3 : 2.2) * px, rp = 1.6 * px;
      for (const f of lifts) { const parts = f.s[tol] || (f.s[tol] = f.p.map(a => CARTE.simplifier(a, tol))); for (const a of parts) { ligne.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) ligne.lineTo(a[i], a[i + 1]); }
        for (const q of f.g) if (q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1) { gares.moveTo(q[0] + rg, q[1]); gares.arc(q[0], q[1], rg, 0, 7); }
        if (nv === 'detail') for (const q of f.py) if (q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1) pyl.rect(q[0] - rp, q[1] - rp, 2 * rp, 2 * rp); }
      c.strokeStyle = 'rgba(18,22,27,.7)'; c.lineWidth = 3.4 * px; c.stroke(ligne); c.strokeStyle = '#d8d3c3'; c.lineWidth = (nv === 'detail' ? 1.6 : 1.2) * px; c.stroke(ligne);
      c.fillStyle = '#d8d3c3'; c.strokeStyle = 'rgba(18,22,27,.85)'; c.lineWidth = 1.2 * px; c.fill(gares); c.stroke(gares); if (nv === 'detail') { c.fill(pyl); c.stroke(pyl); } }
    stats.dessinees = { pistes: nP, remontees: lifts.length }; }
  const SEUIL = { forest: 3, lawn: 3, plaza: 3, water: 3, rock: 3, bld: 3, canal: 6, roads: 30, paths: 30, steps: 30 }; // taille minimale (pixels) d'un élément du plan au niveau « lieu » ; au niveau « quartier » : 1
  function statique() { const t0 = performance.now(), d = dpr(), Lw = cw + 2 * M, Lh = ch + 2 * M, rs = R.s, [x0, y0, x1, y1] = fen(), lieu = R.niv === 'lieu' || (!!dom && R.niv !== 'detail'), c = cS; // domaine : plan simplifié comme au niveau « lieu » sauf en détail
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#12161b'; c.fillRect(0, 0, cvS.width, cvS.height);
    c.setTransform(d * rs, 0, 0, -d * rs, d * (Lw / 2 - R.x * rs), d * (Lh / 2 + R.y * rs)); // mètres → pixels de la couche
    c.fillStyle = '#2a3326'; c.fillRect(W, S, E - W, N - S);
    if (plan) { c.save(); c.beginPath(); c.rect(W, S, E - W, N - S); c.clip(); const par = {}, e = (lieu ? 4 : rs < 1 ? 1.5 : 1) / rs, fin = rs >= 1.5, // e : écart minimal des points gardés (pixels) ; fin : jonctions et bouts arrondis, seulement de près
         mini = k => (lieu ? SEUIL[k] : 1) / rs;
      plan.grille.chercher(x0, y0, x1, y1, id => { const f = plan.elts[id], b = f.b; if (Math.max(b[2] - b[0], b[3] - b[1]) >= mini(f.k)) (par[f.k] || (par[f.k] = [])).push(f); });
      const chemin = (L, fermer, rect) => { const p = new Path2D(); for (const f of L) { if (rect && lieu) { p.rect(f.b[0], f.b[1], f.b[2] - f.b[0], f.b[3] - f.b[1]); continue; }
        for (const a of f.p) { let lx = a[0], ly = a[1]; p.moveTo(lx, ly); const n = a.length - 2; for (let i = 2; i < n; i += 2) { const x = a[i], y = a[i + 1]; if ((x - lx) * (x - lx) + (y - ly) * (y - ly) < e * e) continue; p.lineTo(x, y); lx = x; ly = y; } p.lineTo(a[n], a[n + 1]); if (fermer) p.closePath(); } } return p; };
      c.lineJoin = fin ? 'round' : 'bevel'; c.lineCap = fin ? 'round' : 'butt'; // zoom large : traits plus simples à rastériser (les tracés de routes et de chemins étaient l'essentiel du coût du dessin)
      for (const [k, col] of [['forest', '#28331f'], ['lawn', '#314029'], ['plaza', '#47473d'], ['rock', '#4d493f'], ['water', '#34495a']]) if (par[k]) { c.fillStyle = col; c.fill(chemin(par[k], true), 'evenodd'); }
      if (par.canal) { c.strokeStyle = '#34495a'; c.lineWidth = Math.max(3, 1.6 / rs); c.stroke(chemin(par.canal, false)); }
      const trait = (k, col, w, px) => { if (!par[k]) return; c.strokeStyle = col; c.lineWidth = Math.max(w, px / rs); c.stroke(chemin(par[k], false)); };
      if (!lieu) trait('roads', '#4b4b47', 7, 2.4); trait('roads', '#6a6a64', 5, lieu ? 1.6 : 1.4); trait('paths', '#7a735c', 2.4, 1); trait('steps', '#8a8470', 2, 1);
      if (par.bld) { c.fillStyle = '#5c574d'; c.strokeStyle = '#3a372f'; c.lineWidth = .8 / rs; const p = chemin(par.bld, true, true); c.fill(p, 'evenodd'); if (fin) c.stroke(p); }
      c.restore(); }
    if (dom) dessinerDomaine(c, x0, y0, x1, y1, rs, R.niv);
    const pas = Math.pow(10, Math.ceil(Math.log10(70 / rs))); // grille : un trait tous les `pas` mètres (puissance de 10), environ 70 à 700 px d'écart
    c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1 / rs; c.beginPath();
    for (let x = Math.max(Math.ceil(x0 / pas), Math.ceil(W / pas)) * pas; x < Math.min(x1, E); x += pas) { c.moveTo(x, Math.max(y0, S)); c.lineTo(x, Math.min(y1, N)); }
    for (let y = Math.max(Math.ceil(y0 / pas), Math.ceil(S / pas)) * pas; y < Math.min(y1, N); y += pas) { c.moveTo(Math.max(x0, W), y); c.lineTo(Math.min(x1, E), y); }
    c.stroke(); c.strokeStyle = '#6b7660'; c.lineWidth = 1 / rs; c.strokeRect(W, S, E - W, N - S);
    stats.statique++; stats.msStatique += performance.now() - t0; echelle(); }
  function echelle() { const m = [10, 20, 50, 100, 200, 500, 1000, 2000].find(v => v * cam.s >= 50) || 2000; ech.style.width = Math.round(m * cam.s) + 'px'; ech.textContent = m >= 1000 ? m / 1000 + ' km' : m + ' m'; }
  // symbole sobre par type de voie (SITE.kind lu dans la fiche de l'attraction) : acier = disque, bois = carré, inversé = losange, bobsleigh = triangle ; type inconnu = disque
  function glyphe(c, kind, x, y, r) { c.beginPath();
    if (kind === 'wood') c.rect(x - r, y - r, 2 * r, 2 * r);
    else if (kind === 'inverted') { c.moveTo(x, y - 1.3 * r); c.lineTo(x + 1.3 * r, y); c.lineTo(x, y + 1.3 * r); c.lineTo(x - 1.3 * r, y); c.closePath(); }
    else if (kind === 'bob' || kind === 'perche') { c.moveTo(x, y - 1.25 * r); c.lineTo(x + 1.15 * r, y + r); c.lineTo(x - 1.15 * r, y + r); c.closePath(); }
    // remontées (catégories de AERIAL_TYPES) : siège = disque, mixte = hexagone, cabine = carré, funiculaire = losange, perche = triangle, corde = triangle inversé, tapis = barre, tyrolienne = losange étroit, autre = disque
    else if (kind === 'cabine') c.rect(x - r, y - r, 2 * r, 2 * r);
    else if (kind === 'funiculaire') { c.moveTo(x, y - 1.3 * r); c.lineTo(x + 1.3 * r, y); c.lineTo(x, y + 1.3 * r); c.lineTo(x - 1.3 * r, y); c.closePath(); }
    else if (kind === 'mixte') { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; i ? c.lineTo(x + 1.15 * r * Math.cos(a), y + 1.15 * r * Math.sin(a)) : c.moveTo(x + 1.15 * r, y); } c.closePath(); }
    else if (kind === 'corde') { c.moveTo(x, y + 1.25 * r); c.lineTo(x + 1.15 * r, y - r); c.lineTo(x - 1.15 * r, y - r); c.closePath(); }
    else if (kind === 'tapis') c.rect(x - 1.5 * r, y - .55 * r, 3 * r, 1.1 * r);
    else if (kind === 'tyrolienne') { c.moveTo(x, y - 1.3 * r); c.lineTo(x + .7 * r, y); c.lineTo(x, y + 1.3 * r); c.lineTo(x - .7 * r, y); c.closePath(); }
    else c.arc(x, y, r, 0, 7); }
  const traces = {}, essais = {}; // traces[id] = {b : boîte (m), m : polyligne simplifiée à 1 m, s : {tolérance : polyligne simplifiée}} ; essais : tracés déjà demandés
  const trace = (t, tol) => t.s[tol] || (t.s[tol] = tol <= 1 ? t.m : CARTE.simplifier(t.m, tol));
  function surcouche() { const t0 = performance.now(), d = dpr(), Lw = cw + 2 * M, Lh = ch + 2 * M, rs = R.s, [x0, y0, x1, y1] = fen(), c = cO, quartier = R.niv === 'quartier';
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cvO.width, cvO.height); c.setTransform(d, 0, 0, d, 0, 0); c.lineJoin = c.lineCap = 'round';
    const lx = X => Lw / 2 + (X - R.x) * rs, ly = Y => Lh / 2 - (Y - R.y) * rs, vus = [];
    for (const p of points) { if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) { const t = traces[p.id]; if (!(quartier && t && CARTE.touche(t.b, x0, y0, x1, y1))) continue; } vus.push(p); }
    if (quartier) { const groupes = {}, tol = Math.pow(2, Math.max(0, Math.ceil(Math.log2(1.2 / rs)))); // tracé simplifié à 1 pixel près (puissance de 2, en mètres)
      for (const p of vus) { const t = traces[p.id]; if (!t || !CARTE.touche(t.b, x0, y0, x1, y1)) continue; const a = trace(t, tol), g = groupes[etat(p.id)] || (groupes[etat(p.id)] = new Path2D());
        g.moveTo(lx(a[0]), ly(a[1])); for (let i = 2; i < a.length; i += 2) g.lineTo(lx(a[i]), ly(a[i + 1])); }
      for (const k in groupes) { c.strokeStyle = COUL[k]; c.globalAlpha = .85; c.lineWidth = 2.6; c.stroke(groupes[k]); } c.globalAlpha = 1; }
    c.font = '13px system-ui,sans-serif'; c.textBaseline = 'middle'; const pris = [];
    const nvD = dom ? R.niv : '', ordre = vus.slice().sort((a, b) => (b.id === survol) - (a.id === survol) || (etat(b.id) === 'ecran') - (etat(a.id) === 'ecran')); // le survolé nomme en premier
    for (const p of vus) { const x = lx(p.x), y = ly(p.y), k = etat(p.id), on = p.id === survol, E_ = GL.el[p.id], r = on ? 7 : quartier ? 6 : 5, ch_ = E_ ? Math.floor(ESTIME_OK && E_.p ? ESTIME.attente(E_.etat) : 0) : 0;
      if (x < -20 || x > Lw + 20 || y < -20 || y > Lh + 20) continue;
      if (ch_ >= 1 && k !== 'ecran') { c.fillStyle = '#bba67a'; c.fillRect(x - 9, y + r + 3, 18, Math.min(8, 1 + ch_ / 8)); } // file : trait d'épaisseur proportionnelle au nombre de visiteurs
      glyphe(c, kindDe(p.id), x, y, r); if (p.connu) { c.fillStyle = COUL[k]; c.fill(); c.strokeStyle = 'rgba(18,22,27,.85)'; c.lineWidth = 1.5; c.stroke(); } else { c.strokeStyle = COUL[k]; c.lineWidth = 2; c.stroke(); } }
    if (dom) { const sp = survolP || selPiste, sel = sp && dom.elts.find(f => f.id === sp && f.k === 'piste'), tl = CARTE.tolPow2(rs); // piste survolée ou choisie : trait clair par-dessus
      if (sel) { const g = new Path2D(); for (const a of sel.s[tl] || (sel.s[tl] = sel.p.map(b => CARTE.simplifier(b, tl)))) { g.moveTo(lx(a[0]), ly(a[1])); for (let i = 2; i < a.length; i += 2) g.lineTo(lx(a[i]), ly(a[i + 1])); }
        c.strokeStyle = 'rgba(238,234,222,.9)'; c.lineWidth = 5; c.stroke(g); c.strokeStyle = sel.st.teinte; c.lineWidth = 3; c.stroke(g); }
      if (selRem && dom.rem[selRem]) { const g = new Path2D(), a = dom.rem[selRem].s[tl] || (dom.rem[selRem].s[tl] = dom.rem[selRem].p.map(b => CARTE.simplifier(b, tl))); for (const b of a) { g.moveTo(lx(b[0]), ly(b[1])); for (let i = 2; i < b.length; i += 2) g.lineTo(lx(b[i]), ly(b[i + 1])); }
        c.strokeStyle = 'rgba(238,234,222,.9)'; c.lineWidth = 3; c.stroke(g); } }
    for (const p of ordre) { const x = lx(p.x), y = ly(p.y), on = p.id === survol || p.id === selRem; if (x < -20 || x > Lw + 20 || y < -20 || y > Lh + 20) continue;
      if (nvD === 'domaine' && !on) continue; // domaine entier : seul le nom de la remontée survolée ou choisie
      if (p.w == null) p.w = c.measureText(p.nom).width; const bx = x + 11, by = y - 10, bw = p.w + 6;
      if (!on && pris.some(q => bx < q[0] + q[2] && bx + bw > q[0] && by < q[1] + 20 && by + 20 > q[1])) continue; pris.push([bx, by, bw]);
      c.fillStyle = 'rgba(18,22,27,.82)'; c.fillRect(bx - 3, by, bw, 20); c.fillStyle = on ? '#fff' : '#e4e0d4'; c.fillText(p.nom, bx, y); }
    if (dom && nvD !== 'domaine') { // noms des pistes (longueur à l'écran minimale : 170 px au niveau « secteur », 90 px en détail) ; les remontées ont déjà pris leur place
      const seuil = nvD === 'detail' ? 90 : 170, cand = []; dom.grille.chercher(x0, y0, x1, y1, id => { const f = dom.elts[id]; if (f.k !== 'piste' || !f.nom || (f.st.discret && nvD === 'secteur')) return;
        const dg = Math.hypot(f.b[2] - f.b[0], f.b[3] - f.b[1]) * rs; if (dg >= seuil) cand.push([dg, f]); });
      cand.sort((a, b) => b[0] - a[0]); c.font = '11.5px system-ui,sans-serif'; let n = 0;
      for (const [, f] of cand) { if (n >= 60) break; let a = f.p[0]; for (const b of f.p) if (b.length > a.length) a = b; const k = (a.length >> 2) * 2, x = lx(a[k]), y = ly(a[k + 1]); if (x < 0 || x > Lw || y < 0 || y > Lh) continue;
        if (f.w == null) f.w = c.measureText(f.nom).width; const bx = x - f.w / 2 - 3, by = y - 8, bw = f.w + 6; if (pris.some(q => bx < q[0] + q[2] && bx + bw > q[0] && by < q[1] + 20 && by + 16 > q[1])) continue; pris.push([bx, by, bw]); n++;
        c.fillStyle = 'rgba(18,22,27,.78)'; c.fillRect(bx, by, bw, 16); c.fillStyle = '#d9dccb'; c.fillText(f.nom, bx + 3, y); } }
    saleO = false; stats.surcouche++; stats.msSurcouche += performance.now() - t0; }
  // attractions lues à la demande : au niveau « quartier » seulement, et seulement celles dont l'origine est dans la vue (+ MARGE_CHARGE) ; une à la fois, tracé gardé en mémoire (quelques centaines d'octets)
  let encours = null;
  function chargerVue() { if (dom || encours || niv() !== 'quartier') return; const hw = cw / 2 / cam.s + CARTE.MARGE_CHARGE, hh = ch / 2 / cam.s + CARTE.MARGE_CHARGE; let best = null, bd = Infinity;
    for (const p of points) { if (!p.connu || essais[p.id] || Math.abs(p.x - cam.x) > hw || Math.abs(p.y - cam.y) > hh) continue; const dd = (p.x - cam.x) * (p.x - cam.x) + (p.y - cam.y) * (p.y - cam.y); if (dd < bd) { bd = dd; best = p; } }
    if (best) chargerTrace(best); }
  function chargerTrace(p) { essais[p.id] = 1; const b = 'lieux/' + type + '/' + lieu + '/' + p.id, f = document.createElement('iframe'); let fini = false; encours = p.id;
    const suite = () => { if (fini) return; fini = true; removeEventListener('message', ecoute); clearTimeout(tm); f.remove(); encours = null; chargerVue(); };
    const ecoute = ev => { if (ev.source !== f.contentWindow || !ev.data || ev.data.quoi !== 'trace') return; const a = ev.data.pts;
      if (Array.isArray(a) && a.length >= 4) { const m = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { m[i] = p.x + a[i]; m[i + 1] = p.y - a[i + 1]; } // mètres locaux (x est, z sud) → carte, depuis l'origine de l'attraction
        const s = CARTE.simplifier(m, 1); traces[p.id] = { b: CARTE.boite(s), m: s, s: {} }; saleO = true; if (R.ok) surcouche(); } suite(); };
    const tm = setTimeout(suite, 8000); addEventListener('message', ecoute);
    f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.dataset.trace = p.id; // tracé de la voie : OSM.cps (x, hauteur, z), lu dans <el>.data.js, ou dans <el>.js si les données y sont
    f.srcdoc = '<!doctype html><meta charset="utf-8"><script>(function(){var c=function(s,n){var e=document.createElement("script");e.src=s;e.onload=n;e.onerror=n;document.head.appendChild(e);};'
      + 'var fin=function(){var a=[],P=typeof OSM!=="undefined"&&OSM&&OSM.cps||[];for(var i=0;i<P.length;i++)a.push(P[i][0],P[i][2]);parent.postMessage({quoi:"trace",pts:a},"*");};'
      + 'c(' + JSON.stringify(b + '.data.js') + ',function(){if(typeof OSM!=="undefined")fin();else c(' + JSON.stringify(b + '.js') + ',fin);});})();<\/script>';
    document.body.appendChild(f); }
  // sous la souris : l'origine d'une attraction à moins de 22 px, sinon (niveau « quartier ») son tracé à moins de 12 px
  const sous = ev => { const r = o.carte.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top; let best = null, bd = 22;
    for (const p of points) { const [a, b] = ecr(p), dd = Math.hypot(a - mx, b - my); if (dd < bd) { bd = dd; best = p; } }
    if (niv() === 'quartier') { const X = cam.x + (mx - cw / 2) / cam.s, Y = cam.y - (my - ch / 2) / cam.s, tol = Math.pow(2, Math.max(0, Math.ceil(Math.log2(1.2 / cam.s)))); bd = Math.min(bd, 12);
      for (const p of points) { const t = traces[p.id]; if (!t || X < t.b[0] - 12 / cam.s || X > t.b[2] + 12 / cam.s || Y < t.b[1] - 12 / cam.s || Y > t.b[3] + 12 / cam.s) continue; const dd = CARTE.distPoly(X, Y, trace(t, tol)) * cam.s; if (dd < bd) { bd = dd; best = p; } } }
    if (dom && !best) { const X = cam.x + (mx - cw / 2) / cam.s, Y = cam.y - (my - ch / 2) / cam.s, h = 12 / cam.s; bd = 12; // trait d'une remontée à moins de 12 px
      dom.grille.chercher(X - h, Y - h, X + h, Y + h, id => { const f = dom.elts[id]; if (f.k !== 'rem') return; const dd = CARTE.distPoly(X, Y, f.p[0]) * cam.s; if (dd < bd) { bd = dd; best = points.find(q => q.id === f.id) || best; } }); }
    return best; };
  const sousPiste = ev => { const r = o.carte.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top, X = cam.x + (mx - cw / 2) / cam.s, Y = cam.y - (my - ch / 2) / cam.s, h = 10 / cam.s; let best = '', bd = 10; // piste à moins de 10 px
    dom.grille.chercher(X - h, Y - h, X + h, Y + h, id => { const f = dom.elts[id]; if (f.k !== 'piste' || Math.max(f.b[2] - f.b[0], f.b[3] - f.b[1]) * cam.s < MIN_PX[niv()]) return; for (const a of f.p) { const dd = CARTE.distPoly(X, Y, a) * cam.s; if (dd < bd) { bd = dd; best = f.id; } } });
    return best; };
  function zoomer(f, mx, my) { const X = cam.x + (mx - cw / 2) / cam.s, Y = cam.y - (my - ch / 2) / cam.s; libre = true; cam.s *= f; borne(); cam.x = X - (mx - cw / 2) / cam.s; cam.y = Y + (my - ch / 2) / cam.s; borne(); planifier(); }
  const doigts = new Map(); let depart = null, bouge = false, ecartDoigts = 0;
  const pos = ev => { const r = o.carte.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  o.carte.addEventListener('pointerdown', ev => { if (ev.target.closest('.zoom')) return; try { o.carte.setPointerCapture(ev.pointerId); } catch (x) { } doigts.set(ev.pointerId, pos(ev));
    if (doigts.size === 1) { depart = pos(ev); bouge = false; } else { bouge = true; const [a, b] = [...doigts.values()]; ecartDoigts = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  o.carte.addEventListener('pointermove', ev => { const q = pos(ev);
    if (!doigts.has(ev.pointerId)) { const p = sous(ev), id = p ? p.id : ''; if (id !== survol) { survol = id; o.carte.style.cursor = id ? 'pointer' : ''; saleO = true; }
      if (dom) { const pi = p ? '' : sousPiste(ev); if (pi !== survolP) { survolP = pi; o.carte.style.cursor = id || pi ? 'pointer' : ''; majBulle(); saleO = true; } }
      return; } // survol : pris en compte au prochain pas de la page (4 par seconde au plus)
    const av = doigts.get(ev.pointerId); doigts.set(ev.pointerId, q);
    if (doigts.size === 1) { if (!bouge && Math.hypot(q[0] - depart[0], q[1] - depart[1]) < 5) return; bouge = true; libre = true; cam.x -= (q[0] - av[0]) / cam.s; cam.y += (q[1] - av[1]) / cam.s; borne(); planifier(); }
    else if (doigts.size === 2) { const [a, b] = [...doigts.values()], e = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecartDoigts > 0 && e > 0) zoomer(e / ecartDoigts, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ecartDoigts = e; } });
  const leve = ev => { if (!doigts.has(ev.pointerId)) return; const clic = doigts.size === 1 && !bouge && ev.type === 'pointerup'; doigts.delete(ev.pointerId); if (clic) { const p = sous(ev); if (p) ouvrir(p.id); else if (dom) { const pi = sousPiste(ev); choisir(pi); } } };
  o.carte.addEventListener('pointerup', leve); o.carte.addEventListener('pointercancel', leve);
  o.carte.addEventListener('wheel', ev => { ev.preventDefault(); const [mx, my] = pos(ev); zoomer(Math.exp(-ev.deltaY * .0016), mx, my); }, { passive: false });
  addEventListener('resize', mesure);
  if (typeof ResizeObserver === 'function') new ResizeObserver(mesure).observe(o.carte);

  // ── cadre : une seule attraction ouverte à la fois, détruit à la fermeture
  // Fermer : la page demande au jeu de se fermer ({quoi:'fermer'}) ; le jeu envoie ses dernières variations, son profil puis 'ferme' ; la page reprend alors l'attraction en régime
  // estimé (ESTIME.reprendre) et détruit le cadre (au plus tard FERME_MS après la demande, avec le dernier profil reçu). Le cadre qui se ferme est masqué tout de suite.
  const FERME_MS = 2000;
  let cour = null; const partants = []; // cour : {el, f, pret, vu, profil} ; partants : cadres qui se ferment
  const enDetail = id => (cour && cour.el === id) || partants.some(c => c.el === id);
  function detruire(c) { const i = partants.indexOf(c); if (i >= 0) partants.splice(i, 1); if (c === cour) cour = null; clearTimeout(c.minuterie);
    const E = GL.el[c.el]; if (ESTIME_OK && E && c.pret && c.profil) { if (!E.p) E.p = {}; ajoute(ESTIME.reprendre(E.etat, E.p, c.profil)); E.profil = c.profil; }
    sauver(); // l'état réel de l'attraction est reversé dans GL : écrit tout de suite
    c.f.src = 'about:blank'; c.f.remove(); if (!cour) { o.cadre.hidden = true; o.cadre.removeAttribute('data-pret'); o.cadre.removeAttribute('data-el'); }
    if (lignes[c.el]) lignes[c.el].querySelector('.prog').textContent = partie(c.el); // la partie a pu avancer
    etats(); afficher(); }
  function fermer() {
    if (!cour) return; const c = cour; cour = null; if (!GL.speed) GL.speed = 1; /* horloge du lieu jamais laissée en pause sans attraction ouverte */
    c.f.style.display = 'none'; o.cadre.hidden = true; o.cadre.removeAttribute('data-pret'); o.cadre.removeAttribute('data-el');
    if (!c.pret) { detruire(c); } else { partants.push(c); c.minuterie = setTimeout(() => detruire(c), FERME_MS); try { c.f.contentWindow.postMessage({ quoi: 'fermer', el: c.el }, '*'); } catch (x) { detruire(c); } }
    if (lignes[c.el]) lignes[c.el].focus();
  }
  function ouvrir(id) {
    const p = points.find(x => x.id === id); if (!p) return;
    if (dom && dom.rem[id]) { choisir('', id); return; } // remontée du domaine : pas encore de cadre jouable (S4), message sobre
    fermer();
    const mo = q('moteur'), f = document.createElement('iframe'); f.title = p.nom; f.setAttribute('allow', 'fullscreen; autoplay');
    f.src = 'jeu.html?type=' + type + '&lieu=' + lieu + '&el=' + encodeURIComponent(id) + '&mode=' + mode + (/^[a-z0-9_.\/-]+$/i.test(mo) ? '&moteur=' + mo : '') /* sans encodage : jeu.html lit ../dossier/ tel quel */ + '&dans=lieu';
    cour = { el: id, f, pret: false, vu: 0, profil: null }; o.cadre.dataset.el = id; o.cadre.hidden = false; o.cadre.appendChild(f); etats(); sauver();
  }
  addEventListener('message', ev => { const d = ev.data; if (!d || typeof d !== 'object') return;
    const c = [cour].concat(partants).find(c => c && ev.source === c.f.contentWindow && d.el === c.el); if (!c) return;
    if (d.quoi === 'pret' && c === cour) { c.pret = true; o.cadre.dataset.pret = '1'; const E = GL.el[c.el];
      if (ESTIME_OK && E && E.etat) try { c.f.contentWindow.postMessage({ quoi: 'etat-attraction', el: c.el, etat: ESTIME.versMoteur(E.etat) }, '*'); } catch (x) { } // état tenu en estimé, repris par le jeu
      envoyer(); }
    else if (d.quoi === 'delta') recoit(c, d);
    else if (d.quoi === 'profil') { c.profil = d; GL.el[c.el].profil = d; }
    else if (d.quoi === 'ferme') { if (c === cour) { cour = null; c.f.style.display = 'none'; } detruire(c); } });
  // ── sauvegarde et reprise (étape 5) : une seule clé pour le lieu ; la partie propre à chaque attraction reste dans sa clé …lieu-<mode> (écrite par le jeu dans le cadre, relue seulement par lui)
  const CLE = 't2z.lieu.' + type + '.' + lieu + '.' + mode, SAUVE_OK = typeof SAUVE !== 'undefined', SAUVE_MS = 5000, ids = L.elements.map(e => e.id);
  let stock = null; try { stock = window.localStorage; stock.getItem(CLE); } catch (x) { stock = null; } // stockage indisponible (navigateur bloqué, mode privé) : jeu sans sauvegarde
  let attente = false, dernier = performance.now();
  const lit = () => { try { return stock ? stock.getItem(CLE) : null; } catch (x) { return null; } };
  const enleve = k => { try { stock.removeItem(k); } catch (x) { } };
  function etatCommun() { // GL tel qu'il serait si l'attraction ouverte se fermait à l'instant : son dernier profil fait foi (copie, GL n'est pas touché)
    const el = {}; for (const id of ids) { const E = GL.el[id], c = [cour].concat(partants).find(c => c && c.el === id); let e = E.etat, p = E.p;
      if (ESTIME_OK && e && c && c.pret && c.profil) { e = JSON.parse(JSON.stringify(e)); p = Object.assign({}, p || {}); ESTIME.reprendre(e, p, c.profil); }
      el[id] = { e, p, k: E.kind }; }
    return { time: GL.time, played: GL.played, day: GL.day, speed: GL.speed, money: GL.money, sat: GL.sat, wx: GL.wx, stats: GL.stats, statsJour: GL.statsJour, obj: GL.obj, ouverte: cour ? cour.el : '', el };
  }
  function sauver() { if (!stock || !SAUVE_OK || attente) return false; dernier = performance.now();
    try { stock.setItem(CLE, SAUVE.ecrire(etatCommun())); return true; } catch (x) { return false; } } // quota plein ou stockage refusé : on réessaiera au prochain pas
  const lue = stock && SAUVE_OK ? (() => { const t = lit(); return t ? SAUVE.lire(t, { ids, horaires: heures, neufEl: () => ESTIME_OK ? ESTIME.neuf() : {}, bilan0, meteo: METEO_OK ? Object.keys(METEO.nom) : null,
    wx0: () => METEO_OK ? METEO.neuve() : { type: 'clear', t: 0, next: 1e6 } }) : null; })() : null;
  function rafraichir() { for (const p of points) lignes[p.id].querySelector('.prog').textContent = partie(p.id); etats(); afficher(); }
  function demarrer() { fiches(ids.filter(id => !GL.el[id].p)); }
  function reprendre() { const r = lue;
    Object.assign(GL, { time: r.time, played: r.played, day: r.day, speed: r.speed, money: r.money, sat: r.sat, wx: r.wx, stats: r.stats, statsJour: r.statsJour });
    for (const id in r.el) { const E = GL.el[id]; if (ESTIME_OK) E.etat = r.el[id].e; E.p = r.el[id].p; if (r.el[id].k) E.kind = r.el[id].k; }
    if (ROLE_OK) GL.obj = ROLE.lire(r.obj); // objectifs du lieu : état conservé (sauvegarde de version 1 : neuf)
    attente = false; t0 = performance.now(); chargee = SAUVE.ecrire(etatCommun()); rafraichir(); if (r.ouverte) ouvrir(r.ouverte); demarrer(); }
  function nouvelle() { enleve(CLE); for (const id of ids) enleve('t2z.save.' + type + '.' + lieu + '.' + id + '.lieu-' + mode); attente = false; t0 = performance.now(); rafraichir(); demarrer(); }
  let chargee = ''; // essais : ce qui a été écrit juste après la reprise (doit être identique à la sauvegarde relue)
  function bandeau() { const b = document.createElement('div'), t = document.createElement('span'); b.className = 'reprise'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Partie enregistrée');
    b.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:20;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 12px;max-width:calc(100% - 24px);padding:10px 14px;background:#1a2027;border:1px solid #3b4753;border-radius:8px;color:#e4e0d4;font:14px/1.3 system-ui,sans-serif';
    t.textContent = 'Partie enregistrée : jour ' + lue.day + ', ' + fmt(lue.time) + (GL.sandbox ? '' : ', ' + Math.round(lue.money).toLocaleString('fr-FR') + ' €') + '.'; b.appendChild(t);
    for (const [n, f] of [['Reprendre', reprendre], ['Nouvelle partie', nouvelle]]) { const x = document.createElement('button'); x.type = 'button'; x.textContent = n; x.dataset.choix = n === 'Reprendre' ? 'reprendre' : 'nouvelle';
      x.style.cssText = 'font:inherit;color:#e4e0d4;background:#27303a;border:1px solid #3b4753;border-radius:7px;padding:6px 12px;cursor:pointer'; x.onclick = () => { b.remove(); f(); }; b.appendChild(x); }
    document.body.appendChild(b); }
  addEventListener('pagehide', sauver); addEventListener('beforeunload', sauver); document.addEventListener('visibilitychange', () => { if (document.hidden) sauver(); });
  setInterval(pasLieu, TICK_MS); afficher(); etats(); mesure();
  if (lue && q('reprise') === 'non') nouvelle(); else if (lue && q('reprise') === 'oui') reprendre(); else if (lue) { attente = true; bandeau(); } else demarrer();
  addEventListener('keydown', e => { if (e.key === 'Escape' && cour) fermer(); });
  const ecranDe = (id, f) => { const r = o.carte.getBoundingClientRect(), a = f(id && points.find(x => x.id === id)); return [r.left + a[0], r.top + a[1]]; };
  return { points, GL, ouvrir, fermer, agir, role: () => ROLEL ? ROLEL.nom : '', objectifsLieu: () => OBJ.map(d => d.type), ouverte: () => cour ? cour.el : '',
    // sauvegarde (essais) : sauver() écrit tout de suite, photo() = ce qui serait écrit, cle, stockage (disponible ?), attend (bandeau affiché), chargee (écrit juste après une reprise)
    sauver, photo: () => SAUVE_OK ? SAUVE.ecrire(etatCommun()) : '', cle: CLE, stockage: () => !!stock, attend: () => attente, chargee: () => chargee,
    // essais : ecran = position d'un point dans la fenêtre ; niveau, vue({sur: id | x, y, s}), traces (attractions lues), stats (redessins, durées), memoire (tas et canevas en octets), ecranTrace (un sommet du tracé)
    domaine: () => dom ? { pistes: dom.elts.filter(f => f.k === 'piste').length, remontees: Object.keys(dom.rem).length, dessinees: stats.dessinees } : null, info: () => bulle.hidden ? '' : bulle.textContent, choisir,
    // essais du domaine : pixel au milieu de la piste (tracé simplifié du niveau courant) dans la couche statique, position écran de ce point, pistes dont la boîte touche la fenêtre de la couche (même seuil de taille)
    pixelPiste: id => { const f = dom.elts.find(x => x.id === id), tl = CARTE.tolPow2(R.s), a = (f.s[tl] || (f.s[tl] = f.p.map(b => CARTE.simplifier(b, tl))))[0], k = (a.length >> 2) * 2, d = dpr(), px = Math.round(((cw + 2 * M) / 2 + (a[k] - R.x) * R.s) * d), py = Math.round(((ch + 2 * M) / 2 - (a[k + 1] - R.y) * R.s) * d);
      return Array.from(cS.getImageData(px, py, 1, 1).data); },
    ecranDom: id => { const f = dom.elts.find(x => x.id === id), a = f.p[0], k = (a.length >> 2) * 2; return ecranDe(null, () => [cw / 2 + (a[k] - cam.x) * cam.s, ch / 2 - (a[k + 1] - cam.y) * cam.s]); },
    attendues: () => { const [x0, y0, x1, y1] = fen(); return dom.elts.filter(f => f.k === 'piste' && CARTE.touche(f.b, x0, y0, x1, y1) && Math.max(f.b[2] - f.b[0], f.b[3] - f.b[1]) * R.s >= MIN_PX[R.niv]).length; },
    ecran: id => ecranDe(id, ecr), niveau: niv, cam, stats, redessiner, traces: () => Object.keys(traces), plan: () => !!plan,
    vue: v => { const p = v.sur && points.find(x => x.id === v.sur); if (p) { cam.x = p.x; cam.y = p.y; } if (v.x != null) cam.x = v.x; if (v.y != null) cam.y = v.y; if (v.s) cam.s = v.s; libre = true; borne(); planifier(); },
    memoire: () => ({ tas: performance.memory ? performance.memory.usedJSHeapSize : null, canevas: (cvS.width * cvS.height + cvO.width * cvO.height) * 4 }),
    ecranTrace: (id, i) => { const t = traces[id], n = t ? t.m.length / 2 : 0; if (!t || i > n - 1) return null; const k = Math.floor(i), f = i - k, k2 = Math.min(k + 1, n - 1), m = t.m, // i fractionnaire : entre deux sommets
      X = m[2 * k] + (m[2 * k2] - m[2 * k]) * f, Y = m[2 * k + 1] + (m[2 * k2 + 1] - m[2 * k + 1]) * f; return ecranDe(id, () => [cw / 2 + (X - cam.x) * cam.s, ch / 2 - (Y - cam.y) * cam.s]); } };
}
