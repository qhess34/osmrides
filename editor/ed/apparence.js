'use strict';
/* Apparence de la file et du quai (GAME.look). */
// ── apparence de la file et du quai (issue #45, D11) : GAME.look = {queue:{col, tex}, plat:{col, tex}, rail, gate} ; le moteur relit GAME.look à chaque image
// (engine/render.js look()) : appliqué à chaud, sans recharger le cadre. Clé absente = rendu d'origine (TEX.stone, PLAT_COL, garde-corps métal, portillons vert / rouge).
const TEXN = { concrete: 'béton', asphalt: 'asphalte', sand: 'sable stabilisé', pavers: 'pavés', deck: 'platelage bois', metal: 'tôle métallique', galva: 'caillebotis galvanisé' },
  RAILN = { metal: 'métal', wood: 'bois', stone: 'pierre (muret)' };
function lookChange(fn) { const M = GM(); if (!M.look || typeof M.look !== 'object') M.look = {}; fn(M.look); const L = M.look;
  for (const k of ['queue', 'plat']) if (L[k] && !Object.keys(L[k]).length) delete L[k];
  if (L.ways) { for (const id of Object.keys(L.ways)) if (!Object.keys(L.ways[id]).length) delete L.ways[id]; if (!Object.keys(L.ways).length) delete L.ways; }
  if (!Object.keys(L).length) delete M.look; panel(); }
// Sol par chemin (issue #45, 23/11 ; tout chemin depuis le 18/12) : GAME.look.ways = {"w123": {tex, col, w, est}} (w, est : largeur, editor/ed/largeurs.js) ; chemin cliqué sur la carte (fenêtre « Chemin »), « Tous les chemins de la file » au choix (issue #55).
// qways : tout chemin dessiné d'OSM (moteur : QWAYS, tags lus dans OSM, jamais OSM.attrs) ; fileWays : ceux de la file (topologie de l'import) ; pickWay : chemin sous le point {id, rk}
// escs : escaliers d'OSM (moteur : escOsm), réglés comme les chemins dans GAME.look.ways
const escs = () => { try { return E('escOsm()') || []; } catch (e) { return []; } };
const qways = () => { try { return (E('QWAYS.concat(PONTS)') || []).concat(escs()); } catch (e) { return []; } }, fileWays = () => qways().filter(a => a.q);
function pickWay(p, t) { try { return E('cheminA(' + p[0] + ',' + p[1] + ',' + t + ')'); } catch (e) { return null; } }
// Origine des réglages (issue #46, D12) : valeur lue dans OSM (engine/render.js OSML, depuis OSM.attrs) ou valeur du jeu ; étiquette « OSM » (valeur d'OSM, GAME absent ou identique) ou « modifié » (GAME écarte de OSM ou règle une valeur sans équivalent lu).
/* Fenêtres « Allée de file » et « Quai » (propriétaire 08/12 : « passer le max d'éléments du menu de droite en modales ») : clic sur une allée de la file ou sur le quai = fenêtre modale commune ;
   réglages par listes bornées (aucune valeur à saisir : textures du moteur, teintes sourdes), « Origine » par ligne, appliqués à chaud (le moteur relit GAME.look à chaque image).
   Toit de la gare : plus réglé ici, lu dans OSM (roof:colour, roof:material ; un GAME.look.roof déjà écrit reste lu par le moteur). */
// teintes : des noms de couleurs seulement, jamais de matière, tous différents (propriétaire 30/12 : « clarifier les couleurs des chemins vs textures ») ; les valeurs déjà enregistrées restent reconnues
const COLN = { '#c4c0b6': 'gris très clair', '#bdb8ad': 'gris clair chaud', '#b8b2a6': 'gris beige', '#a39d92': 'gris chaud', '#6f7175': 'gris moyen', '#5f6166': 'gris foncé', '#4d525a': 'gris bleu foncé',
  '#c6b48f': 'beige', '#8f8577': 'gris brun', '#8a6c4c': 'brun clair', '#7a5c40': 'brun', '#6b4a32': 'brun foncé', '#6e5a3a': 'ocre sombre', '#3c5a78': 'bleu sourd', '#2c4f8c': 'bleu soutenu',
  '#4f6b4a': 'vert sourd', '#8a3b32': 'rouge sourd', '#9a2d28': 'rouge soutenu', '#cfd3da': 'gris bleu clair', '#7a7f87': 'gris bleu', '#f2c14e': 'jaune' };
