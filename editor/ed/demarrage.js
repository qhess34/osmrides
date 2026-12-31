'use strict';
/* Aides GAME.site, outils des sections (X, window.ED), chargement des couches et démarrage. */
// ── GAME.site (D9) : aides communes aux sections des couches (noyau, types). Valeur égale à celle de SITE_BASE (origine) : surcharge retirée ; objets vides retirés ; aperçu mis à jour (apercu) ──
const pth = (o, p) => p.reduce((a, k) => a == null ? undefined : a[k], o), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function prune(o) { for (const k of Object.keys(o)) { const v = o[k];
  if (v && typeof v === 'object' && !Array.isArray(v)) { prune(v); if (!Object.keys(v).length) delete o[k]; } } }
function siteChange(fn) { siteUndo = JSON.stringify(draft()); const M = GM(); if (!M.site) M.site = {}; fn(M.site); prune(M.site);
  if (!Object.keys(M.site).length) delete M.site; reloadPreview(); }
function delSite(s, p) { let o = s; for (const k of p.slice(0, -1)) { o = o[k]; if (!o) return; } delete o[p[p.length - 1]]; }
function setSite(p, v) { siteChange(s => { const base = pth(E('SITE_BASE'), p); if (v === '' || (base !== undefined && same(base, v))) return delSite(s, p); let o = s;
  for (const k of p.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; } o[p[p.length - 1]] = v; }); }
let picking = null; // pose sur la carte : le prochain clic sur la carte appelle picking([x, z]) (postes de maintenance…)
// Outils passés aux sections des couches : cadre du jeu, brouillon, panneau, rechargement, sélection
const X = { E: s => E(s), GM: () => GM(), S, $, esc, clamp, R2, api, site: () => site, draft, panel, panelLite, reloadPreview, focus: viser, pth, same, siteChange,
  setSite, delSite, prune: M => { if (M.site) { prune(M.site); if (!Object.keys(M.site).length) delete M.site; } },
  pick: cb => { picking = cb; try { E('cv').style.cursor = 'crosshair'; } catch (e) { } }, getSel: () => sel, setSel: v => { sel = v; }, openSel: () => openSel(),
  closeSel: () => closeSel(), modalOn: () => mOpen, attr: tab => attrOpen(tab), ongletHTML: id => ongletHTML(id), ongletBind: (id, B) => ongletBind(id, B),
  setUndo: v => { siteUndo = v; }, ev: () => lastEv,
  evite: P => { const f = fr.getBoundingClientRect(), Q = (P || []).map(q => toScr(q[0], q[1]));
  mAvoid = Q.length ? { l: f.left + Math.min(...Q.map(q => q[0])), t: f.top + Math.min(...Q.map(q => q[1])), r: f.left + Math.max(...Q.map(q => q[0])),
  b: f.top + Math.max(...Q.map(q => q[1])) } : null; if (mOpen) mPlace(); } };
// Accès pour les tests (tools/editor-test.js) : rien de plus que ce que fait l'interface.
window.ED = { ready: false, secs: () => SECS.map(d => d.id), isReady: () => ready, E: s => E(s),
  toScr: (x, z) => { const f = fr.getBoundingClientRect(), p = toScr(x, z); return [f.left + p[0], f.top + p[1]]; }, gates: () => gates(), rooms: () => rooms(),
  area: () => areaPts(), areaEd: () => areaEd(), viaEnd: () => viaEnd(), snapPx: SNAP_PX, qe: () => qe(), qf: () => qf(), snapped: () => snapped, draft: () => draft(), site: () => site,
  sel: () => sel, adding: () => adding, refresh: () => panel(), modal: () => mOpen, chargements: () => nCharge, hit: (x, z) => hit([x, z]), quais: () => quaiPolys(),
  openSel: () => openSel(), closeSel: () => closeSel(), attr: tab => attrOpen(tab), onglets: () => onglets().map(t => t.id), bloc: id => blocOuvrir(id),
  // fenêtre d'un objet, comme après un clic sur la carte (carte centrée dessus) : 'file', 'quai', 'room' ou une sélection {t, id…}, avec le point à viser
  objet: (s, x, z) => { if (x !== undefined) viser(x, z); const Q = quaiPolys()[0], W = fileWays()[0], r = rooms()[0]; if (s === 'quai' && Q) viser(Q.reduce((a, q) => a + q[0], 0) / Q.length, Q.reduce((a, q) => a + q[1], 0) / Q.length);
    if (s === 'file' && W) { const q = W.p[Math.floor(W.p.length / 2)]; viser(q[0], q[1]); } if (s === 'room' && r) viser(r.x, r.z);
    sel = s === 'file' ? { t: 'file', w: W && W.id, all: true } : typeof s === 'string' ? { t: s } : s; panel(); openSel(); },
  montre: q => { const el = document.querySelector(q), b = el && el.closest('.bloc');
  if (b && !(mOpen && $('selBox').contains(b))) blocOuvrir(b.id); } }; // montre : ouvre le bloc qui contient cet élément s'il est rangé (tests)
window.T2ZEd = { open: id => ouvrir(id), showJeu, ask, api, esc, jeuUrl, modal: () => mOpen,
  // écran « Jeu » (editor/jeu.js) : horaires du lieu écrits (appliqués à chaud au jeu gardé du même lieu) ; fichiers d'une attraction réécrits (réimport : jeu gardé périmé)
  lieuChange: (lid, L) => { const id = site || garde; if (!id || id.split('/').slice(0, 2).join('/') !== lid) return;
    try { E('applyGame(GM,' + JSON.stringify({ lieu: L || {} }) + ')'); } catch (e) { } },
  perime: id => { if (id === garde || id === site) perime = true; } };
// couches du moteur servies par editor/server.js (GET /api/couches) : schéma (sections de GAME) puis panneau, avant l'ouverture d'une attraction
(async () => { let C = []; try { C = await api('/api/couches'); } catch (e) { }
  for (const c of C) for (const f of c.fichiers) await new Promise(ok => { window.T2ZCouche = c.nom; const sc = document.createElement('script'); sc.src = '/engine/' + c.nom + '/' + f;
    sc.onload = sc.onerror = ok; document.head.appendChild(sc); });
  for (const d of SECS) if (d.titre) { const el = document.createElement('section'); el.id = d.id;
    el.innerHTML = '<h2>' + d.titre + '</h2><div id="' + d.box + '"></div>'; $('side').insertBefore(el, $(d.avant) || null); }
    else if (d.bloc && d.box) { const el = document.createElement('div'); el.id = d.id; el.className = 'bloc'; el.innerHTML = '<div id="' + d.box + '"></div>';
      $('blocs').appendChild(el); // bloc « Réglages » ou « Ajouter » (propriétaire 14/12) : un bouton, contenu en fenêtre (15/12)
      const b = document.createElement('button'); b.id = 'bBloc-' + d.id; b.textContent = d.sous || d.titreBouton || d.id; b.onclick = () => blocOuvrir(d.id);
      $(d.bloc === 'ajout' ? 'ajBox' : 'accBox').appendChild(b); }
  for (const d of SECS) if (d.ed) Object.assign(window.ED, d.ed(X));
  TOUTES = SECS.slice(); loadSites(); })();
requestAnimationFrame(draw);
