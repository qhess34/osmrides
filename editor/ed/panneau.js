'use strict';
/* Panneau de droite : sélection, onglets « Attraction », liaisons. */
// ── panneau ──
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function selHTML() {
  if (sel && sel.t === 'bloc') { const d = SECS.find(x => x.id === sel.b);
    return d ? '<div><b>' + esc(d.sous || d.titreBouton || '') + '</b></div>' : ''; } // bloc du panneau ouvert en fenêtre (son élément est déplacé dedans, ci-dessous)
  if (!sel) return '<span class="note">Cliquer une barrière, la salle de contrôle ou la zone d\'attente sur la carte. Glisser : déplacer ; poignée A d\'une barrière : orienter et allonger ; poignées de la salle : redimensionner, rond : tourner. La carte se déplace et se zoome comme dans le jeu.</span>';
  if (sel.t === 'gate') {
    const g = gates().find(x => x.key === sel.key); if (!g) return '<span class="err">Barrière introuvable.</span>';
    const G = g.g;
    return `<div><b>Barrière ${esc(g.key)}</b> ${g.from ? '<span class="tag t-est">reprise de ' + esc(g.from) + '</span>' :
      ''}</div><div class="note">Posée à la main ; dans le jeu, elle s'ouvre et se ferme seule au clic. Trait plein : fermée (A), tirets : ouverte. Fermée, elle bloque les visiteurs qui essaient d'y passer (évacuation comprise). Le pivot se colle au bord de l'allée le plus proche, le bout (poignée A) au bord opposé là où il arrive, l'angle choisi étant gardé ; maintenir <b>Alt</b> pour les poser librement.</div>
      <div class="row"><label><input type="checkbox" id="gOpen" ${G.open0 ? 'checked' : ''}> Ouverte au début de la partie</label></div>
      <div class="row"><button id="gSw" title="Le vantail s'ouvre de l'autre côté">Inverser le sens d'ouverture</button><span class="note">${G.oa != null ?
        'ouverture réglée' : G.sw === -1 ? 'sens inverse' : 'sens direct'}</span></div>
      <div class="note"><b>Angle</b> : fermée à ${fr1(nAng(G.ang))}°, ouverte à ${fr1(nAng(gOpenAng(G)))}° (ouverture de ${fr1(Math.abs(dAng(gOpenAng(G),
        G.ang)))}° ; 0 = est, 90 = sud). Glisser la poignée A pour la position fermée, le rond au bout des tirets pour la position ouverte.</div>
      <div class="row"><button id="gAlP" title="Fermée en travers de l'allée, ouverte le long de l'allée">Aligner sur le chemin</button><button id="gAlV" title="Fermée parallèle à la voie la plus proche, ouverture à angle droit">Aligner sur la voie</button><button id="gOa" ${G.oa != null ?
        '' : 'disabled'} title="Ouverture à angle droit (comportement d'origine)">Origine</button></div>
      <div class="row"><button id="bDelGate" class="bad">Supprimer la barrière</button></div>`;
  }
  if (secOf(sel.t)) return secOf(sel.t).selHTML(X);
  if (sel.t === 'file') return fileHTML(sel);
  if (sel.t === 'larg') return largsHTML();
  if (sel.t === 'quai') return quaiHTML();
  if (sel.t === 'attr') return attrHTML();
  if (sel.t === 'qe') { const Q = qe();
    return `<div><b>Entrée de la file</b> ${qeEd() ? '<span class="tag t-ovr">réglée</span>' :
    '<span class="tag t-est">calcul auto</span>'}</div><div class="note">${qeTxt(Q)} Glisser la poignée (rond bleu) sur la carte pour déplacer le point d'entrée.</div><div class="row"><button id="bQeAutoM" ${qeEd() ?
    '' : 'disabled'}>Revenir au calcul auto</button></div>`; }
  if (sel.t === 'qf') return `<div><b>Fin de la file</b> ${qfEd() ? '<span class="tag t-ovr">réglée</span>' :
    '<span class="tag t-est">d\'après OSM</span>'}</div><div class="note">Point où les visiteurs quittent la file pour le quai. Glisser le losange vert sur la carte pour l'avancer ou le reculer (${qf().max} m au plus depuis la fin d'origine).</div><div class="row"><button id="bQfAutoM" ${qfEd() ?
    '' : 'disabled'}>Revenir à la fin d'origine</button>${qfChemin() ? `<button id="bQfChemin" title="Fenêtre du chemin qui finit ici">Régler le chemin</button>` : ''}</div>`;
  if (sel.t === 'area') {
    const Ps = areaPts(), v = sel.v != null && sel.v < Ps.length ? sel.v : null;
    return `<div><b>Zone d'attente du quai</b> ${areaEd() ? '<span class="tag t-ovr">éditée</span>' :
      '<span class="tag t-est">calcul auto</span>'}</div><div class="note">${Ps.length} sommets. Glisser un sommet (carré) pour le déplacer, un rond (milieu d'un bord) pour ajouter un sommet, l'intérieur pour tout déplacer. Un sommet se colle (aimant) au point de fin de file (losange vert plein, cercle) ou aux bords de l'allée au bout de la file (losanges creux) ; maintenir <b>Alt</b> pour le poser librement.</div>
      <div class="row">${v != null ? `<button id="bDelVtx" class="bad" ${Ps.length > 3 ? '' : 'disabled'}>Supprimer le sommet</button>` :
        ''}<button id="bAreaAuto" ${areaEd() ? '' : 'disabled'}>Revenir au calcul auto</button></div>`;
  }
  const r = rooms()[0]; if (!r) return '<span class="note">Aucune salle.</span>'; const rp = (() => { try { return E('roomPos()'); } catch (e) { return null; } })();
  return `<div><b>Salle de contrôle</b> ${migrated() ? '' : (
    E('OSM_ROOM') ? '<span class="tag">OSM (bâtiment Salle de contrôle)</span>' : '<span class="tag t-est">SITE.booth (repli)</span>')}</div>
    <p class="note">Glisser la salle pour la déplacer, un coin pour la redimensionner, le rond pour la tourner (la vitre, côté du rond, est tournée vers la voie). Gyrophare (carré orange) et étiquette (croix) : glisser pour les déplacer ; le gyrophare reste au plus à 0,5 m de la salle (ESTIMÉ, limite du moteur).</p>
    <div class="row">${rp && (rp.game.beacon || rp.game.label) ? '<button id="bRoomPos">Origine (gyrophare et étiquette)</button>' :
      ''}<button id="bDelRoom2" class="bad">Supprimer la salle</button></div>`;
}
/* Fenêtre « Attraction » à onglets (propriétaire 08/12 et 14/12 : « passer le max d'éléments du menu de droite en modales déclenchées au clic sur la carte ») : ouverte par le bouton
   « Attraction » de l'en-tête et par un clic sur la gare (onglet « Gare ») ou sur un véhicule, sur les trains comme sur les parcours d'eau ; contenu = pièces déclarées par les sections des couches (onglets(X) → [{id, titre, ordre, si,
   html(), bind(el), hors?}], même id = même onglet, rangées par ordre) ; « hors » : pièce qui n'est pas un onglet, reprise par une autre fenêtre (quai, rail mobile : ongletHTML / ongletBind).
   Chaque pièce garde son stockage (GAME.site) et sa mise à jour (apercu : à chaud, sinon reconstruction discrète). */