const palette = () => { const o = Object.assign({}, COLN); for (const c of (S.TPAL || [])) if (!o[c[1]]) o[c[1]] = c[0].toLowerCase(); return o; };
const badgeL = (g, o) => g != null ? (o != null && g === o ? '<span class="tag t-osm">OSM</span>' : '<span class="tag t-mod">modifié</span>') :
  o != null ? '<span class="tag t-osm">OSM</span>' : '';
const fldL = (key, label, ctl, orig, mod, g, o) => `<div class="fld${mod ? ' mod' : ''}"><span>${label} ${badgeL(g,
  o)}</span>${ctl}<span class="orig">origine : ${esc(orig)}</span><button data-lrev="${key}" ${mod ? '' :
  'disabled'} title="Revenir à la valeur d'origine (OSM si elle existe)">Origine</button></div>`;
const texSel = (key, cur, first) => `<select data-l="${key}"><option value=""${cur ? '' :
  ' selected'}>${esc(first)}</option>${S.LOOK.tex.map(t => `<option value="${t}"${t === cur ? ' selected' : ''}>${TEXN[t]}</option>`).join('')}</select>`;
const colSel = (key, cur, first, h) => { const P = palette(); // h : couleur dessinée, montrée à côté de la liste
  return `<span class="ech"><i ${h ? `style="background:${esc(h)}"` : 'hidden'}></i><select data-l="${key}"><option value=""${cur ? '' :
  ' selected'}>${esc(first)}</option>${Object.keys(P).map(c => `<option value="${c}"${c === cur ? ' selected' : ''}>${esc(P[c])}</option>`).join('')}${cur && !P[cur] ?
  `<option value="${esc(cur)}" selected>autre ${esc(cur)}</option>` : ''}</select></span>`; };
/* Sol d'un chemin, d'un escalier, de toute la file ou du quai : même code. « Matière » (surface) d'abord, « Teinte » (colour) facultative, puis ce qui est réellement dessiné et d'où cela vient
   (moteur : solEtat, engine/noyau/decor-apparence.js). */
const solEtat = (id, sans) => E('solEtat(' + JSON.stringify(id) + ',' + !!sans + ')'), SOL_SRC = { osm: ' (OSM)', editeur: ' (modifiée)', file: ' (commune à la file)' };
const matNom = e => (e.m === 'lisse' ? 'béton lissé' : e.m === 'voie' ? 'sol habituel de ce type de voie' : e.m === 'neutre' ? 'gris neutre' : e.m ? TEXN[e.m] : 'surface=' + e.s)
  + (SOL_SRC[e.src] || (e.m === 'neutre' ? ' (ESTIMÉ : surface=' + e.s + ' inconnue)' : e.s ? ' (ESTIMÉ)' : ' (ESTIMÉ sans surface)'));
const teinteNom = e => e.c ? (palette()[e.c.toLowerCase()] || e.c) + (SOL_SRC[e.csrc] || '') : null;
const solTxt = e => matNom(e) + ', ' + (e.c ? 'teinte ' + teinteNom(e) : 'teinte de la matière');
// cle : chemin dans GAME.look ; id : objet du moteur ; g : réglage {tex, col} ; o : valeurs d'OSM ; x : « Tous » {mt, mc : réglé, dt, dc : valeurs différentes, txt : ce qui est dessiné}
function solHTML(cle, id, g, o, x) { x = x || { mt: !!g.tex, mc: !!g.col }; const e = solEtat(id), e0 = solEtat(id, true), mat = matNom(e0), tei = teinteNom(e0) || 'celle de la matière';
  return fldL(cle + '.tex', 'Matière', texSel(cle + '.tex', g.tex, x.dt ? 'valeurs différentes' : mat), mat, x.mt, g.tex, o.tex)
    + fldL(cle + '.col', 'Teinte', colSel(cle + '.col', g.col, x.dc ? 'valeurs différentes' : tei, x.dt || x.dc ? null : e.h), tei, x.mc, g.col, o.col)
    + `<p class="note" data-sol="${esc(id)}">Dessiné : ${esc(x.txt || solTxt(e))}.</p>`; }
