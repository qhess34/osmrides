'use strict';
/* Dessin de la file et des allées : largeurs, sol à son rang, visiteurs de passage. */
const stationP=mkPath(SITE.stationPoly,true);let queueAllP=new Path2D; // let : file redessinée à chaud (reFile, plus bas)
// extérieur des zones piétonnes (grand rectangle + zones, règle evenodd : les trous des zones comptent comme extérieur) : masque des bordures d'allées
// Bords d'un chemin (allée, voie, file) : jamais dans une zone piétonne (propriétaire 24/12). PEDOUT : tracés « tout sauf ces zones » (pair-impair) ; deux zones qui se chevauchent sont dans
// deux tracés différents (dans un seul, leur partie commune redeviendrait « dehors » et les bords y réapparaîtraient). horsPieton(dessin) : dessine en dehors de toutes les zones.
const seCoupent=(P,Q)=>{const c=(a,b,q)=>(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]);if(P.some(q=>pipXZ(Q,q[0],q[1]))||Q.some(q=>pipXZ(P,q[0],q[1])))return true;
  for(let i=1;i<P.length;i++)for(let j=1;j<Q.length;j++)if(c(P[i-1],P[i],Q[j-1])*c(P[i-1],P[i],Q[j])<0&&c(Q[j-1],Q[j],P[i-1])*c(Q[j-1],Q[j],P[i])<0)return true;return false;};
const PEDOUT=(()=>{const G=[];for(const a of LY.footA){const b=(a.pts||[]).reduce((q,p)=>[Math.min(q[0],p[0]),Math.max(q[1],p[0]),Math.min(q[2],p[1]),Math.max(q[3],p[1])],[1e9,-1e9,1e9,-1e9]);
    let g=G.find(g=>g.b.every((c,i)=>b[1]<c[0]||b[0]>c[1]||b[3]<c[2]||b[2]>c[3]||!seCoupent(a.pts,g.z[i])));
    if(!g){G.push(g={b:[],z:[],p:new Path2D});g.p.rect(VIEW.bounds[0]-500,VIEW.bounds[2]-500,VIEW.bounds[1]-VIEW.bounds[0]+1000,VIEW.bounds[3]-VIEW.bounds[2]+1000);}
    g.b.push(b);g.z.push(a.pts||[]);g.p.addPath(a);}
  return G;})();
const horsPieton=dessin=>{const w=VW/2/cam.s+5,h=VH/2/cam.s+5,L=PEDOUT.filter(g=>g.b.some(b=>b[1]>cam.x-w&&b[0]<cam.x+w&&b[3]>cam.z-h&&b[2]<cam.z+h)); // groupes visibles seulement
  if(!L.length)return dessin();ctx.save();for(const g of L)ctx.clip(g.p,'evenodd');dessin();ctx.restore();};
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
// à cette largeur (largeurDe, largeurs.js), sans adaptation ; un chemin de la même file sans width prend la plus petite width OSM de la file (ESTIMÉ : même ouvrage) ; l'adaptation à la
// densité ne reste que pour une file sans aucune width OSM (allées qui se chevaucheraient).
// Largeurs.js : le réglage de l'éditeur (largeur saisie ou confirmée), sinon est_width d'OSM, tient lieu de width pour SON chemin seulement (lue : width d'OSM seule, qui sert aux autres chemins).
// Une estimation seulement recopiée dans les réglages ne fixe pas la file : elle reste adaptée à la densité.
const OSMW=(()=>{const L=(OSM.widths||[]).map(([w,P,id])=>[id?largeurDe({id}).w:w,P,w]),vus=new Set((OSM.widths||[]).map(o=>o[2]));
  for(const o of (OSM.estWidths||[]).map(([,p,id])=>({id,p})).concat(QWAYS,STAIRS)){if(!o.id||vus.has(o.id))continue;const g=largeurDe(o);if(g.src==='editeur'||g.src==='osm_est'){vus.add(o.id);L.push([g.w,o.p,0]);}}
  return L;})().map(([w,P,lue])=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}return {w,lue,P,x0:x0-.5,x1:x1+.5,z0:z0-.5,z1:z1+.5};});
// Allées groupées par largeur de sable (calcul paresseux au premier dessin, osmWAt étant défini après le remplissage de LY.foot ; mis en cache) : [[largeur, Path2D réunie]].
let FOOT_G=null;
/* Allée dans une zone piétonne (propriétaire 30/12, OzIris ; déjà la règle de l'import, f.in, quand 80 % des sommets y sont) : la zone est le sol, l'allée n'y est pas redessinée, même d'une autre surface ;
   seules ses parties hors des zones le sont (axe coupé tous les 0,25 m, puis dessin limité par horsPieton). Une matière choisie dans l'éditeur (solRegle) la montre entière. Les promeneurs la suivent toujours. */
const ZPIET=LY.footA.filter(a=>!(a.rk>0)).map(a=>({a,P:a.pts||[],b:(a.pts||[]).reduce((q,p)=>[Math.min(q[0],p[0]),Math.max(q[1],p[0]),Math.min(q[2],p[1]),Math.max(q[3],p[1])],[1e9,-1e9,1e9,-1e9]),h:((OSM.feats.find(f=>f.p===a.pts)||{}).h)||[]}));
const enZonePietonne=(x,z)=>ZPIET.some(o=>x>=o.b[0]&&x<=o.b[1]&&z>=o.b[2]&&z<=o.b[3]&&pipXZ(o.P,x,z)&&!o.h.some(H=>pipXZ(H,x,z)));
function horsZones(P){if(!ZPIET.length)return [P];const out=[];let run=[],n=0;const fin=()=>{if(run.length>1)out.push(run);run=[];};
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],m=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25));
    for(let k=i>1?1:0;k<=m;k++){const q=k===m?b:[a[0]+(b[0]-a[0])*k/m,a[1]+(b[1]-a[1])*k/m];if(enZonePietonne(q[0],q[1])){n++;fin();}else run.push(q);}}
  fin();return n?out:[P];}
const footW=P=>{let w=0;if(OSMW.length)for(const r of P||[]){const v=osmWAt(r[0],r[1]);if(v)w=w?Math.min(w,v):v;}
  return w?+(w+FOOT_MARGE).toFixed(2):FOOT_W;}; // largeur dessinée d'une allée
