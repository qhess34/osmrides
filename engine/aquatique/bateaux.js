'use strict';
/* ══════════ BATEAUX : tronçons du parcours, physique, attente avant les descentes (docs/ref/aquatique.md) ══════════
   SITE.water = { sections:[{t:'station'|'lift'|'drop'|'frein', s0, s1, belt:'tapis'|'planches'}], boats, boat:{shape:'buche'|'bouee', len, width, seats}, … }
   Hors de ces tronçons : canal, le bateau suit le courant. Les abscisses viendront d'OSM (water_ride:track) ; ici elles sont données par le site.
   TOUTES les valeurs par défaut ci-dessous sont ESTIMÉES : OSM ne les donne pas. */
const EAU=(()=>{const w=SITE.water||{},b=w.boat||{},shape=b.shape==='bouee'?'bouee':'buche',num=(v,d)=>v>0?+v:d;
  return {shape,look:b.look,col:b.col,cols:shape==='buche'&&b.cols>1?+b.cols:1,arret:(w.station==='arret'||w.station==='operateur')&&w.quai!==false,envoi:w.station==='operateur', // cols : places de front par rangée ; arret : gare où le bateau s'arrête, quai à portillons (portillons.js) ; envoi : pas de portillon, l'opérateur envoie les visiteurs au bateau arrêté
    len:num(b.len,shape==='bouee'?2.4:3.2),width:num(b.width,shape==='bouee'?2.4:1.3),seats:num(b.seats,shape==='bouee'?9:4),
    boats:num(w.boats,6),current:num(w.current,1.6),belt:num(w.belt,1.4),station:num(w.stationSpeed,w.station==='arret'||w.station==='operateur'?1:w.quai===false?.7:.4),dwell:num(w.dwell,12), // m/s et s
    friction:w.friction>=0?+w.friction:.06,splash:num(w.splash,12),drag:num(w.drag,.11), // frottement sur la glissière ; longueur de la gerbe (m) ; freinage par l'eau (1/m)
    brake:2,gap:.35,channel:num(w.channel,shape==='bouee'?4:2.1),
    quai:w.quai!==false};})(); // butée avant descente (m/s²), jeu entre deux bateaux (m), largeur d'eau (m)
// tronçons : ceux du site, sinon lus sur les repères de OSM.cps posés par l'import (import.js : st0/st1, m<k>a/b montées, d<k>a/b descentes, f<k>a/b lignes de frein)
function sectionsLues(){const w=SITE.water||{},out=[];
  for(const tag in TAG){const m=/^(st|[mdf]\d+)(0|a)$/.exec(tag);if(!m||(m[1]==='st')!==(m[2]==='0'))continue;
    const fin=m[1]==='st'?'st1':m[1]+'b',t=m[1]==='st'?'station':m[1][0]==='m'?'lift':m[1][0]==='f'?'frein':'drop';if(TAG[fin]==null)continue;
    out.push({t,s0:TAG[tag],s1:TAG[fin]||L,belt:t==='lift'?(w.belts&&w.belts[m[1].slice(1)])||w.belt_type:undefined});}
  return out;}
const SECT=((SITE.water||{}).sections||sectionsLues()).map(q=>q&&Object.assign({},q,{s0:typeof q.s0==='string'?TAG[q.s0]:q.s0,s1:q.s1===null?L:typeof q.s1==='string'?TAG[q.s1]:q.s1})).filter(q=>q&&q.s1>q.s0&&['station','lift','drop','frein'].includes(q.t)).map(q=>Object.assign({},q)).sort((a,b)=>a.s0-b.s0);
const ROUES=Object.keys(TAG).filter(t=>/^r\d+a$/.test(t)&&TAG[t.slice(0,-1)+'b']!=null).map(t=>[TAG[t],TAG[t.slice(0,-1)+'b']||L]); // descentes sur roues (water_ride:track=wheeled, import.js) : rails
const aval=(a,b)=>(((b-a)%L)+L)%L; // distance de a à b dans le sens du courant
const dans=(s,a,b)=>aval(a,s)<=aval(a,b);
const secAt=s=>SECT.find(q=>dans(s,q.s0,q.s1));
// niveaux OSM de la voie d'eau (OSM.levels, import.js) et rang d'ordre vertical commun (docs/ref/decor.md : layer > 0, sinon 0)
const NIV=Array.isArray(OSM.levels)?OSM.levels:[],nivEau=s=>{const l=NIV.find(l=>s>=l[0]&&s<=l[1]);return l?l[2]:0;},rangEau=s=>rangOf(nivEau(((s%L)+L)%L));
// descentes : point d'attente hp (avant du bateau arrêté en haut), libre à partir de fin (bas de la descente + gerbe + un bateau)
const DROPS=SECT.filter(q=>q.t==='drop').map(q=>({s0:q.s0,s1:q.s1,hp:(q.s0-.3+L)%L,fin:(q.s1+EAU.splash+EAU.len)%L}));
const STATION=SECT.find(q=>q.t==='station')||null,ARRET=STATION?(STATION.s1-.6+L)%L:null;
/* Lignes de frein (propriétaire 24/12, La Revanche des Pirates : « les freins servent à réguler les cantons, plusieurs bateaux peuvent aller sur une même ligne ») : les bateaux s'y serrent derrière le premier, retenu au
   bout (hp) tant que son canton, de ce frein à la ligne suivante (ou à la gare), a déjà ses adm bateaux. adm : SITE.water.cantons[k], sinon un bateau par CANTON m (ESTIMÉ). Avant une descente, la règle DROPS s'ajoute. */
