'use strict';
/* Chemins des visiteurs lus dans OSM (propriétaire, 03/12, osmrides#53 ; docs/ref/decor.md « Promenade et sortie ») : aucune clé de SITE (ni noStroll, ni exit.tails).
   - Promenade : autorisée partout où il y a un chemin ; seul un objet OSM `access=private` l'interdit (décision du propriétaire, 04/12 : ni `no` ni `permissive`), sur le chemin
     lui-même ou sur un chemin dont le milieu est dans une zone (polygone) ainsi taguée. Le chemin reste dessiné.
   - Sortie : après la dernière porte du trajet de sortie (SITE.exit.path), les visiteurs suivent les chemins OSM qui la prolongent (graphe des chemins piétons : highway=footway|steps|path|pedestrian
     en ligne, plus SITE.paths) ; à chaque carrefour ils choisissent au hasard une branche (jamais demi-tour), jusqu'à la fin du chemin, la sortie de la carte ou LONG_SORTIE m ; le trajet de sortie lui-même n'est jamais remonté.
   - Zones piétonnes (propriétaire, 04/12) : une zone piétonne (feat highway=pedestrian fermé : area=yes, area:highway piéton, place=square, multipolygone, avec ses trous) est un chemin où l'on marche partout.
     Dans le graphe, tout chemin (ou la fin du trajet de sortie) qui touche son contour (à BORD_ZONE m) est relié à chaque autre chemin qui le touche par le plus court trajet DANS la zone,
     sans traverser un trou, un bâtiment ni une voie routière (sommets rentrants et trous comme relais) : le visiteur arrivé au bord la traverse et repart par l'un d'eux. */
const sansPromenade=f=>tagOf(f,'access')==='private';
const ZONES_SANS=OSM.feats.filter(f=>f.c&&f.p.length>3&&sansPromenade(f)).map(f=>f.p); // zones taguées access=private
const promenadeOk=f=>{if(sansPromenade(f))return false;const m=f.p[f.p.length>>1];return !ZONES_SANS.some(P=>pipXZ(P,m[0],m[1]));};
const LONG_SORTIE=80,RACCORD_SORTIE=12,FUSION_SORTIE=.6; // longueur suivie après la porte, distance maximale entre la fin du trajet de sortie et un chemin OSM, fusion des nœuds : ESTIMÉS
const CH_KINDS=/^highway=(footway|steps|path|pedestrian)$/;
// graphe : nœuds {x, z, v:[voisins]} ; deux sommets à moins de FUSION_SORTIE m (un nœud OSM commun) sont le même nœud
const ESPACE_RELAIS=3,BORD_ZONE=1,PAS_ZONE=.2,MARGE_ZONE=1.2,PAS_ECH=1; // ESTIMÉS : espacement minimal des relais le long d'un contour courbe (sauf angle vif), distance maximale d'un chemin au contour d'une zone piétonne (nœud OSM non partagé), tolérance de longeage d'un mur, marge gardée le long des murs et des trous (les visiteurs s'écartent de 0,7 m), pas d'échantillonnage
const ROUTES=/^highway=(service|unclassified|track|residential|living_street|road|tertiary|secondary|primary)$/;
const croise=(a,b,c,d)=>{const dx=b[0]-a[0],dz=b[1]-a[1],ex=d[0]-c[0],ez=d[1]-c[1],den=dx*ez-dz*ex;if(Math.abs(den)<1e-12)return false;
  const u=((c[0]-a[0])*ez-(c[1]-a[1])*ex)/den,v=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/den;return u>1e-6&&u<1-1e-6&&v>1e-6&&v<1-1e-6;}; // intersection propre (hors extrémités)
