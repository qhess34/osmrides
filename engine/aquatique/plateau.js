'use strict';
/* ══════════ PLATEAU TOURNANT de la gare (docs/ref/aquatique.md, « Gare à plateau tournant ») ══════════
   OSM.polys.plateau : disque lu dans OSM (man_made=pier membre de la relation, import.js) dont la gare suit le bord. Il tourne lentement, sans arrêt, et entraîne les bouées à sa vitesse angulaire ; les voyageurs
   sont portés par lui (plateau-quai.js). Vitesse au bord : G.vGare. Moyeu fixe au centre : OSM.polys.moyeu, sinon ESTIMÉ là où finissent la file et la sortie. ESTIMÉS : aspect du plancher, vitesse. */
const PLATEAU=(()=>{const P=(OSM.polys||{}).plateau;if(!P||P.length<8||!STATION||EAU.arret||!EAU.quai)return null;
  let x=0,z=0,a=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length],k=p[0]*q[1]-q[0]*p[1];a+=k;x+=(p[0]+q[0])*k;z+=(p[1]+q[1])*k;});x/=3*a;z/=3*a;
  const r=P.reduce((s,p)=>s+Math.hypot(p[0]-x,p[1]-z),0)/P.length,d=p=>Math.hypot(p[0]-x,p[1]-z),f=frameAt((STATION.s0+aval(STATION.s0,STATION.s1)/2)%L,mkF()),sens=(f.p.x-x)*f.T.z-(f.p.z-z)*f.T.x>0?1:-1; // sens de rotation : celui de l'eau
  const V=SITE.board&&SITE.board.via||[],bouts=[V[V.length-1],SITE.exit&&(SITE.exit.door||SITE.exit.path[0]),...((OSM.polys||{}).station||[])].filter(q=>q&&d(q)<r);
  const Y=(OSM.polys||{}).moyeu,ry=Y&&Y.length>7?Y.reduce((s,p)=>s+d(p),0)/Y.length:0; // centre fixe lu dans OSM
  const rm=ry?clamp(ry,1.8,r-1):clamp(Math.max(0,...bouts.map(d))+1.2,r*.3,r-2.5); // moyeu fixe : celui d'OSM, sinon contient les bouts de la file et de la sortie et le bâtiment, plus une allée (ESTIMÉ)
  const rs=rm-(ry?.3:.4);
  return {x,z,r,rm,rs,ra:Math.min(rs-.5,Math.max(rm-1.2,Math.max(0,...((OSM.polys||{}).station||[]).map(d).filter(v=>v<rm))+.3)),rb:r+EAU.width/2+.05,sens,h:frameAt(STATION.s0,mkF()).p.y};})(); // rs : attente au bord du moyeu ; ra : allée derrière ; rb : centre des bouées, posées contre le plateau
if(PLATEAU){VT.gare=[.1,.8,.05];EAU.station=Math.min(EAU.station,.8);G.vGare=EAU.station;} // m/s au bord : au-delà, on ne monte plus en marche (borne ESTIMÉE)
G.plA=0; // angle du plateau (rad)
const angleA=(x,z)=>Math.atan2(z-PLATEAU.z,x-PLATEAU.x),surCercle=(a,r)=>[PLATEAU.x+r*Math.cos(a),PLATEAU.z+r*Math.sin(a)],ecartA=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)); // écart signé de a à b
const omega=()=>G.vGare/PLATEAU.r; // rad/s
function vPlateau(s){const f=frameAt(s,mkF()),x=f.p.x-PLATEAU.x,z=f.p.z-PLATEAU.z,c=Math.abs(x*f.T.z-z*f.T.x);return omega()*(x*x+z*z)/Math.max(c,.5*Math.hypot(x,z));} // vitesse le long de la voie qui garde la bouée en face du même point du plateau
// repère du plateau : un point qui y est posé garde ses coordonnées pendant qu'il tourne
const versPlateau=(x,z)=>{const c=Math.cos(G.plA),s=Math.sin(G.plA),u=x-PLATEAU.x,v=z-PLATEAU.z;return [u*c+v*s,v*c-u*s];},duPlateau=q=>{const c=Math.cos(G.plA),s=Math.sin(G.plA);return [PLATEAU.x+q[0]*c-q[1]*s,PLATEAU.z+q[0]*s+q[1]*c];};
// place d'un bateau sur l'eau : au milieu du canal ; en gare à plateau, contre son bord (raccord sur RACC m de chaque côté)
const RACC=3;
function poseBateau(o){const c=(o.s-EAU.len/2+L)%L,f=frameAt(c,mkF());const n=o.y?o.y/(Math.hypot(f.R.x,f.R.z)||1):0;let x=f.p.x+f.R.x*n,z=f.p.z+f.R.z*n,a=Math.atan2(f.T.z,f.T.x);
  if(PLATEAU){const k0=dans(c,STATION.s0,STATION.s1)?1:1-Math.min(aval(c,STATION.s0),aval(STATION.s1,c))/RACC;if(k0>0){const k=k0*k0*(3-2*k0),t=angleA(x,z),q=surCercle(t,PLATEAU.rb);x+=(q[0]-x)*k;z+=(q[1]-z)*k;a+=ecartA(a,t+PLATEAU.sens*Math.PI/2)*k;}}
  return {x,z,a};}
