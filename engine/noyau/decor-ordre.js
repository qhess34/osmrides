'use strict';
/* Ordre vertical commun et décors en images. */
/* ══ Ordre vertical commun (propriétaire 27/11 « seul compte qui est au-dessus de qui », 1/12 « layer sert juste à savoir les positions verticales » ; docs/ref/decor.md) ══
   Rang = rangOf(lvOf(f)) (carte.js). Lignes au sol de rang > 0 (allées, canaux, routes, haies) : retirées des passes au sol et redessinées après elles, rang par rang, dans le
   même ordre de passes (UPS, e.up). Toute surface de rang > 0 (ligne ou zone) qui recouvre une voie (circuit, garage : rangMinSous du type) ou une voie voisine de rang inférieur
   entre dans la liste triée de la voie (u.it : rang, h = -1e9, au-dessus de tout ce qui est de rang inférieur, sous la voie de même rang), ses visiteurs redessinés dessus.
   Zone fermée de rang > 0 sans voie dessous (zone piétonne, pelouse, eau…) : passe d'avant, rang ignoré entre zones au sol (choix laissé au propriétaire, 1/12).
   Voies voisines (OSM.others, niveau OSM.othersLv, absent = 0) : groupées par rang ; un groupe dont le rang est inférieur à celui d'un objet trié entre dans la liste triée, sinon
   il reste dessiné après la voie et les personnes du quai (place d'avant). Calculé une fois ; sans tag, rien ne change. */
const UPC=['sol','footA','lawn','forest','dirt','asph','aire','water','canal','pier','road','foot','hedge'], // ordre des passes au sol (inchangé)
  UPD={canal:2.5,road:2.6,foot:FOOT_W/2,hedge:.65,pier:.5}; // demi-largeur d'une ligne pour le recouvrement (dessin : 5 m, 5,2 m, FOOT_W, 1,3 m)
const OTH=(OSM.others||[]).map((P,i)=>({P:P.p||P,r:rangOf(Array.isArray(OSM.othersLv)?OSM.othersLv[i]:null),id:((OSM.src&&OSM.src.others||[])[i]||[])[0]})).filter(o=>!onYard(o.P));
const OTHG=[...new Set(OTH.map(o=>o.r))].sort((a,b)=>a-b).map(r=>({r,ps:OTH.filter(o=>o.r===r).map(o=>mkPath(o.P))}));
const drawOthers=ps=>{ctx.strokeStyle='#3d4148';ctx.lineWidth=1.5;for(const p of ps)ctx.stroke(p);ctx.strokeStyle='#9299a3';ctx.lineWidth=.8;
  for(const p of ps)ctx.stroke(p);};
const roadEdge=p=>{const w=p.vw||4.4;ctx.strokeStyle=p.vc?'rgba(70,58,42,.4)':'#6f7176';ctx.lineWidth=w+w*.15+.35;
  ctx.stroke(p);}, // bordure puis surface (deux passes pour que les carrefours se fondent) ; marquage après
  roadFill=p=>{const w=p.vw||4.4;ctx.strokeStyle=(p.id&&LK.qw[p.id])||p.vc||TEX.asph;ctx.lineWidth=w;ctx.stroke(p);if(p.vm)voieMarque(ctx,p,p.vm,w);};
