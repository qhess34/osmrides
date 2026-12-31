'use strict';
/* Apparence de la file et des quais, salle de contrôle, barrières. */
const PLAT_COL=SITE.platCol||'#d6d1c6';
// Apparence de la file et des quais réglée dans l'éditeur (issue #45, docs/ARCHITECTURE.md D11) : GAME.look = {queue:{col, tex}, plat:{col, tex}, rail, gate}, chaque clé
// facultative ; priorité GAME > SITE (SITE.platCol) > défaut du moteur ; sans GAME.look, rendu strictement identique (TEX.stone, PLAT_COL, garde-corps métal, portillons
// vert / rouge). Relu à chaque image (drawWorld, look()) : l'éditeur l'applique à chaud. Textures générées ici (aucun fichier image), couleurs sourdes ESTIMÉES (pas relevées) :
// concrete béton, asphalt asphalte, sand sable stabilisé, pavers pavés (25 x 12,5 cm, appareil en quinconce), deck platelage bois (lames de 15 cm),
// metal tôle larmée (larmes croisées, tôles de 2 x 1 m), galva caillebotis galvanisé (panneaux de 1 m, mailles élargies pour rester lisibles). Sol de la file : motif
// dans les axes du plan ; sol des quais : motif tourné dans l'axe de la gare (lames de platelage et joints de béton en travers de la voie). Quai avec une couleur et sans
// texture : béton lissé comme aujourd'hui (rayures TEX.rows), dans cette couleur. rail : matériau des garde-corps et clôtures de file (metal = actuel ; wood main courante et
// poteaux en bois ; stone muret de pierre avec chaperon clair, piliers), vantaux des barrières pivotantes GAME.barriers assortis (pierre : vantail en fer sombre entre piliers
// de pierre). gate : couleur des vantaux des portillons du quai (et de leur clôture fixe sur la ligne des portillons) ; leur état reste lisible (angle d'ouverture, voyant
// vert / rouge sur le poteau-pivot).
const FLOOR_DEF={concrete:'#bdb8ad',asphalt:'#6f7175',sand:'#c6b48f',pavers:'#8f8577',deck:'#8a6c4c',metal:'#7d8489',galva:'#9aa09f'},FLOOR_PX=32,FLOOR_N=256; // 32 px par m, motif de 8 m
const QEDGE_OMBRE='rgba(20,20,18,.32)'; // bordure de file sous un garde-corps métal : ombre discrète sur le sol de l'allée (ESTIMÉ)
const RAILM={metal:{c:'#4a4f56',k:1,hi:'rgba(205,210,214,.5)',hk:1,post:'#2f3338',pk:1,edge:'#56575a',ew:.3,lf:'#4f555c',lfh:'#aeb5bd',lfp:'#23262b',axe:.12,but:.08},
  wood:{c:'#7d6348',k:1.15,hi:'rgba(222,200,166,.3)',hk:.7,post:'#54402b',pk:1.05,edge:'#54402a',ew:.34,lf:'#7d6348',lfh:'rgba(222,200,166,.45)',lfp:'#54402b',axe:.12,but:.1,grain:1},
  stone:{c:'#8d877b',k:1.9,hi:'rgba(214,208,196,.7)',hk:2.2,post:'#777166',pk:1.6,edge:'#7a7468',ew:.45,lf:'#3a3d40',lfh:'#6d7277',lfp:'#8d877b',
    axe:.25,but:.2}}; // largeurs ESTIMÉES (muret ≈ 30 cm) ; axe, but : côté (m, ESTIMÉ) du poteau-pivot et des butoirs d'une barrière pivotante (poteau 8 à 12 cm, pilier de pierre 20 à 25 cm)
/* Garde-corps peints (propriétaire 31/12 : « on doit pouvoir aussi la couleur ») : GAME.look.railCol, sinon colour des barrières de file d'OSM. La matière garde son dessin ; poteaux, bords et vantaux
   suivent la teinte, assombrie ou éclaircie (rapports ESTIMÉS). */
