'use strict';
/* ══════════ BOUÉE RONDE vue d'avion (docs/ref/aquatique.md, « Bouées ») ══════════
   D'après une photo du propriétaire (30/12) : gros boudin noir strié et brillant ; plateau posé dessus, tenu par un laçage de cordes claires en zigzag ; bord de couleur vive différente selon la bouée, petit numéro
   sur fond noir ; dossiers noirs hauts en couronne, passagers face au centre, main courante chromée d'un dossier à l'autre ; repose-pieds et volant sombres. Teintes lues sur la photo et proportions : ESTIMÉES. */
const BORDS=['#c46a2c','#c79f35','#a5382d']; // orange, jaune, rouge
const TOUR=6.2832;
// rotation libre sur l'eau : la bouée tourne avec la courbure du canal et des remous propres à chacune, avec de l'inertie ; tenue par le plateau, le lift ou un frein, elle ne tourne plus (ESTIMÉ)
function tourneBouee(o,dt,q){let but=0;if(!q||q.t==='drop'){const c=(o.s-EAU.len/2+L)%L,a=frameAt(c,mkF()).T,b=frameAt((c+2)%L,mkF()).T,cour=Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z)/2;
    but=o.v*(cour*.9+.11*Math.sin(o.s*.071+o.i*2.4)+.07*Math.sin(o.s*.19+o.i*1.1));}
  o.tourne=(o.tourne||0)+(but-(o.tourne||0))*Math.min(1,dt*(q&&q.t!=='drop'?4:.8));o.ang=(o.ang+o.tourne*dt)%TOUR;}
