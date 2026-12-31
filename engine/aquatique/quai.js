'use strict';
/* ══════════ GARE EN MARCHE : débarquement et embarquement sans arrêt (docs/ref/aquatique.md) ══════════
   Propriétaire, 23/12 : les bateaux traversent la gare au ralenti, comme un télésiège ; des opérateurs font signe aux passagers de descendre puis de monter ;
   aucune barrière de sécurité, ni portillon. On descend à 30 % de la gare, du côté opposé à la file, et on monte à 65 %, côté file (SITE.board.via).
   Ces deux points, les planchers et les distances sont ESTIMÉS (OSM ne les donne pas). */
const QUAI_OSM=null; // nom que l'éditeur lit sur tout jeu : pas de quai d'OSM ici
const PRIX_EAU=5,V_MONTE=1.6; // € par voyageur ; m/s d'un voyageur qui rejoint son siège en mouvement
// auto : les opérateurs font signe seuls ; manuel : le joueur ordonne la descente et la montée au pupitre (propriétaire, 23/12)
Object.assign(G,{auto:true,estop:false,plat:new Array(EAU.seats).fill(null),mont:[],platT:0,signeD:0,signeM:0}); // mont : voyageurs en train de monter ; signes : durée restante du geste des opérateurs
// rang d'attente de la place i dans sa travée (0 : devant le portillon)
const profQuai=(i,cote)=>{const c=i%EAU.cols,f=frameAt(STATION.s0,mkF()),y=-f.R.x*f.T.z+f.R.z*f.T.x;return (cote||QUAI.cote)*y>0?c:EAU.cols-1-c;};
const QUAI=EAU.quai&&STATION&&SITE.board&&SITE.board.via&&SITE.board.via.length&&SITE.exit?PLATEAU?quaiPlateau():(()=>{
  const long=aval(STATION.s0,STATION.s1),sD=long*.3,sM=long*.65,V=SITE.board.via,q=V[V.length-1],f=frameAt(STATION.s0+sM,mkF()),LS=f.R.x*(q[0]-f.p.x)+f.R.z*(q[1]-f.p.z)<0?-1:1,
    g=mkF(),at=(u,la)=>{frameAt(STATION.s0+u,g);const l=Math.hypot(g.R.x,g.R.z)||1;return [g.p.x+g.R.x/l*LS*la,g.p.z+g.R.z/l*LS*la];}, // u : m depuis l'entrée de gare ; la : vers la file
    n=EAU.seats,gl=EAU.channel/2+.75,place=i=>sM+(i-(n-1)/2)*.6;
  let entree=sM,d=1e9;for(let u=0;u<=long;u+=.5){const p=at(u,gl+1.3),x=Math.hypot(p[0]-q[0],p[1]-q[1]);if(x<d){d=x;entree=u;}}
  if(EAU.arret){ // gare à l'arrêt : une travée par rangée du bateau arrêté, ses places l'une derrière l'autre ; la première devant le portillon va au siège le plus loin
    const u0=aval(STATION.s0,(ARRET-EAU.len/2+L)%L),pl=i=>u0+siegeLocal(i)[0],pe=EAU.envoi?null:EAU.channel/2+.27,pg=pe&&pe+.8,al=pg?pg+.4+(EAU.cols-1)*.6+1:gl+.45+EAU.cols*.55+.35;entree=clamp(entree,0,long);
    return {long,sD:u0,sM:u0,at,gl,pe,pg,cote:LS,place:pl,entree,allee:al,ordre:Array.from({length:n},(_,i)=>i).sort((a,b)=>profQuai(a,LS)-profQuai(b,LS)||Math.abs(pl(b)-entree)-Math.abs(pl(a)-entree))};}
  // la place la plus loin de l'arrivée d'abord : personne ne passe au travers d'un autre (l'allée est derrière les places)
  return {long,sD,sM,at,gl,cote:LS,place,entree,allee:gl+1.3,ordre:Array.from({length:n},(_,i)=>i).sort((a,b)=>Math.abs(place(b)-entree)-Math.abs(place(a)-entree))};})():null;
