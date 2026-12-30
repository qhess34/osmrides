'use strict';
/* ══════════ MATIÈRES VUES DU CIEL (propriétaire 24/12 : « améliorer les graphismes/textures pour plus de réalisme ») ══════════
   docs/ref/decor.md « Matières vues du ciel ». Motifs dessinés par le code, une fois par page (motif, carte.js), aléa à graine fixe : même image d'une partie à l'autre.
   Un motif est un carreau de `m` mètres qui se raccorde à lui-même, transparent (brins, joints, reflets clairs et sombres) : la TEINTE reste celle du bâtiment (OSM roof:colour,
   roof:material). Il existe en plusieurs finesses (moitié par moitié, FIN px/m) : la plus proche de l'échelle de la vue est prise, donc ni scintillement au dézoom ni calcul par image.
   Forme et matière viennent d'OSM ; dimensions, usure et teintes des brins : ESTIMÉES (OSM ne les donne pas). */
const MATI={},FIN=[48,24,12,6,3];
// Déclare une matière : m (côté du carreau, m), fin (indice de FIN de la finesse la plus haute), dessin(x, m, r) en mètres dans le carreau ; r(a, b) : aléa à graine fixe
function matiere(nom,m,g,dessin,fin=0){MATI[nom]={m,fin,p:null,faire(){const q=[];
  for(let i=fin;i<FIN.length;i++)q[i]=ctx.createPattern(motif('mat|'+nom+'|'+i,c=>{const n=c.width=c.height=Math.round(m*FIN[i]),x=c.getContext('2d');
    if(i===fin){const h=aleaFixe(g);x.scale(FIN[i],FIN[i]);x.lineCap='round';dessin(x,m,(a,b)=>a+(b-a)*h());}
    else{x.imageSmoothingEnabled=true;x.drawImage(TEXC['mat|'+nom+'|'+(i-1)],0,0,n,n);}}),'repeat');
  return this.p=q;}};}
// Répète un tracé sur les neuf carreaux voisins : raccord sans couture. f(dx, dz) dessine l'élément décalé
const neuf=(m,x,z,r,f)=>{for(const a of [-m,0,m])for(const b of [-m,0,m])if(x+a+r>0&&x+a-r<m&&z+b+r>0&&z+b-r<m)f(x+a,z+b);};
// Remplissage prêt à l'emploi : motif orienté (n = descente de la pente, axe v du carreau) posé en o ; matrices gardées dans `garde` (un objet par pan)
function matFill(nom,o,n,garde){const M=MATI[nom],e=DPR*cam.s;let i=FIN.length-1;while(i>M.fin&&FIN[i]<e*.8)i--;
  const p=(M.p||M.faire())[i],k=nom+i;p.setTransform(garde[k]||(garde[k]=new DOMMatrix([n[1]/FIN[i],-n[0]/FIN[i],n[0]/FIN[i],n[1]/FIN[i],o[0],o[1]])));return p;}
const chemin=(P,ferme=true)=>{const p=new Path2D;P.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));if(ferme)p.closePath();return p;};
const germe=q=>Math.abs(Math.round(q[0]*7.3)*7919+Math.round(q[1]*5.9)*104729)%9973+1; // graine d'un objet : sa position, stable d'une partie à l'autre

/* ── Toit fini gardé en image : dessiné une fois à la finesse utile, puis recopié (une seule recopie par image et par toit). Au plus TOIT_PX pixels par toit (au-delà : dessin direct),
   TOIT_TOTAL en tout (les moins récents sont oubliés) ; vue en mouvement : au plus TOIT_NEUFS toits refaits par image, l'ancienne finesse sert en attendant. Valeurs ESTIMÉES. ── */
const TOITS=new Map,TOIT_PX=4e6,TOIT_TOTAL=16e6,TOIT_NEUFS=3,TOIT_M=1;let toitPx=0,toitT=null,toitN=0; // TOIT_M : marge autour de l'emprise (m), pour l'ombre et les brins qui dépassent
function toitImage(b,cle,a,dessin){const e=DPR*cam.s,B=b.bb,w=B[1]-B[0]+2*TOIT_M,h=B[3]-B[2]+2*TOIT_M,X=(cam.x-B[0]+TOIT_M)*e,Y=(cam.z-B[2]+TOIT_M)*e;
  if(X<-cv.width/2||Y<-cv.height/2||X-w*e>cv.width/2||Y-h*e>cv.height/2)return; // hors de la vue
  let i=FIN.length-1;while(i>0&&FIN[i]<e*.8)i--;const k=FIN[i],W=Math.ceil(w*k),H=Math.ceil(h*k);
  if(W*H>TOIT_PX){ctx.save();ctx.globalAlpha=a;dessin(a);ctx.restore();return;}
  let t=TOITS.get(b);if(toitT!==figeT){toitT=figeT;toitN=0;} // figeT : nouvelle image (figeCam)
  if(!t||t.cle!==cle||t.k!==k&&(figeDirect||toitN<TOIT_NEUFS)){toitN++;if(t)toitPx-=t.c.width*t.c.height;else t={c:document.createElement('canvas')};
    t.c.width=W;t.c.height=H;t.k=k;t.cle=cle;toitPx+=W*H;const c0=ctx,s0=cam.s;ctx=t.c.getContext('2d');cam.s=k/DPR; // épaisseurs minimales (lw) et finesse des motifs : celles de l'image
    try{ctx.setTransform(k,0,0,k,(TOIT_M-B[0])*k,(TOIT_M-B[2])*k);ctx.lineCap=ctx.lineJoin='round';dessin(1);}finally{ctx=c0;cam.s=s0;}}
  TOITS.delete(b);TOITS.set(b,t);for(const [q,u] of TOITS){if(toitPx<=TOIT_TOTAL||q===b)break;toitPx-=u.c.width*u.c.height;TOITS.delete(q);}
  ctx.globalAlpha=a;ctx.drawImage(t.c,B[0]-TOIT_M,B[2]-TOIT_M,t.c.width/t.k,t.c.height/t.k);}

