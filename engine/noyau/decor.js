'use strict';
/* ══════════ DÉCOR (OSM), PERSONNES, FILE, SALLE DE CONTRÔLE, IMAGE ══════════ */
// Décor réel : bâtiments, allées, plans d'eau, bois
const mkPath=(pts,close)=>{const p=new Path2D;pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));if(close)p.closePath();return p;};
// Allée dessinée (3,2 m) coupée là où elle se confond avec un escalier (STAIRS, engine/queue.js) : l'escalier est dessiné seul, à sa largeur, sans être recouvert par le chemin.
// Palier au haut d'un escalier (LANDC, engine/queue.js, lot 6) : l'allée est coupée sous lui ; un bout d'allée de moins de 2 m n'est écarté que s'il tient ENTIÈREMENT sous le palier (un chemin OSM porte → escalier, même court, reste dessiné).
landCut();const inLand=(q,m)=>LANDC.some(L=>Math.abs((q[0]-L.x)*L.ux+(q[1]-L.z)*L.uz)<L.h+m&&Math.abs((q[0]-L.x)*L.nx+(q[1]-L.z)*L.nz)<L.h+m);
const cutStairs=P=>{if(!STAIRS.length)return [P];const out=[];let run=[];
  const len=r=>{let n=0;for(let i=1;i<r.length;i++)n+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);return n;},keep=r=>r.length>1&&!(len(r)<2&&inLand(r[0],.2)&&inLand(r[r.length-1],.2));
  const near=q=>STAIRS.some(o=>q[0]>o.x0&&q[0]<o.x1&&q[1]>o.z0&&q[1]<o.z1&&dPl(q[0],q[1],o.p)<.15)||inLand(q,0),push=q=>{if(near(q)){if(keep(run))out.push(run);run=[];}else run.push(q);};
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],hit=STAIRS.some(o=>Math.max(a[0],b[0])>o.x0&&Math.min(a[0],b[0])<o.x1&&Math.max(a[1],b[1])>o.z0&&Math.min(a[1],b[1])<o.z1);
    if(!hit){push(a);continue;}const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.1));for(let k=0;k<n;k++)push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
  push(P[P.length-1]);if(keep(run))out.push(run);return out;};
const cen=pts=>{let x=0,z=0;for(const p of pts){x+=p[0];z+=p[1];}return [x/pts.length,z/pts.length];};
// Voies des attractions voisines (OSM.others) : un tronçon qui suit une voie de garage du site (au moins la moitié de ses points à moins de 1,5 m, ESTIMÉ) EST cette voie
// (Zeus : voie de maintenance OSM 938337765 / 938337766) : il n'est pas redessiné en gris par-dessus le garage et ses trains (issue #43, propriétaire 20/11).
const onYard=P=>vrai('surVoieDeGarage',P.p||P); // couche du type
let FIGE_GEN=0; // génération des couches figées (figee, plus bas) : augmentée à chaque changement de ce qu'elles dessinent (applyGame, file recalculée, apparence)
const LY={water:[],canal:[],lawn:[],forest:[],dirt:[],asph:[],aire:[],sol:[],trait:[],foot:[],footP:[],footA:[],road:[],hedge:[],bld:[],part:[],pier:[],exc:[],str:[],attO:[]},trees=[],FOOT=[],OSMBAR=[]; // OSMBAR : barrières OSM en ligne (fence, handrail, railing, wall), voir « Garde-corps ou barrière OSM » (osmFile)
// Objets OSM sans dessin propre (propriétaire 3/12 : rien d'écarté, rendu sobre) : surface de sol teintée (landuse, leisure ; LY.sol, sous les zones piétonnes), aire (attraction, pilier, îlot, sans clé connue ;
// LY.aire, après les eaux), contour discret ou ligne (boundary, power, amenity, tourism, grands polygones, lignes sans clé ; LY.trait). Teintes sourdes ESTIMÉES ; gris neutre sans information.
const SOL_LAND={commercial:'#b3ad9f',retail:'#b3ad9f',residential:'#aaa699',industrial:'#9d9c96',farmland:'#b4ad86',orchard:'#8f9a6a',vineyard:'#8f9a6a',cemetery:'#8d9879',recreation_ground:'#7f9468',village_green:'#7f9468',brownfield:'#9a8e78'},
  SOL_LEIS={park:'#7f9468',garden:'#7f9468',common:'#7f9468',pitch:'#9c9a82',sports_centre:'#9c9a82',track:'#9c9a82',playground:'#a89c82',swimming_pool:'#6f8c98'},SOL_GRAND=150000; // m² : au-delà, contour seul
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
  if(v==='natural'&&c){p.sc={sand:'#c6b48f',beach:'#c6b48f',grassland:'#6a7c55',heath:'#7f8a62',scree:'#85837c',mud:'#7a6a55',wetland:'#6f8670'}[val]||'#8e8f8c';return LY.sol.push(p);}
  if(v==='power')return trait('rgba(70,70,66,.7)',.25);
  if(v==='boundary')return trait('rgba(90,86,78,.35)',.2);
  if(v==='attraction'&&attDessin(f,p,val,c))return; // type connu (types-osm.js) ou nœud : rendu par type ; polygone de type inconnu : emprise à liseré (plus bas)
  if(!c)return trait('rgba(110,110,106,.6)',.3); // ligne sans clé connue (level seul…) : trait gris neutre ESTIMÉ à son niveau
  if(v==='landuse'||v==='leisure'){if(aireM2(f.p)>SOL_GRAND)return trait('rgba(90,86,78,.3)',.2);p.sc=(v==='landuse'?SOL_LAND:SOL_LEIS)[val]||'#a5a38f';return LY.sol.push(p);}
  if(v==='amenity'||v==='tourism'||v==='place'&&val!=='islet')return trait('rgba(90,86,78,.35)',.2);
  p.ed=1;p.sc=v==='bridge:support'?'#8a8a85':v==='place'?'#6a7c55':v==='attraction'?'#a9a596':'#8e8f8c';LY.aire.push(p);} // pilier : béton ; îlot : herbe ; attraction : emprise ; reste : gris neutre

const addFoot=(paths,pts,rk,f)=>{paths.forEach((q,i)=>{q.rk=rk||0;q.pts=pts[i];if(f){q.id=f.id;q.sf=tagOf(f,'surface');q.fw=fwOf(f);}});LY.foot.push(...paths);LY.footP.push(...pts);}; // LY.foot[i] et ses points LY.footP[i] (footGroups) ; rk : rang (ordre vertical commun) ; f : chemin OSM (id, surface, largeur lues dans ses tags)
/* CHEMINS (propriétaire 17/12 : « on se base sur OSM, le moteur interprète, l'éditeur corrige » ; docs/ref/decor.md « Chemins ») : tout `highway` linéaire d'OSM.feats est un chemin,
   dessiné d'après SES tags (highway, surface, width, layer / level -> rang ; bridge, tunnel, steps : dessins propres), jamais d'après OSM.attrs (traçabilité seulement).
   QIDS : chemins qui composent la file selon la topologie de l'import (way ids de OSM.src.paths des tracés de SITE.queue.ways) : la file dessine leur sol ; au-dessus du sol
   (rang > 0) ils ne sont pas redessinés en allée. Aucun seuil métrique, aucune liste.
   QWAYS : un objet par chemin dessiné (ou de la file) {id, p, l, t (tags), k (valeur highway), rk, q (de la file), hw (demi-largeur dessinée)} : clic de l'éditeur (cheminA),
   correction par identifiant GAME.look.ways[id] = {tex, col} pour TOUT chemin. */
const pathIds=k=>[].concat(((OSM.src&&OSM.src.paths)||{})[k]||[]).map(r=>Array.isArray(r)?r[0]:r); // ways d'un tracé OSM.paths[k] (import)
const QIDS=(()=>{const S=new Set,W=((SITE.queue&&SITE.queue.ways)||[]).filter(Array.isArray),eq=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
  const dans=(Q,P)=>{if(P.length<2||P.length>Q.length)return false;for(const R of [P,P.slice().reverse()])for(let i=0;i+R.length<=Q.length;i++)if(R.every((q,j)=>eq(q,Q[i+j])))return true;return false;}; // P suit des sommets consécutifs de Q
  for(const k in OSM.paths||{}){const P=OSM.paths[k];if(Array.isArray(P)&&W.some(Q=>Q===P||dans(Q,P)))for(const id of pathIds(k))S.add(id);}return S;})();
// tracés d'un seul way (OSM.paths[k], src d'un seul identifiant) : l'import ne les met pas dans OSM.feats ; leurs tags : OSM.pathTags (catégorie « chemins » de l'import),
// sinon (fichiers importés avant OSM.pathTags) les tags copiés par l'import dans OSM.attrs pour ce way (valeurs OSM seulement, jamais le rôle)
const PW=(()=>{const T=OSM.pathTags||{},A=new Map((Array.isArray(OSM.attrs)?OSM.attrs:[]).filter(a=>a&&a.id&&a.t).map(a=>[a.id,a.t])),o=[];
  for(const k in OSM.paths||{}){const I=pathIds(k),P=OSM.paths[k];if(I.length===1&&Array.isArray(P)&&P.length>1){const t=T[I[0]]||A.get(I[0])||{};o.push({id:I[0],k:'highway='+(t.highway||'footway'),c:0,p:P,t});}}return o;})();
const QWAYS=[];
const FOOT_W=3.2; // largeur dessinée d'une allée sans width OSM (LY.foot) : ESTIMÉ
const FOOT_MARGE=.4; // ESTIMÉ : l'allée déborde de 0,4 m la width OSM (bordure comprise dans l'ouvrage) ; sans width OSM, FOOT_W
// largeur dessinée d'une allée OSM : SA width (tag, sinon OSM.widths par identifiant) + FOOT_MARGE (ESTIMÉ), sinon FOOT_W (ESTIMÉ)
const fwOf=f=>{const w=numOf(f,'width')||(OSM.widths||[]).reduce((v,o)=>v||(o[2]===f.id?o[0]:0),0);return w>0?+(w+FOOT_MARGE).toFixed(2):FOOT_W;};
let tunnelP=null,tunnelC=[5,98];const WATERPTS=[],COV=[],COVLV=[],COVP=new Path2D; // COV/COVP : chemins couverts OSM (passages sous la gare…), redessinés quand le toit s'efface
(function scenery(){
  const ROOFS=['#a9553f','#b0694a','#9d6350','#8a8f96','#b9ab93','#7f8a8f','#a35f47'];
  const SPOLY=SITE.stationPoly||[],inSt=(x,z)=>{let c=false;for(let i=0,j=SPOLY.length-1;i<SPOLY.length;j=i++)if((SPOLY[i][1]>z)!==(SPOLY[j][1]>z)&&x<(SPOLY[j][0]-SPOLY[i][0])*(z-SPOLY[i][1])/(SPOLY[j][1]-SPOLY[i][1])+SPOLY[i][0])c=!c;return c;};
  const stroll0=pts=>{const C=[0];for(let j=1;j<pts.length;j++)C.push(C[j-1]+Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]));if(C[C.length-1]>45)FOOT.push({P:pts,C,len:C[C.length-1]});};
  // Chemins de la file RÉSERVÉS (propriétaire, OzIris, 2026-11-16, lot 5) : boucles, raccourcis, couloirs, escaliers et passerelles de la file ne servent qu'aux visiteurs de
  // la file, à ceux qui en sortent et au personnel ; les promeneurs n'y vont jamais : toute allée OSM qui se confond avec la file (à moins de 1,6 m de son axe) est coupée là.
  const QAX=SEGS.map(g=>g.P).concat([(QS.link||[]).concat([ENTRY0])]).filter(P=>P.length>1).map(P=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}return {P,x0:x0-2,x1:x1+2,z0:z0-2,z1:z1+2};});
  const onQ=(x,z)=>QAX.some(o=>x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&dPl(x,z,o.P)<1.6);
  // voie qui se confond avec la file ou la sortie (80 % de ses sommets à moins de 1,6 m d'un axe : file, liaison, chemins OSM.paths, trajet de sortie) : non redessinée (le moteur la dessine déjà)
  const AXP=Object.values(OSM.paths||{}).concat((SITE.exit&&SITE.exit.path&&SITE.exit.path.length>1)?[SITE.exit.path]:[]).filter(P=>P&&P.length>1),
    OSMWID=new Map((OSM.widths||[]).filter(w=>w[2]).map(w=>[w[2],w[0]])); // width OSM par identifiant (OSM.widths, import OSM)
  const VT=voiesTrain(); // voies de train (garage, rails mobiles, voisines, circuit : base.js) : jamais dessinées comme route ni comme allée (propriétaire 04/12)
  const surLaFile=P=>P.filter(q=>onQ(q[0],q[1])||AXP.some(A=>dPl(q[0],q[1],A)<1.6)||VT.some(A=>dPl(q[0],q[1],A)<1.6)).length>=P.length*.8;
  const stroll=pts=>{let run=[];const flush=()=>{if(run.length>1)stroll0(run);run=[];};for(let a=0;a+1<pts.length;a++){const A=pts[a],B=pts[a+1],n=Math.max(1,Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/.5));for(let k=0;k<=n;k++){if(a&&!k)continue;const q=[A[0]+(B[0]-A[0])*k/n,A[1]+(B[1]-A[1])*k/n];if(inSt(q[0],q[1])||onQ(q[0],q[1]))flush();else run.push(q);}}flush();}; // les promeneurs ne traversent jamais la gare (voie, quais) ni la file
  // chemins couverts OSM (f.cv : tunnel, covered, indoor, layer<0, editor/import-osm.js) : le bâtiment qui les recouvre s'efface au zoom, comme la gare
  COV.push(...OSM.feats.filter(f=>f.cv).map(f=>f.p));COVLV.push(...OSM.feats.filter(f=>f.cv).map(f=>f.lv||0)); // COVLV : niveau OSM (f.lv < 0 : souterrain)
 for(const P of COV)COVP.addPath(mkPath(P));const pin=(P,x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>z)!==(P[j][1]>z)&&x<(P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;return c;};
  const pathIn=pts=>OSM.feats.some(f=>!f.c&&!f.br&&/^highway=/.test(f.k)&&!(lvOf(f)<0)&&f.p.some(q=>pipXZ(pts,q[0],q[1])))||(OSM.stairs||[]).some(o=>!(lvOf(o)<0)&&(o.p||[]).some(q=>pipXZ(pts,q[0],q[1]))); // un chemin, une route ou un escalier OSM (hors souterrain) a un point dans l'emprise
  const addBld=(pts,o)=>{const m=cen(pts),lit=new Path2D,dark=new Path2D;let ar=0;
    for(let j=0;j<pts.length-1;j++)ar+=pts[j][0]*pts[j+1][1]-pts[j+1][0]*pts[j][1];
    for(let j=0;j<pts.length-1;j++){const a=pts[j],b=pts[j+1],sg=ar>0?1:-1,nx=(b[1]-a[1])*sg,nz=-(b[0]-a[0])*sg,pp=nx*-.8+nz*-.6>0?lit:dark;pp.moveTo(a[0],a[1]);pp.lineTo(b[0],b[1]);}
    const near=q=>q&&Math.hypot(m[0]-q[0],m[1]-q[1])<q[2];
    const b=Object.assign({p:mkPath(pts,true),pts,m,lit,dark,st:near(SITE.stationAt),h:7,canopy:false,fade:(SITE.fade||[]).some(near),cvb:COV.some(P=>P.some(q=>pin(pts,q[0],q[1]))),yd:!near(SITE.stationAt)&&vrai('couvreVoie',pts)},o); // yd : remise au-dessus d'une voie de garage (toit effaçable comme la gare, bldA) // cvb : couvre un chemin couvert, effacé seulement par « Masquer la gare »
    if(!b.cvb&&(b.canopy||SHP.some(q=>pin(pts,q[0],q[1]))))b.fade=b.ab=true; // abri (issue #15) : auvent OSM building=roof, ou bâtiment au-dessus de la file ou du quai : s'efface comme les toits SITE.fade
    if(!b.st&&!b.canopy&&hasOffLine(pts))b.yd=true; // voie hors circuit sous le toit : toit effaçable comme celui d'une remise
    if(!b.canopy||SHP.some(q=>pin(pts,q[0],q[1]))||hasOffLine(pts)||pathIn(pts))b.fl=b.fc||FLOOR_COL; // SOL DE TOUT BÂTIMENT (propriétaire 04/12, règle unique : docs/ref/decor.md) : gare, remise, abri, chemin couvert, volume à min_height compris ; pas sous un auvent building=roof seul (sans mur) sauf s'il couvre file, quai, voie ou chemin ; dessiné par drawFloors seulement quand le toit n'est plus opaque
    b.r=rangOf(b.r);b.bb=pts.reduce((a,q)=>[Math.min(a[0],q[0]),Math.max(a[1],q[0]),Math.min(a[2],q[1]),Math.max(a[3],q[1])],[1e9,-1e9,1e9,-1e9]); // rang (ordre vertical commun, rangOf) et boîte du bâtiment : un décor image de rang / hauteur supérieurs est dessiné au-dessus de son toit (drawWorld)
    if(o&&o.rcs&&o.rcs.length>1){const g=b.rf||roofGeom(pts,{t:{'roof:shape':'flat'}});if(g)b.bd={c:g.c,d:g.d,hl:g.hl,hw:g.hw,cols:o.rcs};} // roof:colour multiple (« white;red ») : bandes alternées perpendiculaires au faîtage (ou au grand axe)
    b.pts=pts;LY.bld.push(b);};
  // Voies hors circuit (garage, voies décoratives OSM.deco, voisines OSM.others non confondues avec le garage) : une voie dans l'emprise d'un bâtiment OSM matérialise un sol de remise (propriétaire 1/12).
  // Le noyau ne connaît pas les voies : le type donne les siennes par `voiesHorsCircuit` (listes de [x,z]) ; calculé une fois par bâtiment, rangé dans b.fl (couleur) et dessiné par drawFloors.
  const OFFL=[].concat(...appel('voiesHorsCircuit')).concat((OSM.others||[]).filter(P=>!onYard(P)).map(P=>P.p||P)).filter(P=>P&&P.length>1),
    OFFB=OFFL.map(P=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}return [x0,x1,z0,z1];});
  const hasOffLine=pts=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
    return OFFL.some((P,k)=>{const B=OFFB[k];if(B[1]<x0||B[0]>x1||B[3]<z0||B[2]>z1)return false;
      for(let i=0;i<P.length;i++){const a=P[i],b=P[Math.min(P.length-1,i+1)],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));for(let t=0;t<n;t++)if(pipXZ(pts,a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n))return true;}return false;});};
  const FLOOR_COL='#8b8c88'; // béton gris sourd : ESTIMÉ (OSM ne donne pas le sol) ; remplacé par floor:material ou surface du bâtiment s'ils existent (b.fc)
  // points de la file (tronçons, liaison) et des quais, tous les 1 m : un bâtiment qui en recouvre un est un abri
  const SHP=[];{const add=P=>{for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],n=Math.max(1,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])));for(let k=0;k<=n;k++)SHP.push([a[0]+(c[0]-a[0])*k/n,a[1]+(c[1]-a[1])*k/n]);}};
    for(const g of SEGS)add(g.P);add((QS.link||[]).concat([ENTRY0]));
    for(const q of [].concat(...appel('pointsAbri')))SHP.push(q);} // quais (couche du type)
  // chemins de la file (QIDS, topologie de l'import) au-dessus du sol (layer / level > 0, file qui monte à la gare par un escalier : propriétaire 15/12) : pas redessinés en allée
  // à leur rang ; ils recouvraient le sol de la file (QWP) en haut de l'escalier. La file les dessine (sol, bordures, garde-corps).
  const way=(f,hw)=>{if(f.id&&!f.c&&f.p.length>1&&f.k!=='highway=steps'&&!(OSM.stairs||[]).some(o=>o.id===f.id))QWAYS.push({id:f.id,p:f.p.map(q=>[q[0],q[1]]),l:+f.p.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-f.p[i][0],q[1]-f.p[i][1]),0).toFixed(1),
    t:Object.assign({},f.t),k:f.k.slice(8),rk:rangOf(lvOf(f)),q:QIDS.has(f.id),hw});}; // chemin cliquable (QWAYS) : dessiné (hw = demi-largeur dessinée) ou de la file
  OSM.feats.forEach((f,i)=>{
    const k=f.k,c=f.c&&f.p.length>3,CL=c&&!f.h&&/^(building:part|man_made=pier|bridge:support|attraction)/.test(k)?cercleLisse(f.p):null,p=CL?mkCercle(CL):mkPath(f.p,c); // petit polygone quasi circulaire (colonne, pilier) : vrai cercle lisse (parties.js)
    if(c&&f.h)for(const h of f.h)p.addPath(mkPath(h,true));
    p.rk=rangOf(lvOf(f));p.pts=f.p;p.cl=c; // rang (layer / level > 0, ordre vertical commun : rangOf, carte.js), tracé et fermeture : surfaces de rang > 0 (UPS, plus bas) // anneaux intérieurs (lac dans une place…) : orientation opposée, trou
    if(k==='natural=water'||k==='landuse=reservoir'){if(c){LY.water.push(p);WATERPTS.push(f.p);}}
    else if(k.startsWith('waterway'))(c?LY.water:LY.canal).push(p);
    else if(k==='landuse=grass'||k==='landuse=meadow'){if(c)LY.lawn.push(p);}
    else if(k==='landuse=forest'||k==='natural=wood'||k==='natural=scrub'){if(c)LY.forest.push({p,pts:f.p,rk:p.rk,cl:1});}
    else if(k==='landuse=construction'||k==='natural=bare_rock'){if(c)LY.dirt.push(p);}
    else if(k==='amenity=parking'){if(c)LY.asph.push(p);}
    else if(k.startsWith('area:highway=')){if(c){p.sc=solOf(tagOf(f,'surface'));LY.aire.push(p);}} // aire au sol OSM (service…) : sous tout le reste, non praticable (aucun visiteur)
    else if(k.startsWith('playground=')){if(c){p.sc=matOf(tagOf(f,'material'))||solOf(tagOf(f,'surface'));p.ed=1;LY.aire.push(p);}} // élément de jeu fermé (tunnel_tube…) : surface teintée par material, liseré sombre, rang par level ; sans objet 3D ni visiteurs
    else if(k.startsWith('building:part')){if(c&&f.p.length>3)LY.part.push(partie(f,p));} // partie de bâtiment OSM (parties.js) : volume, sous le toit de son bâtiment parent
    else if(k==='man_made=pier')LY.pier.push(p);
    else if(k==='man_made=structure'){if(c)LY.str.push({p,pts:f.p,lv:lvOf(f),m:tagOf(f,'material')});} // structure sous / sur un rail mobile (issue #68) : drawStruct
    else if(k==='man_made=platform'){if(c)LY.str.push({p,pts:f.p,lv:lvOf(f),m:tagOf(f,'material'),pf:1});} // plateforme OSM (plancher plein, pas une charpente ajourée) : même ordre vertical que les structures (strAbove), dessinée par drawPlancher ; railway=platform (quais) traité à part
    else if(k==='man_made=excavation'){if(c)LY.exc.push({p,lv:lvOf(f),m:tagOf(f,'material')});} // tranchée (issue #68) : drawExc
    else if(k==='highway=footway'||k==='highway=pedestrian'||k==='highway=steps'){
      if(k==='highway=pedestrian'&&c)LY.footA.push(p);else if(!f.in&&k!=='highway=steps'&&!f.br&&!(p.rk>0&&QIDS.has(f.id))){addFoot(c?[p]:cutStairs(f.p).map(q=>mkPath(q)),c?[f.p]:cutStairs(f.p),p.rk,f);way(f,fwOf(f)/2+.3);} // escaliers (drawSteps) et passerelles (drawBridge) dessinés à part // f.in : chemin fondu dans une zone piétonne (non dessiné, les promeneurs le suivent encore) // allée : surface et width de SES tags (footFill, fwOf)
      else if(QIDS.has(f.id))way(f,.6); // chemin de la file dessiné par la file seule (couvert, au-dessus du sol) : cliquable
      if(k==='highway=footway'&&!c&&promenadeOk(f))stroll(f.p);} // promenade par défaut ; interdite par access=private seulement (chemins.js)
    else if(k.startsWith('highway=')){if(!f.br&&!f.in&&!surLaFile(f.p)){const S=voieStyle(k.slice(8),OSMWID.get(f.id)||numOf(f,'width'),tagOf(f,'surface'));p.vw=S.w;p.vc=S.c;p.vm=S.m;p.id=f.id;LY.road.push(p);way(f,S.w/2);}else if(QIDS.has(f.id))way(f,.6);} // autres highway (path, cycleway, service, track, residential…) : par type (types-osm.js) ; passerelle (f.br) : drawBridge ; ni file ni sortie (déjà des allées)
    else if(k==='barrier=hedge'||k==='natural=tree_row')LY.hedge.push(p);
    else if(!c&&/^barrier=(fence|handrail|railing|wall)$/.test(k)&&f.p.length>1){const t={p,col:'rgba(110,110,106,.6)',w:.3};LY.trait.push(t);OSMBAR.push({P:f.p,t,m:tagOf(f,'material'),w:k==='barrier=wall'});} // barrière OSM : trait gris discret, remplacé par une vraie barrière si elle longe la file (osmFile)
    else if(k==='man_made=tunnel'){if(!tunnelP){tunnelP=1;tunnelC=cen(f.p);}} // polygone man_made=tunnel : seulement l'étiquette (le premier) ; couverture le long de la voie (TPOLY, drawTunnel, issue #42)
    else if(k.startsWith('building'))addBld(f.p,{r:lvOf(f), // rf, rc : forme et couleur du toit lues dans OSM (f.t, issue #68) ; mh : min_height (sans effet en vue aérienne)
      col:ROOFS[i%ROOFS.length],h:BLD_H(k,f),canopy:k==='building=roof',un:vrai('sousVoie',f.p),rf:roofGeom(f.p,f),rcs:colsOf(tagOf(f,'roof:colour')),toile:/^(fabric|canvas|textile)$/.test(String(tagOf(f,'roof:material')||'').split(';')[0].trim().toLowerCase()),rc:colOf(tagOf(f,'roof:colour'))||matOf(tagOf(f,'roof:material')),fc:matOf(tagOf(f,'floor:material'))||matOf(tagOf(f,'surface')),mh:numOf(f,'min_height'),ctl:!!f.id&&Array.isArray(OSM.ctl)&&OSM.ctl.some(r=>r&&r.id===f.id)}); // ctl : bâtiment de la salle de contrôle (OSM.ctl), dessiné après les autres toits
    else autre(k,f,p,c);
  });
  for(const p of cheminsSite()){const w=PW.find(o=>o.p===p)||PW.find(o=>JSON.stringify(o.p)===JSON.stringify(p)),f=w&&!QWAYS.some(a=>a.id===w.id)?w:null; // allée de la configuration : tracé d'un way OSM (OSM.paths) -> ses tags
    {const cs=cutStairs(p);addFoot(cs.map(q=>mkPath(q)),cs,f?rangOf(lvOf(f)):0,f);}if(f)way(f,fwOf(f)/2+.3);stroll(p);}          // allées ajoutées par la configuration
  for(const f of PW)if(QIDS.has(f.id)&&!QWAYS.some(a=>a.id===f.id))way(f,.6); // chemin de la file hors OSM.feats : dessiné par la file, cliquable
  for(const b of SITE.buildings||[])addBld(b.p,Object.assign({col:'#8a8f96',un:vrai('sousVoie',b.p)},b)); // bâtiments ajoutés par la configuration
  partParents(LY.part,LY.bld); // parent de chaque partie de bâtiment, tri par rang (parties.js)
  // arbres : dans les bois cartographiés + arbres isolés relevés
  ctx.setTransform(1,0,0,1,0,0);
  const col=()=>({c:`rgb(${rnd(34,56)|0},${rnd(80,110)|0},${rnd(36,56)|0})`,c2:`rgba(${rnd(88,124)|0},${rnd(142,170)|0},${rnd(64,92)|0},.8)`,l:[0,1,2,3,4].map(i=>i?[rnd(-.5,.5),rnd(-.5,.5),rnd(.48,.72)]:[0,0,.8])});
  const nearTrack=(x,z,r)=>vrai('presDeLaVoie',x,z,r); // voie et garage (couche du type)
  // pas d'arbre de bois sur les chemins, la file, les escaliers ni dans un rocher (grille de 1 m le long des chemins)
  const PC=new Set,mark=P=>{for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.5);for(let k=0;k<=n;k++)PC.add(Math.round(a[0]+(b[0]-a[0])*k/n)+','+Math.round(a[1]+(b[1]-a[1])*k/n));}};
  for(const f of OSM.feats)if(f.k.startsWith('highway=')&&!f.c)mark(f.p);for(const k in OSM.paths)mark(OSM.paths[k]);for(const g of SEGS)mark(g.P);for(const o of STAIRS)mark(o.p);
  const onPath=(x,z,r)=>{const R=Math.ceil(r);for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++)if(i*i+j*j<=r*r&&PC.has(Math.round(x+i)+','+Math.round(z+j)))return true;return false;};
  for(const f of LY.forest){
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of f.pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
    x0=Math.max(x0,VIEW.bounds[0]-30);x1=Math.min(x1,VIEW.bounds[1]+30);z0=Math.max(z0,VIEW.bounds[2]-30);z1=Math.min(z1,VIEW.bounds[3]+30);
    const n=Math.min(900,(x1-x0)*(z1-z0)/30);
    for(let i=0;i<n;i++){const x=rnd(x0,x1),z=rnd(z0,z1),r=rnd(2.4,4.8);
      if(!ctx.isPointInPath(f.p,x,z)||nearTrack(x,z,r+4.5)||LY.bld.some(b=>ctx.isPointInPath(b.p,x,z))||onPath(x,z,r*.7+.8)||ROCKP.some(P=>pipXZ(P,x,z))||WATERPTS.some(P=>pipXZ(P,x,z)))continue;
      trees.push(Object.assign({x,z,r},col()));}
  }
  for(const q of OSM.trees)if(!nearTrack(q[0],q[1],6))trees.push(Object.assign({x:q[0],z:q[1],r:rnd(3,4.5)},col()));
  trees.sort((a,b)=>a.r-b.r);
})();
const stationP=mkPath(SITE.stationPoly,true);let queueAllP=new Path2D; // let : file redessinée à chaud (reFile, plus bas)
// extérieur des zones piétonnes (grand rectangle + zones, règle evenodd : les trous des zones comptent comme extérieur) : masque des bordures d'allées
const PEDOUT=LY.footA.length?(()=>{const p=new Path2D;p.rect(VIEW.bounds[0]-500,VIEW.bounds[2]-500,VIEW.bounds[1]-VIEW.bounds[0]+1000,VIEW.bounds[3]-VIEW.bounds[2]+1000);for(const a of LY.footA)p.addPath(a);return p;})():null;
for(const sg of SEGS)sg.P.forEach((p,i)=>i?queueAllP.lineTo(p[0],p[1]):queueAllP.moveTo(p[0],p[1]));
(QS.link||[]).concat([ENTRY0]).forEach((p,i)=>i?queueAllP.lineTo(p[0],p[1]):queueAllP.moveTo(p[0],p[1])); // raccord entre l'allée du parc et l'entrée de la file
// Largeur dessinée de la file, adaptée à la densité : là où des allées sont proches et parallèles (lacets serrés), la demi-largeur est ramenée à la moitié de
// l'entraxe avec la voisine, moins 12 cm pour la barrière (largeur = entraxe − 0,25 m, au plus QW_MAX, au moins QW_MIN) : les allées ne se chevauchent pas. Voisines = points d'une autre allée vus en travers (pas devant ni derrière).
// Largeur des escaliers (propriétaire, 2026-11-16, lots 4 et 5, toutes les attractions) : la MÊME largeur que le chemin dessiné qu'ils prolongent — la file qui l'emprunte
// (QWP : width OSM, sinon largeur adaptée), sinon la width OSM de l'escalier, sinon 2 m (EXIT_STW, escaliers de sortie), au plus la passerelle raccordée (BRIDGE_DEF).
// Deux escaliers voisins à peu près parallèles ne se chevauchent pas (largeur ≤ entraxe − 0,25 m, au moins 0,8 m) ; la file est alors ramenée à la largeur de l'escalier.
// S : points de la file (QWP).
// Escalier hors de la file (sortie, allée) sans width OSM : 2 m (propriétaire, 2026-11-16, lot 5), au plus la passerelle raccordée.
const EXIT_STW=2;
// Largeur OSM de la file (propriétaire, 2026-11-16, lot 5) : là où la file suit un chemin OSM qui a une width (OSM.widths, editor/import-osm.js), elle est dessinée
// à cette largeur, sans adaptation ; un chemin de la même file sans width prend la plus petite width OSM de la file (ESTIMÉ : même ouvrage) ; l'adaptation à la
// densité ne reste que pour une file sans aucune width OSM (allées qui se chevaucheraient).
const OSMW=(OSM.widths||[]).map(([w,P])=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}return {w,P,x0:x0-.5,x1:x1+.5,z0:z0-.5,z1:z1+.5};});
// Allées groupées par largeur de sable (calcul paresseux au premier dessin, osmWAt étant défini après le remplissage de LY.foot ; mis en cache) : [[largeur, Path2D réunie]].
let FOOT_G=null;
const footW=P=>{let w=0;if(OSMW.length)for(const r of P||[]){const v=osmWAt(r[0],r[1]);if(v)w=w?Math.min(w,v):v;}return w?+(w+FOOT_MARGE).toFixed(2):FOOT_W;}; // largeur dessinée d'une allée
const footGroups=()=>{if(FOOT_G)return FOOT_G;const g=new Map;LY.foot.forEach((p,i)=>{if(p.up)return;const w=p.fw||footW(LY.footP[i]),k=w+'|'+(p.id||'')+'|'+(p.sf||''),t=QJ.trim.get(i);if(!g.has(k))g.set(k,[w,new Path2D,p]);g.get(k)[1].addPath(t?mkPath(t):p);}); /* t : bout coupé au bord de la file (juncCalc) */return FOOT_G=[...g.values()];}; // allées restées dans la passe au sol (p.up : UPS) : [largeur, tracé, allée (sol : footFill)]
// sol d'une allée : correction de l'éditeur ou texture de SA surface OSM (GAME.look.ways[id], OSML.ways : LK.qw), sinon teinte de sa surface (SURF_OSM), sinon sable (origine du moteur, sans surface)
const footFill=p=>(p&&p.id&&LK.qw[p.id])||(p&&p.sf?solOf(p.sf)||TEX.asph:TEX.sand);
const osmWAt=(x,z)=>{let w=0;for(const o of OSMW)if(x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&dPl(x,z,o.P)<.35)w=w?Math.min(w,o.w):o.w;return w;};
function stairWidths(S){
  for(const o of STAIRS){const on=S.filter(q=>q.x>o.x0&&q.x<o.x1&&q.z>o.z0&&q.z<o.z1&&dPl(q.x,q.z,o.p)<.3),qw=on.length?Math.min(...on.map(q=>q.w)):0;
    const E=[o.p[0],o.p[o.p.length-1]],bw=BRIDGE_DEF.filter(b=>E.some(e=>[b.P[0],b.P[b.P.length-1]].some(q=>Math.hypot(q[0]-e[0],q[1]-e[1])<1.5))).map(b=>b.w);
    if(o.ow===undefined)o.ow=o.w||0;o.w=qw||o.ow||Math.min(EXIT_STW,...bw);if(o.app)o.w=Math.min(o.w,APPW);o.qs=on;}
  for(const o of STAIRS)for(let i=1;i<o.p.length;i++){const a=o.p[i-1],b=o.p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l;
    for(let d=0;d<=l;d+=.3){const x=a[0]+tx*d,z=a[1]+tz*d;
      for(const r of STAIRS){if(r===o||x<r.x0-2||x>r.x1+2||z<r.z0-2||z>r.z1+2)continue;let bd=1e9,bx=0,bz=0;
        for(let j=1;j<r.p.length;j++){const c=r.p[j-1],e=r.p[j],ex=e[0]-c[0],ez=e[1]-c[1],ll=ex*ex+ez*ez||1e-9,t=clamp(((x-c[0])*ex+(z-c[1])*ez)/ll,0,1),px=c[0]+ex*t,pz=c[1]+ez*t,dd=Math.hypot(px-x,pz-z);if(dd<bd){bd=dd;bx=px;bz=pz;}}
        if(bd<.2||bd>(o.w+r.w)/2+.1||Math.abs((bx-x)*tx+(bz-z)*tz)/bd>.5)continue; // voisin en travers (pas dans le prolongement)
        const m=Math.max(.8,bd-.25);o.w=Math.min(o.w,m);r.w=Math.min(r.w,m);}}}
  for(const o of STAIRS)for(const q of o.qs)q.w=Math.min(q.w,o.w);}
