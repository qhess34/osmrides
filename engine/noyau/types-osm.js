'use strict';
/* Rendu par type des objets OSM sans dessin propre (propriétaire, 04/12 ; docs/ref/decor.md « Voies et attractions dessinées par type »). UN SEUL ENDROIT pour les deux tables :
   - VOIES_OSM : `highway=*` autres que footway, pedestrian et steps (déjà dessinés comme allées, escaliers et zones piétonnes) : largeur typique, surface par défaut, marquage ;
   - ATT_TYPES : `attraction=*` (polygone fermé, ou nœud : disque de rayon `r`) : sol, rayon par défaut d'un nœud et fonction de dessin vue de dessus.
   Ajouter un type plus tard = ajouter une entrée (et un alias dans ATT_ALIAS si OSM a deux noms). Largeurs, rayons, teintes, nombres de nacelles ou de voitures : tous ESTIMÉS
   (OSM ne les donne pas) ; `width` OSM, `surface` OSM, `height` OSM priment quand elles existent. Aucune couleur vive, aucun pictogramme : formes vues du ciel seulement.
   Chargé avant decor.js (carte.js a déjà posé tagOf, numOf, solOf). */
// ── Voies : w = largeur (m, ESTIMÉE), s = surface par défaut (clé de SOL_SURF, carte.js), m = marquage : 'axe' (ligne médiane discontinue claire) | 'herbe' (bande d'herbe centrale d'un chemin de terre)
const VOIES_OSM={motorway:{w:10,s:'asphalt',m:'axe'},trunk:{w:9,s:'asphalt',m:'axe'},primary:{w:8,s:'asphalt',m:'axe'},secondary:{w:7,s:'asphalt',m:'axe'},tertiary:{w:6,s:'asphalt',m:'axe'},
  unclassified:{w:4.5,s:'asphalt'},residential:{w:5.5,s:'asphalt',m:'axe'},living_street:{w:4.5,s:'paving_stones'},road:{w:4.5,s:'asphalt'},service:{w:3.5,s:'asphalt'},
  track:{w:3,s:'ground',m:'herbe'},path:{w:1.2,s:'ground'},cycleway:{w:2.2,s:'asphalt'},bridleway:{w:2,s:'ground'},corridor:{w:2,s:'concrete'},platform:{w:2.5,s:'concrete'}},
  VOIE_DEF={w:2,s:null}; // type inconnu (proposed, construction, raceway…) : 2 m gris neutre, rien d'écarté
// style d'une voie : {w, c (teinte, null = asphalte texturé), m} ; width OSM (largeur lue, m) et surface OSM prioritaires, sinon table par type
function voieStyle(hw,wOsm,surface){const T=VOIES_OSM[hw]||VOIES_OSM[String(hw).replace(/_link$/,'')]||VOIE_DEF,w=wOsm>0?wOsm:T.w;
  return {w,c:surface?solOf(surface):T.s?solOf(T.s):'#8e8f8c',m:T.m||null,est:!(wOsm>0)};}
// marquage sobre par-dessus le tracé (contexte déjà à l'échelle du monde, mètres)
function voieMarque(c,p,m,w){c.save();c.lineCap='butt';
  if(m==='axe'){c.setLineDash([2.5,4]);c.strokeStyle='rgba(214,210,196,.6)';c.lineWidth=.14;c.stroke(p);}
  else if(m==='herbe'){c.strokeStyle='rgba(106,124,85,.55)';c.lineWidth=w*.3;c.stroke(p);}
  c.restore();}
