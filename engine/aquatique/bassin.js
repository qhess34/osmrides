'use strict';
/* ══════════ BASSINS NAVIGABLES (docs/ref/aquatique.md, « Bassins ») ══════════
   Propriétaire, 30/12 : « les bouées peuvent aller dans l'ensemble du bassin qui entoure le track ». OSM.polys.bassin1, bassin2… : bassins (natural=water) membres de la relation que le parcours traverse ; ilot1… : leurs trous
   (import.js). Le parcours OSM reste le trajet moyen ; un bateau est à l'abscisse s, écarté de o.y mètres (vers la droite du courant), entre les murs. Hors bassin, en gare, sur un lift, un frein ou une descente : o.y = 0.
   Personne ne double : l'ordre le long du parcours ne change jamais. Dérive, rebonds et rétrécissement : ESTIMÉS (OSM ne donne que les contours). Sans bassin : BASSIN est null, rien ne change. */
const BASSIN=(()=>{const K=OSM.polys||{},de=r=>Object.keys(K).filter(k=>r.test(k)&&K[k].length>3).map(k=>K[k]),B=de(/^bassin\d+$/),I=de(/^ilot\d+$/);if(!B.length)return null;
  const M=Math.max(8,Math.round(L)),pas=L/M,f=mkF(),W=EAU.channel/2,R=EAU.width/2+.12,cadre=P=>[Math.min(...P.map(q=>q[0])),Math.max(...P.map(q=>q[0])),Math.min(...P.map(q=>q[1])),Math.max(...P.map(q=>q[1]))],cB=B.map(cadre);
  const dedans=(x,z)=>B.some((P,i)=>x>=cB[i][0]&&x<=cB[i][1]&&z>=cB[i][2]&&z<=cB[i][3]&&pipXZ(P,x,z))&&!I.some(P=>pipXZ(P,x,z));
  const T=Array.from({length:M},(_,i)=>{const s=i*pas;frameAt(s,f);const l=Math.hypot(f.R.x,f.R.z)||1;return {s,x:f.p.x,z:f.p.z,rx:f.R.x/l,rz:f.R.z/l,b:dedans(f.p.x,f.p.z),tenu:!!secAt(s)};});
  const hors=T.filter(t=>!t.b),eau=(x,z)=>dedans(x,z)||hors.some(t=>(t.x-x)**2+(t.z-z)**2<W*W); // eau : bassin, ou canal qui le prolonge
  const COTES=Array.from({length:10},(_,i)=>[Math.cos(i*Math.PI/5)*R,Math.sin(i*Math.PI/5)*R]),place=(x,z)=>COTES.every(c=>eau(x+c[0],z+c[1])); // le bateau tient entier dans l'eau
  const lo=new Float64Array(M),hi=new Float64Array(M),ecart=(i,j)=>{const d=Math.abs(i-j)*pas;return Math.min(d,L-d);};
  T.forEach((t,i)=>{if(!t.b||t.tenu)return;const at=y=>[t.x+t.rx*y,t.z+t.rz*y];
    // y est à ce point du parcours s'il en est le plus proche ; une autre branche dans le même bassin garde sa moitié
    const ok=y=>{const [x,z]=at(y),a=Math.abs(y);if(!place(x,z))return false;if(a>1.5)for(let j=0;j<M;j++){const u=T[j],loin=ecart(i,j)>10+a,m=loin?a+EAU.width:a-.15;if(loin&&!u.b)continue;if((u.x-x)**2+(u.z-z)**2<m*m)return false;}return true;};
    let y0=null;for(let d=0;d<=3&&y0==null;d+=.25)for(const c of d?[1,-1]:[1])if(place(...at(d*c))){y0=d*c;break;}if(y0==null)return; // plus étroit qu'un bateau : il suit le parcours
    for(const [c,V] of [[1,hi],[-1,lo]]){let y=y0;while(Math.abs(y+c*.5)<25&&ok(y+c*.5))y+=c*.5;for(const e of [.25,.125])if(ok(y+c*e))y+=c*e;V[i]=y;}});
  const murs=T.map((t,i)=>[lo[i]-R,hi[i]+R]); // largeur d'eau, avant rétrécissement (dessin)
  // rétrécissement progressif (PENTE m de côté par mètre) : les bateaux se remettent en file avant un canal, un lift ou la gare
  const PENTE=.5;for(let n=0;n<2;n++)for(const sens of [1,-1])for(let k=0;k<M;k++){const i=sens>0?k:M-1-k,j=(i-sens+M)%M;hi[i]=Math.min(hi[i],hi[j]+PENTE*pas);lo[i]=Math.max(lo[i],lo[j]-PENTE*pas);}
  for(let i=0;i<M;i++)if(lo[i]>hi[i])lo[i]=hi[i]=(lo[i]+hi[i])/2;
  const lit=(V,s)=>{const u=(((s%L)+L)%L)/pas,i=Math.floor(u)%M,k=u-Math.floor(u);return V[i]+(V[(i+1)%M]-V[i])*k;};
  const libre=s=>{const t=T[Math.round((((s%L)+L)%L)/pas)%M];return t.b&&!t.tenu;};
  const bornes=[];T.forEach((t,i)=>{const p=T[(i-1+M)%M];if((t.b&&!t.tenu)!==(p.b&&!p.tenu))bornes.push(t.s);});
  const joints=T.filter((t,i)=>t.b!==T[(i-1+M)%M].b).map(t=>t.s); // le parcours entre dans un bassin ou en sort
  return {B,I,bornes,joints,libre,borne:s=>[lit(lo,s),lit(hi,s)],mur:s=>{const u=(((s%L)+L)%L)/pas,i=Math.floor(u)%M,k=u-Math.floor(u),a=murs[i],q=murs[(i+1)%M];return [a[0]+(q[0]-a[0])*k,a[1]+(q[1]-a[1])*k];},hors,dedans};})();