// Dégagement de la zone d'embarquement (couche du type : degagement(S), largeurs de la file rétrécies le long du quai)
const FORKP=LOOPS.flatMap(l=>[l.loop.P[0],l.loop.P[l.loop.P.length-1],l.short.P[0],l.short.P[l.short.P.length-1]]);
// Chemins de la file (QWAYS q, topologie de l'import) : un sol par chemin (GAME.look.ways, issue #45) ; tronçon dessiné rattaché au chemin de la file le plus proche (qWayAt), '' sinon (prolongement d'entrée).
const qWayAt=(x,z)=>{let b='',bd=1.5;for(const a of QWAYS)if(a.q){const d=dPl(x,z,a.p);if(d<bd){bd=d;b=a.id;}}return b;};
// chemin sous le point (x, z) pour le clic de l'éditeur : le plus proche à moins de sa demi-largeur dessinée + t ; {id, rk} ou null
// entre plusieurs, celui du rang le plus élevé sous le point (celui du dessus), sinon le plus proche ; sur : au-dessus du sol et de toute voie sous le point (il prend le clic avant elle)
const cheminA=(x,z,t)=>{let b=null,bd=1e9;for(const a of QWAYS){const d=dPl(x,z,a.p)-a.hw;if(d<t&&(!b||(d<0&&bd<0&&a.rk!==b.rk?a.rk>b.rk:d<bd))){bd=d;b={id:a.id,rk:a.rk};}}
  if(b){const v=fournit('rangMaxA',null,x,z,t);b.sur=b.rk>0&&!(v!=null&&v>=b.rk);}return b;};
/* Sol de la file à son rang (propriétaire 22/12, Vol d'Icare, way 1590758100 layer=1 sur une voie sans layer ; docs/ref/decor.md « Ordre vertical commun ») : tout chemin de la file de rang > 0
   qui recouvre une voie ou un sol de quai de rang inférieur (rangMinSous, rangQuaiSous du type) entre dans la liste triée à ce rang, comme une allée (UPS) : bordure, sol, garde-corps, visiteurs.
   QUP : un élément par rang {r, ids (chemins, escaliers), W:[largeur, tracé, [[tracé, id du chemin]…]], B (bouts : arrondis, carrés contre un escalier, dessiné par-dessus), P (points), rl, rlp, rl0, rl0p (garde-corps : buildRails)}. Passerelle bridge=* : dessin propre (BRIDGES). */
let QUP=[];
const qupA=q=>QUP.length&&!q.cv&&!q.ug?QUP.find(u=>u.ids.has(q.wid)):null;
function qupCalc(S){QUP=[];const br=new Set(OSM.feats.filter(f=>f.br).map(f=>f.id)),W=new Map(QWAYS.filter(a=>a.q&&a.rk>0&&!br.has(a.id)).map(a=>[a.id,a]));
  const R=new Map,mid=(a,b)=>{const x=(a.x+b.x)/2,z=(a.z+b.z)/2;const k=STAIRS.findIndex(o=>dPl(a.x,a.z,o.p)<.1&&dPl(b.x,b.z,o.p)<.1);return k>=0?'marches '+k:qWayAt(x,z);}; // escalier : dessin propre (drawStep)
  for(let i=0;i<S.length;i++){const q=S[i],o=S[i-1]&&S[i-1].pi===q.pi?S[i-1]:S[i+1]&&S[i+1].pi===q.pi?S[i+1]:q;q.wid=mid(q,o);}
  const leve=a=>{const v=fournit('rangMinSous',null,a.p,false,a.hw),g=fournit('rangQuaiSous',null,a.p);if(!(v!=null&&v<a.rk||g!=null&&g<a.rk))return false;
    if(!R.has(a.rk))R.set(a.rk,{r:a.rk,ids:new Set,W:[],B:[],P:[],rl:new Path2D,rlp:[],rl0:new Path2D,rl0p:[]});R.get(a.rk).ids.add(a.id);return true;};
  for(const a of W.values())leve(a);STAIRS.forEach((o,i)=>{const rk=o.cv||o.p.length<2?0:rangOf(lvOf(o));o.rkU=rk>0&&leve({id:'marches '+i,rk,p:o.p,hw:(o.w||1.5)/2})?rk:0;}); // escaliers : même règle (layer / level de leurs tags)

  QUP=[...R.values()].sort((a,b)=>a.r-b.r);
  for(const u of QUP){let L=null,T=null; // T : tronçon continu de même largeur (coins vifs, comme le garde-corps), L : sa part par chemin (un sol par chemin)
    const pts=L=>L.map(q=>[q.x,q.z]),finL=()=>{if(L&&L.length>1)T.W.push([mkPath(pts(L)),L.id]);L=null;},
      finT=()=>{finL();if(T&&T.length>1){const P=pts(T),w=T.w;u.W.push([w,mkPath(P),T.W]);u.P.push([P,w]);
        for(const [e,f,id] of [[P[0],P[1],T.W[0][1]],[P[P.length-1],P[P.length-2],T.W[T.W.length-1][1]]])u.B.push([e[0],e[1],w,id,STAIRS.some(o=>[o.p[0],o.p[o.p.length-1]].some(m=>Math.hypot(m[0]-e[0],m[1]-e[1])<.3))?Math.atan2(e[1]-f[1],e[0]-f[0]):null]);}T=null;};
    for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i],id=a.pi!==b.pi||a.cv&&b.cv?'':mid(a,b),w=Math.min(a.w,b.w);if(!u.ids.has(id)||id.startsWith('marches ')){finT();continue;}
      if(T&&Math.abs(T.w-w)>.05)finT();if(!T){T=[a];T.w=w;T.W=[];}T.push(b);if(L&&L.id!==id)finL();if(!L){L=[a];L.id=id;}L.push(b);}finT();}}
function drawQup(u){const m=LK.rail===RAILM.metal,ew=LK.rail.ew,sol=id=>LK.qw[id]||LK.q,trace=(k,col)=>{for(const [w,P,W] of u.W){ctx.lineWidth=w+k;ctx.strokeStyle=col||sol(W[0][1]);ctx.stroke(P);if(!col&&W.length>1)for(const [q,id] of W.slice(1)){ctx.strokeStyle=sol(id);ctx.stroke(q);}}
    for(const [x,z,w,id,an] of u.B){ctx.fillStyle=col||sol(id);if(an!=null){const h=(w+k)/2;ctx.save();ctx.translate(x,z);ctx.rotate(an);ctx.fillRect(0,-h,h,2*h);ctx.restore();continue;}ctx.beginPath();ctx.arc(x,z,(w+k)/2,0,7);ctx.fill();}};
  ctx.save();ctx.lineCap='butt';ctx.lineJoin='miter';if(m)trace(ew);trace(ew,m?QEDGE_OMBRE:LK.rail.edge);trace(0);for(const o of STEPD)if(o.o.rkU===u.r)drawStep(o);ctx.lineCap='round';ctx.lineJoin='round';
  if(m&&u.rl0p.length)railDraw(u.rl0,u.rl0p,1,1);if(u.rlp.length)railDraw(u.rl,u.rlp,1,1);ctx.restore();for(const [P,w] of u.P)pplOn(P,w/2+.1);}
