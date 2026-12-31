'use strict';
/* Chemins OSM et remplissage du décor au chargement. */
const addFoot=(paths,pts,rk,f)=>{paths.forEach((q,i)=>{q.rk=rk||0;q.pts=pts[i];if(f){q.id=f.id;q.sf=tagOf(f,'surface');q.fw=fwOf(f);}});LY.foot.push(...paths);
  LY.footP.push(...pts);}; // LY.foot[i] et ses points LY.footP[i] (footGroups) ; rk : rang (ordre vertical commun) ; f : chemin OSM (id, surface, largeur lues dans ses tags)
/* CHEMINS (propriétaire 17/12 : « on se base sur OSM, le moteur interprète, l'éditeur corrige » ; docs/ref/decor.md « Chemins ») : tout `highway` linéaire d'OSM.feats est un chemin,
   dessiné d'après SES tags (highway, surface, width, layer / level -> rang ; bridge, tunnel, steps : dessins propres), jamais d'après OSM.attrs (traçabilité seulement).
   QIDS : chemins qui composent la file selon la topologie de l'import (way ids de OSM.src.paths des tracés de SITE.queue.ways) : la file dessine leur sol ; au-dessus du sol
   (rang > 0) ils ne sont pas redessinés en allée. Aucun seuil métrique, aucune liste.
   QWAYS : un objet par chemin dessiné (ou de la file) {id, p, l, t (tags), k (valeur highway), rk, q (de la file), hw (demi-largeur dessinée)} : clic de l'éditeur (cheminA),
   correction par identifiant GAME.look.ways[id] = {tex, col} pour TOUT chemin. */
const pathIds=k=>[].concat(((OSM.src&&OSM.src.paths)||{})[k]||[]).map(r=>Array.isArray(r)?r[0]:r); // ways d'un tracé OSM.paths[k] (import)
const QIDS=(()=>{const S=new Set,W=((SITE.queue&&SITE.queue.ways)||[]).filter(Array.isArray),eq=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
  const dans=(Q,P)=>{if(P.length<2||P.length>Q.length)return false;
    for(const R of [P,P.slice().reverse()])for(let i=0;i+R.length<=Q.length;i++)if(R.every((q,j)=>eq(q,Q[i+j])))return true;
    return false;}; // P suit des sommets consécutifs de Q
  for(const k in OSM.paths||{}){const P=OSM.paths[k];if(Array.isArray(P)&&W.some(Q=>Q===P||dans(Q,P)))for(const id of pathIds(k))S.add(id);}return S;})();
// tracés d'un seul way (OSM.paths[k], src d'un seul identifiant) : l'import ne les met pas dans OSM.feats ; leurs tags : OSM.pathTags (catégorie « chemins » de l'import),
// sinon (fichiers importés avant OSM.pathTags) les tags copiés par l'import dans OSM.attrs pour ce way (valeurs OSM seulement, jamais le rôle)
const PW=(()=>{const T=OSM.pathTags||{},A=new Map((Array.isArray(OSM.attrs)?OSM.attrs:[]).filter(a=>a&&a.id&&a.t).map(a=>[a.id,a.t])),o=[];
  for(const k in OSM.paths||{}){const I=pathIds(k),P=OSM.paths[k];
    if(I.length===1&&Array.isArray(P)&&P.length>1){const t=T[I[0]]||A.get(I[0])||{},r=[].concat(OSM.src.paths[k])[0];o.push({id:I[0],v:Array.isArray(r)?r[1]:r===I[0]?OSM.src.paths[k][1]:undefined,k:'highway='+(t.highway||'footway'),c:0,p:P,t});}}return o;})();
const QWAYS=[];
const FOOT_W=3.2,FOOT_EST=2.8; // FOOT_EST : FOOT_W sans FOOT_MARGE ; largeur dessinée d'une allée sans width OSM (LY.foot) : ESTIMÉ
const FOOT_MARGE=.4; // ESTIMÉ : l'allée déborde de 0,4 m la width OSM (bordure comprise dans l'ouvrage) ; sans width OSM, FOOT_W
// largeur dessinée d'une allée OSM : la sienne (largeurDe, largeurs.js) + FOOT_MARGE (ESTIMÉ), sinon FOOT_W (ESTIMÉ)
// chemin de la file : une estimation recopiée dans les réglages (largeur de la file, adaptée à la densité) ne change pas le sable dessiné dessous
const fwOf=f=>{const L=largeurDe(f,FOOT_EST);return +((L.src==='estimee'&&QIDS.has(f.id)?FOOT_EST:L.w)+FOOT_MARGE).toFixed(2);};
let tunnelP=null,tunnelC=[5,98];const WATERPTS=[],COV=[],COVLV=[],
  COVP=new Path2D; // COV/COVP : chemins couverts OSM (passages sous la gare…), redessinés quand le toit s'efface
