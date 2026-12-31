'use strict';
/* Ouvrages piétons et rochers : passerelles, couloirs couverts, escaliers. */
/* ══ Ouvrages piétons et rochers (génériques, pilotés par OSM) ══
   Passerelles (f.br : highway + bridge=*, editor/import-osm.js) : tablier, garde-corps, ombre ; au-dessus de la voie si elle la franchit (hauteur = voie + 2,9 m, ESTIMÉE ;
   voie haute de plus de 7 m : la passerelle passe dessous), les visiteurs qui l'empruntent sont redessinés dessus. SITE.bridges[k]={h} force la hauteur (k = rang OSM).
   Rochers (natural=rock|stone fermés) : massif en relief, ombre portée, hauteur ESTIMÉE (voie la plus haute dessous + 2,2 m, sinon 3 m ; SITE.rocks[k]={h}) ;
   voie (OSM.tunnels, under 'rock') et chemins couverts (f.cv) qui le traversent passent dessous : le rocher s'efface au zoom et toits retirés, portails aux extrémités.
   Escaliers (OSM.stairs, ou à défaut highway=steps du décor : STAIRS, engine/queue.js) : marches transversales, garde-corps, marches éclairées vers le haut (incline). */
const offL=(P,d)=>P.map((q,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
  return [q[0]-dz/l*d,q[1]+dx/l*d];});
const dPoly=dPl; // engine/queue.js
// passerelle empruntée par la file : tablier à la largeur dessinée de la file (propriétaire, lot 4 : ouvrages = largeur du chemin qu'ils prolongent), garde-corps compris
const BRIDGES=BRIDGE_DEF.map(b=>{const on=QWS.filter(q=>dPl(q.x,q.z,b.P)<.3);if(on.length)b.w=Math.max(1,Math.min(...on.map(q=>q.w)));const {P,w,h,ty}=b;
  const rk=rangOf(lvOf(b.f)),rt=fournit('rangMinSous',null,P,false,
    w/2+2); // rang de la passerelle et de la voie franchie (ordre vertical commun) : le rang décide, la hauteur départage à rang égal
  return {P,id:b.f.id,sf:tagOf(b.f,'surface'),w,h,rk,deck:mkPath(P),rl:mkPath(offL(P,w/2)),rr:mkPath(offL(P,-w/2)),over:ty>=0&&h>ty||rt!=null&&rk>rt};}); // hauteur : BRIDGE_DEF (engine/queue.js)
// Passerelle hors de la file : cliquable et réglable en largeur comme un chemin (même forme que QWAYS, à part : son sol est le tablier, sans matière réglable)
const PONTS=BRIDGES.filter(b=>b.id&&!QWAYS.some(a=>a.id===b.id)).map(b=>{const f=BRIDGE_DEF.find(d=>d.f.id===b.id).f;return {id:b.id,v:f.v,p:b.P,l:+b.P.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-b.P[i][0],q[1]-b.P[i][1]),0).toFixed(1),
  t:Object.assign({},f.t),k:f.k.slice(8),rk:b.rk,q:false,hw:b.w/2,lg:{w:b.w-.3},pont:1};});