let OSMQB=[],QWS=[],QSIDE=new Path2D,QSIDEP=[],QSIDE0=new Path2D,QSIDEP0=[],QSIDE2=new Path2D,QSIDEP2=[],QRAIL=new Path2D,QRAILP=[];const QMIDS=[],QW_MAX=2.2,QW_MIN=.9; // let : recalculés par reFile
function qwpCalc(){const L0=SEGS.map(g=>g.P).concat([(QS.link||[]).concat([ENTRY0])]).filter(P=>P.length>1),S=[];
  L0.forEach((P,pi)=>{for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/.5));for(let k=i>1?1:0;k<=n;k++)S.push({x:a[0]+(b[0]-a[0])*k/n,z:a[1]+(b[1]-a[1])*k/n,tx:(b[0]-a[0])/(l||1),tz:(b[1]-a[1])/(l||1),pi,w:QW_MAX});}});
  const G=new Map,key=(x,z)=>Math.floor(x/3)+','+Math.floor(z/3);for(const q of S){const k=key(q.x,q.z);if(!G.has(k))G.set(k,[]);G.get(k).push(q);}
  S.forEach((q,k)=>q.k=k);
  for(const q of S){let d=1e9,bo=null;const cx=Math.floor(q.x/3),cz=Math.floor(q.z/3);
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const o of G.get((cx+i)+','+(cz+j))||[]){const dx=o.x-q.x,dz=o.z-q.z,l=Math.hypot(dx,dz);if(l<.3||l>6)continue;
      if(o.pi!==q.pi&&FORKP.some(F=>Math.hypot(q.x-F[0],q.z-F[1])<3.5&&Math.hypot(o.x-F[0],o.z-F[1])<3.5))continue; // branches d'une même fourche près de leur point commun : pas de rétrécissement (raccord propre, Zeus lot 5)
      if(Math.abs(dx*q.tx+dz*q.tz)/l<.5&&Math.abs(o.tx*q.tx+o.tz*q.tz)>.5&&l<d){d=l;bo=o;}} // en travers de l'allée, et allée voisine à peu près parallèle
    q.w=clamp(d-.25,QW_MIN,QW_MAX);if(bo&&d<3&&bo.k>q.k){q.mid=[(q.x+bo.x)/2,(q.z+bo.z)/2];q.bo=bo;}} // allées collées : barrière de séparation à mi-distance (QRAIL)
  for(let r=0;r<2;r++)for(let i=1;i<S.length-1;i++)if(S[i-1].pi===S[i].pi&&S[i+1].pi===S[i].pi)S[i].w=Math.min(S[i].w,(S[i-1].w+S[i].w+S[i+1].w)/3+.05); // lissage
  if(OSMW.length){for(const q of S)q.ow=osmWAt(q.x,q.z);const ws=S.filter(q=>q.ow).map(q=>q.ow);if(ws.length){const m=Math.min(...ws);for(const q of S)q.w=q.ow||m;}} // largeur OSM de la file
  // File le long des quais et dans les zones piétonnes (propriétaire, OzIris, 2026-11-16, lot 5, générique) : largeur OSM, sinon 1 m (ESTIMÉ, couloir réel inconnu), et barrières
  // de délimitation (main courante sur poteaux) des DEUX côtés (QSIDE), là où aucune bordure de chemin ne la sépare du sol environnant.
  {const SG=SITE.stationPoly||[],PEDP=OSM.feats.filter(f=>f.k==='highway=pedestrian'&&f.c&&f.p.length>3).map(f=>f.p);
    for(const q of S){const st=SG.length>2&&pipXZ(SG,q.x,q.z);if(st||PEDP.some(P=>pipXZ(P,q.x,q.z))){q.w=Math.min(q.w,q.ow||1);q.side=st?2:1;}}}
  // Prolongement de l'entrée (raccord QS.link, GAME.queueEntry, mouth / gateAtMouth ; propriétaire, issue #39) : même largeur que le chemin de file qu'il prolonge
  // (width OSM, sinon largeur dessinée de l'allée au premier point hors zone piétonne / gare, appliquée aussi à son début dans la zone) ; garde-corps (QSIDE) gardés.
  {const E0=QS.osmEntry0||ENTRY0,LK=(QS.link||[]).concat([ENTRY0]),P0=QS.parts[0]&&QS.parts[0].pts||[],k=QS.osmEntry0?P0.findIndex(q=>Math.hypot(q[0]-E0[0],q[1]-E0[1])<.05):-1,EX=k>0?P0.slice(0,k+1):LK;
    if(EX.length>1){for(const q of S)q.ext=dPl(q.x,q.z,EX)<.05&&Math.hypot(q.x-E0[0],q.z-E0[1])>.05;let i=-1,bd=1e9;S.forEach((q,k)=>{const d=Math.hypot(q.x-E0[0],q.z-E0[1]);if(!q.ext&&d<bd){bd=d;i=k;}});
      if(i>=0){let j=i;while(j<S.length&&S[j].pi===S[i].pi&&S[j].side&&!S[j].ow)j++;const w=j<S.length&&S[j].pi===S[i].pi?S[j].w:S[i].w; // 1re largeur de l'allée hors zone piétonne / gare (sinon celle de l'entrée)
        for(let k=i;k<j;k++)S[k].w=w;for(const q of S)if(q.ext)q.w=w;}}}
  stairWidths(S);
  appel('degagement',S);
  QWS=S;
  qwAt=(x,z)=>{let bd=1e9,w=2.2;for(const q of S){const d=Math.abs(q.x-x)+Math.abs(q.z-z);if(d<bd){bd=d;w=q.w;}}return w;};reGates(); // barrières sur les bordures dessinées (engine/queue.js)
  // ... sauf sur un passage (propriétaire, OzIris B2, 2026-11-17) : milieu recouvert par une autre allée (raccourci, jonction) ou par un tronçon transversal de la même allée.
  // Plus d'exclusion à 3,5 m des pointes de fourche : deux jambes d'une même boucle collées jusqu'à leur fourche gardent leur clôture jusqu'au passage.
  for(const q of S){if(!q.mid)continue;const m=q.mid,cx=Math.floor(m[0]/3),cz=Math.floor(m[1]/3);let on=false;
    for(let i=-1;i<=1&&!on;i++)for(let j=-1;j<=1&&!on;j++)for(const o of G.get((cx+i)+','+(cz+j))||[]){if(o===q||o===q.bo)continue;
      if((o.pi!==q.pi&&o.pi!==q.bo.pi||Math.abs(o.tx*q.tx+o.tz*q.tz)<.7)&&Math.hypot(o.x-m[0],o.z-m[1])<o.w/2+.05){on=true;break;}}
    if(on)q.mid=null;}
  // ... ni sous le vantail d'une barrière de file (positions A et B, poteau ; lot 5 : rien qui ressemble à une barrière fixe sur une barrière qui pivote)
  {const GS=allGates().filter(g=>g&&g.h&&g.a&&g.b),dSeg=(m,h,e)=>{const dx=e[0]-h[0],dz=e[1]-h[1],l=dx*dx+dz*dz||1e-9,t=clamp(((m[0]-h[0])*dx+(m[1]-h[1])*dz)/l,0,1);return Math.hypot(h[0]+dx*t-m[0],h[1]+dz*t-m[1]);};
    for(const q of S)if(q.mid&&GS.some(g=>Math.hypot(q.mid[0]-g.h[0],q.mid[1]-g.h[1])<.6||dSeg(q.mid,g.h,g.a)<.35||dSeg(q.mid,g.h,g.b)<.35))q.mid=null;}
  for(const q of S)q.cv=COV.some(P=>onPl(q,P,.3)); // tronçon couvert (le long du chemin couvert, pas en travers : onPl) : dessiné seulement avec le couloir (gare masquée) ; garde-corps : buildRails (après les escaliers)
  qupCalc(S);
  const by=new Map;for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i];if(a.pi!==b.pi||a.cv&&b.cv)continue;const w=Math.round(Math.min(a.w,b.w)*10)/10,id=qWayAt((a.x+b.x)/2,(a.z+b.z)/2),k=w+'|'+id;if(!by.has(k))by.set(k,[w,new Path2D,id]);const P=by.get(k)[1];P.moveTo(a.x,a.z);P.lineTo(b.x,b.z);}
  return [...by.values()].sort((a,b)=>b[0]-a[0]);} // [largeur, tracé, id du chemin OSM]
let QWP=qwpCalc();
// postes de maintenance : SITE.jobsites relu à l'usage (couche du lieu et GAME.site appliquées : base.js fusionSite, applique.js fusionCle)
const HAIR=['#2a1d14','#4a3322','#6b4a2a','#c9a35a','#8a8a8a','#111','#a0522d'];
const emos=[];function emote(){}
let bolt=null;
function strike(){const K=SITE.strike||{},A=K.area||[VIEW.x-VIEW.w/2,VIEW.x+VIEW.w/2,VIEW.z-VIEW.h/2,VIEW.z+VIEW.h/2],hit=K.spot&&Math.random()<.35,x=hit?K.spot[0]:rnd(A[0],A[1]),z=hit?K.spot[1]:rnd(A[2],A[3]),br=[];
  for(let b=0;b<5;b++){let px=x,pz=z,a=rnd(0,6.28);const pts=[[px,pz]];for(let i=0;i<6;i++){a+=rnd(-.7,.7);px+=Math.cos(a)*rnd(3,8);pz+=Math.sin(a)*rnd(3,8);pts.push([px,pz]);}br.push(pts);}
  bolt={x,z,br};}
const strollers=[];
(function(){const tot=FOOT.reduce((a,f)=>a+f.len,0);for(const f of FOOT){const n=Math.round(90*f.len/tot);for(let i=0;i<n;i++)strollers.push({f,d:rnd(0,f.len),v:(Math.random()<.5?-1:1)*rnd(.9,1.6),side:rnd(-1.1,1.1),ci:Math.floor(Math.random()*12),ph:rnd(0,6),x:0,z:0});}})();
const ROOF_ZOOM=14; // échelle (px/m) au-delà de laquelle les toits effaçables s’effacent (propriétaire 04/12 : plus près qu’avant, 9,5 ; ESTIMÉ)
let clock=0,wet=0,roofA=1,hideA=1;
// Files couvertes (propriétaire, 2026-11-16, lot 5, générique) : couloirs sous la gare, sous un bâtiment, sous un rocher ou en tunnel, et leurs visiteurs, MASQUÉS par défaut ;
// visibles seulement avec « Masquer la gare » (G.hideSt, hideA → 0), plus au simple zoom ni avec les toits retirés.
// Abris (issue #15, b.ab : auvents OSM building=roof, bâtiments au-dessus de la file ou du quai) : effacés au zoom et par « Toits », comme SITE.fade ; un auvent reste un peu translucide (0,8).
// Remise du garage (issue #43, propriétaire 20/11 : train de Zeus « disparu » sous un toit gris, bâtiment OSM w148159085 au-dessus de la voie de garage) : tout bâtiment
// (hors gare) qui recouvre une voie de garage (LANES, b.yd) a un toit opaque effacé comme celui des gares (propriétaire 21/11) : au zoom rapproché, par « Toits » et « Masquer la gare » (roofA).
const bldA=b=>{const a=b.fade?(b.cvb?Math.min(roofA,hideA):roofA):b.cvb?hideA:1;return b.yd?Math.min(a,roofA):b.canopy?.8*a:a;};
const lw=(w,minPx)=>{ctx.lineWidth=Math.max(w,(minPx||0)/cam.s);};
/* ══ Ouvrages piétons et rochers (génériques, pilotés par OSM) ══
   Passerelles (f.br : highway + bridge=*, editor/import-osm.js) : tablier, garde-corps, ombre ; au-dessus de la voie si elle la franchit (hauteur = voie + 2,9 m, ESTIMÉE ;
   voie haute de plus de 7 m : la passerelle passe dessous), les visiteurs qui l'empruntent sont redessinés dessus. SITE.bridges[k]={h} force la hauteur (k = rang OSM).
   Rochers (natural=rock|stone fermés) : massif en relief, ombre portée, hauteur ESTIMÉE (voie la plus haute dessous + 2,2 m, sinon 3 m ; SITE.rocks[k]={h}) ;
   voie (OSM.tunnels, under 'rock') et chemins couverts (f.cv) qui le traversent passent dessous : le rocher s'efface au zoom et toits retirés, portails aux extrémités.
   Escaliers (OSM.stairs, ou à défaut highway=steps du décor : STAIRS, engine/queue.js) : marches transversales, garde-corps, marches éclairées vers le haut (incline). */
const offL=(P,d)=>P.map((q,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return [q[0]-dz/l*d,q[1]+dx/l*d];});
const dPoly=dPl; // engine/queue.js
// passerelle empruntée par la file : tablier à la largeur dessinée de la file (propriétaire, lot 4 : ouvrages = largeur du chemin qu'ils prolongent), garde-corps compris
const BRIDGES=BRIDGE_DEF.map(b=>{const on=QWS.filter(q=>dPl(q.x,q.z,b.P)<.3);if(on.length)b.w=Math.max(1,Math.min(...on.map(q=>q.w)));const {P,w,h,ty}=b;
  const rk=rangOf(lvOf(b.f)),rt=fournit('rangMinSous',null,P,false,w/2+2); // rang de la passerelle et de la voie franchie (ordre vertical commun) : le rang décide, la hauteur départage à rang égal
  return {P,w,h,rk,deck:mkPath(P),rl:mkPath(offL(P,w/2)),rr:mkPath(offL(P,-w/2)),over:ty>=0&&h>ty||rt!=null&&rk>rt};}); // hauteur : BRIDGE_DEF (engine/queue.js)
const COVF=OSM.feats.filter(f=>f.cv).map(f=>f.p);
// Couloirs couverts (propriétaire, 2026-11-16, lot 4 : jonctions continues) : sol de la même teinte que le chemin extérieur (la file : pierre, à sa largeur dessinée),
// murs seulement sur les côtés (bouts coupés droit, pas de trait en travers de la jonction), assombrissement progressif sur 1,2 m depuis chaque bout.
const trimPl=(P,d)=>{const C=[0];for(let i=1;i<P.length;i++)C.push(C[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const L=C[C.length-1];if(L<=2*d+.1)return null;
  const at=x=>{let i=1;while(i<P.length-1&&C[i]<x)i++;const k=(x-C[i-1])/((C[i]-C[i-1])||1);return [P[i-1][0]+(P[i][0]-P[i-1][0])*k,P[i-1][1]+(P[i][1]-P[i-1][1])*k,i];};
  const a=at(d),b=at(L-d);return mkPath([[a[0],a[1]]].concat(P.slice(a[2],b[2]),[[b[0],b[1]]]));};
// Niveaux souterrains dans la gare (propriétaire, OzIris, 2026-11-18, issue #19, générique) : un chemin couvert de niveau -1, -2… (f.lv, layer / level OSM < 0)
// qui passe dans l'emprise de la gare (c.ug) n'a AUCUN repère tant que la gare est affichée (ni pointillé, ni visiteurs) ; seul « Masquer la gare » le montre.
const COVSG=SITE.stationPoly||[];
const COVD=COV.map((P,i)=>{const on=QWS.filter(q=>onPl(q,P,.3));return {p:mkPath(P),ug:COVLV[i]<0&&COVSG.length>2&&P.some(q=>pipXZ(COVSG,q[0],q[1])),w:on.length?Math.min(...on.map(q=>q.w)):1.9,q:on.length>0,tr:[.4,.8,1.2].map(d=>trimPl(P,d)).filter(Boolean)};});
const COVB=COVD.map((c,i)=>{const P=COV[i];let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}const r=c.w/2+.45;return {P,r,x0:x0-r,x1:x1+r,z0:z0-r,z1:z1+r};});
// Chemin couvert sous un simple toit effaçable (propriétaire, issue #21, escalier de Zeus) : hors souterrain, hors emprise de la gare (bouts à 1 m près), hors rocher,
// couvert seulement par des bâtiments effaçables (SITE.fade ou abris b.ab, pas le bâtiment de la gare) : c.rf, il se montre (couloir, escalier, visiteurs) dès que
// son toit s'efface (zoom rapproché, « Toits », « Masquer la gare »), comme le toit lui-même ; les autres couloirs couverts : seulement « Masquer la gare ».
COVD.forEach((c,i)=>{const P=COV[i];if(COVLV[i]<0)return;const S=[];for(let j=1;j<P.length;j++){const a=P[j-1],b=P[j],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/.5));for(let k=0;k<=n;k++)S.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
  let L=0;const C=S.map((q,j)=>L+=j?Math.hypot(q[0]-S[j-1][0],q[1]-S[j-1][1]):0),M=S.filter((q,j)=>C[j]>1&&C[j]<L-1);if(!M.length)M.push(...S);
  if(M.some(q=>COVSG.length>2&&pipXZ(COVSG,q[0],q[1])||ROCKP.some(R=>pipXZ(R,q[0],q[1]))))return;
  const B=LY.bld.filter(b=>M.some(q=>ctx.isPointInPath(b.p,q[0],q[1])));c.rf=B.length>0&&B.every(b=>b.fade&&!b.st);
  if(c.rf){const m=M[Math.floor(M.length/2)];c.stp=STAIRS.some(o=>dPl(m[0],m[1],o.p)<.3);}}); // c.stp : le couloir est un escalier, dessiné par drawSteps (pas de sol de couloir par-dessus)
// Sol d'un chemin dans un bâtiment (propriétaire, 04/12, escalier de Zeus way 1353118268 : « on voit de l'herbe, on devrait voir du béton »). Cause : le sol du bâtiment n'existait que sous une voie
// de train hors circuit (b.fl) ; un escalier / chemin / couloir dans un bâtiment n'avait aucun sol sous lui : toit effacé, le gazon du sol voisin apparaissait autour des marches. Généralisation :
// tout chemin ouvert (highway=footway|steps|path|pedestrian|corridor) dont la moitié au moins des points est dans l'emprise d'un bâtiment (building=* sauf gare et building=roof, building:part),
// ou escalier couvert (OSM.stairs cv : tunnel=building_passage, covered, indoor ; niveau < 0 exclu : couloirs souterrains de la gare), a une bande de sol sous lui : surface OSM (solOf, asphalt = texture
// d'asphalte), sinon béton gris FLOOR ESTIMÉ ; largeur = celle du chemin tel que dessiné, bordure comprise (escalier : width + 0,3 ; allée : footW, largeur d'allée, + bordure 0,6) + SOLB_MARGE de chaque côté ESTIMÉE. Dessinée au rang du chemin (layer / level), seulement quand le toit
// (ou le couloir couvert) s'efface : transparence 1 - bldA (bâtiment rendu effaçable, comme une remise) ou 1 - stH (escalier couvert, même facteur que les marches). Hors bâtiment : rien.
const SOLB_MARGE=.3,SOLB_BETON='#8b8c88';
const SOLB=(()=>{const out=[],B=LY.bld.filter(b=>b.pts&&!b.st&&!b.canopy),PART=OSM.feats.filter(f=>f.k==='building:part'&&f.c&&f.p.length>3).map(f=>f.p),
  FILE=SEGS.map(g=>g.P).concat([(QS.link||[]).concat([ENTRY0])]).filter(P=>P.length>1);
  const samp=P=>{const o=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));for(let k=0;k<n;k++)o.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}if(P.length)o.push(P[P.length-1]);return o;};
  const add=(P,w,o,cv,steps)=>{if(!P||P.length<2||(o.qs&&o.qs.length))return;const S=samp(P);
    if(COVSG.length>2&&S.filter(q=>pipXZ(COVSG,q[0],q[1])).length>=S.length*.5)return; // dans la gare : plancher de la gare
    if(S.filter(q=>FILE.some(A=>dPl(q[0],q[1],A)<1.6)).length>=S.length*.8)return; // sur la file : son propre sol
    const m=S[S.length>>1],inB=S.filter(q=>B.some(b=>pipXZ(b.pts,q[0],q[1]))||PART.some(R=>pipXZ(R,q[0],q[1]))).length>=S.length*.5;
    if(!cv&&!inB)return;
    const bs=B.filter(b=>S.some(q=>pipXZ(b.pts,q[0],q[1])));if(!cv)for(const b of bs)b.yd=true; // le bâtiment qui abrite le chemin devient effaçable (toit comme celui d'une remise)
    const sf=tagOf(o,'surface'),lv=lvOf(o);if(lv!=null&&lv<0)return;
    out.push({path:mkPath(P),w:0,wf:()=>(typeof w==='function'?w():w)+2*SOLB_MARGE,col:sf?(solOf(sf)||TEX.asph):SOLB_BETON,rk:rangOf(lv),h:cv&&steps?()=>stH(o):()=>bs.length?Math.min(...bs.map(bldA)):hideA});};
  for(const o of STAIRS)if(!o.gen)add(o.p,(o.w||1.5)+.3,o,!!o.cv,true);
  for(const f of OSM.feats)if(!f.c&&!f.cv&&!f.br&&!f.in&&/^highway=(footway|path|pedestrian|corridor)$/.test(f.k))add(f.p,()=>fwOf(f)+.6,f,false,false);
  return out;})(),SOLR=[...new Set(SOLB.map(s=>s.rk).filter(r=>r>0))];
