'use strict';
/* ══════════ VOYAGEURS SUR LE PLATEAU TOURNANT (docs/ref/aquatique.md) ══════════
   Propriétaire, 30/12 : « le chargement se fait en mouvement lent (comme menhir) ». On descend dès l'entrée en gare, on traverse le plateau, porté par lui, jusqu'au moyeu fixe puis à la sortie. Les visiteurs attendent
   au bord du moyeu ; à l'approche d'une bouée vide, ils passent sur le plateau et la rejoignent, l'un derrière l'autre. G.mont : personnes sur le plateau ou dans la bouée {ci, ph, bat, i, x, z, q (dans le repère du plateau),
   e (-1 : un pas droit devant soi sur le plateau, 0 : jusqu'au passage ou depuis son siège, 1 : ensuite), out (sort de la bouée), n (rang : le plus ancien passe d'abord)}. Distances et durées ESTIMÉES. */
const PL_ECART=.62,PL_LIBRE=.5; // m entre deux personnes à la file ; distance minimale à un plus ancien
Object.assign(G,{plB:-1,plN:0}); // bateau en cours d'embarquement ; dernier rang donné
// quai : u le long de la gare, la vers le centre depuis le milieu des bouées, comme QUAI d'une gare droite (quai.js)
function quaiPlateau(){const long=aval(STATION.s0,STATION.s1),{rb,rs,ra}=PLATEAU,g=mkF(),angle=u=>{frameAt((STATION.s0+clamp(u,0,long))%L,g);return angleA(g.p.x,g.p.z);},at=(u,la)=>surCercle(angle(u),rb-la),n=EAU.seats,sD=EAU.len/2+.4,sM=long*.62,
    k=long/Math.max(.5,Math.abs(ecartA(angle(0),angle(long/2)))+Math.abs(ecartA(angle(long/2),angle(long)))),place=i=>sM+(i-(n-1)/2)*Math.min(.62*k/rs,(long-6)/n); // 0,62 m entre deux visiteurs au bord du moyeu
  const V=SITE.board.via,q=V[V.length-1];let entree=0,d=1e9;for(let u=0;u<=long;u+=.5){const p=at(u,rb-ra),x=Math.hypot(p[0]-q[0],p[1]-q[1]);if(x<d){d=x;entree=u;}}
  const f=frameAt((STATION.s0+long/2)%L,mkF()),cote=f.R.x*(PLATEAU.x-f.p.x)+f.R.z*(PLATEAU.z-f.p.z)<0?-1:1;
  return {long,sD,sM,at,gl:rb-rs-.45,cote,place,entree,allee:rb-ra,trajet:(a,b)=>arcMoyeu(angle(a),angle(b)),ordre:Array.from({length:n},(_,i)=>i).sort((a,b)=>Math.abs(place(b)-entree)-Math.abs(place(a)-entree))};}
function arcMoyeu(a,b){const d=ecartA(a,b),n=Math.max(1,Math.ceil(Math.abs(d)/.18));return Array.from({length:n+1},(_,i)=>surCercle(a+d*i/n,PLATEAU.ra));} // allée du moyeu, autour du bâtiment
// passage entre le plateau et la bouée, face au centre
const passage=o=>{const p=poseBateau(o);return surCercle(angleA(p.x,p.z),PLATEAU.r-.3);},distP=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const occupants=o=>G.mont.filter(m=>m.bat===o.i);
function pasSortie(o){ // un passager se lève : le plus près du passage d'abord, à PL_ECART du précédent
  const P=passage(o);let k=-1,d=1e9;o.seats.forEach((v,i)=>{if(!v||!v.on)return;const x=distP(siege(o,i),P);if(x<d){d=x;k=i;}});if(k<0)return;
  if(occupants(o).some(m=>m.out&&m.e===0&&d-distP([m.x,m.z],P)<PL_ECART))return;
  if(occupants(o).some(m=>m.out&&m.e===1&&distP([m.x,m.z],P)+d<PL_ECART))return;
  const v=o.seats[k],[x,z]=siege(o,k);o.seats[k]=null;G.stats.riders++;if(!G.sandbox){G.stats.income+=PRIX_EAU;G.money+=PRIX_EAU;}G.sat=clamp(G.sat+.05,0,100);
  G.mont.push({ci:v.ci,ph:(G.plN%7),bat:o.i,i:k,x,z,q:versPlateau(x,z),e:0,out:true,n:++G.plN});G.signeD=1.5;}