const P3q=(p)=>[p[0],0,p[1]];
const alleeQuai=(a,b)=>(QUAI.trajet?QUAI.trajet(a,b):[QUAI.at(a,QUAI.allee),QUAI.at(b,QUAI.allee)]).map(P3q); // trajet dans l'allée, de l'abscisse a à b
// quai à portillons : mêmes écarts que sur les trains (bord du quai pe, portillons à 0,8 m, premier rang à 0,4 m, rangs à 0,6 m ; ESTIMÉS)
const placeQuai=i=>QUAI.pg?P3q(QUAI.at(QUAI.place(i),QUAI.pg+.4+profQuai(i)*.6)):EAU.arret?P3q(QUAI.at(QUAI.place(i),QUAI.gl+.45+profQuai(i)*.55)):P3q(QUAI.at(QUAI.place(i),QUAI.gl+.45));
const dansGare=o=>{if(o.at)return null;const u=aval(STATION.s0,(o.s-EAU.len/2+L)%L);return u<=QUAI.long?u:null;}; // abscisse du milieu du bateau dans la gare
function descendre(o,seul){ // seul : ce siège seulement (gare à l'arrêt, un par un). L'opérateur fait signe : tous les voyageurs descendent et sortent par les chemins
  const D=SITE.exit.door||SITE.exit.path[0];
  o.seats.forEach((v,i)=>{if(!v||seul!=null&&i!==seul)return;const [x,z]=siege(o,i),u=aval(STATION.s0,(o.s-EAU.len/2+L)%L)+siegeLocal(i)[0];
    G.stats.riders++;if(!G.sandbox){G.stats.income+=PRIX_EAU;G.money+=PRIX_EAU;}G.sat=clamp(G.sat+.05,0,100);
    walker(exitPath([[x,0,z],P3q(QUAI.at(u,-QUAI.gl-.2)),P3q(D)]),v.ci,null,2.4,0,'alight');G.signeD=1.5;});
  if(seul!=null)o.seats[seul]=null;else o.seats.fill(null);}
function appeler(o){ // l'opérateur fait signe aux visiteurs déjà en place : chacun rejoint son siège, bateau en marche
  G.plat.forEach((r,i)=>{if(!r||!r.on||o.seats[i])return;const p=placeQuai(i);o.seats[i]={ci:r.ci,on:false};G.mont.push({ci:r.ci,ph:r.ph,bat:o.i,i,x:p[0],z:p[2],u:EAU.arret?null:QUAI.place(i)});G.plat[i]=null;G.signeM=1.5;});}
// le bateau que l'ordre concerne : passage de descente (dès l'entrée en gare, avant la montée), passage de montée (autour du point de montée)
const aDescendre=()=>bateaux.find(o=>{const u=dansGare(o);return u!=null&&!o.descendu&&u>=1&&u<QUAI.sM-.6&&o.seats.some(Boolean);});
// Montée ordonnée au pupitre (propriétaire 23/12) : le bateau vide le plus proche du point de montée, dans toute la gare tant que les visiteurs peuvent le rejoindre avant la sortie ;
// à défaut, un bateau qui a des places libres au point de montée. Ils longent le quai jusqu'à lui, puis montent.
const V_QUAI=1.6,rejoint=u=>u+G.vGare*(Math.abs(u-QUAI.sM)/Math.max(.3,V_QUAI-G.vGare)+3)<QUAI.long; // m/s le long du quai ; 3 s pour monter (ESTIMÉS)
const aMonter=()=>{let b=null,m=1e9;for(const o of bateaux){const u=dansGare(o);if(u==null||o.monte||o.hs||cible(o))continue;const e=Math.abs(u-QUAI.sM),vide=o.seats.every(s=>!s);
  if(vide?u>=1&&rejoint(u):e<2.5&&o.seats.some(s=>!s)){const v=e+(vide?0:1e3);if(v<m){m=v;b=o;}}}return b;};