const COVF=OSM.feats.filter(f=>f.cv).map(f=>f.p);
// Couloirs couverts (propriétaire, 2026-11-16, lot 4 : jonctions continues) : sol de la même teinte que le chemin extérieur (la file : pierre, à sa largeur dessinée),
// murs seulement sur les côtés (bouts coupés droit, pas de trait en travers de la jonction), assombrissement progressif sur 1,2 m depuis chaque bout.
const trimPl=(P,d)=>{const C=[0];for(let i=1;i<P.length;i++)C.push(C[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const L=C[C.length-1];if(L<=2*d+.1)return null;
  const at=x=>{let i=1;while(i<P.length-1&&C[i]<x)i++;const k=(x-C[i-1])/((C[i]-C[i-1])||1);return [P[i-1][0]+(P[i][0]-P[i-1][0])*k,P[i-1][1]+(P[i][1]-P[i-1][1])*k,i];};
  const a=at(d),b=at(L-d);return mkPath([[a[0],a[1]]].concat(P.slice(a[2],b[2]),[[b[0],b[1]]]));};
// Niveaux souterrains dans la gare (propriétaire, OzIris, 2026-11-18, issue #19, générique) : un chemin couvert de niveau -1, -2… (f.lv, layer / level OSM < 0)
// qui passe dans l'emprise de la gare (c.ug) n'a AUCUN repère tant que la gare est affichée (ni pointillé, ni visiteurs) ; seul « Masquer la gare » le montre.
const COVSG=SITE.stationPoly||[];
const COVN=OSM.feats.filter(f=>f.cv).map(f=>{const o=STAIRS.find(o=>o.id&&o.id===f.id);return ()=>o?nivEsc(o):lvOf(f)||0;}); // niveau de chaque chemin couvert (niveaux.js)
const COVI=OSM.feats.filter(f=>f.cv).map(f=>f.id);
const COVD=COV.map((P,i)=>{const on=QWS.filter(q=>onPl(q,P,.3));
  return {p:mkPath(P),id:COVI[i],nv:COVN[i],ug:COVLV[i]<0&&COVSG.length>2&&P.some(q=>pipXZ(COVSG,q[0],q[1])),w:on.length?Math.min(...on.map(q=>q.w)):1.9,q:on.length>0,
  tr:[.4,.8,1.2].map(d=>trimPl(P,d)).filter(Boolean)};});
const COVB=COVD.map((c,i)=>{const P=COV[i];let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}const r=c.w/2+.45;
  return {P,r,x0:x0-r,x1:x1+r,z0:z0-r,z1:z1+r};});
// Chemin couvert sous un simple toit effaçable (propriétaire, issue #21, escalier de Zeus) : hors souterrain, hors emprise de la gare (bouts à 1 m près), hors rocher,
// Rocher (propriétaire 24/12, La Revanche des Pirates : « la roche de la file d'attente ne disparaît pas au zoom ») : un rocher qui couvre file, voie ou chemin s'efface comme un toit (rocheA) ;
// un couloir sous un rocher se montre donc avec lui, même s'il finit dans la gare, tant qu'aucun bâtiment non effaçable ne le couvre.
// couvert seulement par des bâtiments effaçables (SITE.fade ou abris b.ab, pas le bâtiment de la gare) : c.rf, il se montre (couloir, escalier, visiteurs) dès que
// son toit s'efface (zoom rapproché, « Toits », « Masquer la gare »), comme le toit lui-même ; les autres couloirs couverts : seulement « Masquer la gare ».
COVD.forEach((c,i)=>{const P=COV[i];if(COVLV[i]<0)return;const S=[];
  for(let j=1;j<P.length;j++){const a=P[j-1],b=P[j],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/.5));
  for(let k=0;k<=n;k++)S.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
  let L=0;const C=S.map((q,j)=>L+=j?Math.hypot(q[0]-S[j-1][0],q[1]-S[j-1][1]):0),M=S.filter((q,j)=>C[j]>1&&C[j]<L-1);if(!M.length)M.push(...S);
  const roc=M.some(q=>ROCKP.some(R=>pipXZ(R,q[0],q[1])));if(!roc&&M.some(q=>COVSG.length>2&&pipXZ(COVSG,q[0],q[1])))return;
  const B=LY.bld.filter(b=>M.some(q=>ctx.isPointInPath(b.p,q[0],q[1])));c.rf=roc?B.every(b=>b.fade):B.length>0&&B.every(b=>b.fade&&!b.st);
  if(c.rf){const m=M[Math.floor(M.length/2)];
    c.stp=STAIRS.some(o=>dPl(m[0],m[1],o.p)<.3);}}); // c.stp : le couloir est un escalier, dessiné par drawSteps (pas de sol de couloir par-dessus)
