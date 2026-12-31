'use strict';
/* Décor OSM : surfaces, eaux, objets sans dessin propre. */
/* ══════════ DÉCOR (OSM), PERSONNES, FILE, SALLE DE CONTRÔLE, IMAGE ══════════ */
// Décor réel : bâtiments, allées, plans d'eau, bois
const mkPath=(pts,close)=>{const p=new Path2D;pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));if(close)p.closePath();return p;};
// Allée dessinée (3,2 m) coupée là où elle se confond avec un escalier (STAIRS, engine/queue.js) : l'escalier est dessiné seul, à sa largeur, sans être recouvert par le chemin.
// Palier au haut d'un escalier (LANDC, engine/queue.js, lot 6) : l'allée est coupée sous lui ; un bout d'allée de moins de 2 m n'est écarté que s'il tient ENTIÈREMENT sous le palier (un chemin OSM porte → escalier, même court, reste dessiné).
landCut();const inLand=(q,m,sauf)=>LANDC.some(L=>!(sauf&&sauf(L.o))&&Math.abs((q[0]-L.x)*L.ux+(q[1]-L.z)*L.uz)<L.h+m&&Math.abs((q[0]-L.x)*L.nx+(q[1]-L.z)*L.nz)<L.h+m);
const cutStairs=P=>{if(!STAIRS.length)return [P];const out=[];let run=[];
  const len=r=>{let n=0;for(let i=1;i<r.length;i++)n+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);return n;},
    keep=r=>r.length>1&&!(len(r)<2&&inLand(r[0],.2)&&inLand(r[r.length-1],.2));
  const near=q=>STAIRS.some(o=>q[0]>o.x0&&q[0]<o.x1&&q[1]>o.z0&&q[1]<o.z1&&dPl(q[0],q[1],o.p)<.15)||inLand(q,0),
    push=q=>{if(near(q)){if(keep(run))out.push(run);run=[];}else run.push(q);};
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],
    hit=STAIRS.some(o=>Math.max(a[0],b[0])>o.x0&&Math.min(a[0],b[0])<o.x1&&Math.max(a[1],b[1])>o.z0&&Math.min(a[1],b[1])<o.z1);
    if(!hit){push(a);continue;}const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.1));for(let k=0;k<n;k++)push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
  push(P[P.length-1]);if(keep(run))out.push(run);return out;};
const cen=pts=>{let x=0,z=0;for(const p of pts){x+=p[0];z+=p[1];}return [x/pts.length,z/pts.length];};
// Voies des attractions voisines (OSM.others) : un tronçon qui suit une voie de garage du site (au moins la moitié de ses points à moins de 1,5 m, ESTIMÉ) EST cette voie
// (Zeus : voie de maintenance OSM 938337765 / 938337766) : il n'est pas redessiné en gris par-dessus le garage et ses trains (issue #43, propriétaire 20/11).
const onYard=P=>vrai('surVoieDeGarage',P.p||P); // couche du type
let FIGE_GEN=0; // génération des couches figées (figee, plus bas) : augmentée à chaque changement de ce qu'elles dessinent (applyGame, file recalculée, apparence)
const LY={water:[],canal:[],lawn:[],forest:[],dirt:[],asph:[],aire:[],sol:[],trait:[],foot:[],footP:[],footA:[],road:[],hedge:[],bld:[],part:[],pier:[],exc:[],str:[],
  attO:[]},trees=[],FOOT=[],OSMBAR=[]; // OSMBAR : barrières OSM en ligne (fence, handrail, railing, wall), voir « Garde-corps ou barrière OSM » (osmFile)