for(const o of bateaux){o.y=0;o.vy=0;}
const milieu=o=>(o.s-EAU.len/2+L)%L;
// courbure du parcours vers la droite (1/m), sur 3 m ; échelle : mètres parcourus sur l'eau par mètre d'abscisse, à l'écart y
const courbure=(()=>{const a=mkF(),b=mkF();return s=>{frameAt(s-1.5,a);frameAt(s+1.5,b);return Math.asin(clamp(a.T.x*b.T.z-a.T.z*b.T.x,-1,1))/3;};})();
const echelle=o=>BASSIN&&o.y?clamp(1-courbure(milieu(o))*o.y,.45,1.8):1;
// écart d'abscisse à garder derrière p : la longueur d'un bateau et le jeu, moins s'ils sont décalés ; jamais moins que la moitié du décalage, pour se remettre en file sans se toucher
function besoin(o,p){const D=EAU.len+EAU.gap;if(!BASSIN)return D;const d=Math.abs((o.y||0)-(p.y||0));return d?Math.max(d*.5,Math.sqrt(Math.max(0,D*D-d*d)))/Math.min(1,echelle(o)):D/Math.min(1,echelle(o));}
// dérive d'un pas : le bateau va d'un bord à l'autre au fil du courant, l'extérieur des virages l'attire ; il rebondit sur les murs et sur les autres. Suite réglée par l'abscisse, le tour et le numéro : même partie, même trajet
function derive(o,dt){if(!BASSIN||o.at)return;const c=milieu(o),[a,b]=BASSIN.borne(c),m=(a+b)/2,h=(b-a)/2,y0=o.y;
  if(h<.01){o.y=m;o.vy=0;return;}
  const u=o.i*2.4+(o.tours||0)*1.9,but=m+h*(.9*Math.sin(o.s*.055+u)+.3*Math.sin(o.s*.17+o.i*1.1+u)-clamp(courbure(c)*6,-.6,.6)),choc=k=>{o.tourne=clamp((o.tourne||0)+k,-.9,.9);};
  o.vy=clamp(o.vy+(.35*(but-o.y)-.9*o.vy)*dt,-.6,.6);let y=o.y+o.vy*dt;
  const D=EAU.len+EAU.gap;for(const p of bateaux){if(p===o||absent(p))continue;let x=aval(o.s,p.s);if(x>L/2)x-=L;if(Math.abs(x)>=D)continue;const d1=Math.abs(y-p.y),d0=Math.abs(y0-p.y);
    if(d1<d0&&x*x+d1*d1<D*D){if(Math.abs(o.vy)>.12)choc((y0<p.y?1:-1)*o.vy*.6);p.vy=clamp((p.vy||0)+o.vy*.5,-.6,.6);o.vy*=-.4;y=y0;}} // contre un autre : il s'écarte et le pousse
  if(y>b||y<a){const v=o.vy;if(y>b?v>0:v<0){if(Math.abs(v)>.12)choc((y>b?-1:1)*Math.abs(o.v)*.25);o.vy=-.35*v;}y=clamp(y,a,b);} // mur : rebond amorti, la bouée roule contre lui
  o.y=y;}