let lastTab = 'gen';
function pieces(id) { const P = []; for (const d of SECS) if (d.onglets) {
  try { for (const o of d.onglets(X) || []) if (o && o.si !== false && (id ? o.id === id : !o.hors)) P.push(o); } catch (e) { console.error(e); } }
  return P.sort((a, b) => a.ordre - b.ordre); }
function onglets() { const T = []; for (const p of pieces()) { if (!T.some(t => t.id === p.id)) T.push({ id: p.id, titre: p.titre }); } return T; }
// rendu protégé : une valeur d'origine absente de SITE donne un message clair plutôt qu'un onglet vide (osmrides#53)
const pieceHTML = p => { try { return p.html(); } catch (e) { console.error(e);
  return '<p class="err">Onglet illisible : SITE doit garder ses valeurs d\'origine ; GAME.site ne contient que les modifications. Détail : ' + esc(e.message) + '</p>'; } };
const ongletHTML = id => pieces(id).map((p, i) => `<div data-piece="${esc(id)}:${i}">${pieceHTML(p)}</div>`).join('');
function ongletBind(id, B) { if (!B) return; pieces(id).forEach((p, i) => { const el = B.querySelector(`[data-piece="${id}:${i}"]`); if (el && p.bind) p.bind(el); }); }
function attrHTML() { const T = onglets(); if (!T.length) return '<div><b>Attraction</b></div><p class="note">Aucun réglage déclaré par ce type d\'attraction.</p>';
  if (!T.some(t => t.id === sel.tab)) sel.tab = T[0].id;
  return `<div><b>Attraction</b></div><div class="row onglets" role="tablist" aria-label="Onglets">${T.map(t => `<button role="tab" data-atab="${esc(t.id)}" aria-selected="${t.id === sel.tab}" aria-pressed="${t.id === sel.tab}">${esc(t.titre)}</button>`).join('')}</div><div id="siteBox" role="tabpanel">${ongletHTML(sel.tab)}</div>`; }
