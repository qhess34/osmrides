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
   Sans ?dans=lieu ou hors cadre : aucun effet. La page du lieu détruit le cadre après « ferme ». */
const DELTA_MS=250;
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
  const ecoute=ev=>{const e=ev.data;if(ev.source!==window.parent||!e||e.quoi!=='etat'||(e.el&&e.el!==el))return;
    if(!ref)ref=photo();vol=vol.filter(d=>d.n>(e.vu||0));
    const somme=k=>vol.reduce((a,d)=>a+d[k],0),loc={money:G.money-ref.money,sat:G.sat-ref.sat};
    if(isFinite(e.heure))G.time=e.heure;
    if(e.wx&&e.wx.type){const avant=G.wx.type;Object.assign(G.wx,e.wx);
      const b=G.wx.type;meteoDit(avant===b?'':b==='clear'?(avant==='storm'?'stormEnd':''):b);} // même journal que la météo propre
    if(isFinite(e.argent)){ref.money=e.argent+somme('argent');G.money=ref.money+loc.money;}
    if(isFinite(e.satisfaction)){ref.sat=e.satisfaction+somme('satisfaction');G.sat=clamp(ref.sat+loc.sat,0,100);}
  };
  const ferme=()=>{try{dispatchEvent(new Event('pagehide'));}catch(e){}envoie();dire('ferme');};
  const b=document.createElement('button');b.id='bRetourLieu';b.textContent='Retour au lieu';b.title='Fermer l\'attraction et revenir à la carte du lieu (Échap)';b.onclick=ferme;
  const h=document.querySelector('header'),a=document.querySelector('header h1 a');if(a)a.style.display='none'; // l'ancien lien « ← » quitterait la page du lieu : remplacé par le bouton
  if(h)h.insertBefore(b,h.firstChild);else{b.style.cssText='position:fixed;left:8px;top:8px;z-index:50';document.body.appendChild(b);}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!(typeof fsOn!=='undefined'&&fsOn))ferme();},true);
  addEventListener('t2z-moteur-charge',()=>{addEventListener('message',ecoute);setInterval(envoie,DELTA_MS);dire('pret');},{once:true});
})();
