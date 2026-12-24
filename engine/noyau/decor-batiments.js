'use strict';
/* Toits, tranchées, structures et bâtiments. */
const ROOF_L=[-.8,-.6];
function drawPans(g,a){ctx.globalAlpha=a;
  for(const p of g.pans){if(!p.fs){const k=(p.n[0]*ROOF_L[0]+p.n[1]*ROOF_L[1])*Math.sin(p.sl)*2.2;
  p.fs=k>0?`rgba(255,255,255,${Math.min(.24,k*.3)})`:`rgba(0,0,0,${Math.min(.3,-k*.36)})`;}
    ctx.fillStyle=p.fs;ctx.beginPath();p.P.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fill();}
  if(g.lines.length){ctx.strokeStyle='rgba(255,250,235,.3)';lw(.14,.6);ctx.beginPath();for(const l of g.lines){ctx.moveTo(l[0][0],l[0][1]);ctx.lineTo(l[1][0],l[1][1]);}
    ctx.stroke();}} // faîtage, arêtiers et ruptures de pente (g.lines)
// Tranchée OSM (man_made=excavation fermé, issue #68) : une ouverture dans les surfaces au sol (eau, pelouses, sable) qu'elle perce ; voie, chemins, passerelles
// et couvertures, de niveau supérieur, restent dessus. Fond en béton (material=concrete|cement) sinon en terre, ombre portée des murs vers l'intérieur, chaperon clair.
function drawExc(){for(const e of LY.exc){const be=/^(concrete|cement|reinforced_concrete)$/.test(e.m||'');
  ctx.fillStyle=be?TEX.stone:TEX.dirt;ctx.fill(e.p);ctx.save();ctx.clip(e.p);ctx.fillStyle='rgba(30,30,28,.28)';ctx.fill(e.p);
  ctx.strokeStyle='rgba(16,16,14,.32)';lw(2.4,3);ctx.stroke(e.p);ctx.translate(.5,.4);ctx.strokeStyle='rgba(16,16,14,.22)';lw(2.4,3);ctx.stroke(e.p);ctx.restore();
  ctx.strokeStyle=be?'#c9c5ba':'#9c8d70';lw(.35,1);ctx.stroke(e.p);}}
// Structure OSM (man_made=structure fermé, issue #68 ; propriétaire 27/11 : chariot, fosse du pont transbordeur, tronçon coulissant ne se calculent plus) : dessinée telle
// qu'OSM la donne, fixe ; matière material (steel|metal|iron : acier sourd ; concrete : béton ; sinon gris neutre) ; ordre par level relatif au rail (niveau 0) : <= 0 ou absent
// sous le rail (avec le sol), > 0 au-dessus de la voie et des trains (STRUCT_H : rang de tri au-dessus de toute voie, convention de dessin).
const STRUCT_H=200;
// Ordre vertical (propriétaire 1/12, Hourra : structure level=1 sous un tronçon de niveau 2) : le niveau de la structure se compare à celui de la voie sur son emprise, donné par la
// couche du type (niveauVoieSous : niveau dominant, sans niveau = 0 ; null = aucune voie). Voie de niveau > structure : structure SOUS le rail ; sinon level > 0 au-dessus, <= 0 sous. Calculé une fois.
function strAbove(o){if(o.up===undefined){const v=fournit('niveauVoieSous',null,o.pts),l=o.lv||0;o.up=!(v!=null&&v>l)&&l>0;}return o.up;}
// Charpente en profilés IPN (acier seulement) : poutres principales parallèles au grand axe du polygone (rectangle orienté d'aire minimale), entretoises transversales, cadre sur le contour.
// ESTIMÉ (aucune donnée OSM) : écartement des poutres ~2,4 m, des entretoises ~4,8 m, semelle ~0,28 m ; ajouré : aucun fond, on voit le sol, la voie et les trains entre les profilés (propriétaire 1/12). Géométrie en Path2D calculée à la première image, jamais ensuite ; 3 traits par poutre,
// lumière du nord-ouest comme les ombres du décor (SHX, SHZ) : semelle claire, âme sombre.
const IPN_SP=2.4,IPN_CR=4.8,IPN_FL=.28,IPN_MAX=60;
function ipnGeom(o,sp=IPN_SP,cr=IPN_CR,mx=IPN_MAX){const P=o.pts,n=P.length;let best=null;
  for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.01)continue;const ux=(b[0]-a[0])/d,uz=(b[1]-a[1])/d;
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(const q of P){const u=q[0]*ux+q[1]*uz,v=-q[0]*uz+q[1]*ux;if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;if(v>v1)v1=v;}
    if(!best||(u1-u0)*(v1-v0)<best.A-1e-6)best={A:(u1-u0)*(v1-v0),ux,uz,u0,u1,v0,v1};}
  if(!best)return null;let {ux,uz,u0,u1,v0,v1}=best;if(v1-v0>u1-u0){[ux,uz,u0,u1,v0,v1]=[-uz,ux,v0,v1,-u1,-u0];} // grand axe en u
  const W=v1-v0,Ln=u1-u0,nb=Math.max(1,Math.min(mx,Math.round(W/sp))),nc=Math.max(1,Math.min(mx,Math.round(Ln/cr))),W_=new Path2D,X_=new Path2D,
    at=(u,v)=>[u*ux-v*uz,u*uz+v*ux];
  for(let k=0;k<=nb;k++){const v=v0+W*k/nb,a=at(u0,v),b=at(u1,v);W_.moveTo(a[0],a[1]);W_.lineTo(b[0],b[1]);}
  for(let k=0;k<=nc;k++){const u=u0+Ln*k/nc,a=at(u,v0),b=at(u,v1);X_.moveTo(a[0],a[1]);X_.lineTo(b[0],b[1]);}
  return {W:W_,X:X_};}