// Sol d'un chemin dans un bâtiment (propriétaire, 04/12, escalier de Zeus way 1353118268 : « on voit de l'herbe, on devrait voir du béton »). Cause : le sol du bâtiment n'existait que sous une voie
// de train hors circuit (b.fl) ; un escalier / chemin / couloir dans un bâtiment n'avait aucun sol sous lui : toit effacé, le gazon du sol voisin apparaissait autour des marches. Généralisation :
// tout chemin ouvert (highway=footway|steps|path|pedestrian|corridor) dont la moitié au moins des points est dans l'emprise d'un bâtiment (building=* sauf gare et building=roof, building:part),
// ou escalier couvert (OSM.stairs cv : tunnel=building_passage, covered, indoor ; niveau < 0 exclu : couloirs souterrains de la gare), a une bande de sol sous lui : surface OSM (solOf, asphalt = texture
// d'asphalte), sinon béton gris FLOOR ESTIMÉ ; largeur = celle du chemin tel que dessiné, bordure comprise (escalier : width + 0,3 ; allée : footW, largeur d'allée, + bordure 0,6) + SOLB_MARGE de chaque côté ESTIMÉE. Dessinée au rang du chemin (layer / level), seulement quand le toit
// (ou le couloir couvert) s'efface : transparence 1 - bldA (bâtiment rendu effaçable, comme une remise) ou 1 - stH (escalier couvert, même facteur que les marches). Hors bâtiment : rien.
const SOLB_MARGE=.3,SOLB_BETON='#8b8c88';
const SOLB=(()=>{const out=[],B=LY.bld.filter(b=>b.pts&&!b.st&&!b.canopy),PART=OSM.feats.filter(f=>f.k==='building:part'&&f.c&&f.p.length>3).map(f=>f.p),
  FILE=SEGS.map(g=>g.P).concat([(QS.link||[]).concat([ENTRY0])]).filter(P=>P.length>1);
  const samp=P=>{const o=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));
    for(let k=0;k<n;k++)o.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}if(P.length)o.push(P[P.length-1]);return o;};
  const add=(P,w,o,cv,steps)=>{if(!P||P.length<2||(o.qs&&o.qs.length))return;const S=samp(P);
    if(COVSG.length>2&&S.filter(q=>pipXZ(COVSG,q[0],q[1])).length>=S.length*.5)return; // dans la gare : plancher de la gare
    if(S.filter(q=>FILE.some(A=>dPl(q[0],q[1],A)<1.6)).length>=S.length*.8)return; // sur la file : son propre sol
    const m=S[S.length>>1],inB=S.filter(q=>B.some(b=>pipXZ(b.pts,q[0],q[1]))||PART.some(R=>pipXZ(R,q[0],q[1]))).length>=S.length*.5;
    if(!cv&&!inB)return;
    const bs=B.filter(b=>S.some(q=>pipXZ(b.pts,q[0],q[1])));
      if(!cv)for(const b of bs)b.yd=true; // le bâtiment qui abrite le chemin devient effaçable (toit comme celui d'une remise)
    const sf=tagOf(o,'surface'),lv=lvOf(o);if(lv!=null&&lv<0)return;
    out.push({path:mkPath(P),w:0,wf:()=>(typeof w==='function'?w():w)+2*SOLB_MARGE,col:sf?(solOf(sf)||TEX.asph):SOLB_BETON,rk:rangOf(lv),
      h:cv&&steps?()=>stH(o):()=>bs.length?Math.min(...bs.map(bldA)):hideA});};
  for(const o of STAIRS)if(!o.gen)add(o.p,(o.w||1.5)+.3,o,!!o.cv,true);
  for(const f of OSM.feats)if(!f.c&&!f.cv&&!f.br&&!f.in&&/^highway=(footway|path|pedestrian|corridor)$/.test(f.k))add(f.p,()=>fwOf(f)+.6,f,false,false);
  return out;})(),SOLR=[...new Set(SOLB.map(s=>s.rk).filter(r=>r>0))];