const footGroups=()=>{if(FOOT_G)return FOOT_G;const g=new Map;
  LY.foot.forEach((p,i)=>{if(p.up)return;const w0=p.fw||footW(LY.footP[i]),t=QJ.trim.get(i),P0=t||LY.footP[i],[R,N]=trapAllee(p,P0,w0); // t : bout coupé au bord de la file (juncCalc) ; N : trapèze vers un chemin plus étroit
    const pose=(w,P,q0)=>{const k=w+'|'+(p.id||'')+'|'+(p.sf||'')+(p.int?'|i':'');if(!g.has(k))g.set(k,[w,new Path2D,p,new Path2D]);const o=g.get(k);o[1].addPath(q0||mkPath(P));
      const H=horsZones(P);for(const q of H)o[3].addPath(H.length===1&&q===P&&q0?q0:mkPath(q));};
    pose(w0,N.length?R:P0,N.length||t?null:p);for(const q of N)pose(+q[4].toFixed(2),[[q[0],q[1]],[q[2],q[3]]]);});
  return FOOT_G=[...g.values()];}; // allées restées dans la passe au sol (p.up : UPS) : [largeur, tracé entier, allée (sol : footFill), tracé hors des zones piétonnes]
// sol d'une allée : correction de l'éditeur ou texture de SA surface OSM (GAME.look.ways[id], OSML.ways : LK.qw), sinon teinte de sa surface (SURF_OSM), sinon sable (origine du moteur, sans surface)
const footFill=p=>(p&&p.id&&LK.qw[p.id])||(p&&p.sf?solOf(p.sf)||TEX.asph:p&&p.int?TEX.stone:TEX.sand); // sans surface, en intérieur : béton
const solRegle=p=>{const w=p&&p.id&&GM.look&&GM.look.ways&&GM.look.ways[p.id];return !!(w&&(w.tex||w.col));}; // matière choisie dans l'éditeur (GAME.look.ways), pas celle lue dans OSM
const osmWAt=(x,z,k='w')=>{let w=0;for(const o of OSMW)if(o[k]&&x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&dPl(x,z,o.P)<.35)w=w?Math.min(w,o[k]):o[k];return w;};
/* Trapèze entre deux largeurs (propriétaire 31/12 : « quand il y a deux largeurs différentes, faire un trapèze pour adapter la largeur entre chemins »). Un chemin de la file sans largeur connue, court
   (TRAP_MAX), entre deux largeurs différentes passe de l'une à l'autre sur toute sa longueur ; sinon le plus large se resserre à l'approche du plus étroit (TRAP_PENTE m de largeur par mètre), jamais
   l'escalier, qui garde la sienne. Dessin en tranches fines (tranches) ; garde-corps, visiteurs et barrières suivent q.w. TRAP_MAX, TRAP_PENTE : ESTIMÉS. */
const TRAP_MAX=12,TRAP_PENTE=.6,surEsc=q=>/^marches /.test(q&&q.wid||''),ecartFile=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
function trapezes(S){const fixe=q=>q.ow>0||q.imp||surEsc(q);
  for(let i=0;i<S.length;i++){if(fixe(S[i]))continue;let j=i,l=0;while(S[j+1]&&S[j+1].pi===S[i].pi&&!fixe(S[j+1])){l+=ecartFile(S[j],S[j+1]);j++;}
    const a=S[i-1],b=S[j+1];if(a&&b&&a.pi===S[i].pi&&b.pi===a.pi&&Math.abs(a.w-b.w)>.05&&l<=TRAP_MAX){const t=l+ecartFile(a,S[i])+ecartFile(S[j],b);let d=0;for(let k=i;k<=j;k++){d+=ecartFile(S[k-1],S[k]);S[k].w=a.w+(b.w-a.w)*d/t;}}
    i=j;}}
function resserre(S){const f=(a,b)=>{if(a&&b&&a.pi===b.pi&&!surEsc(b))b.w=Math.min(b.w,a.w+TRAP_PENTE*Math.max(.05,ecartFile(a,b)));};
  for(let i=1;i<S.length;i++)f(S[i-1],S[i]);for(let i=S.length-1;i>0;i--)f(S[i],S[i-1]);}
// tronçon a -> b de largeurs différentes : tranches [x, z, x, z, largeur] assez fines pour un bord droit
function tranches(a,b,pas){const n=Math.min(24,Math.ceil(Math.abs(a.w-b.w)/pas));if(n<2)return [[a.x,a.z,b.x,b.z,Math.min(a.w,b.w)]];
  return Array.from({length:n},(_,k)=>[a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n,a.x+(b.x-a.x)*(k+1)/n,a.z+(b.z-a.z)*(k+1)/n,a.w+(b.w-a.w)*(k+.5)/n]);}
// allée du décor : bout qui touche un seul autre chemin ou escalier, plus étroit -> [reste du tracé, [tranches]]
function trapAllee(p,P,w){const N=[];if(P.length<2||p.int)return [P,N];let R=P.map(q=>[q[0],q[1]]);
  const finir=(l,f)=>{let d=0;while(R.length>1){const a=R[0],c=R[1],m=Math.hypot(c[0]-a[0],c[1]-a[1]),u=Math.min(1,(l-d)/(m||1e-9)),q=[a[0]+(c[0]-a[0])*u,a[1]+(c[1]-a[1])*u];if(f)f(a,q,d,d+m*u);d+=m*u;if(u<1||d>=l-1e-6){R[0]=q;break;}R.shift();}}; // retire l m au début de R
  for(const fin of [0,1]){const e=p.pts[fin?p.pts.length-1:0],b=P[fin?P.length-1:0];if(Math.hypot(e[0]-b[0],e[1]-b[1])>.05)continue;
    const long=()=>R.reduce((n,q,i)=>i?n+Math.hypot(q[0]-R[i-1][0],q[1]-R[i-1][1]):0,0);
    if(COVD.some((c,i)=>c.q&&c.id!==p.id&&[COV[i][0],COV[i][COV[i].length-1]].some(q=>Math.hypot(q[0]-e[0],q[1]-e[1])<.05))){if(fin)R.reverse();finir(Math.min(w/2+.3,long()*.45));if(fin)R.reverse();continue;} // prolongée par un couloir couvert : l'arrondi s'arrête à lui
    const bout=v=>Math.min(...[v[0][0],v[0][v[0].length-1]].map(q=>Math.hypot(q[0]-e[0],q[1]-e[1])));
    const V=[...STAIRS.map(o=>[o.p,(o.w||1.5)+.1,1.5]),...LY.foot.filter(f=>f!==p&&f.pts&&f.pts.length>1&&!f.int&&(!p.id||f.id!==p.id)).map(f=>[f.pts,f.fw||footW(f.pts),.15])].filter(v=>v[0].some(q=>Math.hypot(q[0]-e[0],q[1]-e[1])<.15)||bout(v)<v[2]); // allée arrêtée un peu avant son escalier : comptée
    if(V.length!==1||bout(V[0])>=V[0][2])continue;const v=V[0][1]+TRAP_PENTE*bout(V[0]);if(v>w-.1)continue;
    const l=Math.min((w-v)/TRAP_PENTE,long()*.45);if(fin)R.reverse();
    finir(l,(a,q,d0,d1)=>N.push(...tranches({x:a[0],z:a[1],w:v+(w-v)*d0/l},{x:q[0],z:q[1],w:v+(w-v)*Math.min(1,d1/l)},.08)));if(fin)R.reverse();}
  return [R,N];}
