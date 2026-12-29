'use strict';
/* Positions d'un rail mobile dans l'éditeur : partie commune aux deux sections (docs/ref/ux-positions-rail.md), rails portés par l'appareil du garage (editeur.js) et rails
   mobiles du circuit (editeur-rails-mobiles.js). Une position = un nom et un endroit : une ligne par position (champ « Nom » modifiable, où elle met le rail, ses actions).
   Survol : la position sous la souris (ligne de la fenêtre ou carte) ou qui a le focus clavier est surlignée sur la carte ET dans la liste ; rien n'est écrit.
   Clé d'une position : <section>:<appareil>:<rang>. */
window.T2ZPositions = (() => {
  const OR = '#f2c14e', GRIS = '#c9ced8', FOND = '#0b1120', $ = id => document.getElementById(id);
  let liste = null, clavier = null, carte = null; // position survolée dans la fenêtre, au focus clavier, survolée sur la carte
  const ouverte = () => { const m = $('mSel'); return !!m && !m.hidden; };
  const active = () => carte || (ouverte() ? liste || clavier : null);
  const cle = (sec, id, i) => sec + ':' + id + ':' + i;
  // nom par défaut : ce qui est en face s'il est libre, sinon « Position n » (premier numéro libre à partir du rang)
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  function nomDefaut(face, pris, n) { const c = [].concat(face || []).map(t => cap(t).slice(0, 40)).find(t => !pris.includes(t)); if (c) return c;
    while (pris.includes('Position ' + n)) n++; return 'Position ' + n; }
  const nettoie = nm => String(nm || '').trim().slice(0, 40).replace(/[<>"\\\u0000-\u001f]/g, '');
  // ── fenêtre : L = [{nom, ou, ici, fixe, depart}] (ou : où est la position ; fixe : raison qui empêche de la supprimer ; depart : vrai / faux, absent = sans objet) ──
  function html(esc, L, o) {
    const ligne = (q, i) => `<div class="mvrow${i === o.sel ? ' on' : ''}" data-mvrow="${i}" data-pk="${esc(cle(o.sec, o.id, i))}"><label>Nom <input data-mvname="${i}" type="text" maxlength="40" value="${esc(q.nom)}"></label>
      ${q.depart === undefined ? '' : `<button data-mvstart="${i}" aria-pressed="${q.depart}" title="Place du rail au début de la partie">${q.depart ? 'Place de départ' : 'Choisir comme départ'}</button>
      <button data-mvtry="${i}" title="Le rail glisse jusqu'à cette position sur la carte ; rien n'est enregistré">Y envoyer le rail</button>`}
      <button data-mvdel="${i}" class="bad" ${q.fixe ? `disabled title="${esc(q.fixe)}"` : ''}>Supprimer</button><span class="note mvq">${esc(cap(q.ou))}${q.ici ? ' (le rail y est)' : ''}</span></div>`;
    return `${o.fait ? `<div class="row"><span class="note">${esc(o.fait)}</span><button id="${o.idAnnuler}">Annuler</button></div>` : ''}${o.msg ? `<p class="note warn">${esc(o.msg)}</p>` : ''}
      <div class="note"><b>Positions</b> : survoler une ligne montre la position sur la carte. Pour en déplacer une, la glisser sur la carte (tirets).</div>
      ${L.map(ligne).join('')}
      <div class="row"><button id="${o.idAjouter}" class="go" ${L.length >= o.max ? `disabled title="${o.max} positions au plus"` : ''}>Ajouter une position</button></div>`;
  }
  // A = {nommer(i, nom) -> faux si refusé, supprimer(i), depart(i), essayer(i)}
  // nom saisi : écrit à la sortie du champ ; si c'est un clic dans la fenêtre qui la provoque, après ce clic (la liste refaite entre-temps le ferait perdre)
  let bas = false, attente = null; const valide = () => { const f = attente; attente = null; if (f) f(); };
  document.addEventListener('pointerdown', () => { bas = true; }, true);
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { bas = false; setTimeout(valide, 0); }, true);
  function lier(B, A) {
    liste = clavier = null; const t = (q, f) => { for (const el of B.querySelectorAll(q)) f(el); };
    t('[data-mvstart]', el => { el.onclick = () => { valide(); A.depart(+el.dataset.mvstart); }; });
    t('[data-mvtry]', el => { el.onclick = () => { valide(); A.essayer(+el.dataset.mvtry); }; });
    t('[data-mvdel]', el => { el.onclick = () => { valide(); A.supprimer(+el.dataset.mvdel); }; });
    t('[data-mvname]', el => { let av = el.value; const go = () => { const v = el.value, w = av; if (v === w) return; av = v; if (!A.nommer(+el.dataset.mvname, v)) el.value = av = w; };
      el.onchange = () => { if (bas) attente = go; else go(); }; el.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; });
    const R = [...B.querySelectorAll('[data-mvrow]')]; for (const el of R) { const k = el.dataset.pk; if (el.matches(':hover')) liste = k;
      el.onpointerenter = () => { liste = k; }; el.onpointerleave = () => { if (liste === k) liste = null; }; }
    // le focus posé par l'ouverture de la fenêtre ne compte pas : seulement celui que l'utilisateur déplace
    setTimeout(() => { for (const el of R) { const k = el.dataset.pk; el.addEventListener('focusin', () => { clavier = k; });
      el.addEventListener('focusout', () => { if (clavier === k) clavier = null; }); } }, 0);
  }
  /* À l'ouverture de la fenêtre pour un appareil (cle) : elle se pose à côté des rails (X.evite) ; faute de place, la carte glisse, et recule au besoin, pour que toutes les positions
     (pts, m) soient visibles à côté d'elle. Une seule fois par ouverture : ensuite la carte reste où l'utilisateur la met. */
  let degagee = null;
  function degage(X, cle, pts) { X.evite(pts); if (!X.modalOn() || degagee === cle) return; degagee = cle;
    const b = $('mSel').querySelector('.box').getBoundingClientRect(), f = $('fr').getBoundingClientRect(), c = X.E('cam'), k = X.E('({w:VW,h:VH})'), m = 40;
    const e = i => [Math.min(...pts.map(q => q[i])), Math.max(...pts.map(q => q[i]))], [x0, x1] = e(0), [z0, z1] = e(1);
    const px = x => f.left + (x - c.x) * c.s + k.w / 2, py = z => f.top + (z - c.z) * c.s + k.h / 2;
    if (px(x1) < b.left || px(x0) > b.right || py(z1) < b.top || py(z0) > b.bottom) return;
    const g = Math.max(0, b.left - f.left), d = Math.max(0, f.right - b.right), l = Math.max(g, d); if (l < 160) return; // place libre à gauche ou à droite de la fenêtre
    const s = Math.min(c.s, (l - 2 * m) / Math.max(1, x1 - x0), (k.h - 2 * m) / Math.max(1, z1 - z0)), cx = g >= d ? g / 2 : b.right - f.left + d / 2;
    X.E(`cam.g=null;cam.follow=-1;cam.key="";cam.s=${s};cam.x=${(x0 + x1) / 2 - (cx - k.w / 2) / s};cam.z=${(z0 + z1) / 2};0`); }
  // sélection et fenêtre après une modification (k : {sel, open}) : appliquée à chaud, la fenêtre reste en place et le champ garde le focus ; après une reconstruction, elle est rouverte
  // foyer() : élément qui a le focus, à relever avant la modification (le panneau refait la fenêtre)
  function foyer() { const a = document.activeElement; if (!a || !a.closest || !a.closest('#selBox')) return null; if (a.id) return '#' + a.id;
    const k = Object.keys(a.dataset)[0]; return k ? `[data-${k}="${a.dataset[k]}"]` : null; }
  function rendre(X, k) { const m = X.modalOn(), q = k.foyer; X.setSel(k.sel); if (!k.open) return; if (!m) return X.openSel(); X.panelLite(); const el = q && $('selBox').querySelector(q) || $('mSelX'); if (q) el.focus(); }
  function marque() { if (!ouverte()) degagee = null; const a = active(); for (const el of document.querySelectorAll('#mSel [data-mvrow]')) el.classList.toggle('surv', el.dataset.pk === a); }
  // ── carte (L : tracé à l'écran) ──
  function trait(oc, L, larg, sty) { oc.lineCap = 'butt'; oc.setLineDash(sty.dash || []); oc.strokeStyle = sty.col; oc.lineWidth = larg; oc.globalAlpha = sty.a || 1;
    oc.beginPath(); L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1; oc.setLineDash([]); return L; }
  function tag(oc, q, t, col) { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = FOND; oc.strokeText(t, q[0] + 8, q[1] - 6); oc.fillStyle = col; oc.fillText(t, q[0] + 8, q[1] - 6); }
  // nom d'une position : du côté opposé à la fenêtre, pour qu'elle ne le cache pas (dy : ligne en dessous)
  function nomme(oc, L, t, col, dy) { const b = ouverte() && $('mSel').querySelector('.box').getBoundingClientRect(), a = L[0], z = L[L.length - 1], g = a[0] < z[0] ? a : z, d = a[0] < z[0] ? z : a;
    const gauche = b && b.left + b.width / 2 > $('fr').getBoundingClientRect().left + d[0]; oc.font = '600 11px system-ui';
    const q = gauche ? [g[0] - 16 - oc.measureText(t).width, g[1] + 10] : [d[0], d[1] + 10]; tag(oc, [q[0], q[1] + (dy || 0)], t, col); }
  // position en surbrillance : tous les rails du bloc à leur place (LL : un tracé par rail), par-dessus le reste
  function surligne(oc, LL, s, nom) { const w = Math.max(5, 1.3 * s); for (const L of LL) trait(oc, L, w + 5, { col: '#fff', a: .9 }); for (const L of LL) trait(oc, L, w, { col: OR });
    if (LL.length) nomme(oc, LL[LL.length - 1], nom, '#fff'); }
  return { OR, GRIS, cle, active, nomDefaut, nettoie, html, lier, degage, marque, trait, tag, nomme, surligne, foyer, rendre, survolCarte: k => { carte = k || null; }, survolee: () => carte };
})();
