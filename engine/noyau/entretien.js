'use strict';
/* ══════════ ENTRETIEN ET PANNES, communs à tous les types (docs/ref/entretien.md) ══════════
   Un type déclare ses équipements (lift, freins, tapis de gare…) par equipement({…}) ; ici, une fois pour tous : usure, tirage des pannes, travaux de l'équipe technique (JOBS, base.js),
   cartes « Maintenance » du pupitre, bac à sable, sauvegarde (G.wear et un champ de G par panne), régime estimé de la page du lieu ; puis l'usure et la révision des véhicules.
   Lois et travaux : valeurs du jeu, ESTIMÉES. Lois lues par ESTIME.tirage (estime.js) : parTour = usure ajoutée à chaque passage d'un véhicule ; panne tirée si l'usure dépasse seuil, probabilité
   p × ((usure − seuil) / plage)² (loi 'carre') ou p × (usure − seuil) / plage (loi 'lin') ; bloque : usure qui interdit les départs. */
const USURES={lift:{parTour:2.2,seuil:40,plage:60,p:.35,loi:'carre'},frein:{parTour:1.6,seuil:50,plage:50,p:.3,loi:'carre'}}; // pour un train de montagnes russes
const TRAVAUX={lift:{fix:{dur:18,cost:250},rev:{dur:30,cost:450}},frein:{fix:{dur:14,cost:200},rev:{dur:25,cost:350}}}; // s, €
const USURE_FIX=15; // usure en moins après un dépannage
/* equipement({cle (usure : G.wear[cle]), id (éléments du pupitre : w<id>), nom, u0 (usure de départ), risque ({parTour, …, panne : champ de G vrai pendant la panne}), poste() ([x, z] de l'équipe technique, sans SITE.jobsites),
     fix, rev : travaux {type (nom dans JOBS), label, bouton, dur, cost, lock, ok(), dit (journal à la fin), aide (condition, en infobulle)}}) ; fix : seulement s'il peut tomber en panne */
const EQUIPEMENTS=[];G.wear={};
function equipement(e){const R=e.risque,p=R.panne;EQUIPEMENTS.push(e);G.wear[e.cle]=e.u0||0;if(p)G[p]=false;
  const travail=(j,ok,usure)=>{JOBS[j.type]={label:j.label,dur:j.dur,cost:j.cost,lock:j.lock,ok,fin(){if(p)G[p]=false;G.wear[e.cle]=usure();log(j.dit,'good');}};};
  if(e.fix)travail(e.fix,()=>G[p],()=>Math.max(0,G.wear[e.cle]-USURE_FIX));
  travail(e.rev,e.rev.ok,()=>0);return e;}
const equip=cle=>EQUIPEMENTS.find(e=>e.cle===cle);
const useEquip=cle=>G.wear[cle]=Math.min(100,(G.wear[cle]||0)+equip(cle).risque.parTour);
const tirePanne=cle=>ESTIME.tirage(equip(cle).risque,G.wear[cle],Math.random);
function tombeEnPanne(cle,msg){G[equip(cle).risque.panne]=true;sfx.alarm();log(msg,'bad');}
const enPanne=()=>EQUIPEMENTS.filter(e=>e.risque.panne&&G[e.risque.panne]);
const equipEnRevision=cle=>{const e=G.job&&equip(cle);return !!e&&G.job.type===e.rev.type;};
const equipArrete=cle=>{const e=equip(cle);return !!e&&(!!(e.risque.panne&&G[e.risque.panne])||equipEnRevision(cle));}; // en panne, ou en révision
function bacASableEquip(){for(const e of EQUIPEMENTS){G.wear[e.cle]=0;if(e.risque.panne)G[e.risque.panne]=false;}}
// page du lieu (profilLieu, repriseLieu du type) : usures, pannes et leurs lois
const profilEquip=()=>{const u={},p={};for(const e of EQUIPEMENTS){u[e.cle]=G.wear[e.cle];if(e.risque.panne)p[e.risque.panne]=!!G[e.risque.panne];}
  return {usures:u,pannes:Object.assign(p,{estop:!!G.estop}),risques:EQUIPEMENTS.map(e=>Object.assign({cle:e.cle},e.risque))};};
function repriseEquip(e){for(const q of EQUIPEMENTS){const p=q.risque.panne;if(e.usures&&isFinite(e.usures[q.cle]))G.wear[q.cle]=clamp(+e.usures[q.cle],0,100);if(p&&e.pannes&&typeof e.pannes[p]==='boolean')G[p]=e.pannes[p];}
  if(e.pannes&&typeof e.pannes.estop==='boolean')G.estop=e.pannes.estop;}