function stairWidths(S){
  for(const [i,o] of STAIRS.entries()){const on=S.filter(q=>q.x>o.x0&&q.x<o.x1&&q.z>o.z0&&q.z<o.z1&&dPl(q.x,q.z,o.p)<.3&&!autreNiveau('marches '+i,q.wid,q.x,q.z)),qw=on.length?Math.min(...on.map(q=>q.w)):0;
    const E=[o.p[0],o.p[o.p.length-1]],bw=BRIDGE_DEF.filter(b=>E.some(e=>[b.P[0],b.P[b.P.length-1]].some(q=>Math.hypot(q[0]-e[0],q[1]-e[1])<1.5))).map(b=>b.w);
    if(o.ow===undefined)o.ow=o.w||0;{const g=largeurDe(o);o.w=g.src==='editeur'?g.w:qw||g.w||o.ow||Math.min(EXIT_STW,...bw);if(g.src==='import')o.w=Math.min(qw||o.ow||1e9,...bw,g.w);if(g.src==='editeur')o.wMax=0;}if(o.app)o.w=Math.min(o.w,APPW);if(o.wMax)o.w=Math.min(o.w,o.wMax);o.qs=on;}
  for(const o of STAIRS)for(let i=1;i<o.p.length;i++){const a=o.p[i-1],b=o.p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l;
    for(let d=0;d<=l;d+=.3){const x=a[0]+tx*d,z=a[1]+tz*d;
      for(const r of STAIRS){if(r===o||x<r.x0-2||x>r.x1+2||z<r.z0-2||z>r.z1+2)continue;let bd=1e9,bx=0,bz=0;
        for(let j=1;j<r.p.length;j++){const c=r.p[j-1],e=r.p[j],ex=e[0]-c[0],ez=e[1]-c[1],ll=ex*ex+ez*ez||1e-9,t=clamp(((x-c[0])*ex+(z-c[1])*ez)/ll,0,1),px=c[0]+ex*t,
          pz=c[1]+ez*t,dd=Math.hypot(px-x,pz-z);if(dd<bd){bd=dd;bx=px;bz=pz;}}
        if(bd<.2||bd>(o.w+r.w)/2+.1||Math.abs((bx-x)*tx+(bz-z)*tz)/bd>.5)continue; // voisin en travers (pas dans le prolongement)
        const m=Math.max(.8,bd-.25);o.w=Math.min(o.w,m);r.w=Math.min(r.w,m);}}}
  for(const o of STAIRS)for(const q of o.qs)q.w=Math.min(q.w,o.w);}
// Dégagement de la zone d'embarquement (couche du type : degagement(S), largeurs de la file rétrécies le long du quai)
const FORKP=LOOPS.flatMap(l=>[l.loop.P[0],l.loop.P[l.loop.P.length-1],l.short.P[0],l.short.P[l.short.P.length-1]]);
// Chemins de la file (QWAYS q, topologie de l'import) : un sol par chemin (GAME.look.ways, issue #45) ; tronçon dessiné rattaché au chemin de la file le plus proche (qWayAt), '' sinon (prolongement d'entrée).
const qWayAt=(x,z)=>{let b='',bd=1.5;for(const a of QWAYS)if(a.q){const d=dPl(x,z,a.p);if(d<bd){bd=d;b=a.id;}}return b;};
// chemin sous le point (x, z) pour le clic de l'éditeur : le plus proche à moins de sa demi-largeur dessinée + t ; {id, rk} ou null
// entre plusieurs, celui du rang le plus élevé sous le point (celui du dessus), sinon le plus proche ; sur : au-dessus du sol et de toute voie sous le point (il prend le clic avant elle)
// Escaliers OSM (propriétaire 24/12 : un escalier se clique et se règle comme un chemin) : à part de QWAYS, dont les chemins de la file portent le sol et les niveaux ; même forme, plus esc et w (largeur
// dessinée, m). Un escalier ajouté par le moteur (o.gen, ESTIMÉ) n'est pas un objet OSM : ni cliquable ni réglable.
const escOsm=()=>STEPD.filter(e=>e.o.id&&!e.o.gen).map(e=>({id:e.o.id,p:e.P,l:+e.P.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-e.P[i][0],q[1]-e.P[i][1]),0).toFixed(1),
  t:Object.assign({},e.o.t),v:e.o.v,k:'steps',rk:rangOf(lvOf(e.o)),q:e.q,hw:e.w/2+.15,w:e.w,esc:1}));
// de combien (m) le point dépasse les bouts d'un tracé dessiné à bouts droits (escalier, passerelle) : au-delà, on est hors de lui
const auDela=(P,x,z)=>{const n=P.length-1,h=(a,b)=>((x-a[0])*(a[0]-b[0])+(z-a[1])*(a[1]-b[1]))/(Math.hypot(a[0]-b[0],a[1]-b[1])||1);return Math.max(h(P[0],P[1]),h(P[n],P[n-1]));};
// escalier visible sous le point : [écart au bord, id, rang, rang où il est dessiné] ; couvert et caché, il ne se clique que par sa trémie (MOUTHS)
const escA=(x,z,t)=>{let b=null;for(const e of STEPD){const o=e.o;if(NIVM.size&&nivOff(nivEsc(o))||!o.id||o.gen||e.P.length<2||e.cv&&stH(o)>.5&&!(o.mouth&&inMouth(x,z)))continue;
  const d=Math.max(dPl(x,z,e.P)-e.w/2-.15,auDela(e.P,x,z));if(d<t&&(!b||d<b[0]))b=[d,o.id,rangOf(lvOf(o)),o.rkU||0];}return b;};
