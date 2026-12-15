'use strict';
/* ══════════ BOUCLE ET DÉMARRAGE ══════════ */
let last=performance.now(),uiT=0;
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  const modal=!$('mHelp').classList.contains('hidden')||!$('mBil').classList.contains('hidden')||!$('mNew').classList.contains('hidden');
  if(!modal)for(let i=0;i<G.speed;i++)step(dt);
  render(modal?0:dt);
  uiT+=dt;if(uiT>.12){uiT=0;ui();}
  requestAnimationFrame(frame);
}
document.title=SITE.title+' — Simulateur d\'exploitation';$('ttl').textContent=SITE.title;$('helpTtl').textContent=SITE.title+' — à vous les commandes';
log('Bienvenue sur '+SITE.title+' !'+appel('accueil').map(t=>' '+t+'.').join('')+' Ouvrez l\'entrée pour commencer.','good');
ui();requestAnimationFrame(frame);
Object.assign(window,{G,act,step,cam,render,ui});
/* Mode « dans le lieu » (?dans=lieu dans un cadre, HOTE de noyau/partie.js ; docs/ref/lieu-complet.md, étapes 1 et 2) : l'attraction est ouverte dans un cadre de la page du lieu
   (tools/jeu/lieu.html). Bouton « Retour au lieu » (Échap aussi, sauf plein écran de la carte, quitté d'abord) ; la partie est enregistrée juste avant (même fonction que la fermeture de la page).
   Messages, tous avec el = paramètre `el` de l'adresse :
   - cadre → page : {quoi:'pret'} une fois tout le moteur chargé et la partie relue (évènement t2z-moteur-charge de engine/moteur.js) ; {quoi:'ferme'} au retour ; {quoi:'delta', n, argent, satisfaction, bilan:{riders, income, costs, fines, quits, turned, disp}, vitesse}
     toutes les DELTA_MS ms s'il y a du nouveau, et juste avant 'ferme' : variations depuis l'envoi précédent (n = numéro d'envoi), vitesse choisie par le joueur dans le jeu ;
   - page → cadre : {quoi:'etat', heure, jour, wx, argent, satisfaction, vu} : l'état commun du lieu, adopté tel quel pour l'heure et la météo ; argent et satisfaction = ceux de la page
     plus les variations envoyées qu'elle n'a pas encore vues (vu = dernier n reçu) et celles pas encore envoyées : rien ne se perd ni ne se compte deux fois.
   Sans ?dans=lieu ou hors cadre : aucun effet. La page du lieu détruit le cadre après « ferme ».
   Étape 3 (régime estimé, noyau/estime.js) :
   - cadre → page : {quoi:'profil', …lieuProfil()} chaque seconde et juste avant 'ferme' (après le dernier 'delta') : état réel et paramètres mesurés de l'attraction ;
   - page → cadre : {quoi:'etat-attraction', etat} juste après 'pret' (avant le premier 'etat') : état tenu par la page pendant que l'attraction était estimée, repris par lieuReprise ;
     {quoi:'fermer'} : la page demande la fermeture (Échap sur la page, autre attraction ouverte) : même chose que « Retour au lieu », pour que rien ne se perde.
   lieuProfil() et lieuReprise() existent aussi hors du lieu (micro-tests du banc), sans effet tant qu'on ne les appelle pas. */
const DELTA_MS=250,PROFIL_MS=1000;
/* Profil de l'attraction pour la page du lieu : partie commune (entrée, file, barrières, affluence, patience) et ce que le type sait (fournit('profilLieu') : places, intervalle et tour mesurés,
   trains en service, usures, pannes et leurs lois ; fournit('attenteLieu') : visiteurs aux places d'attente, passagers assis). file = tous ceux qui attendent (file, accès, places d'attente). */
// durée du trajet d'un arrivant jusqu'au quai, file libre : accès (longueur moyenne, pondérée comme approach()) à ESTIME.VACCES, puis la file (QLEN) à ESTIME.VFILE
function lieuTrajet(){let l=0,w=0;for(const a of SITE.approach){const P=a.pts;let d=0;for(let i=1;i<P.length;i++)d+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);l+=a.w*d;w+=a.w;}
  return (w?l/w:0)/ESTIME.VACCES+QLEN/ESTIME.VFILE;}
function lieuProfil(){const q=fournit('attenteLieu',null)||{quai:0,abord:0},b={};for(const x of BARS)b[x.key]=!!x.open;
  return Object.assign({ouvert:!!G.open,file:G.queue.length+q.quai,abord:q.abord,barrieres:b,fileOuverte:QOUV,longFile:QLEN,trajet:lieuTrajet(),affluence:G.crowd,patience:G.patL,bacASable:!!G.sandbox},fournit('profilLieu',{}));}
