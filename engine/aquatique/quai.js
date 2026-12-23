'use strict';
/* ══════════ GARE : quai, portillons, embarquement et débarquement (docs/ref/aquatique.md) ══════════
   Un seul bateau à l'arrêt. On débarque d'un côté, on embarque de l'autre (le côté où arrive la file, SITE.board.via). Une place d'attente par siège,
   derrière les portillons ; portillons au bouton du pupitre seulement. Largeurs et distances ESTIMÉES (OSM ne donne pas ce quai). */
const PRIX_EAU=5; // € par voyageur, comme les montagnes russes
const refuseEau=m=>log(m,'warn');
Object.assign(G,{auto:true,estop:false,gatesOpen:false,gate:0,plat:new Array(EAU.seats).fill(null),platT:0,unT:0});
const QUAI=EAU.quai&&ARRET!=null&&SITE.board&&SITE.board.via&&SITE.board.via.length&&SITE.exit?(()=>{
  const f=frameAt((ARRET-EAU.len/2+L)%L,mkF()),V=SITE.board.via,q=V[V.length-1],LS=f.R.x*(q[0]-f.p.x)+f.R.z*(q[1]-f.p.z)<0?-1:1,
    l=Math.hypot(f.T.x,f.T.z)||1,tx=f.T.x/l,tz=f.T.z/l,rx=f.R.x*LS,rz=f.R.z*LS,n=EAU.seats,pas=.6,
    at=(lo,la)=>[f.p.x+tx*lo+rx*la,f.p.z+tz*lo+rz*la],gl=EAU.channel/2+.75,lon=i=>(i-(n-1)/2)*pas,
    demi=Math.max(EAU.len,n*pas)/2+1.2,entree=clamp((q[0]-f.p.x)*tx+(q[1]-f.p.z)*tz,-demi,demi);
  // ordre de remplissage : la place la plus éloignée de l'arrivée d'abord, personne ne passe au travers d'un autre (l'allée est derrière les places)
  return {at,gl,lon,demi,entree,allee:gl+1.3,tx,tz,rx,rz,ordre:Array.from({length:n},(_,i)=>i).sort((a,b)=>Math.abs(lon(b)-entree)-Math.abs(lon(a)-entree))};})():null;