/* ── Usure : grandes taches douces étirées dans la pente (poussière, humidité, un peu de mousse), communes aux toits ── */
matiere('usure',24,11,(x,m,r)=>{for(const [c,a,n] of [['74,84,48',.2,16],['44,38,28',.17,26],['226,214,184',.13,24]])for(let i=0;i<n;i++){
  const u=r(0,m),v=r(0,m),R=r(1.2,4.2),e=r(.35,.7);
  neuf(m,u,v,R,(p,q)=>{x.save();x.translate(p,q);x.scale(e,1);const g=x.createRadialGradient(0,0,0,0,0,R);g.addColorStop(0,`rgba(${c},${a})`);g.addColorStop(.5,`rgba(${c},${a*.55})`);g.addColorStop(1,`rgba(${c},0)`);
    x.fillStyle=g;x.fillRect(-R,-R,2*R,2*R);x.restore();});}},2);

/* ── Chaume (roof:material=thatch, reed) : brins dans le sens de la pente, touffes inégales, faîtage cousu, bord épais et effiloché ── */
// Deux jeux de brins : dorés et gris-brun (teinte de la matière seule), ou neutres (couleur donnée par OSM ou réglée dans l'éditeur : elle doit rester lisible)
for(const [nom,SO,CL,MI,kc] of [['chaume','50,38,22','236,216,164','126,116,96',1],['chaumeNeutre','14,14,14','235,235,235','96,96,96',.45]])matiere(nom,8,23,(x,m,r)=>{
  for(let i=0;i<420;i++){const u=r(0,m),v=r(0,m),R=r(.18,.6);x.fillStyle=r(0,1)<.55?`rgba(${SO},${r(.05,.13)})`:`rgba(${CL},${r(.04,.11)*kc})`; // touffes
    neuf(m,u,v,R*2.2,(p,q)=>{x.beginPath();x.ellipse(p,q,R*.5,R*2,0,0,7);x.fill();});}
  for(let i=0;i<7200;i++){const u=r(0,m),v=r(0,m),l=r(.25,.95),d=r(-.07,.07)*l,k=r(0,1); // brins
    x.strokeStyle=k<.42?`rgba(${SO},${r(.14,.4)*(kc+1)/2})`:k<.8?`rgba(${CL},${r(.1,.32)*kc})`:`rgba(${MI},${r(.15,.4)*kc})`;x.lineWidth=r(.018,.045);
    neuf(m,u,v,l,(p,q)=>{x.beginPath();x.moveTo(p,q);x.lineTo(p+d,q+l);x.stroke();});}});