// rang où un chemin est dessiné : le sien s'il est dans la liste triée (QUP, UPS, passerelle), sinon 0 (passe au sol, avant les escaliers)
const rangDessin=a=>QUP.some(u=>u.ids.has(a.id))||UPS.some(u=>u.it&&u.e.id===a.id)?a.rk:BRIDGES.some(b=>b.id===a.id)?Math.max(a.rk,.5):0;
// deux allées sous le clic, même rang : celle dont l'axe est le plus près, quelle que soit leur largeur (OzIris : allée en tunnel w1580105925 sous w1580105935)
const cheminA=(x,z,t)=>{let b=null,bd=1e9,ba=1e9;
  for(const a of QWAYS.concat(PONTS)){if(nivOff(lvOf(a)))continue;const ax=dPl(x,z,a.p),d=BRIDGES.some(b=>b.id===a.id)?Math.max(ax-a.hw,auDela(a.p,x,z)):ax-a.hw;if(d<t&&(!b||(d<0&&bd<0?a.rk!==b.rk?a.rk>b.rk:ax<ba:d<bd))){bd=d;ba=ax;b={id:a.id,rk:a.rk,a};}}
  {const e=escA(x,z,t);if(e&&(!b||(e[0]<0&&bd<0?e[3]>=rangDessin(b.a):e[0]<bd)))b={id:e[1],rk:e[2],esc:1};if(b)delete b.a;} // l'escalier est dessiné après les chemins de même rang
  if(b){const v=fournit('rangMaxA',null,x,z,t);b.sur=b.rk>0&&!(v!=null&&v>=b.rk);}return b;};
/* Sol de la file à son rang (propriétaire 22/12, Vol d'Icare, way 1590758100 layer=1 sur une voie sans layer ; docs/ref/decor.md « Ordre vertical commun ») : tout chemin de la file de rang > 0
   qui recouvre une voie ou un sol de quai de rang inférieur (rangMinSous, rangQuaiSous du type) entre dans la liste triée à ce rang, comme une allée (UPS) : bordure, sol, garde-corps, visiteurs.
   QUP : un élément par rang {r, ids (chemins, escaliers), W:[largeur, tracé, [[tracé, id du chemin]…]], B (bouts : arrondis, carrés contre un escalier, dessiné par-dessus), P (points et largeur, escaliers compris : visiteurs redessinés dessus), rl, rlp, rl0, rl0p (garde-corps : buildRails)}. Passerelle bridge=* : dessin propre (BRIDGES). */
let QUP=[];
// Chemin de la file (ou escalier : 'marches i') sous chaque point S (wid), et niveaux : deux chemins de rangs différents SANS nœud commun à moins de NIV_R de l'endroit (x, z) se croisent l'un au-dessus de l'autre (propriétaire 23/12,
// Menhir Express : passerelle layer=1 sur une allée layer=0) : ni carrefour, ni allées collées, ni garde-corps commun (buildRails).
const segFile=(a,b)=>{const x=(a.x+b.x)/2,z=(a.z+b.z)/2,k=STAIRS.findIndex(o=>dPl(a.x,a.z,o.p)<.1&&dPl(b.x,b.z,o.p)<.1);return k>=0?'marches '+k:qWayAt(x,z);}; // escalier : dessin propre (drawStep)
let NIVF=new Map;const nivFile=id=>{if(!NIVF.has(id)){const m=/^marches (\d+)$/.exec(id||''),o=m?STAIRS[+m[1]]:QWAYS.find(a=>a.id===id);NIVF.set(id,o?{r:m?rangOf(lvOf(o)):o.rk||0,p:o.p,v:new Map}:null);}return NIVF.get(id);};
const NIV_R=3; // m, ESTIMÉ : au-delà, les deux chemins peuvent se rejoindre plus loin (file qui repasse sous elle-même)
const autreNiveau=(i,j,x,z)=>{if(!i||!j||i===j)return false;const a=nivFile(i),b=nivFile(j);if(!a||!b||a.r===b.r)return false;
  if(!a.v.has(j))a.v.set(j,a.p.filter(m=>b.p.some(n=>Math.hypot(m[0]-n[0],m[1]-n[1])<.1)));return !a.v.get(j).some(m=>Math.hypot(m[0]-x,m[1]-z)<NIV_R);};
function widFile(S){NIVF=new Map;S.forEach((q,i)=>{const o=S[i-1]&&S[i-1].pi===q.pi?S[i-1]:S[i+1]&&S[i+1].pi===q.pi?S[i+1]:q;q.wid=segFile(q,o);});
  S.forEach((q,i)=>{const a=S[i-1],b=S[i+1];if(a&&b&&a.pi===q.pi&&b.pi===q.pi&&a.wid===b.wid&&autreNiveau(q.wid,a.wid,q.x,q.z))q.wid=a.wid;});} // croisement : l'autre chemin est aussi près, on garde le sien
