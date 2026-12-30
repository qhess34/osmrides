'use strict';
/* Parties de bâtiment OSM (building:part=*, propriétaire 04/12 : « les parties doivent être dessinées à partir d'OSM » ; docs/ref/decor.md « Parties de bâtiment »).
   Volume vu de dessus à son emplacement OSM, de min_height (défaut 0) à height (sinon building:levels × 2,5 m ESTIMÉ, sinon 3 m ESTIMÉ) : sommet teinté, arêtes éclairées / ombrées
   comme les bâtiments (lumière du nord-ouest), toit roof:* s'il est donné (roofGeom, drawPans), ombre portée balayée de min_height à height (un poteau projette une ombre attachée).
   Teinte lue dans OSM seulement : building:colour > colour > roof:colour, puis building:material > material > roof:material (table commune ROOF_MAT, matOf) ;
   un part quasi circulaire de moins de 3 m (cercleLisse) est dessiné en vrai cercle lisse (centre = centroïde, rayon = moyenne), arêtes, ombre et hauteur gardées ;
   sans tag : petit part rond (polygone quasi circulaire de 1,2 m de diamètre au plus) = poteau en bois sourd ESTIMÉ, sinon gris neutre ESTIMÉ. Rien n'est déplacé ni ajouté.
   Parent = bâtiment OSM dont l'emprise contient le part (centre et sommets) : le part est dessiné juste avant le toit du parent, donc caché par lui et visible quand il s'efface
   (bldA : zoom fort, « Toits ») ; sans ombre au soleil (il est à l'ombre du toit) ; un part qui coïncide avec son parent (90 % de son aire ou plus) n'est pas dessiné (pas de doublon).
   Sans parent : dessiné avant les toits, avec son ombre. Ordre entre parts : rang commun (layer, sinon level > 0 : rangOf), puis hauteur. Chargé avant decor.js. */
const PART_BOIS='#6b5541',PART_GRIS='#8e8f8c',PART_ROND=1.2,PART_H=3; // teintes, diamètre maximal d'un poteau rond, hauteur sans tag : ESTIMÉS
// Petit polygone quasi circulaire (colonne, poteau, pilier ; propriétaire 04/12, colonnes de Zeus « bien rondes sur OSM ») : 8 sommets au moins, écart de chaque rayon à la moyenne < 15 %, emprise < 3 m
// (CERCLE_*, ESTIMÉS) -> {x, z, r} (centre = centroïde des sommets, rayon = moyenne), sinon null ; mkCercle = vrai cercle lisse (Path2D), polyCercle = même cercle en 48 sommets fermés (arêtes, ombre).
const CERCLE_N=8,CERCLE_ECART=.15,CERCLE_EMPRISE=3;
function cercleLisse(P){const Q=P.length>1&&P[0][0]===P[P.length-1][0]&&P[0][1]===P[P.length-1][1]?P.slice(0,-1):P;if(Q.length<CERCLE_N)return null;
  let x=0,z=0,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of Q){x+=q[0];z+=q[1];x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
  if(Math.max(x1-x0,z1-z0)>=CERCLE_EMPRISE)return null;x/=Q.length;z/=Q.length;const R=Q.map(q=>Math.hypot(q[0]-x,q[1]-z)),r=R.reduce((a,b)=>a+b)/R.length;
  return r>0&&R.every(v=>Math.abs(v-r)<CERCLE_ECART*r)?{x,z,r}:null;}
function mkCercle(C){const p=new Path2D;p.arc(C.x,C.z,C.r,0,2*Math.PI);p.closePath();return p;}
function polyCercle(C){const P=[];for(let i=0;i<48;i++){const a=2*Math.PI*i/48;P.push([C.x+C.r*Math.cos(a),C.z+C.r*Math.sin(a)]);}P.push(P[0]);return P;}
// part rond : 8 sommets au moins, rayons au centre réguliers (min ≥ 0,8 × max), diamètre ≤ PART_ROND
function partRond(P){const Q=P.length>1&&P[0][0]===P[P.length-1][0]&&P[0][1]===P[P.length-1][1]?P.slice(0,-1):P;if(Q.length<8)return false;
  let x=0,z=0;for(const q of Q){x+=q[0];z+=q[1];}x/=Q.length;z/=Q.length;const R=Q.map(q=>Math.hypot(q[0]-x,q[1]-z)),mx=Math.max(...R);return 2*mx<=PART_ROND&&Math.min(...R)>=.8*mx;}
// teinte OSM d'un part : [couleur, tag lu] ou null
function partOSM(f){for(const k of ['building:colour','colour','roof:colour']){const c=colOf(tagOf(f,k));if(c)return [c,k];}
  for(const k of ['building:material','material','roof:material']){const c=matOf(tagOf(f,k));if(c)return [c,k];}return null;}
