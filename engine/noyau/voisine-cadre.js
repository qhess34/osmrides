'use strict';
/* Attraction voisine, côté cadre (docs/plans/attractions-voisines.md) : dernier fichier du noyau chargé dans le cadre caché d'une voisine (engine/moteur.js, window.T2Z_VOISINE), à la place de
   l'étape « fin » : ni boucle, ni partie, ni sauvegarde. La page qui joue (voisines.js) lui prête son contexte de dessin et sa caméra ; rien ne tourne ici. Chaque type vide ce qui vit
   (véhicules, opérateurs, visiteurs) dans son crochet `figer` (<couche>/voisine.js). */
window.VOISINE={
  fige(){appel('figer');look();figeDirect=true;},
  regle(c,o){ctx=c;Object.assign(cam,o.cam);DPR=o.DPR;roofA=o.roofA;}, // contexte de la page, caméra dans le repère d'ici, toits (tunnels) effacés comme là-bas
  dessin:(e,D)=>appel('dessin',e,D),
  objets(vis){const L=[];appel('objets',L,0,vis);return L;},
  emprise:o=>fournit('empriseObjet',null,o),
  trace(o,s){for(const e of EXTENSIONS)if(e.dessinObjet&&e.dessinObjet(o,s))return;},
  // voies de l'attraction seule (circuit, garage, rails mobiles, décoratives), sans ses propres voisines : ce que la page ne trace plus en double
  voies:()=>voiesTrain().filter(P=>!(OSM.others||[]).some(q=>(q.p||q)===P)).concat(...appel('voiesHorsCircuit')),
  survoles:()=>OSM.feats.filter(f=>/^building/.test(f.k)&&f.c&&vrai('sousVoie',f.p)).map(f=>f.id), // bâtiments que sa voie survole
  presVoie:(x,z,r)=>vrai('presDeLaVoie',x,z,r),
  rocher:P=>fournit('hauteurRocher',null,P)};
