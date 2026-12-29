'use strict';
/* ══════════ ANNONCES AU MICRO (propriétaire, 25/12 ; docs/ref/sons.md) ══════════
   Textes du propriétaire, les mêmes pour tous les types. Écrites au journal, puis dites (carillon et voix : sfx.annonce, noyau/sons.js) si le son est activé ; une seule à la fois.
   - evacuation : bouton « Évacuer » de la file (act 'evac', partie.js), une fois par évacuation ;
   - panne : la couche du type répond vrai à passagersBloques() (véhicule occupé immobilisé par une panne ou l'arrêt d'urgence), une fois par arrêt, redite toutes les ANN_REPETE s réelles ;
   - reprise (propriétaire, 29/12) : fin d'un arrêt annoncé, plus de panne ni d'arrêt d'urgence ; une fois. Texte proposé, à valider. */
const ANNONCES={
  evacuation:'Chers visiteurs, suite à un incident sur l\'attraction, nous devons la fermer. Merci d\'évacuer la file d\'attente. Veuillez nous excuser pour la gêne occasionnée.',
  panne:'Chers visiteurs, l\'attraction est momentanément arrêtée, pour votre sécurité, veuillez rester assis dans les embarcations.',
  reprise:'Chers visiteurs, l\'attraction redémarre. Merci de rester bien assis dans les embarcations. Nous vous remercions de votre patience.'};
const ANN_REPETE=90,ANN_DELAI=1.5; // s : entre deux rappels ; immobilisation confirmée avant de parler (ESTIMÉS)
const ANN={arret:false,file:[],panne:0,dite:false,rappel:0}; // file : annonces qui attendent le micro ; panne : durée de l'immobilisation ; dite : déjà annoncée pour cet arrêt ; arret : arrêt annoncé, reprise pas encore dite
const annonceAuMicro=k=>{if(!sfx.muted()&&!ANN.file.includes(k))ANN.file.push(k);}; // son coupé : jamais dite plus tard
function annoncer(k){log('Annonce : « '+ANNONCES[k]+' »',k==='reprise'?'good':'warn');annonceAuMicro(k);}
function pasAnnonces(dt){ // à chaque pas de simulation ; durées en secondes réelles, même en accéléré
  const r=dt/Math.max(1,G.speed);
  if(vrai('passagersBloques')){ANN.panne+=r;
    if(!ANN.dite){if(ANN.panne>=ANN_DELAI){ANN.dite=ANN.arret=true;ANN.rappel=ANN_REPETE;ANN.file=ANN.file.filter(k=>k!=='reprise');annoncer('panne');}}
    else if((ANN.rappel-=r)<=0){ANN.rappel=ANN_REPETE;annonceAuMicro('panne');}}
  else{ANN.panne=0;ANN.dite=false;ANN.file=ANN.file.filter(k=>k!=='panne');if(ANN.arret&&!G.estop&&!G.liftBroken&&!G.brakeFault){ANN.arret=false;annoncer('reprise');}}
  if(sfx.muted())ANN.file.length=0;else if(ANN.file.length&&sfx.annonce(ANNONCES[ANN.file[0]]))ANN.file.shift();
}
