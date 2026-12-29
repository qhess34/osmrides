'use strict';
/* ══════════ SONS DU TYPE : ce que le mélangeur (engine/noyau/sons.js) doit faire entendre (docs/ref/sons.md) ══════════
   Appelé à chaque image. Roulement selon la vitesse (bob : son propre ; acier et bois : son d'origine), lift, cris à chaque plongeon. Seuils ESTIMÉS. */
const SON_CRI={v:5,
  pente:(()=>{let m=0;const f=mkF();for(let s=0;s<L;s+=1){frameAt(s,f);m=Math.max(m,-f.T.y);}return Math.min(.28,m*.7);})()}; // plongeon : pente (sinus ; circuit doux : 70 % de sa plus forte pente) et vitesse (m/s) à partir desquelles on crie
const sonCri=trains.map(()=>true); // déjà crié pour la descente en cours (vrai au chargement : une partie reprise en pleine descente ne crie pas)
extension({nom:'montagnes-russes',
  essieux:()=>Array.from({length:Math.min(4,NCARS)},(_,k)=>[k*CAR+CAR*.2,k*CAR+CAR*.8]).flat(), // deux essieux par wagon (ESTIMÉ)
  sons(){
    const sources=[];let lift=null,vmax=0; // vmax : train le plus rapide hors gare et lift
    for(const t of trains){
      if(t.st!=='run'||!(t.v>.05)){if(t.st!=='run')sonCri[t.i]=false;continue;}
      const z=zoneOf(t.s);frameAt(t.s-TLEN/2,_cf);const {x,z:zz}=_cf.p,pente=-_cf.T.y;
      if(z==='course'||z==='brake')vmax=Math.max(vmax,t.v);
      if(BOB)sources.push({id:'t'+t.i,type:'bob',v:t.v,n:clamp(Math.pow(t.v/22,1.25),.015,1),x,z:zz});
      if(z==='lift'&&t.s<S_LIFT1&&!lift)lift={v:t.v,x,z:zz,roue:LIFT.type==='tyre'};
      if(pente>SON_CRI.pente&&t.v>SON_CRI.v){if(!sonCri[t.i]){sonCri[t.i]=true;sfx.scream(count(t),x,zz,clamp(.35+pente*.7,.4,1));}}
      else if(pente<SON_CRI.pente*.2)sonCri[t.i]=false;}
    if(!lift){const t=trains.find(o=>o.st==='run'&&o.dz&&o.v>.05);if(t){frameAt(t.s-TLEN/2,_cf);lift={v:t.v,x:_cf.p.x,z:_cf.p.z,roue:t.dz==='tyre'};}} // entraînement réglé d'une zone ou de la gare (roues ou chaîne) : même son que le lift
    const f=cam.follow>=0?trains[cam.follow]:null;
    return {sources,lift,rumble:BOB?0:Math.min(.5,vmax/24*(f?.45:.28)),wind:f&&f.st==='run'?Math.min(.18,f.v*f.v/3200):0}; // wind : air de la course, caméra sur le train
  }});
