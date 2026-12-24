'use strict';
/* ══════════ FAÎTAGES TRACÉS DANS OSM (roof:ridge=yes, propriétaire 24/12 : « utilise roof:ridge=yes pour les versants des toits ») ══════════
   docs/ref/decor.md « Faîtages d'OSM ». Une ligne roof:ridge=yes donne le vrai faîtage d'un toit : position, direction, nombre. Chaque versant descend perpendiculairement à SON faîtage.
   Faîtages qui se rejoignent (L, T, Y) : la noue ou l'arêtier suit la bissectrice (pentes égales, ESTIMÉ). Faîtage qui finit au-dedans d'un toit en croupe : versant de bout en plus. */
const FAITES=OSM.feats.filter(f=>f.k==='roof:ridge=yes'&&f.p.length>1),FAITE_BORD=.35,FAITE_FORMES=['gabled','skillion','hipped','half-hipped','saltbox']; // FAITE_BORD (m) : tolérance des arrondis de l'import (0,1 m)
const dContour=(q,P)=>dPl(q[0],q[1],P[0][0]===P[P.length-1][0]&&P[0][1]===P[P.length-1][1]?P:P.concat([P[0]]));
// Toit d'un faîtage : le plus petit bâtiment qui le contient en entier (bout sur le contour admis)
const FAITE_DE=new Map;let faitesFaits=false;
function faitesDe(pts){if(!faitesFaits){faitesFaits=true;const B=OSM.feats.filter(f=>f.c&&f.p.length>3&&/^building/.test(f.k)&&f.k!=='building=no');
    const aire=P=>Math.abs(P.reduce((a,q,i)=>{const r=P[(i+1)%P.length];return a+q[0]*r[1]-r[0]*q[1];},0));
    for(const r of FAITES){const m=[(r.p[0][0]+r.p[1][0])/2,(r.p[0][1]+r.p[1][1])/2];let best=null,ba=1e18;
      for(const b of B)if(pipXZ(b.p,m[0],m[1])&&r.p.every(q=>pipXZ(b.p,q[0],q[1])||dContour(q,b.p)<FAITE_BORD)){
        const a=aire(b.p)*(numOf(b,'roof:height')||tagOf(b,'roof:shape')||tagOf(b,'roof:material')?1:4);if(a<ba){ba=a;best=b;}} // un bâtiment sans aucun tag de toit passe après
      if(best)FAITE_DE.set(best.p,(FAITE_DE.get(best.p)||[]).concat([r.p]));}}
  return FAITE_DE.get(pts)||null;}
// Découpe d'un polygone convexe par le demi-plan n·(q-o) >= 0
function demiPlan(P,o,n){const R=[],v=P.map(q=>(q[0]-o[0])*n[0]+(q[1]-o[1])*n[1]);
  for(let i=0;i<P.length;i++){const j=(i+1)%P.length;if(v[i]>=0)R.push(P[i]);if((v[i]>=0)!==(v[j]>=0)){const t=v[i]/(v[i]-v[j]);R.push([P[i][0]+(P[j][0]-P[i][0])*t,P[i][1]+(P[j][1]-P[i][1])*t]);}}
  return R;}
