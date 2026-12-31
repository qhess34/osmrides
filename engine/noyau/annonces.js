'use strict';
/* ══════════ ANNONCES AU MICRO (propriétaire, 25/12 ; docs/ref/sons.md) ══════════
   Textes du propriétaire, les mêmes pour tous les types. Écrites au journal, puis dites (carillon et voix : sfx.annonce, noyau/sons.js) si le son est activé ; une seule à la fois.
   - evacuation : bouton « Évacuer » de la file (act 'evac', partie.js), une fois par évacuation ;
   - panne : la couche du type répond vrai à passagersBloques() (véhicule occupé immobilisé par une panne ou l'arrêt d'urgence), une fois par arrêt, redite toutes les ANN_REPETE s réelles ;
   - reprise (propriétaire, 29/12) : fin d'un arrêt annoncé, plus de panne ni d'arrêt d'urgence ; une fois ;
   - à la main (propriétaire, 29/12) : rangée « Annonces au micro » du pupitre (act 'annonce', clé), qui dit seulement le texte : elle n'arrête, ne relance et n'évacue rien. */
const ANN_NOM='l\'attraction'+(SITE.title?' '+SITE.title:''); // nom de l'attraction (propriétaire, 31/12)
const ANNONCES={
  evacuation:'Chers visiteurs, suite à un incident sur '+ANN_NOM+', nous devons la fermer. Merci d\'évacuer la file d\'attente. Veuillez nous excuser pour la gêne occasionnée.',
  panne:'Chers visiteurs, '+ANN_NOM+' est momentanément arrêtée, pour votre sécurité, veuillez rester assis dans les embarcations.',
  reprise:'Chers visiteurs, '+ANN_NOM+' redémarre. Merci de rester bien assis dans les embarcations. Nous vous remercions de votre patience.'};
const ANN_REPETE=90,ANN_DELAI=1.5; // s : entre deux rappels ; immobilisation confirmée avant de parler (ESTIMÉS)
const ANN={dit:'',arret:false,file:[],panne:0,dite:false,rappel:0}; // dit : dernière annonce prise par le micro ; file : annonces qui attendent le micro ; panne : durée de l'immobilisation ; dite : déjà annoncée pour cet arrêt ; arret : arrêt annoncé, reprise pas encore dite
const annonceAuMicro=k=>{if(!sfx.muted()&&!ANN.file.includes(k))ANN.file.push(k);}; // son coupé : jamais dite plus tard
function annoncer(k){log('Annonce : « '+ANNONCES[k]+' »',k==='reprise'?'good':'warn');annonceAuMicro(k);}
function pasAnnonces(dt){ // à chaque pas de simulation ; durées en secondes réelles, même en accéléré
  const r=dt/Math.max(1,G.speed);
  if(vrai('passagersBloques')){ANN.panne+=r;
    if(!ANN.dite){if(ANN.panne>=ANN_DELAI){ANN.dite=ANN.arret=true;ANN.rappel=ANN_REPETE;ANN.file=ANN.file.filter(k=>k!=='reprise');annoncer('panne');}}
    else if((ANN.rappel-=r)<=0){ANN.rappel=ANN_REPETE;annonceAuMicro('panne');}}
  else{ANN.panne=0;if(ANN.dite){ANN.dite=false;ANN.file=ANN.file.filter(k=>k!=='panne');}
    if(ANN.arret&&!G.estop&&!G.liftBroken&&!G.brakeFault){ANN.arret=false;annoncer('reprise');}}
  if(sfx.muted())ANN.file.length=0;else if(ANN.file.length&&sfx.annonce(ANNONCES[ANN.file[0]]))ANN.dit=ANN.file.shift();
}
/* Boutons du pupitre, dans leur propre section, tout en bas : ils n'agissent sur rien. Ajoutés par le moteur : ils marchent avec toute page de jeu. */
const ANN_B=[['panne','bAnnPanne','amber','INTER.','Interruption','Annoncer que l\'attraction est arrêtée et demander aux passagers de rester assis (n\'arrête rien)'],
  ['reprise','bAnnRep','green','REPR.','Reprise','Annoncer que l\'attraction redémarre (ne relance rien ; impossible pendant un arrêt d\'urgence ou une panne)'],
  ['evacuation','bAnnEvac','amber','FERM.','Fermeture','Redire l\'annonce de fermeture et d\'évacuation de la file (n\'évacue personne : bouton « Évacuer la file »)']];
{const z=$('deskZones');if(z)z.insertAdjacentHTML('afterend','<div class="dsec"><span>Annonces au micro</span></div><div class="deskrow">'+
  ANN_B.map(([k,id,c,t,n,x])=>`<div class="ctl"><button class="pb sq ${c}" id="${id}" data-act="annonce" data-arg="${k}" title="${x}">${t}</button><div class="plate">${n}</div></div>`).join('')+'</div>');}
const annonceImpossible=k=>k==='reprise'&&!!(G.estop||G.liftBroken||G.brakeFault);
const annonceEnCours=k=>ANN.file.includes(k)||ANN.dit===k&&sfx.micro(); // en attente du micro, ou en train d'être dite
function annonceMain(k){if(!Object.hasOwn(ANNONCES,k)||annonceImpossible(k)||annonceEnCours(k))return;
  if(k==='panne'){ANN.file=ANN.file.filter(q=>q!=='reprise');if(vrai('passagersBloques')){ANN.dite=ANN.arret=true;ANN.rappel=ANN_REPETE;}} // vaut l'annonce automatique de cet arrêt : pas dite deux fois
  if(k==='reprise'){ANN.file=ANN.file.filter(q=>q!=='panne');ANN.arret=false;}
  annoncer(k);}