/* État tenu par la page du lieu, repris à l'ouverture (régime estimé → plein détail) : entrée, barrières, affluence, patience, usures et pannes (couche du type, repriseLieu) ; la file est
   REFAITE à e.file visiteurs (places d'attente et sièges vidés : videLieu), pour que personne ne soit créé ni perdu ; les trains restent où la partie de l'attraction les a laissés. */
function lieuReprise(e){if(!e||typeof e!=='object')return;
  if(typeof e.ouvert==='boolean')G.open=e.ouvert;
  if(e.barrieres&&typeof e.barrieres==='object'){for(const b of BARS)if(b.key in e.barrieres){b.open=!!e.barrieres[b.key];b.t=b.open?0:1;b.wq=null;}qRoute();}
  if(isFinite(e.affluence)&&e.affluence>=0){G.crowd=+e.affluence;$('crowd').value=Math.round(G.crowd*100);$('crowd').dispatchEvent(new Event('input'));}
  if(e.patience>=0&&e.patience<=5){G.patL=+e.patience;$('patL').value=G.patL;$('patL').dispatchEvent(new Event('input'));}
  appel('repriseLieu',e);
  if(isFinite(e.file)){clearQueue();G.walkers=G.walkers.filter(k=>k.kind!=='wait'&&k.kind!=='board');appel('videLieu');fileRemplir(Math.max(0,Math.round(e.file)));}
  ui();}
(function(){
  if(!HOTE)return;
  const m=/[?&]el=([a-z0-9_-]+)/i.exec(location.search),el=m?m[1]:'';
  const dire=(quoi,o)=>{try{window.parent.postMessage(Object.assign({quoi,el},o),'*');}catch(e){}};
  const BIL=['riders','income','costs','fines','quits','turned','disp'];
  const photo=()=>({money:G.money,sat:G.sat,s:BIL.map(k=>G.stats[k]||0)});
  let ref=null,n=0,vol=[],vit=-1; // ref : valeurs au dernier envoi ou à la dernière adoption (rien n'est envoyé avant le premier état reçu : la partie relue est remplacée par l'état commun) ; vol : variations envoyées pas encore vues par la page
  function envoie(){if(!ref)return;
    const p=photo(),d={argent:p.money-ref.money,satisfaction:p.sat-ref.sat,bilan:{}};let rien=!d.argent&&!d.satisfaction&&vit===G.speed;
    BIL.forEach((k,i)=>{const v=p.s[i]-ref.s[i];if(v){d.bilan[k]=v;rien=false;}});
    if(rien)return;
    d.n=++n;d.vitesse=vit=G.speed;vol.push(d);ref=p;dire('delta',d);
  }
  const ecoute=ev=>{const e=ev.data;if(ev.source!==window.parent||!e||(e.el&&e.el!==el))return;
    if(e.quoi==='etat-attraction'){lieuReprise(e.etat);return;}if(e.quoi==='fermer'){ferme();return;}if(e.quoi!=='etat')return;
    if(!ref)ref=photo();vol=vol.filter(d=>d.n>(e.vu||0));
    const somme=k=>vol.reduce((a,d)=>a+d[k],0),loc={money:G.money-ref.money,sat:G.sat-ref.sat};
    if(isFinite(e.heure))G.time=e.heure;
    if(e.wx&&e.wx.type){const avant=G.wx.type;Object.assign(G.wx,e.wx);
      const b=G.wx.type;meteoDit(avant===b?'':b==='clear'?(avant==='storm'?'stormEnd':''):b);} // même journal que la météo propre
    if(isFinite(e.argent)){ref.money=e.argent+somme('argent');G.money=ref.money+loc.money;}
    if(isFinite(e.satisfaction)){ref.sat=e.satisfaction+somme('satisfaction');G.sat=clamp(ref.sat+loc.sat,0,100);}
  };
  const profil=()=>{if(ref)dire('profil',lieuProfil());}; // rien avant le premier état reçu (comme les variations)
  let fini=false;const ferme=()=>{if(fini)return;fini=true;try{dispatchEvent(new Event('pagehide'));}catch(e){}envoie();profil();dire('ferme');};
  const b=document.createElement('button');b.id='bRetourLieu';b.textContent='Retour au lieu';b.title='Fermer l\'attraction et revenir à la carte du lieu (Échap)';b.onclick=ferme;
  const h=document.querySelector('header'),a=document.querySelector('header h1 a');if(a)a.style.display='none'; // l'ancien lien « ← » quitterait la page du lieu : remplacé par le bouton
  if(h)h.insertBefore(b,h.firstChild);else{b.style.cssText='position:fixed;left:8px;top:8px;z-index:50';document.body.appendChild(b);}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!(typeof fsOn!=='undefined'&&fsOn))ferme();},true);
  addEventListener('t2z-moteur-charge',()=>{addEventListener('message',ecoute);setInterval(envoie,DELTA_MS);setInterval(profil,PROFIL_MS);dire('pret');},{once:true});
})();
