'use strict';
/* ══════════ RAILS MOBILES DU CIRCUIT (docs/manoeuvres.md « Rails mobiles du circuit », docs/ref/garage.md) ══════════
   Règle générale (propriétaire 17/12, verbatim) : « un rail moving est un rail mobile où on règle ses positions, garage ou pas. L'aspect garage est géré par le rail maintenance
   uniquement. » ; « on se base sur OSM, ensuite le moteur interprète, l'éditeur corrige ».
   - Chaque way roller_coaster:track=moving du circuit (OSM.movs, écrit par l'import : id, abscisses estimées, géométrie OSM) est UN rail mobile, appareil à part entière :
     son étendue est EXACTEMENT le way OSM, projeté sur le circuit du moteur (bouts du way), sans aucune extension. Données d'avant OSM.movs : repères tr0 → tr1.
   - Ses positions (GAME.site.movs = {<id>: {pos: [{name, d}], cw}}) se règlent dans l'éditeur (engine/voies/editeur-rails-mobiles.js) ; d = décalage latéral (m) vers -R
     (même sens que yard.rails, side -1). Position à |d| < RTOL = circuit raccordé ; toute autre position coupe le circuit.
   - Indépendant du garage : le garage (voies maintenance / storage, SITE.yard.lanes) a son propre appareil (garage.js, appareil.js). Seule exception, physique : un way moving qui
     EST le rail porté par l'appareil du garage (même portion du circuit que le pont transbordeur ou le tronçon de l'aiguillage) reste ce rail, réglé avec l'appareil (railsEd) ;
     jamais deux appareils sur le même rail. Sans voie de garage, il n'y a aucun appareil de garage : tout way moving du circuit est un rail mobile d'ici.
   Mécanique (même règle que l'appareil du garage, docs/manoeuvres.md « Règle de retenue ») : le rail ne bouge que vide (aucun véhicule dessus ni en approche depuis sa zone de
   retenue) ; hors du circuit, la dernière zone d'attente avant le rail (hold) retient les véhicules (gare : départ refusé avec la raison). Aucun dessin ici (montagnes-russes/). */
const MV_PROJ=1.5; // m : distance au circuit d'un bout du way pour qu'il soit projeté (ESTIMÉ ; le way est un tronçon du circuit, l'écart réel est de quelques cm)
// étiquettes courtes et toutes différentes des boutons du pupitre (« Position 2 » -> « P2 », « Circuit » -> « Cir ») : 4 caractères au plus
function mvAbr(N){const one=n=>{const t=String(n).trim(),m=t.match(/^(\S)\S*\s+.*?(\d+)$/);return m?(m[1]+m[2]).slice(0,4):t.slice(0,3);};const A=N.map(one);
  return A.map((a,i)=>A.indexOf(a)!==i||A.lastIndexOf(a)!==i?(a.slice(0,2)+(i+1)).slice(0,4):a);}