function drawIPN(o){if(o.g===undefined)o.g=ipnGeom(o);const g=o.g;if(!g)return false;
  ctx.save();ctx.clip(o.p);ctx.save();ctx.translate(.3,.24);ctx.strokeStyle='rgba(0,0,0,.2)';lw(IPN_FL*1.3,1);ctx.stroke(g.W);ctx.stroke(g.X);
    ctx.restore(); // ombre portée des profilés (lumière du nord-ouest)
  ctx.strokeStyle='#565b62';lw(IPN_FL*.8,.8);ctx.stroke(g.X); // entretoises : un cran plus claires que l'âme
  ctx.strokeStyle='#44484e';lw(IPN_FL*1.25,1);ctx.stroke(g.W); // âme et ombre propre de la poutre
  ctx.save();ctx.translate(-.05,-.04);ctx.strokeStyle='#8b9097';lw(IPN_FL,.9);ctx.stroke(g.W);ctx.restore(); // semelle haute, face à la lumière
  ctx.save();ctx.translate(-.03,-.025);ctx.strokeStyle='#767b82';lw(IPN_FL*.6,.7);ctx.stroke(g.X);ctx.restore();
  ctx.restore();ctx.strokeStyle='#3b3f44';lw(IPN_FL*1.8,1.2);ctx.stroke(o.p); // cadre de contour : profilé
  ctx.save();ctx.translate(-.05,-.04);ctx.strokeStyle='#8b9097';lw(IPN_FL,.9);ctx.stroke(o.p);ctx.restore();return true;}
// Structure en bois (material=wood) : platelage vu d'en haut, lames dans le grand axe et solives transversales, teinte sourde ; lames ~0,25 m, solives ~1,2 m : ESTIMÉS (aucune donnée OSM).
function drawWood(o){if(o.gw===undefined)o.gw=ipnGeom(o,.25,1.2,300);const g=o.gw;if(!g)return false;
  ctx.fillStyle='#6b5a46';ctx.fill(o.p);ctx.save();ctx.clip(o.p);
  ctx.strokeStyle='#4f4132';lw(.04,.6);ctx.stroke(g.W);ctx.strokeStyle='#7e6a52';lw(.14,.9);ctx.stroke(g.X);
  ctx.restore();ctx.strokeStyle='#3d3226';lw(.16,1);ctx.stroke(o.p);return true;}
// Plateforme OSM (man_made=platform fermé, wall=no : aucun mur à dessiner) : plancher plein praticable vu d'en haut. material steel|metal|iron : tôle / caillebotis galvanisé gris clair sourd,
// maille ~0,5 m et cadre ; concrete : dalle de béton sourde ; wood : platelage (drawWood) ; sans material ou autre : gris neutre plat. Teintes, maille 0,5 m : ESTIMÉS (OSM ne donne que la matière). Géométrie calculée une fois (o.gp).
function drawPlancher(o){const m=o.m||'';
  if(/^wood$/.test(m)&&drawWood(o))return;
  if(/^(steel|metal|iron)$/.test(m)){if(o.gp===undefined)o.gp=ipnGeom(o,.5,.5,400);const g=o.gp;
    ctx.fillStyle='#a3a7a6';ctx.fill(o.p);if(g){ctx.save();ctx.clip(o.p);ctx.strokeStyle='rgba(70,76,78,.34)';lw(.05,.6);ctx.stroke(g.W);ctx.stroke(g.X);ctx.restore();}
    ctx.strokeStyle='#6c7274';lw(.2,1);ctx.stroke(o.p);ctx.save();ctx.translate(-.05,-.04);ctx.strokeStyle='#c3c6c4';lw(.07,.7);ctx.stroke(o.p);ctx.restore();return;}
  const be=/^(concrete|cement|reinforced_concrete)$/.test(m);
  ctx.fillStyle=be?'#9d9a92':'#8c8c88';ctx.fill(o.p);ctx.save();ctx.clip(o.p);ctx.fillStyle=TEX.rows;ctx.globalAlpha=.18;ctx.fill(o.p);ctx.restore();
    ctx.strokeStyle=be?'#6f6c66':'#666663';lw(.14,.7);ctx.stroke(o.p);}
