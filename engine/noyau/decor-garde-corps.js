'use strict';
/* Garde-corps et clôtures de la file, marches, personnes. */
const QR_GAP=1,QR_JOIN=1,QRUNS=[];let QPCS=[]; // QPCS : morceaux de garde-corps tracés ({R : points}), pour les tests
let QUG=new Path2D,QUGP=[];
// Bout d'une clôture de séparation QRAIL là où les deux allées collées se séparent (propriétaire, OzIris, 2026-11-18 : « il manque le garde-corps ici ») : si son bout
// donne sur le sol commun des deux allées (les deux allées continuent en se touchant, coin d'un virage), la clôture est prolongée sur la ligne à égale distance des deux
// allées jusqu'à ce qu'elles ne se recouvrent plus (bordures, au plus 3 m ; sinon rien), au lieu de s'arrêter dans le vide. Pas près d'une fourche (passage), d'un palier, d'un escalier, d'une travée, d'une barrière.
// Bout côté lacet (les deux jambes se rejoignent par le virage du lacet) : rien. q = point de file du bout, m0 = bout, m1 = point précédent ; dir = -1 début, 1 fin de la clôture.
function qrailEnd(S,q,m0,m1,dir,blocked){const b=q.bo,rng=(o,k0,sg)=>S.filter(s=>s.pi===o.pi&&(s.k-k0)*sg>=0&&Math.abs(s.k-k0)<=30),
    A=rng(q,q.k,dir),B=rng(b,b.k,-dir),SL=S.filter(s=>!!s.ug===!!q.ug),
      near=(x,z,L)=>{let d=1e9,p=null,m=1e9;for(let i=1;i<L.length;i++){const a=L[i-1],c=L[i];if(Math.abs(a.k-c.k)!==1)continue;
      const dx=c.x-a.x,dz=c.z-a.z,l=dx*dx+dz*dz||1e-9,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/l,0,1),px=a.x+dx*t,pz=a.z+dz*t,e=Math.hypot(px-x,pz-z);
        m=Math.min(m,e-Math.min(a.w,c.w)/2);if(e<d){d=e;p=[px,pz];}}return {d,p,m};};
  if(A.length<3||B.length<3||FORKP.some(F=>Math.hypot(m0[0]-F[0],m0[1]-F[1])<3.5))return [];
  const GS=allGates().filter(g=>g&&g.h),
    mg=(x,z)=>{const a=near(x,z,A),c=near(x,z,B);return {a,c,m:Math.min(a.m,c.m)};}; // m < 0 : sur le sol dessiné d'une des deux allées
  let x=m0[0],z=m0[1],tx=m0[0]-m1[0],tz=m0[1]-m1[1],l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const E=[];let inside=false;
  for(let i=0;i<15;i++){let nx=x+tx*.2,nz=z+tz*.2;const g=mg(nx,nz);
    if(g.a.p&&g.c.p){const k=(g.c.d-g.a.d)/2;nx+=(nx-g.a.p[0])/(g.a.d||1)*k*.5-(nx-g.c.p[0])/(g.c.d||1)*k*.5;
    nz+=(nz-g.a.p[1])/(g.a.d||1)*k*.5-(nz-g.c.p[1])/(g.c.d||1)*k*.5;}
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
    const R=[];for(let i=0;i<b.P.length;i++){const a=b.P[i],c=b.P[i+1];if(!c){R.push(a);break;}const n=Math.max(1,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/.4));
      for(let k=0;k<n;k++)R.push([a[0]+(c[0]-a[0])*k/n,a[1]+(c[1]-a[1])*k/n]);}
    const Pa=new Path2D,Pp=[];R.forEach((m,j)=>{if(j)Pa.lineTo(m[0],m[1]);else Pa.moveTo(m[0],m[1]);if(j%3===0||j===R.length-1)Pp.push(m);});
    b.t.off=true;OSMQB.push({P:b.P,Pa,Pp,col:b.col,mat:String(b.m||'').split(';')[0].trim().toLowerCase(),
      w:b.w});}} // matière résolue au dessin (osmRailM) : OSM_RAIL et RAILM sont déclarés plus bas
