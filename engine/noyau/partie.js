'use strict';
/* Textes par défaut du moteur (orage, bilan), écrits dans le code avec le nom de l'attraction (SITE.title) ; plus réglables dans l'éditeur. SITE.text.<clé> (ancien réglage,
   tolérée en lecture) garde la priorité. */
const MSG_DEF={storm:()=>'Orage sur '+SITE.title+' ! Aucun train ne doit partir.',stormEnd:()=>'Orage terminé sur '+SITE.title+', l\'exploitation peut reprendre.',great:()=>'Excellente exploitation de '+SITE.title+' !'};
const msgSite=k=>(SITE.text&&SITE.text[k])||MSG_DEF[k]();
/* ══════════ MÉTÉO ET JOURNÉE ══════════ */
/* Dans le lieu (HOTE : ?dans=lieu dans un cadre de la page du lieu, docs/ref/lieu-complet.md étape 2) : la page est maîtresse de l'heure et de la météo ; le moteur ne tire plus de météo
   et n'avance plus G.time (adopteLieu, noyau/demarrage.js) ; G.played (temps d'exploitation propre à l'attraction) avance toujours. Sans ?dans=lieu : rien ne change. */
const HOTE=/[?&]dans=lieu(&|$)/.test(location.search)&&window.parent!==window;
function meteoDit(ev){ // journal d'un changement de météo (METEO.pas, noyau/meteo.js, ou météo reçue de la page du lieu)
  if(ev==='warn')log('🌩️ Orage en approche ! Suspendez les départs avant qu\'il n\'éclate.','warn');
  else if(ev==='rain')log('🌧️ Averse : moins de visiteurs, file moins patiente.');
  else if(ev==='storm')log(msgSite('storm'),'bad');
  else if(ev==='stormEnd')log('☀️ '+msgSite('stormEnd')+(G.estop?' L\'arrêt d\'urgence reste enclenché : désenclenchez-le pour redémarrer.':''),'good');
}
function updateWeather(dt){
  const w=G.wx;if(G.sandbox){w.type='clear';w.next=1e6;G.flash=0;return;}
  if(!HOTE)meteoDit(METEO.pas(w,dt));
  G.flash=Math.max(0,G.flash-dt*3);
  if(w.type==='storm'&&Math.random()<dt*.3){G.flash=1;sfx.thunder();if(typeof strike==='function')strike();}
}
/* Jeu continu (propriétaire, 17/11 : « supprime la notion de jours qui réinitialise tout ») : aucune fin de journée, rien n'est remis à zéro ;
   l'attraction ne ferme qu'au bouton du joueur. L'horloge tourne sur la plage d'ouverture T_OPEN…T_CLOSE et repart à T_OPEN (affluence continue au raccord,
   engine/queue.js hourF) ; G.played = minutes d'exploitation cumulées. L'horloge avance comme les trains (propriétaire, 22/12 : ESTIME.HORLOGE, une minute
   par 60 s de simulation ; les boutons ×2 à ×8 accélèrent le tout). Frais de fonctionnement : WAGE € par heure, prélevés en continu (G.wage = fraction due).
   Budget sous OVER € (carrière) : fin de partie à tout moment. */
/* Suivi de l'évacuation (issue #41, générique) : voyant « Évacuation en cours » du pupitre (#lEvac, engine/ui.js) tant que evacOn() ; à la fin, message au journal.
   Évacués arrêtés devant une barrière de file fermée (marcheur 'evac', k.bk = la barrière, engine/queue.js) : message qui nomme la barrière (numéro, tronçon,
   distance à l'entrée le long de la file), une fois, puis rappel toutes les EVAC_REM s de simulation tant qu'elle les retient ; barrière mise en
   évidence sur la carte (b.evHi, engine/render.js) jusqu'à son ouverture. État transitoire, non sauvegardé. */
