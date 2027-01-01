'use strict';
/* Couches figées et dessin d'une image. */
/* Couches figées (propriétaire 11/12 : « beaucoup de latence lors des mouvements de la carte »). Un dessin fixe (sol OSM, ombres des arbres et de la voie, arbres) passe par
   figee(nom, clé, dessin) : caméra immobile depuis FIGE_ARRET ms (ou simple saut de la vue), il est dessiné directement, comme avant (image strictement inchangée à l'arrêt) ;
   pendant un glissement, un zoom ou un suivi de train, il est rendu une fois dans un canevas hors écran (la vue + FIGE_MARGE de chaque côté), puis recopié à chaque image
   (drawImage, décalé ou mis à l'échelle : léger lissage, invisible en mouvement). Il n'est redessiné que si sa clé change (FIGE_GEN : applyGame, file, apparence ; seuils
   de zoom du dessin ; météo), si la vue change de taille, sort du canevas ou si le zoom s'en écarte de plus de FIGE_ECHELLE. Ordre de dessin inchangé. Valeurs ESTIMÉES. */
const FIGE={},FIGE_MARGE=.15,FIGE_ECHELLE=1.25,FIGE_ARRET=250;let FIGE_COPIE=null,figeT=null,figeMvT=-1e9,figeSuite=false,figeDirect=true;
function figeCam(){const T=[DPR*cam.s,DPR*(VW/2-cam.x*cam.s),DPR*(VH/2-cam.z*cam.s)],p=figeT,
  t=performance.now(); // transformation de l'image ; mouvement suivi = deux déplacements à moins de FIGE_ARRET ms
  if(p&&(Math.abs(T[0]-p[0])>T[0]*1e-4||Math.abs(T[1]-p[1])>.05||Math.abs(T[2]-p[2])>.05)){figeSuite=t-figeMvT<FIGE_ARRET;figeMvT=t;}
  figeDirect=!figeSuite||t-figeMvT>FIGE_ARRET;figeT=T;} // figeDirect : caméra immobile, ou simple saut (vue choisie, test) : dessin direct
function figee(nom,cle,dessin){const T=figeT,W=cv.width,H=cv.height,s=cam.s;
  if(figeDirect)return dessin(cam.x-VW/2/s,cam.x+VW/2/s,cam.z-VH/2/s,cam.z+VH/2/s); // bornes de la vue (vis de drawWorld)
  let f=FIGE[nom],r=0,ox=0,oy=0;if(f){r=T[0]/f.k;ox=T[1]-r*f.tx;oy=T[2]-r*f.ty;}
  if(!f||f.cle!==cle||f.W!==W||f.H!==H||!(r<FIGE_ECHELLE&&r>1/FIGE_ECHELLE&&ox<=0&&oy<=0&&ox+r*f.c.width>=W&&oy+r*f.c.height>=H)){
    const m=Math.round(FIGE_MARGE*Math.max(W,H));f=FIGE[nom]=f||{c:document.createElement('canvas')};
    if(f.c.width!==W+2*m||f.c.height!==H+2*m){f.c.width=W+2*m;f.c.height=H+2*m;}
    Object.assign(f,{k:T[0],tx:T[1]+m,ty:T[2]+m,cle,W,H});r=1;ox=oy=-m;
    const g=f.c.getContext('2d'),c0=ctx;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,f.c.width,f.c.height);g.setTransform(f.k,0,0,f.k,f.tx,f.ty);g.lineCap=ctx.lineCap;
      g.lineJoin=ctx.lineJoin;
    ctx=g;try{dessin(-f.tx/f.k,(f.c.width-f.tx)/f.k,-f.ty/f.k,(f.c.height-f.ty)/f.k);}finally{ctx=c0;}}
  // copie : glissement seul (même échelle) = décalage arrondi au pixel, copie exacte sans rééchantillonnage (sinon flou de toute la couche sous la voie nette, propriétaire 15/12) ;
  // zoom : mise à l'échelle (au plus FIGE_ECHELLE)
  if(Math.abs(r-1)<1e-6){r=1;ox=Math.round(ox);oy=Math.round(oy);}
  ctx.save();ctx.setTransform(r,0,0,r,ox,oy);ctx.drawImage(f.c,0,0);ctx.restore();FIGE_COPIE=[r,ox,oy];}
