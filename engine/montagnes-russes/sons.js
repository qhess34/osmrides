'use strict';
/* ══════════ SONS DU TYPE : ce que le mélangeur (engine/noyau/sons.js) doit faire entendre (docs/ref/sons.md) ══════════
   Appelé à chaque image. Roulement selon la voie (bois, bob, acier) et la vitesse, roues motrices, lift, cris à chaque plongeon, portillons. Seuils ESTIMÉS. */
const SON_VOIE=WOODY?'bois':BOB?'bob':'acier',SON_CRI={v:5,
  pente:(()=>{let m=0;const f=mkF();for(let s=0;s<L;s+=1){frameAt(s,f);m=Math.max(m,-f.T.y);}return Math.min(.28,m*.7);})()}; // plongeon : pente (sinus ; circuit doux : 70 % de sa plus forte pente) et vitesse (m/s) à partir desquelles on crie
const sonCri=trains.map(()=>true); // déjà crié pour la descente en cours (vrai au chargement : une partie reprise en pleine descente ne crie pas)
let sonPortes=null; // dernier état entendu des portillons
extension({nom:'montagnes-russes',
  essieux:()=>Array.from({length:Math.min(4,NCARS)},(_,k)=>[k*CAR+CAR*.2,k*CAR+CAR*.8]).flat(), // deux essieux par wagon (ESTIMÉ)
  sons(){
    const sources=[],milieu=BAYS[NCARS>>1];let lift=null;
    for(const t of trains){
      if(t.st!=='run'||!(t.v>.05)){if(t.st!=='run')sonCri[t.i]=false;continue;}
      const z=zoneOf(t.s);frameAt(t.s-TLEN/2,_cf);const {x,z:zz}=_cf.p,pente=-_cf.T.y;
      sources.push({id:'t'+t.i,type:SON_VOIE,v:t.v,n:clamp(Math.pow(t.v/22,1.25),.015,1),x,z:zz});
      if(z==='lift'&&t.s<S_LIFT1&&!lift)lift={v:t.v,x,z:zz,roue:LIFT.type==='tyre'};
      if(!t.dz&&(z==='station'||(z==='prelift'&&t.s<S_ST+TLEN)))sources.push({id:'p'+t.i,type:'pneus',v:t.v,n:.6,x,z:zz}); // roues motrices de la gare
      if(pente>SON_CRI.pente&&t.v>SON_CRI.v){if(!sonCri[t.i]){sonCri[t.i]=true;sfx.scream(count(t),x,zz,clamp(.35+pente*.7,.4,1));}}
      else if(pente<SON_CRI.pente*.2)sonCri[t.i]=false;}
    if(!lift){const t=trains.find(o=>o.st==='run'&&o.dz&&o.v>.05);if(t){frameAt(t.s-TLEN/2,_cf);lift={v:t.v,x:_cf.p.x,z:_cf.p.z,roue:t.dz==='tyre'};}} // entraînement réglé d'une zone ou de la gare (roues ou chaîne) : même son que le lift
    if(sonPortes!==null&&sonPortes!==!!G.gatesOpen)sfx.portillons(milieu.x,milieu.z,!!G.gatesOpen);sonPortes=!!G.gatesOpen;
    const f=cam.follow>=0?trains[cam.follow]:null;
    return {sources,lift,wind:f&&f.st==='run'?Math.min(.18,f.v*f.v/3200):0}; // wind : air de la course, caméra sur le train
  }});