const EVW={on:false,bars:new Map()},EVAC_REM=60;
function barWhere(b){let c=0;const fk=(e,l)=>(e===l.loop?'boucle':'raccourci')+(l.name?' « '+l.name+' »':'')+', ';
  for(const st of STAGES){const B=st.seg?[st.seg]:[st.fork.r||st.fork.short,st.fork.short,st.fork.loop];
    for(const e of B){const x=e.bx.find(x=>x.b===b&&!x.o);if(x)return (st.fork?fk(e,st.fork):'')+'à '+Math.round(c+x.d)+' m de l\'entrée de la file';}
    c+=B[0].len;}
  return 'à '+Math.round(Math.hypot(b.x-ENTRY0[0],b.z-ENTRY0[1]))+' m de l\'entrée de la file';}
const barName=b=>'barrière n° '+String(b.key).replace(/^b/,'')+' ('+barWhere(b)+')';
function evacTick(dt){const on=evacOn();
  for(const b of BARS)if(b.evHi&&b.open)b.evHi=false; // mise en évidence jusqu'à l'ouverture
  if(!on){if(EVW.on){EVW.on=false;EVW.bars.clear();for(const b of BARS)b.evHi=false;log('Évacuation terminée, la file peut reprendre'+(G.open?'.':' : l\'entrée est fermée, rouvrez-la.'),'good');}return;}
  EVW.on=true;const n=new Map();
  for(const k of G.walkers)if(k.kind==='evac'&&k.bk&&!k.bk.open&&BARS.includes(k.bk))n.set(k.bk.key,(n.get(k.bk.key)||0)+1);
  for(const key of [...EVW.bars.keys()])if(!n.has(key))EVW.bars.delete(key);
  for(const [key,c] of n){const b=BARS.find(b=>b.key===key),r=EVW.bars.get(key);b.evHi=true;
    if(!r){EVW.bars.set(key,{t:EVAC_REM});log('Évacuation bloquée : '+c+' évacué'+(c>1?'s attendent':' attend')+' devant la '+barName(b)+', fermée. Ouvrez-la d\'un clic sur la carte (barrière mise en évidence).','bad');}
    else if((r.t-=dt)<=0){r.t=EVAC_REM;log('Rappel : la '+barName(b)+' est fermée, '+c+' évacué'+(c>1?'s':'')+' bloqué'+(c>1?'s':'')+'. Personne n\'entre dans la file tant que l\'évacuation n\'est pas finie.','warn');}}}
const WAGE=ESTIME.SALAIRE,OVER=-2000; // WAGE : € par heure, commun avec le régime estimé (noyau/estime.js) // T_OPEN, T_CLOSE : horaires du lieu (engine/noyau/base.js)
/* Débit en direct (propriétaire 23/12, premier pas de la gamification) : passagers revenus en gare par heure (secondes de simulation). Fenêtre glissante DEB_F s, par tranches de DEB_T s ; avant une fenêtre pleine, le temps écoulé depuis l'ouverture (au moins 1 min). G.deb : {t, n : total déjà compté,
   b : tranches, k : tranche en cours, max : meilleur débit sur au moins 5 min, tot, dur : cumul pour la moyenne du bilan}. */
const DEB_F=600,DEB_T=10,debNeuf=()=>({t:0,n:G.stats.riders,b:[],max:0,tot:0,dur:0});
function pasDebit(dt){let d=G.deb;if(!d||!Array.isArray(d.b)||d.n>G.stats.riders||G.stats.riders-d.n>200)d=G.deb=debNeuf();
  const n=G.stats.riders-d.n;d.n=G.stats.riders;if(!d.b.length&&!G.open&&!n)return; // la mesure commence à l'ouverture
  if(G.open||n){d.dur+=dt;d.tot+=n;}
  d.t-=dt;if(d.t<=0||!d.b.length){d.t+=DEB_T;d.b.push(0);if(d.b.length>DEB_F/DEB_T)d.b.shift();if(d.b.length>=300/DEB_T)d.max=Math.max(d.max,debit());if(!G.open&&!d.b.some(Boolean)){d.b=[];return;}}
  d.b[d.b.length-1]+=n;}