function osmRailM(b){const gl=GM.look&&GM.look.rail,v=OSM_RAIL[b.mat]||(b.w?'stone':null);return gl||!v?null:teinteRail(RAILM[v],LK.railCol||colOf(b.col));}
/* Raccord des allées à la file (propriétaire 10/12 : « chemin mal relié ») : une allée du décor qui rejoint la file (nœud sur l'axe, comme dans OSM) passait SOUS la bordure de
   la file (trait sombre en travers de la jonction), sous son garde-corps, et son bout arrondi dépassait de l'autre côté de l'allée de file. Pour chaque allée qui n'est pas elle-même
   une allée de la file (moins de 80 % de ses points à moins de 1,6 m de l'axe) : bout dans la file coupé au bord de la file (QJ.trim, footGroups) ; portion à moins de la
   demi-largeur dessinée + QJ_M (0,6 m, ESTIMÉ) de l'axe redessinée en sable par-dessus la bordure, sous le sol de la file (QJ.stubs) ; garde-corps interrompu sur la largeur
   de l'allée (QJ.pts, buildRails emit). Sol et bordure continus. Recalculé avec la file (buildRails, reFile). */
const QJ_M=.6;let QJ={stubs:[],pts:[],trim:new Map};
function juncCalc(){const R={stubs:[],pts:[],trim:new Map},ax=SEGS.map(g=>g.P).concat([(QS.link||[]).concat([ENTRY0])]).filter(P=>P.length>1);if(!ax.length)return R;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const P of ax)for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);}
  const QRK=QWAYS.filter(a=>a.q);const M=5,dans=q=>q[0]>x0-M&&q[0]<x1+M&&q[1]>z0-M&&q[1]<z1+M,d=q=>{let m=1e9;for(const P of ax)m=Math.min(m,dPl(q[0],q[1],P));return m;},
    hw=q=>qwAt(q[0],q[1])/2,out=new Map;
  LY.foot.forEach((p,i)=>{const P=LY.footP[i];if(p.up||!P||P.length<2||!P.some(dans))return;
    if(P.filter(q=>dans(q)&&d(q)<1.6).length>=.8*P.length)return; // allée de la file elle-même : déjà sous son sol
    // croisement de rangs différents sans nœud commun (l'allée passe dessous ou dessus, propriétaire 22/12) : pas un raccord, garde-corps et sol continus
    const croise=q=>{const w=QRK.find(a=>dPl(q[0],q[1],a.p)<a.hw+QJ_M+.3);
      return !!w&&(w.rk!==(p.rk||0))&&!P.some(m=>ax.some(A=>A.some(n=>Math.hypot(n[0]-m[0],n[1]-m[1])<.05&&Math.hypot(n[0]-q[0],n[1]-q[1])<3)));};
    const D=[];for(let j=0;j<P.length-1;j++){const a=P[j],b=P[j+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25));
      for(let k=j?1:0;k<=n;k++)D.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
    const dd=D.map(q=>dans(q)&&!croise(q)?d(q):1e9),inq=k=>dd[k]<hw(D[k])-.05;
    let s0=0,s1=D.length-1;while(s0<s1&&inq(s0))s0++;while(s1>s0&&inq(s1))s1--; // bouts dans la file : coupés au bord
    if(s0>0||s1<D.length-1)R.trim.set(i,D.slice(s0,s1+1));
    const w=p.fw||footW(P),kw=w+'|'+(p.id||'')+'|'+(p.sf||'');let run=[];
      const flush=()=>{if(run.length>1){if(!out.has(kw))out.set(kw,[w,new Path2D,p]);const o=out.get(kw)[1];run.forEach((q,k)=>k?o.lineTo(q[0],q[1]):o.moveTo(q[0],q[1]));
      R.pts.push({P:run,w});}run=[];};
    for(let k=Math.max(0,s0-1);k<=Math.min(D.length-1,s1+1);k++){if(dd[k]<hw(D[k])+QJ_M)run.push(D[k]);else flush();}flush();});
  R.stubs=[...out.values()];FOOT_G=null;return R;}