const TEINTR=new Map,nuance=(c,k)=>'#'+[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16);return clamp(Math.round(k<0?v*(1+k):v+(255-v)*k),0,255).toString(16).padStart(2,'0');}).join('');
function teinteRail(m,c){if(!c)return m;const k=m.c+c;if(!TEINTR.has(k))TEINTR.set(k,Object.assign({},m,{c,post:nuance(c,-.38),edge:nuance(c,-.28),hi:'rgba(255,255,255,.24)',lf:c,lfh:nuance(c,.35),lfp:nuance(c,-.5)}));return TEINTR.get(k);}
const FLOORC={};
function floorTex(kind,col,rot,joints){const key=kind+col+rot+(joints?1:0);if(FLOORC[key])return FLOORC[key];
  const n=FLOOR_N,P=FLOOR_PX,c=motif('sol|'+kind+col+(joints?1:0),
    c=>{let sd=7;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;c.width=c.height=n;const x=c.getContext('2d');
  const [R,Gc,B]=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16)),sh=k=>`rgb(${clamp(R+k,0,255)|0},${clamp(Gc+k,0,255)|0},${clamp(B+k*.9,0,255)|0})`;
  x.fillStyle=kind==='pavers'?sh(-38):kind==='deck'?sh(-55):kind==='galva'?sh(-72):col;x.fillRect(0,0,n,n); // joints plus sombres (pavés, lames)
  const blobs=(cnt,r0,r1,k,a)=>{for(let i=0;i<cnt;i++){const px=r()*n,pz=r()*n,rr=r0+r()*(r1-r0);x.fillStyle=k>0?`rgba(255,250,235,${a})`:`rgba(30,26,20,${a})`;
    for(const ox of [-n,0,n])for(const oz of [-n,0,n]){x.beginPath();x.ellipse(px+ox,pz+oz,rr,rr*(.5+r()*.5),r()*3,0,7);x.fill();}}};
  if(kind==='pavers'){const w=P/4,h=P/8;for(let j=0;j<n/h;j++)for(let i=-1;i<n/w;i++){const o=(j%2)*w/2;x.fillStyle=sh((r()-.5)*22);x.fillRect(i*w+o+.5,j*h+.5,w-1,h-1);}}
  else if(kind==='deck'){const h=P*.15;let j=0;
    for(let y=0;y<n;y+=n/Math.round(n/h),j++){const hh=n/Math.round(n/h),L=P*(2+r()*2),o=r()*L;
    for(let xx=-o;xx<n;xx+=L){x.fillStyle=sh((r()-.5)*26);x.fillRect(xx+.5,y+.5,L-1,hh-1.2);
      x.strokeStyle='rgba(40,28,16,.18)';x.lineWidth=.6;
        for(let g=0;g<3;g++){const gy=y+1+r()*(hh-2.5);x.beginPath();x.moveTo(xx+1,gy);x.lineTo(xx+L-1,gy+(r()-.5));x.stroke();}}}}
  else if(kind==='metal'){ // tôles légèrement inégales, larmes alternées, joints
    for(let j=0;j<n/P;j++)for(let i=0;i<n/P/2;i++){const u=i*2*P+(j%2)*P,k=(r()-.5)*14;x.fillStyle=sh(k);x.fillRect(u,j*P,2*P,P);x.fillRect(u-n,j*P,2*P,P);}
    blobs(24,6,22,-1,.05);blobs(16,5,16,1,.05);x.lineCap='round';
    for(let j=0;j<n/4;j++)for(let i=0;i<n/4;i++){const u=i*4+2,v=j*4+2,d=(i+j)%2?1:-1;for(const [o,c] of [[.6,'rgba(24,28,32,.4)'],[0,'rgba(226,231,234,.42)']]){x.strokeStyle=c;x.lineWidth=.9;x.beginPath();x.moveTo(u-1.1+o,v-1.1*d+o);x.lineTo(u+1.1+o,v+1.1*d+o);x.stroke();}}
    x.fillStyle='rgba(22,26,30,.4)';for(let j=0;j<n/P;j++){x.fillRect(0,j*P,n,1);for(let i=0;i<n/P/2;i++)x.fillRect((i*2*P+(j%2)*P)%n,j*P,1,P);}}
  else if(kind==='galva'){ // barreaux porteurs, traverses plus fines, vide sombre dessous, cadre de chaque panneau
    for(let v=0;v<n;v+=8){x.fillStyle=sh((r()-.5)*10-22);x.fillRect(0,v+3,n,1);}
    for(let u=0;u<n;u+=4){x.fillStyle=sh((r()-.5)*16);x.fillRect(u,0,2,n);}
    blobs(18,6,20,-1,.05);x.fillStyle=sh(16);for(let k=0;k<n;k+=P){x.fillRect(k,0,1.5,n);x.fillRect(0,k,n,1.5);}
    x.fillStyle='rgba(24,28,30,.45)';for(let k=0;k<n;k+=P){x.fillRect(k-1,0,1,n);x.fillRect(0,k-1,n,1);}}
  else if(kind==='sand'){blobs(60,3,14,-1,.08);blobs(50,3,12,1,.1);
    for(let i=0;i<500;i++){x.fillStyle=r()<.5?'rgba(80,66,44,.35)':'rgba(240,232,210,.4)';x.fillRect(r()*n,r()*n,1,1);}}
  else if(kind==='asphalt'){blobs(30,6,20,-1,.06);for(let i=0;i<2600;i++){x.fillStyle=r()<.6?'rgba(30,30,32,.35)':'rgba(190,190,186,.3)';x.fillRect(r()*n,r()*n,1,1);}}
  else{blobs(40,4,16,-1,.06);blobs(30,4,14,1,.07);for(let i=0;i<700;i++){x.fillStyle=r()<.5?'rgba(60,56,48,.18)':'rgba(250,248,240,.22)';x.fillRect(r()*n,r()*n,1,1);}
    if(joints){x.strokeStyle='rgba(60,56,48,.35)';x.lineWidth=1;x.beginPath();for(let v=0;v<n;v+=P*2){x.moveTo(v+.5,0);x.lineTo(v+.5,n);}x.moveTo(0,.5);x.lineTo(n,.5);
      x.stroke();}} // joints de dalles tous les 2 m (quai)
  const d=x.getImageData(0,0,n,n),a=d.data;for(let i=0;i<a.length;i+=4){const k=(r()-.5)*8;a[i]+=k;a[i+1]+=k;a[i+2]+=k*.8;}
    x.putImageData(d,0,0);}); // canevas : cache de page (carte.js motif), la rotation n'est que celle du motif
  const p=ctx.createPattern(c,'repeat');p.setTransform(new DOMMatrix().rotate(rot).scale(1/P));return FLOORC[key]=p;}
