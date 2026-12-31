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
  garde = site && ready && !neuf && !rt && !perime ? site : ''; perime = false; abandonner();
  ready = false; window.ED.ready = false; sel = null; closeSel(); site = ''; if (!garde) { fr.onload = null; fr.src = 'about:blank'; } document.body.classList.add('jeu');
    $('jeuScr').hidden = false;
  history.replaceState(null, '', location.pathname); if (window.T2ZJeu) window.T2ZJeu.show();
}
async function ouvrir(id) {
  document.body.classList.remove('jeu'); $('jeuScr').hidden = true; closeSel();
  if (id === garde && !perime) { garde = ''; site = id; history.replaceState(null, '', '?site=' + id); ready = true; window.ED.ready = true; panel();
    return; } // même attraction : jeu gardé, rien rechargé
  garde = ''; perime = false; abandonner(); echec = false; reprise = null; reSel = null; voisinesVides();
  ready = false; window.ED.ready = false; sel = null; adding = null; picking = null; site = id; $('elNom').textContent = id; siteUndo = null; sideTop = 0;
  history.replaceState(null, '', '?site=' + id);
  orig = await api('/api/game/' + id);
  $('file').textContent = 'lieux/' + id + '.game.js : ' + (orig.exists ? (orig.error ? 'ILLISIBLE (' + orig.error + ')' : 'présent') :
    'absent (créé à la première sauvegarde)');
  ouvrirCadre('');
}
// premier chargement d'une attraction (rien d'affiché avant) ; brouillon : GAME non enregistré à charger (JSON), sinon le fichier
function ouvrirCadre(brouillon) {
  const f = fr; ready = false; window.ED.ready = false; try { f.contentWindow.name = brouillon ? 't2z-draft:' + brouillon : ''; } catch (e) { }
  f.onload = () => { if (!site || f !== fr) return; // écran « Jeu » : cadre vide
    nCharge++; const t0 = Date.now(), id = site; // chargements du cadre (tests : une modification à chaud n'en ajoute aucun)
    const attend = () => { if (f !== fr || site !== id || ready) return;
      if (!jeuPret(f.contentWindow)) { if (Date.now() - t0 < 20000) return setTimeout(attend, 60); $('valBox').innerHTML = echecHTML(); echecLie(); return; }
      prepareJeu(f.contentWindow); brancher(); window.ED.ready = true; };
    attend(); };
  f.src = jeuUrl(site);
}
const jeuPret = w => { try { return w.eval("typeof gateList==='function'&&typeof ctlRooms==='function'&&typeof reBoard==='function'&&typeof cam==='object'&&typeof applyGame==='function'"); } catch (e) { return false; } };
const echecHTML = () => '<span class="err">Le jeu ne s\'est pas chargé' + (siteUndo ?
  ' avec ces paramètres de l\'attraction (par exemple pas de place au garage pour tous les trains).</span> <button id="bUndoSite">Annuler la dernière modification</button>' : '.</span>');
function echecLie() { const b = $('bUndoSite'); if (!b) return; b.onclick = () => { const u = siteUndo; siteUndo = null; echec = false; if (!ready) return ouvrirCadre(u);
  const M = GM(); for (const k of Object.keys(M)) delete M[k]; Object.assign(M, W.JSON.parse(u)); apercu(); }; } // ancien jeu encore affiché : ses réglages lui sont rendus
// jeu chargé dans un cadre : réglé pour l'éditeur (carte seule, simulation figée)
function prepareJeu(w) {
  const st = w.document.createElement('style'); // seulement la carte : pupitre, en-tête, journal masqués
  st.textContent = 'header,#side,#log,#tabs,#fsBar,#hint,#cams button:not([data-act=niveau]){display:none!important}#cams{pointer-events:none;background:none!important;width:auto!important}#cams button{pointer-events:auto}#view{min-height:0!important}';
  w.document.head.appendChild(st); w.dispatchEvent(new w.Event('resize'));
  w.eval("act('speed',0);synOn=false"); // simulation figée : seul le dessin tourne ; synoptique masqué (choix du joueur non modifié)
}
// éditeur branché sur le jeu du cadre fr ; sélection, fenêtre et geste armé (ajout, pose) gardés
function brancher() {
  W = fr.contentWindow; E = (w => s => w.eval(s))(W); camO = null; vue = null; bordC = null;
  try { reprise = W.t2zReprise || null; } catch (e) { reprise = null; } // état de partie repris après une reconstruction (engine/noyau/sauvegarde.js)
  $('versionEd').textContent = 'Version ' + (W.T2Z_VERSION || 'inconnue'); // moteur et éditeur vont ensemble
  sectionsDe(E('EXTENSIONS.map(e=>e.nom)')); hook(); ready = true; panel();
}
