'use strict';
/* Envoi vers OSM (issue #46). */
// ── envoi vers OSM (issue #46, D12) : écarts GAME ↔ OSM.attrs (S.osmDiff), cases à cocher, changeset commenté ; l'envoi lui-même est fait par le serveur (OAuth2 PKCE, editor/server.js) ──
// quai des trains (rectangle calculé par les travées) ; sans travées (parcours d'eau) : aucun quai à proposer à OSM
const PLATS = '(()=>{if(typeof BAYS==="undefined"||typeof NCARS==="undefined"||!BAYS.length)return [];const a=BAYS[NCARS-1],b=BAYS[0],P=Object.assign({load:7.9,exit:0,back:1.5,front:1.6},SITE.plat),bk=P.back+CAR/2;const q=(l0,l1)=>[[a.x-a.tx*bk+a.rx*l0,a.z-a.tz*bk+a.rz*l0],[b.x+b.tx*P.front+b.rx*l0,b.z+b.tz*P.front+b.rz*l0],[b.x+b.tx*P.front+b.rx*l1,b.z+b.tz*P.front+b.rz*l1],[a.x-a.tx*bk+a.rx*l1,a.z-a.tz*bk+a.rz*l1]].map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]);return P.exit?[q(PEDGE,P.load),q(-PEDGE,-P.exit)]:[q(PEDGE,P.load)];})()';
// objets OSM des tunnels dessinés (matière, #74) : engine/montagnes-russes/dessin.js tunnelsEd()
const TUNS = '(typeof tunnelsEd==="function"?tunnelsEd():[]).flatMap(t=>t.ids)';
/* Renvoi de « ele » (#74, D12) : nœuds de voie importés (OSM.trackNodes : [s d'origine, id, version, ele, gare]) avec leur hauteur d'origine (PROF.s0 / PROF.h0, interpolation comme
   engine/voies/trace.js) et leur hauteur réglée (PROF.h, GAME.profile appliqué) ; écarts et référence : S.eleRef / S.eleDiff (editor/schema.js). */
// hs : hauteur « de départ » (profil de départ de « Régler les hauteurs », pSample, lissé comme le moteur) : un nœud n'est « changé » que si l'utilisateur l'a déplacé par rapport à elle,
// pas pour l'écart de simplification du profil de départ à la courbe d'origine (0,4 à 0,5 m, ESTIMÉ) ; sans profil de départ connu : hauteur d'origine.
const ELEN = smp => '(()=>{const T=OSM.trackNodes;if(!Array.isArray(T)||typeof PROF!=="object"||!PROF.s0.length)return null;const o=PROF.s0,h=PROF.h0,m=o.length,L0=PROF.L0;'
  + 'const h0=s=>{s=((s%L0)+L0)%L0;if(s>=o[m-1])return h[m-1];let a=0,b=m-1;while(b-a>1){const k=(a+b)>>1;if(o[k]<=s)a=k;else b=k;}return h[a]+(h[b]-h[a])*(s-o[a])/((o[b]-o[a])||1);};'
  + 'const fx=s=>PROF.fix.some(f=>s>=f[0]&&s<=f[1]),S0=' + JSON.stringify(smp ||
    null) + ';let g=null;if(S0&&S0.length>=2){const P=S0.filter(q=>!fx(q[0]));for(const f of PROF.fix){P.push([f[0],h0(f[0])]);P.push([f[1],h0(f[1])]);}P.sort((a,b)=>a[0]-b[0]);g=profilLisse(P,L0);}'
  + 'const xz=s=>{const q=TR[((Math.round(PROF.eff(s)/DS)%N)+N)%N].p;return [+q.x.toFixed(2),+q.z.toFixed(2)];};'
  + 'return T.map(q=>({s:q[0],id:q[1],v:q[2],ele:q[3],st:!!q[4],h0:+h0(q[0]).toFixed(3),hs:+(g&&!fx(q[0])?g(q[0]):h0(q[0])).toFixed(3),h1:+PROF.h(q[0]).toFixed(3),xz:q[4]?xz(q[0]):null}));})()';
