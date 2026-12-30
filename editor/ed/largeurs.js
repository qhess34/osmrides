'use strict';
/* Largeur des chemins et des escaliers (propriétaire 30/12) : GAME.look.ways[id] = {w (m), est ?}. Mesures et origines : moteur, largeursEd() (engine/noyau/largeurs.js).
   w sans est : largeur saisie ou confirmée (envoyée vers OSM en width) ; est: true : estimation du moteur recopiée, à vérifier (envoyée en est_width, seulement si on la coche). */
const largs = () => { try { return E('largeursEd()') || []; } catch (e) { return []; } };
const fr2 = v => String(R2(v)).replace('.', ',');
// état affiché : [étiquette, classe, à vérifier]
const LARG_ETAT = { editeur: ['modifiée', 't-mod', 0], osm: ['OSM', 't-osm', 0], osm_est: ['estimée (OSM)', 't-est', 1], estimee: ['estimée, enregistrée', 't-est', 1], moteur: ['estimée', 't-est', 1] };
// les largeurs sont posées au chargement du jeu : reconstruction discrète (apercu)
function largChange(fn) { siteUndo = JSON.stringify(draft()); lookChange(L => { if (!L.ways) L.ways = {}; fn(L.ways); }); reloadPreview(); }
const largPose = (id, w) => largChange(W => { const o = W[id] || (W[id] = {}); o.w = R2(clamp(w, S.LOOK.w[0], S.LOOK.w[1])); delete o.est; });
function largOte(W, id) { const o = W[id]; if (!o) return; delete o.w; delete o.est; if (!Object.keys(o).length) delete W[id]; }
// champ « Largeur » de la fenêtre d'un chemin ou d'un escalier
function largHTML(id) { const a = largs().find(q => q.id === id); if (!a) return '';
  const [nom, cl, averif] = LARG_ETAT[a.src], g = ((GM().look || {}).ways || {})[id] || {}, mod = g.w != null,
    orig = a.osm ? fr2(a.osm) + ' m (OSM)' : a.est ? fr2(a.est) + ' m (est_width d\'OSM)' : 'estimation du moteur' + (a.src === 'moteur' ? ', ' + fr2(a.w) + ' m' : '');
  return `<div class="note"><b>Largeur</b></div><div class="fld${mod ? ' mod' : ''}"><span>Largeur (m) <span class="tag ${cl}">${nom}</span></span><input type="number" data-larg="${esc(id)}" min="${S.LOOK.w[0]}" max="${S.LOOK.w[1]}" step="0.1" value="${R2(a.w)}" aria-label="Largeur en mètres"><span class="orig">origine : ${esc(orig)}</span><button data-largo="${esc(id)}" ${mod ? '' :
    'disabled'} title="Revenir à la valeur d'origine (OSM si elle existe)">Origine</button></div>`
    + (averif ? `<div class="row"><button data-largc="${esc(id)}" title="Cette largeur est exacte : elle n'est plus marquée estimée">Confirmer cette largeur</button></div>` : '')
    + (Math.abs(a.dessin - a.w) >= .1 ? `<p class="note">Dessinée à ${fr2(a.dessin)} m à cet endroit (place disponible, chemin ou quai voisin).</p>` : ''); }
// fenêtre « Largeurs des chemins » : bilan et recopie des estimations, à la demande seulement
const largAEcrire = L => L.filter(a => a.src === 'moteur' && a.w >= S.LOOK.w[0] && a.w <= S.LOOK.w[1]);
function largsHTML() { const L = largs(), n = s => L.filter(a => a.src === s).length, e = largAEcrire(L).length, V = L.filter(a => a.src === 'estimee');
  return `<div><b>Largeurs des chemins</b></div><p class="note">${L.length} chemins et escaliers : ${n('osm')} avec une largeur OSM, ${n('osm_est')} avec une largeur estimée dans OSM, ${n('editeur')} saisies ou confirmées, ${V.length} estimées et enregistrées, ${n('moteur')} estimées par le moteur.</p>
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