function attrOpen(tab) { if (!ready) return; sel = { t: 'attr', tab: tab || lastTab }; if (tab) lastTab = tab; panel(); openSel(); }
/* Blocs du panneau en fenêtres (propriétaire 15/12 : « sur le menu de droite, des boutons qui lancent des modales plutôt que tout mettre en défilement vertical ») : chaque bloc
   « Réglages » / « Ajouter » d'une couche n'est plus qu'un bouton ; son élément (contenu rendu par la couche dans son box, inchangé) est garé caché dans #blocs et déplacé dans la
   fenêtre commune quand on l'ouvre (sélection {t:'bloc', b:<id>}), puis rendu à #blocs dès qu'une autre sélection s'affiche. */
function blocRendre() { for (const el of [...$('selBox').querySelectorAll(':scope > .bloc')]) $('blocs').appendChild(el); }
// bloc montré dans la fenêtre : celui de la sélection {t:'bloc'}, ou celui d'une section dont la sélection propre est un mode de réglage (fenetre: true : « Régler sur la carte » de la vue)
const blocVu = () => !sel ? null : sel.t === 'bloc' ? sel.b : SECS.some(d => d.id === sel.t && d.bloc && d.fenetre && d.fenetre(sel)) ? sel.t : null;
function blocOuvrir(id) { sel = { t: 'bloc', b: id }; panel(); openSel(); }
function panelLite() { blocRendre(); $('selBox').innerHTML = selHTML(); { const b = blocVu(); if (b && $(b)) $('selBox').appendChild($(b)); } modalSync(); bindSel();
  if (sel && secOf(sel.t) && secOf(sel.t).selBind) secOf(sel.t).selBind(X); for (const d of SECS) if (d.panelLite) d.panelLite(X); etat(); }
/* Fenêtre modale commune (osmrides#69) : tout clic sur un objet de la carte (barrière, salle de contrôle, zone d'attente, rails mobiles, sections des couches) ouvre
   la même fenêtre centrée, qui ne contient que des actions (WYSIWYG : aucune valeur à saisir ; on règle en glissant sur la carte). Échap, « Fermer » ou un clic
   hors de la fenêtre la ferment ; la sélection reste (poignées sur la carte). Contenu : selHTML() (#selBox), boutons liés par bindSel() et selBind(X) des sections. */