const FLR=[...new Set(LY.bld.filter(b=>b.fl&&b.r>0).map(b=>b.r))]; // rangs > 0 portant un sol de bâtiment (drawFloors)
function drawSolB(r){let n=0;for(const s of SOLB)if(s.rk===r){const a=1-s.h();if(a<.02)continue;if(!n++){ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';}ctx.globalAlpha=a;ctx.strokeStyle=s.col;ctx.lineWidth=s.w||(s.w=s.wf());ctx.stroke(s.path);}if(n)ctx.restore();}
const covH=c=>c.rf?Math.min(hideA,roofA):hideA; // 1 = couloir caché, 0 = montré
const inCov=(x,z)=>COVB.some((o,i)=>x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&dPl(x,z,o.P)<o.r&&covH(COVD[i])>=.5); // personne dans un couloir couvert encore caché
// visiteur de la file (issue #29, OzIris 1580105935) : dans un couloir couvert seulement si le tronçon de son allée où il se tient EST un morceau de ce couloir (ses deux
// bouts à moins de 0,3 m du couloir : mêmes nœuds OSM) ; une allée de niveau 0 qui passe au-dessus d'un couloir souterrain, même presque parallèle, garde ses visiteurs dessinés
const segCov=e=>e._cv||(e._cv=e.P.map((b,i)=>{if(!i)return [];const a=e.P[i-1];return COV.map((P,k)=>dPl(a[0],a[1],P)<.3&&dPl(b[0],b[1],P)<.3&&dPl((a[0]+b[0])/2,(a[1]+b[1])/2,P)<.3?k:-1).filter(k=>k>=0);}));
const inCovQ=v=>{const e=v.e;if(!e||!e.C||e.P.length<2)return inCov(v.x,v.z);const d=e.len-v.r;let i=1;while(i<e.C.length-1&&e.C[i]<d)i++;
  return segCov(e)[i].some(k=>covH(COVD[k])>=.5);};
const COVL=[];for(const P of COV){let acc=1.2;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(;acc<=l;acc+=3.5)COVL.push([a[0]+(b[0]-a[0])*acc/l,a[1]+(b[1]-a[1])*acc/l]);acc-=l;}} // plafonniers des couloirs couverts
// Hauteur ESTIMÉE du rocher : voie en tunnel dessous (OSM.tunnels / SITE.tunnels, prolongés jusqu'aux bords du rocher) la plus haute + 2,2 m ; si une voie SANS tunnel
// le traverse, elle passe PAR-DESSUS : rocher = voie du dessus la plus basse − 0,9 m (au moins voie du dessous + 1,6 m) ; sans voie : 3 m ; SITE.rocks[k]={h} force.
const ROCKS=ROCKP.map((P,k)=>{const m=cen(P);let {ty,tu,to,rk}=fournit('hauteurRocher',{ty:-1,tu:-1,to:1e9,rk:0},P); // voie dans le rocher : plus haute, plus haute en tunnel, plus basse hors tunnel (couche du type)
  const cf=(SITE.rocks||[])[k]||{},h=cf.h!=null?cf.h:to<1e9?Math.max(to-.9,tu>=0?tu+1.6:0,1):ty>=0?ty+2.2:3,pa=mkPath(P,true),inset=mkPath(P.map(q=>[m[0]+(q[0]-m[0])*.55,m[1]+(q[1]-m[1])*.55]),true);
  const cov=ty>=0||COVF.some(C=>C.some(q=>pipXZ(P,q[0],q[1])||dPoly(q[0],q[1],P)<1.2)),ports=[];
  for(const C of COVF)for(const [e,f] of [[C[0],C[1]],[C[C.length-1],C[C.length-2]]])if(pipXZ(P,e[0],e[1])||dPoly(e[0],e[1],P.concat([P[0]]))<1.2){const dx=e[0]-f[0],dz=e[1]-f[1],l=Math.hypot(dx,dz)||1;ports.push({x:e[0],z:e[1],ox:dx/l,oz:dz/l});}
  const ridges=new Path2D;P.forEach((q,i)=>{if(i%2)return;ridges.moveTo(q[0],q[1]);ridges.lineTo(m[0]+(q[0]-m[0])*.55,m[1]+(q[1]-m[1])*.55);});
  return {P,m,h,pa,inset,ridges,cov,ports,rk:rk||0};});
function drawRock(r){
  const a=r.cov?.05+.95*hideA:1; // « Masquer la gare » : rocher presque invisible, seul son contour reste
  ctx.save();ctx.globalAlpha=a;
  ctx.fillStyle=TEX.rock;ctx.fill(r.pa);ctx.save();ctx.clip(r.pa);
  {const R=Math.max(...r.P.map(q=>Math.hypot(q[0]-r.m[0],q[1]-r.m[1]))),g=ctx.createRadialGradient(r.m[0]-R*.25,r.m[1]-R*.2,R*.05,r.m[0],r.m[1],R*1.05); // modelé : sommet éclairé, pied sombre
    g.addColorStop(0,'rgba(240,232,214,.22)');g.addColorStop(.55,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(18,14,10,.38)');ctx.fillStyle=g;ctx.fill(r.pa);}
  ctx.strokeStyle='rgba(255,246,226,.16)';ctx.lineWidth=1.6;ctx.translate(-.5,-.4);ctx.stroke(r.pa);ctx.translate(.5,.4); // arêtes éclairées (soleil au nord-ouest)
  ctx.strokeStyle='rgba(20,16,12,.3)';ctx.lineWidth=2.2;ctx.translate(.7,.55);ctx.stroke(r.pa);ctx.translate(-.7,-.55); // flancs à l'ombre
  ctx.fillStyle='rgba(235,226,206,.1)';ctx.fill(r.inset);ctx.strokeStyle='rgba(30,26,20,.22)';lw(.12,.5);ctx.stroke(r.ridges);ctx.restore();
  ctx.strokeStyle='rgba(44,38,30,.75)';lw(.14,.8);ctx.stroke(r.pa);ctx.restore();
  for(const p of r.ports){const x0=p.x,z0=p.z,nx=-p.oz,nz=p.ox,hw=.8,g=ctx.createLinearGradient(x0-p.ox*1.2,z0-p.oz*1.2,x0+p.ox*.6,z0+p.oz*.6); // portail du chemin couvert
    g.addColorStop(0,'rgba(8,9,12,0)');g.addColorStop(.6,'rgba(8,9,12,.85)');g.addColorStop(1,'rgba(8,9,12,.2)');ctx.fillStyle=g;ctx.beginPath();
    ctx.moveTo(x0+nx*hw-p.ox*1.2,z0+nz*hw-p.oz*1.2);ctx.lineTo(x0+nx*hw+p.ox*.6,z0+nz*hw+p.oz*.6);ctx.lineTo(x0-nx*hw+p.ox*.6,z0-nz*hw+p.oz*.6);ctx.lineTo(x0-nx*hw-p.ox*1.2,z0-nz*hw-p.oz*1.2);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(40,35,28,.85)';lw(.22,.8);ctx.beginPath();ctx.moveTo(x0+nx*(hw+.2),z0+nz*(hw+.2));ctx.lineTo(x0-nx*(hw+.2),z0-nz*(hw+.2));ctx.stroke();} // linteau sombre dans la roche
}
function drawBridge(b){
  ctx.strokeStyle='#57534b';ctx.lineWidth=b.w+.35;ctx.stroke(b.deck);ctx.strokeStyle=TEX.stone;ctx.lineWidth=b.w;ctx.stroke(b.deck); // tablier béton
  ctx.strokeStyle='rgba(0,0,0,.12)';ctx.lineWidth=b.w*.5;ctx.stroke(b.deck);
  ctx.strokeStyle='#3d4148';lw(.12,.7);ctx.stroke(b.rl);ctx.stroke(b.rr); // garde-corps
  ctx.strokeStyle='rgba(220,224,228,.45)';lw(.05,.4);ctx.stroke(b.rl);ctx.stroke(b.rr);
  if(b.over){for(const v of G.queue)if(dPoly(v.x,v.z,b.P)<b.w/2+.2)person(v.x,v.z,v.ci,v.ph,v.mv,0,v.hd); // visiteurs sur la passerelle, au-dessus de la voie
    for(const k of G.walkers)if(dPoly(k.x,k.z,b.P)<b.w/2+.2)person(k.x,k.z,k.ci,k.ph,true);}
}
const STSP=SITE.stationPoly||[]; // escaliers dans l'emprise de la gare (file qui monte au quai) : dessinés par-dessus le plancher (drawSteps(true))
// Palier rectangulaire (propriétaire, Goudurix, 2026-11-16, lot 4) : au sommet d'un escalier en applique (o.app, engine/queue.js), carré de la largeur de l'escalier,
// centré sur le sommet, du plancher de la gare et aligné sur elle (prolongement de la gare), qui rejoint le mur ; l'escalier dessiné s'arrête à son bord.
const LANDS=[];
const LANDG=[]; // paliers des autres escaliers (lot 6) : {p, q (file), inSt}
const stairDrawP=o=>{if(!o.app){const L=LANDC.find(c=>c.o===o);if(!L||o.p.length<2)return o.p;const w=o.w||1.5,h=w/2,P=o.p.slice(),ti=o.top?P.length-1:0,q=P[o.top?P.length-2:1],T=P[ti];
    const c=(u,v)=>[T[0]+L.ux*u+L.nx*v,T[1]+L.uz*u+L.nz*v];LANDG.push({p:[c(-h,h),c(h,h),c(h,-h),c(-h,-h)],q:!!(o.qs&&o.qs.length),o}); // carré de la largeur de l'escalier, centré sur son haut, aligné sur lui
    const l=Math.hypot(T[0]-q[0],T[1]-q[1])||1,k=Math.max(0,l-h)/l;P[ti]=[q[0]+(T[0]-q[0])*k,q[1]+(T[1]-q[1])*k];return P;} // escalier raccourci de w/2 au haut
  const w=o.w||APPW,sh=(APPW-w)/2,a=o.app,P=o.p.map(q=>[q[0]-a.nx*sh,q[1]-a.nz*sh]),T=[a.top[0]-a.nx*sh,a.top[1]-a.nz*sh];
  const h=w/2,c=(u,v)=>[T[0]+a.ux*u+a.nx*v,T[1]+a.uz*u+a.nz*v];LANDS.push([c(-h,h),c(h,h),c(h,-h-sh-.8),c(-h,-h-sh-.8)]); // jusqu'au bord du quai (mur de la gare agrandie, oblique, + 0,3 m)
  const R=P.slice(),top=o.top===0?0:R.length-1,nb=o.top===0?1:R.length-2,q=R[nb],l=Math.hypot(R[top][0]-q[0],R[top][1]-q[1])||1,k=Math.max(0,l-h)/l; // escalier raccourci de w/2 au sommet
  R[top]=[q[0]+(R[top][0]-q[0])*k,q[1]+(R[top][1]-q[1])*k];return R;};
const STEPD=STAIRS.map(o=>{const P=stairDrawP(o),w=o.w||1.5,tr=[],mid=P[Math.floor(P.length/2)],m2=P[Math.max(0,Math.floor(P.length/2)-1)],inSt=STSP.length>2&&(pipXZ(STSP,P[0][0],P[0][1])||pipXZ(STSP,P[P.length-1][0],P[P.length-1][1])||pipXZ(STSP,(mid[0]+m2[0])/2,(mid[1]+m2[1])/2));let acc=0,tot=0;for(let i=1;i<P.length;i++)tot+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
    for(let d=(.3-acc%.3)%.3;d<=l;d+=.3){const x=a[0]+dx/l*d,z=a[1]+dz/l*d,u=(acc+d)/(tot||1);tr.push([x+nx*w/2,z+nz*w/2,x-nx*w/2,z-nz*w/2,o.top===1?u:o.top===0?1-u:.5]);}acc+=l;}
  return {base:mkPath(P),rl:mkPath(offL(P,w/2)),rr:mkPath(offL(P,-w/2)),tr,w,inSt,q:!!(o.qs&&o.qs.length),cv:!!o.cv,o};});
// Fin d'escalier (propriétaire, OzIris, 2026-11-18, issue #19, générique) : un escalier couvert / souterrain (OSM.stairs cv, lv) dont le HAUT (o.top : incline, sinon
// déduit) ne touche aucun autre chemin couvert débouche au niveau du sol (transition -1 → 0). Gare affichée, l'escalier entier est caché (drawSteps) mais ses
// dernières marches restent visibles : trémie de MOUTH_L m (ESTIMÉ, ≈ 6 marches) au haut, marches de plus en plus sombres vers le bas, murs latéraux, garde-corps
// sur les côtés et en travers du bas de la trémie ; les visiteurs qui y montent sont dessinés. « Masquer la gare » : escalier entier, comme avant.
const MOUTH_L=1.8;
const MOUTHS=STAIRS.filter(o=>o.cv&&o.top>=0&&o.p.length>1).map(o=>{const P=o.top?o.p.slice():o.p.slice().reverse(),T=P[P.length-1]; // P : du bas vers le haut
  if(COV.some(C=>!(C.length===o.p.length&&C.every((q,i)=>q[0]===o.p[i][0]&&q[1]===o.p[i][1]))&&dPl(T[0],T[1],C)<.3))return null; // haut sur un autre couloir : pas de débouché
  let tot=0;for(let i=1;i<P.length;i++)tot+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);const L=Math.min(MOUTH_L,tot*.7),R=[T];let acc=0;
  for(let i=P.length-1;i>0&&acc<L;i--){const a=P[i],b=P[i-1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-9,k=Math.min(1,(L-acc)/l);R.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);acc+=l*k;}
  const Q=R.reverse(),w=o.w||1.2,h=w/2,tr=[];let d0=0;const n=Q.length;
  for(let i=1;i<n;i++){const a=Q[i-1],b=Q[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;for(let d=(.3-d0%.3)%.3;d<=l;d+=.3){const x=a[0]+dx/l*d,z=a[1]+dz/l*d;tr.push([x+nx*h,z+nz*h,x-nx*h,z-nz*h,(d0+d)/(acc||1)]);}d0+=l;}
  const a=Q[0],b=Q[1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,g=[a[0],a[1],T[0],T[1]];
  const inSt=STSP.length>2&&pipXZ(STSP,T[0],T[1]);
  return {o,inSt,w,g,P:Q,base:mkPath(Q),rl:mkPath(offL(Q,h)),rr:mkPath(offL(Q,-h)),foot:[a[0]+nx*h,a[1]+nz*h,a[0]-nx*h,a[1]-nz*h],tr,R:Math.max(h,.6),
    x0:Math.min(a[0],T[0])-h,x1:Math.max(a[0],T[0])+h,z0:Math.min(a[1],T[1])-h,z1:Math.max(a[1],T[1])+h};}).filter(Boolean);
for(const m of MOUTHS)m.o.mouth=m;
const inMouth=(x,z)=>MOUTHS.some(m=>x>m.x0&&x<m.x1&&z>m.z0&&z<m.z1&&dPl(x,z,m.P)<m.w/2);
// Garde-corps des files (QRAIL entre allées collées, QSIDE / QSIDE2 de délimitation dans les zones piétonnes et la gare). Propriétaire, OzIris, 2026-11-18, issue #19,
// générique : aucun garde-corps à l'intérieur d'une AUTRE allée de file (coin intérieur d'un lacet, jambe voisine, jonction), d'un palier (LANDC, LANDS, LANDG),
// d'une fin d'escalier (MOUTHS), d'un escalier ou d'une travée d'attente (BAYS : de PGATE à PGATE + GDEPTH). Deux allées parallèles trop proches pour garder
// chacune son garde-corps (bords à moins de QR_GAP = 1 m, ESTIMÉ : couloir trop étroit pour servir) partagent UN garde-corps à mi-distance des axes, même sur un tronçon court : pas de bord sans garde-corps.
// Allées souterraines (COVD.ug, propriétaire, lot 22 : « en souterrain il faut les mêmes règles de garde-corps ») : mêmes règles que les autres allées (délimitation des deux
// côtés dans la gare ou une zone piétonne, clôture partagée QRAIL entre allées collées, prolongement qrailEnd, rien sur une autre allée, un palier, un escalier, une fin d'escalier),
// calculées entre allées du MÊME niveau (une allée souterraine ignore les allées de surface au-dessus d'elle, et inversement) ; tracées à part (QUG, QUGP) et dessinées
// seulement avec le couloir souterrain, c'est-à-dire gare masquée (drawWorld, 1 - hideA). Autres allées couvertes (q.cv, non souterraines) : pas de délimitation QSIDE, comme avant.
const QR_GAP=1,QR_JOIN=1,QRUNS=[];let QPCS=[]; // QPCS : morceaux de garde-corps tracés ({R : points}), pour les tests
let QUG=new Path2D,QUGP=[];
// Bout d'une clôture de séparation QRAIL là où les deux allées collées se séparent (propriétaire, OzIris, 2026-11-18 : « il manque le garde-corps ici ») : si son bout
// donne sur le sol commun des deux allées (les deux allées continuent en se touchant, coin d'un virage), la clôture est prolongée sur la ligne à égale distance des deux
// allées jusqu'à ce qu'elles ne se recouvrent plus (bordures, au plus 3 m ; sinon rien), au lieu de s'arrêter dans le vide. Pas près d'une fourche (passage), d'un palier, d'un escalier, d'une travée, d'une barrière.
// Bout côté lacet (les deux jambes se rejoignent par le virage du lacet) : rien. q = point de file du bout, m0 = bout, m1 = point précédent ; dir = -1 début, 1 fin de la clôture.
function qrailEnd(S,q,m0,m1,dir,blocked){const b=q.bo,rng=(o,k0,sg)=>S.filter(s=>s.pi===o.pi&&(s.k-k0)*sg>=0&&Math.abs(s.k-k0)<=30),
    A=rng(q,q.k,dir),B=rng(b,b.k,-dir),SL=S.filter(s=>!!s.ug===!!q.ug),near=(x,z,L)=>{let d=1e9,p=null,m=1e9;for(let i=1;i<L.length;i++){const a=L[i-1],c=L[i];if(Math.abs(a.k-c.k)!==1)continue;
      const dx=c.x-a.x,dz=c.z-a.z,l=dx*dx+dz*dz||1e-9,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/l,0,1),px=a.x+dx*t,pz=a.z+dz*t,e=Math.hypot(px-x,pz-z);m=Math.min(m,e-Math.min(a.w,c.w)/2);if(e<d){d=e;p=[px,pz];}}return {d,p,m};};
  if(A.length<3||B.length<3||FORKP.some(F=>Math.hypot(m0[0]-F[0],m0[1]-F[1])<3.5))return [];
  const GS=allGates().filter(g=>g&&g.h),mg=(x,z)=>{const a=near(x,z,A),c=near(x,z,B);return {a,c,m:Math.min(a.m,c.m)};}; // m < 0 : sur le sol dessiné d'une des deux allées
  let x=m0[0],z=m0[1],tx=m0[0]-m1[0],tz=m0[1]-m1[1],l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const E=[];let inside=false;
  for(let i=0;i<15;i++){let nx=x+tx*.2,nz=z+tz*.2;const g=mg(nx,nz);if(g.a.p&&g.c.p){const k=(g.c.d-g.a.d)/2;nx+=(nx-g.a.p[0])/(g.a.d||1)*k*.5-(nx-g.c.p[0])/(g.c.d||1)*k*.5;nz+=(nz-g.a.p[1])/(g.a.d||1)*k*.5-(nz-g.c.p[1])/(g.c.d||1)*k*.5;}
    const G2=mg(nx,nz);if(blocked(nx,nz,q.ug)||GS.some(o=>Math.hypot(nx-o.h[0],nz-o.h[1])<1))return [];
    if(SL.some(s=>!A.includes(s)&&!B.includes(s)&&Math.hypot(s.x-nx,s.z-nz)<s.w/2-.05))return []; // troisième allée (du même niveau) : rien
    E.push([nx,nz]);if(G2.m<0)inside=true;else if(inside)return E; // bordures des deux allées atteintes
    l=Math.hypot(nx-x,nz-z)||1;tx=(nx-x)/l;tz=(nz-z)/l;x=nx;z=nz;}
  return [];}
// Garde-corps ou barrière OSM (propriétaire, 08/12) : une barrière OSM en ligne (`barrier=fence|handrail|railing|wall`) dont tous les points sont à moins de QB_NEAR de l'axe de la file
// (même critère que l'import, editor/import-osm.js) EST la barrière de la file : dessinée avec sa matière OSM (`material`, sinon GAME.look.rail / OSM / métal) et le moteur ne génère PAS son garde-corps
// là où elle passe (à moins de QB_SUP). Sans barrière OSM le long de la file : garde-corps du moteur, inchangé. QB_NEAR = 2 m (critère de l'import), QB_SUP = 1,5 m : ESTIMÉS.
const QB_NEAR=2,QB_SUP=1.5;
function osmFile(S){OSMQB=[];for(const b of OSMBAR){b.t.off=false;if(!S.length||!b.P.every(q=>S.some(s=>Math.hypot(s.x-q[0],s.z-q[1])<QB_NEAR+.3)))continue;
    const R=[];for(let i=0;i<b.P.length;i++){const a=b.P[i],c=b.P[i+1];if(!c){R.push(a);break;}const n=Math.max(1,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/.4));for(let k=0;k<n;k++)R.push([a[0]+(c[0]-a[0])*k/n,a[1]+(c[1]-a[1])*k/n]);}
    const Pa=new Path2D,Pp=[];R.forEach((m,j)=>{if(j)Pa.lineTo(m[0],m[1]);else Pa.moveTo(m[0],m[1]);if(j%3===0||j===R.length-1)Pp.push(m);});
    b.t.off=true;OSMQB.push({P:b.P,Pa,Pp,mat:String(b.m||'').split(';')[0].trim().toLowerCase(),w:b.w});}} // matière résolue au dessin (osmRailM) : OSM_RAIL et RAILM sont déclarés plus bas
function osmRailM(b){const gl=GM.look&&GM.look.rail,v=OSM_RAIL[b.mat]||(b.w?'stone':null);return gl||!v?null:RAILM[v];}
/* Raccord des allées à la file (propriétaire 10/12 : « chemin mal relié ») : une allée du décor qui rejoint la file (nœud sur l'axe, comme dans OSM) passait SOUS la bordure de
   la file (trait sombre en travers de la jonction), sous son garde-corps, et son bout arrondi dépassait de l'autre côté de l'allée de file. Pour chaque allée qui n'est pas elle-même
   une allée de la file (moins de 80 % de ses points à moins de 1,6 m de l'axe) : bout dans la file coupé au bord de la file (QJ.trim, footGroups) ; portion à moins de la
   demi-largeur dessinée + QJ_M (0,6 m, ESTIMÉ) de l'axe redessinée en sable par-dessus la bordure, sous le sol de la file (QJ.stubs) ; garde-corps interrompu sur la largeur
   de l'allée (QJ.pts, buildRails emit). Sol et bordure continus. Recalculé avec la file (buildRails, reFile). */
const QJ_M=.6;let QJ={stubs:[],pts:[],trim:new Map};
function juncCalc(){const R={stubs:[],pts:[],trim:new Map},ax=SEGS.map(g=>g.P).concat([(QS.link||[]).concat([ENTRY0])]).filter(P=>P.length>1);if(!ax.length)return R;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const P of ax)for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
  const QRK=QWAYS.filter(a=>a.q);const M=5,dans=q=>q[0]>x0-M&&q[0]<x1+M&&q[1]>z0-M&&q[1]<z1+M,d=q=>{let m=1e9;for(const P of ax)m=Math.min(m,dPl(q[0],q[1],P));return m;},hw=q=>qwAt(q[0],q[1])/2,out=new Map;
  LY.foot.forEach((p,i)=>{const P=LY.footP[i];if(p.up||!P||P.length<2||!P.some(dans))return;
    if(P.filter(q=>dans(q)&&d(q)<1.6).length>=.8*P.length)return; // allée de la file elle-même : déjà sous son sol
    // croisement de rangs différents sans nœud commun (l'allée passe dessous ou dessus, propriétaire 22/12) : pas un raccord, garde-corps et sol continus
    const croise=q=>{const w=QRK.find(a=>dPl(q[0],q[1],a.p)<a.hw+QJ_M+.3);return !!w&&(w.rk!==(p.rk||0))&&!P.some(m=>ax.some(A=>A.some(n=>Math.hypot(n[0]-m[0],n[1]-m[1])<.05&&Math.hypot(n[0]-q[0],n[1]-q[1])<3)));};
    const D=[];for(let j=0;j<P.length-1;j++){const a=P[j],b=P[j+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25));for(let k=j?1:0;k<=n;k++)D.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
    const dd=D.map(q=>dans(q)&&!croise(q)?d(q):1e9),inq=k=>dd[k]<hw(D[k])-.05;
    let s0=0,s1=D.length-1;while(s0<s1&&inq(s0))s0++;while(s1>s0&&inq(s1))s1--; // bouts dans la file : coupés au bord
    if(s0>0||s1<D.length-1)R.trim.set(i,D.slice(s0,s1+1));
    const w=p.fw||footW(P),kw=w+'|'+(p.id||'')+'|'+(p.sf||'');let run=[];const flush=()=>{if(run.length>1){if(!out.has(kw))out.set(kw,[w,new Path2D,p]);const o=out.get(kw)[1];run.forEach((q,k)=>k?o.lineTo(q[0],q[1]):o.moveTo(q[0],q[1]));R.pts.push({P:run,w});}run=[];};
    for(let k=Math.max(0,s0-1);k<=Math.min(D.length-1,s1+1);k++){if(dd[k]<hw(D[k])+QJ_M)run.push(D[k]);else flush();}flush();});
  R.stubs=[...out.values()];FOOT_G=null;return R;}
function buildRails(){const S=QWS;if(!S.length)return;QJ=juncCalc();
  const UG=COV.filter((P,i)=>COVD[i].ug),SEG=[];for(const q of S)q.ug=UG.some(P=>onPl(q,P,.3)); // allées souterraines : niveau à part (lot 22)
  for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i];if(a.pi!==b.pi||a.ug!==b.ug)continue;const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1e-9;
    SEG.push({a,b,dx,dz,l,ug:a.ug,tx:dx/l,tz:dz/l,h:Math.min(a.w,b.w)/2,x0:Math.min(a.x,b.x)-1.2,x1:Math.max(a.x,b.x)+1.2,z0:Math.min(a.z,b.z)-1.2,z1:Math.max(a.z,b.z)+1.2});}
  const inAlley=(x,z,skip,s2)=>{const ug=!!(skip||{}).ug;for(const g of SEG){if(g.ug!==ug||x<g.x0||x>g.x1||z<g.z0||z>g.z1||skip&&(g.a===skip||g.b===skip)||s2&&(g.a===s2.a||g.b===s2.b||g.a===s2.b||g.b===s2.a))continue;const t=clamp(((x-g.a.x)*g.dx+(z-g.a.z)*g.dz)/(g.l*g.l),0,1);
    if(Math.hypot(g.a.x+g.dx*t-x,g.a.z+g.dz*t-z)<g.h-.02)return g;}return null;};
  // jambe parallèle du côté e dont le bord est à moins de QR_GAP du bord de q (QR_GAP = 1 m, ESTIMÉ : couloir trop étroit pour servir) : {ad = écart des axes, k}
  const partner=(q,nx,nz)=>{let best=null;for(const g of SEG){if(g.ug!==q.ug||q.x<g.x0-2||q.x>g.x1+2||q.z<g.z0-2||q.z>g.z1+2||g.a.pi===q.pi&&Math.abs(g.a.k-q.k)<4||Math.abs(g.tx*q.tx+g.tz*q.tz)<.7)continue;
      const t=((q.x-g.a.x)*g.dx+(q.z-g.a.z)*g.dz)/(g.l*g.l);if(t<-.05||t>1.05)continue;const fx=g.a.x+g.dx*t-q.x,fz=g.a.z+g.dz*t-q.z,ad=fx*nx+fz*nz;
      if(ad<.6||Math.abs(fx*q.tx+fz*q.tz)>.35*ad||ad>q.w/2+g.h+QR_GAP)continue;if(!best||ad<best.ad)best={ad,k:g.a.k,g};}return best;};
  const polys=LANDS.concat(LANDG.map(L=>L.p)),SDR=STAIRS.filter(o=>o.p.length>1);
  const blocked=(x,z,ug)=>inLand([x,z],0)||polys.some(P=>pipXZ(P,x,z))||inMouth(x,z)||SDR.some(o=>dPl(x,z,o.p)<(o.w||1)/2)||!ug&&( // travées (couche du type) et zone d'attente : niveau du quai seulement
    vrai('horsGardeCorps',x,z)||BAREA&&pipA(BAREA,x,z)); // ni dans la zone d'attente éditée (GAME.boardAreas)
  // m[2] = point de la file (S) du garde-corps : la partie qui borde un chemin dessiné à son rang (QUP) est tracée avec lui (au-dessus de la voie), le reste dans Pa (clôture de séparation dans la gare : QSIDE2, sinon le sol de la gare la recouvrait) ; point commun aux deux (pas de trou)
  const emit0=(R,Pa,Pp,every)=>{let cu=null,pr=null;const B=m=>{const u=m[2]&&qupA(m[2]);if(!u&&Pa===QRAIL&&m[2]&&m[2].side===2)return [QSIDE2,QSIDEP2];return u?(Pa===QSIDE0?[u.rl0,u.rl0p]:[u.rl,u.rlp]):[Pa,Pp];};
    R.forEach((m,j)=>{const b=B(m);if(!cu||b[0]!==cu[0]){if(cu){b[0].moveTo(pr[0],pr[1]);b[0].lineTo(m[0],m[1]);b[1].push(m);}else b[0].moveTo(m[0],m[1]);cu=b;}else b[0].lineTo(m[0],m[1]);if(j%every===0||j===R.length-1)b[1].push(m);pr=m;});};
  // une barrière OSM qui longe la file remplace le garde-corps du moteur : les points du garde-corps à moins de QB_SUP d'elle ne sont pas tracés (un seul jeu de barrières)
  osmFile(S);const supp=(x,z)=>OSMQB.some(b=>dPl(x,z,b.P)<QB_SUP)||QJ.pts.some(o=>dPl(x,z,o.P)<o.w/2); // ... ni en travers d'une allée qui rejoint la file (passage)
  const PCS=[]; // morceaux de garde-corps, tracés à la fin, une fois leurs bouts raccordés (joindre)
  const emit=(R,Pa,Pp,every,ug)=>{let run=[];const out=()=>{if(run.length>1)PCS.push({R:run,Pa,Pp,every,ug:!!ug});run=[];};for(const m of R){if(supp(m[0],m[1]))out();else run.push(m);}out();};
  /* Garde-corps continu (propriétaire 22/12 : « les barrières ne sont pas continues ») : une coupure qui n'est pas un passage est fermée. libre(a, b) : le segment ne traverse ni une allée de la file
     (fourche, bout de file), ni une allée raccordée (QJ), ni un palier, un escalier, une travée ou la zone d'attente (blocked). joindre() : bout de garde-corps raccordé au garde-corps le plus proche
     (changement de tracé au bord de la gare ou d'une zone piétonne, garde-corps partagé, clôture de séparation, chemins qui partagent un nœud) à moins de QR_JOIN + la demi-largeur de l'allée. */
  const libre=(a,b,ug)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.ceil(l/.12));for(let k=1;k<n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;
      if(inAlley(x,z,{ug:!!ug})||blocked(x,z,ug)||QJ.pts.some(o=>dPl(x,z,o.P)<o.w/2))return false;}return true;};
  const joindre=()=>{const L=PCS.concat(OSMQB.map(b=>({R:b.P,ug:false,osm:1}))),fait=new Set;PCS.forEach((p,pi)=>{for(const deb of [1,0]){if(fait.has(pi+','+deb))continue;
      const R=p.R,m=deb?R[0]:R[R.length-1],lim=QR_JOIN+(m[2]?m[2].w/2:.5);let bd=lim,bq=null,bk=null,bo=null;
      const ess=(q,d,k,o)=>{if(d<bd&&(d<.02||libre(m,q,p.ug))){bd=d;bq=q;bk=k;bo=o;}};
      const arc=[0];for(let i=1;i<R.length;i++)arc.push(arc[i-1]+Math.hypot(R[i][0]-R[i-1][0],R[i][1]-R[i-1][1]));const tot=arc[arc.length-1],loin=i=>(deb?arc[i]:tot-arc[i])>4;
      L.forEach((o,oi)=>{if(o.ug!==p.ug)return;const Q=o.R; // bouts d'abord (léger avantage), puis tout le tracé ; sur lui-même : seulement une boucle qui se referme (plus de 4 m de tracé entre les deux)
        if(!o.osm)for(const e of [1,0]){if(oi===pi&&(e===deb||tot<=4))continue;const q=e?Q[0]:Q[Q.length-1];ess(q,Math.max(0,Math.hypot(q[0]-m[0],q[1]-m[1])-.15),oi+','+e,o);}
        for(let i=1;i<Q.length;i++){if(oi===pi&&!(loin(i)&&loin(i-1)))continue;const a=Q[i-1],b=Q[i],dx=b[0]-a[0],dz=b[1]-a[1];if(Math.abs(a[0]-m[0])>lim+Math.abs(dx)||Math.abs(a[1]-m[1])>lim+Math.abs(dz))continue;
          const t=clamp(((m[0]-a[0])*dx+(m[1]-a[1])*dz)/(dx*dx+dz*dz||1e-9),0,1),q=[a[0]+dx*t,a[1]+dz*t];ess(q,Math.hypot(q[0]-m[0],q[1]-m[1]),null,o);}});
      if(!bq)continue;p.lie=1;if(bo.R!==p.R)bo.lie=1;if(bk)fait.add(bk);if(Math.hypot(bq[0]-m[0],bq[1]-m[1])<.02)continue;const q=[bq[0],bq[1],m[2]];if(deb)R.unshift(q);else R.push(q);}});
    // bout isolé de moins de 1,5 m (raccordé à rien) : pas une barrière, non tracé (même seuil que la clôture de séparation)
    QPCS=[];for(const p of PCS){let l=0;for(let i=1;i<p.R.length;i++)l+=Math.hypot(p.R[i][0]-p.R[i-1][0],p.R[i][1]-p.R[i-1][1]);if(p.lie||l>=1.5){QPCS.push(p);emit0(p.R,p.Pa,p.Pp,p.every);}}};
  // clôture entre deux allées collées (propriétaire, 2026-11-16) : main courante sur poteaux, tracée à mi-distance des axes ; hors allées souterraines (COVD.ug), paliers, escaliers, travées
  {const runs=[];let r=null;for(let i=0;i<S.length;i++){const q=S[i];if(!q.mid||q.ug!==q.bo.ug||blocked(q.mid[0],q.mid[1],q.ug)){r=null;continue;}const m=[q.mid[0],q.mid[1],q];const pr=S[i-1];
      if(r&&pr&&pr.mid&&pr.pi===q.pi&&pr.ug===q.ug&&Math.hypot(pr.mid[0]-q.mid[0],pr.mid[1]-q.mid[1])<1.2){r.push(m);r.q.push(q);}else{runs.push(r=[m]);r.q=[q];}}
    for(const R of runs){if(R.length<4)continue;
      const ext=[[R.q[0],R[0],R[1],-1]];if(R.q[0].pi!==R.q[0].bo.pi)ext.push([R.q[R.q.length-1],R[R.length-1],R[R.length-2],1]);
      for(const [q,m0,m1,dir] of ext){const E=qrailEnd(S,q,m0,m1,dir,blocked);if(E.length){if(dir<0)R.unshift(...E.reverse());else R.push(...E);}}
      if(R.q[0].ug){emit(R,QUG,QUGP,4,true);R.ug=1;R.forEach(m=>{m.ug=1;});}else emit(R,QRAIL,QRAILP,4);QMIDS.push(...R);QRUNS.push(R);}} // tronçons de moins de 1,5 m ignorés (pas de bout de main courante isolé)
  // une seule clôture entre deux allées collées : la main courante de délimitation (QSIDE, zones piétonnes et gare) du côté de la clôture de séparation n'est pas dessinée
  for(const q of S)for(const e of [1,-1])if(QMIDS.some(m=>{if(!!m.ug!==!!q.ug)return false;const dx=m[0]-q.x,dz=m[1]-q.z;return Math.abs(dx)<1.6&&Math.abs(dz)<1.6&&Math.abs(dx*q.tx+dz*q.tz)<.4&&(-q.tz*dx+q.tx*dz)*e>0&&Math.hypot(dx,dz)<1.6;}))(q.nf||(q.nf={}))[e]=1;
  // garde-corps partagé avec la jambe voisine : décidé pour les DEUX jambes à la fois (avant : l'une comptait sur l'autre, qui ne le traçait pas : trou). Milieu dans une troisième allée (coin d'un lacet
  // très court), ou côte à côte sur moins de 1,5 m sans se recouvrir (simple décrochement) : chacune garde le sien
  const PT={1:[],[-1]:[]};{const seul=(q,p)=>p.ad>q.w/2+p.g.h+.15;for(const e of [1,-1]){const T=PT[e];S.forEach((q,i)=>{let p=partner(q,-q.tz*e,q.tx*e);if(p&&inAlley(q.x-q.tz*e*p.ad/2,q.z+q.tx*e*p.ad/2,q,p.g))p=null;T[i]=p;});
      for(let i=0;i<S.length;i++){if(!T[i])continue;let j=i,l=0;while(j+1<S.length&&T[j+1]&&S[j+1].pi===S[i].pi){l+=Math.hypot(S[j+1].x-S[j].x,S[j+1].z-S[j].z);j++;}if(l<1.5)for(let k=i;k<=j;k++)if(seul(S[k],T[k]))T[k]=null;i=j;}}
    for(const e of [1,-1])S.forEach((q,i)=>{const p=PT[e][i];if(!p||!seul(q,p))return;const g=p.g,o=Math.hypot(g.a.x-q.x,g.a.z-q.z)<Math.hypot(g.b.x-q.x,g.b.z-q.z)?g.a:g.b,f=(-o.tz*-q.tz+o.tx*q.tx)*e<0?1:-1;if(!PT[f][o.k])PT[e][i]=null;});}
  // délimitation des deux côtés (1 : zones piétonnes ; 2 : sur le plancher de la gare, dessinée après lui)
  for(const [k,Pa,Pp] of [[1,QSIDE,QSIDEP],[2,QSIDE2,QSIDEP2],[3,QUG,QUGP],[4,QSIDE0,QSIDEP0]])for(const e of [1,-1]){let R=null,mode=0;const out=()=>{if(R&&R.length>1)emit(R,Pa,Pp,3,k===3);R=null;};
    for(let i=0;i<S.length;i++){const q=S[i],nx=-q.tz*e,nz=q.tx*e; // k = 3 : allées souterraines (zone piétonne ou gare), tracées dans QUG ; k = 4 : reste de la file (hors zone piétonne et gare), même garde-corps, dessiné en métal seulement (QSIDE0, issue #45)
      if((k===3?!q.ug||!q.side:k===4?q.ug||q.side||q.cv:q.ug||q.side!==k||q.cv)||q.nf&&q.nf[e]||R&&(S[i-1].pi!==q.pi||S[i-1].ug!==q.ug)){out();continue;}
      // angle du chemin : le garde-corps passe par le coin des deux bords (onglet) ; demi-tour : deux coins (carré), le garde-corps ne coupe plus le virage
      const o=S[i+1],co=o&&o.pi===q.pi?o.tx*q.tx+o.tz*q.tz:1,ext=o&&(nx*o.tx+nz*o.tz)<0;
      let d=q.w/2+.05,x=q.x+nx*d,z=q.z+nz*d,md=1,p=PT[e][i],x2=null,z2=0;
      if(p){if(q.k<p.k){d=p.ad/2;x=q.x+nx*d;z=q.z+nz*d;md=2;}else md=0;} // jambe parallèle voisine : garde-corps partagé, dessiné par l'allée la première dans la file
      else{if(co<.98){const n2x=-o.tz*e,n2z=o.tx*e;if(co>-.3){x=q.x+(nx+n2x)/(1+co)*d;z=q.z+(nz+n2z)/(1+co)*d;}
          else if(ext){x+=q.tx*d;z+=q.tz*d;x2=q.x+(n2x-o.tx)*d;z2=q.z+(n2z-o.tz)*d;}}
        if(inAlley(x,z,q)){if(!R)continue;R.att=1;continue;}} // dans une autre allée (coin intérieur, jonction) : pas de point ; le tracé reprend après le coin s'il ne traverse aucune allée (libre), sinon c'est un passage
      if(!md||blocked(x,z,q.ug)){out();continue;}
      if(R&&(R.att||md!==mode)){const a=R[R.length-1];if(Math.hypot(a[0]-x,a[1]-z)>QR_JOIN+q.w||!libre(a,[x,z],q.ug))out();else R.att=0;}
      mode=md;(R||(R=[])).push([x,z,q]);if(x2!=null)R.push([x2,z2,q]);}
    out();}
  joindre();}