const CHAUME_FAIT=.5,CHAUME_BORD=.34; // demi-largeur du faîtage et épaisseur visible du bord (m) : ESTIMÉES
function chaumeGeom(b){const h=aleaFixe(germe(b.m)),r=(a,c)=>a+(c-a)*h(),g=b.rf||roofGeom(b.pts,{t:{'roof:shape':'flat'}}),k={pans:[],fr:new Path2D,ff:new Path2D};if(!g)return null;
  const dec=()=>[g.c[0]+r(-9,9),g.c[1]+r(-9,9)]; // origine du motif : différente d'un pan à l'autre
  if(g.shape==='cone'){const N=48,R=g.hl*1.5,S=g.hw*1.5,at=a=>[g.c[0]+g.d[0]*R*Math.cos(a)-g.d[1]*S*Math.sin(a),g.c[1]+g.d[1]*R*Math.cos(a)+g.d[0]*S*Math.sin(a)]; // brins rayonnants, sans facettes
    for(let i=0;i<N;i++){const q=at(2*Math.PI*(i+.5)/N),l=Math.hypot(q[0]-g.c[0],q[1]-g.c[1]);
      k.pans.push({p:chemin([g.c,at(2*Math.PI*i/N),at(2*Math.PI*(i+1.02)/N)]),n:[(q[0]-g.c[0])/l,(q[1]-g.c[1])/l],o:dec(),m:{}});}
    if(ctx.createConicGradient){const c=ctx.createConicGradient(0,g.c[0],g.c[1]),sl=Math.sin(g.pans[0].sl);
      for(let i=0;i<=24;i++){const a=2*Math.PI*i/24,v=(Math.cos(a)*ROOF_L[0]+Math.sin(a)*ROOF_L[1])*sl;c.addColorStop(i/24,v>0?`rgba(255,240,205,${(v*.34).toFixed(3)})`:`rgba(20,16,10,${(-v*.5).toFixed(3)})`);}k.omb=c;}
    k.rond=new Path2D;const rr=Math.min(.9,g.hw*.14);k.rond.arc(g.c[0],g.c[1],rr,0,7);}
  else if(g.pans.length)for(const p of g.pans)k.pans.push({p:chemin(p.P),n:Math.hypot(p.n[0],p.n[1])>.5?p.n:[-g.d[1],g.d[0]],o:dec(),m:{}});
  else k.pans.push({p:b.p,n:[-g.d[1],g.d[0]],o:dec(),m:{}}); // sans forme OSM : ni pente ni faîtage inventés
  for(let i=0;i<b.pts.length-1;i++){const p=b.pts[i],q=b.pts[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<.05)continue; // bord effiloché : brins courts qui dépassent du contour
    const t=[(q[0]-p[0])/l,(q[1]-p[1])/l];let e=[t[1],-t[0]];if(pipXZ(b.pts,(p[0]+q[0])/2+e[0]*.05,(p[1]+q[1])/2+e[1]*.05))e=[-e[0],-e[1]];
    for(let u=0;u<l;u+=r(.05,.13)){const o=r(.05,.2),d=r(-.07,.07),x=p[0]+t[0]*u,z=p[1]+t[1]*u,f=h()<.6?k.fr:k.ff;f.moveTo(x-e[0]*.15,z-e[1]*.15);f.lineTo(x+e[0]*o+t[0]*d,z+e[1]*o+t[1]*d);}}
  k.faits=[];if(g.shape!=='flat')for(const [A,B] of g.ridges||(g.ridge?[g.ridge]:[])){const T={},L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L>.5){const t=[(B[0]-A[0])/L,(B[1]-A[1])/L],e=[-t[1],t[0]],w=Math.min(CHAUME_FAIT,g.hw*.24),
    at=(u,v)=>[A[0]+t[0]*u+e[0]*v,A[1]+t[1]*u+e[1]*v],F=[[],[]];
    T.brins=new Path2D;T.cout=new Path2D;k.faits.push(T);
    for(const s of [0,1])for(let u=-.4;u<=L+.4;u+=.3)F[s].push(at(u,(s?-1:1)*(w+r(-.05,.05)))); // rives du faîtage, inégales
    T.fait=chemin(F[0].concat(F[1].reverse()));
    for(let u=-.3;u<L+.3;u+=r(.05,.11)){const a=at(u,-w*r(.6,1)),c=at(u+r(-.06,.06),w*r(.6,1));T.brins.moveTo(a[0],a[1]);T.brins.lineTo(c[0],c[1]);}
    for(const s of [-1,1]){let i=0;const a=at(-.3,s*w*.72),c=at(L+.3,s*w*.72);T.cout.moveTo(a[0],a[1]);T.cout.lineTo(c[0],c[1]); // couture : baguette et points croisés
      for(let u=-.3;u<L+.3;u+=.28,i++){const q=at(u,s*w*(i%2?.72:.3));i?T.cout.lineTo(q[0],q[1]):T.cout.moveTo(q[0],q[1]);}}}}
  return k;}