function debit(){const d=G.deb;if(!d||!d.b.length)return 0;return Math.round(d.b.reduce((a,b)=>a+b,0)*3600/Math.max(60,d.b.length*DEB_T-Math.max(0,d.t)));}
const debitMoyen=()=>{const d=G.deb;return d&&d.dur>=60?Math.round(d.tot*3600/d.dur):0;};
/* Objectif : passagers par heure. SITE.goal s'il est réglé (GAME.site.goal, éditeur), sinon OBJ_PART du débit possible (ESTIMÉ), arrondi à la dizaine. Débit possible : ce que le type
   calcule (fournit('debitPossible') : places par véhicule et intervalle le plus court) ; type sans calcul : 0, donc aucun objectif. */
const OBJ_PART=.6;
const debitPossible=()=>Math.round(fournit('debitPossible',0)/10)*10;
const objectif=()=>SITE.goal>0?SITE.goal:Math.round(debitPossible()*OBJ_PART/10)*10;
function step(dt){
  const m=dt*ESTIME.HORLOGE;if(!HOTE){G.time+=m;if(G.time>=T_CLOSE)G.time-=T_CLOSE-T_OPEN;}G.played=(G.played||0)+m;
  if(!G.sandbox){G.wage=(G.wage||0)+dt*WAGE/3600;if(G.wage>=1){const n=Math.floor(G.wage);G.wage-=n;pay(n);}}
  if(G.sandbox){bacASableEquip();appel('bacASable');} // bac à sable : ni usure ni panne (chaque couche remet les siennes à zéro)
  updateWeather(dt);updateVisitors(dt);evacTick(dt);appel('step',dt);pasAnnonces(dt); // couches : quai, véhicules…
  pasDebit(dt);
  if(G.job){G.job.rem-=dt;if(G.job.rem<=0)finishJob();}
  if(!G.sandbox&&!G.over&&G.money<OVER){G.over=true;G.open=false;log('Le budget est dans le rouge : fin de partie.','bad');bilan();}
}
/* Bilan cumulé (bouton « Bilan » #bBil, fenêtre #mBil) ; fin de partie : même fenêtre, bouton Recommencer */
function bilan(){
  const s=G.stats,net=s.income-s.costs,pl=G.played||0,dm=debitMoyen(),goal=objectif(),pc=goal?Math.round(dm*100/goal):0;
  $('bTitle').textContent=G.over?'Fin de partie':'Bilan de l\'exploitation';
  $('bTable').innerHTML=[['Durée d\'exploitation',Math.floor(pl/60)+' h '+String(Math.floor(pl%60)).padStart(2,'0')],['Passagers transportés',s.riders],['Débit moyen',dm+' passagers par heure'],...(goal?[['Objectif',goal+' passagers par heure ('+pc+' % atteint)']]:[]),...(G.deb&&G.deb.max?[['Meilleur débit',G.deb.max+' passagers par heure']]:[]),...[].concat(...appel('bilan')),['Visiteurs repartis mécontents',s.quits],['Visiteurs refoulés (file pleine)',s.turned],
    ...(G.sandbox?[]:[['Recettes',s.income+' €'],['Dépenses (dont fonctionnement '+WAGE.toLocaleString('fr-FR')+' € par heure)',Math.round(s.costs)+' €'],['dont amendes',s.fines+' €'],
    ['Résultat',(net>=0?'+':'')+Math.round(net)+' €'],['Budget',Math.round(G.money)+' €']]),['Satisfaction',Math.round(G.sat)+' %']]
    .map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td></tr>').join('');
  $('bMsg').textContent=G.over?'Le budget est dans le rouge : la direction vous retire les clés de l\'attraction…'
    :(G.deb?G.deb.dur:0)<600?'Moins de 10 minutes d\'ouverture : bilan encore partiel.'
    :goal&&dm>=goal?msgSite('great'):dm>=goal/2?texte('bilanCorrect','Exploitation correcte.')
    :texte('bilanDifficile','Exploitation difficile. Ouvrez l\'entrée.');
  $('bBtn').textContent=G.over?'Recommencer':'Reprendre';
  $('mBil').classList.remove('hidden');
}
// texte propre au type (extension({textes:{…}})), sinon texte générique
function texte(k,d){for(const e of EXTENSIONS)if(e.textes&&e.textes[k]!=null)return e.textes[k];return d;}