function buildRails(){const S=QWS;if(!S.length)return;QJ=juncCalc();
  const UG=COV.filter((P,i)=>COVD[i].ug),SEG=[];for(const q of S)q.ug=UG.some(P=>onPl(q,P,.3)); // allées souterraines : niveau à part (lot 22)
  for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i];if(a.pi!==b.pi||a.ug!==b.ug)continue;const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1e-9;
    SEG.push({a,b,dx,dz,l,ug:a.ug,tx:dx/l,tz:dz/l,h:Math.min(a.w,b.w)/2,x0:Math.min(a.x,b.x)-1.2,x1:Math.max(a.x,b.x)+1.2,z0:Math.min(a.z,b.z)-1.2,
      z1:Math.max(a.z,b.z)+1.2});}
  const inAlley=(x,z,skip,s2)=>{const ug=!!(skip||{}).ug;
    for(const g of SEG){if(g.ug!==ug||x<g.x0||x>g.x1||z<g.z0||z>g.z1||skip&&(g.a===skip||g.b===skip||autreNiveau(g.b.wid,skip.wid,x,z))||s2&&(g.a===s2.a||g.b===s2.b||g.a===s2.b||g.b===s2.a))continue;
    const t=clamp(((x-g.a.x)*g.dx+(z-g.a.z)*g.dz)/(g.l*g.l),0,1);
    if(Math.hypot(g.a.x+g.dx*t-x,g.a.z+g.dz*t-z)<g.h-.02)return g;}return null;};
  // jambe parallèle du côté e dont le bord est à moins de QR_GAP du bord de q (QR_GAP = 1 m, ESTIMÉ : couloir trop étroit pour servir) : {ad = écart des axes, k}
  // un escalier a ses propres garde-corps : jamais de clôture partagée avec lui (propriétaire 31/12, Menhir Express : clôture au milieu de l'herbe entre deux escaliers)
  const esc=q=>/^marches /.test(q&&q.wid||'');
  const partner=(q,nx,nz)=>{let best=null;if(esc(q))return null;
    for(const g of SEG){if(g.ug!==q.ug||esc(g.a)||esc(g.b)||autreNiveau(g.b.wid,q.wid,q.x,q.z)||q.x<g.x0-2||q.x>g.x1+2||q.z<g.z0-2||q.z>g.z1+2||g.a.pi===q.pi&&Math.abs(g.a.k-q.k)<4||Math.abs(g.tx*q.tx+g.tz*q.tz)<.7)continue;
      const t=((q.x-g.a.x)*g.dx+(q.z-g.a.z)*g.dz)/(g.l*g.l);if(t<-.05||t>1.05)continue;const fx=g.a.x+g.dx*t-q.x,fz=g.a.z+g.dz*t-q.z,ad=fx*nx+fz*nz;
      if(ad<.6||Math.abs(fx*q.tx+fz*q.tz)>.35*ad||ad>q.w/2+g.h+QR_GAP)continue;if(!best||ad<best.ad)best={ad,k:g.a.k,g};}return best;};
  // wid : chemin de la file bordé ; un escalier (et son palier) d'un autre niveau, sans nœud commun, ne coupe pas son garde-corps (Pégase Express, propriétaire 31/12)
  const polys=LANDS.map(p=>[p]).concat(LANDG.map(L=>[L.p,'marches '+STAIRS.indexOf(L.o)])),SDR=STAIRS.map((o,i)=>[o,'marches '+i]).filter(e=>e[0].p.length>1);
  const blocked=(x,z,ug,wid)=>inLand([x,z],0,o=>autreNiveau('marches '+STAIRS.indexOf(o),wid,x,z))||polys.some(([P,i])=>pipXZ(P,x,z)&&!(i&&autreNiveau(i,wid,x,z)))||inMouth(x,z)||SDR.some(([o,i])=>dPl(x,z,o.p)<(o.w||1)/2&&!autreNiveau(i,wid,x,z))||
    !ug&&( // travées (couche du type) et zone d'attente : niveau du quai seulement
    vrai('horsGardeCorps',x,z)||BAREA&&pipA(BAREA,x,z)); // ni dans la zone d'attente éditée (GAME.boardAreas)
  // m[2] = point de la file (S) du garde-corps : la partie qui borde un chemin dessiné à son rang (QUP) est tracée avec lui (au-dessus de la voie), le reste dans Pa (clôture de séparation dans la gare : QSIDE2, sinon le sol de la gare la recouvrait) ; point commun aux deux (pas de trou)
  const nv=typeof NIVM!=='undefined'&&NIVM.size; // niveaux masqués (niveaux.js) : garde-corps non tracés
  const emit0=(R,Pa,Pp,every)=>{let cu=null,pr=null;
    const B=m=>{const u=m[2]&&qupA(m[2]);if(!u&&Pa===QRAIL&&m[2]&&m[2].side===2)return [QSIDE2,QSIDEP2];return u?(Pa===QSIDE0?[u.rl0,u.rl0p]:[u.rl,u.rlp]):[Pa,Pp];};
    R.forEach((m,j)=>{if(nv&&m[2]&&nivOff(nivWay(m[2].wid))){cu=null;return;}const b=B(m);if(!cu||b[0]!==cu[0]){if(cu){b[0].moveTo(pr[0],pr[1]);b[0].lineTo(m[0],m[1]);b[1].push(m);}else b[0].moveTo(m[0],m[1]);
      cu=b;}else b[0].lineTo(m[0],m[1]);if(j%every===0||j===R.length-1)b[1].push(m);pr=m;});};
  // une barrière OSM qui longe la file remplace le garde-corps du moteur : les points du garde-corps à moins de QB_SUP d'elle ne sont pas tracés (un seul jeu de barrières)
  osmFile(S);const supp=(x,z)=>OSMQB.some(b=>dPl(x,z,b.P)<QB_SUP)||QJ.pts.some(o=>dPl(x,z,o.P)<o.w/2); // ... ni en travers d'une allée qui rejoint la file (passage)
  const PCS=[]; // morceaux de garde-corps, tracés à la fin, une fois leurs bouts raccordés (joindre)
  const emit=(R,Pa,Pp,every,ug)=>{let run=[];const out=()=>{if(run.length>1)PCS.push({R:run,Pa,Pp,every,ug:!!ug});run=[];};
    for(const m of R){if(supp(m[0],m[1]))out();else run.push(m);}out();};
  /* Garde-corps continu (propriétaire 22/12 : « les barrières ne sont pas continues ») : une coupure qui n'est pas un passage est fermée. libre(a, b) : le segment ne traverse ni une allée de la file
     (fourche, bout de file), ni une allée raccordée (QJ), ni un palier, un escalier, une travée ou la zone d'attente (blocked). joindre() : bout de garde-corps raccordé au garde-corps le plus proche
     (changement de tracé au bord de la gare ou d'une zone piétonne, garde-corps partagé, clôture de séparation, chemins qui partagent un nœud) à moins de QR_JOIN + la demi-largeur de l'allée. */
  const libre=(a,b,ug,wid)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.ceil(l/.12));for(let k=1;k<n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;
      if(inAlley(x,z,{ug:!!ug,wid})||blocked(x,z,ug,wid)||QJ.pts.some(o=>dPl(x,z,o.P)<o.w/2))return false;}return true;};
  const joindre=()=>{const L=PCS.concat(OSMQB.map(b=>({R:b.P,ug:false,osm:1}))),fait=new Set;
    PCS.forEach((p,pi)=>{for(const deb of [1,0]){if(fait.has(pi+','+deb))continue;
      const R=p.R,m=deb?R[0]:R[R.length-1],lim=QR_JOIN+(m[2]?m[2].w/2:.5);let bd=lim,bq=null,bk=null,bo=null;
      const ess=(q,d,k,o)=>{if(d<bd&&!(m[2]&&q[2]&&autreNiveau(m[2].wid,q[2].wid,m[0],m[1]))&&(d<.02||libre(m,q,p.ug,m[2]&&m[2].wid))){bd=d;bq=q;bk=k;bo=o;}};
      const arc=[0];for(let i=1;i<R.length;i++)arc.push(arc[i-1]+Math.hypot(R[i][0]-R[i-1][0],R[i][1]-R[i-1][1]));
        const tot=arc[arc.length-1],loin=i=>(deb?arc[i]:tot-arc[i])>4;
      L.forEach((o,oi)=>{if(o.ug!==p.ug)return;
        const Q=o.R; // bouts d'abord (léger avantage), puis tout le tracé ; sur lui-même : seulement une boucle qui se referme (plus de 4 m de tracé entre les deux)
        if(!o.osm)for(const e of [1,0]){if(oi===pi&&(e===deb||tot<=4))continue;const q=e?Q[0]:Q[Q.length-1];
          ess(q,Math.max(0,Math.hypot(q[0]-m[0],q[1]-m[1])-.15),oi+','+e,o);}
        for(let i=1;i<Q.length;i++){if(oi===pi&&!(loin(i)&&loin(i-1)))continue;const a=Q[i-1],b=Q[i],dx=b[0]-a[0],dz=b[1]-a[1];
          if(Math.abs(a[0]-m[0])>lim+Math.abs(dx)||Math.abs(a[1]-m[1])>lim+Math.abs(dz))continue;
          const t=clamp(((m[0]-a[0])*dx+(m[1]-a[1])*dz)/(dx*dx+dz*dz||1e-9),0,1),q=[a[0]+dx*t,a[1]+dz*t,(t<.5?a:b)[2]];ess(q,Math.hypot(q[0]-m[0],q[1]-m[1]),null,o);}});
      if(!bq)continue;p.lie=1;if(bo.R!==p.R)bo.lie=1;if(bk)fait.add(bk);if(Math.hypot(bq[0]-m[0],bq[1]-m[1])<.02)continue;const q=[bq[0],bq[1],m[2]];
        if(deb)R.unshift(q);else R.push(q);}});
    // bout isolé de moins de 1,5 m (raccordé à rien) : pas une barrière, non tracé (même seuil que la clôture de séparation)
    QPCS=[];for(const p of PCS){let l=0;for(let i=1;i<p.R.length;i++)l+=Math.hypot(p.R[i][0]-p.R[i-1][0],p.R[i][1]-p.R[i-1][1]);
      if(p.lie||l>=1.5){QPCS.push(p);emit0(p.R,p.Pa,p.Pp,p.every);}}};
  // clôture entre deux allées collées (propriétaire, 2026-11-16) : main courante sur poteaux, tracée à mi-distance des axes ; hors allées souterraines (COVD.ug), paliers, escaliers, travées
  {const runs=[];let r=null;for(let i=0;i<S.length;i++){const q=S[i];if(!q.mid||esc(q)||esc(q.bo)||q.ug!==q.bo.ug||blocked(q.mid[0],q.mid[1],q.ug,q.wid)){r=null;continue;}
    const m=[q.mid[0],q.mid[1],q];const pr=S[i-1];
      if(r&&pr&&pr.mid&&pr.pi===q.pi&&pr.ug===q.ug&&Math.hypot(pr.mid[0]-q.mid[0],pr.mid[1]-q.mid[1])<1.2){r.push(m);r.q.push(q);}else{runs.push(r=[m]);r.q=[q];}}
    for(const R of runs){if(R.length<4)continue;
      const ext=[[R.q[0],R[0],R[1],-1]];if(R.q[0].pi!==R.q[0].bo.pi)ext.push([R.q[R.q.length-1],R[R.length-1],R[R.length-2],1]);
      for(const [q,m0,m1,dir] of ext){const E=qrailEnd(S,q,m0,m1,dir,blocked);if(E.length){if(dir<0)R.unshift(...E.reverse());else R.push(...E);}}
      if(R.q[0].ug){emit(R,QUG,QUGP,4,true);R.ug=1;R.forEach(m=>{m.ug=1;});}else emit(R,QRAIL,QRAILP,4);QMIDS.push(...R);
        QRUNS.push(R);}} // tronçons de moins de 1,5 m ignorés (pas de bout de main courante isolé)
  // une seule clôture entre deux allées collées : la main courante de délimitation (QSIDE, zones piétonnes et gare) du côté de la clôture de séparation n'est pas dessinée
  for(const q of S)for(const e of [1,-1])if(QMIDS.some(m=>{if(!!m.ug!==!!q.ug||m[2]&&autreNiveau(m[2].wid,q.wid,q.x,q.z))return false;const dx=m[0]-q.x,dz=m[1]-q.z;
    return Math.abs(dx)<1.6&&Math.abs(dz)<1.6&&Math.abs(dx*q.tx+dz*q.tz)<.4&&(-q.tz*dx+q.tx*dz)*e>0&&Math.hypot(dx,dz)<1.6;}))(q.nf||(q.nf={}))[e]=1;
  // garde-corps partagé avec la jambe voisine : décidé pour les DEUX jambes à la fois (avant : l'une comptait sur l'autre, qui ne le traçait pas : trou). Milieu dans une troisième allée (coin d'un lacet
  // très court), ou côte à côte sur moins de 1,5 m sans se recouvrir (simple décrochement) : chacune garde le sien
  const PT={1:[],[-1]:[]};{const seul=(q,p)=>p.ad>q.w/2+p.g.h+.15;
    for(const e of [1,-1]){const T=PT[e];S.forEach((q,i)=>{let p=partner(q,-q.tz*e,q.tx*e);if(p&&inAlley(q.x-q.tz*e*p.ad/2,q.z+q.tx*e*p.ad/2,q,p.g))p=null;T[i]=p;});
      for(let i=0;i<S.length;i++){if(!T[i])continue;let j=i,l=0;while(j+1<S.length&&T[j+1]&&S[j+1].pi===S[i].pi){l+=Math.hypot(S[j+1].x-S[j].x,S[j+1].z-S[j].z);j++;}
        if(l<1.5)for(let k=i;k<=j;k++)if(seul(S[k],T[k]))T[k]=null;i=j;}}
    for(const e of [1,-1])S.forEach((q,i)=>{const p=PT[e][i];if(!p||!seul(q,p))return;
      const g=p.g,o=Math.hypot(g.a.x-q.x,g.a.z-q.z)<Math.hypot(g.b.x-q.x,g.b.z-q.z)?g.a:g.b,f=(-o.tz*-q.tz+o.tx*q.tx)*e<0?1:-1;if(!PT[f][o.k])PT[e][i]=null;});}
  // délimitation des deux côtés (1 : zones piétonnes ; 2 : sur le plancher de la gare, dessinée après lui)
  for(const [k,Pa,Pp] of [[1,QSIDE,QSIDEP],[2,QSIDE2,QSIDEP2],[3,QUG,QUGP],
    [4,QSIDE0,QSIDEP0]])for(const e of [1,-1]){let R=null,mode=0;const out=()=>{if(R&&R.length>1)emit(R,Pa,Pp,3,k===3);R=null;};
    for(let i=0;i<S.length;i++){const q=S[i],nx=-q.tz*e,
      nz=q.tx*e; // k = 3 : allées souterraines (zone piétonne ou gare), tracées dans QUG ; k = 4 : reste de la file (hors zone piétonne et gare), même garde-corps, QSIDE0 (issue #45)
      if((k===3?!q.ug||!q.side:k===4?q.ug||q.side||q.cv:q.ug||q.side!==k||q.cv)||q.nf&&q.nf[e]||R&&(S[i-1].pi!==q.pi||S[i-1].ug!==q.ug)){out();continue;}
      // angle du chemin : le garde-corps passe par le coin des deux bords (onglet) ; demi-tour : deux coins (carré), le garde-corps ne coupe plus le virage
      const o=S[i+1],co=o&&o.pi===q.pi?o.tx*q.tx+o.tz*q.tz:1,ext=o&&(nx*o.tx+nz*o.tz)<0;
      let d=q.w/2+.05,x=q.x+nx*d,z=q.z+nz*d,md=1,p=PT[e][i],x2=null,z2=0;
      if(p){if(q.k<p.k){d=p.ad/2;x=q.x+nx*d;z=q.z+nz*d;md=2;}else md=0;} // jambe parallèle voisine : garde-corps partagé, dessiné par l'allée la première dans la file
      else{if(co<.98){const n2x=-o.tz*e,n2z=o.tx*e;if(co>-.3){x=q.x+(nx+n2x)/(1+co)*d;z=q.z+(nz+n2z)/(1+co)*d;}
          else if(ext){x+=q.tx*d;z+=q.tz*d;x2=q.x+(n2x-o.tx)*d;z2=q.z+(n2z-o.tz)*d;}}
        if(inAlley(x,z,q)){if(!R)continue;R.att=1;
          continue;}} // dans une autre allée (coin intérieur, jonction) : pas de point ; le tracé reprend après le coin s'il ne traverse aucune allée (libre), sinon c'est un passage
      if(!md||blocked(x,z,q.ug,q.wid)){out();continue;}
      if(R&&(R.att||md!==mode)){const a=R[R.length-1];if(Math.hypot(a[0]-x,a[1]-z)>QR_JOIN+q.w||!libre(a,[x,z],q.ug,q.wid))out();else R.att=0;}
      mode=md;(R||(R=[])).push([x,z,q]);if(x2!=null)R.push([x2,z2,q]);}
    out();}
  joindre();}