(function scenery(){
  const ABRI_COL='#85837c'; // toit d'un abri amenity=shelter sans roof:colour, roof:material, colour ni material : gris sourd ESTIMÉ
  const ROOFS=['#a9553f','#b0694a','#9d6350','#8a8f96','#b9ab93','#7f8a8f','#a35f47'];
  const SPOLY=SITE.stationPoly||[],inSt=(x,z)=>{let c=false;
    for(let i=0,j=SPOLY.length-1;i<SPOLY.length;j=i++)if((SPOLY[i][1]>z)!==(SPOLY[j][1]>z)&&
    x<(SPOLY[j][0]-SPOLY[i][0])*(z-SPOLY[i][1])/(SPOLY[j][1]-SPOLY[i][1])+SPOLY[i][0])c=!c;return c;};
  const stroll0=pts=>{const C=[0];for(let j=1;j<pts.length;j++)C.push(C[j-1]+Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]));
    if(C[C.length-1]>45)FOOT.push({P:pts,C,len:C[C.length-1]});};
  // Chemins de la file RÉSERVÉS (propriétaire, OzIris, 2026-11-16, lot 5) : boucles, raccourcis, couloirs, escaliers et passerelles de la file ne servent qu'aux visiteurs de
  // la file, à ceux qui en sortent et au personnel ; les promeneurs n'y vont jamais : toute allée OSM qui se confond avec la file (à moins de 1,6 m de son axe) est coupée là.
  // Trajet de sortie réservé de même (propriétaire, 31/12, Romus et Rapidus : « des visiteurs se baladent dans la file de sortie »), sauf ses 2 derniers mètres (ESTIMÉ), qui touchent l'allée publique.
  const SORTIE=(()=>{const X=((SITE.exit&&SITE.exit.path)||[]).slice();let r=2;while(X.length>1&&r>0){const a=X[X.length-2],b=X[X.length-1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<=r)X.pop();else X[X.length-1]=[b[0]-(b[0]-a[0])*r/l,b[1]-(b[1]-a[1])*r/l];r-=l;}return X;})();
  const QAX=SEGS.map(g=>g.P).concat([(QS.link||[]).concat([ENTRY0]),SORTIE]).filter(P=>P.length>1).map(P=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
    for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}return {P,x0:x0-2,x1:x1+2,z0:z0-2,z1:z1+2};});
  const onQ=(x,z)=>QAX.some(o=>x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&dPl(x,z,o.P)<1.6);
  // voie qui se confond avec la file ou la sortie (80 % de ses sommets à moins de 1,6 m d'un axe : file, liaison, chemins OSM.paths, trajet de sortie) : non redessinée (le moteur la dessine déjà)
  const AXP=Object.values(OSM.paths||{}).concat((SITE.exit&&SITE.exit.path&&SITE.exit.path.length>1)?[SITE.exit.path]:[]).filter(P=>P&&P.length>1);
  const VT=voiesTrain(); // voies de train (garage, rails mobiles, voisines, circuit : base.js) : jamais dessinées comme route ni comme allée (propriétaire 04/12)
  const surLaFile=P=>P.filter(q=>onQ(q[0],q[1])||AXP.some(A=>dPl(q[0],q[1],A)<1.6)||VT.some(A=>dPl(q[0],q[1],A)<1.6)).length>=P.length*.8;
  const stroll=pts=>{let run=[];const flush=()=>{if(run.length>1)stroll0(run);run=[];};
    for(let a=0;a+1<pts.length;a++){const A=pts[a],B=pts[a+1],n=Math.max(1,Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/.5));
    for(let k=0;k<=n;k++){if(a&&!k)continue;const q=[A[0]+(B[0]-A[0])*k/n,A[1]+(B[1]-A[1])*k/n];if(inSt(q[0],q[1])||onQ(q[0],q[1]))flush();else run.push(q);}}
    flush();}; // les promeneurs ne traversent jamais la gare (voie, quais), la file ni la sortie
  // chemins couverts OSM (f.cv : tunnel, covered, indoor, layer<0, editor/import-osm.js) : le bâtiment qui les recouvre s'efface au zoom, comme la gare
  COV.push(...OSM.feats.filter(f=>f.cv).map(f=>f.p));COVLV.push(...OSM.feats.filter(f=>f.cv).map(f=>f.lv||0)); // COVLV : niveau OSM (f.lv < 0 : souterrain)
 for(const P of COV)COVP.addPath(mkPath(P));
   const pin=(P,x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>z)!==(P[j][1]>z)&&x<(P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;
   return c;};
  const pathIn=pts=>OSM.feats.some(f=>!f.c&&!f.br&&/^highway=/.test(f.k)&&!(lvOf(f)<0)&&f.p.some(q=>pipXZ(pts,q[0],q[1])))||
    (OSM.stairs||[]).some(o=>!(lvOf(o)<0)&&(o.p||[]).some(q=>pipXZ(pts,q[0],
    q[1]))); // un chemin, une route ou un escalier OSM (hors souterrain) a un point dans l'emprise
  const addBld=(pts,o)=>{const m=cen(pts),lit=new Path2D,dark=new Path2D;let ar=0;
    for(let j=0;j<pts.length-1;j++)ar+=pts[j][0]*pts[j+1][1]-pts[j+1][0]*pts[j][1];
    for(let j=0;j<pts.length-1;j++){const a=pts[j],b=pts[j+1],sg=ar>0?1:-1,nx=(b[1]-a[1])*sg,nz=-(b[0]-a[0])*sg,pp=nx*-.8+nz*-.6>0?lit:dark;pp.moveTo(a[0],a[1]);
      pp.lineTo(b[0],b[1]);}
    const near=q=>q&&Math.hypot(m[0]-q[0],m[1]-q[1])<q[2];
    const b=Object.assign({p:mkPath(pts,true),pts,m,lit,dark,st:near(SITE.stationAt),h:7,canopy:false,fade:(SITE.fade||[]).some(near),
      cvb:COV.some(P=>P.some(q=>pin(pts,q[0],q[1]))),yd:!near(SITE.stationAt)&&vrai('couvreVoie',pts)},
      o); // yd : remise au-dessus d'une voie de garage (toit effaçable comme la gare, bldA) // cvb : couvre un chemin couvert, effacé seulement par « Masquer la gare »
    b.file=SHF.some(q=>pin(pts,q[0],q[1])); // toit au-dessus de la file : contour gardé quand il s'efface (toitContour)
    if(b.abri)b.st=false; // un abri voisin de la gare (SITE.stationAt) n'est pas la gare : ni sa couleur, ni son dessin
    if(!b.cvb&&(b.canopy||SHP.some(q=>pin(pts,q[0],
      q[1])))||b.abri)b.fade=b.ab=true; // abri (issue #15) : auvent OSM building=roof, ou bâtiment au-dessus de la file ou du quai : s'efface comme les toits SITE.fade ; abri amenity=shelter (b.abri) : toujours, même au-dessus d'un chemin couvert
    if(!b.st&&!b.canopy&&hasOffLine(pts))b.yd=true; // voie hors circuit sous le toit : toit effaçable comme celui d'une remise
    if(!b.canopy||SHP.some(q=>pin(pts,q[0],q[1]))||hasOffLine(pts)||
      pathIn(pts))b.fl=b.fc||FLOOR_COL; // SOL DE TOUT BÂTIMENT (propriétaire 04/12, règle unique : docs/ref/decor.md) : gare, remise, abri, chemin couvert, volume à min_height compris ; pas sous un auvent building=roof seul (sans mur) sauf s'il couvre file, quai, voie ou chemin ; dessiné par drawFloors seulement quand le toit n'est plus opaque
    b.r=rangOf(b.r);b.bb=pts.reduce((a,q)=>[Math.min(a[0],q[0]),Math.max(a[1],q[0]),Math.min(a[2],q[1]),Math.max(a[3],q[1])],
      [1e9,-1e9,1e9,-1e9]); // rang (ordre vertical commun, rangOf) et boîte du bâtiment : un décor image de rang / hauteur supérieurs est dessiné au-dessus de son toit (drawWorld)
    if(o&&o.rcs&&o.rcs.length>1){const g=b.rf||roofGeom(pts,{t:{'roof:shape':'flat'}});
      if(g)b.bd={c:g.c,d:g.d,hl:g.hl,hw:g.hw,cols:o.rcs};} // roof:colour multiple (« white;red ») : bandes alternées perpendiculaires au faîtage (ou au grand axe)
    b.pts=pts;LY.bld.push(b);};
  // Voies hors circuit (garage, voies décoratives OSM.deco, voisines OSM.others non confondues avec le garage) : une voie dans l'emprise d'un bâtiment OSM matérialise un sol de remise (propriétaire 1/12).
  // Le noyau ne connaît pas les voies : le type donne les siennes par `voiesHorsCircuit` (listes de [x,z]) ; calculé une fois par bâtiment, rangé dans b.fl (couleur) et dessiné par drawFloors.
  const OFFL=[].concat(...appel('voiesHorsCircuit')).concat((OSM.others||[]).filter(P=>!onYard(P)).map(P=>P.p||P)).filter(P=>P&&P.length>1),
    OFFB=OFFL.map(P=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
      return [x0,x1,z0,z1];});
  const hasOffLine=pts=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
    return OFFL.some((P,k)=>{const B=OFFB[k];if(B[1]<x0||B[0]>x1||B[3]<z0||B[2]>z1)return false;
      for(let i=0;i<P.length;i++){const a=P[i],b=P[Math.min(P.length-1,i+1)],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
        for(let t=0;t<n;t++)if(pipXZ(pts,a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n))return true;}return false;});};
  // points de la file (tronçons, liaison) et des quais, tous les 1 m : un bâtiment qui en recouvre un est un abri
  const SHP=[],SHF=[];{const add=P=>{for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],n=Math.max(1,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])));
    for(let k=0;k<=n;k++)SHP.push([a[0]+(c[0]-a[0])*k/n,a[1]+(c[1]-a[1])*k/n]);}};
    for(const g of SEGS)add(g.P);add((QS.link||[]).concat([ENTRY0]));SHF.push(...SHP);
    for(const q of [].concat(...appel('pointsAbri')))SHP.push(q);} // quais (couche du type)
  // chemins de la file (QIDS, topologie de l'import) au-dessus du sol (layer / level > 0, file qui monte à la gare par un escalier : propriétaire 15/12) : pas redessinés en allée
  // à leur rang ; ils recouvraient le sol de la file (QWP) en haut de l'escalier. La file les dessine (sol, bordures, garde-corps).
  const way=(f,hw,lg)=>{if(f.id&&!f.c&&f.p.length>1&&f.k!=='highway=steps'&&
    !(OSM.stairs||[]).some(o=>o.id===f.id))QWAYS.push({id:f.id,p:f.p.map(q=>[q[0],q[1]]),
    l:+f.p.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-f.p[i][0],q[1]-f.p[i][1]),0).toFixed(1),
    t:Object.assign({},f.t),k:f.k.slice(8),rk:rangOf(lvOf(f)),q:QIDS.has(f.id),hw,v:f.v,lg});}; // chemin cliquable (QWAYS) : dessiné (hw = demi-largeur dessinée, lg = {w, src} sa largeur) ou de la file
  OSM.feats.forEach((f,i)=>{
    const k=f.k,c=f.c&&f.p.length>3,CL=c&&!f.h&&/^(building:part|man_made=pier|bridge:support|attraction)/.test(k)?cercleLisse(f.p):null,
      p=CL?mkCercle(CL):mkPath(f.p,c); // petit polygone quasi circulaire (colonne, pilier) : vrai cercle lisse (parties.js)
    if(c&&f.h)for(const h of f.h)p.addPath(mkPath(h,true));
    p.rk=rangOf(lvOf(f));p.pts=f.p;p.cl=c; // rang (layer / level > 0, ordre vertical commun : rangOf, carte.js), tracé et fermeture : surfaces de rang > 0 (UPS, plus bas) // anneaux intérieurs (lac dans une place…) : orientation opposée, trou
    if(estFontaine(f))return; // fontaines.js
    if(k==='roof:ridge=yes')return; // faîtage : lu par roofGeom (faitages.js)
    if(k==='natural=water'||k==='landuse=reservoir'){if(c){LY.water.push(p);WATERPTS.push(f.p);}}
    else if(k.startsWith('waterway'))(c?LY.water:LY.canal).push(p);
    else if(k==='landuse=grass'||k==='landuse=meadow'){if(c)LY.lawn.push(p);}
    else if(k==='landuse=forest'||k==='natural=wood'||k==='natural=scrub'){if(c)LY.forest.push({p,pts:f.p,rk:p.rk,cl:1});}
    else if(k==='landuse=construction'||k==='natural=bare_rock'){if(c)LY.dirt.push(p);}
    else if(k==='amenity=parking'){if(c)LY.asph.push(p);}
    else if(k.startsWith('area:highway=')){
      if(c){p.sc=solOf(tagOf(f,'surface'));LY.aire.push(p);}} // aire au sol OSM (service…) : sous tout le reste, non praticable (aucun visiteur)
    else if(k.startsWith('playground=')){
      if(c){p.sc=matOf(tagOf(f,'material'))||solOf(tagOf(f,'surface'));p.ed=1;
      LY.aire.push(p);}} // élément de jeu fermé (tunnel_tube…) : surface teintée par material, liseré sombre, rang par level ; sans objet 3D ni visiteurs
    else if(k.startsWith('building:part')){
      if(c&&f.p.length>3)LY.part.push(partie(f,p));} // partie de bâtiment OSM (parties.js) : volume, sous le toit de son bâtiment parent
    else if(k==='man_made=pier')LY.pier.push(p);
    else if(k==='man_made=scaffold'){if(c)LY.trait.push({p,col:'rgba(78,54,36,.55)',w:.2});} // échafaudage, portique : ajouré, son emprise seulement, aucune dalle (Menhir Express, propriétaire 31/12)
    else if(k==='man_made=structure'){if(c)LY.str.push({p,pts:f.p,lv:lvOf(f),m:tagOf(f,'material')});} // structure sous / sur un rail mobile (issue #68) : drawStruct
    else if(k==='man_made=platform'){if(c)LY.str.push({p,pts:f.p,lv:lvOf(f),m:tagOf(f,'material'),
      pf:1});} // plateforme OSM (plancher plein, pas une charpente ajourée) : même ordre vertical que les structures (strAbove), dessinée par drawPlancher ; railway=platform (quais) traité à part
    else if(k==='man_made=excavation'){if(c)LY.exc.push({p,pts:f.p,lv:lvOf(f),m:tagOf(f,'material')});} // tranchée (issue #68) : drawExc
    else if(k==='highway=footway'||k==='highway=pedestrian'||k==='highway=steps'){
      if(k==='highway=pedestrian'&&c)LY.footA.push(p);else if(!f.in&&k!=='highway=steps'&&!f.br&&!((p.rk>0||f.cv)&&QIDS.has(f.id))){
        addFoot(c?[p]:cutStairs(f.p).map(q=>mkPath(q)),c?[f.p]:cutStairs(f.p),p.rk,f);
        way(f,fwOf(f)/2+.3,largeurDe(f,FOOT_EST));} // escaliers (drawSteps) et passerelles (drawBridge) dessinés à part // f.in : chemin fondu dans une zone piétonne (non dessiné, les promeneurs le suivent encore) // allée : surface et width de SES tags (footFill, fwOf)
      else if(QIDS.has(f.id))way(f,.6); // chemin de la file dessiné par la file seule (couvert, au-dessus du sol) : cliquable
      if(k==='highway=footway'&&!c&&promenadeOk(f))stroll(f.p);} // promenade par défaut ; interdite par access=private seulement (chemins.js)
    else if(k.startsWith('highway=')){if(!f.br&&!f.in&&!surLaFile(f.p)){const S=voieStyle(k.slice(8),largeurDe(f).w,tagOf(f,'surface'));p.vw=S.w;
      p.vc=S.c;p.vm=S.m;p.id=f.id;LY.road.push(p);
      way(f,S.w/2,S);}else if(QIDS.has(f.id))way(f,
      .6);} // autres highway (path, cycleway, service, track, residential…) : par type (types-osm.js) ; passerelle (f.br) : drawBridge ; ni file ni sortie (déjà des allées)
    else if(k==='barrier=hedge'||k==='natural=tree_row'){p.surf=!!c&&tagOf(f,'area')==='yes';LY.hedge.push(p);} // area=yes : massif plein
    else if(!c&&/^barrier=(fence|handrail|railing|wall)$/.test(k)&&f.p.length>1){const t={p,col:'rgba(110,110,106,.6)',w:.3};LY.trait.push(t);
      OSMBAR.push({P:f.p,t,m:tagOf(f,'material'),col:tagOf(f,'colour'),
      w:k==='barrier=wall'});} // barrière OSM : trait gris discret, remplacé par une vraie barrière si elle longe la file (osmFile)
    else if(k==='man_made=tunnel'){if(!tunnelP){tunnelP=1;
      tunnelC=cen(f.p);}} // polygone man_made=tunnel : seulement l'étiquette (le premier) ; couverture le long de la voie (TPOLY, drawTunnel, issue #42)
    else if(k.startsWith('building')||c&&estAbri(f))addBld(f.p,
      {r:lvOf(f), // rf, rc : forme et couleur du toit lues dans OSM (f.t, issue #68) ; mh : min_height (sans effet en vue aérienne)
      col:estAbri(f)?colOf(tagOf(f,'colour'))||matOf(tagOf(f,'material'))||ABRI_COL:ROOFS[i%ROOFS.length],h:BLD_H(k,f),canopy:k==='building=roof'||estAbri(f),abri:estAbri(f),perg:estAbri(f)&&tagOf(f,'shelter_type')==='pergola',un:vrai('sousVoie',f.p),rf:roofGeom(f.p,f),rcs:colsOf(tagOf(f,'roof:colour')),
        rm:String(tagOf(f,'roof:material')||'').split(';')[0].trim().toLowerCase(), // matière du toit (textures.js)
        toile:/^(fabric|canvas|textile)$/.test(String(tagOf(f,'roof:material')||'').split(';')[0].trim().toLowerCase()),
        rc:colOf(tagOf(f,'roof:colour'))||matOf(tagOf(f,'roof:material')),fc:matOf(tagOf(f,'floor:material'))||matOf(tagOf(f,'surface')),mh:numOf(f,'min_height'),
        ctl:!!f.id&&Array.isArray(OSM.ctl)&&OSM.ctl.some(r=>r&&r.id===f.id)}); // ctl : bâtiment de la salle de contrôle (OSM.ctl), dessiné après les autres toits
    else autre(k,f,p,c);
  });
  { // trajet de sortie : tracé d'un way OSM absent d'OSM.feats (PW), dessiné d'après ses tags même si SITE.paths ne le liste pas (propriétaire 25/12, Menhir Express) ; réservé à la sortie : aucun promeneur
    const X=SITE.exit&&SITE.exit.path,J=JSON.stringify(X),w=X&&X.length>1&&!cheminsSite().some(p=>JSON.stringify(p)===J)&&PW.find(o=>JSON.stringify(o.p)===J);
    if(w&&!QWAYS.some(a=>a.id===w.id)&&!QIDS.has(w.id)){const cs=cutStairs(w.p);addFoot(cs.map(q=>mkPath(q)),cs,rangOf(lvOf(w)),w);way(w,fwOf(w)/2+.3,largeurDe(w,FOOT_EST));}
  }
  // tracé de plusieurs ways OSM (sortie…) : ses ways, ses passerelles et ses escaliers sont déjà dessinés un par un d'après leurs tags (surface, rang) ; jamais une seconde fois d'un bloc, en sable au sol
  // (propriétaire 30/12, Pégase Express, étages ; 31/12, Romus et Rapidus : sable sur l'asphalte et sous la passerelle, sur l'eau). Reste à dessiner : les bouts qu'aucun way ne couvre
  const DEJA=QWAYS.map(a=>a.p).concat((OSM.stairs||[]).map(o=>o.p),OSM.feats.filter(f=>f.k==='highway=steps'||f.br&&!f.c&&f.k.startsWith('highway=')).map(f=>f.p)),resteADessiner=P=>{const o=[];let r=[P[0]];
    for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i];if(DEJA.some(E=>[a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2]].every(q=>dPl(q[0],q[1],E)<.15))){if(r.length>1)o.push(r);r=[b];}else r.push(b);}
    if(r.length>1)o.push(r);return o;};
  for(const p of cheminsSite()){const w=PW.find(o=>o.p===p)||PW.find(o=>JSON.stringify(o.p)===JSON.stringify(p)),
    f=w&&!QWAYS.some(a=>a.id===w.id)?w:null; // allée de la configuration : tracé d'un way OSM (OSM.paths) -> ses tags
    {const cs=cutStairs(p).flatMap(q=>f?[q]:resteADessiner(q));addFoot(cs.map(q=>mkPath(q)),cs,f?rangOf(lvOf(f)):0,f);}if(f)way(f,fwOf(f)/2+.3,largeurDe(f,FOOT_EST));stroll(p);}          // allées ajoutées par la configuration
  for(const f of PW)if(QIDS.has(f.id)&&!QWAYS.some(a=>a.id===f.id))way(f,.6); // chemin de la file hors OSM.feats : dessiné par la file, cliquable
  for(const b of SITE.buildings||[])addBld(b.p,Object.assign({col:'#8a8f96',un:vrai('sousVoie',b.p)},b)); // bâtiments ajoutés par la configuration
  LY.bld.sort((a,b)=>a.r-b.r); // toits entre eux : ordre vertical commun (layer / level), sinon l'ordre de la liste OSM (propriétaire 23/12, Menhir Express : toits layer=5 sur un toit layer=4)
  partParents(LY.part,LY.bld); // parent de chaque partie de bâtiment, tri par rang (parties.js)
  // arbres : dans les bois cartographiés + arbres isolés relevés
  ctx.setTransform(1,0,0,1,0,0);
  const ra=aleaFixe(71),rnd=(a,b)=>a+(b-a)*ra(); // graine fixe : mêmes arbres d'une partie à l'autre
  const nearTrack=(x,z,r)=>vrai('presDeLaVoie',x,z,r); // voie et garage (couche du type)
  // pas d'arbre de bois sur les chemins, la file, les escaliers ni dans un rocher (grille de 1 m le long des chemins)
  const PC=new Set,mark=P=>{for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.5);
    for(let k=0;k<=n;k++)PC.add(Math.round(a[0]+(b[0]-a[0])*k/n)+','+Math.round(a[1]+(b[1]-a[1])*k/n));}};
  for(const f of OSM.feats)if(f.k.startsWith('highway=')&&!f.c)mark(f.p);for(const k in OSM.paths)mark(OSM.paths[k]);for(const g of SEGS)mark(g.P);
    for(const o of STAIRS)mark(o.p);
  const onPath=(x,z,r)=>{const R=Math.ceil(r);for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++)if(i*i+j*j<=r*r&&PC.has(Math.round(x+i)+','+Math.round(z+j)))return true;
    return false;};
  for(const f of LY.forest){
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of f.pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
    x0=Math.max(x0,VIEW.bounds[0]-30);x1=Math.min(x1,VIEW.bounds[1]+30);z0=Math.max(z0,VIEW.bounds[2]-30);z1=Math.min(z1,VIEW.bounds[3]+30);
    const n=Math.min(900,(x1-x0)*(z1-z0)/30);
    for(let i=0;i<n;i++){const x=rnd(x0,x1),z=rnd(z0,z1),r=rnd(2.4,4.8);
      if(!ctx.isPointInPath(f.p,x,z)||nearTrack(x,z,r+4.5)||LY.bld.some(b=>ctx.isPointInPath(b.p,x,z))||onPath(x,z,r*.7+.8)||ROCKP.some(P=>pipXZ(P,x,z))||
        WATERPTS.some(P=>pipXZ(P,x,z))||BASSINS.some(o=>pipXZ(o.P,x,z)))continue;
      trees.push({x,z,r});}
  }
  for(const q of OSM.trees)if(!nearTrack(q[0],q[1],6))trees.push({x:q[0],z:q[1],r:rnd(3,4.5)});
  trees.sort((a,b)=>a.r-b.r);
})();