const hexC=c=>typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c)?c.toLowerCase():null;
const PLAT_ROT=fournit('angleQuai',0); // lames et joints du quai en travers de la voie
// Valeurs OSM par défaut de GAME.look (issue #46, D12) : OSM.attrs (editor/import-osm.js) -> OSML ; priorité GAME > OSM > SITE > défaut ; sans attrs, OSML est vide et rien ne change.
// Valeur dominante par longueur (queue : plusieurs chemins). surface : concrete, asphalt, compacted|fine_gravel -> sand, paving_stones|sett -> pavers, wood -> deck ; material des garde-corps : metal|steel|iron,
// wood, stone|brick|concrete (barrier=wall sans material : pierre) ; roof:colour du bâtiment de la gare ; colour des chemins de file (queue) et du polygone de sol du quai (plat). Béton OSM d'une allée : l'origine du moteur
// (TEX.stone) reste dessinée, la texture générée n'est prise que si GAME la demande (look()).
const texOf=v=>{const e=surfOf(v);return e&&e.tex||null;},OSM_RAIL={metal:'metal',steel:'metal',iron:'metal',wood:'wood',stone:'stone',brick:'stone',concrete:'stone'};
const PONTS_OSM=OSM.feats.filter(f=>f.br&&f.id&&!QWAYS.some(a=>a.id===f.id)); // passerelles : même sol que les chemins (propriétaire 31/12 : « la texture du chemin n'est pas appliquée sur les ponts »)
const OSML=(()=>{const A=typeof OSM!=='undefined'&&Array.isArray(OSM.attrs)?OSM.attrs:[],o={};
  const dom=(role,f)=>{const m={};for(const a of A)if(a&&a.role===role&&a.t){const v=f(a);if(v)m[v]=(m[v]||0)+(a.l||1);}let b=null,n=0;
    for(const k in m)if(m[k]>n){b=k;n=m[k];}return b;};
  {let v=dom('plat',a=>texOf(a.t.surface));if(v)(o.plat=o.plat||{}).tex=v;v=dom('plat',a=>a.h&&a.h.colour);if(v)(o.plat=o.plat||{}).col=v;}
  {const m={},n={};for(const a of QWAYS)if(a.q){const t=texOf(a.t.surface),c=colOf(a.t.colour);if(t)m[t]=(m[t]||0)+(a.l||1);
    if(c)n[c]=(n[c]||0)+(a.l||1);} // sol de la file : valeur dominante (longueur) des tags de SES chemins
    const best=M=>Object.keys(M).sort((x,y)=>M[y]-M[x])[0];if(best(m))(o.queue=o.queue||{}).tex=best(m);if(best(n))(o.queue=o.queue||{}).col=best(n);}
  let v=dom('rail',a=>OSM_RAIL[a.t.material]||(a.t.barrier==='wall'&&!a.t.material?'stone':null));if(v)o.rail=v;
  v=dom('rail',a=>a.h&&a.h.colour);if(v)o.railCol=v;
  v=dom('roof',a=>a.h&&a.h['roof:colour']);if(v)o.roof=v;
  for(const a of QWAYS)if(a.q||!LY.road.some(p=>p.id===a.id)){const w={},t=texOf(a.t.surface),c=colOf(a.t.colour);if(t)w.tex=t;if(c)w.col=c;
    if(w.tex||w.col)(o.ways=o.ways||{})[a.id]=w;} // surface / colour de CHAQUE allée et chemin de file, lus dans SES tags (issue #45) ; routes (LY.road) : teinte par type et surface (voieStyle), corrigées seulement par GAME
  for(const a of STAIRS.filter(a=>!a.gen).concat(PONTS_OSM))if(a.id){const w={},t=texOf(tagOf(a,'surface')),c=colOf(tagOf(a,'colour'));if(t)w.tex=t;if(c)w.col=c;if(w.tex||w.col)(o.ways=o.ways||{})[a.id]=w;} // escaliers et passerelles : mêmes tags
  return o;})();