// départ : bouées réparties à intervalles égaux de temps sur le tour, la première en gare (aucune descente ni ligne de frein à respecter)
if(PLATEAU&&!DROPS.length&&!FREINS.length){const T=[0],pas=.5,n=Math.floor(L/pas),v=s=>{const q=secAt(s);return q&&q.t==='lift'?VL0[LIFTS.indexOf(q)]:q&&q.t==='station'?vPlateau(s):EAU.current;};
  for(let i=0;i<n;i++)T.push(T[i]+pas/v((STATION.s0+i*pas)%L)); // T[i] : durée du trajet depuis l'entrée de la gare, à i pas de là
  const t0=T[Math.round(EAU.len*2/pas)];for(const o of bateaux){const t=(t0+T[n]*o.i/bateaux.length)%T[n];let i=0;while(T[i+1]<=t)i++;o.s=(STATION.s0+(i+(t-T[i])/(T[i+1]-T[i]))*pas)%L;}}
function dessinPlateau(){const {x,z,r,rm}=PLATEAU;ctx.save();ctx.translate(x,z);
  const anneau=(a,b,c)=>{ctx.beginPath();ctx.arc(0,0,b,0,7);ctx.closePath();ctx.moveTo(a,0);ctx.arc(0,0,a,0,-7,true);ctx.fillStyle=c;ctx.fill('evenodd');};
  ctx.fillStyle='rgba(16,22,24,.35)';ctx.beginPath();ctx.arc(SHX*.35,SHZ*.35,r,0,7);ctx.moveTo(rm,0);ctx.arc(0,0,rm,0,7);ctx.fill('evenodd'); // ombre portée sur l'eau
  anneau(rm,r,'#8a8b84');ctx.rotate(G.plA); // plancher antidérapant en secteurs : les joints montrent la rotation (matière et teintes ESTIMÉES)
  const n=Math.max(12,Math.round(r*2.6));ctx.fillStyle='rgba(255,255,248,.05)';for(let i=0;i<n;i+=2){ctx.beginPath();ctx.arc(0,0,r,i*6.2832/n,(i+1)*6.2832/n);ctx.arc(0,0,rm,(i+1)*6.2832/n,i*6.2832/n,true);ctx.fill();}
  ctx.strokeStyle='rgba(48,50,47,.55)';ctx.lineWidth=.045;ctx.beginPath();for(let i=0;i<n;i++){const c=Math.cos(i*6.2832/n),s=Math.sin(i*6.2832/n);ctx.moveTo(c*rm,s*rm);ctx.lineTo(c*r,s*r);}ctx.stroke();
  const cercle=(q,c,l)=>{ctx.strokeStyle=c;ctx.lineWidth=l;ctx.beginPath();ctx.arc(0,0,q,0,6.2832);ctx.stroke();};
  cercle((rm+r)/2,'rgba(48,50,47,.35)',.04);cercle(r-.45,'rgba(184,160,84,.7)',.1);cercle(r-.1,'#3a3c3b',.2);cercle(rm+.05,'#4a4c49',.1); // ligne de bord, bourrelet de caoutchouc, joint du moyeu
  ctx.restore();}
extension({nom:'aquatique',
  step(dt){if(PLATEAU&&tapisAmont())G.plA=(G.plA+PLATEAU.sens*omega()*dt)%(2*Math.PI);},
  dessin(e){if(e!=='gare'||!PLATEAU)return;ctx.fillStyle='#a19d91';ctx.beginPath();ctx.arc(PLATEAU.x,PLATEAU.z,PLATEAU.rm+.05,0,7);ctx.fill();}, // moyeu fixe, au sol : la file et la sortie y arrivent
  // au-dessus du canal, sous les bouées ; la file et la sortie passent au-dessus ou au-dessous selon leur niveau OSM (rangQuaiSous, quai.js)
  objets(items){if(PLATEAU)items.push({h:PLATEAU.h+.06,r:rangEau(STATION.s0),plateau:true});},
  dessinObjet(o){if(o.plateau){dessinPlateau();return true;}}});