const P3q=(x,z)=>[x,0,z];
const placeQuai=i=>P3q(...QUAI.at(QUAI.lon(i),QUAI.gl+.45));
const aQuai=()=>bateaux.find(o=>o.arrete&&!o.go);
const intervalles=[];let dernier=null,horloge=0; // secondes entre deux départs (attente affichée)
function departEau(b){b.go=true;G.stats.disp++;if(dernier!=null){intervalles.push(horloge-dernier);if(intervalles.length>6)intervalles.shift();}dernier=horloge;}
const assisTous=b=>b.seats.every(s=>!s||s.on);
// pourquoi le bateau à quai ne peut pas partir ('' = il peut)
function refusDepart(b){return !b?'aucun bateau à quai':G.estop?'arrêt d\'urgence':b.debarque?'débarquement en cours':G.gatesOpen||G.gate>.05?'portillons ouverts':!assisTous(b)?'embarquement en cours':'';}
function pasQuai(dt){
  horloge+=dt;if(!QUAI)return;const b=aQuai();
  G.platT-=dt;G.unT-=dt;
  // file -> place libre derrière les portillons
  const fr=SEG_OUT.list[0];
  if(G.platT<=0&&fr&&fr.r<.4){const i=QUAI.ordre.find(i=>!G.plat[i]);
    if(i!=null){removeVisitor(fr);const r=G.plat[i]={ci:fr.ci,ph:fr.ph,on:false};G.platT=.45;
      walker([[fr.x,0,fr.z],...SITE.board.via.map(p=>P3q(p[0],p[1])),P3q(...QUAI.at(QUAI.entree,QUAI.allee)),P3q(...QUAI.at(QUAI.lon(i),QUAI.allee)),placeQuai(i)],r.ci,()=>{r.on=true;},3,0,'wait');G.walkers[G.walkers.length-1].place=i;}}
  G.gate=clamp(G.gate+(G.gatesOpen||G.walkers.some(k=>k.kind==='board')?dt:-dt)/.7,0,1); // un portillon ne se referme pas sur un visiteur qui le franchit
  if(!b)return;
  if(b.debarque){ // un voyageur descend toutes les 0,35 s, du côté opposé à la file, puis sort par les chemins
    if(G.unT>0)return;const i=b.seats.findIndex(Boolean);
    if(i<0){b.debarque=false;return;}
    const v=b.seats[i],[x,z]=siege(b,i),D=SITE.exit.door||SITE.exit.path[0];b.seats[i]=null;G.unT=.35;
    G.stats.riders++;if(!G.sandbox){G.stats.income+=PRIX_EAU;G.money+=PRIX_EAU;}G.sat=clamp(G.sat+.05,0,100);
    walker(exitPath([[x,0,z],P3q(...QUAI.at(QUAI.lon(i),-QUAI.gl-.3)),P3q(D[0],D[1])]),v.ci,null,2.8,0,'alight');return;}
  if(G.gate>.9&&G.gatesOpen)for(let i=0;i<EAU.seats;i++){const r=G.plat[i];
    if(r&&r.on&&!b.seats[i]){G.plat[i]=null;const s=b.seats[i]={ci:r.ci,on:false},[x,z]=siege(b,i);
      walker([placeQuai(i),P3q(...QUAI.at(QUAI.lon(i),QUAI.gl-.25)),[x,0,z]],r.ci,()=>{s.on=true;},1.8,0,'board');Object.assign(G.walkers[G.walkers.length-1],{bat:b.i,place:i});}}
  if(G.auto&&!refusDepart(b)){b.attend+=dt; // départ automatique : portillons refermés à la main
    const n=b.seats.filter(Boolean).length;if(n?b.attend>2:b.attend>8&&!G.queue.length&&!G.plat.some(Boolean))departEau(b);}else b.attend=0;
}
extension({nom:'aquatique',
  step:pasQuai,
  actions:{
    auto(){G.auto=!G.auto;log('Départs en mode '+(G.auto?'automatique.':'manuel.'));},
    gates(){if(G.gatesOpen){G.gatesOpen=false;log('Portillons fermés.');return;}
      const b=aQuai();if(!b||b.debarque){refuseEau('Portillons : '+(b?'attendez la fin du débarquement.':'aucun bateau à quai.'));return;}
      G.gatesOpen=true;log('Portillons ouverts : embarquement.');},
    depart(){const b=aQuai(),r=refusDepart(b);if(r)refuseEau('Départ refusé : '+r+'.');else departEau(b);},
    estop(){G.estop=!G.estop;if(G.estop)sfx.alarm();log(G.estop?'⛔ Arrêt d\'urgence : tapis coupés, départs bloqués.':'Arrêt d\'urgence réarmé.',G.estop?'bad':'good');}},
  // partie sauvegardée : bateaux (position, vitesse, état à quai, voyageurs), places d'attente, visiteurs en train de gagner une place ou un siège
  sauvegarde:{horsEtat:['plat'],
    signature:n=>[n.segs,n.loops,n.long,'eau',L.toFixed(1),bateaux.length,EAU.seats,SECT.map(q=>q.t+':'+q.s0+':'+q.s1).join(',')],
    capture(d,R){d.eau={plat:G.plat.map(r=>r?[r.ci,R(r.ph,1),r.on?1:0]:0),
      b:bateaux.map(o=>[R(o.s,3),R(o.v,3),R(o.dwell,2),+o.served,+o.arrete,+o.go,+o.debarque,+o.wet,+!!o.splashed,o.tours,R(o.ang,3),o.seats.map(s=>s?[s.ci,+s.on]:0)])};},
    marcheur(k,o){if(k.place!=null){o.place=k.place;if(k.bat!=null)o.bat=k.bat;}},
    restaure(d){const e=d.eau;G.plat=e.plat.map(a=>a?{ci:a[0],ph:a[1],on:!!a[2]}:null);
      e.b.forEach((a,i)=>{const o=bateaux[i];[o.s,o.v,o.dwell]=a;[o.served,o.arrete,o.go,o.debarque,o.wet,o.splashed]=a.slice(3,9).map(Boolean);o.tours=a[9];o.ang=a[10];
        o.seats=a[11].map(s=>s?{ci:s[0],on:!!s[1]}:null);});},
    finMarcheur(o){if(o.place==null)return null;
      const v=o.bat!=null?bateaux[o.bat].seats[o.place]:G.plat[o.place];
      return v?()=>{v.on=true;}:null;}},
  aEvacuer:()=>G.plat.some(Boolean),
  evacuer(){let n=0;if(!QUAI)return {n};
    G.plat.forEach((r,i)=>{if(!r)return;n++;const p=placeQuai(i);walker([p,P3q(...QUAI.at(QUAI.lon(i),QUAI.allee)),P3q(...QUAI.at(QUAI.entree,QUAI.allee)),
      ...SITE.board.via.slice().reverse().map(q=>P3q(q[0],q[1]))].concat(queueTail()),r.ci,null,3,0,'evac');G.plat[i]=null;});
    G.walkers=G.walkers.filter(k=>k.kind!=='wait');G.gatesOpen=false;return {n,ou:' (file et portillons)'};},
  videLieu(){G.plat.fill(null);for(const o of bateaux)o.seats.fill(null);},
  dessin(e){if(!QUAI)return;const {at,gl,demi,allee,lon}=QUAI,w=EAU.channel/2+.27,poly=(P,c)=>{ctx.beginPath();P.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=c;ctx.fill();},
      seg=(a,b,c,ep)=>{ctx.strokeStyle=c;ctx.lineWidth=ep;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();};
    ctx.save();ctx.lineCap='round';
    if(e==='gare'){ // planchers des deux quais (aucun toit)
      const Q=SEG_OUT.P,acces=[Q[Q.length-2],...SITE.board.via,at(QUAI.entree,allee)]; // passage du bout de la file au quai
      for(let i=1;i<acces.length;i++)seg(acces[i-1],acces[i],'#aaa598',1.6);
      poly([at(-demi,w),at(demi,w),at(demi,allee+.5),at(-demi,allee+.5)],'#aaa598');poly([at(-demi,-w),at(demi,-w),at(demi,-gl-.9),at(-demi,-gl-.9)],'#a29d90');}
    else if(e==='portillons'){ // garde-corps fixe aux deux bouts, un vantail par place (pivote en s'ouvrant)
      const n=EAU.seats,a=lon(0)-.3,b=lon(n-1)+.3;for(const [u,v] of [[-demi,a],[b,demi]])seg(at(u,gl),at(v,gl),'#4e5254',.1);
      const k=G.gate*1.5708;for(let i=0;i<n;i++){const u=lon(i)-.3;seg(at(u,gl),at(u+.56*Math.cos(k),gl-.56*Math.sin(k)),'#6d7275',.08);}}
    else if(e==='quai'){const hd=Math.atan2(-QUAI.rz,-QUAI.rx)+Math.PI/2;
      G.plat.forEach((r,i)=>{if(r&&r.on){const p=placeQuai(i);person(p[0],p[2],r.ci,r.ph,false,null,hd);}});}
    ctx.restore();}});
