'use strict';
/* Écran « Jeu » et ouverture d’une attraction. */
// ── ouverture d'une attraction ──
// Écran « Jeu » (editor/jeu.js, docs/ref/editeur-general.md) au-dessus de l'éditeur d'une attraction : ouvert sans ?site=, et par le bouton « Jeu » ; ?site=<type>/<lieu>/<el> ouvre l'attraction.
async function loadSites() {
  const L = await api('/api/sites'), s0 = new URLSearchParams(location.search).get('site');
  const s1 = s0 && (L.find(s => s.id === s0) || L.find(s => s.id.split('/')[2] === s0)); // ?site=parc/asterix/zeus (ou zeus seul)
  if (s1) ouvrir(s1.id); else showJeu();
}
function showJeu() { // le jeu de l'attraction reste chargé (caché) : y revenir ne le recharge pas (garde), sauf données changées sur le disque (perime : réimport, modifications abandonnées)
  garde = site && ready && !perime ? site : ''; perime = false;
  ready = false; window.ED.ready = false; sel = null; closeSel(); site = ''; if (!garde) fr.src = 'about:blank'; document.body.classList.add('jeu');
    $('jeuScr').hidden = false;
  history.replaceState(null, '', location.pathname); if (window.T2ZJeu) window.T2ZJeu.show();
}
async function ouvrir(id) {
  document.body.classList.remove('jeu'); $('jeuScr').hidden = true; closeSel();
  if (id === garde && !perime) { garde = ''; site = id; history.replaceState(null, '', '?site=' + id); ready = true; window.ED.ready = true; panel();
    return; } // même attraction : jeu gardé, rien rechargé
  garde = ''; perime = false;
  ready = false; sel = null; adding = null; picking = null; site = id; $('elNom').textContent = id; setName(''); siteUndo = null; keep = null; sideTop = 0;
  history.replaceState(null, '', '?site=' + id);
  orig = await api('/api/game/' + id);
  $('file').textContent = 'lieux/' + id + '.game.js : ' + (orig.exists ? (orig.error ? 'ILLISIBLE (' + orig.error + ')' : 'présent') :
    'absent (créé à la première sauvegarde)');
  fr.src = jeuUrl(id);
}
fr.addEventListener('load', () => {
  if (!site) return; // écran « Jeu » : cadre vide
  nCharge++; // chargements du cadre (tests : une modification à chaud n'en ajoute aucun)
  W = fr.contentWindow; E = s => W.eval(s); camO = null; vue = null;
  const t0 = Date.now(), wait = () => {
    let ok = false; try { ok = E("typeof gateList==='function'&&typeof ctlRooms==='function'&&typeof reBoard==='function'&&typeof cam==='object'"); } catch (e) { }
    if (!ok) { if (Date.now() - t0 < 20000) return setTimeout(wait, 60);
      $('valBox').innerHTML = '<span class="err">Le jeu ne s\'est pas chargé' + (siteUndo ?
      ' avec ces paramètres de l\'attraction (par exemple pas de place au garage pour tous les trains).</span> <button id="bUndoSite">Annuler la dernière modification</button>' :
      '.</span>'); if (siteUndo && $('bUndoSite')) $('bUndoSite').onclick = () => { setName('t2z-draft:' + siteUndo); siteUndo = null; fr.src = jeuUrl(site); };
      voileFin(); return; }
    const st = W.document.createElement('style'); // seulement la carte : pupitre, en-tête, journal masqués
    st.textContent = 'header,#side,#log,#tabs,#fsBar,#hint,#cams button:not([data-act=niveau]){display:none!important}#cams{pointer-events:none;background:none!important;width:auto!important}#cams button{pointer-events:auto}#view{min-height:0!important}';
    W.document.head.appendChild(st); W.dispatchEvent(new W.Event('resize'));
    E("act('speed',0);synOn=false"); // simulation figée : seul le dessin tourne ; synoptique masqué (choix du joueur non modifié)
    if (keep) { const k = keep; keep = null; E('cam.g=null;cam.follow=-1;cam.key="";0'); const c = E('cam'); c.x = k.x; c.z = k.z;
      c.s = k.s; } // rechargement du jeu en cadre (GAME.site) : la vue de l'éditeur est gardée (issue #32)
    try { reprise = W.t2zReprise || null; } catch (e) { reprise = null; } // état de partie repris après une reconstruction (engine/noyau/sauvegarde.js)
    $('versionEd').textContent = 'Version ' + (W.T2Z_VERSION || 'inconnue'); // moteur et éditeur vont ensemble
    sectionsDe(E('EXTENSIONS.map(e=>e.nom)')); hook(); ready = true; panel(); if (!sel && reSel) { sel = reSel; panel(); } reSel = null; if (reOpen && sel) openSel();
      reOpen = false; /* sélection rendue par sa section (keep) d'abord, sinon celle d'avant */ $('side').scrollTop = sideTop; window.ED.ready = true; voileFin();
  };
  wait();
});
