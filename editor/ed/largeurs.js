'use strict';
/* Largeur des chemins et des escaliers (propriétaire 30/12) : GAME.look.ways[id] = {w (m), est ?}. Mesures et origines : moteur, largeursEd() (engine/noyau/largeurs.js).
   w sans est : largeur saisie ou confirmée (envoyée vers OSM en width) ; est: true : estimation du moteur recopiée, à vérifier (envoyée en est_width, seulement si on la coche). */
const largs = () => { try { return E('largeursEd()') || []; } catch (e) { return []; } };
const fr2 = v => String(R2(v)).replace('.', ',');
// état affiché : [étiquette, classe, à vérifier]
const LARG_ETAT = { editeur: ['modifiée', 't-mod', 0], osm: ['OSM', 't-osm', 0], osm_est: ['estimée (OSM)', 't-est', 1], import: ['estimée à l\'import', 't-est', 1], estimee: ['estimée, enregistrée', 't-est', 1], moteur: ['estimée', 't-est', 1] };
// les largeurs sont posées au chargement du jeu : second jeu préparé derrière l'actuel, puis échange (apercu, rechargement.js)
function largChange(fn) { siteUndo = JSON.stringify(draft()); lookChange(L => { if (!L.ways) L.ways = {}; fn(L.ways); }); reloadPreview(); }
// largeurs réglées déjà dessinées par le jeu affiché (faux tant que le nouveau se prépare)
const largPosees = () => E('largeursReglees(JSON.parse(GM_VU).look)===largeursReglees(GM.look)');
const largPose = (id, w) => largChange(W => { const o = W[id] || (W[id] = {}); o.w = R2(clamp(w, S.LOOK.w[0], S.LOOK.w[1])); delete o.est; });
function largOte(W, id) { const o = W[id]; if (!o) return; delete o.w; delete o.est; if (!Object.keys(o).length) delete W[id]; }
// champ « Largeur » de la fenêtre d'un chemin ou d'un escalier
function largHTML(id) { const a = largs().find(q => q.id === id); if (!a) return '';
  const [nom, cl, averif] = LARG_ETAT[a.src], g = ((GM().look || {}).ways || {})[id] || {}, mod = g.w != null,
    orig = a.osm ? fr2(a.osm) + ' m (OSM)' : a.est ? fr2(a.est) + ' m (est_width d\'OSM)' : a.imp ? fr2(a.imp) + ' m, estimée à l\'import pour ne pas chevaucher un chemin voisin' : 'estimation du moteur' + (a.src === 'moteur' ? ', ' + fr2(a.w) + ' m' : '');
  return `<div class="note"><b>Largeur</b></div><div class="fld${mod ? ' mod' : ''}"><span>Largeur (m) <span class="tag ${cl}">${nom}</span></span><input type="number" data-larg="${esc(id)}" min="${S.LOOK.w[0]}" max="${S.LOOK.w[1]}" step="0.1" value="${R2(a.w)}" aria-label="Largeur en mètres"><span class="orig">ou tirer un bord du chemin sur la carte ; origine : ${esc(orig)}</span><button data-largo="${esc(id)}" ${mod ? '' :
    'disabled'} title="Revenir à la valeur d'origine (OSM si elle existe)">Origine</button></div>`
    + (averif ? `<div class="row"><button data-largc="${esc(id)}" title="Cette largeur est exacte : elle n'est plus marquée estimée">Confirmer cette largeur</button></div>` : '')
    + (largPosees() && Math.abs(a.dessin - a.w) >= .1 ? `<p class="note">Dessinée à ${fr2(a.dessin)} m à cet endroit (place disponible, chemin ou quai voisin).</p>` : ''); }
/* Largeur réglée sur la carte (propriétaire 31/12) : les deux bords du chemin choisi se tirent, l'axe OSM ne bouge pas (l'autre bord suit) ; pas de 0,1 m, Alt : 0,01 m ; appliquée au lâcher. */
let bordC = null; // w : largeur fixée (réglée, OSM), sinon celle qui est dessinée ; mesure du chemin choisi, relue au plus toutes les 300 ms (la couche d'édition est redessinée à chaque image)
function bordSel() { if (!sel || sel.t !== 'file' || sel.all || !sel.w) return null; const t = Date.now();
  if (!bordC || bordC.id !== sel.w || t - bordC.t > 300) { const a = largs().find(q => q.id === sel.w), c = a && E('QWAYS.concat(PONTS,escOsm())').find(q => q.id === sel.w); bordC = { id: sel.w, t, p: c && c.p, w: a && (/^(moteur|estimee|import)$/.test(a.src) ? a.dessin : a.w) }; }
  return bordC.p && bordC.p.length > 1 && bordC.w ? bordC : null; }
const dAxe = (P, p) => { let d = 1e9; for (let i = 1; i < P.length; i++) d = Math.min(d, dSeg(p, P[i - 1], P[i])); return d; };
function bordHit(p) { const c = bordSel(); if (!c) return null; const s = E('cam').s, d = dAxe(c.p, p), e = d - c.w / 2; // prise : 4 px vers l'intérieur (le milieu reste au chemin), 8 px vers l'extérieur
  return e > -Math.min(4 / s, c.w / 4) && e < 8 / s ? { t: 'bord', id: c.id, d0: d, w0: c.w } : null; }