// ── Attractions
const ATT_ALIAS={pirate_ship:'swing_ship',ferris_wheel:'big_wheel',bumper_boat:'bumper_boats'};
const ATT_TYPES=(()=>{ // helpers locaux à la fonction (pas de nom global)
const hsh=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s);}; // pseudo-hasard déterministe (pas de Math.random : même image à chaque trame)
const PAL=['#a0564a','#56687a','#b9a27a','#5f7458','#8a8f96','#9a7a52']; // teintes sourdes des petits véhicules (ESTIMÉES)
const dsk=(c,x,z,r,f,s)=>{c.beginPath();c.arc(x,z,r,0,7);if(f){c.fillStyle=f;c.fill();}if(s){c.strokeStyle=s;c.stroke();}};
const boite=(c,x,z,a,b,f,s,ang)=>{c.save();c.translate(x,z);c.rotate(ang||0);if(f){c.fillStyle=f;c.fillRect(-a/2,-b/2,a,b);}if(s){c.strokeStyle=s;c.strokeRect(-a/2,-b/2,a,b);}c.restore();};
// répartition de n petits véhicules (voitures, bateaux) dans le rectangle hw × hh : grille jitterée (hasard déterministe)
function semis(o,fn){const n=Math.min(14,Math.max(2,Math.round(o.hw*o.hh*4/18))),nx=Math.max(1,Math.round(Math.sqrt(n*o.hw/o.hh))),nz=Math.max(1,Math.ceil(n/nx));let k=0;
  for(let i=0;i<nx;i++)for(let j=0;j<nz&&k<n;j++,k++)fn((((i+.5)/nx)*2-1)*o.hw*.8+(hsh(k,1)-.5)*o.hw*.2,(((j+.5)/nz)*2-1)*o.hh*.8+(hsh(k,2)-.5)*o.hh*.2,hsh(k,3)*6.28,PAL[k%PAL.length]);}