const croiseLigne=(a,b,P)=>{for(let i=1;i<P.length;i++)if(croise(a,b,P[i-1],P[i]))return true;return false;};
// point le plus proche de (x, z) sur la ligne P : [x, z, distance]
function procheLigne(x,z,P){let m=[0,0,1e9];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1e-9,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)),qx=a[0]+dx*t,qz=a[1]+dz*t,d=Math.hypot(qx-x,qz-z);if(d<m[2])m=[qx,qz,d];}return m;}
const dansZone=(Z,x,z)=>pipXZ(Z.p,x,z)&&!(Z.h||[]).some(H=>pipXZ(H,x,z));
const procheBord=(Z,x,z)=>{let m=[0,0,1e9];for(const R of [Z.p].concat(Z.h||[])){const q=procheLigne(x,z,R);if(q[2]<m[2])m=q;}return m;};
// segment a-b entièrement dans la zone Z (ni trou ni sortie du contour), sans bâtiment ni voie routière (obst : {bats, routes} proches de Z)
function libreZone(Z,a,b,obst){
  const x0=Math.min(a[0],b[0])-MARGE_ZONE,x1=Math.max(a[0],b[0])+MARGE_ZONE,z0=Math.min(a[1],b[1])-MARGE_ZONE,z1=Math.max(a[1],b[1])+MARGE_ZONE,near=[],nearB=[]; // arêtes voisines du segment
  const pick=(P,out)=>{for(let i=1;i<P.length;i++){const c=P[i-1],d=P[i];if(Math.max(c[0],d[0])>=x0&&Math.min(c[0],d[0])<=x1&&Math.max(c[1],d[1])>=z0&&Math.min(c[1],d[1])<=z1)out.push([c,d]);}};
  for(const R of [Z.p].concat(Z.h||[]))pick(R,near);for(const B of obst.bats)pick(B,nearB);
  for(const [c,d] of near.concat(nearB))if(croise(a,b,c,d))return false; // (liste réutilisée ci-dessous)
  for(const R of obst.routes)if(croiseLigne(a,b,R))return false;
  const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2; // aucune arête franchie : le segment est entièrement dedans ou dehors
  if(!dansZone(Z,mx,mz)&&procheBord(Z,mx,mz)[2]>PAS_ZONE)return false;
  if(obst.bats.some(B=>pipXZ(B,mx,mz)&&procheLigne(mx,mz,B)[2]>PAS_ZONE))return false;
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.round(l/PAS_ECH)),all=near.concat(nearB),dmin=(x,z)=>{let m=1e9;for(const [c,d] of all){const e=procheLigne(x,z,[c,d])[2];if(e<m)m=e;}return m;};
  for(let i=1;i<n;i++){const t=i/n;if(t*l>MARGE_ZONE&&(1-t)*l>MARGE_ZONE&&dmin(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)<MARGE_ZONE*.7)return false;} // loin des extrémités (sur le contour) : à distance des murs
  return true;}
// relais d'une zone : sommets rentrants du contour extérieur et tous les sommets des trous, décalés de MARGE_ZONE vers l'intérieur (côté de la zone, loin du mur) ; sans place : écartés
function relaisZone(Z,obst){const out0=[],cand=[],R=Z.p,espacer=L=>{let acc=1e9,last=null;for(const e of L){const [c,p,q]=e,d1=[c[0]-p[0],c[1]-p[1]],d2=[q[0]-c[0],q[1]-c[1]],cos=(d1[0]*d2[0]+d1[1]*d2[1])/((Math.hypot(...d1)*Math.hypot(...d2))||1);
      acc=last&&Math.hypot(c[0]-last[0],c[1]-last[1])<ESPACE_RELAIS*3?acc+Math.hypot(c[0]-last[0],c[1]-last[1]):1e9;if(acc>=ESPACE_RELAIS||cos<.85){out0.push(e);acc=0;}last=c;}},n=R.length-(R[0][0]===R[R.length-1][0]&&R[0][1]===R[R.length-1][1]?1:0);let A=0;
  for(let i=0;i<n;i++){const a=R[i],b=R[(i+1)%n];A+=a[0]*b[1]-b[0]*a[1];}
  for(let i=0;i<n;i++){const p=R[(i+n-1)%n],c=R[i],q=R[(i+1)%n];if(((c[0]-p[0])*(q[1]-c[1])-(c[1]-p[1])*(q[0]-c[0]))*A<0)cand.push([c,p,q]);}
  espacer(cand);
  for(const H of Z.h||[]){const m=H.length-(H[0][0]===H[H.length-1][0]&&H[0][1]===H[H.length-1][1]?1:0);const h=[];for(let i=0;i<m;i++)h.push([H[i],H[(i+m-1)%m],H[(i+1)%m]]);espacer(h);}
  const out=[];
  for(const [c,p,q] of out0){const d1=[c[0]-p[0],c[1]-p[1]],d2=[q[0]-c[0],q[1]-c[1]],l1=Math.hypot(...d1)||1,l2=Math.hypot(...d2)||1,w=[d1[0]/l1-d2[0]/l2,d1[1]/l1-d2[1]/l2],lw=Math.hypot(...w);if(lw<1e-6)continue;
    let best=null;for(const sg of [1,-1]){const x=c[0]+sg*w[0]/lw*MARGE_ZONE,z=c[1]+sg*w[1]/lw*MARGE_ZONE;if(!dansZone(Z,x,z)||procheBord(Z,x,z)[2]<MARGE_ZONE*.7||obst.bats.some(B=>pipXZ(B,x,z)||procheLigne(x,z,B)[2]<MARGE_ZONE*.7))continue;
      const d=procheBord(Z,x,z)[2];if(!best||d>best[2])best=[x,z,d];}
    if(best)out.push([best[0],best[1]]);}
  return out;}