let osmItems = [], osmBase = [], eleN = null, eleR = null, eleMode = '', eleMsg = '', osmSt = null;
const frv = v => String(v).replace('.', ','); // valeur telle quelle, virgule décimale
function eleItems() { // référence choisie -> écarts ele ; sans référence : aucun (renvoi désactivé, raison affichée)
  if (!eleN) return []; const ref = eleMode === 'osm' ? S.eleRef(eleN) : eleR; return S.eleDiff(eleN, ref).items; }
function eleHTML() {
  if (!eleN) return E('Array.isArray(GM.profile)') ?
    'Altitudes de la voie (<code>ele</code>) : nœuds de voie non importés (<code>OSM.trackNodes</code> absent) : « Mettre à jour depuis OSM » (catégorie Circuit) pour pouvoir renvoyer les hauteurs réglées.' :
    '';
  const ch = eleN.filter(n => Math.abs(n.h1 - (n.hs != null ? n.hs : n.h0)) >= 0.05).length; if (!ch) return '';
  const R0 = S.eleRef(eleN), st = eleN.filter(n => n.st),
    opt = (v, t, d) => `<option value="${v}" ${eleMode === v ? 'selected' : ''} ${d ? 'disabled' : ''}>${esc(t)}</option>`;
  let h = `<b>Altitudes de la voie (<code>ele</code>)</b> : ${ch} nœud(s) dont la hauteur a été changée dans l'éditeur. Altitude = altitude de référence (sol de la gare) + hauteur relative, arrondie à 0,1 m.<br>`
    + `Altitude de référence : <select id="oEleRef">${opt('', 'Aucune : renvoi des altitudes désactivé')}${opt('osm',
      R0 ? 'Valeur déjà dans OSM : ' + fr1(R0.alt) + ' m (' + R0.n + ' nœud(s) de la gare)' : 'Valeur déjà dans OSM : aucun nœud de la gare n\'a « ele »',
      !R0)}${opt('dem', 'Altitude du sol à cet endroit (service Open-Meteo)')}${opt('saisie', 'Altitude relevée d\'un nœud de la gare (saisie)')}</select>`;
  if (eleMode === 'saisie') h += `<br>Nœud de la gare : <select id="oEleNd">${st.map(n => `<option value="${n.id}" ${eleR && eleR.node === n.id ? 'selected' :
    ''}>${n.id}${n.ele != null ? ' (ele ' + frv(n.ele) + ')' :
    ''}</option>`).join('')}</select> altitude (m) : <input id="oEleAlt" type="number" step="0.1" min="-400" max="8800" style="width:90px" value="${eleR &&
    eleR.src === 'saisie' ? eleR.nodeAlt : ''}"> <button id="oEleOk">Poser la référence</button>`
    + '<br><span class="warn">Seule valeur à saisir de l\'éditeur : c\'est une donnée du monde réel (altitude du nœud relevée sur le terrain, un plan topographique ou un repère de nivellement), jamais estimée par l\'éditeur.</span> Elle est renvoyée sur ce nœud (« ele ») pour que l\'import la relise.';
  if (eleMode === 'dem') h += '<br>Modèle numérique de terrain (Open-Meteo, environ 90 m de maille : précision de quelques mètres), interrogé par le navigateur au milieu de la gare ; renvoyé sur ce nœud de la gare pour que l\'import la relise.';
  if (eleMsg) h += '<br>' + eleMsg;
  const ref = eleMode === 'osm' ? R0 : eleR;
    if (!ref) h += '<br><span class="warn">' + esc(S.eleDiff(eleN,
    null).why) + '.</span>'; else h += '<br>Référence : <b>' + fr1(ref.alt) + ' m</b>' + (ref.src === 'osm' ? ' (lue dans OSM)' :
    ref.src === 'dem' ? ' (Open-Meteo)' : ' (saisie : nœud ' + esc(ref.node) + ')') + '.';
  return h;
}
async function eleDem() { // altitude du sol au milieu de la gare (Open-Meteo, sans clé) : origine de la fiche d'import + position du nœud ; échec = raison affichée, aucune valeur inventée
  const st = eleN.filter(n => n.st && n.xz), nd = st[st.length >> 1]; eleR = null;
  if (!nd) { eleMsg = '<span class="err">Aucun nœud de gare localisé.</span>'; return; }
  try { const c = await api('/api/import/' + site + '/fiche-contexte'), o = c && c.current && c.current.origin;
    if (!o) throw new Error('origine de la fiche d\'import inconnue');
    const lat = o[0] - nd.xz[1] / 111320, lon = o[1] + nd.xz[0] / (111320 * Math.cos(o[0] * Math.PI / 180));
    const r = await fetch('https://api.open-meteo.com/v1/elevation?latitude=' + lat.toFixed(6) + '&longitude=' + lon.toFixed(6)), j = await r.json(),
      e = j && Array.isArray(j.elevation) ? +j.elevation[0] : NaN;
    if (!r.ok || !isFinite(e)) throw new Error('réponse illisible (' + r.status + ')');
    eleR = { alt: e, src: 'dem', node: nd.id, nodeAlt: R1(e + nd.h0) };
      eleMsg = 'Sol à ' + fr1(e) + ' m au nœud ' + esc(nd.id) + ' (' + lat.toFixed(5) + ', ' + lon.toFixed(5) + ').';
  } catch (e) { eleMsg = '<span class="err">Service d\'altitude injoignable ou refusé : ' + esc(e.message ||
    e) + '. Choisir « Altitude relevée d\'un nœud de la gare ».</span>'; }
}
function osmList() {
  osmItems = osmBase.concat(eleItems()); $('oEle').innerHTML = eleHTML(); const st = osmSt || {};
  const ligne = (it, i) => it.role === 'node'
    ? `<label><input type="checkbox" data-oi="${i}" checked> <b>modifier</b> nœud <code>${esc(it.id)} v${it.v}</code> — ele : <code>${esc(it.from ? frv(it.from) :
      '(absent)')}</code> → <code>${esc(frv(it.to))}</code>${it.ref ? ' <span class="note">(référence de la gare)</span>' : ''}</label>`
    : `<label><input type="checkbox" data-oi="${i}" ${it.type === 'create' || it.est ? '' : 'checked'}> <b>${it.type === 'create' ? 'créer' :
      'modifier'}</b> ${esc(it.role === 'stair' || it.esc ? 'escalier' : it.role === 'way' ? 'chemin' : it.role)} ${it.type === 'create' ? '' :
      '<code>' + esc(it.id) + ' v' + it.v + '</code>'} — ${esc(it.key)} : <code>${esc(it.from || '(absent)')}</code> → <code>${esc(it.to)}</code>${it.retire ? ' ; <b>est_width retirée</b>' + (it.retireVal ? ' (<code>' + esc(it.retireVal) + '</code>)' : '') : ''}${it.type === 'create' ?
      ' <span class="note">(décoché par défaut)</span>' : ''}</label>`;
  // largeurs estimées : à part, décochées (OSM demande des données vérifiées), sous la clé est_width
  const L = osmItems.map(ligne), part = est => L.filter((h, i) => !!osmItems[i].est === est).join('');
  $('oList').innerHTML = osmItems.length ? part(false) + (osmItems.some(it => it.est) ? '<div id="oEst"><p class="note"><b>Largeurs estimées, non vérifiées</b> : décochées par défaut. OSM demande des données vérifiées : corrigez ou confirmez d\'abord ces largeurs dans la fenêtre du chemin (elles partent alors en <code>width</code>). Cochées ici, elles partent en <code>est_width</code> (largeur estimée).</p>' + part(true) + '</div>' : '')
    : '<p class="note">Aucun écart avec OSM : tous les réglages concernés sont ceux d\'OSM (ou sans équivalent).</p>';
  const upd = () => { $('oSend').disabled = !(st.configured && st.loggedIn && $('oList').querySelector('input:checked')); };
  for (const c of $('oList').querySelectorAll('input')) c.onchange = upd; upd();
  const sr = $('oEleRef'); if (sr) sr.onchange = async () => { eleMode = sr.value; eleR = null; eleMsg = '';
    if (eleMode === 'dem') { eleMsg = 'Interrogation du service d\'altitude…'; osmList(); await eleDem(); } osmList(); };
  const ok = $('oEleOk'); if (ok) ok.onclick = () => { const v = parseFloat($('oEleAlt').value), n = eleN.find(q => q.id === $('oEleNd').value);
    if (!n || !isFinite(v) || v < -400 || v > 8800) { eleR = null; eleMsg = '<span class="err">Altitude du nœud attendue en m (de −400 à 8 800).</span>'; } else {
      eleR = { alt: v - n.h0, src: 'saisie', node: n.id, nodeAlt: R1(v) }; eleMsg = ''; } osmList(); };
  window.ED.osmItems = osmItems;
}
async function showOsm() {
  if (!ready) return;
  $('oSite').textContent = site; $('modalOsm').classList.add('on'); $('oSend').disabled = true; $('oLogin').hidden = true;
  const st = await api('/api/osm/status'), attrs = E('OSM.attrs') || []; osmSt = st;
  osmBase = S.osmDiff(draft(), attrs, { plats: E(PLATS), tunnels: E(TUNS), stairs: escs(), larg: largs() });
  let smp = null; try { if (E('Array.isArray(GM.profile)') && window.ED.prof && window.ED.prof.sample) smp = window.ED.prof.sample(); } catch (e) { smp = null; }
  try { eleN = E(ELEN(smp)); } catch (e) { eleN = null; } window.ED.eleNodes = eleN; if (eleMode === 'osm' && !S.eleRef(eleN || [])) eleMode = '';
    if (!eleMode && eleN && S.eleRef(eleN)) eleMode = 'osm';
  $('oCom').value = $('oCom').value || `Apparence de la file et du quai (${site}) : surface, couleur, matériau, toit, largeurs`;
  const who = st.user ? ' (connecté : ' + esc(st.user) + ')' : '';
  if (!st.configured) $('oMsg').innerHTML = '<span class="err">Envoi non configuré : créer editor/osm.local.json (identifiant client OAuth2, voir editor/README.md).</span>';
  else $('oMsg').innerHTML = 'Serveur OSM : <code>' + esc(st.api) + '</code>' + (st.loggedIn ? ' — connecté' + who :
    ' — <span class="warn">non connecté</span>') + '. Un changeset sera ouvert, les écarts cochés envoyés, puis il sera fermé. Rien n\'est envoyé sans ce bouton.';
  $('oLogin').hidden = !st.configured || st.loggedIn;
  osmList();
}
async function sendOsm() {
  const items = [...$('oList').querySelectorAll('input:checked')].map(c => osmItems[+c.dataset.oi]);
  $('oSend').disabled = true; $('oMsg').textContent = 'Envoi…';
  const r = await api('/api/osm/send/' + site,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: $('oCom').value, items }) });
  window.ED.osmResult = r;
  if (r.ok) $('oMsg').innerHTML = `<span class="ok">Envoyé : changeset <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.changeset)}</a> (${r.modified.length} objet(s) modifié(s), ${r.created.length} créé(s)).</span> « Mettre à jour depuis OSM » pour relire les nouvelles versions : les écarts ci-dessus ne disparaissent qu'après.`;
  else $('oMsg').innerHTML = '<span class="err">Refusé : ' + esc((r.errors || [r.error]).join(' ; ')) + '</span>' + (r.conflicts ?
    '<br>' + r.conflicts.map(c => esc(c.id + ' : version importée ' + c.have + ', version actuelle ' + c.now)).join('<br>') + '<br>Relancer l\'import avant de renvoyer.' :
    '');
}
$('eClose').onclick = () => $('modalErr').classList.remove('on'); $('bOsm').onclick = showOsm; $('oClose').onclick = () => $('modalOsm').classList.remove('on');
  $('oSend').onclick = sendOsm;
$('oLogin').onclick = () => { window.open('/osm/login', 'osmlogin', 'width=720,height=820'); };
window.addEventListener('message', e => {
  if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(e.origin) && e.data === 'osm-login' && $('modalOsm').classList.contains('on')) showOsm(); });

// Réimport depuis OSM et fiche d'import (nouvelle attraction) : écran « Jeu », editor/jeu.js.
