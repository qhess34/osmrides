'use strict';
/* ══════════ INTERFACE : en-tête, journal, boutons communs (le pupitre propre au type : appel('ui')) ══════════ */
{const z=$('side');if(z)z.insertAdjacentHTML('beforeend','<small class="legal" id="versionMoteur" style="display:block;margin-top:6px"></small>');const v=$('versionMoteur');if(v)v.textContent='Version '+(window.T2Z_VERSION||'inconnue');} // bas du menu de droite (propriétaire, 31/12)
{const r=$('hWx'),b=r&&r.closest('.stat');if(b&&!$('hDebit'))b.insertAdjacentHTML('beforebegin','<div class="stat" title="Passagers transportés par heure réelle, sur les 10 dernières minutes">Débit <b id="hDebit">0/h</b></div>');}
/* Actions temporaires (propriétaire, 24/12 : boutons qui clignotent tant que leur action est en cours). Chaque couche déclare enCours() : ids des boutons dont l'action est en cours (entrées
   vides ignorées), lus dans l'état du jeu à chaque affichage : fin d'action, arrêt d'urgence et partie reprise compris. Le noyau pose seul la classe `mv` et l'état annoncé (aria).
   Une commande qui reste dans un état (AUTO / MANU, marche / arrêt) n'en fait pas partie. Une seule animation, sur la racine : tous les voyants sont en phase. Style ici : il marche avec toute page de jeu,
   et remplace l'ancien `button.pb.mv` de la page (0,6 s, déphasé). */
document.head.insertAdjacentHTML('beforeend','<style>:root{--voyant:1}@keyframes voyant{0%,49.9%{--voyant:1}50%,100%{--voyant:0}}:root.voyants{animation:voyant 1s linear infinite}'+
  '@media (prefers-reduced-motion:reduce){:root.voyants{animation:none}}'+
  'button.mv,button.mv:disabled,#lRes.blink{animation:none!important;opacity:1!important;filter:brightness(calc(.7 + .85*var(--voyant)))!important}button.mv.lit{filter:brightness(calc(.55 + .5*var(--voyant)))!important}'+
  'button.mv,button.pb.mv:disabled{box-shadow:0 3px 0 #0e0f12,0 0 14px rgba(255,226,160,calc(.75*var(--voyant)))!important}</style>');
const enCours=()=>{const S=new Set([].concat(...appel('enCours')).filter(Boolean).map($).filter(Boolean));
  if(evacOn())S.add($('bEvac'));
  for(const [k,id] of ANN_B)if($(id)&&annonceEnCours(k))S.add($(id));
  if(G.job&&!G.job.t)for(const b of document.querySelectorAll('[data-act=job]'))if(b.dataset.arg===G.job.type)S.add(b); // travaux d'un train : bouton du type
  return S;};
function uiEnCours(){const S=enCours();
  for(const b of document.querySelectorAll('button.mv'))if(!S.has(b)){b.classList.remove('mv');b.removeAttribute('aria-busy');b.removeAttribute('aria-description');}
  for(const b of S)if(!b.classList.contains('mv')){b.classList.add('mv');b.setAttribute('aria-busy','true');b.setAttribute('aria-description','Action en cours');}
  document.documentElement.classList.toggle('voyants',S.size>0);}