const FLR=[...new Set(LY.bld.filter(b=>b.fl&&b.r>0).map(b=>b.r))]; // rangs > 0 portant un sol de bâtiment (drawFloors)
function drawSolB(r){let n=0;for(const s of SOLB)if(s.rk===r&&!(r>0&&nivOff(r))){const a=1-s.h();if(a<.02)continue;if(!n++){ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';}
  ctx.globalAlpha=a;ctx.strokeStyle=s.col;ctx.lineWidth=s.w||(s.w=s.wf());ctx.stroke(s.path);}if(n)ctx.restore();}
const solCouloir=c=>LK.qw[c.id]||(c.q?LK.q:TEX.sand);
const covH=c=>c.rf?Math.min(hideA,roofA):hideA; // 1 = couloir caché, 0 = montré
const inCov=(x,z)=>COVB.some((o,i)=>x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&dPl(x,z,o.P)<o.r&&covH(COVD[i])>=.5); // personne dans un couloir couvert encore caché
// visiteur de la file (issue #29, OzIris 1580105935) : dans un couloir couvert seulement si le tronçon de son allée où il se tient EST un morceau de ce couloir (ses deux
// bouts à moins de 0,3 m du couloir : mêmes nœuds OSM) ; une allée de niveau 0 qui passe au-dessus d'un couloir souterrain, même presque parallèle, garde ses visiteurs dessinés
const segCov=e=>e._cv||(e._cv=e.P.map((b,i)=>{if(!i)return [];const a=e.P[i-1];
  return COV.map((P,k)=>dPl(a[0],a[1],P)<.3&&dPl(b[0],b[1],P)<.3&&dPl((a[0]+b[0])/2,(a[1]+b[1])/2,P)<.3?k:-1).filter(k=>k>=0);}));
const inCovQ=v=>{const e=v.e;if(!e||!e.C||e.P.length<2)return inCov(v.x,v.z);const d=e.len-v.r;let i=1;while(i<e.C.length-1&&e.C[i]<d)i++;
  return segCov(e)[i].some(k=>covH(COVD[k])>=.5);};
const COVL=[];for(const [i0,P] of COV.entries()){let acc=1.2;
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(;acc<=l;acc+=3.5)COVL.push([a[0]+(b[0]-a[0])*acc/l,a[1]+(b[1]-a[1])*acc/l,COVD[i0]]);
  acc-=l;}} // plafonniers des couloirs couverts
// Hauteur ESTIMÉE du rocher : voie en tunnel dessous (OSM.tunnels / SITE.tunnels, prolongés jusqu'aux bords du rocher) la plus haute + 2,2 m ; si une voie SANS tunnel
// le traverse, elle passe PAR-DESSUS : rocher = voie du dessus la plus basse − 0,9 m (au moins voie du dessous + 1,6 m) ; sans voie : 3 m ; SITE.rocks[k]={h} force.
const hRocher=(cf,ty,tu,to)=>cf.h!=null?cf.h:to<1e9?Math.max(to-.9,tu>=0?tu+1.6:0,1):ty>=0?ty+2.2:3;
// Un rocher ne s'efface (au zoom, « Toits », « Masquer la gare ») que s'il cache quelque chose (propriétaire 24/12) : une voie en tunnel, un chemin couvert, la file ou un chemin au sol (même sans étiquette tunnel ; ni pont ni niveau > 0) sur ROCHER_MIN m au moins (ESTIMÉ) ; une voie à l'air libre
// passe par-dessus et un chemin qui le longe ou s'arrête à son bord n'est pas dessous.
const ROCHER_MIN=1,dessousM=(P,C)=>{let L=0;for(let i=1;i<C.length;i++){const a=C[i-1],b=C[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/.25));
  for(let k=0;k<n;k++)if(pipXZ(P,a[0]+(b[0]-a[0])*(k+.5)/n,a[1]+(b[1]-a[1])*(k+.5)/n))L+=l/n;}return L;};