// ombre balayée du polygone de la hauteur a à la hauteur b (direction SHX, SHZ) : copies aux deux bouts + quadrilatère de chaque arête, tous orientés dans le même sens (union par nonzero)
function partOmbre(P,a,b){const o=new Path2D,poly=Q=>{let s=0;for(let i=0;i<Q.length;i++){const p=Q[i],q=Q[(i+1)%Q.length];s+=p[0]*q[1]-q[0]*p[1];}if(s<0)Q=Q.slice().reverse();Q.forEach((q,i)=>i?o.lineTo(q[0],q[1]):o.moveTo(q[0],q[1]));o.closePath();};
  const t=(q,h)=>[q[0]+h*SHX,q[1]+h*SHZ];poly(P.map(q=>t(q,a)));poly(P.map(q=>t(q,b)));for(let i=1;i<P.length;i++)poly([t(P[i-1],a),t(P[i],a),t(P[i],b),t(P[i-1],b)]);return o;}
// construit un part (appelé par decor.js pour chaque building:part fermé)
function partie(f,p){const C=cercleLisse(f.p),P=C?polyCercle(C):f.p,mh=numOf(f,'min_height')||0,lv=numOf(f,'building:levels'),hd=numOf(f,'height'),h=Math.max(mh,hd||(lv?mh+lv*2.5:mh+PART_H)),O=partOSM(f),rond=partRond(f.p);
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
  const lit=new Path2D,dark=new Path2D;let ar=0;for(let j=0;j<P.length-1;j++)ar+=P[j][0]*P[j+1][1]-P[j+1][0]*P[j][1];
  for(let j=0;j<P.length-1;j++){const a=P[j],b=P[j+1],sg=ar>0?1:-1,nx=(b[1]-a[1])*sg,nz=-(b[0]-a[0])*sg,pp=nx*-.8+nz*-.6>0?lit:dark;pp.moveTo(a[0],a[1]);pp.lineTo(b[0],b[1]);}
  return {id:f.id||null,p,pts:P,mh,h,hEst:!hd,rk:rangOf(lvOf(f)),rf:roofGeom(P,f),col:O?O[0]:rond?PART_BOIS:PART_GRIS,src:O?O[1]:rond?'bois ESTIMÉ':'gris ESTIMÉ',rond,lit,dark,
    dim:Math.min(x1-x0,z1-z0),m:[(x0+x1)/2,(z0+z1)/2],ar:Math.abs(ar)/2,sh:partOmbre(P,mh,h),par:null};}
// parent : bâtiment de LY.bld qui contient le centre et tous les sommets du part ; coïncidence (≥ 90 % de l'aire du parent) : part non dessiné
function partParents(L,B){for(const o of L){const b=B.find(b=>b.pts&&pipXZ(b.pts,o.m[0],o.m[1])&&o.pts.every(q=>pipXZ(b.pts,q[0],q[1])||dPl(q[0],q[1],b.pts)<.3));
  if(b){o.par=b;if(o.ar>=.9*aireM2(b.pts))o.skip=true;}}
  L.sort((a,b)=>a.rk-b.rk||a.h-b.h);}
function drawPart(o){if(o.skip)return;ctx.globalAlpha=1;ctx.fillStyle=o.col;ctx.fill(o.p);
  if(o.rond&&o.par){ctx.strokeStyle='#2a221b';lw(Math.min(.09,o.dim*.09),1.2);ctx.stroke(o.p);return;} // colonne sous un toit retiré : coupe nette, aplat et contour franc (propriétaire 23/12)
  ctx.save();ctx.clip(o.p);const w=Math.min(3.4,o.dim*.35);if(!(o.rf&&o.rf.shape==='flat')){ctx.lineWidth=w;ctx.strokeStyle='rgba(255,255,255,.22)';ctx.stroke(o.lit);ctx.strokeStyle='rgba(0,0,0,.28)';ctx.stroke(o.dark);} // faces : arêtes éclairées / ombrées ; aucune sur un toit plat (OSM)
  if(o.rf&&o.rf.pans.length)drawPans(o.rf,1);ctx.globalAlpha=1;ctx.restore();ctx.strokeStyle='rgba(40,30,22,.6)';lw(Math.min(.25,o.dim*.06),.6);ctx.stroke(o.p);}
// ombre au sol : parts sans parent seulement (sous un toit, l'ombre du toit les couvre)
function partOmbres(){for(const o of LY.part)if(!o.par&&!o.skip)ctx.fill(o.sh);}