const qupA=q=>QUP.length&&!q.cv&&!q.ug?QUP.find(u=>u.ids.has(q.wid)):null;
// bout i d'un chemin de la file qu'aucun autre chemin ne touche (débouché sur le quai, pied d'escalier) : coupé droit, sans arrondi ni bordure en travers (propriétaire 31/12)
const boutLibre=(S,q,i)=>!S.some((o,j)=>(o.pi!==q.pi||Math.abs(j-i)>4)&&!surEsc(o)&&Math.abs(o.x-q.x)<q.w/2&&Math.abs(o.z-q.z)<q.w/2&&!autreNiveau(o.wid,q.wid,q.x,q.z));
function qupCalc(S){QUP=[];const br=new Set(OSM.feats.filter(f=>f.br).map(f=>f.id)),W=new Map(QWAYS.filter(a=>a.q&&a.rk>0&&!br.has(a.id)).map(a=>[a.id,a]));
  const R=new Map,mid=(a,b)=>{const i=segFile(a,b);return i!==b.wid&&autreNiveau(i,b.wid,b.x,b.z)?b.wid:i;};
  // ... ou qui passe au-dessus d'un autre chemin de la file (autreNiveau)
  const croise=(id,p,hw)=>QWAYS.some(b=>b.q&&b.id!==id&&(b.rk||0)<(nivFile(id)||{r:0}).r&&b.p.some((n,i)=>{const m=b.p[i-1];if(!m)return false;const k=Math.ceil(Math.hypot(n[0]-m[0],n[1]-m[1])/.3)||1;
    for(let j=0;j<=k;j++){const x=m[0]+(n[0]-m[0])*j/k,z=m[1]+(n[1]-m[1])*j/k;if(dPl(x,z,p)<hw&&autreNiveau(id,b.id,x,z))return true;}return false;}));
  const leve=a=>{const v=fournit('rangMinSous',null,a.p,false,a.hw),g=fournit('rangQuaiSous',null,a.p);if(!(v!=null&&v<a.rk||g!=null&&g<a.rk||croise(a.id,a.p,a.hw)))return false;
    if(!R.has(a.rk))R.set(a.rk,{r:a.rk,ids:new Set,W:[],B:[],P:[],rl:new Path2D,rlp:[],rl0:new Path2D,rl0p:[]});R.get(a.rk).ids.add(a.id);return true;};
  for(const a of W.values())leve(a);STAIRS.forEach((o,i)=>{const rk=o.cv||o.p.length<2?0:rangOf(lvOf(o));
    o.rkU=rk>0&&leve({id:'marches '+i,rk,p:o.p,hw:(o.w||1.5)/2})?rk:0;}); // escaliers : même règle (layer / level de leurs tags)

  QUP=[...R.values()].sort((a,b)=>a.r-b.r);
  for(const u of QUP){const suite=e=>S.some((a,i)=>{const b=S[i+1];if(!b||a.pi!==b.pi||a.cv&&b.cv||Math.min(Math.hypot(a.x-e[0],a.z-e[1]),Math.hypot(b.x-e[0],b.z-e[1]))>.05)return false;
      const id=mid(a,b);return id&&!u.ids.has(id)&&!id.startsWith('marches ');}); // la file continue par un autre chemin : limite droite, aucun bout ajouté
    let L=null,T=null; // T : tronçon continu de même largeur (coins vifs, comme le garde-corps), L : sa part par chemin (un sol par chemin)
    const pts=L=>L.map(q=>[q.x,q.z]),finL=()=>{if(L&&L.length>1)T.W.push([mkPath(pts(L)),L.id]);L=null;},
      finT=()=>{finL();if(T&&T.length>1){const P=pts(T),w=T.w;u.W.push([w,mkPath(P),T.W]);u.P.push([P,w]);
        for(const [e,f,id] of [[P[0],P[1],T.W[0][1]],
          [P[P.length-1],P[P.length-2],T.W[T.W.length-1][1]]])if(!suite(e)){const o=STAIRS.find(o=>[o.p[0],o.p[o.p.length-1]].some(m=>Math.hypot(m[0]-e[0],m[1]-e[1])<.3)),
            lo=o?Math.hypot(o.p[0][0]-o.p[o.p.length-1][0],o.p[0][1]-o.p[o.p.length-1][1]):0; // bout carré glissé sous l'escalier : jamais plus long que lui (propriétaire 31/12 : barre en travers au pied d'un escalier court)
          const n=o?-1:S.findIndex(q=>Math.hypot(q.x-e[0],q.z-e[1])<.05);if(n>=0&&boutLibre(S,S[n],n))continue;
          u.B.push([e[0],e[1],w,id,o?Math.atan2(e[1]-f[1],e[0]-f[0]):null,Math.min(w/2,lo*.6)]);}}T=null;};
    for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i],id=a.pi!==b.pi||a.cv&&b.cv?'':mid(a,b),w=Math.min(a.w,b.w);
      if(!u.ids.has(id)||id.startsWith('marches ')){finT();continue;}
      const R=tranches(a,b,.05);if(R.length>1){finT();for(const t of R){const P=[[t[0],t[1]],[t[2],t[3]]],tr=mkPath(P);u.W.push([t[4],tr,[[tr,id]]]);u.P.push([P,t[4]]);}continue;}
      if(T&&Math.abs(T.w-w)>.05)finT();if(!T){T=[a];T.w=w;T.W=[];}T.push(b);if(L&&L.id!==id)finL();if(!L){L=[a];L.id=id;}L.push(b);}finT();
    for(const o of STAIRS)if(o.rkU===u.r)u.P.push([o.p,o.w||1.5]);}} // escaliers de ce rang (dessin propre, drawStep) : leurs visiteurs sont redessinés avec ceux des chemins
// Limite entre deux matières de la file : droite, en travers de l'allée (propriétaire 23/12), jamais le bout arrondi d'un tracé sur l'autre. QWJ : un élément par point où plusieurs
// matières se touchent (suite de deux chemins, ou branche qui rejoint une allée) : les deux bras alignés, redessinés à bouts carrés chacun de sa couleur ; la branche s'arrête au bord de l'allée.
let QWJ=[];
const solFile=(a,b)=>{const i=qWayAt((a.x+b.x)/2,(a.z+b.z)/2);return autreNiveau(i,b.wid,b.x,b.z)&&b.wid.startsWith('w')?b.wid:i;}; // chemin dont le tronçon a → b prend le sol (au croisement de deux niveaux : le sien)
function qwjCalc(S){const seg=i=>S[i]&&S[i+1]&&S[i].pi===S[i+1].pi&&!(S[i].cv&&S[i+1].cv),ids=S.map((q,i)=>seg(i)?solFile(q,S[i+1]):null),N=[];
  S.forEach((q,i)=>{if(seg(i)&&seg(i-1)?ids[i]!==ids[i-1]:seg(i)||seg(i-1))if(!N.some(n=>Math.hypot(n.x-q.x,n.z-q.z)<.1))N.push(q);});QWJ=[];
  for(const n of N){const A=[];
    S.forEach((q,i)=>{if(Math.hypot(q.x-n.x,q.z-n.z)>=.1)return;
      for(const d of [1,-1]){const e=k=>d>0?k:k-1;if(!seg(e(i)))continue;const id=ids[e(i)],P=[[q.x,q.z]];let k=i,l=0,w=0; // bras : même matière, un peu plus long que la demi-largeur dessinée
        while(seg(e(k))&&ids[e(k)]===id&&l<QW_MAX/2+.4){const a=S[k],b=S[k+d];l+=Math.hypot(b.x-a.x,b.z-a.z);w=w?Math.min(w,a.w,b.w):Math.min(a.w,b.w);P.push([b.x,b.z]);k+=d;}
        const f=P[P.length-1],m=Math.hypot(f[0]-n.x,f[1]-n.z)||1;A.push({id,w:Math.round(w*10)/10,P,p:mkPath(P),x:(f[0]-n.x)/m,z:(f[1]-n.z)/m});}});
    if(new Set(A.map(a=>a.id)).size<2)continue;
    let b=null,v=2;for(let i=0;i<A.length;i++)for(let j=0;j<i;j++){const c=A[i].x*A[j].x+A[i].z*A[j].z;if(c<v){v=c;b=[A[i],A[j]];}}
    if(b[0].id===b[1].id)b=[{id:b[0].id,w:Math.min(b[0].w,b[1].w),p:mkPath(b[0].P.slice().reverse().concat(b[1].P.slice(1)))}]; // même matière : un seul trait, sans joint
    QWJ.push({ids:[...new Set(A.map(a=>a.id))],b});}}
