'use strict';
/* Fenêtre modale de la sélection : ouverture, confirmation, placement. */
let mOpen = false, mRet = null;
function modalSync() { const m = $('mSel'); if (!sel) mOpen = false; m.hidden = !mOpen;
  if (mOpen) { const b = $('selBox').querySelector('b'); $('mSelT').textContent = b ? b.textContent : 'Sélection'; mPlace(); } }
function openSel() { if (!sel) return; if (!mOpen) mRet = document.activeElement; mOpen = true; panelLite();
  const f = $('selBox').querySelector('button:not(:disabled),input,select') || $('mSelX'); try { f.focus(); } catch (e) { } }
// Confirmation dans la même fenêtre (écran « Jeu » : retirer une attraction, supprimer ses fichiers) : promesse vraie sur le bouton d'action, fausse sur Annuler, Fermer, Échap
let mAsk = null;
function ask(titre, html, oui) { return new Promise(fin => { closeSel(); mRet = document.activeElement; mOpen = true; mAsk = fin; $('mSelT').textContent = titre;
  $('selBox').innerHTML = '<div class="note">' + html + '</div><div class="row"><button id="askOui" class="bad">' + esc(oui) + '</button><button id="askNon">Annuler</button></div>';
  $('mSel').hidden = false; mPlace(); $('askOui').onclick = () => { mAsk = null; closeSel(); fin(true); }; $('askNon').onclick = closeSel; $('askNon').focus(); }); }
function closeSel() { if (mAsk) { const f = mAsk; mAsk = null; f(false); } if (!mOpen) return; mOpen = false; $('mSel').hidden = true;
  try { if (mRet && mRet.focus && mRet !== document.body) mRet.focus(); } catch (e) { } mRet = null; }
$('mSelX').onclick = closeSel;
// Fenêtre flottante (propriétaire 04/12 : « pouvoir déplacer les modales ») : glissée par sa barre de titre (souris et tactile, pointeurs), gardée dans la fenêtre du navigateur,
// dernière position gardée tant que la page reste ouverte (aucun stockage) ; double-clic sur la barre = recentrée. Hors de la fenêtre, la carte reste cliquable (elle ne ferme plus).
// Objet de la carte à ne pas couvrir (mAvoid, coordonnées de la page : point cliqué, ou étendue donnée par la section, X.evite) : la fenêtre se pose à côté plutôt qu'au centre.
let mPos = null, mAvoid = null;
function mFree(w, h, sd) { const c = { x: (innerWidth - w) / 2, y: (innerHeight - h) / 2 }; if (!mAvoid) return c;
  const A = mAvoid, R = sd.width && sd.left > w + 12 ? sd.left - 6 : innerWidth;
  const C = [c, { x: R - w - 8, y: c.y }, { x: 8, y: c.y }, { x: c.x, y: 56 }, { x: c.x, y: innerHeight - h - 8 }, { x: R - w - 8, y: 56 },
    { x: 8, y: innerHeight - h - 8 }];
  const ov = q => { const x = clamp(q.x, 0, Math.max(0, innerWidth - w)), y = clamp(q.y, 0, Math.max(0, innerHeight - h));
    return Math.max(0, Math.min(x + w, A.r + 12) - Math.max(x, A.l - 12)) * Math.max(0, Math.min(y + h, A.b + 12) - Math.max(y, A.t - 12)); };
  return C.reduce((a, q) => ov(q) < ov(a) ? q : a); }
function mPlace() { const m = $('mSel'), b = m.querySelector('.box'); if (m.hidden || !b) return;
  const w = b.offsetWidth, h = b.offsetHeight,
  sd = $('side').getBoundingClientRect(); // bloc du panneau : posé contre le panneau, à sa gauche (boutons du panneau et centre de la carte dégagés)
  const p = mPos || (blocVu() && sd.width ? { x: sd.left - w - 6, y: sd.top + 6 } : mFree(w, h, sd));
  b.style.left = clamp(p.x, 0, Math.max(0, innerWidth - w)) + 'px'; b.style.top = clamp(p.y, 0, Math.max(0, innerHeight - h)) + 'px'; }
{ const hd = $('mSel').querySelector('.hd'); let mg = null;
  hd.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('button')) return; const r = $('mSel').querySelector('.box').getBoundingClientRect();
    mg = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; try { hd.setPointerCapture(e.pointerId); } catch (x) { } hd.classList.add('drag');
    e.preventDefault(); });
  hd.addEventListener('pointermove', e => { if (!mg || e.pointerId !== mg.id) return; mPos = { x: e.clientX - mg.dx, y: e.clientY - mg.dy }; mPlace();
    const b = $('mSel').querySelector('.box'); mPos = { x: parseFloat(b.style.left), y: parseFloat(b.style.top) }; });
  const fin = e => { if (!mg || e.pointerId !== mg.id) return; mg = null; hd.classList.remove('drag'); };
  hd.addEventListener('pointerup', fin); hd.addEventListener('pointercancel', fin);
  hd.addEventListener('dblclick', e => { if (e.target.closest('button')) return; mPos = null; mPlace(); }); }
window.addEventListener('resize', mPlace);
document.addEventListener('keydown', e => { if (!mOpen) return; if (e.key === 'Escape') { e.preventDefault(); closeSel(); return; }
  if (e.key === 'Tab') { const F = [...$('mSel').querySelectorAll('button:not(:disabled),input,select')]; if (!F.length) return; const a = F[0], z = F[F.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault();
      z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault();
      a.focus(); } else if (!$('mSel').contains(document.activeElement)) { e.preventDefault(); a.focus(); } } });