// entraînement au choix pour chaque lift, chaque frein et la gare (propriétaire 24/12) : 'tapis' (noir), 'planches' (tapis à planches) ou 'roues' (roues de friction). Dessin seul : la marche des bateaux ne change pas.
// Freins : SITE.water.brakes {n° de frein: type}, sinon SITE.water.brake (tous), sinon garnitures le long du canal. Gare : SITE.water.stationBelt, sinon tapis en marche, ou canal quand le bateau s'arrête.
// Rivière (attraction=river_rafting : bouées ou grandes barques) : sans réglage, roues de friction en gare et sur tous les freins (propriétaire 29/12).
const RIVIERE=EAU.shape==='bouee'||EAU.look==='large';
const typeGare=()=>PLATEAU?'plateau':(SITE.water||{}).stationBelt||(RIVIERE?'roues':EAU.shape==='buche'&&!EAU.arret?'tapis':'canal');
const typeFrein=k=>(w=>(w.brakes||{})[k]||w.brake||(RIVIERE?'roues':'garnitures'))(SITE.water||{});
const CANTON=80,FREINS=(()=>{const F=SECT.filter(q=>q.t==='frein');return F.map((q,k)=>{const hp=(q.s1-.3+L)%L,s=[...F.filter(f=>f!==q).map(f=>f.s0),...(STATION?[STATION.s0]:[])].sort((a,b)=>aval(hp,a)-aval(hp,b))[0],fin=s==null?q.s0:s,long=aval(hp,fin);
  return {s0:q.s0,s1:q.s1,hp,fin,long,cap:Math.max(1,Math.floor((q.s1-q.s0-.3+EAU.gap)/(EAU.len+EAU.gap))),adm:((SITE.water||{}).cantons||{})[k]>0?+SITE.water.cantons[k]:Math.max(1,Math.round(long/CANTON))};});})();
const bateaux=Array.from({length:Math.max(1,Math.min(EAU.boats,Math.floor(L/(EAU.len+2))))},(_,i)=>({i,s:0,v:0,dwell:0,served:false,held:-1,wet:false,tours:0,ang:0,
  seats:new Array(EAU.seats).fill(null),descendu:false,monte:false})); // gare (quai.js) : voyageurs déjà descendus, nouveaux déjà appelés
