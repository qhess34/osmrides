'use strict';
/* MODÈLE pour un dépôt de jeu (comme tools/jeu/choix.js) : page du lieu générique, étape 1 de docs/ref/lieu-complet.md. À copier dans le dépôt de jeu avec lieu.html.
   Adresse : lieu.html?type=<type>&lieu=<lieu>[&mode=career|sandbox][&moteur=<version ou dossier, transmis tel quel à jeu.html>]
   Lit seulement des DONNÉES : le catalogue lieux/index.js (const TYPES, LIEUX) et, facultatif, lieux/<type>/<lieu>/lieu.js (const LIEU : bbox, origines). Aucun moteur de jeu, aucun <el>.data.js chargé ici.
   Carte du lieu : emprise = LIEU.bbox [ouest, sud, est, nord] (degrés) ; sinon emprise des attractions positionnées + 300 m (ESTIMÉ, comme la page du lieu de l'éditeur) ; sinon un cadre neutre de 1000 x 600 m.
   Position d'une attraction = LIEU.origines[<id>] = [lat, lon] (écrite par l'éditeur) ; sans position : point creux sur une rangée au bas de la carte, « Position non renseignée ».
   Lecture seule : état « Dans le jeu » (plus « Partie en cours » lue dans la sauvegarde du mode : t2z.save.<type>.<lieu>.<el>.<mode>) ; aucune simulation à cette étape.
   Un clic sur une attraction (point ou liste) l'ouvre dans UN SEUL cadre (iframe) plein écran : jeu.html?type=&lieu=&el=&mode=&dans=lieu ; le moteur y affiche « Retour au lieu » et envoie postMessage
   {quoi:'pret'|'ferme', el} à cette page (engine/noyau/demarrage.js). Fermer (bouton du jeu, bouton de la page ou Échap) DÉTRUIT le cadre ; ouvrir une autre attraction détruit d'abord l'ancien.
   Usage : const p = lieuPage({ carte: <div>, liste: <div>, titre: <élément>, sous: <élément>, cadre: <div caché>, retour: 'index.html' }) ; p.ouvrir(id), p.fermer(), p.ouverte() (id ou ''), p.points.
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
  const partie = id => { try { const d = JSON.parse(localStorage.getItem('t2z.save.' + type + '.' + lieu + '.' + id + '.' + mode) || 'null'); return d && d.time != null ? 'Partie en cours — ' + fmt(d.time) : ''; } catch (x) { return ''; } };

  if (o.titre) o.titre.textContent = L.nom;
  if (o.sous) o.sous.textContent = L.elements.length + ' attraction(s)';
  // ── liste (une ligne par attraction : nom, état, partie en cours)
  o.liste.textContent = '';
  const lignes = {};
  for (const p of points) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'el'; b.dataset.el = p.id; b.onclick = () => ouvrir(p.id);
    const n = document.createElement('b'); n.textContent = p.nom; b.appendChild(n);
    const s = document.createElement('small'); s.textContent = 'Dans le jeu' + (p.connu ? '' : ' · Position non renseignée'); b.appendChild(s);
    const pc = document.createElement('small'); pc.className = 'prog'; pc.textContent = partie(p.id); b.appendChild(pc);
    o.liste.appendChild(b); lignes[p.id] = b;
  }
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
  let cour = null;
  function fermer() {
    if (!cour) return; const f = cour.f, id = cour.el; cour = null; f.src = 'about:blank'; f.remove(); o.cadre.hidden = true; o.cadre.removeAttribute('data-pret'); o.cadre.removeAttribute('data-el');
    for (const p of points) lignes[p.id].querySelector('.prog').textContent = partie(p.id); // la partie a pu avancer
    lignes[id].focus();
  }
  function ouvrir(id) {
    const p = points.find(x => x.id === id); if (!p) return; fermer();
    const mo = q('moteur'), f = document.createElement('iframe'); f.title = p.nom; f.setAttribute('allow', 'fullscreen; autoplay');
    f.src = 'jeu.html?type=' + type + '&lieu=' + lieu + '&el=' + encodeURIComponent(id) + '&mode=' + mode + (mo ? '&moteur=' + encodeURIComponent(mo) : '') + '&dans=lieu';
    cour = { el: id, f }; o.cadre.dataset.el = id; o.cadre.hidden = false; o.cadre.appendChild(f);
  }
  addEventListener('message', ev => { if (!cour || ev.source !== cour.f.contentWindow || !ev.data || ev.data.el !== cour.el) return;
    if (ev.data.quoi === 'pret') o.cadre.dataset.pret = '1'; else if (ev.data.quoi === 'ferme') fermer(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && cour) fermer(); });
  return { points, ouvrir, fermer, ouverte: () => cour ? cour.el : '', ecran: id => { const r = cv.getBoundingClientRect(), a = px(points.find(x => x.id === id)); return [r.left + a[0], r.top + a[1]]; } }; // ecran : position d'un point dans la fenêtre (essais)
}
