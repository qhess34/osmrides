'use strict';
/* Application des changements au jeu (à chaud ou reconstruction). */
// ── paramètres de l'attraction (lot 3, D9) : GAME.site = surcharges partielles de SITE (liste blanche, editor/schema.js) ──
// Toute modification passe par reloadPreview() = apercu() (plus bas) : à chaud si le moteur le peut (applyGame), sinon reconstruction discrète ; le brouillon complet (barrières, salle, zone…)
// voyage dans window.name du cadre (`t2z-draft:<JSON>`, lu seulement avec `?editeur=`), donc rien de non enregistré n'est perdu.
let siteUndo = null, rt = 0, keep = null, sideTop = 0, reSel = null, reOpen = false, nCharge = 0, garde = '', perime = false,
  reprise = null; // reSel, reOpen : sélection et fenêtre rendues après une reconstruction
const setName = v => { try { fr.contentWindow.name = v; } catch (e) { } }; // window.name du cadre : survit à la navigation suivante (même origine)
/* ── mise à jour de l'aperçu sans recharger (propriétaire 07/12 : « ne pas rafraîchir la page lors des modifications ») ──
   apercu() : applyGame(GM) du moteur (engine/noyau/applique.js) applique à chaud ce qui a changé dans GAME, sans recréer la partie (trains en place, visiteurs, heure) ; la caméra, le zoom,
   la sélection et la fenêtre ne bougent pas. Une modification qui exige une reconstruction (géométrie : circuit, profil, garage, rails mobiles liés ou séparés, sous-type…) recharge le cadre discrètement
   (reconstruire) : image figée du jeu par-dessus pendant le chargement (pas de flash blanc), état de partie passé au nouveau jeu (t2zSave.garder : trains à leur abscisse s, sinon
   en gare avec avertissement), caméra, zoom, sélection, fenêtre et défilement du panneau gardés. */
function apercu() {
  if (!ready) return reconstruire();
  let r = null; try { r = E("typeof applyGame==='function'?applyGame(GM):null"); } catch (e) { r = null; }
  window.ED.dernier = r ? { chaud: [...r.chaud], reconstruire: [...r.reconstruire] } : null;
  if (r && !r.reconstruire.length) { reprise = null; reSel = null; panel(); return; }
  reconstruire();
}
function reconstruire() {
  try { const c = E('cam'); keep = { x: c.x, z: c.z, s: c.s }; } catch (e) { }
  sideTop = $('side').scrollTop; if (sel && !reSel) reSel = sel; reOpen = mOpen; voile(); ready = false; window.ED.ready = false; sel = null; adding = null;
    clearTimeout(rt);
  rt = setTimeout(() => { setName('t2z-draft:' + JSON.stringify(draft())); try { E('t2zSave.garder()'); } catch (e) { } fr.src = jeuUrl(site); }, 120);
}
const reloadPreview = apercu; // nom gardé (sections des couches : X.reloadPreview)
// image figée du jeu (canevas du cadre) posée sur la scène pendant une reconstruction, retirée une fois le jeu rechargé et recadré
function voile() { voileFin(); try { const c = E('cv'), r = c.getBoundingClientRect(), st = $('stage').getBoundingClientRect(), v = document.createElement('canvas'),
  dpr = window.devicePixelRatio || 1;
  v.id = 'voile'; v.width = Math.round(st.width * dpr); v.height = Math.round(st.height * dpr);
    v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  const g = v.getContext('2d'); g.fillStyle = W.getComputedStyle(W.document.body).backgroundColor || '#0b1120'; g.fillRect(0, 0, v.width, v.height);
    g.drawImage(c, r.left * dpr, r.top * dpr, r.width * dpr, r.height * dpr);
  $('stage').insertBefore(v, ov); } catch (e) { } }
function voileFin() { const v = $('voile'); if (v) requestAnimationFrame(() => requestAnimationFrame(() => v.remove())); }