function ordre(quoi){if(!QUAI||!gareMarche())return;const o=quoi==='descente'?aDescendre():aMonter();
  if(!o){log(quoi==='descente'?'Aucun bateau à faire descendre pour le moment.':'Aucun bateau à faire monter pour le moment.','warn');return;}
  if(quoi==='descente'){if(!PLATEAU)descendre(o);o.descendu=true;}else if(G.plat.some(r=>r&&r.on)){if(PLATEAU)G.plB=o.i;else appeler(o);o.monte=true;}else log('Personne n\'attend au bord du quai.','warn');}
/* Zone d'attente éditée (GAME.boardAreas ; propriétaire, 29/12) : même polygone que sur les trains (engine/noyau/attente.js). Les places des portillons (ou du bord du quai) restent en face des sièges ; derrière l'allée qui les
   dessert, la zone se remplit de places de réserve BRES, au pas RES_EAU. Un arrivant de la file entre dans la réserve, puis le plus ancien avance à une place libérée. Sans polygone, ou sans place dedans : rien ne change. */
const RES_EAU=2.4; // m entre deux visiteurs de la zone : comme sur les trains (propriétaire : visiteurs espacés)
// contours des deux quais, cliquables dans l'éditeur (mêmes planchers que dessin('gare'))
function contoursQuai(){if(!QUAI||PLATEAU)return [];const w=EAU.channel/2+.27,U=[];for(let u=0;u<QUAI.long;u+=2)U.push(u);U.push(QUAI.long);
  return [[w,QUAI.allee+.5],[-w,-QUAI.gl-.9]].map(([a,b])=>U.map(u=>QUAI.at(u,a)).concat(U.slice().reverse().map(u=>QUAI.at(u,b))));}
function boardArea(){if(PLATEAU)return [];if(BAREA)return BAREA;if(!QUAI)return []; // contour de départ de l'éditeur : travées et allée
  const U=G.plat.map((r,i)=>QUAI.place(i)),a=Math.min(...U)-.9,b=Math.max(...U)+.9,l0=QUAI.pg?QUAI.pg+.05:QUAI.gl+.15,l1=QUAI.allee+.5;return [[a,l0],[b,l0],[b,l1],[a,l1]].map(q=>QUAI.at(q[0],q[1]).map(v=>+v.toFixed(2)));}
function reBoard(){if(!QUAI||PLATEAU)return;lireZoneAttente();if(!BAREA)return;
  const P=BAREA.map(q=>[lonP([q[0],0,q[1]]),latP([q[0],0,q[1]])]),x0=Math.min(...P.map(q=>q[0])),x1=Math.max(...P.map(q=>q[0])),y1=Math.max(...P.map(q=>q[1])),n=Math.floor((x1-x0-2*BA_IN)/RES_EAU),e=BVIA.e||[1e9,1e9];
  for(let la=QUAI.allee+.6;la<=y1&&BRES.length<BR_MAX;la+=RES_EAU)for(let k=0;k<=n;k++){const p=atP((x0+x1)/2+(k-n/2)*RES_EAU,la);if(inA(p[0],p[2],BA_IN)&&Math.hypot(p[0]-e[0],p[2]-e[1])>=.8)BRES.push(p);} // entrée de la zone laissée libre
  if(BVIA.e)triReserve(BRES,BVIA.e);else BRES=[];}
const occReserve=p=>BRES.filter((q,j)=>G.platR[j]&&Math.hypot(q[0]-p[0],q[2]-p[2])>.05); // places de la zone prises ou promises, sauf p
function entreZone(fr){ // de la file à la place libre la plus proche des portillons, sans frôler personne ; aucune : le visiteur attend dans la file
  const e=[BVIA.e[0],0,BVIA.e[1]];let n=0;for(let j=0;j<BRES.length&&n<6;j++){if(G.platR[j])continue;n++;const P=zoneVa(e,BRES[j],occReserve(BRES[j]));if(!P||platCross(BRES[j],plen3(P)/3))continue;
    removeVisitor(fr);const r=G.platR[j]={ci:fr.ci,ph:fr.ph,on:false,n:G.platN=(G.platN||0)+1};G.platT=.4;walker([[fr.x,0,fr.z],...BVIA.pre,...P],r.ci,()=>{r.on=true;},3,0,'wait');G.walkers[G.walkers.length-1].res=j;return;}
  G.platT=.3;}