const DK='#4e4f50',ST='#7d8489',RIM='#6b665b';
// chaque dessin : (c, o) avec o={hw, hh (demi-côtés du rectangle orienté, hw >= hh, axe x = grand axe), r = min(hw, hh), h (height OSM ou null), seed} ; origine au centre ; clip = emprise OSM
return {
  carousel:{sol:'#a39f92',r:6,draw:(c,o)=>{const r=o.r*.96,N=12;dsk(c,0,0,r,'#a39f92',RIM);c.lineWidth=Math.max(.15,r*.02);
    for(let i=0;i<N;i++){c.beginPath();c.moveTo(0,0);c.arc(0,0,r*.9,i*6.283/N,(i+1)*6.283/N);c.closePath();c.fillStyle=i%2?'#b3a58d':'#9b8a74';c.fill();}
    for(let i=0;i<N;i++){const a=i*6.283/N;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*r*.9,Math.sin(a)*r*.9);c.strokeStyle=RIM;c.stroke();} // rayons
    for(let i=0;i<N;i++){const a=(i+.5)*6.283/N;boite(c,Math.cos(a)*r*.65,Math.sin(a)*r*.65,Math.min(1.2,r*.2),.45,PAL[i%PAL.length],null,a+1.5708);} // montures
    dsk(c,0,0,r*.1,DK);}},
  big_wheel:{sol:'#a5a38f',r:15,draw:(c,o)=>{const r=o.r*.92,N=16;c.lineWidth=Math.max(.2,r*.03);dsk(c,0,0,r,null,ST);dsk(c,0,0,r*.9,null,'#8d9296');dsk(c,0,0,r*.45,null,'#8d9296');
    c.lineWidth=Math.max(.1,r*.012);c.strokeStyle='#8d9296';c.beginPath();
    for(let i=0;i<N;i++){const a=i*6.283/N,b=(i+1)*6.283/N;c.moveTo(0,0);c.lineTo(Math.cos(a)*r*.9,Math.sin(a)*r*.9);c.moveTo(Math.cos(a)*r*.45,Math.sin(a)*r*.45);c.lineTo(Math.cos(b)*r*.9,Math.sin(b)*r*.9);c.moveTo(Math.cos(b)*r*.45,Math.sin(b)*r*.45);c.lineTo(Math.cos(a)*r*.9,Math.sin(a)*r*.9);} // rayons et croisillons
    c.stroke();for(let i=0;i<N;i++){const a=i*6.283/N;boite(c,Math.cos(a)*r,Math.sin(a)*r,Math.min(1.4,r*.1),Math.min(1.4,r*.1),'#b3ad9c',DK,a);} dsk(c,0,0,r*.06,DK);}},
  drop_tower:{sol:'#9a968a',r:5,ombre:1,draw:(c,o)=>{const s=o.r*.85,m=Math.max(.5,o.r*.16);c.lineWidth=.2;boite(c,0,0,s*2,s*2,'#8f8c82',RIM);boite(c,0,0,s*1.1,s*1.1,null,ST); // base carrée, couronne de la nacelle
    boite(c,0,0,m,m,'#6b6f73',DK);c.beginPath();c.moveTo(-m/2,-m/2);c.lineTo(m/2,m/2);c.moveTo(m/2,-m/2);c.lineTo(-m/2,m/2);c.strokeStyle=DK;c.stroke();}}, // mât et croisillon
  swing_ship:{sol:'#a39f92',r:8,draw:(c,o)=>{const a=o.hw*.82,b=o.hh*.8;c.lineWidth=.25;boite(c,0,0,o.hw*1.8,o.hh*1.8,null,RIM);
    c.beginPath();c.ellipse(0,0,a*.85,Math.max(.8,b*.26),0,0,7);c.fillStyle='#8a5a4a';c.fill();c.strokeStyle=DK;c.stroke(); // coque, grand axe selon x
    c.lineWidth=Math.max(.3,o.hh*.05);c.beginPath();c.moveTo(0,-b);c.lineTo(0,b);c.strokeStyle='#6b6f73';c.stroke();boite(c,0,-b,1.2,1.2,ST,DK);boite(c,0,b,1.2,1.2,ST,DK);}}, // axe de rotation et pieds
  bumper_car:{sol:'#7e8083',r:6,draw:(c,o)=>{c.lineWidth=.35;boite(c,0,0,o.hw*1.94,o.hh*1.94,null,'#5d5f61');
    semis(o,(x,z,a,col)=>boite(c,x,z,Math.min(1.6,o.hh*.2),Math.min(1,o.hh*.13),col,DK,a));}},
  bumper_boats:{sol:'#6f8c98',r:6,draw:(c,o)=>{c.lineWidth=.3;boite(c,0,0,o.hw*1.94,o.hh*1.94,null,'#b8ad8c');
    semis(o,(x,z,a,col)=>{const rr=Math.min(.9,o.hh*.1);dsk(c,x,z,rr,col,DK);dsk(c,x,z,rr*.5,'#6f8c98');});}},
  water_slide:{sol:'#a5a89a',r:8,draw:(c,o)=>{const w=Math.max(.9,o.r*.1),pts=[];for(let i=0;i<=24;i++){const t=i/24;pts.push([(t*2-1)*o.hw*.8,Math.sin(t*9.4)*o.hh*.55]);}
    const tr=()=>{c.beginPath();pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.stroke();};
    c.lineCap='round';c.lineJoin='round';c.strokeStyle='#6f7b80';c.lineWidth=w+.4;tr();c.strokeStyle='#b9c4c4';c.lineWidth=w;tr(); // goulotte
    boite(c,-o.hw*.82,0,Math.min(2,o.hh*.3),Math.min(2,o.hh*.3),'#8d8a80',RIM);c.beginPath();c.ellipse(o.hw*.84,0,o.hw*.14,o.hh*.3,0,0,7);c.fillStyle='#6f8c98';c.fill();}}, // départ (tour d'escalier), bassin
  log_flume:{sol:'#a5a89a',r:8,draw:(c,o)=>{const w=Math.max(1,Math.min(2.2,o.hh*.3)),X0=-o.hw*.85,X1=o.hw*.7,Z=o.hh*.5,tr=()=>{c.beginPath();c.moveTo(X0,-Z);c.lineTo(X1,-Z);c.arc(X1,0,Z,-1.5708,1.5708);c.lineTo(X0,Z);c.stroke();}; // canal en U
    c.lineCap='butt';c.lineJoin='round';c.strokeStyle='#7a6248';c.lineWidth=w+.5;tr();c.strokeStyle='#6f8c98';c.lineWidth=w*.7;tr();}},
  dark_ride:{sol:'#7a7771',r:10,draw:(c,o)=>{c.lineWidth=.08;c.strokeStyle='rgba(0,0,0,.14)';c.beginPath();for(let x=-o.hw;x<o.hw;x+=2){c.moveTo(x,-o.hh);c.lineTo(x,o.hh);}c.stroke(); // tôles
    c.lineWidth=.3;c.strokeStyle='#5d5f61';c.beginPath();c.moveTo(-o.hw,0);c.lineTo(o.hw,0);c.stroke();boite(c,-o.hw+1.5,0,2.5,Math.min(3,o.hh*.5),'#b9b2a0',RIM);}}, // faîtage, entrée
  maze:{sol:'#9aa07f',r:6,draw:(c,o)=>{const n=Math.min(14,Math.max(3,Math.round(o.hw*2/1.2))),m=Math.min(14,Math.max(3,Math.round(o.hh*2/1.2))),dx=o.hw*2/n,dz=o.hh*2/m;c.lineCap='round';c.lineWidth=Math.max(.3,Math.min(dx,dz)*.3);c.strokeStyle='#4f6b45';c.beginPath();
    c.rect(-o.hw+dx*.3,-o.hh+dz*.3,o.hw*2-dx*.6,o.hh*2-dz*.6);for(let i=0;i<n;i++)for(let j=0;j<m;j++){const x=-o.hw+i*dx,z=-o.hh+j*dz;if(hsh(i,j)>.5){c.moveTo(x+dx,z);c.lineTo(x+dx,z+dz);}if(hsh(j,i+9)>.5){c.moveTo(x,z+dz);c.lineTo(x+dx,z+dz);}}c.stroke();}}, // haies
  kiddie_ride:{sol:'#a8a392',r:3,draw:(c,o)=>{const r=o.r*.8;c.lineWidth=.12;dsk(c,0,0,r,'#9a968a',RIM);c.setLineDash([.2,.6]);dsk(c,0,0,r*1.12,null,'#7a6a55');c.setLineDash([]);
    for(let i=0;i<4;i++){const a=i*1.5708+.6;boite(c,Math.cos(a)*r*.55,Math.sin(a)*r*.55,Math.min(.9,r*.35),Math.min(.6,r*.25),PAL[i],DK,a+1.5708);}dsk(c,0,0,r*.12,DK);}},
  animal:{sol:'#9a9e78',r:6,draw:(c,o)=>{c.lineCap='round';c.strokeStyle='#6b5a42';c.lineWidth=.12;c.strokeRect(-o.hw*.94,-o.hh*.94,o.hw*1.88,o.hh*1.88);
    c.setLineDash([.01,3]);c.lineWidth=.45;c.strokeRect(-o.hw*.94,-o.hh*.94,o.hw*1.88,o.hh*1.88);c.setLineDash([]);}}, // enclos : clôture et poteaux, rien d'inventé à l'intérieur
  amusement_ride:{sol:'#a39f92',r:6,draw:(c,o)=>{const r=o.r*.85,N=6;c.lineWidth=.12;c.setLineDash([.4,.5]);dsk(c,0,0,r,null,RIM);c.setLineDash([]);c.lineWidth=Math.max(.2,r*.04);
    for(let i=0;i<N;i++){const a=i*6.283/N+.3;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);c.strokeStyle=ST;c.stroke();boite(c,Math.cos(a)*r,Math.sin(a)*r,Math.min(1.4,r*.2),Math.min(1.4,r*.2),PAL[i%PAL.length],DK,a);}dsk(c,0,0,r*.12,DK);}}
};})();
// rectangle orienté d'aire minimale de la polygonale P : {cx, cz, ang, hw, hh} (hw >= hh : l'axe x local suit le grand côté)
function attRect(P){let b=null;
  for(let i=1;i<P.length;i++){const dx=P[i][0]-P[i-1][0],dz=P[i][1]-P[i-1][1],l=Math.hypot(dx,dz);if(l<1e-6)continue;const ux=dx/l,uz=dz/l;let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;
    for(const q of P){const a=q[0]*ux+q[1]*uz,t=-q[0]*uz+q[1]*ux;if(a<a0)a0=a;if(a>a1)a1=a;if(t<b0)b0=t;if(t>b1)b1=t;}
    const A=(a1-a0)*(b1-b0);if(!b||A<b.A)b={A,ang:Math.atan2(uz,ux),cx:(ux*(a0+a1)-uz*(b0+b1))/2,cz:(uz*(a0+a1)+ux*(b0+b1))/2,hw:(a1-a0)/2,hh:(b1-b0)/2};}
  if(!b)return null;if(b.hh>b.hw){const t=b.hw;b.hw=b.hh;b.hh=t;b.ang+=Math.PI/2;}return b;}