// montées commandées une par une au pupitre (propriétaire 23/12) : G.lifts[k] vrai = en marche. Attraction fermée : les bûches sont rangées sur les montées et dans la gare, tapis à l'arrêt ; les bouées restent réparties dans le canal
const LIFTS=SECT.filter(q=>q.t==='lift'),RANGE=EAU.shape==='buche'&&!EAU.arret&&!FREINS.length&&LIFTS.length>0&&(SITE.water||{}).range!==false;
// vitesses (m/s) : réglage de l'éditeur (beltSpeeds par lift, sinon belt ; stationSpeed), changées au pupitre pendant la partie (G.vLifts, G.vGare ; propriétaire 23/12)
const VT={lift:[.3,4,.1],gare:[.1,1.5,.05]},VL0=LIFTS.map((q,k)=>{const v=((SITE.water||{}).beltSpeeds||{})[k];return v>0?+v:EAU.belt;});
G.vLifts=VL0.slice();G.vGare=EAU.station;
G.lifts=LIFTS.map(()=>!RANGE);G.convoyeur=!RANGE; // convoyeur : tapis de la gare en marche
// freins au pupitre : G.freins[k] vrai = automatique (lâche quand le canton est libre), faux = serré ; G.lacher[k] : lâcher un bateau, dès que le canton est libre
G.freins=FREINS.map(()=>true);G.lacher=FREINS.map(()=>false);
const absent=o=>!!o.at&&o.at.d>=ATL.degage; // bateau sorti de l'eau (atelier.js) : il ne gêne plus le canal
const surLift=k=>bateaux.filter(o=>!absent(o)&&secAt((o.s-EAU.len/2+L)%L)===LIFTS[k]).length,capLift=k=>Math.max(1,Math.floor((LIFTS[k].s1-LIFTS[k].s0-.5)/(EAU.len+EAU.gap)));
// tapis de la gare en deux parties quand il y a un local de maintenance (atelier.js) : amont (G.convoyeur) et devant le local (G.convoyeur2) ; un bateau est sur la seconde dès que son avant a passé la jonction
const surAval=o=>!!ATL&&dans(o.s,(ATL.coupe+.03)%L,(STATION.s1+EAU.len)%L);
const gareArretee=()=>G.estop||equipArrete('gare')||bateaux.some(o=>o.rev>0); // arrêt d'urgence, panne ou révision (entretien.js) ; équipe au travail sur un bateau en gare
/* Convoyeurs enchaînés (propriétaire, 31/12 : « lorsqu'un convoyeur est arrêté, en amont le suivant s'arrête aussi ») : un tapis, un lift ou un plateau s'arrête avec celui où il déverse ses bateaux, et repart avec lui ;
   de proche en proche. Enchaînés : moins d'une place de bateau entre les deux, sinon les bateaux attendent sur l'eau et chacun reste indépendant. La commande du joueur (G.lifts, G.convoyeur, G.convoyeur2) ne change pas. */
let CHAINE=null; // convoyeur -> suivant ; calculée au premier usage (PLATEAU se charge après cette couche)
const apres=q=>{if(!CHAINE){const C=[...LIFTS,STATION&&typeGare()!=='canal'&&!EAU.arret?STATION:null].filter(Boolean);CHAINE=new Map(C.map(a=>[a,C.find(b=>b!==a&&aval(a.s1,b.s0)<EAU.len+EAU.gap)||null]));}return CHAINE.get(q)||null;};
const suite=q=>{const p=apres(q);return !p||(p===STATION?tapisAmont():liftMarche(p));}; // le convoyeur suivant avance, ou il n'y en a pas
const tapisAval=()=>!gareArretee()&&(ATL?G.convoyeur2:G.convoyeur)!==false&&suite(STATION),tapisAmont=()=>ATL?!gareArretee()&&G.convoyeur!==false&&tapisAval():tapisAval(),tapisDe=o=>surAval(o)?tapisAval():tapisAmont();
const gareMarche=()=>tapisAmont()||tapisAval(),dansStation=()=>STATION?bateaux.filter(o=>!absent(o)&&dans((o.s-EAU.len/2+L)%L,STATION.s0,STATION.s1)).length:0;
const dansCanton=(k,self)=>bateaux.filter(o=>o!==self&&!absent(o)&&(x=>x>.02&&x<=FREINS[k].long)(aval(FREINS[k].hp,o.s))).length,surFrein=k=>bateaux.filter(o=>!absent(o)&&dans(o.s,FREINS[k].s0,FREINS[k].hp)).length;
// frein commandé par un script : ses capteurs décident seuls, sans compter les bateaux (propriétaire 29/12) ; en Manuel les scripts sont arrêtés, la règle ordinaire revient
/* Mode des freins (propriétaire, 29/12 : « switcher entre mode canton ou script ») : SITE.water.departs = 'cantons' (nombre de bateaux admis ; tous les scripts sont arrêtés) ou 'scripts' (les capteurs décident seuls,
   pour tous les freins : un frein qu'aucun script ne retient laisse passer). Sans réglage : 'scripts' dès qu'un script commande un frein. */