function drawQwj(k,ombre){ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';const c=id=>LK.qw[id]||LK.q;
  for(const j of QWJ)if(!(NIVM.size&&j.ids.some(i=>nivOff(nivWay(i))))&&j.ids.some(i=>c(i)!==c(j.ids[0])))for(const a of j.b){ctx.strokeStyle=c(a.id);ctx.lineWidth=a.w+k;ctx.stroke(a.p);if(ombre){ctx.strokeStyle=ombre;ctx.stroke(a.p);}}ctx.restore();} // k : bordure ; ombre : sa teinte
// visiteur de la file qui passe SOUS le chemin relevé u (sur un autre niveau) : pas redessiné sur lui. Son chemin : point de SA branche le plus proche, dans le sens de sa marche (v.hd : épaules en travers)
function dessousQup(u,v){if(!v.e)return false;const cx=Math.sin(v.hd),cz=-Math.cos(v.hd);let w='',bd=1.2,id=null,b=1e9;
  for(const q of QWS){if(SEGS[q.pi]!==v.e)continue;const d=Math.hypot(q.x-v.x,q.z-v.z)+1-Math.abs(q.tx*cx+q.tz*cz);if(d<bd){bd=d;w=q.wid;}}
  if(!w||u.ids.has(w))return false;for(const i of u.ids){const n=nivFile(i),d=n?dPl(v.x,v.z,n.p):1e9;if(d<b){b=d;id=i;}}return autreNiveau(id,w,v.x,v.z);}
function drawQup(u){const ew=LK.rail.ew,sol=id=>LK.qw[id]||LK.q,
  trace=(k,col)=>{for(const [w,P,W] of u.W){ctx.lineWidth=w+k;ctx.strokeStyle=col||sol(W[0][1]);ctx.stroke(P);
  if(!col&&W.length>1)for(const [q,id] of W.slice(1)){ctx.strokeStyle=sol(id);ctx.stroke(q);}}
    for(const [x,z,w,id,an,lo] of u.B){ctx.fillStyle=col||sol(id);
      if(an!=null){const h=(w+k)/2;ctx.save();ctx.translate(x,z);ctx.rotate(an);ctx.fillRect(0,-h,lo,2*h);ctx.restore();continue;}ctx.beginPath();ctx.arc(x,z,(w+k)/2,0,7);
      ctx.fill();}};
  ctx.save();ctx.lineCap='butt';ctx.lineJoin='miter';trace(ew);trace(ew,QEDGE_OMBRE);trace(0);for(const o of STEPD)if(o.o.rkU===u.r&&!(NIVM.size&&nivOff(nivEsc(o.o))))drawStep(o);
    ctx.lineCap='round';ctx.lineJoin='round';
  if(u.rl0p.length)railDraw(u.rl0,u.rl0p,1,1);if(u.rlp.length)railDraw(u.rl,u.rlp,1,1);ctx.restore();
  const vus=new Set;for(const [P,w] of u.P)pplOn(P,w/2+.1,v=>vus.has(v)||dessousQup(u,v)||!vus.add(v));} // vus : une seule fois au raccord d'un chemin et d'un escalier
let OSMQB=[],QWS=[],QSIDE=new Path2D,QSIDEP=[],QSIDE0=new Path2D,QSIDEP0=[],QSIDE2=new Path2D,QSIDEP2=[],QRAIL=new Path2D,QRAILP=[];
  const QMIDS=[],QW_MAX=2.2,QW_MIN=.9; // let : recalculés par reFile