const posteTravail=j=>{const e=EQUIPEMENTS.find(e=>e.poste&&(e.rev.type===j||e.fix&&e.fix.type===j));return e?e.poste():SITE.jobsites&&SITE.jobsites[j];};
/* Pupitre, section « Maintenance » : une carte par équipement (usure, Dépanner, Réviser), à la place de celles écrites dans la page du jeu ; aide : textes.entretien du type */
let cartesFaites=-1;
const idTravail=j=>'b'+j.type[0].toUpperCase()+j.type.slice(1);
function cartesEntretien(){const s=$('tech').closest('section');cartesFaites=EQUIPEMENTS.length;for(const c of s.querySelectorAll('.card,.note'))c.remove();
  const b=j=>`<button id="${idTravail(j)}" data-act="job" data-arg="${j.type}">${j.bouton} (${j.cost} €)</button>`;
  s.insertAdjacentHTML('beforeend',EQUIPEMENTS.map(e=>`<div class="card"><div class="name" id="n${e.id}"></div><div class="bar"><i id="w${e.id}"></i><span id="w${e.id}T"></span></div><div class="row">${(e.fix?b(e.fix):'')+b(e.rev)}</div></div>`).join('')
    +'<div class="note">Une seule équipe technique : une intervention à la fois. '+texte('entretien','')+'</div>');
  for(const e of EQUIPEMENTS)$('n'+e.id).textContent=e.nom;}
function uiEntretien(){if(cartesFaites!==EQUIPEMENTS.length)cartesEntretien();
  for(const e of EQUIPEMENTS){bar('w'+e.id,G.wear[e.cle]||0);if(e.risque.panne&&G[e.risque.panne])$('w'+e.id+'T').textContent+=' — en panne';
    for(const j of [e.fix,e.rev])if(j){const q=$(idTravail(j)),non=!JOBS[j.type].ok();q.disabled=!!G.job||non;q.title=non&&j.aide||'';}}}
/* ── Véhicules (trains, bateaux) : v.wear (usure, %), v.hs (hors service), v.rev (s de révision restantes) ; R = {parTour, revoir (révision conseillée), …} */
const etatVehicule=(v,R)=>v.rev>0?'en révision':v.hs?'hors service':v.wear>=80?'révision urgente':v.wear>=R.revoir?'à réviser':'bon état';
function useVehicule(v,R,nom,conseil){const w=v.wear;v.wear=Math.min(100,w+R.parTour);if(!G.sandbox&&w<R.revoir&&v.wear>=R.revoir)log(nom+' à réviser (usure '+Math.round(v.wear)+' %)'+conseil,'warn');}
function horsService(v,msg){v.hs=true;G.stats.avaries=(G.stats.avaries||0)+1;log(msg,'bad');}
function debutRevision(v,nom,duree,cout){pay(cout);v.rev=duree;log(nom+' en révision ('+duree+' s, '+cout+' €).');}
function finRevision(v,msg){v.rev=0;v.wear=0;v.hs=false;G.stats.rev=(G.stats.rev||0)+1;log(msg,'good');}
/* ── Mesures en jeu pour la page du lieu et l'attente affichée : durée d'un tour (arrivée en gare à l'arrivée suivante du même véhicule) et intervalle entre deux départs, en s de simulation (secSim) : moyennes des
   LAP_N dernières valeurs (ESTIMÉ : 8 ; un véhicule sorti du circuit entre deux arrivées n'en donne pas ; tours hors 30 à 600 s et intervalles hors 2 à 600 s écartés, ESTIMÉ). Par session, non sauvegardées. Avant le
   premier tour mesuré : SITE.lap (lecture seule, ancien réglage), sinon LAP_DEF (ESTIMÉ 150 s) ; intervalle : 0 avant deux départs. */
const secSim=()=>(G.played||0)/ESTIME.HORLOGE;
const LAP_N=8,LAP_DEF=150,lapsMes=[],depMes=[];let depT0=null;
const moyenneMes=L=>L.reduce((a,b)=>a+b,0)/L.length,mesure=(L,d,min)=>{if(d>=min&&d<=600){L.push(d);if(L.length>LAP_N)L.shift();}};
const intervalleMes=()=>depMes.length?moyenneMes(depMes):0,lapDur=()=>lapsMes.length?moyenneMes(lapsMes):(SITE.lap||LAP_DEF);
function departMesure(){const now=secSim();if(depT0!=null)mesure(depMes,now-depT0,2);depT0=now;}
function lapMesure(t){const now=secSim();if(t.lapT0!=null)mesure(lapsMes,now-t.lapT0,30);t.lapT0=now;}