const SURF={footA:p=>{ctx.fillStyle=TEX.sand;ctx.fill(p);},lawn:p=>{ctx.fillStyle=TEX.lawn;ctx.fill(p);},forest:f=>{ctx.fillStyle=TEX.wood;ctx.fill(f.p);},
  dirt:p=>{ctx.fillStyle=TEX.dirt;ctx.fill(p);},
  asph:p=>{ctx.fillStyle=TEX.asph;ctx.fill(p);},sol:p=>{ctx.fillStyle=p.sc;ctx.fill(p);},
    aire:p=>{ctx.fillStyle=p.sc||TEX.asph;ctx.fill(p);if(p.att)drawAtt(ctx,p);if(p.ed){ctx.strokeStyle='rgba(40,32,20,.55)';lw(.12,.8);ctx.stroke(p);}},
    water:p=>{ctx.strokeStyle='#b8ad8c';lw(1.6,1);ctx.fillStyle=TEX.water;ctx.stroke(p);ctx.fill(p);},canal:p=>{ctx.strokeStyle=TEX.water;ctx.lineWidth=5;ctx.stroke(p);},
  pier:p=>{ctx.fillStyle='#9a7b55';ctx.fill(p);},road:p=>{horsPieton(()=>roadEdge(p));roadFill(p);},
  foot:p=>{if(p.quai&&!solRegle(p))return;if(p.pal)return palier(p);const w=p.fw||(p.fw=footW(p.pts));ctx.lineCap=p.int?'butt':'round';
    if(!p.trap){const [R,N]=trapAllee(p,p.pts,w);p.trap=[[w,N.length?mkPath(R):p]].concat(N.map(q=>[q[4],mkPath([[q[0],q[1]],[q[2],q[3]]])]));} // trapèze vers un chemin ou un escalier plus étroit
    const T=k=>{for(const [l,q] of p.trap){ctx.lineWidth=l+k;ctx.stroke(q);}};
    ctx.strokeStyle='#a89a78';if(!p.int)horsPieton(()=>T(.6));ctx.strokeStyle=footFill(p);T(0);},
  hedge:p=>drawHaie(p)};
/* Allée en intérieur (propriétaire 30/12, OzIris, sortie : « j'ai encore un chemin de terre en intérieur ») : tout son tracé est dans un bâtiment OSM qui a un sol (b.fl) ou sur le sol du quai (rangQuaiSous du type). Elle garde sa surface, sans liseré
   de terre ni bouts ronds (p.int). Posée sur le quai sans passer au-dessus d'une voie, c'est le sol du quai (p.quai) : rien à dessiner, sauf une matière choisie dans l'éditeur (solRegle). */
const enInterieur=P=>{if(P.length<2)return false;const B=LY.bld.filter(b=>b.fl&&!b.canopy);
  for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],n=Math.max(1,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/.5));
    for(let k=0;k<=n;k++){const x=a[0]+(c[0]-a[0])*k/n,z=a[1]+(c[1]-a[1])*k/n;if(!B.some(b=>pipXZ(b.pts,x,z))&&fournit('rangQuaiSous',null,[[x,z],[x+.01,z]])==null)return false;}}return true;};
for(const p of LY.foot)p.int=enInterieur(p.pts||[]);
// Palier : allée de rang > 0 au bout d'un escalier (propriétaire 30/12, Pégase Express : « pourquoi y a encore des chemins en terre et larges en étage ? ») : sa `width` OSM, sinon largeur de l'escalier
// le plus large qui y arrive (PAL_MIN à EXIT_STW, ESTIMÉ), bouts carrés, rive de béton sombre ; jamais la largeur, les bouts ronds ni la bordure de sable d'une allée extérieure.
const PAL_MIN=1;
// Rive et garde-corps comme ceux des escaliers, ouverts où un escalier ou une autre allée arrive ; l'escalier s'arrête au bord du palier (propriétaire 30/12 : « l'escalier de sortie et la plateforme sont pas beaux »).
function palier(p){ctx.save();ctx.translate(PAL_OMBRE,PAL_OMBRE);ctx.fillStyle='rgba(12,14,18,.22)';ctx.fill(p.dalle);ctx.translate(-PAL_OMBRE,-PAL_OMBRE);
  ctx.fillStyle=footFill(p);ctx.fill(p.dalle);ctx.lineCap='butt';ctx.lineJoin='miter';ctx.strokeStyle='rgba(60,56,48,.3)';lw(.05,.4);ctx.stroke(p.dalle);
  ctx.strokeStyle='#3f434a';lw(.09,.7);ctx.stroke(p.gc);ctx.restore();}