// Un seul garde-corps entre deux chemins seulement quand leurs bords se touchent (propriétaire 31/12, La Trace du Hourra : « ils doivent rester le long des chemins et fusionner si les chemins se touchent ») ;
// écart des bords plus petit que QR_GAP (m, ESTIMÉ : la largeur adaptée laisse 0,25 m, deux mains courantes s'y confondent)
const QR_GAP=.35;
function qwpCalc(){const L0=SEGS.map(g=>g.P).concat([(QS.link||[]).concat([ENTRY0])]).filter(P=>P.length>1),S=[];
  L0.forEach((P,pi)=>{for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/.5));
    for(let k=i>1?1:0;k<=n;k++)S.push({x:a[0]+(b[0]-a[0])*k/n,z:a[1]+(b[1]-a[1])*k/n,tx:(b[0]-a[0])/(l||1),tz:(b[1]-a[1])/(l||1),pi,w:QW_MAX});}});
  const G=new Map,key=(x,z)=>Math.floor(x/3)+','+Math.floor(z/3);for(const q of S){const k=key(q.x,q.z);if(!G.has(k))G.set(k,[]);G.get(k).push(q);}
  S.forEach((q,k)=>q.k=k);widFile(S);
  for(const q of S){let d=1e9,bo=null;const cx=Math.floor(q.x/3),cz=Math.floor(q.z/3);
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const o of G.get((cx+i)+','+(cz+j))||[]){const dx=o.x-q.x,dz=o.z-q.z,l=Math.hypot(dx,dz);if(l<.3||l>6||autreNiveau(o.wid,q.wid,q.x,q.z))continue;
      if(o.pi!==q.pi&&FORKP.some(F=>Math.hypot(q.x-F[0],q.z-F[1])<3.5&&
        Math.hypot(o.x-F[0],o.z-F[1])<3.5))continue; // branches d'une même fourche près de leur point commun : pas de rétrécissement (raccord propre, Zeus lot 5)
      if(Math.abs(dx*q.tx+dz*q.tz)/l<.5&&Math.abs(o.tx*q.tx+o.tz*q.tz)>.5&&l<d){d=l;bo=o;}} // en travers de l'allée, et allée voisine à peu près parallèle
    q.w=clamp(d-.25,QW_MIN,QW_MAX);if(bo&&d<3&&bo.k>q.k){q.mid=[(q.x+bo.x)/2,(q.z+bo.z)/2];q.bo=bo;}} // allées collées : barrière de séparation à mi-distance (QRAIL)
  for(let r=0;r<2;r++)for(let i=1;i<S.length-1;i++)if(S[i-1].pi===S[i].pi&&S[i+1].pi===S[i].pi)S[i].w=Math.min(S[i].w,(S[i-1].w+S[i].w+S[i+1].w)/3+.05); // lissage
  if(OSMW.length){let m=1e9;for(const q of S){q.ow=osmWAt(q.x,q.z);m=Math.min(m,osmWAt(q.x,q.z,'lue')||1e9);}
    for(const q of S)q.w=q.ow||(m<1e9?m:q.w);} // largeur de chaque chemin de la file (réglage, OSM), sinon la plus petite width OSM de la file
  if(LARG_IMP.size)for(const q of S){const L=q.ow?null:largeurDe({id:q.wid});if(L&&L.src==='import'){q.imp=1;q.w=Math.min(q.w,L.w);}} // largeur estimée à l'import (chemin voisin hors de la file) : un maximum, l'adaptation à la densité reste
  // File le long des quais et dans les zones piétonnes (propriétaire, OzIris, 2026-11-16, lot 5, générique) : largeur OSM, sinon 1 m (ESTIMÉ, couloir réel inconnu), et barrières
  // de délimitation (main courante sur poteaux) des DEUX côtés (QSIDE), là où aucune bordure de chemin ne la sépare du sol environnant.
  {const SG=SITE.stationPoly||[],PEDP=OSM.feats.filter(f=>f.k==='highway=pedestrian'&&f.c&&f.p.length>3).map(f=>f.p);
    for(const q of S){const st=SG.length>2&&pipXZ(SG,q.x,q.z);if(st||PEDP.some(P=>pipXZ(P,q.x,q.z))){q.w=Math.min(q.w,q.ow||1);q.side=st?2:1;}}}
  // Prolongement de l'entrée (raccord QS.link, GAME.queueEntry, mouth / gateAtMouth ; propriétaire, issue #39) : même largeur que le chemin de file qu'il prolonge
  // (width OSM, sinon largeur dessinée de l'allée au premier point hors zone piétonne / gare, appliquée aussi à son début dans la zone) ; garde-corps (QSIDE) gardés.
  {const E0=QS.osmEntry0||ENTRY0,LK=(QS.link||[]).concat([ENTRY0]),P0=QS.parts[0]&&QS.parts[0].pts||[],
    k=QS.osmEntry0?P0.findIndex(q=>Math.hypot(q[0]-E0[0],q[1]-E0[1])<.05):-1,EX=k>0?P0.slice(0,k+1):LK;
    if(EX.length>1){for(const q of S)q.ext=dPl(q.x,q.z,EX)<.05&&Math.hypot(q.x-E0[0],q.z-E0[1])>.05;let i=-1,bd=1e9;
      S.forEach((q,k)=>{const d=Math.hypot(q.x-E0[0],q.z-E0[1]);if(!q.ext&&d<bd){bd=d;i=k;}});
      if(i>=0){let j=i;while(j<S.length&&S[j].pi===S[i].pi&&S[j].side&&!S[j].ow)j++;
        const w=j<S.length&&S[j].pi===S[i].pi?S[j].w:S[i].w; // 1re largeur de l'allée hors zone piétonne / gare (sinon celle de l'entrée)
        for(let k=i;k<j;k++)S[k].w=w;for(const q of S)if(q.ext)q.w=w;}}}
  stairWidths(S);trapezes(S);
  appel('degagement',S);resserre(S);
  QWS=S;
  qwAt=(x,z)=>{let bd=1e9,w=2.2;for(const q of S){const d=Math.abs(q.x-x)+Math.abs(q.z-z);if(d<bd){bd=d;w=q.w;}}return w;};
    reGates(); // barrières sur les bordures dessinées (engine/queue.js)
  // ... sauf sur un passage (propriétaire, OzIris B2, 2026-11-17) : milieu recouvert par une autre allée (raccourci, jonction) ou par un tronçon transversal de la même allée.
  // Plus d'exclusion à 3,5 m des pointes de fourche : deux jambes d'une même boucle collées jusqu'à leur fourche gardent leur clôture jusqu'au passage.
  for(const q of S){if(!q.mid)continue;if(Math.hypot(q.bo.x-q.x,q.bo.z-q.z)-(q.w+q.bo.w)/2>QR_GAP){q.mid=null;continue;} // bords écartés : chaque chemin garde le sien
    const m=q.mid,cx=Math.floor(m[0]/3),cz=Math.floor(m[1]/3);let on=false;
    for(let i=-1;i<=1&&!on;i++)for(let j=-1;j<=1&&!on;j++)for(const o of G.get((cx+i)+','+(cz+j))||[]){if(o===q||o===q.bo||autreNiveau(o.wid,q.wid,q.x,q.z))continue;
      if((o.pi!==q.pi&&o.pi!==q.bo.pi||Math.abs(o.tx*q.tx+o.tz*q.tz)<.7)&&Math.hypot(o.x-m[0],o.z-m[1])<o.w/2+.05){on=true;break;}}
    if(on)q.mid=null;}
  // ... ni sous le vantail d'une barrière de file (positions A et B, poteau ; lot 5 : rien qui ressemble à une barrière fixe sur une barrière qui pivote)
  {const GS=allGates().filter(g=>g&&g.h&&g.a&&g.b),
    dSeg=(m,h,e)=>{const dx=e[0]-h[0],dz=e[1]-h[1],l=dx*dx+dz*dz||1e-9,t=clamp(((m[0]-h[0])*dx+(m[1]-h[1])*dz)/l,0,1);return Math.hypot(h[0]+dx*t-m[0],h[1]+dz*t-m[1]);};
    for(const q of S)if(q.mid&&GS.some(g=>Math.hypot(q.mid[0]-g.h[0],q.mid[1]-g.h[1])<.6||dSeg(q.mid,g.h,g.a)<.35||dSeg(q.mid,g.h,g.b)<.35))q.mid=null;}
  const cvId=OSM.feats.filter(f=>f.cv).map(f=>f.id); // couloir couvert d'un autre niveau qui longe le chemin (Pégase Express, propriétaire 31/12) : il ne le couvre pas
  for(const q of S)q.cv=COV.some((P,i)=>onPl(q,P,
    .3)&&!autreNiveau(cvId[i],q.wid,q.x,q.z)); // tronçon couvert (le long du chemin couvert, pas en travers : onPl) : dessiné seulement avec le couloir (gare masquée) ; garde-corps : buildRails (après les escaliers)
  qupCalc(S);qwjCalc(S);
  return qwpTrace(S);} // [largeur, tracé, id du chemin OSM]