const departs=()=>(SITE.water||{}).departs||(scrCompile().F.size?'scripts':'cantons');
let DEPARTS='cantons'; // relu à chaque pas (les scripts se chargent après cette couche)
const parScripts=()=>DEPARTS==='scripts'&&!scrCoupe();
const voieLibre=(k,o)=>parScripts()||dansCanton(k,o)<FREINS[k].adm;
const freinLache=(k,o)=>!G.estop&&!equipArrete('frein'+(k+1))&&(G.lacher[k]||G.freins[k]&&(c=>c!==undefined?c>0:!(G.zs&&G.zs['F'+(k+1)]))((G.zc||{})['F'+(k+1)]))&&voieLibre(k,o);
const liftMarche=q=>{const k=LIFTS.indexOf(q);return !G.estop&&!equipArrete('lift'+(k+1))&&G.lifts[k]!==false&&!liftScript('Lift'+(k+1))&&suite(q);};
// tronçons nommés de la carte de l'éditeur : gare, freins, lifts (mêmes noms que le pupitre et les scripts)
const tronconsNommes=()=>{const f=mkF(),pts=(a,b)=>{const n=Math.max(1,Math.ceil(aval(a,b)/1.5));return Array.from({length:n+1},(_,i)=>{frameAt((a+aval(a,b)*i/n)%L,f);return [+f.p.x.toFixed(2),+f.p.z.toFixed(2)];});};
  return FREINS.map((q,k)=>({id:'F'+(k+1),name:'Frein '+(k+1),pts:pts(q.s0,q.s1)})).concat(LIFTS.map((q,k)=>({id:'Lift'+(k+1),name:'Lift '+(k+1),pts:pts(q.s0,q.s1)})),STATION?[{id:'St',name:'Gare',pts:pts(STATION.s0,STATION.s1)}]:[]);};
// départ, attraction en marche : un à l'arrêt en gare, les autres répartis dans le canal (jamais sur une descente ni dans sa gerbe)
{const libre=s=>!SECT.some(q=>q.t!=='station'&&dans(s,q.s0-EAU.len-1,q.s1+EAU.splash+EAU.len));
  const horsTout=s=>!SECT.some(q=>dans(s,q.s0,q.t==='drop'?q.s1+EAU.splash+EAU.len:q.s1));
  const P=[];if(RANGE)LIFTS.forEach((q,k)=>{for(let i=0;i<capLift(k);i++)P.push(q.s1-.5-i*(EAU.len+EAU.gap));}); // places de rangement, du haut de chaque montée vers le bas
    if(RANGE&&STATION)for(let s=STATION.s1-.3;s-EAU.len>=STATION.s0;s-=EAU.len+EAU.gap)P.push(s); // puis la gare (propriétaire 23/12)
    if(FREINS.length){if(ARRET!=null)P.push(ARRET);for(const f of FREINS)for(let i=0;i<f.cap;i++)P.push((f.hp-i*(EAU.len+EAU.gap)+L)%L);} // un en gare, puis serrés sur les lignes de frein (ESTIMÉ), puis dans l'eau devant la gare
    // en trop : dans l'eau, serrés au pied des montées, la plus longue réserve d'abord (hors gare, descentes et gerbes)
    const F=LIFTS.map(q=>{const r=[];for(let s=q.s0-.1;r.length<bateaux.length;s-=EAU.len+EAU.gap){const n=(s+L)%L,c=(s-EAU.len+L)%L;if(!horsTout(n)||!horsTout(c))break;r.push(n);}return r;});if(RANGE)P.push(...F.sort((a,b)=>b.length-a.length).flat());
  let s=RANGE?LIFTS[0].s0:ARRET!=null?ARRET:0;bateaux.forEach((o,i)=>{if(i<P.length){o.s=P[i];return;}if(i&&i===P.length&&FREINS.length&&ARRET!=null)s=ARRET;if(i||RANGE){let k=0;do{s=(s-EAU.len-EAU.gap-.5+L)%L;}while(!libre(s)&&++k<L);}o.s=s;});}