function pasReserve(dt){const N=BRES.length;if(!Array.isArray(G.platR))G.platR=[];if(G.platR.length!==N)G.platR=Array.from({length:N},(_,j)=>G.platR[j]||null);
  G.platRT=(G.platRT||0)-dt;if(!N||G.platRT>0)return;const i=QUAI.ordre.find(i=>!G.plat[i]);if(i==null)return;G.platRT=.4;
  const A=P3q(QUAI.at(QUAI.place(i),QUAI.allee)),X=intoA(A[0],A[2]),x=[X[0],0,X[1]]; // sortie de la zone en face de la travée
  for(const j of G.platR.map((r,j)=>j).filter(j=>G.platR[j]&&G.platR[j].on).sort((a,b)=>G.platR[a].n-G.platR[b].n)){const P=zoneVa(BRES[j],x,occReserve(BRES[j]));if(!P)continue; // le plus ancien qui peut passer
    const o=G.platR[j],r=G.plat[i]={ci:o.ci,ph:o.ph,on:false};G.platR[j]=null;walker([...P,...(Math.hypot(x[0]-A[0],x[2]-A[2])>.1?[A]:[]),placeQuai(i)],r.ci,()=>{r.on=true;},3,0,'wait');G.walkers[G.walkers.length-1].place=i;return;}}