// sols de la file par largeur et par chemin, sans ceux des niveaux masqués (niveaux.js)
function qwpTrace(S){const nv=typeof NIVM!=='undefined'&&NIVM.size;
  // contre un couloir couvert, qui prolonge le chemin : bout droit, jamais arrondi par-dessus lui (4e élément : tracé continu à bouts droits, un peu plus long que l'arrondi du reste)
  const D=new Set;S.forEach((q,i)=>{for(const d of [1,-1]){const n=S[i+d],m=S[i-d];if(!q.cv||!n||!n.cv||n.pi!==q.pi||!m||m.pi!==q.pi||m.cv)continue;let l=0;for(let k=i;S[k-d]&&S[k-d].pi===q.pi&&l<q.w/2+.6;k-=d){l+=ecartFile(S[k],S[k-d]);D.add(d>0?k:k+1);}}});
  // bout libre ou pied d'un escalier : droit aussi, la bordure ne referme pas le passage
  S.forEach((q,i)=>{for(const d of [1,-1]){const n=S[i+d];if(surEsc(q)||n&&n.pi===q.pi&&!surEsc(n)||!boutLibre(S,q,i))continue;
    let l=0;for(let k=i;S[k-d]&&S[k-d].pi===q.pi&&!surEsc(S[k-d])&&l<q.w/2+.6;k-=d){l+=ecartFile(S[k],S[k-d]);D.add(d>0?k:k+1);}}});
  const by=new Map;for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i],dr=D.has(i);if(a.pi!==b.pi||a.cv&&b.cv||nv&&nivOff(nivWay(b.wid)))continue;
    const id=solFile(a,b),T=tranches(a,b,.05);
    for(const t of T){const w=T.length>1?Math.round(t[4]*50)/50:Math.round(t[4]*10)/10,k=w+'|'+id+(dr?'|d':'');if(!by.has(k))by.set(k,[w,new Path2D,id,dr]);const g=by.get(k),P=g[1];if(!dr||g.x!==t[0]||g.z!==t[1])P.moveTo(t[0],t[1]);P.lineTo(t[2],t[3]);g.x=t[2];g.z=t[3];}}
  return [...by.values()].sort((a,b)=>b[0]-a[0]);}
let QWP=qwpCalc();
// postes de maintenance : SITE.jobsites relu à l'usage (couche du lieu et GAME.site appliquées : base.js fusionSite, applique.js fusionCle)
const HAIR=['#2a1d14','#4a3322','#6b4a2a','#c9a35a','#8a8a8a','#111','#a0522d'];
const emos=[];function emote(){}
let bolt=null;
function strike(){const K=SITE.strike||{},A=K.area||[VIEW.x-VIEW.w/2,VIEW.x+VIEW.w/2,VIEW.z-VIEW.h/2,VIEW.z+VIEW.h/2],hit=K.spot&&Math.random()<.35,
  x=hit?K.spot[0]:rnd(A[0],A[1]),z=hit?K.spot[1]:rnd(A[2],A[3]),br=[];
  for(let b=0;b<5;b++){let px=x,pz=z,a=rnd(0,6.28);const pts=[[px,pz]];
    for(let i=0;i<6;i++){a+=rnd(-.7,.7);px+=Math.cos(a)*rnd(3,8);pz+=Math.sin(a)*rnd(3,8);pts.push([px,pz]);}br.push(pts);}
  bolt={x,z,br};}
const strollers=[];
(function(){const tot=FOOT.reduce((a,f)=>a+f.len,0);
  for(const f of FOOT){const n=Math.round(90*f.len/tot);
  for(let i=0;i<n;i++)strollers.push({f,d:rnd(0,f.len),v:(Math.random()<.5?-1:1)*rnd(.9,1.6),side:rnd(-1.1,1.1),ci:Math.floor(Math.random()*12),ph:rnd(0,6),x:0,
  z:0});}})();
const ROOF_ZOOM=14; // échelle (px/m) au-delà de laquelle les toits effaçables s’effacent (propriétaire 04/12 : plus près qu’avant, 9,5 ; ESTIMÉ)
let clock=0,wet=0,roofA=1,hideA=1;
// Files couvertes (propriétaire, 2026-11-16, lot 5, générique) : couloirs sous la gare, sous un bâtiment, sous un rocher ou en tunnel, et leurs visiteurs, MASQUÉS par défaut ;
// visibles seulement avec « Masquer la gare » (G.hideSt, hideA → 0), plus au simple zoom ni avec les toits retirés.
// Abris (issue #15, b.ab : auvents OSM building=roof, bâtiments au-dessus de la file ou du quai) : effacés au zoom et par « Toits », comme SITE.fade ; un auvent reste un peu translucide (0,8).
// Remise du garage (issue #43, propriétaire 20/11 : train de Zeus « disparu » sous un toit gris, bâtiment OSM w148159085 au-dessus de la voie de garage) : tout bâtiment
// (hors gare) qui recouvre une voie de garage (LANES, b.yd) a un toit opaque effacé comme celui des gares (propriétaire 21/11) : au zoom rapproché, par « Toits » et « Masquer la gare » (roofA).
const bldA=b=>{if(nivOff(b.r))return 0;const a=b.fade?(b.cvb?Math.min(roofA,hideA):roofA):b.cvb?hideA:1;return b.yd?Math.min(a,roofA):b.canopy?.8*a:a;};
const lw=(w,minPx)=>{ctx.lineWidth=Math.max(w,(minPx||0)/cam.s);};
