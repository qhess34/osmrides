'use strict';
/* ══════════ PORTILLONS DE QUAI, communs aux trains et aux bateaux (propriétaire, 29/12 : « les mêmes portillons sur Revanche que sur les montagnes russes ») ══════════
   Une travée g = {b:{x, z, tx, tz, rx, rz} (repère sur la voie : axe vers l'avant, axe vers le quai), c, h (centre et demi-longueur le long de la voie, m)}, de l'avant vers l'arrière.
   pe = distance de la voie au bord du quai, pg = à la ligne des portillons, o = ouverture (0 à 1). Un vantail par travée, articulé sur le séparateur avant : il s'ouvre vers la voie
   sans jamais dépasser le bord du quai (propriétaire, Zeus, 17/11) : largeur du portillon, au plus pg - pe - 5 cm ; le reste est une clôture fixe (largeurs ESTIMÉES). */
const PORTILLON_T=.7; // s : ouverture ou fermeture complète (ESTIMÉ)
const portillonsPas=(o,ouvre,dt)=>clamp(o+(ouvre?dt:-dt)/PORTILLON_T,0,1);
const vantailL=(g,pe,pg)=>Math.min(2*g.h-.3,pg-pe-.05);
function vantail(g,pe,pg,o){const a=o*1.45,ca=Math.cos(a),sa=Math.sin(a),b=g.b,hx=g.c+g.h-.12,len=vantailL(g,pe,pg),px=b.x+b.tx*hx+b.rx*pg,pz=b.z+b.tz*hx+b.rz*pg;return [px,pz,px+(-b.tx*ca-b.rx*sa)*len,pz+(-b.tz*ca-b.rz*sa)*len];} // [pivot, bout]
function portillonsFixes(P,pe,pg,prof){ // séparateurs de travées (prof m derrière les portillons), clôture, poteaux ; couleur : GAME.look.gate
  ctx.strokeStyle=LK.gate||'#4d525a';lw(.09,.6);ctx.beginPath();const n=P.length;
  for(let u=0;u<=n;u++){const g=P[Math.min(u,n-1)],b=g.b,e=u<n?g.c+g.h:g.c-g.h,cx=b.x+b.tx*e,cz=b.z+b.tz*e;ctx.moveTo(cx+b.rx*(pg-.05),cz+b.rz*(pg-.05));ctx.lineTo(cx+b.rx*(pg+prof),cz+b.rz*(pg+prof));}
  ctx.stroke();lw(.09,.6);ctx.beginPath();
  for(const g of P){const b=g.b,e0=g.c+g.h-.12-vantailL(g,pe,pg),e1=g.c-g.h+.15;if(e0-e1<.05)continue;ctx.moveTo(b.x+b.tx*e0+b.rx*pg,b.z+b.tz*e0+b.rz*pg);ctx.lineTo(b.x+b.tx*e1+b.rx*pg,b.z+b.tz*e1+b.rz*pg);}
  ctx.stroke();ctx.fillStyle='#2b2e33';for(const g of P){const q=vantail(g,pe,pg,0);ctx.fillRect(q[0]-.1,q[1]-.1,.2,.2);}}
function portillonsVantaux(P,pe,pg,o){ // après la voie et les véhicules (propriétaire, Zeus, 17/11) ; fermés rouges, ouverts verts ; couleur réglée : état lu au voyant du poteau
  const st=o>.5?'#4f9a72':'#a8443a';ctx.strokeStyle=LK.gate||st;lw(.13,.9);ctx.lineCap='round';ctx.beginPath();
  for(const g of P){const q=vantail(g,pe,pg,o);ctx.moveTo(q[0],q[1]);ctx.lineTo(q[2],q[3]);}
  ctx.stroke();ctx.lineCap='butt';
  if(LK.gate){ctx.fillStyle=st;for(const g of P){const q=vantail(g,pe,pg,0);ctx.beginPath();ctx.arc(q[0],q[1],Math.max(.08,1.5/cam.s),0,7);ctx.fill();}}}