function drawChaume(b,col,a){if(b.kc===undefined)b.kc=chaumeGeom(b);if(!b.kc)return false;toitImage(b,'chaume'+col,a,a=>dessineChaume(b,col,a));return true;}
function dessineChaume(b,col,a){const k=b.kc,s=cam.s,neutre=b.rcs&&b.rcs.length||b.st&&LK.roof,brins=neutre?'chaumeNeutre':'chaume';
  ctx.save();ctx.globalAlpha=a;ctx.lineCap='round';
  for(const [d,o] of [[.2,.13],[.42,.1],[.66,.06]]){ctx.save();ctx.translate(d,d*.78);ctx.fillStyle=`rgba(14,12,8,${o})`;ctx.fill(b.p);ctx.restore();} // ombre douce du bord épais
  if(s>4){ctx.strokeStyle=col;lw(.06,.6);ctx.stroke(k.fr);ctx.stroke(k.ff);ctx.strokeStyle='rgba(44,33,18,.5)';ctx.stroke(k.fr);ctx.strokeStyle='rgba(44,33,18,.22)';ctx.stroke(k.ff);}
  ctx.fillStyle=col;ctx.fill(b.p);ctx.clip(b.p);
  for(const p of k.pans){ctx.fillStyle=matFill(brins,p.o,p.n,p.m);ctx.fill(p.p);}
  if(k.omb){ctx.fillStyle=k.omb;ctx.fill(b.p);}
  else if(b.rf&&b.rf.pans.length)drawPans(b.rf,a,1);
  const q=k.pans[0];ctx.fillStyle=matFill('usure',q.o,q.n,q.m);ctx.fill(b.p);
  for(const [w,o] of [[2.6,.035],[2,.04],[1.5,.05],[1.05,.06],[CHAUME_BORD*2,.13],[CHAUME_BORD,.12]]){ctx.strokeStyle=`rgba(34,25,13,${o})`;ctx.lineWidth=w;ctx.stroke(b.p);} // le bord s'arrondit et s'assombrit
  for(const T of k.faits){ctx.save();ctx.translate(.14,.11);ctx.fillStyle='rgba(18,14,8,.28)';ctx.fill(T.fait);ctx.restore(); // faîtage : bourrelet plus épais, plus sombre
    ctx.fillStyle=col;ctx.fill(T.fait);ctx.fillStyle=neutre?'rgba(24,24,24,.5)':'rgba(42,31,17,.52)';ctx.fill(T.fait);
    if(s>5){ctx.strokeStyle='rgba(222,200,148,.2)';lw(.03,.5);ctx.stroke(T.brins);ctx.strokeStyle='rgba(24,17,9,.55)';lw(.035,.5);ctx.stroke(T.cout);}}
  if(k.rond){ctx.fillStyle='rgba(42,31,17,.3)';ctx.fill(k.rond);ctx.strokeStyle='rgba(42,31,17,.22)';for(const w of [.5,.22]){ctx.lineWidth=w;ctx.stroke(k.rond);}} // coiffe du cône
  ctx.restore();}

/* ── Toits ordinaires : tuiles, métal, bois, toit plat. Joints et reliefs neutres (noir et blanc transparents) : la couleur du toit reste celle d'OSM ── */
// Tuiles : rangs de 33 cm en travers de la pente, tuiles de 25 cm bombées, inégales
matiere('tuiles',8,31,(x,m,r)=>{const L=32,R=24,w=m/L,h=m/R;
  for(let j=0;j<R;j++)for(let i=0;i<L;i++){const u=i*w,v=j*h,k=r(-1,1);x.fillStyle=k<0?`rgba(20,14,12,${-k*.15})`:`rgba(255,240,225,${k*.11})`;x.fillRect(u,v,w,h);
    x.fillStyle='rgba(255,245,235,.1)';x.fillRect(u+w*.2,v,w*.25,h);x.fillStyle='rgba(16,10,8,.2)';x.fillRect(u+w*.82,v,w*.18,h);}
  for(let j=0;j<R;j++){x.fillStyle='rgba(16,10,8,.24)';x.fillRect(0,(j+1)*h-.05,m,.05);x.fillStyle='rgba(255,245,235,.08)';x.fillRect(0,j*h,m,.04);}});
// Bac acier : nervures tous les 50 cm dans le sens de la pente, tôles de 4 m légèrement inégales
matiere('metal',8,37,(x,m,r)=>{for(let i=0;i<8;i++)for(let j=0;j<2;j++){const k=r(-1,1);x.fillStyle=k<0?`rgba(10,14,18,${-k*.07})`:`rgba(255,255,255,${k*.06})`;x.fillRect(i,j*4,1,4);}
  for(let i=0;i<16;i++){const u=i*.5+.2;x.fillStyle='rgba(255,255,255,.2)';x.fillRect(u,0,.05,m);x.fillStyle='rgba(8,12,16,.26)';x.fillRect(u+.05,0,.06,m);}
  x.fillStyle='rgba(8,12,16,.16)';for(const v of [0,4])x.fillRect(0,v,m,.04);
  for(let i=0;i<90;i++){const u=r(0,m),v=r(0,m),l=r(.5,2);x.fillStyle=`rgba(40,34,28,${r(.02,.07)})`;neuf(m,u,v,l,(p,q)=>x.fillRect(p,q,.05,l));}}); // coulures
