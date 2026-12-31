'use strict';
/* ══════════ COMMANDE PAR ZONES (docs/manoeuvres.md, « Principe de commande ») : jamais par véhicule ══════════
   Le type déclare ses zones (ZONES : {id, name, sec, auto, brake, drive}, engine/montagnes-russes/zones.js) ; voies/ fournit la commande commune :
   AUTO / MANU (G.zm[z], zones auto), AVANCER / STOPPER (commandes av et stop, propriétaire 31/12 : freins et moteurs ensemble ; G.zk[z] = freins serrés), bouton unique « Envoyer le train » des voies de garage
   (sec 'gar', L1…Ln, freins automatiques, issue #61), zones du pont transbordeur (RA rail du parcours, RB rail du chariot). Moteurs de la zone
   et zones propres au type : extension (moteursZone, commandeZone). Anciens codes gardés pour les tests des jeux, sans bouton : k (freins, bascule), f et x (moteurs : avancer, arrêt). */
const CARR=TRAV?'RB':YZ; // zone porteuse : zone d'où un train entre dans la voie en face de l'appareil (« Envoyer le train » de la voie) // gare : pas de bouton de frein, freins liés au départ (stHeld)
const zName=z=>(ZONES.find(o=>o.id===z)||{}).name||z;
const isAutoZ=z=>!!(ZONES.find(o=>o.id===z)||{}).auto,ZR=SG?'RB':'RA'; // ZR : zone du rail du circuit sur le pont droit (rail unique : RB, zone de freinage ET zone porteuse)
const zK=z=>z[0]==='L'?false:isAutoZ(z)?!!(G.zm[z]?G.zk[z]:G.zs&&G.zs[z]):!!G.zk[z]; // freins serrés au pupitre (zone de freinage : seulement en MANU ; en AUTO, G.zs : retenue par un script, engine/noyau/scripts.js ; voies de garage : freins automatiques, issue #61)
const zSerre=z=>isAutoZ(z)&&!G.zm[z]?'retenu par un script':'serré au pupitre'; // journal : qui tient les freins
const zT=z=>VEHICULES.filter(t=>zoneDe(t)===z);
const zPret=z=>zT(z).find(o=>o.st==='run'&&o.v===0&&!fournit('quitteAttente',false,o)); // véhicule arrêté dans la zone, que AVANCER fait repartir
function zAvance(Z){ // AVANCER : desserre les freins et lance les moteurs ; refus = rien ne change (le train reste tenu)
  const z=Z.id,N=Z.name,serre=zK(z),t=zPret(z),g=zT(z).find(o=>o.st==='garage'&&!o.mv)||(z===YZ&&!TRAV&&!LBK&&LANES.length&&devOff()&&t);
  if(G.estop)return refuse(N+' : commande refusée, arrêt d\'urgence enclenché.');
  if(g){G.zk[z]=false;const m=N+' : '+g.name+' entre dans la voie au bouton « Envoyer le train » de cette voie.';if(!serre)return refuse(m);log(m,'good');return true;} // appareil tourné vers le garage : le train attend, freins desserrés, l'ordre de la voie
  if(t&&(serre||!Z.drive)){const o=fournit('sectionOccupee','',z,t);if(o)return refuse(N+' : '+t.name+' reste arrêté, section suivante occupée ('+o+').');}
  if(!serre&&!t)return refuse(N+' : déjà en marche, aucun train arrêté à faire repartir.');
  G.zk[z]=false;
  if(t&&Z.drive){if(!fournit('moteursZone',false,Z,'f')){G.zk[z]=serre;return false;}return true;} // les moteurs écrivent au journal
  log(N+' en marche : '+(t?t.name+' repart.':'les trains passent.'),'good');return true;}
function zStoppe(Z){ // STOPPER : arrête les moteurs et serre les freins ; zone sans freins : les moteurs seulement
  const z=Z.id;if(!Z.brake)return fournit('moteursZone',false,Z,'x');
  if(zK(z))return refuse(Z.name+' : déjà à l\'arrêt.');
  G.zk[z]=true;for(const t of zT(z)){t.mv=0;t.fdrive=0;if(t.bst)t.bgo=0;}
  log(Z.name+' à l\'arrêt : freins serrés'+(Z.drive?', moteurs coupés.':'.'),'warn');return true;}