const SOUSR=ROCKP.length?COVF.concat(SEGS.map(g=>g.P),OSM.feats.filter(f=>/^highway=/.test(f.k)&&!f.c&&!f.br&&!(lvOf(f)>0)).map(f=>f.p)):[];
const ROCKS=ROCKP.map((P,k)=>{const m=cen(P);
  let {ty,tu,to,rk}=fournit('hauteurRocher',{ty:-1,tu:-1,to:1e9,rk:0},
  P); // voie dans le rocher : plus haute, plus haute en tunnel, plus basse hors tunnel (couche du type)
  const cf=(SITE.rocks||[])[k]||{},h=hRocher(cf,ty,tu,to),pa=mkPath(P,true),
    inset=mkPath(P.map(q=>[m[0]+(q[0]-m[0])*.55,m[1]+(q[1]-m[1])*.55]),true),
    cov=tu>=0||SOUSR.some(C=>dessousM(P,C)>=ROCHER_MIN),ports=[]; // cov : le rocher cache quelque chose
  for(const C of COVF)for(const [e,f] of [[C[0],C[1]],
    [C[C.length-1],C[C.length-2]]])if(pipXZ(P,e[0],e[1])||dPoly(e[0],e[1],P.concat([P[0]]))<1.2){const dx=e[0]-f[0],dz=e[1]-f[1],l=Math.hypot(dx,dz)||1;
    ports.push({x:e[0],z:e[1],ox:dx/l,oz:dz/l});}
  const ridges=new Path2D;P.forEach((q,i)=>{if(i%2)return;ridges.moveTo(q[0],q[1]);ridges.lineTo(m[0]+(q[0]-m[0])*.55,m[1]+(q[1]-m[1])*.55);});
  return {P,m,h,pa,inset,ridges,cov,ports,rk:rk||0,v:{ty,tu,to}};});
// rocher aussi traversé par la voie d'une attraction voisine (v : hauteurRocher de son type) : même règle, les deux voies réunies
function rocherVoisine(r,k,v){if(!v||!(v.ty>=0))return;const o=r.v;o.ty=Math.max(o.ty,v.ty);o.tu=Math.max(o.tu,v.tu);o.to=Math.min(o.to,v.to);r.rk=Math.max(r.rk,v.rk||0);if(v.tu>=0)r.cov=true;
  r.h=hRocher((SITE.rocks||[])[k]||{},o.ty,o.tu,o.to);}