// Planches de 20 cm dans le sens de la pente, coupées à des longueurs inégales
matiere('planches',8,41,(x,m,r)=>{for(let i=0;i<40;i++){let v=r(0,2);const v0=v;while(v<v0+m-.01){const l=Math.min(r(1.6,3.4),v0+m-v),k=r(-1,1);
    x.fillStyle=k<0?`rgba(18,12,8,${-k*.24})`:`rgba(255,238,212,${k*.14})`;for(const d of [-m,0]){x.fillRect(i*.2,v+d,.2,l);}
    x.fillStyle='rgba(14,9,6,.35)';for(const d of [-m,0])x.fillRect(i*.2,v+d,.2,.03);x.fillStyle=k<0?`rgba(18,12,8,${-k*.24})`:`rgba(255,238,212,${k*.14})`;v+=l;}
    x.fillStyle='rgba(14,9,6,.38)';x.fillRect(i*.2,0,.025,m);}
  for(let i=0;i<500;i++){const u=r(0,m),v=r(0,m),l=r(.3,1.2);x.fillStyle=`rgba(20,13,8,${r(.05,.16)})`;neuf(m,u,v,l,(p,q)=>x.fillRect(p,q,.018,l));}});
// Toit plat (propriétaire 30/12 : « plus réalistes ») : membrane d'étanchéité en lés de 1 m, chacun un peu plus clair ou plus sombre, raccords en bout décalés d'un lé à l'autre, grain fin, traces de flaques sèches (fond sali, bord de dépôt clair). ESTIMÉ, neutre
matiere('etancheite',32,43,(x,m,r)=>{
  for(let i=0;i<m;i++){let v=r(0,8);const v0=v;while(v<v0+m-.01){const l=Math.min(v0+m-v<12?99:8,v0+m-v),k=r(-1,1);for(const d of [-m,0]){x.fillStyle=k<0?`rgba(12,13,14,${-k*.028})`:`rgba(255,255,250,${k*.03})`;x.fillRect(i,v+d,1,l);
      x.fillStyle='rgba(12,13,14,.09)';x.fillRect(i,v+d,1,.045);}v+=l;}}
  for(let i=0;i<11;i++){const u=r(0,m),v=r(0,m),R=r(1.2,4.2),n=13,A=[];for(let k=0;k<n;k++)A.push(R*r(.7,1.1)); // flaque sèche : contour irrégulier adouci
    const a=r(.018,.042),e=r(.55,1);neuf(m,u,v,R*1.2,(p,q)=>{const P=A.map((d,k)=>[p+d*Math.cos(k/n*6.283),q+e*d*Math.sin(k/n*6.283)]),mi=k=>{const a=P[k%n],b=P[(k+1)%n];return [(a[0]+b[0])/2,(a[1]+b[1])/2];};
      x.beginPath();x.moveTo(...mi(0));for(let k=1;k<=n;k++)x.quadraticCurveTo(...P[k%n],...mi(k));x.closePath();x.fillStyle=`rgba(30,27,22,${a})`;x.fill();
      for(const [w,o] of [[.7,.018],[.3,.025],[.1,.03]]){x.lineWidth=w;x.strokeStyle=`rgba(240,236,222,${o})`;x.stroke();}});}
  for(let i=0;i<60000;i++){const u=r(0,m),v=r(0,m),d=r(.02,.055);x.fillStyle=r(0,1)<.5?`rgba(12,12,12,${r(.05,.16)})`:`rgba(255,255,250,${r(.04,.13)})`;neuf(m,u,v,d,(p,q)=>x.fillRect(p,q,d,d));}
  for(let i=0;i<m;i++){x.fillStyle='rgba(12,13,14,.13)';x.fillRect(i,0,.045,m);x.fillStyle='rgba(255,255,250,.05)';x.fillRect(i+.045,0,.07,m);}},1); // recouvrement des lés
const MAT_TOIT={roof_tiles:'tuiles',tile:'tuiles',tiles:'tuiles',clay_tiles:'tuiles',concrete_tiles:'tuiles',brick:'tuiles',slate:'tuiles',eternit:'tuiles',fibre_cement:'tuiles',wood_shingle:'tuiles',stone:'tuiles',
  metal:'metal',metal_sheet:'metal',tin:'metal',steel:'metal',zinc:'metal',aluminium:'metal',copper:'metal',iron:'metal',wood:'planches',bamboo:'planches'}; // roof:material -> motif ; autre valeur : étanchéité