buildRails();
/* File redessinée à chaud (éditeur, GAME.queueEntry : engine/noyau/applique.js) : axe, largeurs dessinées (QWP, QWS), garde-corps et clôtures (buildRails) recalculés depuis SEGS et QS.link,
   comme au chargement. Restent ceux du chargement (rechargement complet pour les mettre à jour) : allées du décor coupées le long de la file, abris, largeur des passerelles et couloirs couverts. */
function reFile(){FIGE_GEN++;queueAllP=new Path2D;for(const sg of SEGS)sg.P.forEach((p,i)=>i?queueAllP.lineTo(p[0],p[1]):queueAllP.moveTo(p[0],p[1]));
  (QS.link||[]).concat([ENTRY0]).forEach((p,i)=>i?queueAllP.lineTo(p[0],p[1]):queueAllP.moveTo(p[0],p[1]));
  QSIDE=new Path2D;QSIDEP=[];QSIDE0=new Path2D;QSIDEP0=[];QSIDE2=new Path2D;QSIDEP2=[];QRAIL=new Path2D;QRAILP=[];QUG=new Path2D;QUGP=[];QMIDS.length=0;QRUNS.length=0;
  QWP=qwpCalc();buildRails();}
function drawMouths(st){if(!MOUTHS.length||hideA<=.5)return;ctx.save();ctx.globalAlpha=Math.min(1,(hideA-.5)*2);ctx.lineCap='butt';
  for(const m of MOUTHS){if(!!m.inSt!==!!st)continue;const gr=ctx.createLinearGradient(m.g[0],m.g[1],m.g[2],m.g[3]);gr.addColorStop(0,'#141311');gr.addColorStop(.35,'#3a362f');gr.addColorStop(1,'#8a8275'); // trémie : sombre en bas
    ctx.strokeStyle='#2e2a24';ctx.lineWidth=m.w+.3;ctx.stroke(m.base); // murs de la trémie
    ctx.strokeStyle=gr;ctx.lineWidth=m.w-.1;ctx.stroke(m.base);
    if(cam.s>3){lw(.07,.4);for(const t of m.tr){const c=Math.round(40+150*t[4]);ctx.strokeStyle=`rgb(${c},${c-4},${c-12})`;ctx.beginPath();ctx.moveTo(t[0],t[1]);ctx.lineTo(t[2],t[3]);ctx.stroke();}} // nez de marche, clairs en haut
    ctx.strokeStyle='#3f434a';lw(.08,.6);ctx.stroke(m.rl);ctx.stroke(m.rr);ctx.beginPath();ctx.moveTo(m.foot[0],m.foot[1]);ctx.lineTo(m.foot[2],m.foot[3]);ctx.stroke(); // garde-corps : côtés et bas
    ctx.strokeStyle='rgba(220,224,228,.4)';lw(.03,.3);ctx.stroke(m.rl);ctx.stroke(m.rr);}
  ctx.restore();}
function drawLands(s){if(!LANDS.length)return;ctx.fillStyle=LK.pf;for(const L of LANDS){ctx.beginPath();L.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fill();
    if(s>4&&LK.prow){ctx.save();ctx.globalAlpha=.16;ctx.fillStyle=TEX.rows;ctx.fill();ctx.restore();}ctx.strokeStyle='#3f434a';lw(.1,.6);ctx.beginPath();ctx.moveTo(L[1][0],L[1][1]);ctx.lineTo(L[2][0],L[2][1]);ctx.moveTo(L[0][0],L[0][1]);ctx.lineTo(L[1][0],L[1][1]);ctx.stroke();ctx.fillStyle='#b59c78';}} // garde-corps : côté extérieur et bout
const stH=o=>{if(o.cvi===undefined){const m=o.p[Math.floor(o.p.length/2)],m2=o.p[Math.max(0,Math.floor(o.p.length/2)-1)],x=(m[0]+m2[0])/2,z=(m[1]+m2[1])/2;o.cvi=COV.findIndex(P=>dPl(x,z,P)<.3);}return o.cvi<0?hideA:covH(COVD[o.cvi]);}; // escalier couvert : facteur du couloir qui le porte
function drawSteps(st){ // même teinte et même bordure que le chemin prolongé (file : pierre ; allée : sable), bouts coupés droit (jonction continue)
  ctx.lineCap='butt';
  if(!st)for(const L of LANDG){if(L.o.cv&&!L.o.mouth&&stH(L.o)>.5)continue;const P=L.p;ctx.beginPath();P.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath(); // paliers (hors gare)
    ctx.fillStyle=L.q?LK.q:TEX.sand;ctx.fill();ctx.strokeStyle='rgba(60,50,35,.45)';lw(.07,.5);ctx.stroke();}
  for(const o of STEPD){if(o.o.rkU||!!o.inSt!==!!st||o.cv&&stH(o.o)>.5)continue;drawStep(o);} // escalier couvert : seulement gare masquée (sous un simple toit effaçable : dès que le toit s'efface, issue #21) ; o.o.rkU : dessiné à son rang (drawQup)
}
function drawStep(o){ctx.lineCap='butt';
    ctx.strokeStyle=o.q?LK.rail.edge:'#a89a78';ctx.lineWidth=o.w+.3;ctx.stroke(o.base);
    ctx.strokeStyle='#3f434a';ctx.lineWidth=o.w+.04;ctx.stroke(o.base); // garde-corps des deux côtés (bande tracée avec le chemin : pas de croisement dans les virages serrés)
    ctx.strokeStyle=o.q?LK.q:TEX.sand;ctx.lineWidth=o.w-.14;ctx.stroke(o.base);
    ctx.strokeStyle='rgba(0,0,0,.06)';ctx.stroke(o.base);
    if(cam.s>3){lw(.07,.4);for(const t of o.tr){const c=Math.round(110+70*t[4]);ctx.strokeStyle=`rgb(${c},${c-4},${c-12})`;ctx.beginPath();ctx.moveTo(t[0],t[1]);ctx.lineTo(t[2],t[3]);ctx.stroke();}} // nez de marche, plus clairs vers le haut
}
function person(x,z,ci,ph,mv,helmet,hd){ // hd : orientation des épaules (visiteurs de la file face à leur marche, engine/queue.js qPlace), sinon ph
  if(cam.s<4.2){ctx.fillStyle=PAL[ci];const k=Math.max(.45,1.2/cam.s);ctx.fillRect(x-k/2,z-k/2,k,k);return;}
  const a=(hd!=null?hd:ph)+(mv?Math.sin(clock*7+ph)*.3:0);
  ctx.fillStyle='rgba(0,0,0,.24)';ctx.beginPath();ctx.ellipse(x+.3,z+.24,.27,.19,a,0,7);ctx.fill();
  ctx.fillStyle=PAL[ci];ctx.beginPath();ctx.ellipse(x,z,.27,.17,a,0,7);ctx.fill();
  ctx.fillStyle=helmet||HAIR[(ph*7|0)%HAIR.length];ctx.beginPath();ctx.arc(x,z,.115,0,7);ctx.fill();
}
const API={lw,person,TEX}; // outils passés aux fonctions de dessin propres à chaque attraction (SITE.draw)
// Sol des quais (propriétaire, 2026-11-16, lot 5, toutes les attractions) : béton clair mat, pour bien voir visiteurs, opérateurs et portillons ; SITE.platCol pour changer.
const PLAT_COL=SITE.platCol||'#d6d1c6';
// Apparence de la file et des quais réglée dans l'éditeur (issue #45, docs/ARCHITECTURE.md D11) : GAME.look = {queue:{col, tex}, plat:{col, tex}, rail, gate}, chaque clé
// facultative ; priorité GAME > SITE (SITE.platCol) > défaut du moteur ; sans GAME.look, rendu strictement identique (TEX.stone, PLAT_COL, garde-corps métal, portillons
// vert / rouge). Relu à chaque image (drawWorld, look()) : l'éditeur l'applique à chaud. Textures générées ici (aucun fichier image), couleurs sourdes ESTIMÉES (pas relevées) :
// concrete béton, asphalt asphalte, sand sable stabilisé, pavers pavés (25 x 12,5 cm, appareil en quinconce), deck platelage bois (lames de 15 cm). Sol de la file : motif
// dans les axes du plan ; sol des quais : motif tourné dans l'axe de la gare (lames de platelage et joints de béton en travers de la voie). Quai avec une couleur et sans
// texture : béton lissé comme aujourd'hui (rayures TEX.rows), dans cette couleur. rail : matériau des garde-corps et clôtures de file (metal = actuel ; wood main courante et
// poteaux en bois ; stone muret de pierre avec chaperon clair, piliers), vantaux des barrières pivotantes GAME.barriers assortis (pierre : vantail en fer sombre entre piliers
// de pierre). gate : couleur des vantaux des portillons du quai (et de leur clôture fixe sur la ligne des portillons) ; leur état reste lisible (angle d'ouverture, voyant
// vert / rouge sur le poteau-pivot).
const FLOOR_DEF={concrete:'#bdb8ad',asphalt:'#6f7175',sand:'#c6b48f',pavers:'#8f8577',deck:'#8a6c4c'},FLOOR_PX=32,FLOOR_N=256; // 32 px par m, motif de 8 m
const QEDGE_OMBRE='rgba(20,20,18,.32)'; // bordure de file sous un garde-corps métal : ombre discrète sur le sol de l'allée (ESTIMÉ)
const RAILM={metal:{c:'#4a4f56',k:1,hi:'rgba(205,210,214,.5)',hk:1,post:'#2f3338',pk:1,edge:'#56575a',ew:.3,lf:'#4f555c',lfh:'#aeb5bd',lfp:'#23262b',lpk:1},
  wood:{c:'#6a5136',k:1.15,hi:'rgba(196,166,124,.45)',hk:1.2,post:'#3f2f1f',pk:1.2,edge:'#54402a',ew:.34,lf:'#6a5136',lfh:'rgba(196,166,124,.6)',lfp:'#3f2f1f',lpk:1.1},
  stone:{c:'#8d877b',k:1.9,hi:'rgba(214,208,196,.7)',hk:2.2,post:'#777166',pk:1.6,edge:'#7a7468',ew:.45,lf:'#3a3d40',lfh:'#6d7277',lfp:'#8d877b',lpk:1.6}}; // largeurs ESTIMÉES (muret ≈ 30 cm)