const GERBES=[]; // gouttes et écume : {x,z,h,vx,vz,t,vie,r}
let graine=1;const alea=()=>(graine=(graine*16807)%2147483647)/2147483647; // suite fixe : même image d'une partie à l'autre
function gerbe(o,force){const f=frameAt(o.s,mkF()),n=Math.round(14+force*5);
  const rg=rangEau(o.s);for(let i=0;i<n;i++){const cote=i%2?1:-1,av=alea()*.8,lat=(.35+alea())*cote;
    GERBES.push({x:f.p.x+f.R.x*cote*EAU.width*.4,z:f.p.z+f.R.z*cote*EAU.width*.4,h:f.p.y,
      vx:(f.T.x*av+f.R.x*lat)*force*.55,vz:(f.T.z*av+f.R.z*lat)*force*.55,t:0,rg,vie:.6+alea()*.9,r:.12+alea()*.28});}
  if(GERBES.length>700)GERBES.splice(0,GERBES.length-700);}
const occupee=(d,self)=>bateaux.some(o=>o!==self&&!absent(o)&&(x=>x>.01&&x<=aval(d.hp,d.fin))(aval(d.hp,o.s))); // un bateau au-delà du point d'attente, pas encore sorti
const enDescente=o=>DROPS.some(d=>(x=>x>.01&&x<=aval(d.hp,d.fin))(aval(d.hp,o.s)));
function pasBateau(o,dt){
  if(o.at){o.v=0;return;} // au treuil ou au local (atelier.js)
  const c=(o.s-EAU.len/2+L)%L,q=secAt(c),f0=frameAt(c,mkF()),pente=-f0.T.y; // pente > 0 : la voie descend
  if(q&&q.t==='drop'){o.v=Math.max(.8,o.v+9.81*(pente-EAU.friction*Math.sqrt(Math.max(0,1-pente*pente)))*dt);o.wet=true;}
  else{let but=q&&q.t==='lift'?G.vLifts[LIFTS.indexOf(q)]:q&&q.t==='station'?PLATEAU?vPlateau(c):G.vGare:EAU.current*allure(o);
    if(q&&(q.t==='lift'?!liftMarche(q):q.t==='station'&&!tapisDe(o)))but=0; // arrêt d'urgence : tapis et convoyeur de gare coupés
    if(o.wet&&o.v>EAU.current+.3){ // bas de la descente : l'eau freine, gerbe en V
      if(!o.splashed){gerbe(o,o.v);sfx.gerbe(o.v,f0.p.x,f0.p.z);o.splashed=true;}o.v=Math.max(but,o.v-EAU.drag*o.v*o.v*dt);if(alea()<dt*14)gerbe(o,o.v*.4);}
    else{o.wet=false;o.splashed=false;o.v+=clamp(but-o.v,-EAU.brake*dt,1.2*dt);}}
  let lim=1e9; // distance que l'avant peut encore parcourir
  o.held=-1;
  // arrêté au point d'attente, un arrondi peut le mettre un rien plus loin : il attend toujours (sinon il descendait trop tôt)
  DROPS.forEach((d,k)=>{let x=aval(o.s,d.hp);if(x>L-.02)x=0;if(x<8&&occupee(d,o)){lim=Math.min(lim,x);o.held=k;}});
  LIFTS.forEach(l=>{if(l!==q&&!liftMarche(l)){const x=aval(o.s,l.s0);if(x<8)lim=Math.min(lim,x);}}); // montée arrêtée : l'avant du bateau bute au pied du tapis
  if(ATL&&!surAval(o)&&!tapisAval()){const x=aval(o.s,ATL.coupe);if(x<8)lim=Math.min(lim,x);} // tapis arrêté devant le local : les suivants attendent à la jonction
  if(STATION&&q!==STATION&&!tapisAmont()){const x=aval(o.s,STATION.s0);if(x<8)lim=Math.min(lim,x);} // de même à l'entrée de la gare arrêtée
  let fr=-1;FREINS.forEach((f,k)=>{let x=aval(o.s,f.hp);if(x>L-.02)x=0;if(x<8){if(freinLache(k,o))fr=k;else lim=Math.min(lim,x);}});
  if(ARRET!=null&&(!EAU.quai||EAU.arret)&&!o.served){const x=aval(o.s,ARRET);if(x<6)lim=Math.min(lim,x);}
  for(const p of bateaux){if(p===o||absent(p))continue;lim=Math.min(lim,limite(o,p));}
  if(o.dwell>0){o.dwell-=dt;o.v=0;if(o.dwell<=0){o.dwell=0;o.served=true;}return;}
  if(!(q&&q.t==='drop')&&lim<8)o.v=Math.min(o.v,Math.sqrt(2*EAU.brake*Math.max(0,lim)));
  const pas=o.v*dt/echelle(o),d=Math.min(pas,lim);if(d<pas&&lim<.02)o.v=0;
  const av=o.s;o.s=(o.s+d)%L;if(fr>=0&&d>0&&(x=>x>L/2&&x<L-.02)(aval(o.s,FREINS[fr].hp))&&G.lacher[fr])G.lacher[fr]=false;if(o.s<av){o.tours++;lapMesure(o);useBateau(o);}
  if(ARRET!=null&&(!EAU.quai||EAU.arret)){if(!o.served&&aval(o.s,ARRET)<.05){o.v=0;if(!EAU.arret)o.dwell=EAU.dwell;}
    else if(o.served&&!dans(o.s,STATION.s0,STATION.s1))o.served=false;}
  derive(o,dt); // bassins (bassin.js)
  if(EAU.shape==='bouee')tourneBouee(o,dt,q); // les bouées tournent sur elles-mêmes (bouee.js)
}
/* Partie reprise (quai.js, restaure) : deux bateaux ne se chevauchent jamais. Une partie peut arriver empilée (enregistrée ainsi, bateaux rallongés ou local déplacé depuis). Le bateau de devant reste, ceux qui le
   chevauchent reculent derrière lui, jamais dans une descente ni sa gerbe : alors au point d'attente. Rien ne bouge dans une partie saine. */