// chemin (sel.w : chemin OSM cliqué, n'importe lequel ; sel.all : tous les chemins de la file) : ses tags lus dans OSM, son sol corrigé ; chemin de la file : aussi garde-corps et barrières de file
function fileHTML(s) {
  const L = GM().look || {}, O = E('OSML') || {}, w0 = qways().find(a => a.id === s.w), WS = fileWays(), all = s.all || !w0, q = L.queue || {}, oq = O.queue || {},
    ow = O.ways || {}, h = [], t0 = (w0 && w0.t) || {}, Nom = w0 && w0.esc ? 'Escalier' : w0 && w0.pont ? 'Passerelle' : 'Chemin';
  h.push(`<div><b>${w0 ? Nom + ' ' + esc(w0.id) : 'File d\'attente'}</b>${w0 ?
    ` <span class="tag">${esc('highway=' + w0.k)} · ${Math.round(w0.l)} m · ${esc(t0.surface ? 'surface=' + t0.surface : 'sans surface')}${t0.width ? ' · width=' + esc(t0.width) : ''}${w0.rk > 0 ? ' · rang ' + w0.rk : ''}${w0.q ? ' · file' : ''}</span>` : ''}</div>`);
  if (w0 && w0.q) h.push(`<div class="row" role="group" aria-label="Chemins réglés"><button data-lall="0" aria-pressed="${!all}">${w0.esc ? 'Cet escalier' : 'Ce chemin'}</button><button data-lall="1" aria-pressed="${all}">Tous les chemins de la file</button></div>`);
  if (!all) h.push(largHTML(w0.id)); if (!all && w0.pont) return h.join(''); // passerelle : sol du tablier non réglable
  h.push(`<div class="note"><b>${w0 && !all ? (w0.esc ? 'Sol de l\'escalier' : 'Sol du chemin') : 'Sol de la file'}</b></div>`);
  if (all) { // « Tous » : valeur commune écrite sur chaque chemin (renvoyable vers OSM) et sur look.queue (prolongement, raccords)
    const vAll = k => { const v = WS.map(a => ((L.ways || {})[a.id] || {})[k] || q[k]); // sans réglage propre : celui de la file (comme le moteur)
      return !WS.length ? q[k] : v.every(x => x === v[0]) ? v[0] : undefined; },
      at = vAll('tex'), ac = vAll('col'), mt = !!q.tex || WS.some(a => ((L.ways || {})[a.id] || {}).tex), mc = !!q.col || WS.some(a => ((L.ways || {})[a.id] || {}).col);
    const D = [...new Set(WS.map(a => solTxt(solEtat(a.id))))];
    h.push(solHTML('ways.*', 'queue', { tex: at, col: ac }, oq, { mt, mc, dt: at === undefined && mt, dc: ac === undefined && mc, txt: D.length > 1 ? 'sols différents d\'un chemin à l\'autre' : D[0] }));
    h.push(`<p class="note">${WS.length ? 'Appliqué aux ' + WS.length + ' chemins et escaliers de la file, au prolongement de l\'entrée et aux raccords du quai.' :
      'Prolongement de l\'entrée et raccords du quai.'}</p>`); }
  else { const w = (L.ways || {})[w0.id] || {}, o = ow[w0.id] || {};
    h.push(solHTML('ways.' + w0.id, w0.id, w, o));
    h.push(`<p class="note">${w0.esc ? 'Cet escalier' : 'Ce chemin'} seulement${w0.q || w0.esc ? ' ; renvoyé vers OSM sur ce way (surface, colour)' :
      ' ; réglage du jeu (matière et teinte ne sont renvoyées vers OSM que pour les chemins de la file)'}.</p>`);
    if (!w0.q) return h.join(''); }
  const rdef = O.rail || 'metal';
  h.push('<div class="note"><b>Garde-corps et barrières de file</b></div>',
    fldL('rail', 'Matériau', `<select data-l="rail">${S.LOOK.rail.map(r => `<option value="${r}"${r === (L.rail || rdef) ? ' selected' :
    ''}>${RAILN[r]}</option>`).join('')}</select>`, O.rail ? RAILN[O.rail] + ' (OSM)' : 'métal', !!L.rail, L.rail, O.rail),
    fldL('railCol', 'Teinte', colSel('railCol', L.railCol, O.railCol ? 'couleur OSM' : 'teinte du matériau', E('LK.rail.c')), O.railCol ? O.railCol + ' (OSM)' : 'teinte du matériau', !!L.railCol, L.railCol, O.railCol));
  h.push('<p class="note">Toute la file ; les barrières pivotantes prennent ce matériau (pierre : vantail en fer entre piliers de pierre). Appliqué tout de suite dans le jeu ; teintes ESTIMÉES. « OSM » : valeur lue dans OpenStreetMap ; « modifié » : renvoyable par « Envoyer vers OSM ».</p>');
  return h.join('');
}
// quai : sol, portillons, zone d'attente et travées (leurs fenêtres)
function quaiHTML() {
  const L = GM().look || {}, O = E('OSML') || {}, p = L.plat || {}, op = O.plat || {}, h = [];
  h.push(`<div><b>Quai</b> ${areaEd() ? '<span class="tag t-ovr">zone d\'attente éditée</span>' : ''}</div>`, '<div class="note"><b>Sol des quais</b></div>');
  h.push(solHTML('plat', 'plat', p, op));
  h.push('<div class="note"><b>Portillons du quai</b></div>',
    fldL('gate', 'Teinte', colSel('gate', L.gate, 'vert ouvert / rouge fermé', L.gate), 'vert ouvert / rouge fermé', !!L.gate, L.gate, null));
  h.push(`<div class="note"><b>Zone d'attente du quai</b> : ${areaEd() ? 'éditée, ' + GM().boardAreas[0].pts.length + ' sommets' :
    'calculée (tirets jaunes)'}. Les visiteurs y attendent derrière les portillons ; elle se règle sur la carte (sommets à glisser).</div>`);
  h.push(`<div class="row"><button id="bQArea">Zone d'attente du quai</button>${secOf('depth') ? '<button id="bQDepth">Travées d\'attente</button>' : ''}<button id="bQAreaAuto" ${areaEd() ? '' :
    'disabled'}>Revenir au calcul auto</button>${onglets().some(t => t.id === 'gare') ? '<button id="bQGare">Réglages de la gare</button>' : ''}</div>`);
  h.push('<p class="note">Appliqué tout de suite dans le jeu. Portillons de couleur réglée : leur état se lit à l\'angle du vantail et au voyant du poteau. Toit de la gare : lu dans OSM (<code>roof:colour</code>, <code>roof:material</code> du bâtiment), il se corrige dans OSM.</p>');
  h.push(ongletHTML('quai')); // réglages du quai déclarés par les couches (côté du quai d'embarquement, déplacé du panneau le 14/12)
  return h.join('');
}
function bindLook(B) {
  const s = sel, allW = p => p[0] === 'ways' && p[1] === '*' ? fileWays().map(a => ['ways', a.id, p[2]]).concat([['queue', p[2]]]) :
    [p]; // « Tous » : un chemin après l'autre
  for (const el of B.querySelectorAll('[data-l]')) el.addEventListener('change', () => { const v = el.value;
    lookChange(L => { for (const p of allW(el.dataset.l.split('.'))) {
      if (p.length === 1) { if (v === '' || (p[0] === 'rail' && v === ((E('OSML') || {}).rail || 'metal'))) delete L[p[0]]; else L[p[0]] = v; return; }
      let o = L; for (const k of p.slice(0, -1)) o = o[k] || (o[k] = {}); if (v === '') delete o[p[p.length - 1]]; else o[p[p.length - 1]] = v; } }); });
  for (const el of B.querySelectorAll('[data-lrev]')) el.onclick = () => lookChange(L => {
    for (const p of allW(el.dataset.lrev.split('.'))) { let o = L; for (const k of p.slice(0, -1)) { o = o[k]; if (!o) break; } if (o) delete o[p[p.length - 1]]; } });
  for (const el of B.querySelectorAll('[data-lall]')) el.onclick = () => { if (s && s.t === 'file') { s.all = el.dataset.lall === '1'; panelLite(); } };
  const qa = $('bQArea'); if (qa) qa.onclick = () => { sel = { t: 'area' }; openSel(); X.evite(areaPts()); }; // la fenêtre ne couvre pas la zone
  const qd = $('bQDepth'); if (qd) qd.onclick = () => { sel = { t: 'depth' }; openSel(); };
  const qg = $('bQGare'); if (qg) qg.onclick = () => attrOpen('gare');
  const qr = $('bQAreaAuto'); if (qr) qr.onclick = () => { delete GM().boardAreas; E('reBoard()'); panel(); };
}
// quais (sol du moteur : drawStationFloor) et quai lu dans OSM : polygones cliquables
function quaiPolys() { try { if (E("typeof contoursQuai==='function'")) return E('contoursQuai()'); const P = E(PLATS), Q = E('QUAI_OSM'); return Q && Q.length > 2 ? P.concat([Q]) : P; } catch (e) { return []; } }