// surface (tag) de chaque sol réglable : chemins et escaliers ; SOL_FILE : surface connue dominante (longueur) des chemins de la file
const SOL_TAG=new Map(QWAYS.concat(STAIRS.filter(a=>a.id&&!a.gen),PONTS_OSM).map(a=>[a.id,tagOf(a,'surface')])),
  SOL_FILE=(()=>{const n={};for(const a of QWAYS)if(a.q&&surfOf(a.t.surface))n[a.t.surface]=(n[a.t.surface]||0)+(a.l||1);return Object.keys(n).sort((x,y)=>n[y]-n[x])[0]||null;})();
// matière et teinte réglées -> {tex, col, nu} ; teinte sans matière : celle de la surface OSM, texturée si le jeu en a la texture, sinon aplat (nu) ; surface absente ou inconnue : béton (ESTIMÉ)
const solTeint=(tex,col,s)=>{const e=!tex&&col?surfOf(s):null;return e?e.tex?{tex:e.tex,col}:{col,nu:1}:{tex,col};};
const escFile=id=>STAIRS.some(o=>o.id===id&&o.qs&&o.qs.length); // escalier de la file
function mkLook(L){const q=L.queue&&typeof L.queue==='object'?L.queue:{},p=L.plat&&typeof L.plat==='object'?L.plat:{};
  const pt=FLOOR_DEF[p.tex]?p.tex:null,pc=hexC(p.col);
  const sol=w=>{const t=FLOOR_DEF[w.tex]?w.tex:null,c=hexC(w.col);return c&&w.nu?c:t||c?floorTex(t||'concrete',c||FLOOR_DEF[t||'concrete'],0,false):TEX.stone;};
  const qw={};for(const id in L.ways||{})qw[id]=sol(L.ways[id]||{}); // sol par chemin OSM : texture / couleur déjà fusionnées avec les réglages globaux (look) ; ni l'une ni l'autre : béton d'origine
  return {qw,q:sol(q),
    pf:pt?floorTex(pt,pc||FLOOR_DEF[pt],PLAT_ROT,true):pc||PLAT_COL,prow:!pt,rail:teinteRail(RAILM[L.rail]||RAILM.metal,hexC(L.railCol)),railCol:hexC(L.railCol),gate:hexC(L.gate),roof:hexC(L.roof)};}