// dans la bande de demi-largeur d le long de P, bouts coupés droit
const dansBande=(x,z,P,d)=>P.some((b,i)=>{const a=P[i-1];if(!a)return false;const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l;return u>-.1&&u<l+.1&&Math.abs((x-a[0])*(b[1]-a[1])-(z-a[1])*(b[0]-a[0]))/l<d;});
const PAL_OMBRE=.16; // m, ESTIMÉ
function palierGeom(p,E){const h=p.fw/2,H=p.ws,bord=(P,s)=>H?offL(P,1).map((q,i)=>[P[i][0]+(q[0]-P[i][0])*s*H[i]/2,P[i][1]+(q[1]-P[i][1])*s*H[i]/2]):offL(P,h*s),P=p.pts.map(q=>[q[0],q[1]]),n=P.length;
  // direction du palier à un bout (0 : début, 1 : fin), vers l'extérieur
  const dir=k=>{const a=P[k?n-1:0],b=P[k?n-2:1],l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;return [(a[0]-b[0])/l,(a[1]-b[1])/l];},D=[dir(0),dir(1)],flanc=[null,null];
  for(const o of E)for(const f of [0,1]){const S=o.p,e=S[f?S.length-1:0],g=S[f?S.length-2:1],k=[0,1].find(k=>Math.hypot(P[k?n-1:0][0]-e[0],P[k?n-1:0][1]-e[1])<.3);if(k==null)continue;
    const l=Math.hypot(g[0]-e[0],g[1]-e[1])||1,c=Math.abs((g[0]-e[0])*D[k][0]+(g[1]-e[1])*D[k][1])/l;if(c>.7)continue; // dans le prolongement : bout à bout
    // en travers : le palier va jusqu'au flanc extérieur de l'escalier et en suit la direction (propriétaire 31/12 : bouts décalés de leurs escaliers) ; l'escalier s'arrête à son bord
    {const u=[(g[0]-e[0])/l,(g[1]-e[1])/l],s=-u[1]*D[k][0]+u[0]*D[k][1]>0?1:-1,q=(o.w||1.5)/2;if(!flanc[k]||q>flanc[k].q)flanc[k]={q,u,p:[e[0]-u[1]*q*s,e[1]+u[0]*q*s]};}
    const d=STEPD.find(q=>q.o===o),t=Math.min(l*.8,h);if(!d||f===o.top&&LANDC.some(q=>q.o===o))continue;const R=d.P.slice(),i=f?R.length-1:0;R[i]=[e[0]+(g[0]-e[0])/l*t,e[1]+(g[1]-e[1])/l*t];Object.assign(d,marches(o,R));}
  const G=bord(P,1),R=bord(P,-1);
  for(const k of [0,1]){const f=flanc[k],d=D[k];if(f)for(const L of [G,R]){const c=L[k?n-1:0],q=d[0]*f.u[1]-d[1]*f.u[0],t=((f.p[0]-c[0])*f.u[1]-(f.p[1]-c[1])*f.u[0])/q;L[k?n-1:0]=[c[0]+d[0]*t,c[1]+d[1]*t];}}
  const C=G.concat(R.reverse());p.dalle=mkPath(C,true);p.gc=new Path2D;
  const X=E.map(o=>[(STEPD.find(q=>q.o===o)||{P:o.p}).P,(o.w||1.5)/2]).concat(LY.foot.filter(f=>f.id&&f.id!==p.id&&f.rk>0&&f.pts&&f.pts.length>1&&[p.pts[0],p.pts[n-1]].some(q=>dPl(q[0],q[1],f.pts)<.3)).map(f=>[f.pts,(f.fw||FOOT_W)/2]),
    p.couloir?QWAYS.filter(a=>a.id!==p.id&&[p.pts[0],p.pts[n-1]].some(q=>dPl(q[0],q[1],a.p)<.3)).map(a=>[a.p,a.hw+.15]):[]); // couloir couvert : ouvert aussi vers les chemins au sol qui le prolongent
  let on=false;for(let i=0;i<C.length;i++){const a=C[i],b=C[(i+1)%C.length],m=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.05));
    for(let k=0;k<=m;k++){const x=a[0]+(b[0]-a[0])*k/m,z=a[1]+(b[1]-a[1])*k/m,v=!X.some(q=>dansBande(x,z,q[0],q[1]-.02));if(v)on?p.gc.lineTo(x,z):p.gc.moveTo(x,z);on=v;}}}