function drawStruct(o){if(o.pf)return drawPlancher(o);const st=/^(steel|metal|iron)$/.test(o.m||''),be=/^(concrete|cement|reinforced_concrete)$/.test(o.m||'');
  if(st&&drawIPN(o))return;
  if(/^wood$/.test(o.m||'')&&drawWood(o))return;
  ctx.fillStyle=st?'#666b71':be?'#9d9a92':'#7d7b75';ctx.fill(o.p);ctx.save();ctx.clip(o.p);ctx.fillStyle=TEX.rows;ctx.globalAlpha=.22;ctx.fill(o.p);ctx.globalAlpha=1;
  ctx.strokeStyle='rgba(255,255,255,.12)';lw(.5,1);ctx.translate(-.2,-.15);ctx.stroke(o.p);ctx.restore();ctx.strokeStyle=st?'#3c4045':'#5e5b55';lw(.12,.6);
    ctx.stroke(o.p);}
// Pourtour d'un toit effaçable (propriétaire 24/12 : « retire les murs intérieurs quand on zoome ») : ses arêtes sans celles qui le séparent d'un toit voisin ou superposé du même ensemble (toits qui s'effacent
// ensemble, roofA) : le dehors, à MUR_VOISIN m de l'arête (ESTIMÉ), est dans l'emprise de l'autre. q : 'sol' (dalles, pied de mur) ou 'toit' (contour des toits au-dessus de la file ; voisin : tout toit effacé). Calculé une fois.
const MUR_VOISIN=.35;
function pourtour(b,q){const c='pt_'+q;if(b[c])return b[c];const eff=o=>(o.fade||o.yd)&&o.pts&&(q==='toit'||!!o.fl);if(!eff(b))return b[c]=b.p;
  const V=LY.bld.filter(o=>o!==b&&eff(o)&&o.bb[0]<b.bb[1]+1&&o.bb[1]>b.bb[0]-1&&o.bb[2]<b.bb[3]+1&&o.bb[3]>b.bb[2]-1);if(!V.length)return b[c]=b.p;
  const P=b.pts,p=new Path2D;let ar=0;for(let i=1;i<P.length;i++)ar+=P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1];const sg=ar>0?1:-1;
  for(let i=1;i<P.length;i++){const a=P[i-1],e=P[i],dx=e[0]-a[0],dz=e[1]-a[1],l=Math.hypot(dx,dz);if(l<.01)continue;const n=Math.max(1,Math.ceil(l/.2));let trace=false;
    for(let k=0;k<n;k++){const t=(k+.5)/n,x=a[0]+dx*t+dz/l*sg*MUR_VOISIN,z=a[1]+dz*t-dx/l*sg*MUR_VOISIN;
      if(V.some(o=>pipXZ(o.pts,x,z))){trace=false;continue;}
      if(!trace)p.moveTo(a[0]+dx*k/n,a[1]+dz*k/n);p.lineTo(a[0]+dx*(k+1)/n,a[1]+dz*(k+1)/n);trace=true;}}
  return b[c]=p;}
function drawFloors(r){const dalle=(p,c,q)=>{ctx.fillStyle=c;ctx.fill(p);ctx.save();ctx.clip(p);ctx.globalAlpha=.2;ctx.fillStyle=TEX.rows;ctx.fill(p);ctx.restore();ctx.strokeStyle='rgba(45,46,44,.55)';lw(.3,.8);ctx.stroke(q||p);};
  if(r===0)for(const k of ROCKS)if(k.cov&&rocheA(k)<.98)dalle(k.pa,FLOOR_COL); // un rocher est un bâtiment : effacé, il montre un sol en béton, pas l'herbe (propriétaire 24/12)
  for(const b of LY.bld)if(b.fl&&b.r===r&&bldA(b)<.98)dalle(b.p,b.fl,pourtour(b,'sol'));} // dalle : aplat sourd, texture légère, pied de mur (pourtour de l'ensemble)
