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
/* Mode « dans le lieu » (?dans=lieu, docs/ref/lieu-complet.md, étape 1) : l'attraction est ouverte dans un cadre de la page du lieu (tools/jeu/lieu.html). ESTIMÉ minimal : un bouton « Retour au lieu » et deux messages
   à la page parente, postMessage({quoi:'pret'|'ferme', el}) (el = paramètre `el` de l'adresse) ; Échap ferme aussi (sauf plein écran de la carte, qu'il quitte d'abord). Rien d'autre ne change : même partie, même sauvegarde.
   Sans ?dans=lieu ou hors cadre : aucun effet. La page du lieu détruit le cadre après « ferme » ; la partie est enregistrée juste avant (même fonction que la fermeture de la page). */
(function(){
  if(!/[?&]dans=lieu(&|$)/.test(location.search)||window.parent===window)return;
  const m=/[?&]el=([a-z0-9_-]+)/i.exec(location.search),el=m?m[1]:'';
  const dire=quoi=>{try{window.parent.postMessage({quoi,el},'*');}catch(e){}};
  const ferme=()=>{try{dispatchEvent(new Event('pagehide'));}catch(e){}dire('ferme');};
  const b=document.createElement('button');b.id='bRetourLieu';b.textContent='Retour au lieu';b.title='Fermer l\'attraction et revenir à la carte du lieu (Échap)';b.onclick=ferme;
  const h=document.querySelector('header'),a=document.querySelector('header h1 a');if(a)a.style.display='none'; // l'ancien lien « ← » quitterait la page du lieu : remplacé par le bouton
  if(h)h.insertBefore(b,h.firstChild);else{b.style.cssText='position:fixed;left:8px;top:8px;z-index:50';document.body.appendChild(b);}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!(typeof fsOn!=='undefined'&&fsOn))ferme();},true);
  dire('pret');
})();