const FLOORC={};
function floorTex(kind,col,rot,joints){const key=kind+col+rot+(joints?1:0);if(FLOORC[key])return FLOORC[key];
  const n=FLOOR_N,P=FLOOR_PX,c=motif('sol|'+kind+col+(joints?1:0),c=>{let sd=7;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;c.width=c.height=n;const x=c.getContext('2d');
  const [R,Gc,B]=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16)),sh=k=>`rgb(${clamp(R+k,0,255)|0},${clamp(Gc+k,0,255)|0},${clamp(B+k*.9,0,255)|0})`;
  x.fillStyle=kind==='pavers'?sh(-38):kind==='deck'?sh(-55):col;x.fillRect(0,0,n,n); // joints plus sombres (pavés, lames)
  const blobs=(cnt,r0,r1,k,a)=>{for(let i=0;i<cnt;i++){const px=r()*n,pz=r()*n,rr=r0+r()*(r1-r0);x.fillStyle=k>0?`rgba(255,250,235,${a})`:`rgba(30,26,20,${a})`;for(const ox of [-n,0,n])for(const oz of [-n,0,n]){x.beginPath();x.ellipse(px+ox,pz+oz,rr,rr*(.5+r()*.5),r()*3,0,7);x.fill();}}};
  if(kind==='pavers'){const w=P/4,h=P/8;for(let j=0;j<n/h;j++)for(let i=-1;i<n/w;i++){const o=(j%2)*w/2;x.fillStyle=sh((r()-.5)*22);x.fillRect(i*w+o+.5,j*h+.5,w-1,h-1);}}
  else if(kind==='deck'){const h=P*.15;let j=0;for(let y=0;y<n;y+=n/Math.round(n/h),j++){const hh=n/Math.round(n/h),L=P*(2+r()*2),o=r()*L;for(let xx=-o;xx<n;xx+=L){x.fillStyle=sh((r()-.5)*26);x.fillRect(xx+.5,y+.5,L-1,hh-1.2);
      x.strokeStyle='rgba(40,28,16,.18)';x.lineWidth=.6;for(let g=0;g<3;g++){const gy=y+1+r()*(hh-2.5);x.beginPath();x.moveTo(xx+1,gy);x.lineTo(xx+L-1,gy+(r()-.5));x.stroke();}}}}
  else if(kind==='sand'){blobs(60,3,14,-1,.08);blobs(50,3,12,1,.1);for(let i=0;i<500;i++){x.fillStyle=r()<.5?'rgba(80,66,44,.35)':'rgba(240,232,210,.4)';x.fillRect(r()*n,r()*n,1,1);}}
  else if(kind==='asphalt'){blobs(30,6,20,-1,.06);for(let i=0;i<2600;i++){x.fillStyle=r()<.6?'rgba(30,30,32,.35)':'rgba(190,190,186,.3)';x.fillRect(r()*n,r()*n,1,1);}}
  else{blobs(40,4,16,-1,.06);blobs(30,4,14,1,.07);for(let i=0;i<700;i++){x.fillStyle=r()<.5?'rgba(60,56,48,.18)':'rgba(250,248,240,.22)';x.fillRect(r()*n,r()*n,1,1);}
    if(joints){x.strokeStyle='rgba(60,56,48,.35)';x.lineWidth=1;x.beginPath();for(let v=0;v<n;v+=P*2){x.moveTo(v+.5,0);x.lineTo(v+.5,n);}x.moveTo(0,.5);x.lineTo(n,.5);x.stroke();}} // joints de dalles tous les 2 m (quai)
  const d=x.getImageData(0,0,n,n),a=d.data;for(let i=0;i<a.length;i+=4){const k=(r()-.5)*8;a[i]+=k;a[i+1]+=k;a[i+2]+=k*.8;}x.putImageData(d,0,0);}); // canevas : cache de page (carte.js motif), la rotation n'est que celle du motif
  const p=ctx.createPattern(c,'repeat');p.setTransform(new DOMMatrix().rotate(rot).scale(1/P));return FLOORC[key]=p;}
const hexC=c=>typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c)?c.toLowerCase():null;
const PLAT_ROT=fournit('angleQuai',0); // lames et joints du quai en travers de la voie
// Valeurs OSM par défaut de GAME.look (issue #46, D12) : OSM.attrs (editor/import-osm.js) -> OSML ; priorité GAME > OSM > SITE > défaut ; sans attrs, OSML est vide et rien ne change.
// Valeur dominante par longueur (queue : plusieurs chemins). surface : concrete, asphalt, compacted|fine_gravel -> sand, paving_stones|sett -> pavers, wood -> deck ; material des garde-corps : metal|steel|iron,
// wood, stone|brick|concrete (barrier=wall sans material : pierre) ; roof:colour du bâtiment de la gare ; colour des chemins de file (queue) et du polygone de sol du quai (plat). Béton OSM d'une allée : l'origine du moteur
// (TEX.stone) reste dessinée, la texture générée n'est prise que si GAME la demande (look()).
const texOf=v=>{const e=surfOf(v);return e&&e.tex||null;},OSM_RAIL={metal:'metal',steel:'metal',iron:'metal',wood:'wood',stone:'stone',brick:'stone',concrete:'stone'};
const OSML=(()=>{const A=typeof OSM!=='undefined'&&Array.isArray(OSM.attrs)?OSM.attrs:[],o={};
  const dom=(role,f)=>{const m={};for(const a of A)if(a&&a.role===role&&a.t){const v=f(a);if(v)m[v]=(m[v]||0)+(a.l||1);}let b=null,n=0;for(const k in m)if(m[k]>n){b=k;n=m[k];}return b;};
  {let v=dom('plat',a=>texOf(a.t.surface));if(v)(o.plat=o.plat||{}).tex=v;v=dom('plat',a=>a.h&&a.h.colour);if(v)(o.plat=o.plat||{}).col=v;}
  {const m={},n={};for(const a of QWAYS)if(a.q){const t=texOf(a.t.surface),c=colOf(a.t.colour);if(t)m[t]=(m[t]||0)+(a.l||1);if(c)n[c]=(n[c]||0)+(a.l||1);} // sol de la file : valeur dominante (longueur) des tags de SES chemins
    const best=M=>Object.keys(M).sort((x,y)=>M[y]-M[x])[0];if(best(m))(o.queue=o.queue||{}).tex=best(m);if(best(n))(o.queue=o.queue||{}).col=best(n);}
  let v=dom('rail',a=>OSM_RAIL[a.t.material]||(a.t.barrier==='wall'&&!a.t.material?'stone':null));if(v)o.rail=v;
  v=dom('roof',a=>a.h&&a.h['roof:colour']);if(v)o.roof=v;
  for(const a of QWAYS)if(a.q||!LY.road.some(p=>p.id===a.id)){const w={},t=texOf(a.t.surface),c=colOf(a.t.colour);if(t)w.tex=t;if(c)w.col=c;if(w.tex||w.col)(o.ways=o.ways||{})[a.id]=w;} // surface / colour de CHAQUE allée et chemin de file, lus dans SES tags (issue #45) ; routes (LY.road) : teinte par type et surface (voieStyle), corrigées seulement par GAME
  return o;})();
function mkLook(L){const q=L.queue&&typeof L.queue==='object'?L.queue:{},p=L.plat&&typeof L.plat==='object'?L.plat:{};
  const qt=FLOOR_DEF[q.tex]?q.tex:null,qc=hexC(q.col),pt=FLOOR_DEF[p.tex]?p.tex:null,pc=hexC(p.col);
  const qw={};for(const id in L.ways||{}){const w=L.ways[id]||{},t=FLOOR_DEF[w.tex]?w.tex:null,c=hexC(w.col);qw[id]=t||c?floorTex(t||'concrete',c||FLOOR_DEF[t||'concrete'],0,false):TEX.stone;} // sol par chemin OSM : texture / couleur déjà fusionnées avec les réglages globaux (look) ; ni l'une ni l'autre : béton d'origine
  return {qw,q:qt||qc?floorTex(qt||'concrete',qc||FLOOR_DEF[qt||'concrete'],0,false):TEX.stone,
    pf:pt?floorTex(pt,pc||FLOOR_DEF[pt],PLAT_ROT,true):pc||PLAT_COL,prow:!pt,rail:RAILM[L.rail]||RAILM.metal,gate:hexC(L.gate),roof:hexC(L.roof)};}
let LKs=null,LK=null;
function look(){const G_=GM.look&&typeof GM.look==='object'&&!Array.isArray(GM.look)?GM.look:{},L=Object.assign({},OSML,G_,{queue:Object.assign({},OSML.queue,G_.queue),plat:Object.assign({},OSML.plat,G_.plat)});
  if(L.queue.tex==='concrete'&&!L.queue.col&&!(G_.queue&&G_.queue.tex))delete L.queue.tex; // béton lu dans OSM = origine du moteur (TEX.stone)
  // Sol par chemin de file (GAME.look.ways[id] = {tex, col}) : priorité GAME du chemin > GAME des allées > OSM du chemin (surface / colour) > OSM dominant > origine du moteur
  const gw=G_.ways&&typeof G_.ways==='object'&&!Array.isArray(G_.ways)?G_.ways:{},ow=OSML.ways||{};L.ways={};
  for(const id of new Set(Object.keys(ow).concat(Object.keys(gw)))){const o=ow[id]||{},g=gw[id]||{},gq=QIDS.has(id)&&G_.queue||{}; // réglage global de la file : seulement ses chemins
    const tex=g.tex||gq.tex||o.tex,col=g.col||gq.col||o.col,fromGame=!!(g.tex||gq.tex);
    if(!tex&&!col)continue;L.ways[id]=tex==='concrete'&&!col&&!fromGame?{}:{tex,col};} // béton lu dans OSM : origine du moteur
  const k=JSON.stringify(L);if(k!==LKs){LKs=k;LK=mkLook(L);FIGE_GEN++;}return LK;}
look();
// Garde-corps de file (propriétaire, 23/11, issue #45) : même dessin que le vantail de la barrière d'entrée de file (leaf) : barre large à main courante claire, ombre portée
// décalée, poteaux carrés (tous les ≈ 1,2 m, PP) ; matériau de GAME.look.rail (largeurs ESTIMÉES, pas relevées). mn : largeur minimale (px), sh : ombre portée.
function railDraw(P,PP,mn,sh,m0){const m=m0||LK.rail;
  if(sh){ctx.strokeStyle='rgba(0,0,0,.28)';lw(.16*m.k,mn);ctx.save();ctx.translate(.18,.14);ctx.stroke(P);ctx.restore();}
  ctx.strokeStyle=m.c;lw(.16*m.k,mn);ctx.stroke(P);ctx.strokeStyle=m.hi;lw(.06*m.hk,.5);ctx.stroke(P);
  if(cam.s>6){ctx.fillStyle=m.post;const r=.1*m.pk;for(const q of PP)ctx.fillRect(q[0]-r,q[1]-r,2*r,2*r);}}
// Salle de contrôle (poste de conduite, pupitre) : GAME.controlRooms=[{id, x, z, angle (degrés), w, d (m), main}] (éditeur, docs/ARCHITECTURE.md D3) ; une seule salle par
// attraction pour l'instant (propriétaire, lot 1) : la salle main (sinon la première) porte le pupitre ; liste vide = aucune salle (ni opérateur au pupitre, ni gyrophare,
// ni étiquette). Sans GAME.controlRooms : repli sur SITE.booth=[x, z, angle (rad), échelle] (pupitre de 3,75 x 1,7 m à l'échelle 1, ESTIMÉ). Gyrophare et étiquette :
// SITE.beacon / SITE.boothLabel ramenés au repère de la salle (ils la suivent quand elle bouge), sinon posés sur la salle. Réglables dans GAME.controlRooms[i] : beacon et label = [x, z] en m dans le repère de la salle (centre, x le long de w, z le long de d, vitre vers +z), priorité GAME > SITE > défaut.
const BOOTH_W=3.75,BOOTH_D=1.7;
const B0=SITE.booth?(()=>{const B=SITE.booth,sc=B[3]||1,c=Math.cos(B[2]),sn=Math.sin(B[2]),loc=q=>q?[(q[0]-B[0])*c+(q[1]-B[1])*sn,-(q[0]-B[0])*sn+(q[1]-B[1])*c]:null;
  return {room:{id:'poste',x:B[0],z:B[1],angle:B[2]*180/Math.PI,w:BOOTH_W*sc,d:BOOTH_D*sc,main:true},bl:loc(SITE.beacon),ll:loc(SITE.boothLabel)};})():null;
// Salle lue dans OSM (issue #33, propriétaire 20/11) : bâtiment nommé « Salle de contrôle » / « control room » (editor/import-osm.js, OSM.ctl : rectangle d'aire
// minimale, vitre tournée vers la voie) = position par défaut, avant SITE.booth ; GAME.controlRooms (éditeur) reste prioritaire. defRoom() : salle par défaut (éditeur).
const OSM_ROOM=Array.isArray(OSM.ctl)&&OSM.ctl.length?{id:'poste',x:OSM.ctl[0].x,z:OSM.ctl[0].z,angle:OSM.ctl[0].angle,w:OSM.ctl[0].w,d:OSM.ctl[0].d,main:true}:null;
function defRoom(){return OSM_ROOM||(B0?B0.room:null);}
function ctlRooms(){const D=defRoom(),R=Array.isArray(GM.controlRooms)?GM.controlRooms:D?[D]:[];return R.filter(r=>r&&[r.x,r.z,r.angle,r.w,r.d].every(v=>typeof v==='number'&&isFinite(v)));}
function mainRoom(){const R=ctlRooms();return R.find(r=>r.main)||R[0]||null;}
const roomPt=(r,l)=>{const t=r.angle*Math.PI/180;return [r.x+l[0]*Math.cos(t)-l[1]*Math.sin(t),r.z+l[0]*Math.sin(t)+l[1]*Math.cos(t)];};
function beaconAt(){const r=mainRoom();if(!r)return null;const l=Array.isArray(r.beacon)?r.beacon:B0&&B0.bl?B0.bl:[r.w/2-.35,-r.d/2+.3];return roomPt(r,[clamp(l[0],-r.w/2-.5,r.w/2+.5),clamp(l[1],-r.d/2-.5,r.d/2+.5)]);}
function boothLabelAt(){const r=mainRoom();if(!r)return null;if(Array.isArray(r.label))return roomPt(r,r.label);if(B0&&B0.ll)return roomPt(r,B0.ll);return [r.x,r.z-Math.max(r.w,r.d)/2-2.2];}
function roomPos(){const r=mainRoom();if(!r)return null;const t=r.angle*Math.PI/180,c=Math.cos(t),sn=Math.sin(t),loc=q=>q?[+((q[0]-r.x)*c+(q[1]-r.z)*sn).toFixed(2),+(-(q[0]-r.x)*sn+(q[1]-r.z)*c).toFixed(2)]:null;
  return {beacon:loc(beaconAt()),label:loc(boothLabelAt()),game:{beacon:Array.isArray(r.beacon),label:Array.isArray(r.label)}};} // éditeur : positions effectives dans le repère de la salle
function drawBooth(s){for(const r of ctlRooms()){const sx=r.w/BOOTH_W,sz=r.d/BOOTH_D,t=r.angle*Math.PI/180;ctx.save();ctx.translate(r.x,r.z);ctx.rotate(t);ctx.scale(sx,sz); // vitre (côté +z local) tournée vers la voie
  ctx.fillStyle='#3a434f';ctx.fillRect(-1.875,-.85,3.75,1.7);ctx.fillStyle='#8fd0e8';ctx.fillRect(-1.72,.62,3.45,.2);
  if(r===mainRoom()){ctx.fillStyle='#20262e';ctx.fillRect(-1.37,.15,2.7,.42);
    if(s>6)[['#4cc38a',-.97],['#f2c14e',-.37],['#4f8cff',.23],['#e5484d',.88]].forEach(([c,x])=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,.36,.1,0,7);ctx.fill();});}
  ctx.restore();
  if(s>6&&r===mainRoom())person(r.x+Math.sin(t)*.32*sz,r.z-Math.cos(t)*.32*sz,3,1.2,false,'#1d2b4f');}
}
function leaf(g,t){if(g.off)return; // vantail métallique : pivot h en bordure, extrémité en a (t=1) ou en b (t=0) ; g.off : barrière supprimée par l'éditeur (GAME.barriers)
  const ta=Math.atan2(g.a[1]-g.h[1],g.a[0]-g.h[0]),tb=Math.atan2(g.b[1]-g.h[1],g.b[0]-g.h[0]);let d=ta-tb;d=Math.atan2(Math.sin(d),Math.cos(d));
  const th=tb+d*t,len=lerp(Math.hypot(g.b[0]-g.h[0],g.b[1]-g.h[1]),Math.hypot(g.a[0]-g.h[0],g.a[1]-g.h[1]),t),ex=g.h[0]+Math.cos(th)*len,ez=g.h[1]+Math.sin(th)*len;
  ctx.strokeStyle='rgba(0,0,0,.28)';lw(.2,1);ctx.beginPath();ctx.moveTo(g.h[0]+.22,g.h[1]+.17);ctx.lineTo(ex+.22,ez+.17);ctx.stroke();
  const m=LK.rail; // matériau assorti aux garde-corps (GAME.look.rail, issue #45)
  ctx.strokeStyle=m.lf;lw(.2,1.4);ctx.beginPath();ctx.moveTo(g.h[0],g.h[1]);ctx.lineTo(ex,ez);ctx.stroke();
  ctx.strokeStyle=m.lfh;lw(.07,.5);ctx.beginPath();ctx.moveTo(g.h[0],g.h[1]);ctx.lineTo(ex,ez);ctx.stroke();
  ctx.fillStyle=m.lfp;for(const [q,r0] of [[g.h,.2],[g.a,.13],[g.b,.13]]){const r=r0*m.lpk;ctx.fillRect(q[0]-r,q[1]-r,2*r,2*r);}
}
function drawQSide(P,PP){if(!PP.length)return;railDraw(P,PP,1,1);}
// Pans d'un toit OSM (roofGeom) : chaque pan éclairé selon sa normale et sa pente (lumière du nord-ouest, comme les arêtes des toits plats), faîtage et arêtiers clairs
const ROOF_L=[-.8,-.6];
function drawPans(g,a){ctx.globalAlpha=a;for(const p of g.pans){if(!p.fs){const k=(p.n[0]*ROOF_L[0]+p.n[1]*ROOF_L[1])*Math.sin(p.sl)*2.2;p.fs=k>0?`rgba(255,255,255,${Math.min(.24,k*.3)})`:`rgba(0,0,0,${Math.min(.3,-k*.36)})`;}
    ctx.fillStyle=p.fs;ctx.beginPath();p.P.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fill();}
  if(g.lines.length){ctx.strokeStyle='rgba(255,250,235,.3)';lw(.14,.6);ctx.beginPath();for(const l of g.lines){ctx.moveTo(l[0][0],l[0][1]);ctx.lineTo(l[1][0],l[1][1]);}ctx.stroke();}} // faîtage, arêtiers et ruptures de pente (g.lines)
// Tranchée OSM (man_made=excavation fermé, issue #68) : une ouverture dans les surfaces au sol (eau, pelouses, sable) qu'elle perce ; voie, chemins, passerelles
// et couvertures, de niveau supérieur, restent dessus. Fond en béton (material=concrete|cement) sinon en terre, ombre portée des murs vers l'intérieur, chaperon clair.
function drawExc(){for(const e of LY.exc){const be=/^(concrete|cement|reinforced_concrete)$/.test(e.m||'');
  ctx.fillStyle=be?TEX.stone:TEX.dirt;ctx.fill(e.p);ctx.save();ctx.clip(e.p);ctx.fillStyle='rgba(30,30,28,.28)';ctx.fill(e.p);
  ctx.strokeStyle='rgba(16,16,14,.32)';lw(2.4,3);ctx.stroke(e.p);ctx.translate(.5,.4);ctx.strokeStyle='rgba(16,16,14,.22)';lw(2.4,3);ctx.stroke(e.p);ctx.restore();
  ctx.strokeStyle=be?'#c9c5ba':'#9c8d70';lw(.35,1);ctx.stroke(e.p);}}
// Structure OSM (man_made=structure fermé, issue #68 ; propriétaire 27/11 : chariot, fosse du pont transbordeur, tronçon coulissant ne se calculent plus) : dessinée telle
// qu'OSM la donne, fixe ; matière material (steel|metal|iron : acier sourd ; concrete : béton ; sinon gris neutre) ; ordre par level relatif au rail (niveau 0) : <= 0 ou absent
// sous le rail (avec le sol), > 0 au-dessus de la voie et des trains (STRUCT_H : rang de tri au-dessus de toute voie, convention de dessin).
const STRUCT_H=200;
// Ordre vertical (propriétaire 1/12, Hourra : structure level=1 sous un tronçon de niveau 2) : le niveau de la structure se compare à celui de la voie sur son emprise, donné par la
// couche du type (niveauVoieSous : niveau dominant, sans niveau = 0 ; null = aucune voie). Voie de niveau > structure : structure SOUS le rail ; sinon level > 0 au-dessus, <= 0 sous. Calculé une fois.
function strAbove(o){if(o.up===undefined){const v=fournit('niveauVoieSous',null,o.pts),l=o.lv||0;o.up=!(v!=null&&v>l)&&l>0;}return o.up;}
// Charpente en profilés IPN (acier seulement) : poutres principales parallèles au grand axe du polygone (rectangle orienté d'aire minimale), entretoises transversales, cadre sur le contour.
// ESTIMÉ (aucune donnée OSM) : écartement des poutres ~2,4 m, des entretoises ~4,8 m, semelle ~0,28 m ; ajouré : aucun fond, on voit le sol, la voie et les trains entre les profilés (propriétaire 1/12). Géométrie en Path2D calculée à la première image, jamais ensuite ; 3 traits par poutre,
// lumière du nord-ouest comme les ombres du décor (SHX, SHZ) : semelle claire, âme sombre.
const IPN_SP=2.4,IPN_CR=4.8,IPN_FL=.28,IPN_MAX=60;
function ipnGeom(o,sp=IPN_SP,cr=IPN_CR,mx=IPN_MAX){const P=o.pts,n=P.length;let best=null;
  for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.01)continue;const ux=(b[0]-a[0])/d,uz=(b[1]-a[1])/d;let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(const q of P){const u=q[0]*ux+q[1]*uz,v=-q[0]*uz+q[1]*ux;if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;if(v>v1)v1=v;}
    if(!best||(u1-u0)*(v1-v0)<best.A-1e-6)best={A:(u1-u0)*(v1-v0),ux,uz,u0,u1,v0,v1};}
  if(!best)return null;let {ux,uz,u0,u1,v0,v1}=best;if(v1-v0>u1-u0){[ux,uz,u0,u1,v0,v1]=[-uz,ux,v0,v1,-u1,-u0];} // grand axe en u
  const W=v1-v0,Ln=u1-u0,nb=Math.max(1,Math.min(mx,Math.round(W/sp))),nc=Math.max(1,Math.min(mx,Math.round(Ln/cr))),W_=new Path2D,X_=new Path2D,at=(u,v)=>[u*ux-v*uz,u*uz+v*ux];
  for(let k=0;k<=nb;k++){const v=v0+W*k/nb,a=at(u0,v),b=at(u1,v);W_.moveTo(a[0],a[1]);W_.lineTo(b[0],b[1]);}
  for(let k=0;k<=nc;k++){const u=u0+Ln*k/nc,a=at(u,v0),b=at(u,v1);X_.moveTo(a[0],a[1]);X_.lineTo(b[0],b[1]);}
  return {W:W_,X:X_};}