for(const p of LY.foot){if(!(p.rk>0)||!p.id||p.cl)continue;const a=QWAYS.find(o=>o.id===p.id);if(!a)continue;const lg=largeurDe(a).w; // largeur réglée ou lue dans OSM (largeurs.js), gardée telle quelle
  const E=STAIRS.filter(o=>o.p.length>1&&[o.p[0],o.p[o.p.length-1]].some(e=>dPl(e[0],e[1],a.p)<.3));if(!E.length)continue;
  p.pal=E;p.fw=lg||clamp(Math.max(...E.map(o=>o.w||0)),PAL_MIN,EXIT_STW);a.hw=p.fw/2+.08;a.lg={w:p.fw};}
for(const p of LY.foot)if(p.pal){palierGeom(p,p.pal);p.pal=1;}
// Couloir couvert au bout d'un escalier (sous la gare) : même palier (propriétaire 31/12, Pégase Express : « encore un souci d'affichage dans l'angle »), jusqu'au flanc de l'escalier, garde-corps ouverts
COVD.forEach((c,i)=>{const P=COV[i];if(P.length<2||c.stp||STAIRS.some(o=>o.id&&o.id===c.id))return;
  const E=STAIRS.filter(o=>o.p.length>1&&[o.p[0],o.p[o.p.length-1]].some(e=>[P[0],P[P.length-1]].some(q=>Math.hypot(e[0]-q[0],e[1]-q[1])<.3)));
  // largeurs point par point : celles de la file (trapèzes compris), sinon la largeur de l'allée, resserrée vers un escalier plus étroit dans son prolongement
  let T=c.q?QWS.filter(q=>onPl(q,P,.1)):[];if(T.some((q,i)=>i&&(q.pi!==T[0].pi||ecartFile(T[i-1],q)>.8)))T=[];
  if(!T.length){const f=LY.foot.find(f=>f.id&&f.id===c.id),w=f?f.fw||(f.fw=footW(f.pts)):c.w;c.w=w;
    P.forEach((q,j)=>{const a=P[j-1];if(!a){T.push({x:q[0],z:q[1],w});return;}const l=Math.hypot(q[0]-a[0],q[1]-a[1]),n=Math.max(1,Math.ceil(l/.5));for(let k=1;k<=n;k++)T.push({x:a[0]+(q[0]-a[0])*k/n,z:a[1]+(q[1]-a[1])*k/n,w});});
    for(const fin of [0,1]){const e=fin?T[T.length-1]:T[0],v=fin?T[T.length-2]:T[1],l=ecartFile(v,e)||1;for(const o of E){const s=Math.hypot(o.p[0][0]-e.x,o.p[0][1]-e.z)<.3?[o.p[0],o.p[1]]:[o.p[o.p.length-1],o.p[o.p.length-2]];
      if(Math.hypot(s[0][0]-e.x,s[0][1]-e.z)<.3&&((e.x-v.x)*(s[1][0]-s[0][0])+(e.z-v.z)*(s[1][1]-s[0][1]))/l/(Math.hypot(s[1][0]-s[0][0],s[1][1]-s[0][1])||1)>.7)e.w=Math.min(e.w,o.w||1.5);}}
    T.forEach(q=>{q.pi=0;});resserre(T);}
  const varie=T.some(q=>Math.abs(q.w-T[0].w)>.05);if(!E.length&&!varie)return;
  const g=varie?{id:c.id,pts:T.map(q=>[q.x,q.z]),fw:Math.max(...T.map(q=>q.w)),ws:T.map(q=>q.w)}:{id:c.id,pts:P,fw:T[0].w};g.couloir=1;palierGeom(g,E);c.dalle=g.dalle;c.gc=g.gc;});