// relie dans le graphe N les nœuds qui touchent la zone Z : arête n-m portant `via` = trajet dans la zone (points intermédiaires, du bord de n au bord de m)
function relierZone(N,Z,obst){
  const xs=Z.p.map(q=>q[0]),zs=Z.p.map(q=>q[1]),x0=Math.min(...xs)-2,x1=Math.max(...xs)+2,z0=Math.min(...zs)-2,z1=Math.max(...zs)+2;
  const dans=P=>P.some(q=>q[0]>=x0&&q[0]<=x1&&q[1]>=z0&&q[1]<=z1),ob={bats:obst.bats.filter(dans),routes:obst.routes.filter(dans)};
  const att=[];for(const n of N){if(n.x<x0||n.x>x1||n.z<z0||n.z>z1)continue;
    const dd=dansZone(Z,n.x,n.z),b=procheBord(Z,n.x,n.z);if(!dd&&b[2]>BORD_ZONE)continue;
    att.push({n,s:dd?[n.x,n.z]:[b[0],b[1]]});} // nœud hors zone mais à moins de BORD_ZONE : projeté sur le contour
  if(att.length<2)return;
  const V=att.map(a=>a.s).concat(relaisZone(Z,ob)),M=V.length,K=att.length,vis=[];
  for(let i=0;i<M;i++)vis.push(new Array(M).fill(false));
  for(let i=0;i<M;i++)for(let j=i+1;j<M;j++)if((j<K&&Math.hypot(V[i][0]-V[j][0],V[i][1]-V[j][1])<1e-6)||libreZone(Z,V[i],V[j],ob))vis[i][j]=vis[j][i]=true;
  for(let i=0;i<K;i++){ // Dijkstra depuis l'accès i dans le graphe de visibilité
    const D=new Array(M).fill(Infinity),prev=new Array(M).fill(-1),fait=new Array(M).fill(false);D[i]=0;
    for(;;){let u=-1;for(let k=0;k<M;k++)if(!fait[k]&&D[k]<Infinity&&(u<0||D[k]<D[u]))u=k;if(u<0)break;fait[u]=true;
      for(let k=0;k<M;k++)if(vis[u][k]&&!fait[k]){const d=D[u]+Math.hypot(V[u][0]-V[k][0],V[u][1]-V[k][1]);if(d<D[k]){D[k]=d;prev[k]=u;}}}
    for(let j=i+1;j<K;j++){const a=att[i].n,b=att[j].n;if(a===b||D[j]===Infinity||a.v.includes(b))continue;
      const via=[];for(let k=j;k>=0;k=prev[k])via.push(V[k]);via.reverse();const inv=via.slice().reverse();via.Z=inv.Z=Z; // du bord de a au bord de b ; Z : zone traversée
      a.v.push(b);b.v.push(a);(a.via||(a.via=new Map())).set(b,via);(b.via||(b.via=new Map())).set(a,inv);}}}