buildRails();
/* File redessinée à chaud (éditeur, GAME.queueEntry : engine/noyau/applique.js) : axe, largeurs dessinées (QWP, QWS), garde-corps et clôtures (buildRails) recalculés depuis SEGS et QS.link,
   comme au chargement. Restent ceux du chargement (rechargement complet pour les mettre à jour) : allées du décor coupées le long de la file, abris, largeur des passerelles et couloirs couverts. */
function reFile(){nivFileRaz();FIGE_GEN++;queueAllP=new Path2D;for(const sg of SEGS)sg.P.forEach((p,i)=>i?queueAllP.lineTo(p[0],p[1]):queueAllP.moveTo(p[0],p[1]));
  (QS.link||[]).concat([ENTRY0]).forEach((p,i)=>i?queueAllP.lineTo(p[0],p[1]):queueAllP.moveTo(p[0],p[1]));
  fileVide();
  QWP=qwpCalc();buildRails();}
// niveaux affichés changés : mêmes largeurs, mêmes places (QWS intact) ; seuls les tracés sont refaits
function reNiveaux(){FIGE_GEN++;fileVide();for(const u of QUP){u.rl=new Path2D;u.rlp=[];u.rl0=new Path2D;u.rl0p=[];}QWP=qwpTrace(QWS);buildRails();}
function fileVide(){QSIDE=new Path2D;QSIDEP=[];QSIDE0=new Path2D;QSIDEP0=[];QSIDE2=new Path2D;QSIDEP2=[];QRAIL=new Path2D;QRAILP=[];QUG=new Path2D;QUGP=[];QMIDS.length=0;QRUNS.length=0;}
function drawMouths(st){if(!MOUTHS.length||hideA<=.5)return;ctx.save();ctx.globalAlpha=Math.min(1,(hideA-.5)*2);ctx.lineCap='butt';
  for(const m of MOUTHS){if(!!m.inSt!==!!st)continue;const gr=ctx.createLinearGradient(m.g[0],m.g[1],m.g[2],m.g[3]);gr.addColorStop(0,'#141311');
    gr.addColorStop(.35,'#3a362f');gr.addColorStop(1,'#8a8275'); // trémie : sombre en bas
    ctx.strokeStyle='#2e2a24';ctx.lineWidth=m.w+.3;ctx.stroke(m.base); // murs de la trémie
    ctx.strokeStyle=gr;ctx.lineWidth=m.w-.1;ctx.stroke(m.base);
    if(cam.s>3){lw(.07,.4);for(const t of m.tr){const c=Math.round(40+150*t[4]);ctx.strokeStyle=`rgb(${c},${c-4},${c-12})`;ctx.beginPath();ctx.moveTo(t[0],t[1]);
      ctx.lineTo(t[2],t[3]);ctx.stroke();}} // nez de marche, clairs en haut
    ctx.strokeStyle='#3f434a';lw(.08,.6);ctx.stroke(m.rl);ctx.stroke(m.rr);ctx.beginPath();ctx.moveTo(m.foot[0],m.foot[1]);ctx.lineTo(m.foot[2],m.foot[3]);
      ctx.stroke(); // garde-corps : côtés et bas
    ctx.strokeStyle='rgba(220,224,228,.4)';lw(.03,.3);ctx.stroke(m.rl);ctx.stroke(m.rr);}
  ctx.restore();}