function pasQuai(dt){
  if(!QUAI)return;G.platT-=dt;pasReserve(dt);G.signeD=Math.max(0,G.signeD-dt);G.signeM=Math.max(0,G.signeM-dt);
  const fr=SEG_OUT.list[0]; // file -> place libre au bord du quai
  if(G.platT<=0&&fr&&fr.r<.4&&BRES.length)entreZone(fr);
  else if(G.platT<=0&&fr&&fr.r<.4){const i=QUAI.ordre.find(i=>!G.plat[i]);
    if(i!=null){removeVisitor(fr);const r=G.plat[i]={ci:fr.ci,ph:fr.ph,on:false};G.platT=.4;
      walker([[fr.x,0,fr.z],...SITE.board.via.map(P3q),...alleeQuai(QUAI.entree,QUAI.place(i)),placeQuai(i)],r.ci,()=>{r.on=true;},3,0,'wait');
      G.walkers[G.walkers.length-1].place=i;}}
  if(PLATEAU){pasPlateau(dt);return;}if(EAU.arret)pasPortillons(dt);else for(const o of bateaux){const u=dansGare(o);
    if(u==null){if(o.monte){departBateau();o.monte=false;}o.descendu=false;continue;}
    if(!tapisDe(o))continue; // tapis arrêté : ni descente ni montée
    if(!G.auto)continue; // manuel : sans ordre, les passagers font un tour de plus et le bateau repart vide
    if(!o.descendu&&u>=QUAI.sD&&u<QUAI.sM+1.5){descendre(o);o.descendu=true;}
    if(o.descendu&&!o.monte&&!o.hs&&!cible(o)&&u>=QUAI.sM-.6&&u<QUAI.sM+1.5){appeler(o);o.monte=true;}}
  if(G.estop||!gareMarche())return;
  for(let k=G.mont.length-1;k>=0;k--){const m=G.mont[k],o=bateaux[m.bat];
    if(m.u!=null){const u=dansGare(o),c=u==null?null:u+siegeLocal(m.i)[0],e=c==null?0:c-m.u; // d'abord le long du quai, jusqu'en face de sa place
      if(Math.abs(e)>.3){m.u=clamp(m.u+Math.sign(e)*Math.min(Math.abs(e),V_QUAI*dt),0,QUAI.long);const q=QUAI.at(m.u,QUAI.gl+.45);m.a=Math.atan2(q[1]-m.z,q[0]-m.x);[m.x,m.z]=q;if(m.u>0&&m.u<QUAI.long)continue;}m.u=null;}
    const [x,z]=siege(o,m.i),dx=x-m.x,dz=z-m.z,d=Math.hypot(dx,dz),pas=V_MONTE*dt;
    if(d<=pas+.05){o.seats[m.i]={ci:m.ci,on:true};G.mont.splice(k,1);}else{m.x+=dx/d*pas;m.z+=dz/d*pas;m.a=Math.atan2(dz,dx);}}
}
// opérateurs : un à la descente (côté sortie), un à la montée (côté file), au bord de l'eau ; bras tendu pendant le signe
const OPERATEURS=QUAI&&EAU.envoi?[{u:QUAI.place(0)+.95,la:EAU.channel/2+.55,signe:()=>G.portes?1:G.signeM}]:QUAI&&PLATEAU?[{u:QUAI.place(0)-2.4,la:PLATEAU.rb-PLATEAU.rs,signe:()=>G.signeD},{u:QUAI.place(EAU.seats-1)+1.9,la:PLATEAU.rb-PLATEAU.rs,signe:()=>G.signeM}]:QUAI&&!EAU.arret?[{u:QUAI.sD+EAU.len/2+.6,la:-(EAU.channel/2+.55),signe:()=>G.signeD},{u:QUAI.place(EAU.seats-1)+.9,la:EAU.channel/2+.55,signe:()=>G.signeM}]:[];
const intervallePossible=()=>EAU.arret?cyclePossible():(EAU.len+EAU.gap)/Math.min(EAU.station,...VL0); // s entre deux bateaux au plus court (ESTIMÉ)
const departBateau=()=>{G.stats.disp++;departMesure();};
extension({nom:'aquatique',
  embarquement:QUAI?(()=>{const f=frameAt(STATION.s0+QUAI.long/2,mkF()),t=Math.hypot(f.T.x,f.T.z)||1,r=(Math.hypot(f.R.x,f.R.z)||1)*QUAI.cote;return {repere:{x:f.p.x,z:f.p.z,tx:f.T.x/t,tz:f.T.z/t,rx:f.R.x/r,rz:f.R.z/r},ligneOk:(x,z)=>PLATEAU?Math.hypot(x-PLATEAU.x,z-PLATEAU.z)<PLATEAU.rs-.4:latP([x,0,z])>=QUAI.allee-.35};})():null,
  // débit possible (passagers par heure, ESTIMÉ) : un bateau plein après l'autre sur le tapis de la gare, ou au pied du lift le plus lent
  debitPossible:()=>EAU.seats*3600/intervallePossible(),
  step:pasQuai,
  // rang de la gare si la ligne pts passe sur l'un des deux planchers, sinon null (ordre vertical commun)
  // plateau tournant : un accès de niveau OSM supérieur (escalier layer=1) passe au-dessus de lui, avec ses visiteurs
  rangQuaiSous(pts){if(PLATEAU){const d=dPl(PLATEAU.x,PLATEAU.z,pts);return d<PLATEAU.r&&pts.some(p=>Math.hypot(p[0]-PLATEAU.x,p[1]-PLATEAU.z)>PLATEAU.rm)?rangEau(STATION.s0):null;}
    if(!QUAI)return null;for(let u=0;u<=QUAI.long;u+=1)for(let la=-QUAI.gl-.9;la<=QUAI.allee+.5;la+=.6){const p=QUAI.at(u,la);if(dPl(p[0],p[1],pts)<.5)return rangEau(STATION.s0+QUAI.long/2);}return null;},
  actions:{auto(){G.auto=!G.auto;log(EAU.arret?(G.auto?'Opérateurs en automatique : '+(EAU.envoi?'envoi des visiteurs':'portillons')+' et départs.':'Opérateurs à vos ordres : '+(EAU.envoi?'Envoi':'Portillons')+' et Départ au pupitre.'):G.auto?'Opérateurs en automatique : ils font descendre et monter seuls.':'Opérateurs à vos ordres : Descente et Montée au pupitre.');},
    gates(){EAU.arret?portillons():ordre('descente');},depart(){EAU.arret?departEau():ordre('montee');},
    tapisGare(){const m=(ATL?G.convoyeur2:G.convoyeur)===false;if(m&&verrouTreuil())return log('Un bateau est au treuil : le tapis devant le local reste arrêté.','warn'); // commande centrale : les deux parties
      G.convoyeur=G.convoyeur2=m;log((PLATEAU?'Plateau tournant ':'Tapis de la gare ')+(m?'en marche.':'arrêté.'));},
    tapisPartie(q){if(!ATL)return;if(q==='amont')G.convoyeur=!G.convoyeur;else{if(!G.convoyeur2&&verrouTreuil())return log('Un bateau est au treuil : le tapis devant le local reste arrêté.','warn');G.convoyeur2=!G.convoyeur2;}
      const m=q==='amont'?G.convoyeur:G.convoyeur2;log('Tapis '+(q==='amont'?'amont':'devant le local')+(m?' en marche.':' arrêté.'));},
    liftEau(k){k=+k;if(!LIFTS[k])return;G.lifts[k]=!G.lifts[k];log('Lift '+(k+1)+(G.lifts[k]?' en marche.':' arrêté.'));},
    freinEau(k){k=+k;if(!FREINS[k])return;G.freins[k]=!G.freins[k];G.lacher[k]=false;log('Frein '+(k+1)+(G.freins[k]?' en automatique.':' serré.'));},
    lacherEau(k){k=+k;if(!FREINS[k])return;if(equipArrete('frein'+(k+1)))return log('Frein '+(k+1)+' en panne ou en révision.','warn');if(!surFrein(k))return log('Aucun bateau sur le frein '+(k+1)+'.','warn');G.lacher[k]=true;log('Frein '+(k+1)+(voieLibre(k)?' : bateau lâché.':' : le bateau partira dès que celui de devant sera assez loin.'));},
    vitesseEau(a){const [k,s]=String(a).split(':'),g=k==='g',[lo,hi,pas]=g?VT.gare:VT.lift,v=g?G.vGare:G.vLifts[+k];if(v==null)return; // a = <lift ou g>:<+ ou ->
      const n=Math.round(clamp(v+(s==='-'?-pas:pas),lo,hi)*100)/100;if(g)G.vGare=n;else G.vLifts[+k]=n;},
    estop(){G.estop=!G.estop;if(G.estop)sfx.alarm();log(G.estop?'⛔ Arrêt d\'urgence : '+(EAU.arret?'lift coupé, freins serrés, départs interdits.':PLATEAU?'lift et plateau tournant arrêtés.':'tapis et convoyeur de gare coupés.'):'Arrêt d\'urgence réarmé.',G.estop?'bad':'good');}},
  // partie sauvegardée : bateaux, voyageurs, places d'attente, visiteurs qui gagnent une place ; G.mont (voyageurs qui montent) fait partie de G
  sauvegarde:{horsEtat:['plat'],
    signature:n=>[n.segs,n.loops,n.long,'eau',L.toFixed(1),bateaux.length,EAU.seats,SECT.map(q=>q.t+':'+q.s0+':'+q.s1).join(',')],
    capture(d,R){d.eau={vit:[EAU.station,...VL0],plat:G.plat.map(r=>r?[r.ci,R(r.ph,1),r.on?1:0]:0),
      b:bateaux.map(o=>[R(o.s,3),R(o.v,3),R(o.dwell,2),+o.served,+o.wet,+!!o.splashed,+o.descendu,+o.monte,o.tours,R(o.ang,3),o.seats.map(s=>s?[s.ci,+s.on]:0),[R(o.wear||0,1),+!!o.hs,o.at?[o.at.e,R(o.at.d,2),R(o.at.t,1),o.at.k,R(o.at.rev,1),R(o.at.s,2)]:0,R(o.rev||0,1)],R(o.tq||0,1),[R(o.y||0,3),R(o.vy||0,3)]])};},
    marcheur(k,o){if(k.place!=null)o.place=k.place;if(k.res!=null)o.res=k.res;},
    restaure(d){const e=d.eau;if(!Array.isArray(d.g.lifts)||d.g.lifts.length!==LIFTS.length)G.lifts=LIFTS.map(()=>true);if(d.g.convoyeur==null)G.convoyeur=true;if(!Array.isArray(d.g.freins)||d.g.freins.length!==FREINS.length){G.freins=FREINS.map(()=>true);G.lacher=FREINS.map(()=>false);}if(!Array.isArray(d.g.vLifts)||d.g.vLifts.length!==LIFTS.length)G.vLifts=VL0.slice();if(!(d.g.vGare>0))G.vGare=EAU.station; // partie d'avant ces commandes : en marche
      if(e.vit){if(e.vit[0]!==EAU.station)G.vGare=EAU.station;VL0.forEach((v,k)=>{if(e.vit[k+1]!==v)G.vLifts[k]=v;});} // vitesse changée dans l'éditeur depuis la sauvegarde : c'est elle qui compte
      if(!d.g.atelier)G.atelier={sel:-1};if(d.g.convoyeur2==null)G.convoyeur2=G.convoyeur;
      G.plat=e.plat.map(a=>a?{ci:a[0],ph:a[1],on:!!a[2]}:null);
      // visiteur dont le trajet vers sa place a été perdu (partie rouverte deux fois avant la 0.28.0) : il est à sa place, jamais une place bloquée
      const enRoute=new Set(d.walkers.filter(o=>o.k==='wait'&&o.place!=null).map(o=>o.place));G.plat.forEach((r,i)=>{if(r&&!r.on&&!enRoute.has(i))r.on=true;});
      G.platR=(Array.isArray(G.platR)?G.platR:[]).slice(0,BRES.length);{const v=new Set(d.walkers.filter(o=>o.k==='wait'&&o.res!=null).map(o=>o.res));G.platR.forEach((r,j)=>{if(r&&!r.on&&!v.has(j))r.on=true;});} // zone d'attente
      e.b.forEach((a,i)=>{const o=bateaux[i];[o.s,o.v,o.dwell]=a;[o.served,o.wet,o.splashed,o.descendu,o.monte]=a.slice(3,8).map(Boolean);o.tours=a[8];o.ang=a[9];
        o.seats=a[10].map(s=>s?{ci:s[0],on:!!s[1]}:null);
        o.tq=a[12]||0;[o.y,o.vy]=a[13]||[0,0];const w=a[11];if(w){o.wear=USE_BAT?w[0]:0;o.hs=USE_BAT&&!!w[1];o.rev=USE_BAT&&!ATL&&w[3]||0;const t=w[2];if(t){if(!ATL)throw new Error('local de maintenance retiré');o.at={e:t[0],d:t[1],t:t[2],k:t[3],rev:t[4],s:t[5]};}}});repriseAtelier();},
    finMarcheur(o,k){k.place=o.place;k.res=o.res;const v=o.res!=null?(G.platR||[])[o.res]:o.place!=null&&G.plat[o.place]; // place gardée : la partie peut être enregistrée de nouveau pendant le trajet
      return v?()=>{v.on=true;}:null;}},
  // dès l'arrêt d'urgence, même si les bateaux dérivent encore vers un tapis arrêté (propriétaire, 29/12)
  passagersBloques:()=>bateaux.some(o=>o.v<.05&&!(EAU.arret&&aQuai()===o)&&immobilise(o)&&!absent(o)&&o.seats.some(Boolean))||G.estop&&bateaux.some(o=>!absent(o)&&o.seats.some(Boolean)&&!(EAU.arret&&o.v<.05&&STATION&&dans(o.s,STATION.s0,STATION.s1))), // bateau arrêté à quai (gare à portillons) : on peut en descendre
  aEvacuer:()=>G.plat.some(Boolean)||(G.platR||[]).some(Boolean),
  evacuer(){let n=0;if(!QUAI)return {n};
    G.plat.forEach((r,i)=>{if(!r)return;n++;walker([placeQuai(i),...alleeQuai(QUAI.place(i),QUAI.entree),
      ...SITE.board.via.slice().reverse().map(P3q)].concat(queueTail()),r.ci,null,3,0,'evac');G.plat[i]=null;});
    (G.platR||[]).forEach((r,j)=>{if(!r||!BRES[j])return;n++;const p=BRES[j];walker([p,...routeA([p[0],p[2]],BVIA.e).map(P3q),...BVIA.pre.slice().reverse()].concat(queueTail()),r.ci,null,3,0,'evac');G.platR[j]=null;});
    G.walkers=G.walkers.filter(k=>k.kind!=='wait');return {n,ou:' (file et quai)'};},
  videLieu(){G.plat.fill(null);G.platR=[];G.mont=[];G.plB=-1;for(const o of bateaux)o.seats.fill(null);},
  dessin(e){if(!QUAI)return;const {at,gl,long,allee}=QUAI,w=EAU.channel/2+.27,
      bande=(a,b,c)=>{ctx.beginPath();for(let u=0;u<=long+.01;u+=1){const p=at(u,a);u?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);}for(let u=long;u>=-.01;u-=1){const p=at(u,b);ctx.lineTo(p[0],p[1]);}
        ctx.closePath();ctx.fillStyle=c;ctx.fill();};
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    if(e==='gare'){if(PLATEAU||nivGare()){ctx.restore();return;} // planchers des deux quais, au niveau de la gare, et passage depuis le bout de la file
      const Q=SEG_OUT.P,acces=BAREA&&BVIA.e?[Q[Q.length-1],...BVIA.pre.map(p=>[p[0],p[2]]),BVIA.e]:[Q[Q.length-1],at(QUAI.entree,allee)];ctx.lineCap='butt';ctx.strokeStyle='#aaa598'; // bout droit contre le sol de la file
      ctx.lineWidth=1.6;ctx.beginPath();
      acces.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();
      const a=Q[Q.length-2],b=Q[Q.length-1],id=qWayAt((a[0]+b[0])/2,(a[1]+b[1])/2);ctx.strokeStyle=LK.qw[id]||LK.q;ctx.lineWidth=qwAt(b[0],b[1]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();bande(w,allee+.5,'#aaa598');if(BAREA){ctx.beginPath();BAREA.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle='#aaa598';ctx.fill();}bande(-w,-gl-.9,'#a29d90');}
    else if(e==='quai'){if(EAU.arret)dessinPortillons();const hd=(u,c)=>{const a=at(u,c>0?1:-1),b=at(u,0);return Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI/2;}; // épaules face à l'eau
      G.plat.forEach((r,i)=>{if(r&&r.on){const p=placeQuai(i);person(p[0],p[2],r.ci,r.ph,false,null,hd(QUAI.place(i),1));}});
      (G.platR||[]).forEach((r,j)=>{if(r&&r.on&&BRES[j])person(BRES[j][0],BRES[j][2],r.ci,r.ph,false,null,hd(QUAI.sM,1));});
      for(const m of G.mont)person(m.x,m.z,m.ci,m.ph,true,null,(m.a||0)+Math.PI/2);
      for(const o of OPERATEURS){const p=at(o.u,o.la),vers=at(o.u,0);
        if(o.signe()>0){const dx=vers[0]-p[0],dz=vers[1]-p[1],l=Math.hypot(dx,dz)||1;ctx.strokeStyle='#d9772b';ctx.lineWidth=.14;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[0]+dx/l*.6,p[1]+dz/l*.6);ctx.stroke();}
        person(p[0],p[1],C_TECH,1,false,'#e8e2c8',hd(o.u,o.la));}}
    ctx.restore();}});
reBoard();