const fr1 = v => (+v).toFixed(1).replace('.', ','),
  qeTxt = Q => `Prolongement de ${fr1(Q.len)} m depuis le début du chemin de file OSM, orienté à ${fr1(Q.ang)}° (0 = est, 90 = sud)${Q.game && Q.clamped ?
  ` ; ${fr1(Q.want)} m demandés, ramenés au bord de la surface praticable (zone piétonne, chemin)` : ''}. Calcul : ${fr1(Q.calc.len)} m à ${fr1(Q.calc.ang)}°.`;
function bindSel() {
  const go = $('gOpen'); if (go) go.onchange = () => { const o = ovrOf(gates().find(x => x.key === sel.key).g); if (go.checked) o.open = true; else delete o.open;
    applied(); };
  const gs = $('gSw'); if (gs) gs.onclick = () => { const g = gates().find(x => x.key === sel.key), o = ovrOf(g.g);
    if (o.oa != null) o.oa = R1(nAng(2 * o.ang - o.oa)); else if (g.g.sw === -1) delete o.sw; else o.sw = -1;
    applied(); }; // ouverture réglée : symétrique par rapport à la position fermée
  const dr = $('bDelRoom2'); if (dr) dr.onclick = deleteRoom;
  const brp = $('bRoomPos'); if (brp) brp.onclick = () => { const r = GM().controlRooms[0]; delete r.beacon; delete r.label; panel(); };
  const bd = $('bDelGate'); if (bd) bd.onclick = () => deleteGate(sel.key);
  const bv = $('bDelVtx'); if (bv) bv.onclick = () => delVertex(sel.v);
  const ba = $('bAreaAuto'); if (ba) ba.onclick = revertArea;
  const bq = $('bQeAutoM'); if (bq) bq.onclick = revertQe;
  const bf = $('bQfAutoM'); if (bf) bf.onclick = revertQf;
  const bc = $('bQfChemin'); if (bc) bc.onclick = () => { sel = { t: 'file', w: qfChemin().id }; panel(); openSel(); };
  if (sel && (sel.t === 'file' || sel.t === 'quai')) bindLook($('selBox'));
  if (sel && (sel.t === 'file' || sel.t === 'larg')) largBind($('selBox'));
  if (sel && sel.t === 'quai') ongletBind('quai', $('selBox'));
  if (sel && sel.t === 'attr') { for (const b of $('selBox').querySelectorAll('[data-atab]')) b.onclick = () => { sel.tab = lastTab = b.dataset.atab; panelLite();
    const f = $('selBox').querySelector('[data-atab="' + sel.tab + '"]'); if (f) f.focus(); };
    ongletBind(sel.tab, $('siteBox')); }
  const gOne = f => () => { const g = gates().find(x => x.key === sel.key); if (!g) return; const o = ovrOf(g.g); f(o, g.g); applied(); };
  const gp = $('gAlP'); if (gp) gp.onclick = gOne((o, G) => { const d = nearDir('path', [o.x, o.z]); if (d == null) return;
    o.ang = R1(nAng(closest(G.ang, [d + 90, d - 90]))); o.oa = R1(nAng(closest(gOpenAng(G), [d, d + 180]))); });
  const gv = $('gAlV'); if (gv) gv.onclick = gOne((o, G) => { const d = nearDir('track', [o.x, o.z]); if (d == null) return;
    o.ang = R1(nAng(closest(G.ang, [d, d + 180]))); delete o.oa; });
  const ga = $('gOa'); if (ga) ga.onclick = gOne(o => { delete o.oa; });
}
// angles des barrières (degrés) : ramené dans ]-180, 180], écart signé, angle ouvert effectif, direction de l'allée de file ou de la voie la plus proche (axe sans sens)
const nAng = a => { a = ((a % 360) + 360) % 360; return a > 180 ? a - 360 : a; }, dAng = (a, b) => nAng(a - b),
  closest = (a, L) => L.reduce((m, x) => Math.abs(dAng(x, a)) < Math.abs(dAng(m, a)) ? x : m);
