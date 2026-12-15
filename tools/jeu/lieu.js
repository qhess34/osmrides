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
   (t2z.save.<type>.<lieu>.<el>.lieu-<mode>, séparée de la partie « un élément »). GL n'est pas encore enregistré (étape 5) : recharger la page le remet au départ.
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
  const lat0 = bb ? (bb[1] + bb[3]) / 2 : connus.length ? connus.reduce((s, e) => s + OR[e.id][0], 0) / connus.length : 0, kx = Math.cos(lat0 * Math.PI / 180) * 111320;
  // repère de la carte : mètres, x vers l'est, y vers le nord, origine = coin sud-ouest de l'emprise
  let W, S, E, N, X0, Y0; // emprise en mètres, origine géographique (degrés)
  if (bb) { X0 = bb[0]; Y0 = bb[1]; W = 0; S = 0; E = (bb[2] - bb[0]) * kx; N = (bb[3] - bb[1]) * M_LAT; }
  else if (connus.length) { const la = connus.map(e => OR[e.id][0]), lo = connus.map(e => OR[e.id][1]); X0 = Math.min(...lo) - MARGE / kx; Y0 = Math.min(...la) - MARGE / M_LAT;
    W = 0; S = 0; E = (Math.max(...lo) - X0) * kx + MARGE; N = (Math.max(...la) - Y0) * M_LAT + MARGE; }
  else { X0 = 0; Y0 = 0; W = 0; S = 0; E = 1000; N = 600; }
  const nInc = L.elements.length - connus.length; let k = 0;
  const points = L.elements.map(e => { const ll = OR[e.id], ok = geo(ll);
    return { id: e.id, nom: e.nom, connu: ok, x: ok ? (ll[1] - X0) * kx : (E - W) * (++k) / (nInc + 1), y: ok ? (ll[0] - Y0) * M_LAT : (N - S) * .06 }; });
  const fmt = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m) % 60).padStart(2, '0'); // heure de jeu (G.time, en minutes)
  const partie = id => { try { const d = JSON.parse(localStorage.getItem('t2z.save.' + type + '.' + lieu + '.' + id + '.lieu-' + mode) || 'null'); return d && d.time != null ? 'Partie en cours — ' + fmt(d.time) : ''; } catch (x) { return ''; } };

  // ── état commun du lieu (GL)
  const heures = (() => { const h = D.hours || {}, p = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v)); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : NaN; }, a = p(h.open), b = p(h.close);
    return a >= 0 && b <= 1439 && b - a >= 120 ? [a, b] : [600, 1140]; })(); // même règle que horaires() du moteur (engine/noyau/base.js) : défaut 10:00 à 19:00, au moins 2 h
  const [T_OPEN, T_CLOSE] = heures, METEO_OK = typeof METEO !== 'undefined', ESTIME_OK = typeof ESTIME !== 'undefined';
  const bilan0 = () => ({ riders: 0, quits: 0, income: 0, costs: 0, disp: 0, fines: 0, turned: 0 }); // mêmes compteurs que G.stats du moteur
  const GL = { time: T_OPEN, played: 0, day: 1, speed: 1, sandbox: mode === 'sandbox', money: 3000, sat: 75, wx: METEO_OK ? METEO.neuve() : { type: 'clear', t: 0, next: 1e6 }, stats: bilan0(), statsJour: bilan0(), horaires: heures, el: {} };
  // régime estimé (étape 3) : chaque attraction a son état (etat), ses paramètres (p : fiche lue dans ses données, puis profil mesuré en plein détail) et son dernier profil reçu
  for (const e of L.elements) GL.el[e.id] = { etat: ESTIME_OK ? ESTIME.neuf() : null, p: null, profil: null };
  const TICK_MS = 250;
  let t0 = performance.now();
  function ajoute(d) { // variations d'argent, de satisfaction et de bilan (message 'delta' d'une attraction ouverte, ou régime estimé)
    if (isFinite(d.argent)) GL.money += d.argent; if (isFinite(d.satisfaction)) GL.sat = Math.max(0, Math.min(100, GL.sat + d.satisfaction));
    for (const k in d.bilan || {}) if (k in GL.stats && isFinite(d.bilan[k])) { GL.stats[k] += d.bilan[k]; GL.statsJour[k] += d.bilan[k]; } }
  function pasLieu() { // un pas de la page : horloge, météo, attractions estimées, puis état envoyé à l'attraction ouverte
    const now = performance.now(), dt = Math.min(1, (now - t0) / 1000) * GL.speed, m = dt * .5; t0 = now; // dt en secondes de simulation ; plafonné (onglet en arrière-plan)
    GL.time += m; GL.played += m; if (GL.time >= T_CLOSE) { GL.time -= T_CLOSE - T_OPEN; GL.day++; GL.statsJour = bilan0(); }
    if (GL.sandbox || !METEO_OK) { GL.wx.type = 'clear'; GL.wx.next = 1e6; } else METEO.pas(GL.wx, dt);
    if (ESTIME_OK) for (const id in GL.el) { const E = GL.el[id]; if (E.p && !enDetail(id)) ajoute(ESTIME.pas(E.etat, E.p, dt, GL)); } // l'attraction ouverte (ou qui se ferme) n'est pas estimée
    envoyer(); afficher(); etats();
  }
  function afficher() { if (!o.etat) return;
    o.etat.textContent = 'Jour ' + GL.day + ' · ' + fmt(GL.time) + ' · ' + (METEO_OK ? METEO.nom[GL.wx.type] : 'Beau temps') + (GL.sandbox ? ' · Bac à sable' : ' · ' + Math.round(GL.money).toLocaleString('fr-FR') + ' €') + ' · Satisfaction ' + Math.round(GL.sat) + ' %'; }
  function envoyer() { if (!cour || !cour.pret) return;
    try { cour.f.contentWindow.postMessage({ quoi: 'etat', el: cour.el, heure: GL.time, jour: GL.day, wx: Object.assign({}, GL.wx), argent: GL.money, satisfaction: GL.sat, vu: cour.vu }, '*'); } catch (x) { } }
  function recoit(c, d) { // variations envoyées par une attraction ouverte (numérotées par cadre)
    if (!(d.n > c.vu)) return; c.vu = d.n; ajoute(d);
    if (c === cour && d.vitesse >= 0 && d.vitesse <= 10) GL.speed = d.vitesse; afficher();
  }
  // fiche de chaque attraction jamais ouverte : ses données (<el>.data.js facultatif, <el>.js, <el>.game.js facultatif) lues une à une dans un cadre jetable, sans moteur ; ESTIME.fiche
  function fiches(ids) { if (!ESTIME_OK || !o.moteur || !ids.length) return; const id = ids[0], b = 'lieux/' + type + '/' + lieu + '/' + id, f = document.createElement('iframe');
    let fini = false; const suite = () => { if (fini) return; fini = true; removeEventListener('message', ecoute); f.remove(); fiches(ids.slice(1)); };
    const ecoute = ev => { if (ev.source !== f.contentWindow || !ev.data || ev.data.quoi !== 'fiche') return; const E = GL.el[id]; if (!E.p && ev.data.fiche) { E.p = ev.data.fiche; E.etat.prochain = E.p.intervalle / 2; } suite(); };
    addEventListener('message', ecoute); setTimeout(suite, 8000);
    f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.dataset.fiche = id;
    f.srcdoc = '<!doctype html><meta charset="utf-8"><script>(function(){var c=function(s,n,opt){var e=document.createElement("script");e.src=s;e.onload=n;e.onerror=opt?n:function(){parent.postMessage({quoi:"fiche",fiche:null},"*");};document.head.appendChild(e);};'
      + 'c(' + JSON.stringify(b + '.data.js') + ',function(){c(' + JSON.stringify(b + '.js') + ',function(){c(' + JSON.stringify(b + '.game.js') + ',function(){c(' + JSON.stringify(o.moteur + 'noyau/estime.js') + ',function(){'
      + 'parent.postMessage({quoi:"fiche",fiche:ESTIME.fiche(typeof SITE!=="undefined"?SITE:null,typeof OSM!=="undefined"?OSM:null,typeof GAME!=="undefined"?GAME:null)},"*");});},1);});},1);})();<\/script>';
    document.body.appendChild(f); }

  if (o.titre) o.titre.textContent = L.nom;
  if (o.sous) o.sous.textContent = L.elements.length + ' attraction(s)';

  // ── liste (une ligne par attraction : nom, état, partie en cours)
  o.liste.textContent = '';
  const lignes = {};
  for (const p of points) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'el'; b.dataset.el = p.id; b.onclick = () => ouvrir(p.id);
    const n = document.createElement('b'); n.textContent = p.nom; b.appendChild(n);
    const s = document.createElement('small'); s.className = 'etat'; s.textContent = 'Dans le jeu' + (p.connu ? '' : ' · Position non renseignée'); b.appendChild(s);
    const pc = document.createElement('small'); pc.className = 'prog'; pc.textContent = partie(p.id); b.appendChild(pc);
    o.liste.appendChild(b); lignes[p.id] = b;
  }
  // état de chaque attraction en texte sobre : estimé (ESTIME.libelle), ou ouverte à l'écran
  function etats() { for (const p of points) { const E = GL.el[p.id], s = lignes[p.id].querySelector('.etat');
    const t = (enDetail(p.id) ? 'Ouverte à l\'écran' : ESTIME_OK && E.p ? ESTIME.libelle(E.etat, E.p) : 'Dans le jeu') + (p.connu ? '' : ' · Position non renseignée'); if (s.textContent !== t) s.textContent = t; } }
  // ── carte (canevas 2D, redessinée à la demande ; rien d'animé à cette étape)
  const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Carte du lieu : ' + L.nom); o.carte.appendChild(cv);
  const c2 = cv.getContext('2d'); let pm = 1, ox = 0, oy = 0, survol = '', cw = 0, ch = 0;
  const px = p => [ox + (p.x - W) * pm, oy + (N - p.y) * pm];
  const pas = (E - W) / pm > 600 ? 100 : 500; // grille : un trait tous les `pas` mètres, selon la largeur affichée (ESTIMÉ)
  function dessiner() {
    const r = o.carte.getBoundingClientRect(), d = window.devicePixelRatio || 1; cw = Math.max(200, Math.round(r.width)); ch = Math.max(160, Math.round(r.height));
    cv.width = cw * d; cv.height = ch * d; cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; c2.setTransform(d, 0, 0, d, 0, 0);
    const pad = 36; pm = Math.min((cw - 2 * pad) / (E - W), (ch - 2 * pad) / (N - S)); ox = (cw - (E - W) * pm) / 2; oy = (ch - (N - S) * pm) / 2;
    c2.fillStyle = '#12161b'; c2.fillRect(0, 0, cw, ch);
    c2.fillStyle = '#2a3326'; c2.fillRect(ox, oy, (E - W) * pm, (N - S) * pm); // sol : teinte sourde, sans pictogramme
    c2.strokeStyle = 'rgba(255,255,255,.07)'; c2.lineWidth = 1; c2.beginPath();
    for (let x = Math.ceil(W / pas) * pas; x < E; x += pas) { c2.moveTo(ox + (x - W) * pm, oy); c2.lineTo(ox + (x - W) * pm, oy + (N - S) * pm); }
    for (let y = Math.ceil(S / pas) * pas; y < N; y += pas) { c2.moveTo(ox, oy + (N - y) * pm); c2.lineTo(ox + (E - W) * pm, oy + (N - y) * pm); }
    c2.stroke(); c2.strokeStyle = '#6b7660'; c2.strokeRect(ox + .5, oy + .5, (E - W) * pm, (N - S) * pm);
    c2.fillStyle = '#c9c4b6'; c2.fillRect(ox, oy + (N - S) * pm + 10, pas * pm, 3); c2.font = '11px system-ui,sans-serif'; c2.textBaseline = 'top'; c2.fillText(pas + ' m', ox, oy + (N - S) * pm + 15); // échelle
    c2.font = '13px system-ui,sans-serif'; c2.textBaseline = 'middle';
    for (const p of points) { const [x, y] = px(p), on = p.id === survol, w = c2.measureText(p.nom).width;
      c2.beginPath(); c2.arc(x, y, on ? 8 : 6, 0, 7); if (p.connu) { c2.fillStyle = on ? '#e3c26a' : '#c9a24a'; c2.fill(); } else { c2.strokeStyle = '#c9a24a'; c2.lineWidth = 2; c2.stroke(); }
      const lx = Math.min(Math.max(x + 11, 4), cw - w - 10); c2.fillStyle = 'rgba(18,22,27,.82)'; c2.fillRect(lx - 3, y - 10, w + 6, 20); c2.fillStyle = on ? '#fff' : '#e4e0d4'; c2.fillText(p.nom, lx, y); }
  }
  const sous = ev => { const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let best = null, bd = 22 * 22;
    for (const p of points) { const [a, b] = px(p), d = (a - x) * (a - x) + (b - y) * (b - y); if (d < bd) { bd = d; best = p; } } return best; };
  cv.addEventListener('pointermove', ev => { const p = sous(ev), id = p ? p.id : ''; if (id !== survol) { survol = id; cv.style.cursor = id ? 'pointer' : ''; dessiner(); } });
  cv.addEventListener('click', ev => { const p = sous(ev); if (p) ouvrir(p.id); });
  addEventListener('resize', dessiner); dessiner();
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { const r = o.carte.getBoundingClientRect(); if (Math.round(r.width) !== cw || Math.round(r.height) !== ch) dessiner(); }).observe(o.carte);

  // ── cadre : une seule attraction ouverte à la fois, détruit à la fermeture
  // Fermer : la page demande au jeu de se fermer ({quoi:'fermer'}) ; le jeu envoie ses dernières variations, son profil puis 'ferme' ; la page reprend alors l'attraction en régime
  // estimé (ESTIME.reprendre) et détruit le cadre (au plus tard FERME_MS après la demande, avec le dernier profil reçu). Le cadre qui se ferme est masqué tout de suite.
  const FERME_MS = 2000;
  let cour = null; const partants = []; // cour : {el, f, pret, vu, profil} ; partants : cadres qui se ferment
  const enDetail = id => (cour && cour.el === id) || partants.some(c => c.el === id);
  function detruire(c) { const i = partants.indexOf(c); if (i >= 0) partants.splice(i, 1); if (c === cour) cour = null; clearTimeout(c.minuterie);
    const E = GL.el[c.el]; if (ESTIME_OK && E && c.pret && c.profil) { if (!E.p) E.p = {}; ajoute(ESTIME.reprendre(E.etat, E.p, c.profil)); E.profil = c.profil; }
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
    const p = points.find(x => x.id === id); if (!p) return; fermer();
    const mo = q('moteur'), f = document.createElement('iframe'); f.title = p.nom; f.setAttribute('allow', 'fullscreen; autoplay');
    f.src = 'jeu.html?type=' + type + '&lieu=' + lieu + '&el=' + encodeURIComponent(id) + '&mode=' + mode + (/^[a-z0-9_.\/-]+$/i.test(mo) ? '&moteur=' + mo : '') /* sans encodage : jeu.html lit ../dossier/ tel quel */ + '&dans=lieu';
    cour = { el: id, f, pret: false, vu: 0, profil: null }; o.cadre.dataset.el = id; o.cadre.hidden = false; o.cadre.appendChild(f); etats();
  }
  addEventListener('message', ev => { const d = ev.data; if (!d || typeof d !== 'object') return;
    const c = [cour].concat(partants).find(c => c && ev.source === c.f.contentWindow && d.el === c.el); if (!c) return;
    if (d.quoi === 'pret' && c === cour) { c.pret = true; o.cadre.dataset.pret = '1'; const E = GL.el[c.el];
      if (ESTIME_OK && E && E.etat) try { c.f.contentWindow.postMessage({ quoi: 'etat-attraction', el: c.el, etat: ESTIME.versMoteur(E.etat) }, '*'); } catch (x) { } // état tenu en estimé, repris par le jeu
      envoyer(); }
    else if (d.quoi === 'delta') recoit(c, d);
    else if (d.quoi === 'profil') { c.profil = d; GL.el[c.el].profil = d; }
    else if (d.quoi === 'ferme') { if (c === cour) { cour = null; c.f.style.display = 'none'; } detruire(c); } });
  setInterval(pasLieu, TICK_MS); afficher(); etats(); fiches(L.elements.map(e => e.id));
  addEventListener('keydown', e => { if (e.key === 'Escape' && cour) fermer(); });
  return { points, GL, ouvrir, fermer, ouverte: () => cour ? cour.el : '', ecran: id => { const r = cv.getBoundingClientRect(), a = px(points.find(x => x.id === id)); return [r.left + a[0], r.top + a[1]]; } }; // ecran : position d'un point dans la fenêtre (essais)
}