const bordTire = (g, p, libre) => { const c = bordSel(); if (!c) return; const w = clamp(g.w0 + 2 * (dAxe(c.p, p) - g.d0), S.LOOK.w[0], S.LOOK.w[1]); g.w = libre ? R2(w) : R1(w); };
function bordDraw(P) { const c = bordSel(); if (!c) return; const g = drag && drag.t === 'bord' && drag.moved ? drag : null, w = g ? g.w : c.w, A = c.p, n = A.length;
  const N = A.map((q, i) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(n - 1, i + 1)], u = (x, y) => { const l = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1; return [-(y[1] - x[1]) / l, (y[0] - x[0]) / l]; },
    n1 = u(a, i ? q : b), n2 = u(i < n - 1 ? q : a, b), k = Math.max(.5, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [(n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k]; }); // normale aux coudes (onglet borné)
  const B = [1, -1].map(s => A.map((q, i) => P(q[0] + N[i][0] * w / 2 * s, q[1] + N[i][1] * w / 2 * s)));
  if (g) { oc.fillStyle = 'rgba(242,193,78,.28)'; oc.beginPath(); B[0].concat(B[1].slice().reverse()).forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.fill(); }
  for (const L of B) { for (const [col, l] of [['#0b1120', 4], ['#f2c14e', 2]]) { oc.strokeStyle = col; oc.lineWidth = l; oc.beginPath(); L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); }
    const i = (n >> 1) || 1, m = [(L[i - 1][0] + L[i][0]) / 2, (L[i - 1][1] + L[i][1]) / 2]; oc.fillStyle = '#fff'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.fillRect(m[0] - 4.5, m[1] - 4.5, 9, 9); oc.strokeRect(m[0] - 4.5, m[1] - 4.5, 9, 9);
    if (L === B[0]) { const t = fr2(w) + ' m'; oc.font = '600 12px system-ui'; oc.lineWidth = 3; oc.strokeText(t, m[0] + 9, m[1] - 7); oc.fillStyle = '#f2c14e'; oc.fillText(t, m[0] + 9, m[1] - 7); } } }
// fenêtre « Largeurs des chemins » : bilan et recopie des estimations, à la demande seulement
const largAEcrire = L => L.filter(a => a.src === 'moteur' && a.w >= S.LOOK.w[0] && a.w <= S.LOOK.w[1]);
function largsHTML() { const L = largs(), n = s => L.filter(a => a.src === s).length, e = largAEcrire(L).length, V = L.filter(a => a.src === 'estimee');
  return `<div><b>Largeurs des chemins</b></div><p class="note">${L.length} chemins et escaliers : ${n('osm')} avec une largeur OSM, ${n('osm_est')} avec une largeur estimée dans OSM, ${n('editeur')} saisies ou confirmées, ${V.length} estimées et enregistrées, ${n('import')} estimées à l'import (chemin voisin trop proche), ${n('moteur')} estimées par le moteur.</p>
    <div class="row"><button id="bLargSt" class="go" ${e ? '' : 'disabled'}>Enregistrer les largeurs estimées (${e})</button><button id="bLargRe" ${V.length ? '' : 'disabled'}>Retirer les largeurs estimées (${V.length})</button></div>
    <p class="note">Les estimations sont recopiées dans les réglages de l'attraction et restent marquées « estimée » tant que vous ne les avez pas corrigées ou confirmées (clic sur le chemin). Celles de la file s'adaptent à la place disponible : la valeur enregistrée est la largeur médiane, elle ne fixe le dessin qu'une fois confirmée.</p>
    ${V.length ? '<div class="note"><b>À vérifier</b></div><div class="row">' + V.map(a => `<button data-largv="${esc(a.id)}">${a.esc ? 'Escalier' : 'Chemin'} ${esc(a.id)} : ${fr2(a.w)} m</button>`).join('') + '</div>' : ''}`; }
function largBind(B) {
  for (const el of B.querySelectorAll('[data-larg]')) el.onchange = () => { const v = parseFloat(el.value.replace(',', '.')); if (isFinite(v)) largPose(el.dataset.larg, v); else panelLite(); };
  for (const el of B.querySelectorAll('[data-largo]')) el.onclick = () => largChange(W => largOte(W, el.dataset.largo));
  for (const el of B.querySelectorAll('[data-largc]')) el.onclick = () => { const a = largs().find(q => q.id === el.dataset.largc); if (a) largPose(a.id, a.w); };
  for (const el of B.querySelectorAll('[data-largv]')) el.onclick = () => { const a = qways().find(q => q.id === el.dataset.largv), q = a && a.p[a.p.length >> 1]; if (q) ED.objet({ t: 'file', w: a.id }, q[0], q[1]); };
  const s = $('bLargSt'); if (s) s.onclick = () => { const L = largAEcrire(largs()); largChange(W => { for (const a of L) Object.assign(W[a.id] || (W[a.id] = {}), { w: R2(a.w), est: true }); }); };
  const r = $('bLargRe'); if (r) r.onclick = () => largChange(W => { for (const id of Object.keys(W)) if (W[id].est) largOte(W, id); });
}
$('bLarg').onclick = () => { if (!ready) return; sel = { t: 'larg' }; panel(); openSel(); };