const UPS=(()=>{const U=[],dn=P=>{const o=[];
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
  for(let k=0;k<n;k++)o.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}if(P.length)o.push(P[P.length-1]);return o;};
  for(const c of UPC)for(const e of LY[c]){if(!(e.rk>0))continue;
    const P=e.pts||[],cl=e.cl&&P.length>3,d=c==='road'&&e.vw?e.vw/2:UPD[c]||0,lo=fournit('rangMinSous',null,P,cl,d),
    qu=c==='foot'||c==='road'?fournit('rangQuaiSous',null,P):null; // qu : chemin sur un sol de quai
    const on=Q=>dn(Q).some(q=>cl?pipXZ(P,q[0],q[1]):dPl(q[0],q[1],P)<d+.8);
    const it=lo!=null&&lo<e.rk||qu!=null&&qu<e.rk||OTH.some(o=>o.r<e.rk&&on(o.P));
    if(!it&&e.cl)continue; // zone fermée (zone piétonne, pelouse, bois, eau…) sans voie dessous : passe d'avant, rang ignoré entre surfaces au sol (choix réservé au propriétaire, journal 1/12)
    e.up=1;if(c==='foot')e.quai=e.int&&qu!=null&&lo==null;U.push({c,e,r:e.rk,it});}
  return U;})(),UPR=[...new Set(UPS.filter(u=>!u.it).map(u=>u.r))].sort((a,b)=>a-b);
// marcheur qui passe SOUS (ou coupe) l'allée relevée P sans la suivre : hors d'elle un peu avant et un peu après (propriétaire 23/12, sortie de Menhir Express sous la file). av(d) : son trajet à d m (d < 0 : derrière)
const passeDessous=(P,hw,av)=>[-1,1].every(k=>{const q=av(k*(hw*1.6+.5));return dPoly(q[0],q[1],P)>=hw;});
const trajetA=k=>d=>{const n=d<0?-1:1,T=k.pts;let x=k.x,z=k.z,l=Math.abs(d),dx=0,dz=0;
  for(let i=n>0?k.i:k.i-1;i>=0&&i<T.length;i+=n){const m=Math.hypot(T[i][0]-x,T[i][2]-z);if(m>.01){dx=(T[i][0]-x)/m;dz=(T[i][2]-z)/m;}if(m>=l)return [x+dx*l,z+dz*l];l-=m;x=T[i][0];z=T[i][2];}
  if(!dx&&!dz){const q=T[Math.min(k.i,T.length-1)],m=Math.hypot(q[0]-k.x,q[2]-k.z)||1;dx=(q[0]-k.x)/m*n;dz=(q[2]-k.z)/m*n;}return [x+dx*l,z+dz*l];}; // au bout du trajet : tout droit
const pplOn=(P,hw,sauf)=>{for(const v of G.queue)if(!nivV(v)&&dPoly(v.x,v.z,P)<hw&&!(sauf&&sauf(v)))person(v.x,v.z,v.ci,v.ph,v.mv,0,v.hd);
  for(const k of G.walkers)if(!nivV(k)&&dPoly(k.x,k.z,P)<hw&&(k.kind==='wait'||k.kind==='evac'||!passeDessous(P,hw,trajetA(k))))person(k.x,k.z,k.ci,k.ph,true); // wait, evac : dans la file
  for(const p of strollers)if(!nivV(p)&&dPoly(p.x,p.z,P)<hw&&!passeDessous(P,hw,d=>{const o={};pathPos(p.f.P,p.f.C,clamp(p.d+d,0,p.f.len),o,p.side);return [o.x,o.z];}))person(p.x,p.z,p.ci,p.ph,G.speed>0);}; // visiteurs d'une allée de rang > 0 dessinée dans la liste triée