let LKs=null,LK=null;
const lookGame=()=>GM.look&&typeof GM.look==='object'&&!Array.isArray(GM.look)?GM.look:{};
const regleWay=(G_,id)=>G_.ways&&typeof G_.ways==='object'&&!Array.isArray(G_.ways)&&G_.ways[id]||{};
const regleFile=(G_,id)=>(QIDS.has(id)||escFile(id))&&G_.queue||{}; // réglage global de la file : seulement ses chemins
function look(){const G_=lookGame(),
  L=Object.assign({},OSML,G_,{queue:Object.assign({},OSML.queue,G_.queue),plat:Object.assign({},OSML.plat,G_.plat)});
  if(L.queue.tex==='concrete'&&!L.queue.col&&!(G_.queue&&G_.queue.tex))delete L.queue.tex; // béton lu dans OSM = origine du moteur (TEX.stone)
  L.queue=solTeint(L.queue.tex,L.queue.col,SOL_FILE);
  // Sol par chemin de file (GAME.look.ways[id] = {tex, col}) : priorité GAME du chemin > GAME des allées > OSM du chemin (surface / colour) > OSM dominant > origine du moteur
  const gw=G_.ways&&typeof G_.ways==='object'&&!Array.isArray(G_.ways)?G_.ways:{},ow=OSML.ways||{};L.ways={};
  for(const id of new Set(Object.keys(ow).concat(Object.keys(gw)))){
    const o=ow[id]||{},g=regleWay(G_,id),gq=regleFile(G_,id);
    const tex=g.tex||gq.tex||o.tex,col=g.col||gq.col||o.col,fromGame=!!(g.tex||gq.tex);
    if(!tex&&!col)continue;L.ways[id]=tex==='concrete'&&!col&&!fromGame?{}:solTeint(tex,col,SOL_TAG.get(id));} // béton lu dans OSM : origine du moteur
  const k=JSON.stringify(L);if(k!==LKs){LKs=k;LK=mkLook(L);FIGE_GEN++;}return LK;}
look();
/* Sol réellement dessiné, pour l'éditeur (propriétaire 30/12) ; id : chemin ou escalier, 'queue' (sol commun de la file), 'plat' (quai) ; sans : comme si l'objet n'avait pas de réglage propre (« Origine »).
   {m : matière (clé de FLOOR_DEF, 'lisse' béton lissé du quai, 'voie' sol du type de voie, 'neutre' surface inconnue, null = aplat de la surface s), s : surface OSM, src, c : teinte réglée ou null, csrc,
   h : couleur moyenne (échantillon)} ; src, csrc : 'editeur' | 'osm' | 'file' (réglage ou valeur commune de la file) | 'moteur' (ESTIMÉ). */