// Motif d'un toit : matière OSM ; sans matière, ESTIMÉ d'après la teinte et la forme (rouge et non plat : tuiles ; gris à pans : métal ; sinon étanchéité)
function motifToit(b,col){if(b.rm&&MAT_TOIT[b.rm])return MAT_TOIT[b.rm];if(b.rm||b.rf&&b.rf.shape==='flat')return 'etancheite';
  const v=/^#([0-9a-f]{6})$/i.exec(col),n=v?parseInt(v[1],16):0,R=n>>16,B=n&255;return R-B>45&&R>1.35*(n>>8&255)?'tuiles':b.rf&&Math.abs(R-B)<25?'metal':'etancheite';}
function drawToit(b){const col=(b.st?LK.roof||b.rc||SITE.stationRoofCol:b.rc)||b.col; // toit : OSM roof:colour (b.rc) ; gare : GAME.look.roof > OSM roof:colour > SITE.stationRoofCol (issue #46)
  const jeu=b.st&&!b.rf&&SITE.draw&&SITE.draw.stationRoof,a=bldA(b); // ancien dessin de jeu, seulement si OSM ne donne aucune forme : dessiné directement
  if(jeu){ctx.save();dessineToit(b,col,a,jeu);ctx.restore();}else toitImage(b,col+(b.st&&LK.roof||''),a,a=>dessineToit(b,col,a));}
function toitPans(b){const h=aleaFixe(germe(b.m)),g=b.rf||roofGeom(b.pts,{t:{'roof:shape':'flat'}});if(!g)return [];const o=()=>[g.c[0]+h()*8,g.c[1]+h()*8],e=[-g.d[1],g.d[0]];
  return g.pans.length?g.pans.map(p=>({p:chemin(p.P),n:Math.hypot(p.n[0],p.n[1])>.5?p.n:e,o:o(),m:{}})):[{p:b.p,n:e,o:o(),m:{}}];} // sans pans : rangs parallèles au grand axe
function dessineToit(b,col,a,jeu){ctx.save();ctx.globalAlpha=a;ctx.lineJoin='round';
  if(!jeu)for(const [d,o] of [[.15,.12],[.35,.08]]){ctx.save();ctx.translate(d,d*.78);ctx.fillStyle=`rgba(14,12,10,${o})`;ctx.fill(b.p);ctx.restore();} // ombre de l'égout
  ctx.fillStyle=col;ctx.fill(b.p);ctx.save();ctx.clip(b.p);
  if(b.bd&&!(b.st&&LK.roof)){const z=b.bd,e=[-z.d[1],z.d[0]],W=ROOF_BANDE,H=z.hw*1.01;
    for(let k=0,t=-z.hl;t<z.hl;t+=W,k++){ctx.fillStyle=z.cols[k%z.cols.length];
      ctx.beginPath(); // bandes PERPENDICULAIRES au faîtage / grand axe (propriétaire 04/12) : elles se succèdent le long de d, chacune traverse toute la largeur
      for(const[u,v]of[[t,-H],[t,H],[t+W,H],[t+W,-H]])ctx.lineTo(z.c[0]+z.d[0]*u+e[0]*v,z.c[1]+z.d[1]*u+e[1]*v);ctx.fill();}}
  if(!b.toile){const nom=motifToit(b,col),P=b.kt||(b.kt=toitPans(b)),
      dit=b.rcs&&b.rcs.length||b.st&&LK.roof; // couleur donnée par OSM ou réglée : motif et usure plus légers, elle doit rester lisible
    ctx.globalAlpha=b.bd?a*.35:dit?a*.7:a;for(const p of P){ctx.fillStyle=matFill(nom,p.o,p.n,p.m);ctx.fill(p.p);}
    if(P.length){const q=P[0];ctx.globalAlpha=(b.bd?a*.2:dit?a*.35:a*.7)*(b.rf&&b.rf.pans.length?1:.4);ctx.fillStyle=matFill('usure',q.o,q.n,q.m);ctx.fill(b.p);ctx.globalAlpha=a;}} // usure : coulures dans la pente, presque rien à plat
  if(b.rf&&b.rf.pans.length)drawPans(b.rf,a); // toit à pans lu dans OSM (roof:shape) : prime sur le dessin SITE.draw.stationRoof
  else if(jeu)jeu(ctx,b,API); // toit plat : aucun relief sur les bords (propriétaire 30/12), le contour suffit
  ctx.restore();ctx.globalAlpha=a;ctx.strokeStyle='rgba(38,28,24,.55)';lw(.14,.7);ctx.stroke(b.p);ctx.restore();}

/* ── Eau : fond sombre à nuances douces et rides fines, sans rond visible (TEX.water, carreau de 64 m) ── */
TEX.water=(()=>{const F=8,m=64,p=ctx.createPattern(motif('mat|eau',c=>{c.width=c.height=m*F;const x=c.getContext('2d'),h=aleaFixe(53),r=(a,b)=>a+(b-a)*h();x.scale(F,F);x.fillStyle='rgb(58,92,104)';x.fillRect(0,0,m,m);
  for(const [c,a,n,r0,r1] of [['30,58,66',.34,26,5,15],['88,122,126',.24,24,4,13],['70,92,74',.2,14,4,11]])for(let i=0;i<n;i++){const u=r(0,m),v=r(0,m),R=r(r0,r1),e=r(.45,.9),t=r(0,3.1); // profondeur, reflet du ciel, vase
    neuf(m,u,v,R,(p,q)=>{x.save();x.translate(p,q);x.rotate(t);x.scale(1,e);const g=x.createRadialGradient(0,0,0,0,0,R);for(let k=0;k<=4;k++)g.addColorStop(k/4,`rgba(${c},${a*(1+Math.cos(Math.PI*k/4))/2})`);
      x.fillStyle=g;x.fillRect(-R,-R,2*R,2*R);x.restore();});}
  x.lineCap='round';for(let i=0;i<9000;i++){const u=r(0,m),v=r(0,m),l=r(.25,1.1),d=r(-.22,.22)*l,k=r(0,1);x.strokeStyle=k<.5?`rgba(170,196,200,${r(.03,.12)})`:`rgba(18,40,48,${r(.04,.15)})`;x.lineWidth=r(.06,.16); // rides
    neuf(m,u,v,l,(p,q)=>{x.beginPath();x.moveTo(p,q);x.quadraticCurveTo(p+l/2,q+d-.08,p+l,q+d);x.stroke();});}}),'repeat');p.setTransform(new DOMMatrix().scale(1/F));return p;})();

/* ── Arbres : HOUP_N houppiers types dessinés une fois (bouquets de feuillage éclairés du nord-ouest, creux sombres, contour irrégulier), recopiés à la taille de chaque arbre.
   OSM ne donne que l'emplacement (bois ou arbre isolé) : forme, taille et teinte ESTIMÉES. ── */
const HOUP_N=6,HOUP_B=1.3,HOUP_T=[512,256,128,64,32,16];let HOUP=null; // HOUP_B : demi-côté de l'image, en rayons d'arbre ; 1,22 : le feuillage déborde du rayon, comme avant (couvert des bois inchangé)
const HOUP_C=[[62,84,46],[56,78,44],[70,88,48],[52,74,46],[76,90,54],[60,80,40]]; // verts sourds
function houppiers(){return HOUP=HOUP_C.map((C,n)=>{const q=[];HOUP_T.forEach((T,i)=>q.push(motif('mat|houppier'+n+'|'+T,c=>{c.width=c.height=T;const x=c.getContext('2d');
  if(i){x.drawImage(q[i-1],0,0,T,T);return;}
  const h=aleaFixe(61+n*17),r=(a,b)=>a+(b-a)*h(),K=T/2/HOUP_B;x.translate(T/2,T/2);x.scale(K,K);
  const ph=[r(0,6),r(0,6),r(0,6)],bord=a=>.9+.07*Math.sin(3*a+ph[0])+.05*Math.sin(5*a+ph[1])+.04*Math.sin(8*a+ph[2]),teinte=(k,a)=>`rgba(${C.map(v=>Math.max(0,Math.min(255,v*k))|0)},${a})`;
  const B=[];for(let j=0;j<150;j++){const a=r(0,2*Math.PI),d=Math.sqrt(h())*bord(a)*.86;B.push([d*Math.cos(a),d*Math.sin(a),r(.1,.21)*(1.15-.4*d)]);}
  B.sort((a,b)=>b[0]*b[0]+b[1]*b[1]-a[0]*a[0]-a[1]*a[1]); // du bord vers la cime
  for(const [u,v,R] of B){const j=-(u*.8+v*.6),k=.98+.36*j+r(-.1,.1); // j : exposition au nord-ouest
    x.fillStyle=teinte(k*.56,.75);x.beginPath();x.arc(u+R*.2,v+R*.16,R*1.04,0,7);x.fill(); // creux entre les bouquets
    for(let l=0;l<26;l++){const a=r(0,2*Math.PI),d=Math.sqrt(h())*R,p=d*Math.cos(a),w=d*Math.sin(a),e=-(p*.8+w*.6)/R;x.fillStyle=teinte(k+.3*e+r(-.1,.12),.62);
      x.beginPath();x.ellipse(u+p,v+w,r(.018,.045),r(.012,.026),r(0,3),0,7);x.fill();}}}))); // feuillage
  return q;});}
function drawArbre(t){const H=HOUP||houppiers(),e=DPR*cam.s,L=2*HOUP_B*1.22*t.r;if(t.hn===undefined)t.hn=germe([t.x,t.z])%HOUP_N;
  let i=HOUP_T.length-1;while(i>0&&HOUP_T[i]<L*e*.8)i--;ctx.drawImage(H[t.hn][i],t.x-L/2,t.z-L/2,L,L);}

/* ── Haies (barrier=hedge ; alignement natural=tree_row : même dessin, comme avant) : haie taillée vue du ciel, dessus feuillu, rive éclairée au nord-ouest et sombre au sud-est, contour irrégulier, bouts nets, ombre au sol. Contour fermé avec area=yes : massif plein.
   OSM ne donne que le tracé : largeur, hauteur et teintes ESTIMÉES. ── */
const HAIE_L=.65,HAIE_H=1.5; // demi-largeur et hauteur (m)
matiere('haie',8,71,(x,m,r)=>{for(let i=0;i<1500;i++){const u=r(0,m),v=r(0,m),R=r(.08,.2),k=r(-.12,.12); // bouquets : creux au sud-est, feuilles claires au nord-ouest
  neuf(m,u,v,R*2,(p,q)=>{x.fillStyle='rgba(20,32,18,.3)';x.beginPath();x.arc(p+R*.3,q+R*.25,R,0,7);x.fill();x.fillStyle=`rgba(${104+k*200|0},${128+k*200|0},${74+k*150|0},.2)`;x.beginPath();x.arc(p-R*.2,q-R*.16,R*.75,0,7);x.fill();});
  for(let l=0;l<7;l++){const a=r(0,6.28),d=r(0,R),c=r(0,1)<.55,w=r(.018,.04);x.fillStyle=c?`rgba(150,170,104,${r(.15,.4)})`:`rgba(18,30,16,${r(.15,.35)})`;neuf(m,u+d*Math.cos(a),v+d*Math.sin(a),.05,(p,q)=>{x.beginPath();x.ellipse(p,q,w,w*.6,a,0,7);x.fill();});}}});
function haieGeom(P,plein){const F=P.length>3&&Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])<.05,Q=[],h=aleaFixe(germe(P[0])),n=P.length; // points tous les 0,35 m environ, normale adoucie aux angles
  const dir=i=>{const a=P[i],b=P[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];};
  for(let i=0;i<n-1;i++){const a=P[i],b=P[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;const k=Math.max(1,Math.round(l/.35)),d=dir(i),av=i?dir(i-1):F?dir(n-2):d;
    for(let j=0;j<k;j++){let t=d,e=1;if(!j){const x=d[0]+av[0],z=d[1]+av[1],m=Math.hypot(x,z);if(m>.2){t=[x/m,z/m];e=Math.min(1.5,2/m);}}Q.push([a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k,-t[1],t[0],e]);}}
  if(!F){const d=dir(n-2);Q.push([P[n-1][0],P[n-1][1],-d[1],d[0],1]);}
  plein=plein&&F;const dehors=plein&&P.reduce((a,q,i)=>{const b=P[(i+1)%n];return a+q[0]*b[1]-b[0]*q[1];},0)>0?-1:1; // plein (area=yes) : le contour OSM est la rive, tournée vers dehors
  const rive=s=>Q.map(q=>{const w=s*((plein?0:HAIE_L*q[4])+(h()-.5)*.13);return [q[0]+q[2]*w,q[1]+q[3]*w];}),A=rive(dehors),B=plein?[]:rive(-1),p=F?chemin(A):chemin(A.concat(B.slice().reverse()));if(F&&!plein)p.addPath(chemin(B));
  const o={p,clair:new Path2D,sombre:new Path2D,m:{},x0:1e9,x1:-1e9,z0:1e9,z1:-1e9};for(const q of A.concat(B)){o.x0=Math.min(o.x0,q[0]);o.x1=Math.max(o.x1,q[0]);o.z0=Math.min(o.z0,q[1]);o.z1=Math.max(o.z1,q[1]);}
  const bord=(a,b,nx,nz)=>{const f=nx*SHX+nz*SHZ<0?o.clair:o.sombre;f.moveTo(a[0],a[1]);f.lineTo(b[0],b[1]);}; // rive tournée vers le soleil ou à l'ombre
  for(const [R,s] of plein?[[A,dehors]]:[[A,1],[B,-1]])for(let i=1;i<R.length+(F?1:0);i++){const q=Q[i%Q.length];bord(R[i-1],R[i%R.length],s*q[2],s*q[3]);}
  if(!F){const a=dir(0),b=dir(n-2),z=A.length-1;bord(A[0],B[0],-a[0],-a[1]);bord(A[z],B[z],b[0],b[1]);}
  return o;}