/* ══════════ ACTIONS ET INTERFACE ══════════ */
function act(a,arg){
  if(a==='speed')G.speed=+arg;
  else if(a==='help')$('mHelp').classList.remove('hidden');
  else if(a==='closeHelp'){$('mHelp').classList.add('hidden');sfx.init();}
  else if(a==='mute'){const m=sfx.toggle();$('bMute').classList.toggle('on',!m);$('bMute').title=m?'Son coupé : cliquer pour l\'activer':'Son activé : cliquer pour le couper';}
  else if(a==='cam')setCam(arg);
  else if(a==='suivant')suivant();
  else if(a==='fs')setFs(!fsOn);
  else if(a==='fsdesk')document.body.classList.toggle('fsdesk');
  else if(a==='tab')setTab(arg);
  else if(a==='bilan')bilan();
  else if(a==='closeBil'){if(G.over){location.reload();return;}$('mBil').classList.add('hidden');}
  else if(a==='open'){if(!G.open&&G.over)return;G.open=!G.open;
    log(G.open?'Entrée ouverte : les visiteurs entrent dans la file.':'Entrée fermée : plus personne n\'entre. Les '+G.queue.filter(v=>v.mode==='q').length+' visiteurs déjà dans la file continuent d\'embarquer.',G.open?'good':'warn');}
  else if(a==='evac'){const nq=G.queue.length;if(!evacCan())return;if(!evacOn())annoncer('evacuation'); // évacuation : file à rebours ; puis chaque couche (places d'attente, véhicule à quai…)
    for(const v of G.queue)walker(backPath(v,true),v.ci,null,rnd(3,3.8),0,'evac');
    clearQueue();let n=nq,nt=0,ou='',suite='';for(const r of appel('evacuer')){n+=r.n||0;nt+=r.nt||0;ou+=r.ou||'';suite+=r.suite||'';}
    G.sat=clamp(G.sat-Math.min(8,(n+nt)*.03),0,100);log('File évacuée : '+n+' visiteurs'+ou+' ressortent par l\'entrée'+(suite||'.'),'warn');}
  else if(a==='roof'){G.roofOff=!G.roofOff;}
  else if(a==='hidest'){G.hideSt=!G.hideSt;} // « Masquer la gare » : bâtiment de gare, toits effaçables et couvertures (tunnels, rochers) masqués, couloirs couverts visibles
  else if(a==='niveau')nivBascule(arg); // affichage seulement (niveaux.js)
  else if(a==='annonce')annonceMain(arg);
  else if(a==='job')startJob(arg);
  else{for(const e of EXTENSIONS)if(e.actions&&typeof e.actions[a]==='function'){e.actions[a](arg);break;}} // actions du type (pupitre…)
  ui();
}
// quelque chose à évacuer (bouton bEvac) : file, marcheurs vers une place d'attente, ou ce que le type déclare
const evacCan=()=>!!(G.queue.length||vrai('aEvacuer')||G.walkers.some(k=>k.kind==='wait'));
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled){sfx.bouton();act(b.dataset.act,b.dataset.arg);}});
// patience des visiteurs (G.patL, niveau 0…5) : multiplie la patience tirée à l'arrivée (v.pat) ; le dernier niveau est infini (personne ne quitte la file)
const PAT_M=[.5,1,2,4,8,Infinity],PAT_N=['faible','normale','grande','très grande','extrême','infinie'];
// Aide : plus ouverte au lancement (propriétaire, 2026-11-17), seulement au bouton « ? » ; le son démarre au premier geste du joueur
{const once=()=>{sfx.init();removeEventListener('pointerdown',once);removeEventListener('keydown',once);};addEventListener('pointerdown',once);addEventListener('keydown',once);}
$('patL').addEventListener('input',e=>{G.patL=+e.target.value;$('patV').textContent=PAT_N[G.patL];});
$('crowd').addEventListener('input',e=>{G.crowd=e.target.value/100;const c=+e.target.value;
  $('crowdV').textContent=c+' % — '+(c===0?'parc vide':c<=50?'faible':c<=120?'normale':c<=200?'forte':'saturée');});
document.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();act('speed',G.speed?0:1);}});
