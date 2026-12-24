'use strict';
/* ══════════ INTERFACE : en-tête, journal, boutons communs (le pupitre propre au type : appel('ui')) ══════════ */
{const r=$('hWx'),b=r&&r.closest('.stat');if(b&&!$('hDebit'))b.insertAdjacentHTML('beforebegin','<div class="stat" title="Passagers transportés par heure réelle, sur les 10 dernières minutes">Débit <b id="hDebit">0/h</b></div>');}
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
  $('bEvac').disabled=!evacCan();
  {const ev=evacOn(),bk=[...EVW.bars.keys()];$('lEvac').className='lamp'+(!ev?' off':bk.length?' err':' occ');$('lEvacT').textContent=bk.length?'Évacuation bloquée — barrière n° '+bk.map(k=>k.replace(/^b/,'')).join(', '):'Évacuation en cours';} // issue #41 : voyant d'évacuation (ambre = en cours, rouge clignotant = bloquée par une barrière fermée)
  $('tech').textContent=G.job?G.job.label:'Équipe technique disponible';
  $('techBar').style.width=G.job?(100*(1-G.job.rem/G.job.dur))+'%':'0%';
  $('techTxt').textContent=G.job?Math.ceil(G.job.rem)+' s restantes':'';
  if(document.body.classList.contains('fs')){ // barre du plein écran : heure, file, quai, dernier message du journal
    $('fsHud').textContent=fmtTime(G.time)+' · Débit '+debit()+'/h · File '+G.queue.length+appel('hud').join('')+' · '+Math.round(G.money).toLocaleString('fr-FR')+' €';
    const m=$('log').firstElementChild;$('fsMsg').textContent=m&&m.lastChild?m.firstChild.textContent+' '+m.lastChild.textContent:'';$('fsMsg').className=m?m.className:'';
    $('bDesk').classList.toggle('on',document.body.classList.contains('fsdesk'));}
  for(const b of document.querySelectorAll('#cams button[data-act=cam]'))b.classList.toggle('on',b.dataset.arg===cam.key);
  $('bRoof').classList.toggle('on',!!G.roofOff);$('bRoof').textContent=G.roofOff?'Toits retirés':'Toits en place';
  $('bHideSt').classList.toggle('on',!!G.hideSt);$('bHideSt').textContent=G.hideSt?'Gare masquée':'Masquer la gare';
  appel('ui'); // pupitre et voyants du type
}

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