function dessinBouee(o,cap){const w=EAU.width/2,n=EAU.seats,fin=cam.s*w>14,cercle=(r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,TOUR);ctx.fill();},anneau=(r,c,l)=>{ctx.strokeStyle=c;ctx.lineWidth=l;ctx.beginPath();ctx.arc(0,0,r,0,TOUR);ctx.stroke();},
    rayons=(m,r0,r1,d=0)=>{ctx.beginPath();for(let i=0;i<m;i++){const a=i*TOUR/m,c=Math.cos(a),s=Math.sin(a);ctx.moveTo(c*r0,s*r0);ctx.lineTo(Math.cos(a+d)*r1,Math.sin(a+d)*r1);}ctx.stroke();};
  const bord=BORDS[o.i%BORDS.length];ctx.lineCap='butt';ctx.lineJoin='round';
  cercle(w,'#1b1d1e');anneau(w*.9,'#2b2e30',w*.12); // boudin, dessus éclairé
  if(fin){ctx.strokeStyle='rgba(8,9,10,.7)';ctx.lineWidth=w*.02;rayons(56,w*.8,w*.985);}
  ctx.save();ctx.rotate(-cap);ctx.lineCap='round';ctx.strokeStyle='rgba(214,224,228,.42)';ctx.lineWidth=w*.045;ctx.beginPath();ctx.arc(0,0,w*.91,3.45,4.45);ctx.stroke(); // reflets, fixes par rapport au soleil (nord-ouest)
  ctx.strokeStyle='rgba(214,224,228,.16)';ctx.lineWidth=w*.03;ctx.beginPath();ctx.arc(0,0,w*.93,.5,1.2);ctx.stroke();ctx.restore();
  if(fin){ctx.strokeStyle='#c9c0a4';ctx.lineWidth=w*.022;ctx.beginPath();const m=36;for(let i=0;i<=m;i++){const a=i*TOUR/m,r=w*(i%2?.77:.88);i?ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r):ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.stroke();} // laçage
  cercle(w*.8,bord);anneau(w*.785,'rgba(255,240,214,.28)',w*.025);cercle(w*.7,'#3b3d3d'); // bord coloré, plancher
  if(fin){ctx.strokeStyle='rgba(20,21,21,.5)';ctx.lineWidth=w*.015;rayons(n*2,w*.24,w*.5);}
  anneau(w*.36,'#26282a',w*.05);cercle(w*.17,'#2a2c2d');anneau(w*.15,'#4b4f50',w*.03);cercle(w*.05,'#565a5b'); // repose-pieds, volant central
  // un dossier entre deux passages de main courante, dos au bord
  const e=TOUR/n;ctx.fillStyle='#131415';ctx.beginPath();for(let i=0;i<n;i++){const a=i*e,h=e*.36;ctx.moveTo(Math.cos(a-h)*w*.74,Math.sin(a-h)*w*.74);ctx.arc(0,0,w*.74,a-h,a+h);ctx.arc(0,0,w*.61,a+h*.92,a-h*.92,true);ctx.closePath();}ctx.fill();
  ctx.fillStyle='#24272a';ctx.beginPath();for(let i=0;i<n;i++){const a=i*e,h=e*.34;ctx.moveTo(Math.cos(a-h)*w*.6,Math.sin(a-h)*w*.6);ctx.arc(0,0,w*.6,a-h,a+h);ctx.arc(0,0,w*.44,a+h*.9,a-h*.9,true);ctx.closePath();}ctx.fill(); // assises
  if(fin){for(const [c,l] of [['#5d6467',w*.045],['#cdd4d6',w*.022]]){ctx.strokeStyle=c;ctx.lineWidth=l;ctx.beginPath();for(let i=0;i<n;i++){const a=(i+.5)*e,h=e*.2;ctx.moveTo(Math.cos(a-h)*w*.67,Math.sin(a-h)*w*.67);ctx.arc(0,0,w*.67,a-h,a+h);}ctx.stroke();}
    const a=e/2;ctx.save();ctx.translate(Math.cos(a)*w*.76,Math.sin(a)*w*.76);ctx.rotate(a+Math.PI/2);ctx.fillStyle='#141516';ctx.beginPath();ctx.arc(0,0,w*.085,0,TOUR);ctx.fill(); // numéro
    ctx.fillStyle='#e8e4d8';ctx.font='600 1px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.scale(w*.1,w*.1);ctx.fillText(String(o.i+1),0,.06);ctx.restore();}}
// remous autour de la bouée, dans le repère du parcours (x : aval) : ombre dans l'eau, bourrelet clair en aval, traîne courte et irrégulière (formes ESTIMÉES)
function remousBouee(o,sec){const w=EAU.width/2;ctx.save();ctx.lineCap='round';
  ctx.fillStyle='rgba(8,20,24,.3)';ctx.beginPath();ctx.arc(.05,.08,w*1.05,0,TOUR);ctx.fill();
  if(!sec){const v=clamp(o.v/2,0,1.4),t=courant*1.7+o.i*2.1;for(let k=0;k<3;k++){const r=w*(1.07+.1*k)+.05*Math.sin(t+k*2),d=.28*Math.sin(t*.6+k*1.7);ctx.strokeStyle=`rgba(222,234,232,${(.34-.1*k)*(.35+.65*v)})`;ctx.lineWidth=.09-.02*k;
      ctx.beginPath();ctx.arc(0,0,r,-.75+d,.5+d);ctx.stroke();ctx.beginPath();ctx.arc(0,0,r,Math.PI-.55-d,Math.PI+.7-d);ctx.stroke();}
    ctx.fillStyle=`rgba(226,236,234,${.3*v})`;for(let k=0;k<7;k++){const u=(t*.55+k*.37)%1;ctx.beginPath();ctx.arc(-w*(1.05+u*.75),w*.8*Math.sin(k*2.3+o.i),.1*(1-u)+.03,0,TOUR);ctx.fill();}}
  ctx.restore();}
/* Rivière à bouées (photo du propriétaire, 30/12) : eau agitée de petites vagues courtes, et poutre ronde en bois le long d'un mur comme guide (SITE.water.guide 'bois'). La photo ne dit pas où elle court : posée du côté
   extérieur des courbes, là où la bouée viendrait frotter (ESTIMÉ). */
const GUIDE=(SITE.water||{}).guide==='bois';
function vagues(o){const m=o.bassin?BASSIN.mur((o.s0+o.s1)/2):[0,0],W=o.bassin?m[1]-m[0]:EAU.channel,mi=(m[0]+m[1])/2,f=mkF(),pas=.62*Math.min(1,4/W);if(!o.bassin)trait(o.P.slice(0,-1),W,'rgba(74,132,124,.2)');if(cam.s<7)return;ctx.lineCap='round'; // de loin, les vagues ne se voient pas
  for(const [k,c,l] of [[0,'rgba(208,226,222,.34)',.055],[1,'rgba(14,42,48,.22)',.07]]){ctx.strokeStyle=c;ctx.lineWidth=l;ctx.beginPath();
    for(let j=Math.ceil((o.s0-courant)/pas);j*pas+courant<o.s1;j++){const g=(Math.sin(j*127.1+k*31)*43758.5)%1,h=(Math.sin(j*311.7+k*17)*24634.6)%1;frameAt(j*pas+courant,f);const m=Math.hypot(f.R.x,f.R.z)||1,rx=f.R.x/m,rz=f.R.z/m,y=mi+g*W*.42,d=.2+.22*Math.abs(h),b=.1+.06*Math.sin(clock*2+j);
      ctx.moveTo(f.p.x+rx*(y-d),f.p.z+rz*(y-d));ctx.quadraticCurveTo(f.p.x+rx*y+f.T.x*b*2,f.p.z+rz*y+f.T.z*b*2,f.p.x+rx*(y+d),f.p.z+rz*(y+d));}ctx.stroke();}
  ctx.lineCap='butt';}
const GUIDES=GUIDE?(()=>{const M=new Map,C=TRONCONS.map(o=>{const a=o.P[0],b=o.P[o.P.length-2]||a,t=a.rx*b.rz-a.rz*b.rx;return o.t!=='canal'||Math.abs(t)<.04?0:t>0?-1:1;}); // -1 ou 1 : côté extérieur du virage ; 0 : tout droit
  for(let i=0;i<C.length;){let j=i;while(j<C.length&&C[j]===C[i])j++;if(C[i]&&j-i>=3)for(let k=i;k<j;k++)M.set(TRONCONS[k],C[i]);i=j;}return M;})():new Map; // virages d'au moins trois tronçons (≈ 15 m)
function poutreGuide(o){const c=GUIDES.get(o);if(!c)return;let P=o.P,d=c*(EAU.channel/2-.17);
  if(o.bassin){const k=c>0?1:0,m=o.P.map(p=>BASSIN.mur(p.s)[k]);if(BASSIN.bornes.some(b=>Math.min(aval(b,o.s0),aval(o.s1,b))<8)||m.some((y,i)=>i&&Math.abs(y-m[i-1])>.4))return; // mur interrompu ou en décroché : pas de poutre en travers de l'eau
    d=0;P=o.P.map(p=>{const y=BASSIN.mur(p.s)[k]-c*.12;return {x:p.x+p.rx*y,z:p.z+p.rz*y,rx:p.rx,rz:p.rz};});} // le long du mur du bassin
  trait(P,.36,'rgba(10,26,30,.4)',d-c*.05);trait(P,.27,'#6f553b',d);trait(P,.09,'#9c7f5c',d-.04);}