/* ── Décors en fichiers image (propriétaire 03/12 ; docs/ref/decor.md « Décors images ») : GAME.decors=[{id, src, x, z, w, h?, angle, haut, rang?}], posés dans l'éditeur.
   Image PNG transparente ou SVG (src relatif à jeu.html : img/decors/…), centrée en (x, z), w × h m (h absent : proportions de l'image), tournée de angle degrés (sens horaire
   vu du ciel), haut = hauteur de l'objet en m (ombre seulement), rang = ordre vertical commun (0 par défaut ; trié avec la voie : rang, puis haut). Relu à chaque image
   (l'éditeur modifie GAME en place). Chargement par Image() (file:// : ni fetch ni lecture de pixels). Ombre : silhouette (canal alpha) étirée du sol à `haut` dans la
   direction du soleil (SHX, SHZ, comme les bâtiments), intensité selon la météo (dry) ; rendue une fois dans un canevas, refaite si l'image change de taille ou d'angle. */
const DECOR_IMG=new Map(),DECOR_SH=new WeakMap(),DSH_PX=8; // DSH_PX : px par m du canevas d'ombre (ESTIMÉ : ombre douce, coût faible)
function decorImg(src){let i=DECOR_IMG.get(src);if(!i){i=new Image();i.onload=()=>{i.ok=true;};i.onerror=()=>{i.bad=true;};i.src=src;DECOR_IMG.set(src,i);}
  return i.ok?i:null;} // null tant que l'image n'est pas chargée
const decorBon=d=>d&&typeof d.src==='string'&&isFinite(d.x)&&isFinite(d.z)&&d.w>0;
const decorList=()=>(Array.isArray(GM.decors)?GM.decors.filter(decorBon):[]).concat(...appel('decorsVoisins')); // les nôtres, puis ceux des attractions voisines (voisines.js)
const decorH=(d,i)=>d.h>0?d.h:d.w*(i&&i.naturalWidth&&i.naturalHeight?i.naturalHeight/i.naturalWidth:
  1); // hauteur de l'image au sol (m) : h, sinon proportions de l'image
function drawDecor(d,i,c){const h=decorH(d,i);c=c||ctx;c.save();c.translate(d.x,d.z);c.rotate((+d.angle||0)*Math.PI/180);try{c.drawImage(i,-d.w/2,-h/2,d.w,h);}catch(e){}
  c.restore();}
function decorShadow(d,i){const H=+d.haut||0;if(!(H>0))return null;const h=decorH(d,i),A=+d.angle||0,key=[d.src,d.w,h,A,H].join('|');let o=DECOR_SH.get(d);
  if(o&&o.key===key)return o;
  const a=A*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),ex=(c*d.w+s*h)/2,ez=(s*d.w+c*h)/2,ox=H*SHX,oz=H*SHZ;
  const x0=-ex+Math.min(0,ox),x1=ex+Math.max(0,ox),z0=-ez+Math.min(0,oz),z1=ez+Math.max(0,oz),k=Math.min(DSH_PX,2048/Math.max(x1-x0,z1-z0));
  const cv=document.createElement('canvas');cv.width=Math.max(1,Math.ceil((x1-x0)*k));cv.height=Math.max(1,Math.ceil((z1-z0)*k));const g=cv.getContext('2d');
  const n=Math.min(64,Math.max(1,Math.ceil(Math.hypot(ox,oz)*k))); // silhouette répétée du sol (j = 0) au sommet (j = n) : un pas par pixel du canevas
  for(let j=0;j<=n;j++){g.setTransform(k,0,0,k,(ox*j/n-x0)*k,(oz*j/n-z0)*k);drawDecor({x:0,z:0,w:d.w,h,angle:A},i,g);}
  g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-in';g.fillStyle='rgb(12,28,14)';
    g.fillRect(0,0,cv.width,cv.height); // canal alpha seul, teinte des autres ombres
  o={key,cv,x0,z0,w:x1-x0,h:z1-z0};DECOR_SH.set(d,o);return o;}