// type de dessin de la valeur OSM `attraction=<val>` : entrée de ATT_TYPES, ou null (type inconnu : emprise à liseré)
const attType=val=>ATT_TYPES[ATT_ALIAS[val]||val]||null;
// dessin d'une attraction : p.att = {T, g (rectangle orienté), o (paramètres)} ; l'emprise OSM est le clip, le sol est déjà rempli
function drawAtt(c,p){const a=p.att,g=a.g;c.save();c.clip(p);c.translate(g.cx,g.cz);c.rotate(g.ang);c.lineCap='round';a.T.draw(c,a.o);c.restore();}
// ombre d'un mât (tour de chute) : du pied au sommet dans la direction du soleil (height OSM seulement : rien sans elle)
function ombreAtt(c,a,dry){c.save();c.strokeStyle=`rgba(12,28,14,${.3*dry})`;c.lineWidth=Math.max(.4,a.r*.1);c.lineCap='round';c.beginPath();c.moveTo(a.x,a.z);c.lineTo(a.x+a.h*SHX,a.z+a.h*SHZ);c.stroke();c.restore();}

// ── Domaine skiable (docs/ref/domaine-skiable.md, étape S1) : remontées `aerialway=*` et pistes `piste:*`. AUCUNE forme dessinée ici (étape S2) : une catégorie par valeur OSM, rien d'inventé ;
// une valeur inconnue reste lue (catégorie `autre`), jamais écartée. Teintes sourdes ESTIMÉES (convention française : vert, bleu, rouge, noir ; freeride = pointillé gris).
const AERIAL_TYPES={chair_lift:{cat:'siege',nom:'Télésiège'},mixed_lift:{cat:'mixte',nom:'Télésiège et télécabine'},gondola:{cat:'cabine',nom:'Télécabine'},cable_car:{cat:'cabine',nom:'Téléphérique'},
  funicular:{cat:'funiculaire',nom:'Funiculaire'},drag_lift:{cat:'perche',nom:'Téléski'},'t-bar':{cat:'perche',nom:'Téléski à ancre'},'j-bar':{cat:'perche',nom:'Téléski à perche'},platter:{cat:'perche',nom:'Téléski à enrouleur'},
  rope_tow:{cat:'corde',nom:'Fil neige'},magic_carpet:{cat:'tapis',nom:'Tapis roulant'},zip_line:{cat:'tyrolienne',nom:'Tyrolienne'},goods:{cat:'marchandises',nom:'Transport de marchandises'}},
  AERIAL_AUTRE={cat:'autre',nom:'Remontée'},
  PISTES={novice:{nom:'Verte',teinte:'#6f8f6a'},easy:{nom:'Bleue',teinte:'#5b7fa3'},intermediate:{nom:'Rouge',teinte:'#a0564a'},advanced:{nom:'Noire',teinte:'#3f4144'},expert:{nom:'Noire',teinte:'#3f4144'},
    freeride:{nom:'Hors-piste',teinte:'#8a8f96',pointille:[6,5]},inconnue:{nom:'Difficulté non donnée',teinte:'#8a8f96'}};