function grapheChemins(lignes,tol,zones,obst){
  const N=[],cell=new Map(),K=2,cl=(x,z)=>Math.floor(x/K)+','+Math.floor(z/K);
  const noeud=(x,z)=>{const cx=Math.floor(x/K),cz=Math.floor(z/K);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const n of cell.get((cx+i)+','+(cz+j))||[])if(Math.hypot(n.x-x,n.z-z)<=tol)return n;
    const n={x,z,v:[]};N.push(n);let c=cell.get(cl(x,z));if(!c)cell.set(cl(x,z),c=[]);c.push(n);return n;};
  for(const L of lignes){let a=null;for(const p of L){const b=noeud(p[0],p[1]);if(a&&a!==b&&!a.v.includes(b)){a.v.push(b);b.v.push(a);}a=b;}}
  for(const Z of zones||[])relierZone(N,Z,obst);
  return N;}
// chemin suivi depuis le point dep : [[x, z]…] au hasard à chaque carrefour. Départ : le nœud de dep s'il se prolonge par un chemin permis ; sinon le nœud permis le plus proche à moins de
// raccord m (raccord non cartographié, ESTIMÉ) ; sinon rien (le trajet de sortie s'arrête). exclus(n) : nœuds interdits (le trajet de sortie lui-même).
function suiteChemins(N,dep,raccord,lmax,dans,exclus,tol){
  const ok=n=>!(exclus&&exclus(n)),d=n=>Math.hypot(n.x-dep[0],n.z-dep[1]);
  let n0=null,d0=tol;for(const n of N)if(d(n)<=d0){d0=d(n);n0=n;}
  if(!n0||!n0.v.some(ok)){n0=null;d0=raccord;for(const n of N)if(ok(n)&&d(n)>tol&&d(n)<d0){d0=d(n);n0=n;}}
  if(!n0)return [];
  const out=[[n0.x,n0.z]];let prev=null,cur=n0,L=0;
  while(L<lmax){const c=cur.v.filter(n=>n!==prev&&ok(n));if(!c.length)break;const nx=c[Math.floor(Math.random()*c.length)];
    const via=(cur.via&&cur.via.get(nx))||[];let q=[cur.x,cur.z];for(const w of via.concat([[nx.x,nx.z]])){L+=Math.hypot(w[0]-q[0],w[1]-q[1]);q=w;}
    const dz=q=>{if(via.Z)q.Z=via.Z;return q;};dz(out[out.length-1]);for(const w of via)out.push(dz([w[0],w[1]]));out.push(dz([nx.x,nx.z])); // Z : zone piétonne traversée (exitPath y garde les visiteurs)
    prev=cur;cur=nx;if(dans&&!dans(nx.x,nx.z))break;}
  return out;}
let GRAPHE_CH=null;
function grapheSortie(){ // construit à la première sortie (zones piétonnes : ~0,5 s sur une grande zone)
  if(!GRAPHE_CH){const L=OSM.feats.filter(f=>!f.c&&CH_KINDS.test(f.k)&&promenadeOk(f)).map(f=>f.p).concat(cheminsSite(),[[SITE.exit.path[SITE.exit.path.length-1]]]), // la fin du trajet de sortie est un nœud (elle peut toucher une zone piétonne)
      zones=OSM.feats.filter(f=>f.c&&f.p.length>3&&f.k==='highway=pedestrian'&&promenadeOk(f)).map(f=>{const B=BASSINS.filter(o=>o.P.every(q=>dansZone(f,q[0],q[1]))).map(o=>o.P);
        return B.length?Object.assign({},f,{h:(f.h||[]).concat(B)}):f;}), // bassin d'une fontaine (fontaines.js) : un trou de la zone, contourné
      obst={bats:OSM.feats.filter(f=>f.c&&f.p.length>3&&/^building=/.test(f.k)&&f.k!=='building=roof'&&!estAbri(f)).map(f=>f.p),routes:OSM.feats.filter(f=>!f.c&&ROUTES.test(f.k)).map(f=>f.p)};
    GRAPHE_CH=grapheChemins(L,FUSION_SORTIE,zones,obst);}
  return GRAPHE_CH;}
function suiteSortie(dep){
  grapheSortie();
  const B=VIEW.bounds,X=SITE.exit.path.slice(0,-1); // le trajet de sortie lui-même n'est jamais remonté
  return suiteChemins(GRAPHE_CH,dep,RACCORD_SORTIE,LONG_SORTIE,(x,z)=>x>B[0]-30&&x<B[1]+30&&z>B[2]-30&&z<B[3]+30,n=>X.some(q=>Math.hypot(q[0]-n.x,q[1]-n.z)<=FUSION_SORTIE),FUSION_SORTIE);}