function espacer(){
  const P=bateaux.filter(o=>!absent(o)),devant=o=>Math.min(L,...P.filter(q=>q!==o).map(q=>aval(o.s,q.s)||(q.i>o.i?L:0))); // eau libre devant o ; au même point : le premier numéro est derrière
  for(const o of P)if(!(o.s>=0&&o.s<L))o.s=aval(0,o.s||0);
  if(P.length<2)return;const tete=P.reduce((a,o)=>devant(o)>devant(a)?o:a),recul=o=>o===tete?-1:aval(o.s,tete.s);let u=0,av=tete; // u : recul depuis le bateau de tête
  for(const o of P.sort((a,b)=>recul(a)-recul(b)).slice(1)){const x=aval(o.s,tete.s);if(enEau(o)&&enEau(av)?P.every(q=>q===o||!enEau(q)||(a=>Math.hypot(a.x-poseBateau(q).x,a.z-poseBateau(q).z)>EAU.len-.1)(poseBateau(o))):x>=u+EAU.len-.05){u=x;av=o;continue;}av=o;
    u+=EAU.len+EAU.gap;for(const d of DROPS){const y=aval(d.hp,(tete.s-u+2*L)%L);if(y>.01&&y<=aval(d.hp,d.fin))u+=y;}
    o.s=(tete.s-u+2*L)%L;o.v=0;o.wet=o.splashed=false;o.at=null;}} // bateau encore sous le treuil : décroché
// place i dans le repère du bateau (x vers l'avant), puis dans le monde
// bûche : places également réparties, ou serrées par rangs (SITE.water.boat.rows, de l'avant vers l'arrière, ex. [3,2]) avec une séparation entre deux rangs ; écarts ESTIMÉS
const RANGS=(()=>{const r=((SITE.water||{}).boat||{}).rows;if(EAU.shape!=='buche'||!Array.isArray(r)||r.reduce((a,b)=>a+b,0)!==EAU.seats)return null;
  const E=.42,ES=.7,x=[],sep=[];let u=0;r.forEach((n,k)=>{if(k){sep.push(u-ES/2);u-=ES;}for(let i=0;i<n;i++){if(i)u-=E;x.push(u);}}); // u : du premier passager vers l'arrière
  return {x:x.map(v=>v-u/2-EAU.len*.05).reverse(),sep:sep.map(v=>v-u/2-EAU.len*.05)};})(); // centré dans l'habitacle ; place 0 à l'arrière
const siegeLocal=i=>{if(EAU.cols>1){const n=Math.ceil(EAU.seats/EAU.cols),r=Math.floor(i/EAU.cols);return [EAU.len*(.27-(n>1?.6*r/(n-1):.3)),(i%EAU.cols-(EAU.cols-1)/2)*EAU.width*.2];} // rangées de front, de l'avant vers l'arrière (écarts ESTIMÉS)
  if(RANGS)return [RANGS.x[i],0];if(EAU.shape==='bouee'){const a=i*6.283/EAU.seats,r=EAU.width*.27;return [Math.cos(a)*r,Math.sin(a)*r];}
  const l=EAU.len/2,pas=l*1.45/EAU.seats;return [-l*.74+i*pas+pas*.17,0];};
