'use strict';
/* Application des changements au jeu (à chaud ou reconstruction). */
// ── paramètres de l'attraction (lot 3, D9) : GAME.site = surcharges partielles de SITE (liste blanche, editor/schema.js) ──
// Toute modification passe par reloadPreview() = apercu() (plus bas) : à chaud si le moteur le peut (applyGame), sinon reconstruction discrète ; le brouillon complet (barrières, salle, zone…)
// voyage dans window.name du cadre (`t2z-draft:<JSON>`, lu seulement avec `?editeur=`), donc rien de non enregistré n'est perdu.
let siteUndo = null, rt = 0, sideTop = 0, reSel = null, nCharge = 0, garde = '', perime = false, reprise = null, echec = false; // reSel : sélection donnée après l'application
/* ── mise à jour de l'aperçu sans recharger (propriétaire 07/12 : « ne pas rafraîchir la page lors des modifications » ; 31/12 : « il y a encore des refresh ») ──
   apercu() : applyGame(GM) du moteur (engine/noyau/applique.js) applique à chaud ce qui a changé dans GAME, sans recréer la partie (trains en place, visiteurs, heure) ; la caméra, le zoom,
   la sélection et la fenêtre ne bougent pas. Une modification que le moteur ne sait pas appliquer à chaud (largeur d'un chemin, géométrie, sous-type…) : reconstruire(). Un second jeu est préparé dans un
   cadre caché derrière celui qui est affiché ; l'ancien reste affiché et utilisable (carte, sélection, réglages, enregistrement), puis les cadres sont échangés quand le nouveau a dessiné une image complète
   (voisines et images posées comprises), à la même vue. État de partie passé au nouveau jeu (t2zSave.garder : trains à leur abscisse s, sinon en gare avec avertissement).
   Deux états : ready = un jeu est affiché et réglable ; window.ED.ready = en plus, aucune reconstruction en cours (tests). */
window.__t2zVoisines = null; // attractions voisines déjà lues, reprises par le jeu reconstruit (engine/noyau/voisines.js)
function voisinesVides() { const v = window.__t2zVoisines; if (v) v.boite.remove(); const boite = document.createElement('div'); boite.hidden = true; document.body.appendChild(boite); window.__t2zVoisines = { boite, lues: {} }; }
let neuf = null; // reconstruction en cours : { f (cadre), envoi (brouillon chargé, JSON), t0 }
const abandonner = () => { clearTimeout(rt); rt = 0; if (neuf) { neuf.f.remove(); neuf = null; } calmer(null); };
function apercu() {
  if (!ready) return;
  let r = null; try { r = E("typeof applyGame==='function'?applyGame(GM):null"); } catch (e) { r = null; }
  window.ED.dernier = r ? { chaud: [...r.chaud], reconstruire: [...r.reconstruire] } : null; echec = false;
  if (r && !r.reconstruire.length) { abandonner(); reprise = null; reSel = null; window.ED.ready = true; panel(); return; } // aussi : réglage revenu à ce qui est affiché
  reconstruire();
}
const reloadPreview = apercu; // nom gardé (sections des couches : X.reloadPreview)
function reconstruire() { abandonner(); window.ED.ready = false; if (reSel) { sel = reSel; reSel = null; } etat(); rt = setTimeout(preparer, 60); } // plusieurs changements de suite : un seul jeu préparé
/* Pendant la préparation, l'ancien jeu (simulation figée) ne redessine une carte immobile que toutes les CALME ms : le nouveau se charge plus vite ; carte en mouvement ou geste en cours : à chaque image. */
const CALME = 150;
let calme = null; // { w, img } : jeu calmé et son requestAnimationFrame d'origine
function calmer(w) {
  if (calme) { calme.w.requestAnimationFrame = calme.img; calme = null; } if (!w) return;
  const img = w.requestAnimationFrame, c = w.eval('cam'); let vu = ''; calme = { w, img };
  w.requestAnimationFrame = f => { const k = c.x + ',' + c.z + ',' + c.s, fixe = k === vu && !occupe(); vu = k; return fixe ? w.setTimeout(() => img.call(w, f), CALME) : img.call(w, f); }; }