function zoneCmd(z,c){
  const Z=ZONES.find(o=>o.id===z);if(!Z)return false;const N=Z.name;
  if(Z.sec==='gar')return c==='d'?laneDispatch(+z.slice(1)-1):refuse(N+' : un seul bouton, « Envoyer le train ».'); // freins de voie automatiques (issue #61)
  {const r=fournit('commandeZone',undefined,Z,c);if(r!==undefined)return r;} // zone propre au type (lift…)
  if(c==='m'){if(!Z.auto)return false;const m=!G.zm[z];G.zm[z]=m;G.zk[z]=m&&zT(z).some(t=>t.st==='run'&&t.v===0); // passage en MANU : freins serrés si un train y est arrêté
    log(N+(m?' en MANU : AVANCER et STOPPER au pupitre.':' en AUTO : cantonnement automatique.'),m?'warn':'good');return true;}
  if(Z.auto&&!G.zm[z])return refuse(N+' en AUTO : passez la zone en MANU pour la commander.');
  if((c==='av'||c==='stop')&&(Z.brake||Z.drive))return c==='av'?zAvance(Z):zStoppe(Z);
  if(c==='k'){
    if(!zK(z))return zStoppe(Z);
    const t=zT(z).find(o=>o.st==='run'&&o.v===0),o=t&&fournit('sectionOccupee','',z,t);
    if(o)return refuse(N+' : relâchement refusé, section suivante occupée ('+o+').');
    G.zk[z]=false;log('Freins relâchés : '+N+(t&&Z.bloc&&Z.drive?' : AVANCER pour faire repartir '+t.name+'.':'.'),'good');return true;}
  if(!Z.drive||!'fx'.includes(c))return false; // pas de marche arrière au pupitre (#58 point 7) : le garage se commande à la voie
  if(G.estop)return refuse(N+' : commande refusée, arrêt d\'urgence enclenché.');
  return fournit('moteursZone',false,Z,c);
}
/* Ce que les scripts peuvent commander (engine/noyau/scripts.js) : zones de freinage en AUTO (la gare se lit seulement : son départ suit la séquence de sécurité), rails mobiles du circuit et
   appareil du garage, avec leurs verrous. */
const zPos=p=>POSN[p]||(p===PG||!p?posId(p):p>=PX0?posId(p):'Voie '+p);
const zScript=Z=>({id:Z.id,plage:fournit('plageZone',null,Z.id),name:Z.name,frein:!!Z.auto,dedans:()=>zT(Z.id).filter(t=>t.st!=='garage').map(t=>({i:t.i,arret:t.v===0||t.st==='station'})),moteur:fournit('moteurScript',{},Z),repart:REBZ[Z.id]&&(()=>zLibre(Z)),libre:()=>zLibre(Z)});
const zLibre=Z=>{if(G.zm[Z.id])return Z.name+' en MANU.';const t=zT(Z.id).find(o=>o.st==='run'&&o.v===0),o=t&&fournit('sectionOccupee','',Z.id,t);return o?agRetient(Z.id)&&!mvHoldIn(Z.id)&&/position/.test(o)?cap1(o)+'.':'section après '+Z.name+' occupée ('+o+').':true;};
// tracés (m) des rails portés par l'appareil du garage à la position p (simulation des scripts) ; aiguillage sans rail réglable : le tronçon qui raccorde cette position
function devTrace(p){const E=railsEd();if(E){const F=E.frame;return E.rails.filter(r=>r.car).map(r=>r.pts.map(q=>{const v=q[1]+OFF[p]+r.vo;return [F.x+q[0]*F.tx+v*F.vx,F.z+q[0]*F.tz+v*F.vz];}));}
  if(posLane(p)){const l=LANES[p-1];return [l.path.filter(q=>q.d<=(l.link||SW_B-SW_A)+.01).map(q=>[q.x,q.z])];}const a=appareilEd();return a?[a.pts]:[];}
extension({nom:'voies',scripts:{
  vehicules:()=>VEHICULES.filter(t=>t.st!=='garage').map(t=>({i:t.i,s:t.s,l:VL})),
  zones:()=>ZONES.filter(Z=>Z.auto||Z.id==='St'||Z.id==='Lift').map(zScript),
  noms:()=>['Train'],longueurs:()=>[VL],
  lifts:()=>ZONES.filter(Z=>Z.id==='Lift').map(Z=>({id:Z.id,name:Z.name})).concat(fournit('autresLifts',[])),
  rails:()=>MVR.map((r,i)=>({id:r.id,name:r.name,pos:r.pos.map(q=>q.name),plage:[r.a%L,r.b%L],passe:p=>Math.abs(r.pos[p].d)<RTOL,trace:p=>[r.pts.map(q=>[q[0]+r.vx*r.pos[p].d,q[1]+r.vz*r.pos[p].d])],cur:()=>mvMoving(r)?-1:mvSt(r).pos,va:p=>demande(()=>mvPos(i,p))}))
    .concat(AIG.map((r,i)=>({id:r.id,name:r.name,pos:r.pos.slice(),plage:r.br[0],plage2:r.br[1],impasse:r.z,butoir:r.r,passe:p=>p===0,trace:p=>[r.pts[p]],cur:()=>agMoving(r)?-1:agSt(r).pos,libre:()=>!agLock(r),va:p=>demande(()=>agVa(i,p))})))
    .concat(NOGAR?[]:[{id:'garage',name:DEVN,pos:POS_ORDER.map(zPos),plage:[SW_A%L,SW_B%L],passe:p=>!!RM||POS_ORDER[p]===0||POS_ORDER[p]===PG,trace:p=>devTrace(POS_ORDER[p]),cur:()=>devMoving()?-1:POS_ORDER.indexOf(G.dev.pos),va:p=>demande(()=>yardPos(POS_ORDER[p]))}])},actions:{
  pos(arg){yardPos(+arg);},
  ra(arg){raPos(+arg);},
  zone(arg){const q=String(arg).split(':');zoneCmd(q[0],q[1]);},
  zauto(arg){ZONES.forEach(Z=>{if(Z.auto){G.zm[Z.id]=false;G.zk[Z.id]=false;}});log('Toutes les zones de freinage en AUTO : cantonnement automatique.','good');}}});