const gOpenAng = G => G.oa != null ? G.oa : G.ang + (G.sw === -1 ? -90 : 90);
function nearDir(k, q) { try { return E(`(()=>{const L=${k === 'path' ? 'SEGS.map(e=>e.P)' :
  '[OSM.cps.map(c=>[c[0],c[2]])]'},h=[${+q[0]},${+q[1]}];let b=null,bd=1e9;for(const P of L)for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],vx=c[0]-a[0],vz=c[1]-a[1],l2=vx*vx+vz*vz;if(l2<1e-6)continue;const t=Math.max(0,Math.min(1,((h[0]-a[0])*vx+(h[1]-a[1])*vz)/l2)),d=Math.hypot(a[0]+vx*t-h[0],a[1]+vz*t-h[1]);if(d<bd){bd=d;b=Math.atan2(vz,vx)*180/Math.PI;}}return b;})()`); } catch (e) {
  return null; } }
function panel() {
  if (!ready) return;
  $('secMig').hidden = migrated() || !(E('!!B0') || E('!!defRoom()'));
  panelLite();
  // ajouter : barrière (bouton puis clic sur l'allée), salle de contrôle (s'il n'y en a pas), puis les blocs des couches (décors images, étiquettes, poste de maintenance)
  $('roomBox').innerHTML = rooms()[0] ? '' : '<div class="row"><button id="bNewRoom" class="go">Créer la salle de contrôle</button></div>';
  if ($('bNewRoom')) $('bNewRoom').onclick = createRoom;
  for (const d of SECS) if (d.panel) d.panel(X); // sections des couches (réglages, ajouts…)
  $('bAddGate').textContent = adding ? 'Cliquer l\'allée sur la carte… (annuler)' : 'Ajouter une barrière';
  $('bAddGate').onclick = () => { adding = !adding; panel(); };
  etat();
}
function viser(x, z) { E('cam.g=null;cam.follow=-1;cam.key="";0'); const c = E('cam'); c.x = x; c.z = z; if (c.s < 8) c.s = 12; }
function etat() {
  const d = draft(), v = S.validate(d, vctx()), t = S.text(d), dirty = orig.exists ? t !== (orig.game ? S.text(orig.game) : orig.text) : Object.keys(d).length > 0; // contenu comparé, pas l'ordre des réglages dans le fichier (31/12 : attraction « modifiée » dès l'ouverture)
  $('dirty').textContent = dirty ? 'modifications non enregistrées' : 'aucune modification'; $('dirty').classList.toggle('on', dirty);
  $('valBox').innerHTML = (v.errors.length ? '<div class="err">' + v.errors.map(esc).join('<br>') + '</div>' :
    '<div>Réglages valides.</div>') + (v.warnings.length ? '<div class="warn">' + v.warnings.map(esc).join('<br>') + '</div>' : '')
    + `<div>${gates().length} barrière(s) de file ; salle : ${Array.isArray(d.controlRooms) ? d.controlRooms.length :
      'OSM ou SITE.booth (repli)'} ; zone d'attente : ${d.boardAreas && d.boardAreas.length ? 'éditée (' + d.boardAreas[0].pts.length + ' sommets)' :
      'calcul auto'} ; travées : ${d.board ? d.board.depth + ' m' : 'calcul auto'} ; entrée de la file : ${d.queueEntry ?
      d.queueEntry.len + ' m à ' + d.queueEntry.ang + '°' : 'calcul auto'}.</div>`;
  if (reprise && reprise.complete === false) $('valBox').innerHTML += '<div class="warn">Géométrie modifiée : trains remis en gare et au garage, file vidée (heure, budget et statistiques repris).</div>';
  if (echec) $('valBox').innerHTML += '<div>' + echecHTML() + '</div>';
  $('valBox').innerHTML += essaiHTML(); essaiLie(); echecLie();
  window.ED.dirty = dirty;
}