function preparer() {
  rt = 0; const f = document.createElement('iframe'), n = neuf = { f, envoi: JSON.stringify(draft()), t0: 0 };
  try { E('t2zSave.garder()'); } catch (e) { }
  f.title = 'Jeu'; f.name = 't2z-draft:' + n.envoi; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.src = jeuUrl(site); // window.name : brouillon complet, non enregistré compris
  f.addEventListener('load', () => { if (neuf !== n) return; nCharge++; n.t0 = Date.now(); suivre(n); });
  calmer(W); $('stage').insertBefore(f, fr); // derrière le jeu affiché : dessiné, jamais vu
}
/* Gestes en cours : l'échange attend la fin d'un appui de souris (carte, curseur, fenêtre) et d'une saisie commencée (input sans change), que le panneau refait interromprait. */
let appui = false, saisie = null;
for (const [e, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) window.addEventListener(e, () => { appui = v; }, true);
for (const e of ['pointermove', 'change']) window.addEventListener(e, v => { if (!v.buttons) appui = false; }, true); // relâchement jamais reçu (liste déroulante du système)
document.addEventListener('input', e => { saisie = e.target; }, true);
for (const e of ['change', 'focusout']) document.addEventListener(e, () => { saisie = null; }, true);
const occupe = () => appui || drag || saisie && saisie.isConnected;
function suivre(n) {
  if (neuf !== n) return; const w = n.f.contentWindow, encore = () => setTimeout(() => suivre(n), 30);
  if (!jeuPret(w)) { if (Date.now() - n.t0 < 5000) return encore(); // le jeu ne se charge pas avec ces réglages : l'ancien reste affiché, avec « Annuler la dernière modification »
    abandonner(); echec = true; window.ED.ready = true; panel(); return; }
  if (!n.vu) { n.vu = true; prepareJeu(w); }
  if (occupe()) return encore();
  const d = draft(), j = JSON.stringify(d); // réglages changés entre-temps sur le jeu affiché (barrière, salle, couleurs…) : appliqués à chaud au nouveau, sinon on recommence
  if (j !== n.envoi) { let r = null; try { r = w.applyGame(d); } catch (e) { } if (!r || r.reconstruire.length) return reconstruire(); n.envoi = j; }
  w.eval(copieVue());
  if (!complet(w)) return encore();
  n.images = (n.images || 0) + 1; if (n.images < 3) return w.requestAnimationFrame(() => suivre(n)); // deux images entières à cette vue (couches figées comprises)
  echanger(n);
}
// jeu nouveau complet : autant de voisines que l'ancien en montre (ou plus aucune à venir), images posées chargées
function complet(w) { try { return w.eval('(n=>(VOISINES.fini||VOISINES.length>=n)&&decorList().every(d=>{const i=decorImg(d.src);return i||(DECOR_IMG.get(d.src)||{}).bad;}))')(E('VOISINES.length')); } catch (e) { return true; } }
// caméra (zoom en cours compris) et niveaux affichés du jeu montré, à exécuter dans le nouveau
function copieVue() { const c = JSON.stringify(E('cam')), niv = JSON.stringify([...E('NIVV')]); return `Object.assign(cam,${c});for(const n of ${niv})if(!NIVV.has(n))nivBascule(n);for(const n of [...NIVV])if(!${niv}.includes(n))nivBascule(n);0`; }
function echanger(n) {
  const vieux = fr, foyer = document.activeElement, cle = foyer && foyer !== vieux ? cleChamp(foyer) : null, y = $('side').scrollTop, my = $('mSel').querySelector('.box').scrollTop;
  calmer(null); neuf = null; fr = n.f; vieux.removeAttribute('id'); fr.id = 'fr'; fr.removeAttribute('aria-hidden'); fr.removeAttribute('tabindex');
  vieux.remove(); brancher(); window.ED.ready = true;
  $('side').scrollTop = y; $('mSel').querySelector('.box').scrollTop = my;
  if (foyer === vieux) fr.focus(); else if (cle && document.activeElement !== foyer) { const el = [...document.querySelectorAll(foyer.tagName)].find(e => cleChamp(e) === cle); if (el) el.focus({ preventScroll: true }); }
}
const cleChamp = el => el.id || el.tagName + JSON.stringify(Object.assign({}, el.dataset)) + (el.getAttribute('aria-label') || ''); // même champ dans le panneau refait