const MVS=(()=>{
  const lanesGar=LANES.length>0,GA=TRAV?R0:SW_A,GB=TRAV?R1:SW_B,out=[];
  const src=Array.isArray(OSM.movs)&&OSM.movs.length?OSM.movs:(TAG.tr0!=null&&TAG.tr1!=null&&TAG.tr1>TAG.tr0?[{id:'tr',s:[TAG.tr0,TAG.tr1]}]:[]);
  const f=mkF(),pt=s=>{frameAt(((s%L)+L)%L,f);return [f.p.x,f.p.z];};
  // abscisse du circuit la plus proche du point q (à moins de MV_PROJ m) ; circuit qui se croise : la plus proche de l'estimation s0 de l'import
  const proj=(q,s0)=>{let best=null;for(let s=0;s<L;s+=.05){const p=pt(s),d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d>MV_PROJ)continue;const e=Math.min(dnS(s,s0),dnS(s0,s));
    if(!best||e<best.e-3||(Math.abs(e-best.e)<=3&&d<best.d))best={s,d,e};}return best;};
  for(const m of src){if(!m||!Array.isArray(m.s))continue;let a=+m.s[0],b=+m.s[1];
    if(Array.isArray(m.p)&&m.p.length>1){const pa=proj(m.p[0],a),pb=proj(m.p[m.p.length-1],b);if(!pa||!pb)continue;a=pa.s;b=pb.s;}
    if(dnS(a,b)>L/2){const t=a;a=b;b=t;} // way tracé à contre-sens du circuit
    if(!(dnS(a,b)>.2))continue;if(b<a)b+=L;
    const gar=lanesGar&&a<GB-.3&&b>GA+.3; // rail porté par l'appareil du garage (même portion du circuit)
    const fa=frameAt(((a%L)+L)%L,mkF()),rl=Math.hypot(fa.R.x,fa.R.z)||1,vx=-fa.R.x/rl,vz=-fa.R.z/rl;
    const pts=[],n=Math.max(2,Math.ceil((b-a)/.25));for(let i=0;i<=n;i++)pts.push(pt(a+(b-a)*i/n));
    out.push({id:String(m.id),a,b,len:b-a,vx,vz,pts,gar,osm:Array.isArray(m.p)?m.p:null});}
  // positions : GAME.site.movs[id] ; réglage d'un rail mobile sans garage de 0.20 à 0.21 (yard.rails, rail 'circuit' ; yard.catwalks.circuit) repris pour le seul rail mobile
  const libres=out.filter(r=>!r.gar);
  const cfg=()=>SITE.movs&&typeof SITE.movs==='object'?SITE.movs:{},ancien=()=>{const R=YD.rails;if(lanesGar||libres.length!==1||!R||typeof R!=='object')return null;
    const g=Array.isArray(R.groups)?R.groups.find(x=>x&&Array.isArray(x.rails)&&x.rails.includes('circuit')):null;
    return g&&Array.isArray(g.pos)?g.pos.map(q=>({name:q&&q.name,d:q&&q.d&&+q.d.circuit})):R.circuit&&Array.isArray(R.circuit.pos)?R.circuit.pos:null;};
  out.forEach((r,i)=>{r.i=i;r.name=libres.length>1&&!r.gar?'Rail mobile '+(libres.indexOf(r)+1):'Rail mobile';if(r.gar)return;
    r.regle=()=>{const CFG=cfg(),c=CFG[r.id]&&typeof CFG[r.id]==='object'?CFG[r.id]:{},P=(Array.isArray(c.pos)?c.pos:ancien()||[]).filter(q=>q&&isFinite(+q.d)).map(q=>({name:String(q.name||'').slice(0,40),d:+q.d}));
    if(!P.some(q=>Math.abs(q.d)<RTOL))P.unshift({name:'Circuit',d:0}); // une position raccorde toujours le circuit (nommée « P » avant 0.22 : noms enregistrés gardés)
    const seen=new Set();r.pos=P.filter(q=>{const k=Math.round(q.d/RTOL);if(seen.has(k))return false;seen.add(k);return true;}).map((q,k)=>({name:q.name||'Position '+(k+1),d:q.d}));
    r.cw=c.cw!==undefined?c.cw:(libres.length===1&&!lanesGar&&YD.catwalks&&YD.catwalks.circuit)||'none';
    r.p0=Math.max(0,r.pos.findIndex(q=>Math.abs(q.d)<RTOL));const st=typeof c.start==='string'?r.pos.findIndex(q=>q.name===c.start):-1;if(st>=0)r.p0=st; // position de départ (repos) : GAME.site.movs[id].start = son nom, sinon celle du circuit
    r.abr=mvAbr(r.pos.map(q=>q.name));};r.regle(); // relu à chaud quand GAME.site.movs change (reMovs)
    // zone de retenue : dernière zone d'attente dont le point d'arrêt est à plus de 0,5 m avant le rail
    r.hold=WZ.reduce((h,z)=>{const d=dnS(zStop(z),r.a);return d>.5&&(h==null||d<dnS(zStop(h),r.a))?z:h;},null);r.holdS=r.hold?zStop(r.hold):null;});
  return out;})();
const MVR=MVS.filter(r=>!r.gar); // rails mobiles réglés ici
const mvSt=r=>{G.mv=G.mv&&typeof G.mv==='object'?G.mv:{};let s=G.mv[r.id];if(!s||!(s.pos<r.pos.length)||!(s.to<r.pos.length))s=G.mv[r.id]={pos:r.p0,to:r.p0,k:1,d:MV.t};return s;};
// positions changées dans l'éditeur : relues à chaud ; chaque rail reste où il est (même décalage, sinon la position du même nom, sinon celle de départ)
function reMovs(){for(const r of MVR){const s=mvSt(r),q=r.pos[s.to];r.regle();let p=r.pos.findIndex(o=>Math.abs(o.d-q.d)<.005);if(p<0)p=r.pos.findIndex(o=>o.name===q.name);if(p<0)p=r.p0;
  if(s.pos!==p||s.to!==p)Object.assign(s,{pos:p,to:p,k:1});}return true;}