const rocheA=r=>r.cov?Math.min(hideA,roofA):1; // 1 = rocher plein, 0 = effacé (zoom, « Toits », « Masquer la gare ») ; un rocher qui ne couvre rien reste plein
function drawRock(r){
  const a=.05+.95*rocheA(r); // effacé : presque invisible
  ctx.save();ctx.globalAlpha=a;
  ctx.fillStyle=TEX.rock;ctx.fill(r.pa);ctx.save();ctx.clip(r.pa);
  {const R=Math.max(...r.P.map(q=>Math.hypot(q[0]-r.m[0],q[1]-r.m[1]))),
    g=ctx.createRadialGradient(r.m[0]-R*.25,r.m[1]-R*.2,R*.05,r.m[0],r.m[1],R*1.05); // modelé : sommet éclairé, pied sombre
    g.addColorStop(0,'rgba(240,232,214,.22)');g.addColorStop(.55,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(18,14,10,.38)');ctx.fillStyle=g;ctx.fill(r.pa);}
  ctx.strokeStyle='rgba(255,246,226,.16)';ctx.lineWidth=1.6;ctx.translate(-.5,-.4);ctx.stroke(r.pa);ctx.translate(.5,.4); // arêtes éclairées (soleil au nord-ouest)
  ctx.strokeStyle='rgba(20,16,12,.3)';ctx.lineWidth=2.2;ctx.translate(.7,.55);ctx.stroke(r.pa);ctx.translate(-.7,-.55); // flancs à l'ombre
  ctx.fillStyle='rgba(235,226,206,.1)';ctx.fill(r.inset);ctx.strokeStyle='rgba(30,26,20,.22)';lw(.12,.5);ctx.stroke(r.ridges);ctx.restore();
  ctx.strokeStyle='rgba(44,38,30,.75)';lw(.14,.8);if(a<.5&&!G.hideSt&&!G.roofOff)ctx.globalAlpha=.6;ctx.stroke(r.pa);ctx.restore(); // au zoom : contour de l'emprise, comme un abri
  ctx.save();ctx.globalAlpha=a;for(const p of r.ports){const x0=p.x,z0=p.z,nx=-p.oz,nz=p.ox,hw=.8,
    g=ctx.createLinearGradient(x0-p.ox*1.2,z0-p.oz*1.2,x0+p.ox*.6,z0+p.oz*.6); // portail du chemin couvert
    g.addColorStop(0,'rgba(8,9,12,0)');g.addColorStop(.6,'rgba(8,9,12,.85)');g.addColorStop(1,'rgba(8,9,12,.2)');ctx.fillStyle=g;ctx.beginPath();
    ctx.moveTo(x0+nx*hw-p.ox*1.2,z0+nz*hw-p.oz*1.2);ctx.lineTo(x0+nx*hw+p.ox*.6,z0+nz*hw+p.oz*.6);ctx.lineTo(x0-nx*hw+p.ox*.6,z0-nz*hw+p.oz*.6);
      ctx.lineTo(x0-nx*hw-p.ox*1.2,z0-nz*hw-p.oz*1.2);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(40,35,28,.85)';lw(.22,.8);ctx.beginPath();ctx.moveTo(x0+nx*(hw+.2),z0+nz*(hw+.2));ctx.lineTo(x0-nx*(hw+.2),z0-nz*(hw+.2));
      ctx.stroke();}ctx.restore(); // linteau sombre dans la roche
}
// tablier d'une passerelle : même règle que les chemins (réglage de l'éditeur, sinon surface et colour d'OSM : LK.qw) ; surface sans texture : sa teinte ; sans surface : béton (ESTIMÉ)
const solPasserelle=b=>LK.qw[b.id]||(b.sf?solOf(b.sf)||TEX.asph:QIDS.has(b.id)?LK.q:TEX.stone);
function drawBridge(b){
  ctx.strokeStyle='#57534b';ctx.lineWidth=b.w+.35;ctx.stroke(b.deck);ctx.strokeStyle=solPasserelle(b);ctx.lineWidth=b.w;ctx.stroke(b.deck); // tablier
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
const stairDrawP=o=>{if(!o.app){const L=LANDC.find(c=>c.o===o);if(!L||o.p.length<2)return o.p;
  const w=o.w||1.5,h=w/2,P=o.p.slice(),ti=o.top?P.length-1:0,q=P[o.top?P.length-2:1],T=P[ti];
    const c=(u,v)=>[T[0]+L.ux*u+L.nx*v,T[1]+L.uz*u+L.nz*v];
      LANDG.push({p:[c(-h,h),c(h,h),c(h,-h),c(-h,-h)],q:!!(o.qs&&o.qs.length),o}); // carré de la largeur de l'escalier, centré sur son haut, aligné sur lui
    const l=Math.hypot(T[0]-q[0],T[1]-q[1])||1,k=Math.max(0,l-h)/l;P[ti]=[q[0]+(T[0]-q[0])*k,q[1]+(T[1]-q[1])*k];return P;} // escalier raccourci de w/2 au haut
  const w=o.w||APPW,sh=(APPW-w)/2,a=o.app,P=o.p.map(q=>[q[0]-a.nx*sh,q[1]-a.nz*sh]),T=[a.top[0]-a.nx*sh,a.top[1]-a.nz*sh];
  const h=w/2,c=(u,v)=>[T[0]+a.ux*u+a.nx*v,T[1]+a.uz*u+a.nz*v];
    LANDS.push([c(-h,h),c(h,h),c(h,-h-sh-.8),c(-h,-h-sh-.8)]); // jusqu'au bord du quai (mur de la gare agrandie, oblique, + 0,3 m)
  const R=P.slice(),top=o.top===0?0:R.length-1,nb=o.top===0?1:R.length-2,q=R[nb],l=Math.hypot(R[top][0]-q[0],R[top][1]-q[1])||1,
    k=Math.max(0,l-h)/l; // escalier raccourci de w/2 au sommet
  R[top]=[q[0]+(R[top][0]-q[0])*k,q[1]+(R[top][1]-q[1])*k];return R;};
const marches=(o,P)=>{const w=o.w||1.5,tr=[],mid=P[Math.floor(P.length/2)],m2=P[Math.max(0,Math.floor(P.length/2)-1)],
  inSt=STSP.length>2&&(pipXZ(STSP,P[0][0],P[0][1])||pipXZ(STSP,P[P.length-1][0],P[P.length-1][1])||pipXZ(STSP,(mid[0]+m2[0])/2,(mid[1]+m2[1])/2));let acc=0,tot=0;
  for(let i=1;i<P.length;i++)tot+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
    for(let d=(.3-acc%.3)%.3;d<=l;d+=.3){const x=a[0]+dx/l*d,z=a[1]+dz/l*d,u=(acc+d)/(tot||1);
      tr.push([x+nx*w/2,z+nz*w/2,x-nx*w/2,z-nz*w/2,o.top===1?u:o.top===0?1-u:.5]);}acc+=l;}
  return {P,base:mkPath(P),rl:mkPath(offL(P,w/2)),rr:mkPath(offL(P,-w/2)),tr,w,inSt,q:!!(o.qs&&o.qs.length),cv:!!o.cv,o};},STEPD=STAIRS.map(o=>marches(o,stairDrawP(o))); // marches(o, tracé dessiné)
// Fin d'escalier (propriétaire, OzIris, 2026-11-18, issue #19, générique) : un escalier couvert / souterrain (OSM.stairs cv, lv) dont le HAUT (o.top : incline, sinon
// déduit) ne touche aucun autre chemin couvert débouche au niveau du sol (transition -1 → 0). Gare affichée, l'escalier entier est caché (drawSteps) mais ses
// dernières marches restent visibles : trémie de MOUTH_L m (ESTIMÉ, ≈ 6 marches) au haut, marches de plus en plus sombres vers le bas, murs latéraux, garde-corps
// sur les côtés et en travers du bas de la trémie ; les visiteurs qui y montent sont dessinés. « Masquer la gare » : escalier entier, comme avant.
// L'escalier est reconnu parmi les couloirs par son id : son tracé y est au centimètre, dans OSM.stairs au décimètre (comparés point à point, il se prenait pour un autre couloir et disparaissait : OzIris, 31/12).
const MOUTH_L=1.8;
const MOUTHS=STAIRS.filter(o=>o.cv&&o.bas<0&&o.top>=0&&o.p.length>1).map(o=>{const P=o.top?o.p.slice():o.p.slice().reverse(),T=P[P.length-1]; // P : du bas vers le haut
  if(COV.some((C,i)=>!(o.id&&COVI[i]===o.id)&&dPl(T[0],T[1],C)<.3))return null; // haut sur un autre couloir : pas de débouché
  let tot=0;for(let i=1;i<P.length;i++)tot+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);const L=Math.min(MOUTH_L,tot*.7),R=[T];let acc=0;
  for(let i=P.length-1;i>0&&acc<L;i--){const a=P[i],b=P[i-1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-9,k=Math.min(1,(L-acc)/l);
    R.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);acc+=l*k;}
  const Q=R.reverse(),w=o.w||1.2,h=w/2,tr=[];let d0=0;const n=Q.length;
  for(let i=1;i<n;i++){const a=Q[i-1],b=Q[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
    for(let d=(.3-d0%.3)%.3;d<=l;d+=.3){const x=a[0]+dx/l*d,z=a[1]+dz/l*d;tr.push([x+nx*h,z+nz*h,x-nx*h,z-nz*h,(d0+d)/(acc||1)]);}d0+=l;}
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