function drawIPN(o){if(o.g===undefined)o.g=ipnGeom(o);const g=o.g;if(!g)return false;
  ctx.save();ctx.clip(o.p);ctx.save();ctx.translate(.3,.24);ctx.strokeStyle='rgba(0,0,0,.2)';lw(IPN_FL*1.3,1);ctx.stroke(g.W);ctx.stroke(g.X);ctx.restore(); // ombre portée des profilés (lumière du nord-ouest)
  ctx.strokeStyle='#565b62';lw(IPN_FL*.8,.8);ctx.stroke(g.X); // entretoises : un cran plus claires que l'âme
  ctx.strokeStyle='#44484e';lw(IPN_FL*1.25,1);ctx.stroke(g.W); // âme et ombre propre de la poutre
  ctx.save();ctx.translate(-.05,-.04);ctx.strokeStyle='#8b9097';lw(IPN_FL,.9);ctx.stroke(g.W);ctx.restore(); // semelle haute, face à la lumière
  ctx.save();ctx.translate(-.03,-.025);ctx.strokeStyle='#767b82';lw(IPN_FL*.6,.7);ctx.stroke(g.X);ctx.restore();
  ctx.restore();ctx.strokeStyle='#3b3f44';lw(IPN_FL*1.8,1.2);ctx.stroke(o.p); // cadre de contour : profilé
  ctx.save();ctx.translate(-.05,-.04);ctx.strokeStyle='#8b9097';lw(IPN_FL,.9);ctx.stroke(o.p);ctx.restore();return true;}
// Structure en bois (material=wood) : platelage vu d'en haut, lames dans le grand axe et solives transversales, teinte sourde ; lames ~0,25 m, solives ~1,2 m : ESTIMÉS (aucune donnée OSM).
function drawWood(o){if(o.gw===undefined)o.gw=ipnGeom(o,.25,1.2,300);const g=o.gw;if(!g)return false;
  ctx.fillStyle='#6b5a46';ctx.fill(o.p);ctx.save();ctx.clip(o.p);
  ctx.strokeStyle='#4f4132';lw(.04,.6);ctx.stroke(g.W);ctx.strokeStyle='#7e6a52';lw(.14,.9);ctx.stroke(g.X);
  ctx.restore();ctx.strokeStyle='#3d3226';lw(.16,1);ctx.stroke(o.p);return true;}
// Plateforme OSM (man_made=platform fermé, wall=no : aucun mur à dessiner) : plancher plein praticable vu d'en haut. material steel|metal|iron : tôle / caillebotis galvanisé gris clair sourd,
// maille ~0,5 m et cadre ; concrete : dalle de béton sourde ; wood : platelage (drawWood) ; sans material ou autre : gris neutre plat. Teintes, maille 0,5 m : ESTIMÉS (OSM ne donne que la matière). Géométrie calculée une fois (o.gp).
function drawPlancher(o){const m=o.m||'';
  if(/^wood$/.test(m)&&drawWood(o))return;
  if(/^(steel|metal|iron)$/.test(m)){if(o.gp===undefined)o.gp=ipnGeom(o,.5,.5,400);const g=o.gp;
    ctx.fillStyle='#a3a7a6';ctx.fill(o.p);if(g){ctx.save();ctx.clip(o.p);ctx.strokeStyle='rgba(70,76,78,.34)';lw(.05,.6);ctx.stroke(g.W);ctx.stroke(g.X);ctx.restore();}
    ctx.strokeStyle='#6c7274';lw(.2,1);ctx.stroke(o.p);ctx.save();ctx.translate(-.05,-.04);ctx.strokeStyle='#c3c6c4';lw(.07,.7);ctx.stroke(o.p);ctx.restore();return;}
  const be=/^(concrete|cement|reinforced_concrete)$/.test(m);
  ctx.fillStyle=be?'#9d9a92':'#8c8c88';ctx.fill(o.p);ctx.save();ctx.clip(o.p);ctx.fillStyle=TEX.rows;ctx.globalAlpha=.18;ctx.fill(o.p);ctx.restore();ctx.strokeStyle=be?'#6f6c66':'#666663';lw(.14,.7);ctx.stroke(o.p);}
function drawStruct(o){if(o.pf)return drawPlancher(o);const st=/^(steel|metal|iron)$/.test(o.m||''),be=/^(concrete|cement|reinforced_concrete)$/.test(o.m||'');
  if(st&&drawIPN(o))return;
  if(/^wood$/.test(o.m||'')&&drawWood(o))return;
  ctx.fillStyle=st?'#666b71':be?'#9d9a92':'#7d7b75';ctx.fill(o.p);ctx.save();ctx.clip(o.p);ctx.fillStyle=TEX.rows;ctx.globalAlpha=.22;ctx.fill(o.p);ctx.globalAlpha=1;
  ctx.strokeStyle='rgba(255,255,255,.12)';lw(.5,1);ctx.translate(-.2,-.15);ctx.stroke(o.p);ctx.restore();ctx.strokeStyle=st?'#3c4045':'#5e5b55';lw(.12,.6);ctx.stroke(o.p);}
function drawFloors(r){for(const b of LY.bld)if(b.fl&&b.r===r&&bldA(b)<.98){ctx.fillStyle=b.fl;ctx.fill(b.p);ctx.save();ctx.clip(b.p);ctx.globalAlpha=.2;ctx.fillStyle=TEX.rows;ctx.fill(b.p);ctx.restore();ctx.strokeStyle='rgba(45,46,44,.55)';lw(.3,.8);ctx.stroke(b.p);}} // dalle : aplat sourd, texture légère, pied de mur
const ROOF_BANDE=1; // largeur d'une bande de toit à couleurs multiples (m) : ESTIMÉE (OSM ne donne que la liste des couleurs)
function drawBld(b,s){ // toit d'un bâtiment (OSM ou SITE.buildings)
  ctx.globalAlpha=bldA(b);ctx.fillStyle=(b.st?LK.roof||b.rc||SITE.stationRoofCol:b.rc)||b.col; // toit : OSM roof:colour (b.rc) ; gare : GAME.look.roof > OSM roof:colour > SITE.stationRoofCol (issue #46)
  ctx.fill(b.p);
  ctx.save();ctx.clip(b.p);
  if(b.bd&&!(b.st&&LK.roof)){const z=b.bd,e=[-z.d[1],z.d[0]],W=ROOF_BANDE,al=ctx.globalAlpha,H=z.hw*1.01;for(let k=0,t=-z.hl;t<z.hl;t+=W,k++){ctx.fillStyle=z.cols[k%z.cols.length];ctx.globalAlpha=al;ctx.beginPath(); // bandes PERPENDICULAIRES au faîtage / grand axe (propriétaire 04/12) : elles se succèdent le long de d, chacune traverse toute la largeur
    for(const[u,v]of[[t,-H],[t,H],[t+W,H],[t+W,-H]])ctx.lineTo(z.c[0]+z.d[0]*u+e[0]*v,z.c[1]+z.d[1]*u+e[1]*v);ctx.fill();}}
  if(s>4&&!b.toile){ctx.fillStyle=TEX.rows;ctx.globalAlpha*=.35;ctx.fill(b.p);ctx.globalAlpha=bldA(b);}
  if(b.rf&&b.rf.pans.length)drawPans(b.rf,bldA(b)); // toit à pans lu dans OSM (roof:shape) : prime sur le dessin SITE.draw.stationRoof
  else if(b.st&&!b.rf&&SITE.draw&&SITE.draw.stationRoof)SITE.draw.stationRoof(ctx,b,API); // ancien dessin de jeu, seulement si OSM ne donne aucune forme
  else{ctx.lineWidth=3.4;ctx.strokeStyle='rgba(255,255,255,.2)';ctx.stroke(b.lit);ctx.strokeStyle='rgba(0,0,0,.24)';ctx.stroke(b.dark);}
  ctx.restore();ctx.strokeStyle='rgba(40,25,20,.6)';lw(.25,.8);ctx.stroke(b.p);
}
/* ══ Ordre vertical commun (propriétaire 27/11 « seul compte qui est au-dessus de qui », 1/12 « layer sert juste à savoir les positions verticales » ; docs/ref/decor.md) ══
   Rang = rangOf(lvOf(f)) (carte.js). Lignes au sol de rang > 0 (allées, canaux, routes, haies) : retirées des passes au sol et redessinées après elles, rang par rang, dans le
   même ordre de passes (UPS, e.up). Toute surface de rang > 0 (ligne ou zone) qui recouvre une voie (circuit, garage : rangMinSous du type) ou une voie voisine de rang inférieur
   entre dans la liste triée de la voie (u.it : rang, h = -1e9, au-dessus de tout ce qui est de rang inférieur, sous la voie de même rang), ses visiteurs redessinés dessus.
   Zone fermée de rang > 0 sans voie dessous (zone piétonne, pelouse, eau…) : passe d'avant, rang ignoré entre zones au sol (choix laissé au propriétaire, 1/12).
   Voies voisines (OSM.others, niveau OSM.othersLv, absent = 0) : groupées par rang ; un groupe dont le rang est inférieur à celui d'un objet trié entre dans la liste triée, sinon
   il reste dessiné après la voie et les personnes du quai (place d'avant). Calculé une fois ; sans tag, rien ne change. */
const UPC=['sol','footA','lawn','forest','dirt','asph','aire','water','canal','pier','road','foot','hedge'], // ordre des passes au sol (inchangé)
  UPD={canal:2.5,road:2.6,foot:FOOT_W/2,hedge:.65,pier:.5}; // demi-largeur d'une ligne pour le recouvrement (dessin : 5 m, 5,2 m, FOOT_W, 1,3 m)
const OTH=(OSM.others||[]).map((P,i)=>({P:P.p||P,r:rangOf(Array.isArray(OSM.othersLv)?OSM.othersLv[i]:null)})).filter(o=>!onYard(o.P));
const OTHG=[...new Set(OTH.map(o=>o.r))].sort((a,b)=>a-b).map(r=>({r,ps:OTH.filter(o=>o.r===r).map(o=>mkPath(o.P))}));
const drawOthers=ps=>{ctx.strokeStyle='#3d4148';ctx.lineWidth=1.5;for(const p of ps)ctx.stroke(p);ctx.strokeStyle='#9299a3';ctx.lineWidth=.8;for(const p of ps)ctx.stroke(p);};
const roadEdge=p=>{const w=p.vw||4.4;ctx.strokeStyle=p.vc?'rgba(70,58,42,.4)':'#6f7176';ctx.lineWidth=w+w*.15+.35;ctx.stroke(p);}, // bordure puis surface (deux passes pour que les carrefours se fondent) ; marquage après
  roadFill=p=>{const w=p.vw||4.4;ctx.strokeStyle=(p.id&&LK.qw[p.id])||p.vc||TEX.asph;ctx.lineWidth=w;ctx.stroke(p);if(p.vm)voieMarque(ctx,p,p.vm,w);};
const SURF={footA:p=>{ctx.fillStyle=TEX.sand;ctx.fill(p);},lawn:p=>{ctx.fillStyle=TEX.lawn;ctx.fill(p);},forest:f=>{ctx.fillStyle=TEX.wood;ctx.fill(f.p);},dirt:p=>{ctx.fillStyle=TEX.dirt;ctx.fill(p);},
  asph:p=>{ctx.fillStyle=TEX.asph;ctx.fill(p);},sol:p=>{ctx.fillStyle=p.sc;ctx.fill(p);},aire:p=>{ctx.fillStyle=p.sc||TEX.asph;ctx.fill(p);if(p.att)drawAtt(ctx,p);if(p.ed){ctx.strokeStyle='rgba(40,32,20,.55)';lw(.12,.8);ctx.stroke(p);}},water:p=>{ctx.strokeStyle='#b8ad8c';lw(1.6,1);ctx.fillStyle=TEX.water;ctx.stroke(p);ctx.fill(p);},canal:p=>{ctx.strokeStyle=TEX.water;ctx.lineWidth=5;ctx.stroke(p);},
  pier:p=>{ctx.fillStyle='#9a7b55';ctx.fill(p);},road:p=>{roadEdge(p);roadFill(p);},
  foot:p=>{const w=p.fw||(p.fw=footW(p.pts));ctx.lineCap='round';ctx.strokeStyle='#a89a78';ctx.lineWidth=w+.6;if(PEDOUT){ctx.save();ctx.clip(PEDOUT,'evenodd');ctx.stroke(p);ctx.restore();}else ctx.stroke(p);ctx.strokeStyle=footFill(p);ctx.lineWidth=w;ctx.stroke(p);},
  hedge:p=>{ctx.strokeStyle='#2f5a2c';ctx.lineWidth=1.3;ctx.stroke(p);}};
const UPS=(()=>{const U=[],dn=P=>{const o=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));for(let k=0;k<n;k++)o.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}if(P.length)o.push(P[P.length-1]);return o;};
  for(const c of UPC)for(const e of LY[c]){if(!(e.rk>0))continue;const P=e.pts||[],cl=e.cl&&P.length>3,d=c==='road'&&e.vw?e.vw/2:UPD[c]||0,lo=fournit('rangMinSous',null,P,cl,d),qu=c==='foot'||c==='road'?fournit('rangQuaiSous',null,P):null; // qu : chemin sur un sol de quai
    const on=Q=>dn(Q).some(q=>cl?pipXZ(P,q[0],q[1]):dPl(q[0],q[1],P)<d+.8);
    const it=lo!=null&&lo<e.rk||qu!=null&&qu<e.rk||OTH.some(o=>o.r<e.rk&&on(o.P));
    if(!it&&e.cl)continue; // zone fermée (zone piétonne, pelouse, bois, eau…) sans voie dessous : passe d'avant, rang ignoré entre surfaces au sol (choix réservé au propriétaire, journal 1/12)
    e.up=1;U.push({c,e,r:e.rk,it});}
  return U;})(),UPR=[...new Set(UPS.filter(u=>!u.it).map(u=>u.r))].sort((a,b)=>a-b);
const pplOn=(P,hw)=>{for(const v of G.queue)if(dPoly(v.x,v.z,P)<hw)person(v.x,v.z,v.ci,v.ph,v.mv,0,v.hd);for(const k of G.walkers)if(dPoly(k.x,k.z,P)<hw)person(k.x,k.z,k.ci,k.ph,true);
  for(const p of strollers)if(dPoly(p.x,p.z,P)<hw)person(p.x,p.z,p.ci,p.ph,G.speed>0);}; // visiteurs d'une allée de rang > 0 dessinée dans la liste triée
/* ── Décors en fichiers image (propriétaire 03/12 ; docs/ref/decor.md « Décors images ») : GAME.decors=[{id, src, x, z, w, h?, angle, haut, rang?}], posés dans l'éditeur.
   Image PNG transparente ou SVG (src relatif à jeu.html : img/decors/…), centrée en (x, z), w × h m (h absent : proportions de l'image), tournée de angle degrés (sens horaire
   vu du ciel), haut = hauteur de l'objet en m (ombre seulement), rang = ordre vertical commun (0 par défaut ; trié avec la voie : rang, puis haut). Relu à chaque image
   (l'éditeur modifie GAME en place). Chargement par Image() (file:// : ni fetch ni lecture de pixels). Ombre : silhouette (canal alpha) étirée du sol à `haut` dans la
   direction du soleil (SHX, SHZ, comme les bâtiments), intensité selon la météo (dry) ; rendue une fois dans un canevas, refaite si l'image change de taille ou d'angle. */
const DECOR_IMG=new Map(),DECOR_SH=new WeakMap(),DSH_PX=8; // DSH_PX : px par m du canevas d'ombre (ESTIMÉ : ombre douce, coût faible)
function decorImg(src){let i=DECOR_IMG.get(src);if(!i){i=new Image();i.onload=()=>{i.ok=true;};i.onerror=()=>{i.bad=true;};i.src=src;DECOR_IMG.set(src,i);}return i.ok?i:null;} // null tant que l'image n'est pas chargée
const decorList=()=>Array.isArray(GM.decors)?GM.decors.filter(d=>d&&typeof d.src==='string'&&isFinite(d.x)&&isFinite(d.z)&&d.w>0):[];
const decorH=(d,i)=>d.h>0?d.h:d.w*(i&&i.naturalWidth&&i.naturalHeight?i.naturalHeight/i.naturalWidth:1); // hauteur de l'image au sol (m) : h, sinon proportions de l'image
function drawDecor(d,i,c){const h=decorH(d,i);c=c||ctx;c.save();c.translate(d.x,d.z);c.rotate((+d.angle||0)*Math.PI/180);try{c.drawImage(i,-d.w/2,-h/2,d.w,h);}catch(e){}c.restore();}
function decorShadow(d,i){const H=+d.haut||0;if(!(H>0))return null;const h=decorH(d,i),A=+d.angle||0,key=[d.src,d.w,h,A,H].join('|');let o=DECOR_SH.get(d);if(o&&o.key===key)return o;
  const a=A*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),ex=(c*d.w+s*h)/2,ez=(s*d.w+c*h)/2,ox=H*SHX,oz=H*SHZ;
  const x0=-ex+Math.min(0,ox),x1=ex+Math.max(0,ox),z0=-ez+Math.min(0,oz),z1=ez+Math.max(0,oz),k=Math.min(DSH_PX,2048/Math.max(x1-x0,z1-z0));
  const cv=document.createElement('canvas');cv.width=Math.max(1,Math.ceil((x1-x0)*k));cv.height=Math.max(1,Math.ceil((z1-z0)*k));const g=cv.getContext('2d');
  const n=Math.min(64,Math.max(1,Math.ceil(Math.hypot(ox,oz)*k))); // silhouette répétée du sol (j = 0) au sommet (j = n) : un pas par pixel du canevas
  for(let j=0;j<=n;j++){g.setTransform(k,0,0,k,(ox*j/n-x0)*k,(oz*j/n-z0)*k);drawDecor({x:0,z:0,w:d.w,h,angle:A},i,g);}
  g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-in';g.fillStyle='rgb(12,28,14)';g.fillRect(0,0,cv.width,cv.height); // canal alpha seul, teinte des autres ombres
  o={key,cv,x0,z0,w:x1-x0,h:z1-z0};DECOR_SH.set(d,o);return o;}
/* Couches figées (propriétaire 11/12 : « beaucoup de latence lors des mouvements de la carte »). Un dessin fixe (sol OSM, ombres des arbres et de la voie, arbres) passe par
   figee(nom, clé, dessin) : caméra immobile depuis FIGE_ARRET ms (ou simple saut de la vue), il est dessiné directement, comme avant (image strictement inchangée à l'arrêt) ;
   pendant un glissement, un zoom ou un suivi de train, il est rendu une fois dans un canevas hors écran (la vue + FIGE_MARGE de chaque côté), puis recopié à chaque image
   (drawImage, décalé ou mis à l'échelle : léger lissage, invisible en mouvement). Il n'est redessiné que si sa clé change (FIGE_GEN : applyGame, file, apparence ; seuils
   de zoom du dessin ; météo), si la vue change de taille, sort du canevas ou si le zoom s'en écarte de plus de FIGE_ECHELLE. Ordre de dessin inchangé. Valeurs ESTIMÉES. */
const FIGE={},FIGE_MARGE=.15,FIGE_ECHELLE=1.25,FIGE_ARRET=250;let FIGE_COPIE=null,figeT=null,figeMvT=-1e9,figeSuite=false,figeDirect=true;
function figeCam(){const T=[DPR*cam.s,DPR*(VW/2-cam.x*cam.s),DPR*(VH/2-cam.z*cam.s)],p=figeT,t=performance.now(); // transformation de l'image ; mouvement suivi = deux déplacements à moins de FIGE_ARRET ms
  if(p&&(Math.abs(T[0]-p[0])>T[0]*1e-4||Math.abs(T[1]-p[1])>.05||Math.abs(T[2]-p[2])>.05)){figeSuite=t-figeMvT<FIGE_ARRET;figeMvT=t;}
  figeDirect=!figeSuite||t-figeMvT>FIGE_ARRET;figeT=T;} // figeDirect : caméra immobile, ou simple saut (vue choisie, test) : dessin direct
function figee(nom,cle,dessin){const T=figeT,W=cv.width,H=cv.height,s=cam.s;
  if(figeDirect)return dessin(cam.x-VW/2/s,cam.x+VW/2/s,cam.z-VH/2/s,cam.z+VH/2/s); // bornes de la vue (vis de drawWorld)
  let f=FIGE[nom],r=0,ox=0,oy=0;if(f){r=T[0]/f.k;ox=T[1]-r*f.tx;oy=T[2]-r*f.ty;}
  if(!f||f.cle!==cle||f.W!==W||f.H!==H||!(r<FIGE_ECHELLE&&r>1/FIGE_ECHELLE&&ox<=0&&oy<=0&&ox+r*f.c.width>=W&&oy+r*f.c.height>=H)){
    const m=Math.round(FIGE_MARGE*Math.max(W,H));f=FIGE[nom]=f||{c:document.createElement('canvas')};
    if(f.c.width!==W+2*m||f.c.height!==H+2*m){f.c.width=W+2*m;f.c.height=H+2*m;}
    Object.assign(f,{k:T[0],tx:T[1]+m,ty:T[2]+m,cle,W,H});r=1;ox=oy=-m;
    const g=f.c.getContext('2d'),c0=ctx;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,f.c.width,f.c.height);g.setTransform(f.k,0,0,f.k,f.tx,f.ty);g.lineCap=ctx.lineCap;g.lineJoin=ctx.lineJoin;
    ctx=g;try{dessin(-f.tx/f.k,(f.c.width-f.tx)/f.k,-f.ty/f.k,(f.c.height-f.ty)/f.k);}finally{ctx=c0;}}
  // copie : glissement seul (même échelle) = décalage arrondi au pixel, copie exacte sans rééchantillonnage (sinon flou de toute la couche sous la voie nette, propriétaire 15/12) ;
  // zoom : mise à l'échelle (au plus FIGE_ECHELLE)
  if(Math.abs(r-1)<1e-6){r=1;ox=Math.round(ox);oy=Math.round(oy);}
  ctx.save();ctx.setTransform(r,0,0,r,ox,oy);ctx.drawImage(f.c,0,0);ctx.restore();FIGE_COPIE=[r,ox,oy];}