function solEtat(id,sans){const G_=lookGame(),commun=id==='queue'||id==='plat',o=(commun?OSML[id]:(OSML.ways||{})[id])||{},g=sans?{}:(commun?G_[id]:regleWay(G_,id))||{},f=commun?{}:regleFile(G_,id),
    pris=k=>g[k]?[g[k],g[k]===o[k]?'osm':'editeur']:f[k]?[f[k],f[k]===o[k]?'osm':'file']:o[k]?[o[k],'osm']:[null,null],
    s=(id==='queue'?SOL_FILE:SOL_TAG.get(id))||null,e=surfOf(s);
  let [m,src]=pris('tex'),[c,csrc]=pris('col'),h=null;
  const fin=()=>({m,s,src,c,csrc,h:c||h||(m==='concrete'&&src!=='editeur'?'#c4c0b6':FLOOR_DEF[m])||e&&e.c||SURF_DEF}); // #c4c0b6 : TEX.stone
  if(m)return fin();
  if(id==='plat'){m='lisse';src='moteur';h=PLAT_COL;return fin();}
  if(c&&e){m=e.tex||null;src='osm';return fin();}
  if(c||id==='queue'){m='concrete';src='moteur';return fin();} // teinte sans surface connue
  if(QIDS.has(id)||escFile(id)&&!s){const q=solEtat('queue');return Object.assign(q,{s,src:q.src==='moteur'?'moteur':'file',csrc:q.c?'file':null});} // sol commun de la file
  const v=LY.road.find(p=>p.id===id);if(v&&!s){m='voie';src='moteur';h=typeof v.vc==='string'?v.vc:FLOOR_DEF.asphalt;return fin();}
  if(s){if(e){m=e.tex||null;src='osm';}else{m='neutre';src='moteur';}return fin();}
  if(PONTS_OSM.some(f=>f.id===id)){m='concrete';src='moteur';return fin();} // tablier sans surface : béton
  const p=LY.foot.find(p=>p.id===id)||STAIRS.find(a=>a.id===id)||{};m=p.int?'concrete':'sand';src='moteur';h=p.int?null:'#ccbea0';return fin();} // TEX.sand
// Garde-corps de file (propriétaire, 23/11, issue #45) : même dessin que le vantail de la barrière d'entrée de file (leaf) : barre large à main courante claire, ombre portée
// décalée, poteaux carrés (tous les ≈ 1,2 m, PP) ; matériau de GAME.look.rail (largeurs ESTIMÉES, pas relevées). mn : largeur minimale (px), sh : ombre portée.
function railDraw(P,PP,mn,sh,m0){const m=m0||LK.rail;
  if(sh){ctx.strokeStyle='rgba(0,0,0,.28)';lw(.16*m.k,mn);ctx.save();ctx.translate(.18,.14);ctx.stroke(P);ctx.restore();}
  ctx.strokeStyle=m.c;lw(.16*m.k,mn);ctx.stroke(P);if(m.grain&&cam.s>6)veines(P,.16*m.k);
  ctx.strokeStyle=m.hi;lw(.06*m.hk,.5);ctx.stroke(P);
  if(cam.s>6){ctx.fillStyle=m.post;const r=.1*m.pk;for(const q of PP)ctx.fillRect(q[0]-r,q[1]-r,2*r,2*r);
    if(m.grain&&cam.s>14){ctx.fillStyle='rgba(255,244,222,.2)';for(const q of PP)ctx.fillRect(q[0]-r*.62,q[1]-r*.62,r*1.24,r*1.24);}}} // tête de poteau, plus claire