/* Dessin, au sol : même eau que les plans d'eau, petites vagues, murs sur les contours, sauf où le parcours entre et sort et entre deux bassins qui se touchent. Les allées qui passent dessus sont dessinées ensuite. */
// jetées et butoirs (man_made=pier fermé) qui touchent un bassin, hors plateau tournant : le mur du bassin les borde en entier et le canal ne passe pas dessus (Romus et Rapidus, propriétaire 31/12 : butoir qui renvoie les bouées)
const JETEES=(()=>{if(!BASSIN)return [];const pl=(OSM.polys||{}).plateau,ouvre=P=>P[0]+''===P[P.length-1]+''?P.slice(0,-1):P;
  return (OSM.feats||[]).filter(f=>f.k==='man_made=pier'&&f.p.length>3).map(f=>ouvre(f.p)).filter(P=>{const c=P.reduce((a,q)=>[a[0]+q[0]/P.length,a[1]+q[1]/P.length],[0,0]);
    return !(pl&&pipXZ(pl,c[0],c[1]))&&P.some(q=>BASSIN.B.some(B=>dPl(q[0],q[1],B.concat([B[0]]))<.5));});})();
const surJetee=(x,z,d)=>JETEES.some(P=>dPl(x,z,P.concat([P[0]]))<d);
let HORS_J=null;const horsJetees=()=>{if(!HORS_J){HORS_J=new Path2D;HORS_J.rect(-5e3,-5e3,1e4,1e4);
  for(const P of JETEES){const n=P.length,A=P.reduce((s,q,i)=>{const r=P[(i+1)%n];return s+q[0]*r[1]-r[0]*q[1];},0),k=A>0?1:-1,E=.25; // contour écarté de la demi-épaisseur du mur
    const N_=P.map((q,i)=>{const r=P[(i+1)%n],l=Math.hypot(r[0]-q[0],r[1]-q[1])||1;return [k*(r[1]-q[1])/l,-k*(r[0]-q[0])/l];});
    P.forEach((q,i)=>{const a=N_[(i+n-1)%n],b=N_[i],c=Math.max(.35,1+a[0]*b[0]+a[1]*b[1]),x=q[0]+(a[0]+b[0])/c*E,z=q[1]+(a[1]+b[1])/c*E;i?HORS_J.lineTo(x,z):HORS_J.moveTo(x,z);});HORS_J.closePath();}}return HORS_J;};
let BASSIN_D=null;const dessinDe=()=>BASSIN_D||(BASSIN_D=(()=>{const g={eau:new Path2D,murs:new Path2D};for(const P of BASSIN.B)g.eau.addPath(mkPath(P,true));g.trous=BASSIN.I.map(P=>mkPath(P,true));
  const W=EAU.channel/2+.25,ouvert=(x,z,n,P)=>BASSIN.hors.some(t=>(t.x-x)**2+(t.z-z)**2<W*W)||BASSIN.B.some(Q=>Q!==P&&(pipXZ(Q,x+n[0],z+n[1])||pipXZ(Q,x-n[0],z-n[1])));
  for(const P of BASSIN.B.concat(BASSIN.I)){const F=P.concat([P[0]]);let suite=false;for(let i=1;i<F.length;i++){const a=F[i-1],b=F[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;const n=Math.max(1,Math.ceil(l/.4)),q=[-(b[1]-a[1])/l*.5,(b[0]-a[0])/l*.5];
    for(let k=0;k<n;k++){const u=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],c=u((k+.5)/n);if(!surJetee(c[0],c[1],.3)&&ouvert(c[0],c[1],q,P)){suite=false;continue;}const d=u(k/n),e=u((k+1)/n);if(!suite)g.murs.moveTo(d[0],d[1]);g.murs.lineTo(e[0],e[1]);suite=true;}}}
  return g;})()); // au premier dessin : mkPath vient du décor
function dessinBassins(vis){const g=dessinDe();ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';
  if(g.trous.length){const c=new Path2D;c.rect(-5e3,-5e3,1e4,1e4);for(const t of g.trous)c.addPath(t);ctx.save();ctx.clip(c,'evenodd');}
  ctx.fillStyle=TEX.water;ctx.fill(g.eau);ctx.fillStyle='rgba(74,132,124,.2)';ctx.fill(g.eau);
  for(const o of TRONCONS)if(o.bassin&&vis(o.x0-8,o.x1+8,o.z0-8,o.z1+8)){vagues(o);poutreGuide(o);}
  if(g.trous.length)ctx.restore();
  ctx.strokeStyle='#a19d91';ctx.lineWidth=.5;ctx.stroke(g.murs);ctx.strokeStyle='#c6c1b3';ctx.lineWidth=.18;ctx.stroke(g.murs);ctx.restore();}
extension({nom:'aquatique',dessin(e,D){if(e==='sol'&&BASSIN)dessinBassins(D.vis);}});