const mvMoving=r=>{const s=mvSt(r);return s.pos!==s.to;};
const mvD=r=>{const s=mvSt(r);return lerp(r.pos[s.pos].d,r.pos[s.to].d,s.k);}; // décalage actuel (m)
const mvOff=r=>mvMoving(r)||Math.abs(r.pos[mvSt(r).pos].d)>=RTOL; // circuit coupé
const mvShift=i=>{const r=MVS[i];if(!r||r.gar)return null;const d=mvD(r);return [r.vx*d,r.vz*d];}; // déplacement du tronçon dessiné (m)
// verrou : véhicule sur le rail, ou parti de la zone de retenue vers le rail sans l'avoir dégagé
const mvLock=r=>VEHICULES.find(o=>o.st!=='garage'&&(r.holdS!=null?dnS(r.holdS,o.s)>.05&&dnS(r.holdS,o.s)<dnS(r.holdS,r.a)+r.len+VL+1:dnS(r.a-VL-3,o.s)<r.len+2*VL+4));
const mvHoldIn=z=>MVR.some(r=>r.hold===z&&mvOff(r)); // zone d'attente qui retient les véhicules (un rail mobile après elle coupe le circuit)
const mvHoldNom=z=>{const r=MVR.find(x=>x.hold===z&&mvOff(x));return r?r.name:'';};
const mvPosName=(r,p)=>'« '+r.pos[p].name+' »'+(Math.abs(r.pos[p].d)<RTOL?' (circuit)':' (circuit coupé)');
function mvPos(i,p){const r=MVR[i];if(!r||!(p>=0&&p<r.pos.length))return false;const s=mvSt(r),N=r.name;
  if(G.estop)return refuse(N+' : commande refusée, arrêt d\'urgence enclenché.');
  if(mvMoving(r))return refuse(N+' en mouvement : attendez qu\'il soit en place.');
  if(p===s.pos)return refuse(N+' déjà sur '+mvPosName(r,p)+'.');
  const o=mvLock(r);if(o)return refuse(N+' verrouillé : '+o.name+' y est ou s\'en approche.');
  s.to=p;s.k=0;s.d=Math.max(MV.t,Math.abs(r.pos[p].d-r.pos[s.pos].d)/MV.vc);
  log(N+' commandé vers '+mvPosName(r,p)+(Math.abs(r.pos[p].d)>=RTOL?(r.hold==='St'?' : départs bloqués.':r.hold?' : véhicules retenus '+zSur(r.hold)+'.':'.'):'.'));return true;}
function avanceRailsMobiles(dt){if(G.estop)return;for(const r of MVR){const s=mvSt(r);if(s.pos===s.to)continue;s.k+=dt/(s.d||MV.t);
  if(s.k>=1){s.k=1;s.pos=s.to;const nc=Math.abs(r.pos[s.pos].d)>=RTOL;log(r.name+' en place sur '+mvPosName(r,s.pos)+(nc?' : aucun véhicule ne passe.':'.'),nc?'warn':undefined);}}}
// motif de refus du départ de la gare (gare = zone de retenue d'un rail mobile hors du circuit), '' sinon
const mvHoldSt=()=>{const n=mvHoldNom('St');return n?n.toLowerCase()+' hors du circuit, aucune zone de freinage entre la gare et le rail pour retenir le train':'';};
/* Éditeur et tests (lecture seule) : a, b = abscisses du circuit ; pts = tracé au repos ; d = décalage actuel ; pos = positions (conn : en face du circuit) ; cur = position actuelle ; start = position de départ (repos) ; abr = étiquettes du pupitre ;
   gar = rail porté par l'appareil du garage (réglé avec lui, railsEd) ; osm = géométrie du way OSM (m). */
function railsMobilesEd(){return MVS.map(r=>({i:r.i,id:r.id,name:r.name,a:+r.a.toFixed(2),b:+r.b.toFixed(2),len:+r.len.toFixed(2),pts:r.pts.map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]),vx:r.vx,vz:r.vz,
  gar:r.gar,osm:r.osm,hold:r.hold,d:r.gar?0:+mvD(r).toFixed(2),cw:r.cw||'none',pos:r.gar?[]:r.pos.map((q,p)=>({p,name:q.name,d:q.d,conn:Math.abs(q.d)<RTOL?'circuit':null})),cur:r.gar?null:mvSt(r).pos,start:r.gar?null:r.p0,abr:r.gar?[]:r.abr,tol:RTOL}));}
extension({nom:'voies',actions:{mv(arg){const q=String(arg).split(':');mvPos(MVR.findIndex(r=>r.i===+q[0]),+q[1]);}}});