function aerialType(v){return AERIAL_TYPES[v]||AERIAL_AUTRE;}
// Style d'une piste sur la carte (S2) : UN SEUL ENDROIT, lu par la page du lieu (lieu-carte.js). `piste:type` : descente (défaut), ski de fond, luge, snowpark ; les trois derniers sont dessinés discrètement (trait fin, estompé).
// `cle` regroupe les pistes de même dessin (un seul tracé par groupe) ; `libelle` = texte de la bulle (nom de la piste ajouté devant par la page). Difficulté absente ou inconnue : gris plein, jamais devinée.
const PISTE_GENRES={downhill:{nom:'piste'},nordic:{nom:'ski de fond',discret:1},sled:{nom:'luge',discret:1},snow_park:{nom:'snowpark',discret:1}};
function pisteStyle(diff,type){const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),vide=!own(PISTES,diff)||diff==='inconnue',d=vide?PISTES.inconnue:PISTES[diff],k=vide?'inconnue':diff==='expert'?'advanced':diff,g=own(PISTE_GENRES,type)?PISTE_GENRES[type]:PISTE_GENRES.downhill;
  const libelle=g===PISTE_GENRES.downhill?(k==='freeride'?'hors-piste (freeride)':vide?'piste, difficulté non donnée dans OSM':'piste '+d.nom.toLowerCase()):g.nom+(vide?', difficulté non donnée dans OSM':', difficulté '+d.nom.toLowerCase());
  return{teinte:d.teinte,pointille:d.pointille||null,discret:!!g.discret,cle:(g.discret?'~':'')+k,libelle};}
if(typeof module!=='undefined'&&module.exports)module.exports={AERIAL_TYPES,AERIAL_AUTRE,PISTES,PISTE_GENRES,aerialType,pisteStyle};