// Bois : lisse posée à plat, bords sombres, veines dans le sens de la lisse, planches bout à bout de 2,4 m (dimensions et teintes ESTIMÉES) ; w : largeur de la lisse (m)
function veines(P,w){const t=(c,l,d,o)=>{ctx.strokeStyle=c;ctx.lineWidth=l;ctx.setLineDash(d);ctx.lineDashOffset=o;ctx.stroke(P);};ctx.save();ctx.lineCap='butt';
  t('rgba(28,18,10,.34)',w,[],0);t('rgba(255,236,206,.2)',w*.76,[],0); // chanfreins
  t('rgba(38,24,12,.3)',w*.6,[.5,.31,1.1,.17,.27,.43],0);t('rgba(255,232,196,.22)',w*.36,[.7,.23,.38,.6],.3);t('rgba(38,24,12,.34)',w*.13,[1.3,.2,.6,.33],.8);
  t('rgba(20,12,6,.6)',w,[.035,2.365],0);ctx.restore();} // joints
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
function ctlRooms(){const D=defRoom(),R=Array.isArray(GM.controlRooms)?GM.controlRooms:D?[D]:[];
  return R.filter(r=>r&&[r.x,r.z,r.angle,r.w,r.d].every(v=>typeof v==='number'&&isFinite(v)));}
function mainRoom(){const R=ctlRooms();return R.find(r=>r.main)||R[0]||null;}
const roomPt=(r,l)=>{const t=r.angle*Math.PI/180;return [r.x+l[0]*Math.cos(t)-l[1]*Math.sin(t),r.z+l[0]*Math.sin(t)+l[1]*Math.cos(t)];};
function beaconAt(){const r=mainRoom();if(!r)return null;const l=Array.isArray(r.beacon)?r.beacon:B0&&B0.bl?B0.bl:[r.w/2-.35,-r.d/2+.3];
  return roomPt(r,[clamp(l[0],-r.w/2-.5,r.w/2+.5),clamp(l[1],-r.d/2-.5,r.d/2+.5)]);}
function boothLabelAt(){const r=mainRoom();if(!r)return null;if(Array.isArray(r.label))return roomPt(r,r.label);if(B0&&B0.ll)return roomPt(r,B0.ll);
  return [r.x,r.z-Math.max(r.w,r.d)/2-2.2];}
function roomPos(){const r=mainRoom();if(!r)return null;
  const t=r.angle*Math.PI/180,c=Math.cos(t),sn=Math.sin(t),loc=q=>q?[+((q[0]-r.x)*c+(q[1]-r.z)*sn).toFixed(2),+(-(q[0]-r.x)*sn+(q[1]-r.z)*c).toFixed(2)]:null;
  return {beacon:loc(beaconAt()),label:loc(boothLabelAt()),
    game:{beacon:Array.isArray(r.beacon),label:Array.isArray(r.label)}};} // éditeur : positions effectives dans le repère de la salle
function drawBooth(s){for(const r of ctlRooms()){const sx=r.w/BOOTH_W,sz=r.d/BOOTH_D,t=r.angle*Math.PI/180;ctx.save();ctx.translate(r.x,r.z);ctx.rotate(t);
  ctx.scale(sx,sz); // vitre (côté +z local) tournée vers la voie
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
  // axe et butoirs à leur taille réelle, au moins 2 et 1,5 px pour rester visibles : jamais plus de 1,5 fois l'épaisseur du vantail (propriétaire 24/12)
  ctx.fillStyle=m.lfp;for(const [q,w,px] of [[g.h,m.axe,2],[g.a,m.but,1.5],[g.b,m.but,1.5]]){const r=Math.max(w,px/cam.s)/2;ctx.fillRect(q[0]-r,q[1]-r,2*r,2*r);}
}
function drawQSide(P,PP){if(!PP.length)return;railDraw(P,PP,1,1);}
// Pans d'un toit OSM (roofGeom) : chaque pan éclairé selon sa normale et sa pente (lumière du nord-ouest, comme les arêtes des toits plats), faîtage et arêtiers clairs