function siege(o,i){const p=poseBateau(o),a=p.a+o.ang,[x,y]=siegeLocal(i);
  return [p.x+x*Math.cos(a)-y*Math.sin(a),p.z+x*Math.sin(a)+y*Math.cos(a)];}
const tapis=LIFTS.map(()=>0);const rouesFr=FREINS.map(()=>0);let tapisGare=0,tapisGare2=0,courant=0; // phases du dessin (m parcourus par les tapis des montées, celui de la gare et l'eau)
extension({nom:'aquatique',scripts:{ // scripts (engine/noyau/scripts.js) : lignes de frein F1…n ; la gare se lit seulement
    vehicules:()=>bateaux.filter(o=>!absent(o)).map(o=>({i:o.i,s:o.s,l:EAU.len})),
    coupes:()=>DEPARTS==='cantons'&&(SITE.water||{}).departs?['freins en mode cantons']:[],
    noms:()=>['Bateau'],longueurs:()=>[EAU.len],
    lifts:()=>LIFTS.map((q,k)=>({id:'Lift'+(k+1),name:'Lift '+(k+1)})),
    zones:()=>LIFTS.map((q,k)=>({id:'Lift'+(k+1),name:'Lift '+(k+1),plage:[q.s0,q.s1],frein:false,dedans:()=>bateaux.filter(o=>!absent(o)&&dans(o.s,q.s0,q.s1)).map(o=>({i:o.i,arret:o.v<.01}))})).concat(STATION?[{id:'St',name:'Gare',plage:[STATION.s0,EAU.arret?ARRET:STATION.s1],frein:false,dedans:()=>bateaux.filter(o=>!absent(o)&&dans(o.s,STATION.s0,STATION.s1)).map(o=>({i:o.i,arret:o.v<.01}))}]:[]).concat(FREINS.map((f,k)=>({id:'F'+(k+1),name:'Frein '+(k+1),plage:[f.s0,f.hp],frein:true,moteur:{av:()=>G.freins[k]?'':'Frein '+(k+1)+' serré au pupitre.',stop:()=>''}, // un bateau ne recule pas
     
      dedans:()=>bateaux.filter(o=>!absent(o)&&dans(o.s,f.s0,(f.hp+.02)%L)).sort((a,b)=>aval(a.s,f.s1)-aval(b.s,f.s1)).map(o=>({i:o.i,arret:o.v<.01})),
      libre:()=>equipArrete('frein'+(k+1))?'Frein '+(k+1)+' en panne ou en révision.':!G.freins[k]?'Frein '+(k+1)+' serré au pupitre.':voieLibre(k)||'bateau de devant trop proche du frein '+(k+1)+'.'})))},
  step(dt){DEPARTS=departs();LIFTS.forEach((q,k)=>{if(liftMarche(q))tapis[k]=(tapis[k]+G.vLifts[k]*dt)%1e4;});if(tapisAmont())tapisGare=(tapisGare+G.vGare*dt)%1e4;if(tapisAval())tapisGare2=(tapisGare2+G.vGare*dt)%1e4; // arrêt d'urgence : tapis arrêtés
    FREINS.forEach((f,k)=>{if(freinLache(k))rouesFr[k]=(rouesFr[k]+EAU.current*dt)%1e4;}); // roues, tapis ou planches d'un frein : ils avancent quand le frein laisse passer
    if(EAU.arret&&!G.estop&&bateaux.some(o=>o.v>.01&&!absent(o)&&dansGare(o)!=null))tapisGare=(tapisGare+EAU.station*dt)%1e4; // gare où le bateau s'arrête : la bande n'avance qu'avec lui
    courant=(courant+EAU.current*dt)%1e4;
    // dans le sens aval d'abord : un bateau avance avant celui qui le suit
    for(const o of bateaux)pasBateau(o,dt);contacts();
    for(let i=GERBES.length-1;i>=0;i--){const g=GERBES[i];g.t+=dt;g.x+=g.vx*dt;g.z+=g.vz*dt;const k=Math.pow(.2,dt);g.vx*=k;g.vz*=k;if(g.t>g.vie)GERBES.splice(i,1);}}});
