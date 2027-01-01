'use strict';
/* ══════════ ÉTAT DU JEU PROPRE AUX MONTAGNES RUSSES ══════════ */
// état propre au type, ajouté à G (engine/noyau/base.js) : sauvegardé avec lui
Object.assign(G,{auto:true,estop:false,plat:new Array(SEATS).fill(null),platT:0,platR:[],platRT:0,gatesOpen:false,gate:0,resOpen:false,bypass:false,dev:{pos:DEV0,to:DEV0,k:1},ra:{pos:0,to:0,k:1},zm:{},zk:{},liftOff:false,liftM:false});
function mkTrain(i,name,col,col2,wear,st){
  return {i,name,col,col2,wear,st,s:S_ST,v:0,g:0,lane:0,mv:0,blk:false,told:false,seats:new Array(SEATS).fill(null),phase:'board',pt:0,idle:0,
    depReq:false,toPre:false,fdrive:0,outReq:false,hold:0,fault:null,hs:false,entering:false,inBrake:false,inLift:false,failAt:-1,arms:0,rc:new Array(NCARS).fill(0),rcT:0}; // sécurités : rc[k] = ouverture du wagon k (0 verrouillées … 1 ouvertes, animée) ; rcT = wagons à garder ouverts (bits) après le verrouillage, jusqu'au passage d'un opérateur
}
/* Places d'attente des trains au départ (issue #32) : la gare (train 1), les voies de garage (cap), puis, sur le circuit, les zones de freinage
   de la dernière à la première (ZP, ZF à S_HOLD, B<n>…B1). TRAIN_MAX = nombre de ces places : SITE.trains (ou GAME.site.trains) est ramené à TRAIN_MAX
   (l'éditeur refuse au-delà, editor/schema.js validate(g, {trainMax})). Les tronçons OSM waiting / brake_run / moving / block_brake donnent ces zones. */
/* Retour d'un train sur le circuit, arrêté au point d'arrêt d'une zone d'attente (sortie de garage, places de départ TRAIN_SPOTS) : état de la zone (ZF :
   déjà passé ses freins ; zone suivie d'un canton : arrêtée au frein, roues de propulsion) ; la zone le relâche ensuite selon ses règles (cantonnement, appareil). */
function placeAt(t,z){t.st='run';t.s=zStop(z);t.v=0;t.entering=false;t.toPre=false;t.fdrive=0;t.bgo=0;t.brs=0;t.bdn=0;t.bhT=0;t.bst=0;t.blk=false;
  if(z===ZF){t.inBrake=true;t.hold=1;}else if(z===ZP){t.hold=0;}else{const i=BI(z);t.blk=true;if(BDRV[i])t.bst=i+1;}}
const TRAIN_SPOTS=[].concat(PSB?[{s:S_PSB,z:ZP}]:[],[{s:S_HOLD,z:ZF}],BLK.map((b,i)=>({s:b,z:'B'+(i+1),i})).reverse());
const TRAIN_MAX=1+LANES.reduce((n,l)=>n+(l.cap||1),0)+TRAIN_SPOTS.length;
if(SITE.trains.length>TRAIN_MAX){console.warn('SITE.trains : '+SITE.trains.length+' trains pour '+TRAIN_MAX+' places d\'attente, les suivants sont ignorés');SITE.trains=SITE.trains.slice(0,TRAIN_MAX);}
const trains=VEHICULES;trains.push(...SITE.trains.map((c,i)=>mkTrain(i,c.name,c.col,c.col2,c.wear,i?'garage':'station'))); // véhicules du réseau (engine/voies/reseau.js)
// Trains au garage au départ : voie SITE.trains[i].lane (1…n) si elle a de la place, sinon première voie qui en a ; garage plein : places du circuit (TRAIN_SPOTS)
{const n=LANES.map(()=>0);let k=0;trains.forEach((t,i)=>{if(t.st!=='garage')return;const c=SITE.trains[i].lane,free=j=>j>=0&&j<LANES.length&&n[j]<(LANES[j].cap||1);
  const j=free(c-1)?c-1:LANES.findIndex((l,q)=>free(q));
  if(j>=0){t.lane=j;t.g=LANES[j].stop-n[j]*GSTEP;n[j]++;return;}
  const P=TRAIN_SPOTS[k++];placeAt(t,P.z);t.lane=0;t.g=0;});} // arrêté à son point de freinage, freins serrés
const seated=t=>t.seats.reduce((n,s)=>n+(s&&s.on?1:0),0);