function drawWorld(dt){look(); // GAME.look relu à chaque image (éditeur : application à chaud, issue #45)
  hideA=lerp(hideA,G.hideSt||nivGare()?0:1,Math.min(1,dt*5));if(hideA<.004)hideA=0;
  const s=cam.s,x0=cam.x-VW/2/s,x1=cam.x+VW/2/s,z0=cam.z-VH/2/s,z1=cam.z+VH/2/s,vis=(a,b,c,d)=>a<x1&&b>x0&&c<z1&&d>z0,dry=1-wet*.8,
    D={s,dt,dry,vis}; // D : passé aux dessins du type (appel('dessin', étape, D))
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
  appel('dessin','sol',D); // sol propre au type (aucun aujourd’hui)
  for(const o of LY.str)if(!strAbove(o)&&!nivOff(o.lv))drawStruct(o); // structures OSM de niveau <= 0 (ou sans niveau) : sous le rail, au-dessus du sol propre au type (une structure remplace le sol)
  {const R=LY.road.filter(p=>!p.up);if(R.length)horsPieton(()=>{for(const p of R)roadEdge(p);});for(const p of R)roadFill(p);}
  // bordures des allées et de la file : seulement hors des zones piétonnes (propriétaire, lot 4 : pas de trait noir à la jonction allée / zone piétonne)
  horsPieton(()=>{ctx.strokeStyle='#a89a78';for(const[w,p,e,h]of nivOff(0)?[]:footGroups())if(!e.int){ctx.lineWidth=w+.6;ctx.stroke(solRegle(e)?p:h);}});
  {const T=(w,p,e)=>{ctx.strokeStyle=footFill(e);ctx.lineWidth=w;if(e.int)ctx.lineCap='butt';ctx.stroke(p);ctx.lineCap='round';},F=nivOff(0)?[]:footGroups(); // e.int : allée en intérieur (decor-ordre.js)
    horsPieton(()=>{for(const[w,,e,h]of F)if(!solRegle(e))T(w,h,e);});for(const[w,p,e]of F)if(solRegle(e))T(w,p,e);} // hors des zones piétonnes (horsZones, decor-file.js), sauf matière choisie dans l'éditeur
  for(const p of LY.hedge)if(!p.up)drawHaie(p); // textures.js
  for(const r of [...new Set(UPR.concat(SOLR,FLR))].sort((a,b)=>a-b)){if(nivOff(r))continue;drawFloors(r);drawSolB(r);
    for(const u of UPS)if(u.r===r&&!u.it)SURF[u.c](u.e);} // surfaces au sol de rang > 0 : au-dessus de celles de rang inférieur (ordre vertical commun)
  for(const o of FONTAINES)if(!o.rk&&!nivOff(0)&&vis(...o.bb))drawFontaine(o); // fontaines (fontaines.js) : sur les sols, sous la file, les visiteurs et la voie ; de rang > 0 : liste triée
  // file d'attente (allée réelle, barrières des deux côtés)
  // bordure de la file, sous le garde-corps (même dessin pour toutes les matières, propriétaire 31/12 : « des garde-corps qui traversent le chemin ») : trait d'ombre discret = sol de l'allée assombri (QEDGE_OMBRE, ESTIMÉ),
  // jamais un liseré brun qui se lirait comme une barrière en bois sous le garde-corps (propriétaire 10/12)
  ctx.lineCap='round';horsPieton(()=>{
    for(const [w,P,id,dr] of QWP){ctx.lineCap=dr?'butt':'round';ctx.lineWidth=w+LK.rail.ew;ctx.strokeStyle=LK.qw[id]||LK.q;ctx.stroke(P);ctx.strokeStyle=QEDGE_OMBRE;ctx.stroke(P);}
    drawQwj(LK.rail.ew,QEDGE_OMBRE);
    });
  ctx.lineCap='butt';for(const [w,P,e] of nivOff(0)?[]:QJ.stubs){const T=()=>{ctx.strokeStyle=footFill(e);ctx.lineWidth=w;ctx.stroke(P);};if(solRegle(e))T();else horsPieton(T);} // dans une zone piétonne, la zone est le sol (OzIris, propriétaire 31/12 : carré gris au bout de la file)
    ctx.lineCap='round'; // allées raccordées : sable par-dessus la bordure, sous le sol de la file (QJ)
  for(const [w,P,id,dr] of QWP){ctx.lineCap=dr?'butt':'round';ctx.strokeStyle=LK.qw[id]||LK.q;ctx.lineWidth=w;
    ctx.stroke(P);}ctx.lineCap='round'; // largeur adaptée (QWP), sol du chemin OSM (GAME.look.ways) sinon sol des allées
  drawQwj(0); // limites droites entre matières
  if(QRAILP.length)railDraw(QRAIL,QRAILP,1.2,1); // barrières entre allées collées : ombre, main courante, poteaux (matériau GAME.look.rail, issue #45)
  for(const b of nivOff(0)?[]:OSMQB)railDraw(b.Pa,b.Pp,1.2,1,osmRailM(b)); // barrières OSM le long de la file (matière OSM), à la place du garde-corps du moteur
  drawQSide(QSIDE,QSIDEP); // barrières de délimitation de la file (zones piétonnes)
  drawQSide(QSIDE0,QSIDEP0); // même garde-corps sur tout le reste de la file (propriétaire 23/11, issue #45)
  // barrières de la file : vantail métallique pivotant sur un poteau en bordure de chemin
  ctx.lineCap='butt';
  drawSteps(false);drawMouths(false);
  // ombres portées
  if(dry>.25){
    ctx.fillStyle=`rgba(12,28,14,${.3*dry})`;
    {figee('ombresArbres',Math.round(dry*256)+','+FIGE_GEN,
      (X0,X1,Z0,Z1)=>{ctx.fillStyle=`rgba(12,28,14,${.3*dry})`;ctx.beginPath(); // ombres des arbres : couche figée (météo au 1/256 près) ; un seul tracé : deux ombres ne s'additionnent pas
      for(const t of trees)if(t.x-t.r<X1&&t.x+t.r*3>X0&&t.z-t.r<Z1&&t.z+t.r*3>Z0){
        ctx.moveTo(t.x+t.r*2.117,t.z+t.r*1.543);ctx.ellipse(t.x+t.r*1.25,t.z+t.r*.95,t.r*1.05,t.r*.9,.6,0,2*Math.PI);}ctx.fill();});}
    for(const b of LY.bld){ctx.save();ctx.translate(b.h*SHX,b.h*SHZ);ctx.globalAlpha=bldA(b);ctx.fill(b.p);ctx.restore();}
    partOmbres(); // ombres des parties de bâtiment sans parent, balayées de min_height à height
    for(const a of LY.attO)ombreAtt(ctx,a,dry); // ombre d'un mât (tour de chute, height OSM)
    for(const r of ROCKS){if(nivOff(r.rk))continue;ctx.save();ctx.translate(r.h*SHX*.6,r.h*SHZ*.6);ctx.globalAlpha=.2+.8*rocheA(r);ctx.fill(r.pa);
      ctx.restore();} // ombre du rocher (relief arrondi : ombre plus courte)
    for(const b of BRIDGES){if(nivOff(b.rk))continue;ctx.save();ctx.translate(b.h*SHX,b.h*SHZ);ctx.strokeStyle=`rgba(12,28,14,${.3*dry})`;ctx.lineWidth=b.w;ctx.stroke(b.deck);ctx.restore();}
    ctx.strokeStyle=`rgba(12,28,14,${.26*dry})`;
    appel('dessin','ombres',D); // ombres de la voie, des trains, des passerelles (couche du type)
    if(SITE.draw&&SITE.draw.shadows)SITE.draw.shadows(ctx,dry,API);
    for(const d of decorList()){const i=nivOff(rangOf(d.rang))?null:decorImg(d.src),o=i&&decorShadow(d,i);
      if(o&&vis(d.x+o.x0,d.x+o.x0+o.w,d.z+o.z0,d.z+o.z0+o.h)){ctx.save();ctx.globalAlpha=.3*dry;ctx.drawImage(o.cv,d.x+o.x0,d.z+o.z0,o.w,o.h);
      ctx.restore();}} // ombres des décors images (silhouette)
  }
  // sol de la gare, voie de garage
  appel('dessin','gare',D);if(!nivGare())drawLands(s);drawSteps(true);drawMouths(true);drawQSide(QSIDE2,QSIDEP2);if(!nivGare()){drawBooth(s);
    appel('dessin','portillons',D);} // garage, sol de la gare, portillons : couche du type
  if(COVD.some(c=>covH(c)<.97)){ctx.save(); // couloir couvert (sous la gare, souterrain, sous un rocher) : vu SEULEMENT quand la gare est masquée (sous un simple toit effaçable : dès que le toit s'efface, c.rf)
    ctx.lineCap='butt';for(const c of COVD){if(c.stp||NIVM.size&&nivOff(c.nv()))continue;ctx.globalAlpha=1-covH(c);if(c.dalle){ctx.fillStyle=solCouloir(c);ctx.fill(c.dalle);ctx.strokeStyle=c.q&&LK.rail.grain?LK.rail.c:'#3f434a';lw(.12,.7);ctx.stroke(c.gc);continue;}
      ctx.strokeStyle=c.q?LK.rail.edge:'#2b2824';ctx.lineWidth=c.w+.3;
      ctx.stroke(c.p);} // murs : côtés seulement (bouts droits)
    for(const c of COVD){if(c.stp||c.dalle||NIVM.size&&nivOff(c.nv()))continue;ctx.globalAlpha=1-covH(c);ctx.strokeStyle=solCouloir(c);ctx.lineWidth=c.w;
      ctx.stroke(c.p); // sol : même teinte que le chemin extérieur
      ctx.strokeStyle='rgba(20,18,14,.07)';for(const t of c.tr)ctx.stroke(t);} // ombre du couvert, progressive depuis chaque bout
    for(const e of STEPD){const h=e.cv?stH(e.o):1,c=COVD[e.o.cvi];if(h<=.5&&c&&!c.stp&&!(NIVM.size&&nivOff(nivEsc(e.o)))){ctx.globalAlpha=1-h;drawStep(e);}} // couloir qui est un escalier : ses marches et sa matière par-dessus le sol du couloir
    ctx.globalAlpha=1-hideA;
    if(QUGP.length)railDraw(QUG,QUGP,1,0); // garde-corps des allées souterraines (lot 22) : gare masquée seulement
    ctx.lineCap='round';
    for(const q of COVL){if(NIVM.size&&nivOff(q[2].nv()))continue;const g=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],1.3);g.addColorStop(0,'rgba(255,232,170,.42)');g.addColorStop(1,'rgba(255,232,170,0)');
      ctx.fillStyle=g;ctx.fillRect(q[0]-1.3,q[1]-1.3,2.6,2.6);} // éclairage discret (plafonniers)
    ctx.restore();}
  // personnages
  {for(const v of G.queue)if(!nivV(v))if(!inCovQ(v)||
    inMouth(v.x,v.z))person(v.x,v.z,v.ci,v.ph,v.mv,0,v.hd); // fin d'escalier (MOUTHS) : visiteurs visibles // visiteurs d'un couloir couvert : seulement gare masquée
  for(const k of G.walkers)if(!nivV(k)&&!vrai('surQuai',k)&&!inCov(k.x,k.z))person(k.x,k.z,k.ci,k.ph,true);}
  for(const p of strollers){p.d+=p.v*dt*G.speed;if(p.d>p.f.len||p.d<0){p.v=-p.v;p.d=clamp(p.d,0,p.f.len);}pathPos(p.f.P,p.f.C,p.d,p,p.side);
    if(p.x>x0-1&&p.x<x1+1&&p.z>z0-1&&p.z<z1+1&&!nivV(p))person(p.x,p.z,p.ci,p.ph,G.speed>0);}
  {const r=fournit('revisionEnCours');for(const p of [G.job&&posteTravail(G.job.type),Array.isArray(r)?r:r&&posteTravail('trainRev')])if(p){person(p[0],p[1],C_TECH,.5,true,'#fff3b0');
    person(p[0]+1.1,p[1]+.5,C_TECH,2,true,'#fff3b0');}}
  // bâtiments survolés par la voie (ROOFB, issue #14) : sous la voie, ses poteaux posés sur le toit, les passerelles et les trains ; ombres de la voie, des trains et des passerelles sur le toit
  for(const b of LY.bld)if(b.un&&!nivOff(b.r)){for(const o of LY.part)if(o.par===b)drawPart(o);drawBld(b,s);ctx.globalAlpha=1;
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
  for(const o of FONTAINES)if(o.rk&&vis(...o.bb))items.push({h:-1e9,r:o.rk,font:o}); // sur les sols de son rang, sous la voie de même rang
  const roofs=[...LY.bld.filter(b=>!b.un&&!b.ctl),...LY.bld.filter(b=>!b.un&&b.ctl)],
    decAbove=new Map; // toits dessinés après la voie (plus bas) ; décors images au-dessus de l'un d'eux : dessinés juste après le dernier toit qu'ils dépassent
  for(const d of decorList()){const i=decorImg(d.src),r=Math.hypot(d.w,decorH(d,i))/2;if(!i||!vis(d.x-r,d.x+r,d.z-r,d.z+r))continue;
    const o={h:+d.haut||0,r:rangOf(d.rang),dec:d,img:i};
    let k=-1;roofs.forEach((b,j)=>{if(b.bb[0]<d.x+r&&b.bb[1]>d.x-r&&b.bb[2]<d.z+r&&b.bb[3]>d.z-r&&
      parRang({r:b.r,h:b.h},o)<0)k=j;}); // décors images : rang, puis hauteur, comme la voie et les toits qu'il recouvre
    if(k<0)items.push(o);else decAbove.set(k,[...(decAbove.get(k)||[]),o]);}
  const mxR=items.reduce((m,o)=>Math.max(m,o.r||0),0);for(const g of OTHG)if(g.r<mxR)items.push({h:1e9,r:g.r,oth:g}); // voies voisines sous un objet de rang supérieur
  items.sort(parRang); // ordre vertical commun : rang, puis hauteur à rang égal (tri stable : sans rang, ordre d'avant)
  for(const o of items){
    if(nivObjet(o))continue; // niveau masqué (niveaux.js)
    if(o.vois){o.vois.trace(o.o,s);continue;} // attraction voisine (voisines.js)
    if(o.up){ctx.save();SURF[o.up.c](o.up.e);ctx.restore();if(o.up.c==='foot')pplOn(o.up.e.pts,(o.up.e.fw||FOOT_W)/2+.2);continue;}
    if(o.font){drawFontaine(o.font);continue;}
    if(o.qup){drawQup(o.qup);continue;}
    if(o.oth){drawOthers(o.oth.ps);continue;}
    if(o.rock){drawRock(o.rock);continue;}
    if(o.dec){drawDecor(o.dec,o.img);continue;}
    if(o.stc){drawStruct(o.stc);continue;}
    if(o.br){drawBridge(o.br);continue;}
    for(const e of EXTENSIONS)if(e.dessinObjet&&e.dessinObjet(o,s))break;
  }
  const pplLate=roofA<.5;if(!pplLate&&!nivGare())appel('dessin','quai',D); // personnes du quai : au-dessus de la voie et des trains, sous le toit affiché
  // voies des attractions voisines
  for(const g of OTHG)if(g.r>=mxR&&!nivOff(g.r))drawOthers(g.ps); // place d'avant (au-dessus de tout objet trié de rang inférieur ou égal)
  // arbres
  figee('arbres',FIGE_GEN,(X0,X1,Z0,Z1)=>{
    for(const t of trees)if(t.x-t.r*1.6<X1&&t.x+t.r*1.6>X0&&t.z-t.r*1.6<Z1&&t.z+t.r*1.6>Z0)drawArbre(t);}); // arbres : couche figée
  // barrières de la file (dessinées au-dessus des arbres : elles se cliquent sur la carte)
  for(const g of BARS)if(!nivBar(g))leaf(g,g.t);ctx.lineCap='butt'; // barrières indépendantes (issue #37) : t = 1 fermée (A), 0 ouverte (B)
  // toitures (la gare et le garage s'effacent en zoomant)
  roofA=lerp(roofA,G.roofOff||G.hideSt?0:s>ROOF_ZOOM?.08:1,Math.min(1,dt*5));if(roofA<.004)roofA=0;
  for(const o of LY.part)if(!o.par&&!nivOff(o.rk))drawPart(o); // parties de bâtiment sans parent : avant les toits ; celles d'un bâtiment affiché sont dessinées juste avant son toit (ci-dessous), visibles quand il s'efface
  roofs.forEach((b,j)=>{for(const o of LY.part)if(o.par===b&&!nivOff(o.rk))drawPart(o);drawBld(b,s);
    for(const o of decAbove.get(j)||[]){if(nivObjet(o))continue;ctx.globalAlpha=1;
    drawDecor(o.dec,o.img);}}); // la salle de contrôle (volume prioritaire, au-dessus d'une dalle ou du toit voisin à son niveau) en dernier ; bâtiments survolés par la voie (b.un, ROOFB) : déjà dessinés sous la voie
  ctx.globalAlpha=1;
  // Files couvertes, gare affichée (propriétaire, lot 6) : repère très discret de leur tracé, pointillé fin et clair à faible contraste, par-dessus toits et rochers
  if(COVD.some(c=>c.q&&!c.ug&&covH(c)>.03&&!(NIVM.size&&nivOff(c.nv())))){const d=Math.max(.45,4/cam.s);ctx.save();ctx.lineCap='butt';lw(.14,1.2);
    ctx.setLineDash([d,d]); // tirets clairs puis sombres en alternance : lisible, à peine, sur toit sombre comme sur quai clair
    for(const [c,a,o] of [['#efe8d6',.45,0],['#4a463e',.35,d]]){ctx.strokeStyle=c;ctx.lineDashOffset=o;
      for(const q of COVD)if(q.q&&!q.ug&&!(NIVM.size&&nivOff(q.nv()))){ctx.globalAlpha=a*covH(q);ctx.stroke(q.p);}}
    ctx.setLineDash([]);ctx.lineDashOffset=0;ctx.restore();}
  if(roofA<.6&&SITE.draw&&SITE.draw.underRoof)SITE.draw.underRoof(ctx,roofA,API); // charpente visible sous le toit effacé
  if(pplLate&&!nivGare())appel('dessin','quai',D); // toit effacé : personnes du quai au-dessus du toit, de la charpente et des colonnes
  const al=vrai('alarme'); // gyrophare de la salle de contrôle : défaut signalé par le type
  ctx.fillStyle=al?(Math.sin(clock*9)>0?'#ff2a2a':'#7a0000'):'#3f9a66';const bc=beaconAt();if(bc){ctx.beginPath();ctx.arc(bc[0],bc[1],.2,0,7);ctx.fill();}
  if(SITE.draw&&SITE.draw.landmarks){SITE.draw.landmarks(ctx,s,API);for(const g of BARS)if(!nivBar(g))leaf(g,g.t);ctx.lineCap='butt';}
  for(const g of BARS)if(g.evHi&&!g.off&&!nivBar(g)){
    const k=.55+.45*Math.sin(clock*6),cx=(g.h[0]+g.a[0])/2,
    cz=(g.h[1]+g.a[1])/2; // barrière fermée qui bloque une évacuation (issue #41, evacTick) : halo rouge pulsé jusqu'à son ouverture
    ctx.beginPath();ctx.arc(cx,cz,g.w/2+.9,0,7);ctx.fillStyle=`rgba(220,60,40,${.16*k})`;ctx.fill();ctx.strokeStyle=`rgba(235,70,45,${.55+.4*k})`;lw(.22,2);
      ctx.stroke();} // barrières redessinées au-dessus d'un monument qui enjambe l'entrée (statue de Zeus, issue #10) : elle se clique sur la carte
  if(bolt&&G.flash>.3){const g=ctx.createRadialGradient(bolt.x,bolt.z,0,bolt.x,bolt.z,30);g.addColorStop(0,`rgba(255,255,220,${G.flash})`);
    g.addColorStop(1,'rgba(255,255,220,0)');ctx.fillStyle=g;ctx.fillRect(bolt.x-30,bolt.z-30,60,60);
    ctx.strokeStyle=`rgba(255,250,200,${G.flash})`;lw(.5,1.5);ctx.beginPath();for(const b of bolt.br)b.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
      ctx.stroke();}
}
// Étiquettes de la carte (noms OSM, SITE.labels, GAME.labels) : retirées (propriétaire 15/12 : « supprime l'affichage des étiquettes et leur gestion ») ; anciennes données ignorées.
function drawOverlay(dt){
  ctx.setTransform(DPR,0,0,DPR,0,0);
  const s=cam.s,X=x=>(x-cam.x)*s+VW/2,Z=z=>(z-cam.z)*s+VH/2,w=G.wx.type;
  if(wet>.02){ctx.fillStyle=`rgba(18,26,44,${.42*wet})`;ctx.fillRect(0,0,VW,VH);}
  const vg=ctx.createRadialGradient(VW/2,VH/2,Math.min(VW,VH)*.45,VW/2,VH/2,Math.hypot(VW,VH)*.62);vg.addColorStop(0,'rgba(0,0,0,0)');
    vg.addColorStop(1,'rgba(8,14,10,.34)');ctx.fillStyle=vg;ctx.fillRect(0,0,VW,VH);
  ctx.fillStyle='rgba(255,236,190,.045)';ctx.fillRect(0,0,VW,VH);
  ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='rgba(10,16,28,.75)';
  ctx.font='italic 11px system-ui,sans-serif';ctx.fillStyle='#dfe8d2';
  ctx.font='600 12px system-ui,sans-serif';ctx.fillStyle='#fff';
  const bq=boothLabelAt();if(bq&&s>9&&s<26){ctx.strokeText('Poste de conduite',X(bq[0]),Z(bq[1]));ctx.fillText('Poste de conduite',X(bq[0]),Z(bq[1]));}
  ctx.font=Math.round(clamp(s*1.3,14,24))+'px serif';
  for(let i=emos.length-1;i>=0;i--){const e=emos[i];e.life-=dt*Math.max(1,G.speed);if(e.life<=0){emos.splice(i,1);continue;}ctx.globalAlpha=Math.min(1,e.life);
    ctx.fillText(e.ch,X(e.x),Z(e.z)-10-(2.2-e.life)*10);}
  ctx.globalAlpha=1;
  if(w==='rain'||w==='storm'){ctx.strokeStyle='rgba(215,228,255,.45)';ctx.lineWidth=1;ctx.beginPath();const n=w==='storm'?320:170,ph=clock*900;
    for(let i=0;i<n;i++){const x=(i*127.3+ph*.3)%VW,y=(i*71.9+ph)%VH;ctx.moveTo(x,y);ctx.lineTo(x-3,y+11);}ctx.stroke();}
  if(G.flash>0){ctx.fillStyle=`rgba(255,255,235,${.4*G.flash})`;ctx.fillRect(0,0,VW,VH);}
  appel('dessinEcran'); // panneaux du type par-dessus la carte (synoptique…)
  ctx.textAlign='right';ctx.fillStyle='rgba(255,255,255,.8)';ctx.fillText('Fond de carte © contributeurs OpenStreetMap',VW-8,VH-8);
}
function render(dt){
  clock+=dt;const w=G.wx.type;wet=lerp(wet,w==='storm'?1:w==='warn'?.55:w==='rain'?.45:0,Math.min(1,dt*.8));
  if(cam.follow>=0){const p=fournit('suivi',null,cam.follow),k=Math.min(1,dt*5);if(p){cam.x=lerp(cam.x,p.x,k);cam.z=lerp(cam.z,p.z,k);}
    cam.s=lerp(cam.s,cam.g.s,Math.min(1,dt*3));} // caméra qui suit un véhicule (couche du type)
  else if(cam.g){const k=Math.min(1,dt*4);cam.x=lerp(cam.x,cam.g.x,k);cam.z=lerp(cam.z,cam.g.z,k);cam.s=lerp(cam.s,cam.g.s,k);}
  drawWorld(dt);drawOverlay(dt);
  const S=appel('sons').filter(Boolean),V=S.filter(r=>r.sources).flatMap(r=>r.sources); // véhicules, lift, eau : couches du type ; ambiance : noyau/sons.js
  sfx.update(dt,Object.assign({rumble:0,wind:0,lift:null},...S,{sources:V}));
}