function pasEntree(o,u){ // un visiteur quitte le bord du moyeu : le plus près d'abord, vers la place la plus loin du passage
  const P=passage(o),t=angleA(P[0],P[1]);let i=-1,d=1e9;G.plat.forEach((r,j)=>{if(!r||!r.on)return;const q=placeQuai(j),x=distP([q[0],q[2]],P);if(x<d&&Math.abs(ecartA(angleA(q[0],q[2]),t))<.9){d=x;i=j;}});if(i<0)return;
  if(u+G.vGare*((d+EAU.width)/V_MONTE+2.5)>QUAI.long-1)return; // plus le temps de monter avant le bout de la gare
  if(occupants(o).some(m=>!m.out&&(m.e>0?d+distP([m.x,m.z],P):d-distP([m.x,m.z],P))<PL_ECART))return;
  let k=-1,l=-1;o.seats.forEach((v,j)=>{if(v)return;const x=distP(siege(o,j),P);if(x>l){l=x;k=j;}});if(k<0)return;
  const r=G.plat[i],p=placeQuai(i);G.plat[i]=null;o.seats[k]={ci:r.ci,on:false};G.mont.push({ci:r.ci,ph:r.ph,bat:o.i,i:k,x:p[0],z:p[2],q:versPlateau(p[0],p[2]),e:-1,out:false,n:++G.plN});G.signeM=1.5;}
// chemin de sortie depuis l'allée du moyeu : pris là où il la coupe en partant, sans aller au centre pour en revenir (chemin tout entier dans l'allée : depuis son début)
const sortieMoyeu=()=>{const X=SITE.exit.path,T=SITE.exit.door?[SITE.exit.door,...X.slice(1)]:X,R=q=>Math.hypot(q[0]-PLATEAU.x,q[1]-PLATEAU.z);
  for(let i=1;i<T.length;i++){const a=T[i-1],b=T[i];if(R(a)>=PLATEAU.ra)break;if(R(b)<PLATEAU.ra)continue;let u=0,v=1;for(let n=0;n<20;n++){const k=(u+v)/2;if(R([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k])<PLATEAU.ra)u=k;else v=k;}
    return [[a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v],...T.slice(i)];}
  return T;};
const videP=o=>o.seats.every(s=>!s);
function pasPlateau(dt){
  for(const o of bateaux){const u=dansGare(o);
    if(u==null){if(o.monte&&!videP(o))G.stats.disp++;o.monte=o.descendu=false;if(G.plB===o.i)G.plB=-1;continue;}
    if(!gareMarche())continue; // plateau arrêté : ni descente ni montée ; ceux qui sont dessus finissent leur trajet
    if(G.auto&&!o.descendu&&u>=QUAI.sD&&u<QUAI.sM-4)o.descendu=true;
    if(o.descendu&&!o.monte&&u<QUAI.sM-1)pasSortie(o);
    if(G.auto&&!o.monte&&!o.hs&&!cible(o)&&videP(o)&&u>=QUAI.sM-2.5&&u<QUAI.long-6&&(G.plB<0||(c=>c==null||c>QUAI.sM+5)(dansGare(bateaux[G.plB])))){G.plB=o.i;o.monte=true;}
    if(G.plB===o.i){if(o.seats.every(Boolean))G.plB=-1;else pasEntree(o,u);}}
  for(const m of [...G.mont].sort((a,b)=>a.n-b.n)){const o=bateaux[m.bat],P=passage(o);[m.x,m.z]=duPlateau(m.q); // porté par le plateau
    const but=m.out?m.e?surCercle(angleA(m.x,m.z),PLATEAU.rm-.1):P:m.e<0?surCercle(angleA(m.x,m.z),PLATEAU.rm+.35):m.e?siege(o,m.i):P,d=distP(but,[m.x,m.z]),pas=Math.min(d,V_MONTE*dt),x=m.x+(but[0]-m.x)*(d?pas/d:0),z=m.z+(but[1]-m.z)*(d?pas/d:0);
    if(d>0)m.a=Math.atan2(but[1]-m.z,but[0]-m.x);
    if(G.mont.some(q=>q.n<m.n&&distP([q.x,q.z],[x,z])<PL_LIBRE&&distP([q.x,q.z],[x,z])<distP([q.x,q.z],[m.x,m.z])))continue; // laisse passer le plus ancien
    m.x=x;m.z=z;m.q=versPlateau(x,z);if(d-pas>.04)continue;
    if(m.e<1){m.e++;continue;}G.mont.splice(G.mont.indexOf(m),1);
    if(!m.out){o.seats[m.i]={ci:m.ci,on:true};continue;}
    const S=sortieMoyeu();walker([[x,0,z],...arcMoyeu(angleA(x,z),angleA(S[0][0],S[0][1])).slice(1).map(P3q),...S.map(P3q),...P3Z(suiteSortie(S[S.length-1]),.7)],m.ci,null,2.4,0,'alight');}}