function ui(){
  {const e=$('hDebit');if(e)e.textContent=debit()+'/h';}
  $('hTime').textContent=fmtTime(G.time);
  $('hWx').textContent=METEO.nom[G.wx.type];
  $('hMoneyBox').style.display=G.sandbox?'none':'';$('hMode').style.display=G.sandbox?'':'none';$('hMoney').textContent=Math.round(G.money).toLocaleString('fr-FR')+' €';
  $('hSat').textContent=Math.round(G.sat)+' %';
  $('hQueue').textContent=G.queue.length+'/'+Math.floor(QLEN/SP);
  $('hRiders').textContent=G.stats.riders;
  for(const b of document.querySelectorAll('[data-act=speed]'))b.classList.toggle('on',G.speed===+b.dataset.arg);
  $('bOpen').classList.toggle('lit',G.open);$('bOpen').disabled=!G.open&&G.over;
  if($('bAuto'))$('bAuto').classList.toggle('manu',G.auto===false); // bouton tournant Auto · Manuel, commun à tous les types (style : button.sel de la page du jeu)
  $('bEvac').disabled=!evacCan();for(const [k,id] of ANN_B)if($(id))$(id).disabled=annonceImpossible(k);
  {const ev=evacOn(),bk=[...EVW.bars.keys()];$('lEvac').className='lamp'+(!ev?' off':bk.length?' err':' occ');$('lEvacT').textContent=bk.length?'Évacuation bloquée — barrière n° '+bk.map(k=>k.replace(/^b/,'')).join(', '):'Évacuation en cours';} // issue #41 : voyant d'évacuation (ambre = en cours, rouge clignotant = bloquée par une barrière fermée)
  $('tech').textContent=G.job?G.job.label:'Équipe technique disponible';
  $('techBar').style.width=G.job?(100*(1-G.job.rem/G.job.dur))+'%':'0%';
  $('techTxt').textContent=G.job?Math.ceil(G.job.rem)+' s restantes':'';
  if(document.body.classList.contains('fs')){ // barre du plein écran : heure, file, quai, dernier message du journal
    $('fsHud').textContent=fmtTime(G.time)+' · Débit '+debit()+'/h · File '+G.queue.length+appel('hud').join('')+' · '+Math.round(G.money).toLocaleString('fr-FR')+' €';
    const m=$('log').firstElementChild;$('fsMsg').textContent=m&&m.lastChild?m.firstChild.textContent+' '+m.lastChild.textContent:'';$('fsMsg').className=m?m.className:'';
    $('bDesk').classList.toggle('on',document.body.classList.contains('fsdesk'));}
  for(const b of document.querySelectorAll('#cams button[data-act=cam]'))b.classList.toggle('on',b.dataset.arg===cam.key);uiSuivi();
  $('bRoof').classList.toggle('on',!!G.roofOff);$('bRoof').textContent=G.roofOff?'Toits retirés':'Toits en place';
  $('bHideSt').classList.toggle('on',!!G.hideSt);$('bHideSt').textContent=G.hideSt?'Gare masquée':'Masquer la gare';uiNiveaux();
  uiEntretien();appel('ui'); // pupitre et voyants du type
  uiEnCours();
  uiBulle();
}
/* Texte d'aide des boutons au passage de la souris, commun à tous les types (propriétaire, 31/12) : l'infobulle du navigateur se ferme à chaque changement de `title` (compte à rebours d'une
   révision, usure…). Tant que la souris est sur l'élément, son `title` est donc retiré de la page et affiché ici : `e.title=…` met à jour la bulle ouverte ; `title` est rendu quand la souris part. */
const BULLE=document.createElement('div');BULLE.id='bulle';BULLE.setAttribute('role','tooltip');BULLE.hidden=true;
BULLE.style.cssText='position:fixed;z-index:9999;pointer-events:none;max-width:300px;padding:5px 8px;border-radius:3px;border:1px solid #4a5260;background:#1b2028;color:#e4e7eb;font:12px/1.4 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.45);white-space:pre-line';
const BULLE_DELAI=500; // ms, comme les navigateurs
let bulleE=null,bulleT='',bulleD=0; // élément survolé, son texte, début du survol
function bulleRend(){if(!bulleE)return;const e=bulleE;bulleE=null;delete e.title;if(!e.hasAttribute('title'))e.title=bulleT;BULLE.hidden=true;}
function bullePrend(e){bulleE=e;bulleT=e.title;bulleD=performance.now();e.removeAttribute('title');Object.defineProperty(e,'title',{configurable:true,get:()=>bulleT,set:v=>{bulleT=String(v);}});}
function uiBulle(){
  const q=matchMedia('(hover:hover)').matches?[...document.querySelectorAll('#side [title]:hover')].pop():null; // le plus intérieur ; `:hover` vaut aussi pour un bouton grisé
  if(bulleE&&(!bulleE.isConnected||!bulleE.matches(':hover')||(q&&q!==bulleE&&bulleE.contains(q))))bulleRend();
  if(!bulleE){if(!q)return;bullePrend(q);}
  if(bulleE.hasAttribute('title')){bulleT=bulleE.getAttribute('title');bulleE.removeAttribute('title');} // réécrit par setAttribute
  if(!bulleT||performance.now()-bulleD<BULLE_DELAI){BULLE.hidden=true;return;}
  const P=document.fullscreenElement||document.webkitFullscreenElement||document.body;if(BULLE.parentNode!==P)P.appendChild(BULLE);
  if(BULLE.textContent!==bulleT)BULLE.textContent=bulleT;
  BULLE.hidden=false;const r=bulleE.getBoundingClientRect(),w=BULLE.offsetWidth,h=BULLE.offsetHeight; // sous le bouton, au-dessus si la place manque, jamais hors de l'écran
  BULLE.style.left=Math.max(4,Math.min(innerWidth-w-4,r.left+r.width/2-w/2))+'px';BULLE.style.top=(r.bottom+6+h<=innerHeight?r.bottom+6:Math.max(4,r.top-h-6))+'px';
}
document.addEventListener('pointerover',uiBulle); // sans attendre le prochain affichage