// Objets OSM sans dessin propre (propriétaire 3/12 : rien d'écarté, rendu sobre) : surface de sol teintée (landuse, leisure ; LY.sol, sous les zones piétonnes), aire (attraction, pilier, îlot, sans clé connue ;
// LY.aire, après les eaux), contour discret ou ligne (boundary, power, amenity, tourism, grands polygones, lignes sans clé ; LY.trait). Teintes sourdes ESTIMÉES ; gris neutre sans information.
const SOL_LAND={commercial:'#b3ad9f',retail:'#b3ad9f',residential:'#aaa699',industrial:'#9d9c96',farmland:'#b4ad86',orchard:'#8f9a6a',vineyard:'#8f9a6a',
  cemetery:'#8d9879',recreation_ground:'#7f9468',village_green:'#7f9468',brownfield:'#9a8e78'},
  SOL_LEIS={park:'#7f9468',garden:'#7f9468',common:'#7f9468',pitch:'#9c9a82',sports_centre:'#9c9a82',track:'#9c9a82',playground:'#a89c82',swimming_pool:'#6f8c98'},
    SOL_GRAND=150000; // m² : au-delà, contour seul
const aireM2=P=>{let a=0;for(let i=0;i<P.length;i++){const q=P[i],r=P[(i+1)%P.length];a+=q[0]*r[1]-r[0]*q[1];}return Math.abs(a)/2;};
// attraction=* (propriétaire 04/12, types-osm.js) : polygone fermé de type connu (nœud : rien dessiné, la donnée reste ; roller_coaster : le circuit est dessiné par la voie, emprise à liseré), rangé dans LY.aire (mêmes passes, même rang) avec
// p.att = {T, g (rectangle orienté), o (paramètres : height OSM)} ; ombre d'un mât seulement avec height OSM. Rend faux pour une emprise de type inconnu (liseré d'avant) ou une ligne.
function attDessin(f,p,val,c){const T=attType(val),node=f.p.length===1;if(node)return true;if(!(c&&T))return false;
  const P=f.p,q=p;q.ed=1;q.sc=T.sol;const g=attRect(P);
  if(T&&g){const h=numOf(f,'height');q.att={T,g,o:{hw:g.hw,hh:g.hh,r:Math.min(g.hw,g.hh),h}};if(T.ombre&&h>0)LY.attO.push({x:g.cx,z:g.cz,h,r:Math.min(g.hw,g.hh)});}
  LY.aire.push(q);return true;}
function autre(k,f,p,c){const v=k.split('=')[0],val=k.slice(v.length+1);
  const trait=(col,w)=>LY.trait.push({p,col,w});
  if(v==='highway'||v==='railway'||/^natural=(rock|stone)$/.test(k))return; // chemins, voies et quais : dessinés ailleurs ; rochers : par le type
  if(v==='water')return c?LY.water.push(p):LY.canal.push(p);
  if(v==='natural'&&c){p.sc={sand:'#c6b48f',beach:'#c6b48f',grassland:'#6a7c55',heath:'#7f8a62',scree:'#85837c',mud:'#7a6a55',wetland:'#6f8670'}[val]||'#8e8f8c';
    return LY.sol.push(p);}
  if(v==='power')return trait('rgba(70,70,66,.7)',.25);
  if(v==='boundary')return trait('rgba(90,86,78,.35)',.2);
  if(v==='attraction'&&attDessin(f,p,val,c))return; // type connu (types-osm.js) ou nœud : rendu par type ; polygone de type inconnu : emprise à liseré (plus bas)
  if(!c)return trait('rgba(110,110,106,.6)',.3); // ligne sans clé connue (level seul…) : trait gris neutre ESTIMÉ à son niveau
  if(v==='landuse'||v==='leisure'){if(aireM2(f.p)>SOL_GRAND)return trait('rgba(90,86,78,.3)',.2);p.sc=(v==='landuse'?SOL_LAND:SOL_LEIS)[val]||'#a5a38f';
    return LY.sol.push(p);}
  if(v==='amenity'||v==='tourism'||v==='place'&&val!=='islet')return trait('rgba(90,86,78,.35)',.2);
  p.ed=1;p.sc=v==='bridge:support'?'#8a8a85':v==='place'?'#6a7c55':v==='attraction'?'#a9a596':'#8e8f8c';
    LY.aire.push(p);} // pilier : béton ; îlot : herbe ; attraction : emprise ; reste : gris neutre