function drawLands(s){if(!LANDS.length)return;ctx.fillStyle=LK.pf;
  for(const L of LANDS){ctx.beginPath();L.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fill();
    if(s>4&&LK.prow){ctx.save();ctx.globalAlpha=.16;ctx.fillStyle=TEX.rows;ctx.fill();ctx.restore();}ctx.strokeStyle='#3f434a';lw(.1,.6);ctx.beginPath();
      ctx.moveTo(L[1][0],L[1][1]);ctx.lineTo(L[2][0],L[2][1]);ctx.moveTo(L[0][0],L[0][1]);ctx.lineTo(L[1][0],L[1][1]);ctx.stroke();
      ctx.fillStyle='#b59c78';}} // garde-corps : côté extérieur et bout
const stH=o=>{if(o.cvi===undefined){const m=o.p[Math.floor(o.p.length/2)],m2=o.p[Math.max(0,Math.floor(o.p.length/2)-1)],x=(m[0]+m2[0])/2,z=(m[1]+m2[1])/2;
  o.cvi=COV.findIndex(P=>dPl(x,z,P)<.3);}return o.cvi<0?hideA:covH(COVD[o.cvi]);}; // escalier couvert : facteur du couloir qui le porte
function drawSteps(st){ // même teinte et même bordure que le chemin prolongé (file : pierre ; allée : sable), bouts coupés droit (jonction continue)
  ctx.lineCap='butt';
  if(!st)for(const L of LANDG){if(NIVM.size&&nivOff(nivEsc(L.o)))continue;if(L.o.cv&&!L.o.mouth&&stH(L.o)>.5)continue;const P=L.p;ctx.beginPath();P.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));
    ctx.closePath(); // paliers (hors gare)
    ctx.fillStyle=solEsc(L.o,L.q);ctx.fill();ctx.strokeStyle='rgba(60,50,35,.45)';lw(.07,.5);ctx.stroke();}
  for(const o of STEPD){if(NIVM.size&&nivOff(nivEsc(o.o))||o.o.rkU||!!o.inSt!==!!st||o.cv&&stH(o.o)>.5)continue;
    drawStep(o);} // escalier couvert : seulement gare masquée (sous un simple toit effaçable : dès que le toit s'efface, issue #21) ; o.o.rkU : dessiné à son rang (drawQup)
}
// sol d'un escalier : réglage de l'éditeur ou texture de SA surface OSM (LK.qw), sinon teinte de sa surface, sinon sol du chemin prolongé (file, allée) ; en intérieur, béton et non sable (propriétaire 30/12)
const solEsc=(o,q)=>{const s=tagOf(o,'surface');return o.id&&LK.qw[o.id]||(s?solOf(s)||TEX.asph:q?LK.q:(o.int===undefined?o.int=enInterieur(o.p):o.int)?TEX.stone:TEX.sand);};
// Escalier entre deux niveaux (propriétaire 31/12 : « assombris le côté de l'escalier de la partie qui n'est pas affichée ») : le bout qui mène à un niveau non affiché (couloir couvert caché, niveau éteint par
// les boutons « Niveau n ») s'assombrit en dégradé, du bout jusqu'à ESC_OMBRE_L de la longueur ; escalier d'un seul niveau, ou niveau affiché : rien. Rend pour chaque bout 0 (affiché) à 1 (caché).
const ESC_OMBRE=.85,ESC_OMBRE_L=.8; // ESTIMÉS
const COVF_I=new Map(OSM.feats.filter(f=>f.cv).map((f,i)=>[f,i]));
function escCache(o){const N=nivBouts(o),seul=lvOf(o)||0,n=N.map((b,i)=>b?(i===(o.top===0?0:1)?b[1]:b[0]):seul);if(n[0]===n[1])return [0,0];
  return escBouts(o).map(B=>B.length?Math.min(...B.map(f=>nivOff(lvOf(f))?1:f.cv?covH(COVD[COVF_I.get(f)]):0)):0);}