/* Liste des véhicules au pupitre, commune aux trains et aux bateaux : une phrase et une case par véhicule (couleur = état ; bord blanc = choisi). cases : le HTML, id des cases = pre + rang ; uiCase : l'état d'une case */
const doigtPupitre=()=>matchMedia('(pointer:coarse)').matches;
const casesVehicules=(n,pre,idTxt,action)=>'<p class="note" id="'+idTxt+'" style="margin:4px 0"></p><div id="'+pre+'" style="display:grid;grid-template-columns:repeat(auto-fill,minmax('+(doigtPupitre()?44:32)+'px,1fr));gap:4px;margin-bottom:8px">'
  +Array.from({length:n},(_,i)=>'<button data-act="'+action+'" data-arg="'+i+'" id="'+pre+i+'" style="font-size:11px;min-height:'+(doigtPupitre()?44:28)+'px;border-radius:3px;padding:0;border:2px solid transparent;color:#10151c"></button>').join('')+'</div>';
function bar(id,v){$(id).style.width=v+'%';$(id).style.background=v<50?'var(--ok)':v<80?'var(--warn)':'var(--bad)';$(id+'T').textContent='Usure '+Math.round(v)+' %';}
function uiCase(pre,i,titre,fond,choisi,pale){const e=$(pre+i);e.textContent=i+1;e.title=titre;e.style.background=fond;e.style.opacity=pale?.45:1;e.style.borderColor=choisi?'#fff':'transparent';}
/* ══════════ MOBILE ET PLEIN ÉCRAN : onglets Carte / Pupitre / Journal, mode « dm » (téléphone, tablette étroite) ══════════ */
const MQ=matchMedia('(max-width:900px), (max-height:520px) and (orientation:landscape)');
function setTab(t){
  const b=document.body;if(t===b.dataset.tab&&t!=='carte')t='carte';
  b.dataset.tab=t;for(const x of document.querySelectorAll('#tabs button'))x.classList.toggle('on',x.dataset.arg===t);
}
function layoutVars(){ // hauteurs réelles de l'en-tête et de la barre du plein écran (le tiroir se place dessous en paysage)
  const b=document.body,h=document.querySelector('header'),f=$('fsBar');
  b.style.setProperty('--st',h.offsetHeight+'px');if(f.offsetHeight)b.style.setProperty('--fsh',f.offsetHeight+'px');
}
function setDm(){document.body.classList.toggle('dm',MQ.matches);layoutVars();}
document.body.dataset.tab='carte';setDm();
if(MQ.addEventListener)MQ.addEventListener('change',setDm);else MQ.addListener(setDm);
if(window.ResizeObserver){const ro=new ResizeObserver(layoutVars);ro.observe(document.querySelector('header'));ro.observe($('fsBar'));}
addEventListener('resize',layoutVars);