const ROOF_BANDE=1; // largeur d'une bande de toit à couleurs multiples (m) : ESTIMÉE (OSM ne donne que la liste des couleurs)
function drawBld(b,s){ // toit d'un bâtiment (OSM ou SITE.buildings)
  if(b.perg)return drawPergola(b,s);
  ctx.globalAlpha=bldA(b);ctx.fillStyle=(b.st?LK.roof||b.rc||SITE.stationRoofCol:b.rc)||
    b.col; // toit : OSM roof:colour (b.rc) ; gare : GAME.look.roof > OSM roof:colour > SITE.stationRoofCol (issue #46)
  ctx.fill(b.p);
  ctx.save();ctx.clip(b.p);
  if(b.bd&&!(b.st&&LK.roof)){const z=b.bd,e=[-z.d[1],z.d[0]],W=ROOF_BANDE,al=ctx.globalAlpha,H=z.hw*1.01;
    for(let k=0,t=-z.hl;t<z.hl;t+=W,k++){ctx.fillStyle=z.cols[k%z.cols.length];ctx.globalAlpha=al;
    ctx.beginPath(); // bandes PERPENDICULAIRES au faîtage / grand axe (propriétaire 04/12) : elles se succèdent le long de d, chacune traverse toute la largeur
    for(const[u,v]of[[t,-H],[t,H],[t+W,H],[t+W,-H]])ctx.lineTo(z.c[0]+z.d[0]*u+e[0]*v,z.c[1]+z.d[1]*u+e[1]*v);ctx.fill();}}
  if(s>4&&!b.toile){ctx.fillStyle=TEX.rows;ctx.globalAlpha*=.35;ctx.fill(b.p);ctx.globalAlpha=bldA(b);}
  if(b.rf&&b.rf.pans.length)drawPans(b.rf,bldA(b)); // toit à pans lu dans OSM (roof:shape) : prime sur le dessin SITE.draw.stationRoof
  else if(b.st&&!b.rf&&SITE.draw&&SITE.draw.stationRoof)SITE.draw.stationRoof(ctx,b,API); // ancien dessin de jeu, seulement si OSM ne donne aucune forme
  else{ctx.lineWidth=3.4;ctx.strokeStyle='rgba(255,255,255,.2)';ctx.stroke(b.lit);ctx.strokeStyle='rgba(0,0,0,.24)';ctx.stroke(b.dark);}
  ctx.restore();ctx.strokeStyle='rgba(40,25,20,.6)';lw(.25,.8);ctx.stroke(b.p);
  if((b.abri||b.file)&&!G.roofOff&&!G.hideSt)toitContour(b);
}
// Abri, ou tout toit au-dessus de la file (b.file, gare comprise), effacé au zoom (propriétaire 24/12) : son emprise OSM reste lisible par un contour fin, clair doublé de sombre, qui apparaît à mesure que le toit s'efface ; ni poteau ni voile (absents d'OSM).
// Largeurs et teintes ESTIMÉES. Rien avec « Toits retirés » ou « Masquer la gare » : le joueur a demandé à ne plus voir les toits.
function toitContour(b){const a=1-bldA(b)/(b.canopy?.8:1);if(a<.02)return;const p=pourtour(b,'toit');ctx.globalAlpha=a*.75;ctx.strokeStyle='#33322e';lw(.2,2.4);ctx.stroke(p);
  ctx.strokeStyle='#cfcabb';lw(.09,1.1);ctx.stroke(p);ctx.globalAlpha=bldA(b);}
// Pergola (abri OSM shelter_type=pergola ; propriétaire 24/12 : « avec végétation donc vert ») : un plafond de feuillage, quelles que soient colour et material (la structure) ; une couleur de toit
// OSM (roof:colour, roof:material) prime pour le fond. Teintes, taille des touffes et motif de 8 m ESTIMÉS ; tirage fixe : même dessin à chaque partie. S'efface comme un abri.
const PERGOLA='#56693f';let texPerg=null;
function feuillage(){if(texPerg)return texPerg;const n=256,c=motif('pergola',c=>{c.width=c.height=n;const x=c.getContext('2d');let g=71;const al=(a,b)=>a+(b-a)*((g=g*16807%2147483647)/2147483647);
    for(const [col,nb,r0,r1] of [['rgba(38,52,28,.32)',150,5,11],['rgba(104,126,72,.55)',210,3.5,8],['rgba(142,158,100,.45)',130,2,4.5]])for(let i=0;i<nb;i++){const u=al(0,n),v=al(0,n),r=al(r0,r1),e=al(.5,.9),t=al(0,3);x.fillStyle=col;
      for(const ox of [-n,0,n])for(const oz of [-n,0,n]){x.beginPath();x.ellipse(u+ox,v+oz,r,r*e,t,0,7);x.fill();}}});
  texPerg=ctx.createPattern(c,'repeat');texPerg.setTransform(new DOMMatrix().scale(8/n));return texPerg;}
function drawPergola(b,s){ctx.globalAlpha=bldA(b);ctx.fillStyle=b.rc||PERGOLA;ctx.fill(b.p);if(s>2){ctx.fillStyle=feuillage();ctx.fill(b.p);}
  ctx.strokeStyle='rgba(30,40,24,.6)';lw(.2,.8);ctx.stroke(b.p);if(!G.roofOff&&!G.hideSt)toitContour(b);}