function ombreEsc(o){const H=escCache(o.o),P=o.P,n=P.length-1;H.forEach((h,i)=>{if(h<.02)return;const a=P[i?n:0],b=P[i?0:n],g=ctx.createLinearGradient(a[0],a[1],a[0]+(b[0]-a[0])*ESC_OMBRE_L,a[1]+(b[1]-a[1])*ESC_OMBRE_L);
  g.addColorStop(0,`rgba(12,11,10,${ESC_OMBRE*h})`);g.addColorStop(1,'rgba(12,11,10,0)');ctx.strokeStyle=g;ctx.lineWidth=o.w-.14;ctx.stroke(o.base);});}
function drawStep(o){ctx.lineCap='butt';const sol=solEsc(o.o,o.q);
    ctx.strokeStyle=o.q?LK.rail.edge:o.o.rkU||o.inSt?'rgba(12,14,18,.22)':'#a89a78';ctx.lineWidth=o.w+.3;ctx.stroke(o.base); // escalier relevé (o.o.rkU) ou dans la gare : ombre, pas de bordure de terre
    ctx.strokeStyle=o.q&&LK.rail.grain?LK.rail.c:'#3f434a';ctx.lineWidth=o.w+.04;
      ctx.stroke(o.base); // garde-corps des deux côtés (bande tracée avec le chemin : pas de croisement dans les virages serrés)
    ctx.strokeStyle=sol;ctx.lineWidth=o.w-.14;ctx.stroke(o.base);
    ctx.strokeStyle='rgba(0,0,0,.06)';ctx.stroke(o.base);
    // sol propre (matière) : chaque marche a un trait d'ombre et un nez clair côte à côte, lisibles sur une matière sombre comme sur une claire (teintes ESTIMÉES)
    if(cam.s>3&&sol!==TEX.stone&&sol!==TEX.sand){for(const [col,k] of [['rgba(18,16,12,.55)',.04],['rgba(244,238,224,.42)',-.04]]){ctx.strokeStyle=col;lw(.08,.5);ctx.beginPath();
      for(const t of o.tr){const l=Math.hypot(t[2]-t[0],t[3]-t[1])||1,x=(t[3]-t[1])/l*k,z=(t[0]-t[2])/l*k;ctx.moveTo(t[0]+x,t[1]+z);ctx.lineTo(t[2]+x,t[3]+z);}ctx.stroke();}}
    else if(cam.s>3){lw(.07,.4);for(const t of o.tr){const c=Math.round(110+70*t[4]);ctx.strokeStyle=`rgb(${c},${c-4},${c-12})`;ctx.beginPath();ctx.moveTo(t[0],t[1]);
      ctx.lineTo(t[2],t[3]);ctx.stroke();}} // nez de marche, plus clairs vers le haut
    ombreEsc(o);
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