function drawHaie(p){if(!p.pts||p.pts.length<2)return;const g=p.haie||(p.haie=haieGeom(p.pts,p.surf)),mx=cv.width/2/DPR/cam.s+2,mz=cv.height/2/DPR/cam.s+2,sec=1-wet*.8;
  if(g.x1<cam.x-mx||g.x0>cam.x+mx||g.z1<cam.z-mz||g.z0>cam.z+mz)return;
  ctx.save();if(sec>.25){ctx.translate(HAIE_H*SHX,HAIE_H*SHZ);ctx.fillStyle=`rgba(12,28,14,${.3*sec})`;ctx.fill(g.p,'evenodd');ctx.translate(-HAIE_H*SHX,-HAIE_H*SHZ);}
  ctx.fillStyle='#4a663d';ctx.fill(g.p,'evenodd');ctx.clip(g.p,'evenodd');ctx.fillStyle=matFill('haie',p.pts[0],[0,1],g.m);ctx.fill(g.p,'evenodd');ctx.lineCap='butt';ctx.lineJoin='round';
  for(const [w,a] of [[.7,.16],[.32,.24]]){ctx.lineWidth=w;ctx.strokeStyle=`rgba(12,22,12,${a})`;ctx.stroke(g.sombre);ctx.strokeStyle=`rgba(176,192,126,${a*.55})`;ctx.stroke(g.clair);}
  ctx.restore();}