function drawWorld(dt){look(); // GAME.look relu à chaque image (éditeur : application à chaud, issue #45)
  hideA=lerp(hideA,G.hideSt?0:1,Math.min(1,dt*5));if(hideA<.004)hideA=0;
  const s=cam.s,x0=cam.x-VW/2/s,x1=cam.x+VW/2/s,z0=cam.z-VH/2/s,z1=cam.z+VH/2/s,vis=(a,b,c,d)=>a<x1&&b>x0&&c<z1&&d>z0,dry=1-wet*.8,D={s,dt,dry,vis}; // D : passé aux dessins du type (appel('dessin', étape, D))
  ctx.setTransform(DPR*s,0,0,DPR*s,DPR*(VW/2-cam.x*s),DPR*(VH/2-cam.z*s));
  ctx.lineCap='round';ctx.lineJoin='round';
  figeCam();
  figee('sol',FIGE_GEN,(X0,X1,Z0,Z1)=>{ // sol fixe (herbe, sols et aires OSM, eaux, traits, tranchées) : couche figée
    ctx.fillStyle=TEX.grass;ctx.fillRect(X0,Z0,X1-X0,Z1-Z0);
    for(const p of LY.sol)if(!p.up)SURF.sol(p); // sols OSM sans dessin propre (landuse, leisure, natural divers) : sous tout le reste
    ctx.fillStyle=TEX.sand;for(const p of LY.footA)if(!p.up)ctx.fill(p); // zones piétonnes (sous les pelouses, eaux et bois cartographiés)
    ctx.fillStyle=TEX.lawn;for(const p of LY.lawn)if(!p.up)ctx.fill(p);
    ctx.fillStyle=TEX.wood;for(const f of LY.forest)if(!f.up)ctx.fill(f.p);
    ctx.fillStyle=TEX.dirt;for(const p of LY.dirt)if(!p.up)ctx.fill(p);
    ctx.fillStyle=TEX.asph;for(const p of LY.asph)if(!p.up)ctx.fill(p);
    ctx.strokeStyle='#b8ad8c';lw(1.6,1);ctx.fillStyle=TEX.water;for(const p of LY.water)if(!p.up){ctx.stroke(p);ctx.fill(p);}
    ctx.strokeStyle=TEX.water;ctx.lineWidth=5;for(const p of LY.canal)if(!p.up)ctx.stroke(p);
    ctx.fillStyle='#9a7b55';for(const p of LY.pier)if(!p.up)ctx.fill(p);
    for(const p of LY.aire)if(!p.up)SURF.aire(p); // aires OSM (area:highway=*, playground, attraction, pilier, îlot…) : après les eaux, sous tout le reste
    for(const t of LY.trait){if(t.off)continue;ctx.strokeStyle=t.col;lw(t.w,.6);ctx.stroke(t.p);} // contours discrets et lignes (power, boundary…)
    drawExc();}); // tranchées OSM : ouvertes dans le sol (eau, pelouses), sous la voie et les chemins
  drawFloors(0);drawSolB(0); // sol de tout bâtiment OSM (b.fl), rang 0 : sous les rails, dessiné dès que le toit n'est plus opaque
  appel('dessin','sol',D); // sol propre au type (terre battue sous une charpente en bois…)
  for(const o of LY.str)if(!strAbove(o))drawStruct(o); // structures OSM de niveau <= 0 (ou sans niveau) : sous le rail, au-dessus du sol propre au type (une structure remplace le sol)
  {const R=LY.road.filter(p=>!p.up);for(const p of R)roadEdge(p);for(const p of R)roadFill(p);}
  // bordures des allées et de la file : seulement hors des zones piétonnes (propriétaire, lot 4 : pas de trait noir à la jonction allée / zone piétonne)
  const pedClip=()=>{if(PEDOUT){ctx.save();ctx.clip(PEDOUT,'evenodd');return true;}return false;};
  {const k=pedClip();ctx.strokeStyle='#a89a78';for(const[w,p]of footGroups()){ctx.lineWidth=w+.6;ctx.stroke(p);}if(k)ctx.restore();}for(const[w,p,e]of footGroups()){ctx.strokeStyle=footFill(e);ctx.lineWidth=w;ctx.stroke(p);}
  ctx.strokeStyle='#2f5a2c';ctx.lineWidth=1.3;for(const p of LY.hedge)if(!p.up)ctx.stroke(p);
  for(const r of [...new Set(UPR.concat(SOLR,FLR))].sort((a,b)=>a-b)){drawFloors(r);drawSolB(r);for(const u of UPS)if(u.r===r&&!u.it)SURF[u.c](u.e);} // surfaces au sol de rang > 0 : au-dessus de celles de rang inférieur (ordre vertical commun)
  // file d'attente (allée réelle, barrières des deux côtés)
  // bordure de la file : bois et pierre = la bordure est la clôture (sa matière) ; métal (garde-corps dessiné dessus) : trait d'ombre discret = sol de l'allée assombri (QEDGE_OMBRE, ESTIMÉ),
  // jamais un liseré brun qui se lirait comme une barrière en bois sous le garde-corps (propriétaire 10/12)
  ctx.lineCap='round';{const k=pedClip(),m=LK.rail===RAILM.metal;for(const [w,P,id] of QWP){ctx.lineWidth=w+LK.rail.ew;ctx.strokeStyle=m?LK.qw[id]||LK.q:LK.rail.edge;ctx.stroke(P);if(m){ctx.strokeStyle=QEDGE_OMBRE;ctx.stroke(P);}}if(k)ctx.restore();}
  ctx.lineCap='butt';for(const [w,P,e] of QJ.stubs){ctx.strokeStyle=footFill(e);ctx.lineWidth=w;ctx.stroke(P);}ctx.lineCap='round'; // allées raccordées : sable par-dessus la bordure, sous le sol de la file (QJ)
  for(const [w,P,id] of QWP){ctx.strokeStyle=LK.qw[id]||LK.q;ctx.lineWidth=w;ctx.stroke(P);} // largeur adaptée (QWP), sol du chemin OSM (GAME.look.ways) sinon sol des allées
  if(QRAILP.length)railDraw(QRAIL,QRAILP,1.2,1); // barrières entre allées collées : ombre, main courante, poteaux (matériau GAME.look.rail, issue #45)
  for(const b of OSMQB)railDraw(b.Pa,b.Pp,1.2,1,osmRailM(b)); // barrières OSM le long de la file (matière OSM), à la place du garde-corps du moteur
  drawQSide(QSIDE,QSIDEP); // barrières de délimitation de la file (zones piétonnes)
  if(LK.rail===RAILM.metal)drawQSide(QSIDE0,QSIDEP0); // métal : même garde-corps sur tout le reste de la file (propriétaire 23/11, issue #45) ; bois et pierre : bordure seule
  // barrières de la file : vantail métallique pivotant sur un poteau en bordure de chemin
  ctx.lineCap='butt';
  drawSteps(false);drawMouths(false);
  // ombres portées
  if(dry>.25){
    ctx.fillStyle=`rgba(12,28,14,${.3*dry})`;
    {figee('ombresArbres',Math.round(dry*256)+','+FIGE_GEN,(X0,X1,Z0,Z1)=>{ctx.fillStyle=`rgba(12,28,14,${.3*dry})`; // ombres des arbres : couche figée (météo au 1/256 près)
      for(const t of trees)if(t.x-t.r<X1&&t.x+t.r*3>X0&&t.z-t.r<Z1&&t.z+t.r*3>Z0){ctx.beginPath();ctx.ellipse(t.x+t.r*1.25,t.z+t.r*.95,t.r*1.05,t.r*.9,.6,0,7);ctx.fill();}});}
    for(const b of LY.bld){ctx.save();ctx.translate(b.h*SHX,b.h*SHZ);ctx.globalAlpha=bldA(b);ctx.fill(b.p);ctx.restore();}
    partOmbres(); // ombres des parties de bâtiment sans parent, balayées de min_height à height
    for(const a of LY.attO)ombreAtt(ctx,a,dry); // ombre d'un mât (tour de chute, height OSM)
    for(const r of ROCKS){ctx.save();ctx.translate(r.h*SHX*.6,r.h*SHZ*.6);ctx.globalAlpha=r.cov?.2+.8*hideA:1;ctx.fill(r.pa);ctx.restore();} // ombre du rocher (relief arrondi : ombre plus courte)
    for(const b of BRIDGES){ctx.save();ctx.translate(b.h*SHX,b.h*SHZ);ctx.strokeStyle=`rgba(12,28,14,${.3*dry})`;ctx.lineWidth=b.w;ctx.stroke(b.deck);ctx.restore();}
    ctx.strokeStyle=`rgba(12,28,14,${.26*dry})`;
    appel('dessin','ombres',D); // ombres de la voie, des trains, des passerelles (couche du type)
    if(SITE.draw&&SITE.draw.shadows)SITE.draw.shadows(ctx,dry,API);
    for(const d of decorList()){const i=decorImg(d.src),o=i&&decorShadow(d,i);if(o&&vis(d.x+o.x0,d.x+o.x0+o.w,d.z+o.z0,d.z+o.z0+o.h)){ctx.save();ctx.globalAlpha=.3*dry;ctx.drawImage(o.cv,d.x+o.x0,d.z+o.z0,o.w,o.h);ctx.restore();}} // ombres des décors images (silhouette)
  }
  // sol de la gare, voie de garage
  appel('dessin','gare',D);drawLands(s);drawSteps(true);drawMouths(true);drawQSide(QSIDE2,QSIDEP2);drawBooth(s);appel('dessin','portillons',D); // garage, sol de la gare, portillons : couche du type
  if(COVD.some(c=>covH(c)<.97)){ctx.save(); // couloir couvert (sous la gare, souterrain, sous un rocher) : vu SEULEMENT quand la gare est masquée (sous un simple toit effaçable : dès que le toit s'efface, c.rf)
    ctx.lineCap='butt';for(const c of COVD){if(c.stp)continue;ctx.globalAlpha=1-covH(c);ctx.strokeStyle=c.q?LK.rail.edge:'#2b2824';ctx.lineWidth=c.w+.3;ctx.stroke(c.p);} // murs : côtés seulement (bouts droits)
    for(const c of COVD){if(c.stp)continue;ctx.globalAlpha=1-covH(c);ctx.strokeStyle=c.q?LK.q:TEX.sand;ctx.lineWidth=c.w;ctx.stroke(c.p); // sol : même teinte que le chemin extérieur
      ctx.strokeStyle='rgba(20,18,14,.07)';for(const t of c.tr)ctx.stroke(t);} // ombre du couvert, progressive depuis chaque bout
    ctx.globalAlpha=1-hideA;
    if(QUGP.length)railDraw(QUG,QUGP,1,0); // garde-corps des allées souterraines (lot 22) : gare masquée seulement
    ctx.lineCap='round';
    for(const q of COVL){const g=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],1.3);g.addColorStop(0,'rgba(255,232,170,.42)');g.addColorStop(1,'rgba(255,232,170,0)');ctx.fillStyle=g;ctx.fillRect(q[0]-1.3,q[1]-1.3,2.6,2.6);} // éclairage discret (plafonniers)
    ctx.restore();}
  // personnages
  {for(const v of G.queue)if(!inCovQ(v)||inMouth(v.x,v.z))person(v.x,v.z,v.ci,v.ph,v.mv,0,v.hd); // fin d'escalier (MOUTHS) : visiteurs visibles // visiteurs d'un couloir couvert : seulement gare masquée
  for(const k of G.walkers)if(!vrai('surQuai',k)&&!inCov(k.x,k.z))person(k.x,k.z,k.ci,k.ph,true);}
  for(const p of strollers){p.d+=p.v*dt*G.speed;if(p.d>p.f.len||p.d<0){p.v=-p.v;p.d=clamp(p.d,0,p.f.len);}pathPos(p.f.P,p.f.C,p.d,p,p.side);if(p.x>x0-1&&p.x<x1+1&&p.z>z0-1&&p.z<z1+1)person(p.x,p.z,p.ci,p.ph,G.speed>0);}
  if(G.job&&SITE.jobsites&&SITE.jobsites[G.job.type]){const p=SITE.jobsites[G.job.type];person(p[0],p[1],C_TECH,.5,true,'#fff3b0');person(p[0]+1.1,p[1]+.5,C_TECH,2,true,'#fff3b0');}
  // bâtiments survolés par la voie (ROOFB, issue #14) : sous la voie, ses poteaux posés sur le toit, les passerelles et les trains ; ombres de la voie, des trains et des passerelles sur le toit
  for(const b of LY.bld)if(b.un){for(const o of LY.part)if(o.par===b)drawPart(o);drawBld(b,s);ctx.globalAlpha=1;
    if(dry>.25){ctx.save();ctx.clip(b.p);ctx.translate(-b.h*SHX,-b.h*SHZ);ctx.fillStyle=ctx.strokeStyle=`rgba(12,28,14,${.26*dry})`;
      appel('dessin','ombresSurToit',D);
      ctx.restore();}}
  // voie + trains, triés par hauteur
  const items=[];
  appel('objets',items,dt,vis); // voie, trains, tunnels, passerelles… (couche du type : {h, …}, dessinés par dessinObjet)
  for(const o of LY.str)if(strAbove(o))items.push({h:STRUCT_H+o.lv,r:rangOf(o.lv),stc:o}); // structures OSM au-dessus (strAbove) du rail et des trains
  for(const r of ROCKS)items.push({h:r.h,r:r.rk||0,rock:r}); // rang du rocher = rang le plus élevé des voies en tunnel qu'il couvre : il passe au-dessus d'elles
  for(const b of BRIDGES)items.push({h:b.h,r:b.rk,br:b});
  for(const u of UPS)if(u.it)items.push({h:-1e9,r:u.r,up:u}); // surface de rang > 0 sur une voie de rang inférieur
  for(const u of QUP)items.push({h:-1e9,r:u.r,qup:u}); // sol de la file de rang > 0 sur une voie ou un quai de rang inférieur
  const roofs=[...LY.bld.filter(b=>!b.un&&!b.ctl),...LY.bld.filter(b=>!b.un&&b.ctl)],decAbove=new Map; // toits dessinés après la voie (plus bas) ; décors images au-dessus de l'un d'eux : dessinés juste après le dernier toit qu'ils dépassent
  for(const d of decorList()){const i=decorImg(d.src),r=Math.hypot(d.w,decorH(d,i))/2;if(!i||!vis(d.x-r,d.x+r,d.z-r,d.z+r))continue;const o={h:+d.haut||0,r:rangOf(d.rang),dec:d,img:i};
    let k=-1;roofs.forEach((b,j)=>{if(b.bb[0]<d.x+r&&b.bb[1]>d.x-r&&b.bb[2]<d.z+r&&b.bb[3]>d.z-r&&parRang({r:b.r,h:b.h},o)<0)k=j;}); // décors images : rang, puis hauteur, comme la voie et les toits qu'il recouvre
    if(k<0)items.push(o);else decAbove.set(k,[...(decAbove.get(k)||[]),o]);}
  const mxR=items.reduce((m,o)=>Math.max(m,o.r||0),0);for(const g of OTHG)if(g.r<mxR)items.push({h:1e9,r:g.r,oth:g}); // voies voisines sous un objet de rang supérieur
  items.sort(parRang); // ordre vertical commun : rang, puis hauteur à rang égal (tri stable : sans rang, ordre d'avant)
  for(const o of items){
    if(o.up){ctx.save();SURF[o.up.c](o.up.e);ctx.restore();if(o.up.c==='foot')pplOn(o.up.e.pts,(o.up.e.fw||FOOT_W)/2+.2);continue;}
    if(o.qup){drawQup(o.qup);continue;}
    if(o.oth){drawOthers(o.oth.ps);continue;}
    if(o.rock){drawRock(o.rock);continue;}
    if(o.dec){drawDecor(o.dec,o.img);continue;}
    if(o.stc){drawStruct(o.stc);continue;}
    if(o.br){drawBridge(o.br);continue;}
    for(const e of EXTENSIONS)if(e.dessinObjet&&e.dessinObjet(o,s))break;
  }
  const pplLate=roofA<.5;if(!pplLate)appel('dessin','quai',D); // personnes du quai : au-dessus de la voie et des trains, sous le toit affiché
  // voies des attractions voisines
  for(const g of OTHG)if(g.r>=mxR)drawOthers(g.ps); // place d'avant (au-dessus de tout objet trié de rang inférieur ou égal)
  // arbres
  figee('arbres',(s>5)+','+FIGE_GEN,(X0,X1,Z0,Z1)=>{const vt=trees.filter(t=>t.x-t.r*1.3<X1&&t.x+t.r*1.3>X0&&t.z-t.r*1.3<Z1&&t.z+t.r*1.3>Z0),lobes=(k,off)=>{ctx.beginPath();for(const t of vt)for(const l of t.l){const r=l[2]*t.r*k,x=t.x+l[0]*t.r+off*l[2]*t.r,z=t.z+l[1]*t.r+off*l[2]*t.r;ctx.moveTo(x+r,z);ctx.arc(x,z,r,0,7);}ctx.fill();};
    ctx.fillStyle=TEX.canopy;lobes(1,0);ctx.fillStyle='rgba(8,22,10,.3)';lobes(.62,.3);ctx.fillStyle='rgba(120,140,84,.3)';lobes(.6,-.32);
    if(s>5){ctx.fillStyle='rgba(160,176,110,.2)';lobes(.26,-.45);}}); // arbres : couche figée
  // barrières de la file (dessinées au-dessus des arbres : elles se cliquent sur la carte)
  for(const g of BARS)leaf(g,g.t);ctx.lineCap='butt'; // barrières indépendantes (issue #37) : t = 1 fermée (A), 0 ouverte (B)
  // toitures (la gare et le garage s'effacent en zoomant)
  roofA=lerp(roofA,G.roofOff||G.hideSt?0:s>ROOF_ZOOM?.08:1,Math.min(1,dt*5));if(roofA<.004)roofA=0;
  for(const o of LY.part)if(!o.par)drawPart(o); // parties de bâtiment sans parent : avant les toits ; celles d'un bâtiment affiché sont dessinées juste avant son toit (ci-dessous), visibles quand il s'efface
  roofs.forEach((b,j)=>{for(const o of LY.part)if(o.par===b)drawPart(o);drawBld(b,s);for(const o of decAbove.get(j)||[]){ctx.globalAlpha=1;drawDecor(o.dec,o.img);}}); // la salle de contrôle (volume prioritaire, au-dessus d'une dalle ou du toit voisin à son niveau) en dernier ; bâtiments survolés par la voie (b.un, ROOFB) : déjà dessinés sous la voie
  ctx.globalAlpha=1;
  // Files couvertes, gare affichée (propriétaire, lot 6) : repère très discret de leur tracé, pointillé fin et clair à faible contraste, par-dessus toits et rochers
  if(COVD.some(c=>c.q&&!c.ug&&covH(c)>.03)){const d=Math.max(.45,4/cam.s);ctx.save();ctx.lineCap='butt';lw(.14,1.2);ctx.setLineDash([d,d]); // tirets clairs puis sombres en alternance : lisible, à peine, sur toit sombre comme sur quai clair
    for(const [c,a,o] of [['#efe8d6',.45,0],['#4a463e',.35,d]]){ctx.strokeStyle=c;ctx.lineDashOffset=o;for(const q of COVD)if(q.q&&!q.ug){ctx.globalAlpha=a*covH(q);ctx.stroke(q.p);}}
    ctx.setLineDash([]);ctx.lineDashOffset=0;ctx.restore();}
  if(roofA<.6&&SITE.draw&&SITE.draw.underRoof)SITE.draw.underRoof(ctx,roofA,API); // charpente visible sous le toit effacé
  if(pplLate)appel('dessin','quai',D); // toit effacé : personnes du quai au-dessus du toit, de la charpente et des colonnes
  const al=vrai('alarme'); // gyrophare de la salle de contrôle : défaut signalé par le type
  ctx.fillStyle=al?(Math.sin(clock*9)>0?'#ff2a2a':'#7a0000'):'#3f9a66';const bc=beaconAt();if(bc){ctx.beginPath();ctx.arc(bc[0],bc[1],.2,0,7);ctx.fill();}
  if(SITE.draw&&SITE.draw.landmarks){SITE.draw.landmarks(ctx,s,API);for(const g of BARS)leaf(g,g.t);ctx.lineCap='butt';}
  for(const g of BARS)if(g.evHi&&!g.off){const k=.55+.45*Math.sin(clock*6),cx=(g.h[0]+g.a[0])/2,cz=(g.h[1]+g.a[1])/2; // barrière fermée qui bloque une évacuation (issue #41, evacTick) : halo rouge pulsé jusqu'à son ouverture
    ctx.beginPath();ctx.arc(cx,cz,g.w/2+.9,0,7);ctx.fillStyle=`rgba(220,60,40,${.16*k})`;ctx.fill();ctx.strokeStyle=`rgba(235,70,45,${.55+.4*k})`;lw(.22,2);ctx.stroke();} // barrières redessinées au-dessus d'un monument qui enjambe l'entrée (statue de Zeus, issue #10) : elle se clique sur la carte
  if(bolt&&G.flash>.3){const g=ctx.createRadialGradient(bolt.x,bolt.z,0,bolt.x,bolt.z,30);g.addColorStop(0,`rgba(255,255,220,${G.flash})`);g.addColorStop(1,'rgba(255,255,220,0)');ctx.fillStyle=g;ctx.fillRect(bolt.x-30,bolt.z-30,60,60);
    ctx.strokeStyle=`rgba(255,250,200,${G.flash})`;lw(.5,1.5);ctx.beginPath();for(const b of bolt.br)b.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();}
}
// Étiquettes de la carte (noms OSM, SITE.labels, GAME.labels) : retirées (propriétaire 15/12 : « supprime l'affichage des étiquettes et leur gestion ») ; anciennes données ignorées.
function drawOverlay(dt){
  ctx.setTransform(DPR,0,0,DPR,0,0);
  const s=cam.s,X=x=>(x-cam.x)*s+VW/2,Z=z=>(z-cam.z)*s+VH/2,w=G.wx.type;
  if(wet>.02){ctx.fillStyle=`rgba(18,26,44,${.42*wet})`;ctx.fillRect(0,0,VW,VH);}
  const vg=ctx.createRadialGradient(VW/2,VH/2,Math.min(VW,VH)*.45,VW/2,VH/2,Math.hypot(VW,VH)*.62);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(8,14,10,.34)');ctx.fillStyle=vg;ctx.fillRect(0,0,VW,VH);
  ctx.fillStyle='rgba(255,236,190,.045)';ctx.fillRect(0,0,VW,VH);
  ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='rgba(10,16,28,.75)';
  ctx.font='italic 11px system-ui,sans-serif';ctx.fillStyle='#dfe8d2';
  ctx.font='600 12px system-ui,sans-serif';ctx.fillStyle='#fff';
  const bq=boothLabelAt();if(bq&&s>9&&s<26){ctx.strokeText('Poste de conduite',X(bq[0]),Z(bq[1]));ctx.fillText('Poste de conduite',X(bq[0]),Z(bq[1]));}
  ctx.font=Math.round(clamp(s*1.3,14,24))+'px serif';
  for(let i=emos.length-1;i>=0;i--){const e=emos[i];e.life-=dt*Math.max(1,G.speed);if(e.life<=0){emos.splice(i,1);continue;}ctx.globalAlpha=Math.min(1,e.life);ctx.fillText(e.ch,X(e.x),Z(e.z)-10-(2.2-e.life)*10);}
  ctx.globalAlpha=1;
  if(w==='rain'||w==='storm'){ctx.strokeStyle='rgba(215,228,255,.45)';ctx.lineWidth=1;ctx.beginPath();const n=w==='storm'?320:170,ph=clock*900;
    for(let i=0;i<n;i++){const x=(i*127.3+ph*.3)%VW,y=(i*71.9+ph)%VH;ctx.moveTo(x,y);ctx.lineTo(x-3,y+11);}ctx.stroke();}
  if(G.flash>0){ctx.fillStyle=`rgba(255,255,235,${.4*G.flash})`;ctx.fillRect(0,0,VW,VH);}
  appel('dessinEcran'); // panneaux du type par-dessus la carte (synoptique…)
  ctx.textAlign='right';ctx.fillStyle='rgba(255,255,255,.8)';ctx.fillText('Fond de carte © contributeurs OpenStreetMap',VW-8,VH-8);
}
function render(dt){
  clock+=dt;const w=G.wx.type;wet=lerp(wet,w==='storm'?1:w==='warn'?.55:w==='rain'?.45:0,Math.min(1,dt*.8));
  if(cam.follow>=0){const p=fournit('suivi',null,cam.follow),k=Math.min(1,dt*5);if(p){cam.x=lerp(cam.x,p.x,k);cam.z=lerp(cam.z,p.z,k);}cam.s=lerp(cam.s,cam.g.s,Math.min(1,dt*3));} // caméra qui suit un véhicule (couche du type)
  else if(cam.g){const k=Math.min(1,dt*4);cam.x=lerp(cam.x,cam.g.x,k);cam.z=lerp(cam.z,cam.g.z,k);cam.s=lerp(cam.s,cam.g.s,k);}
  drawWorld(dt);drawOverlay(dt);
  sfx.update(dt,Object.assign({rumble:0,wind:0,lift:null},...appel('sons'),{rain:w==='storm'?.16:w==='rain'?.09:0,crowd:Math.min(.07,.012+G.queue.length/3000)})); // grondement, vent, chaîne : couche du type
}