// Remplace les pans calculés sur le rectangle d'emprise par ceux des faîtages d'OSM  ; sh : forme lue ; null si aucun faîtage
function versantsOSM(pts,f,sh){const L=faitesDe(pts);if(!L)return null;const len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  let S=[];for(const l of L)for(let i=1;i<l.length;i++)if(len(l[i-1],l[i])>.2)S.push([l[i-1],l[i]]);
  for(let i=0;i<S.length;i++)for(const T of S.slice())for(const q of T){ // faîtage touché en son milieu (T) : coupé à cet endroit
    const [a,b]=S[i];if(T===S[i])continue;const l=len(a,b),t=((q[0]-a[0])*(b[0]-a[0])+(q[1]-a[1])*(b[1]-a[1]))/l;if(t<FAITE_BORD||t>l-FAITE_BORD)continue;
    const p=[a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l];if(len(p,q)<FAITE_BORD){S[i]=[a,q];S.push([q,b]);}}
  if(!S.length)return null;
  const x=pts.map(q=>q[0]),z=pts.map(q=>q[1]),M=3,cadre=[[Math.min(...x)-M,Math.min(...z)-M],[Math.max(...x)+M,Math.min(...z)-M],[Math.max(...x)+M,Math.max(...z)+M],[Math.min(...x)-M,Math.max(...z)+M]];
  const ang=numOf(f,'roof:angle'),rl=numOf(f,'roof:levels'),rh=numOf(f,'roof:height')||(rl?rl*2.5:0),pans=[],croupe=/hipped$/.test(sh);let H=0;
  const pan=(P,n,o)=>{if(P.length<3)return;const w=Math.max(.3,...pts.filter(q=>{const u=demiPlan(P,q,n);return u.length&&dansConvexe(P,q);}).map(q=>(q[0]-o[0])*n[0]+(q[1]-o[1])*n[1]));
    const h=numOf(f,'roof:height')||(ang?w*Math.tan(ang*Math.PI/180):rh||w*Math.tan(Math.PI/6));H=Math.max(H,h);pans.push({P,n,sl:Math.atan2(h,w)});}; // hauteur : comme roofGeom (30° ESTIMÉS sans tag)
  const dansConvexe=(P,q)=>{let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],c=(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]);if(Math.abs(c)<1e-6)continue;if(s&&Math.sign(c)!==s)return false;s=Math.sign(c);}return true;};
  const sortie=(o,u)=>{let t=.1;while(t<80&&pipXZ(pts,o[0]+u[0]*t,o[1]+u[1]*t))t+=.1;return t;}; // distance au contour dans une direction
  for(const s of S)for(const cote of [1,-1]){const l=len(s[0],s[1]),d=[(s[1][0]-s[0][0])/l,(s[1][1]-s[0][1])/l],n=[-d[1]*cote,d[0]*cote];let P=demiPlan(cadre,s[0],n);
    for(const k of [0,1]){const o=s[k],u=k?[-d[0],-d[1]]:d; // u : du bout vers le faîtage
      const V=S.filter(q=>q!==s).flatMap(q=>[0,1].filter(j=>len(q[j],o)<FAITE_BORD).map(j=>{const m=len(q[0],q[1]);return [(q[1-j][0]-q[j][0])/m,(q[1-j][1]-q[j][1])/m];}));
      if(V.length){let a=1e9;for(const v of V){let t=Math.atan2(v[0]*n[0]+v[1]*n[1],v[0]*u[0]+v[1]*u[1]);if(t<=1e-6)t+=2*Math.PI;a=Math.min(a,t);} // premier faîtage voisin en tournant de ce côté
        const h=a/2;P=demiPlan(P,o,[Math.sin(h)*u[0]-Math.cos(h)*n[0],Math.sin(h)*u[1]-Math.cos(h)*n[1]]);} // bissectrice : noue ou arêtier
      else if(croupe&&dContour(o,pts)>.5){const t=sortie(o,[-u[0],-u[1]]),w=sortie(o,n),e=[-u[0],-u[1]],m=Math.hypot(t,w); // croupe : arêtier vers l'angle
        const q=[(-e[0]*w+n[0]*t)/m,(-e[1]*w+n[1]*t)/m];if(cote===1){const w2=sortie(o,[-n[0],-n[1]]),m2=Math.hypot(t,w2);
          pan(demiPlan(demiPlan(cadre,o,[-q[0],-q[1]]),o,[(e[0]*w2+n[0]*t)/m2,(e[1]*w2+n[1]*t)/m2]),e,o);}
        P=demiPlan(P,o,q);}}
    for(const q of S){if(q===s||q.some(a=>s.some(b=>len(a,b)<FAITE_BORD)))continue;const m=[(q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2]; // faîtage séparé, du même côté : noue à mi-chemin
      if((m[0]-s[0][0])*n[0]+(m[1]-s[0][1])*n[1]<=.3)continue;const lq=len(q[0],q[1]);let nq=[-(q[1][1]-q[0][1])/lq,(q[1][0]-q[0][0])/lq];const c=[(s[0][0]+s[1][0])/2,(s[0][1]+s[1][1])/2];
      if((c[0]-m[0])*nq[0]+(c[1]-m[1])*nq[1]<0)nq=[-nq[0],-nq[1]];const k=[nq[0]-n[0],nq[1]-n[1]],K=Math.hypot(k[0],k[1]);if(K<.05)continue;
      const c0=nq[0]*q[0][0]+nq[1]*q[0][1]-n[0]*s[0][0]-n[1]*s[0][1];P=demiPlan(P,[k[0]*c0/K/K,k[1]*c0/K/K],k);}
    pan(P,n,s[0]);}
  const R=S.reduce((a,b)=>len(b[0],b[1])>len(a[0],a[1])?b:a),l=len(R[0],R[1]),d=[(R[1][0]-R[0][0])/l,(R[1][1]-R[0][1])/l],e=[-d[1],d[0]],U=pts.map(q=>q[0]*d[0]+q[1]*d[1]),V=pts.map(q=>q[0]*e[0]+q[1]*e[1]);
  const u0=Math.min(...U),u1=Math.max(...U),v0=Math.min(...V),v1=Math.max(...V),cu=(u0+u1)/2,cv=(v0+v1)/2; // repère du toit : faîtage le plus long
  return {shape:sh,c:[d[0]*cu+e[0]*cv,d[1]*cu+e[1]*cv],d,hl:(u1-u0)/2,hw:(v1-v0)/2,rh:H,ridge:R,ridges:S,lines:S.slice(),pans,osm:1};}