/* ══════════ BLOCS, DÉPARTS, MAINTENANCE ══════════ */
function stationBusy(self){
  return trains.some(o=>o!==self&&(o.st==='station'||(YZ==='St'&&yardBusy(o))||(o.st==='run'&&(o.entering||o.s<S_ST+TLEN+2))));
}
// Cantonnement : un train ne franchit un frein de bloc que si le canton suivant est libre
const LIFT_NEXT=BLK.length?CFIN(0):L; // fin de la zone qui suit le lift : 1re zone de freinage suivie d'un canton, sinon fin du circuit ; le train arrivé en haut du lift y est retenu tant que cette zone est occupée (SITE.singleCourse : ancien réglage, ignoré, devenu le comportement par défaut)
const blkEnd=i=>i+1<BLK.length?CFIN(i+1):L;
const onRaSt=o=>RA&&o.st==='run'&&o.s>S_PRE+.3&&o.s<R1+TLEN; // pont droit à rail mobile : o est (en partie) sur le rail mobile du parcours (zone de stockage RA)
const onPsb=o=>PSB&&o.st==='run'&&(o.toPre||o.s>S_HOLD+.5); // o est sur la zone ZP ou s'y rend
// zone ZP occupée : train arrêté dessus, qui s'y rend, ou qui en sort vers la gare (arrière pas encore entré)
const preBusy=self=>trains.some(o=>o!==self&&o.st==='run'&&(o.toPre||o.s>PSB_A-.5||o.s<TLEN+.3));
const aheadBusy=t=>PSB?preBusy(t):stationBusy(t); // section après ZF / le rail mobile : ZP si elle existe, sinon la gare
function occupied(a,b,self){
  if(b>=L&&(RA||PSB)){ // dernier canton : ZF, rail mobile et ZP retiennent un train chacun (le suivant attend à ZF)
    const z=dansCanton(a,b,self,trains,TLEN);
    return z.some(o=>!onRaSt(o)&&!onPsb(o))||yardBlocks(self,b);}
  return dansCanton(a,b,self,trains,TLEN).length>0||yardBlocks(self,b); // canton qui mène à la zone de raccordement du garage (issue #36) ; train porté par le chariot : seulement chariot en ligne (yardBlocks, engine/garage.js)
}
function blockReason(t){
  if(G.estop)return "arrêt d'urgence";
  if(liftArret())return 'lift à l\'arrêt';
  if(HOLD_Z==='St'&&devOff())return versGarage()?DEVN.toLowerCase()+' hors de P : seul un train vide quitte la gare, vers le garage (bouton Départ)':DEVN.toLowerCase()+' hors de P, aucune zone de freinage entre la gare et '+DEVL+' pour retenir le train'; // règle de retenue : la gare est la dernière zone d'attente avant l'appareil (HOLD_Z, engine/garage.js)
  if(HOLD_Z==='St'&&trains.some(yardBusy))return 'manœuvre au garage';
  {const r=mvHoldSt();if(r)return r;} // rail mobile du circuit hors du circuit, retenue en gare (engine/voies/rails-mobiles.js)
  if(G.liftBroken)return 'lift en panne';
  if(G.job&&G.job.lock)return 'maintenance en cours';
  if(G.wear.track>=100)return 'voie hors service';
  if(trains.some(o=>o!==t&&o.st==='run'&&o.s>=S_ST&&o.s<S_LIFT0))return 'zone avant-lift occupée'; // un train attend au pied du lift ; un train sur le lift n'empêche pas de partir (le suivant attend au pied)
  if(PONT&&(!circIn()))return 'le rail du pont n\'est pas sur le circuit';
  return '';
}
const liftArret=()=>G.liftOff||!G.liftM&&liftScript('Lift'); // arrêté au pupitre (MANU), ou par un script (zone en AUTO)
const liftBusy=t=>trains.some(o=>o!==t&&o.st==='run'&&o.s>=S_LIFT0&&o.s<S_REL); // un autre train est sur le lift (ou retenu en haut) : un seul train à la fois sur le lift
const parked=t=>t.st==='garage'||t.st==='station';
const held=t=>t.st==='run'&&t.v===0&&(zoneOf(t.s)==='brake'||t.blk);
/* Équipements qui s'usent (engine/noyau/entretien.js : usure, pannes, travaux, cartes du pupitre) et lois des trains, lues ici ET envoyées telles quelles au régime estimé de la page du lieu (noyau/estime.js).
   satSeuil / satFacteur : au-delà, le plaisir d'un passager est multiplié par satFacteur ; hs : usure d'un train hors service. */
const RISQUES={chain:Object.assign({panne:'liftBroken'},USURES.lift),brake:Object.assign({panne:'brakeFault'},USURES.frein),
  track:{parTour:1.1,bloque:100,satSeuil:75,satFacteur:.4},train:{parTour:5,revoir:50,seuil:55,plage:45,p:.3,loi:'lin',panne:'lapbars',hs:100}};
equipement({cle:'chain',id:'Chain',nom:'Chaîne du lift',u0:45,risque:RISQUES.chain,
  fix:{type:'liftFix',label:'Dépannage du lift',bouton:'Dépanner',...TRAVAUX.lift.fix,dit:'Lift dépanné, la chaîne repart.'},
  rev:{type:'chainRev',label:'Révision de la chaîne',bouton:'Réviser',...TRAVAUX.lift.rev,lock:true,ok:()=>!trains.some(o=>o.st==='run'&&o.s>=S_ST&&o.s<S_REL),dit:'Chaîne du lift révisée.'}});
equipement({cle:'track',id:'Track',nom:SITE.trackName||'Voie',u0:35,risque:RISQUES.track,
  rev:{type:'trackRev',label:'Entretien de la voie',bouton:'Entretien de la voie',dur:55,cost:900,lock:true,ok:()=>trains.every(o=>parked(o)||held(o)),dit:'Voie remise en état.'}});
equipement({cle:'brake',id:'Brake',nom:'Zones de freinage',u0:40,risque:RISQUES.brake,
  fix:{type:'brakeFix',label:'Déblocage des freins',bouton:'Débloquer',...TRAVAUX.frein.fix,dit:'Freins débloqués.'},
  rev:{type:'brakeRev',label:'Révision des freins',bouton:'Réviser',...TRAVAUX.frein.rev,lock:true,ok:()=>trains.every(parked),dit:'Freins révisés.'}});
Object.assign(JOBS,{ // travaux d'un train
  trainRev:{label:'Révision',dur:40,cost:600,ok:t=>t.st==='garage'&&!t.mv,fin(t){t.fault=null;finRevision(t,t.name+' révisé, prêt à rouler.');}},
  rearm:{label:'Réarmement des lapbars',dur:8,cost:0,ok:t=>t.fault==='lapbars',fin(t){t.fault=null;t.phase='ready';for(const o of OPS)o.ok=true;log('Lapbars réarmés sur '+t.name+'.','good');}}
});
