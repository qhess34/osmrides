'use strict';
/* Fontaines OSM (propriétaire 31/12 : « importer les fontaines » ; docs/ref/decor.md « Fontaines ») : objets `amenity=fountain` d'OSM.feats, nœud (un point) ou contour fermé.
   - contour OSM : bassin à son emprise ; nœud : bassin rond, `diameter` (sinon `width`) d'OSM, sinon FONT_R ESTIMÉ, réduit pour ne mordre ni bâtiment, ni eau, ni allée, ni voie ;
   - dans un plan d'eau OSM ou sur sa rive (RIVE) : le jet seul, aucun bassin inventé ;
   - `fountain=splash_pad|nozzle` : jets sortant du sol, sans bassin ; points d'eau (FONT_PETITES) : petite vasque sans jet ;
   - une fontaine en nœud dans le contour d'une autre fontaine donne le jet de celle-ci.
   OSM ne dit rien de l'eau : nombre de jets, écume, gouttes et ondes ESTIMÉS. `height` OSM = hauteur du jet, sinon ESTIMÉE. Animation d'après `clock` seul : même image à la même heure.
   Chargé avant chemins.js (les visiteurs contournent les bassins des zones piétonnes) et decor-chemins.js (aucun arbre de bois dedans). */
const FONT_R=2,FONT_RMIN=.5,FONT_H=1.5,FONT_HL=3,MARGELLE=.35,MARG_H=.4,RIVE=.8; // m, ESTIMÉS : rayon d'un bassin en nœud, rayon minimal, jet d'un bassin, jet dans un plan d'eau, largeur et hauteur de la margelle, rive dessinée d'un plan d'eau
const FONT_JETS_SOL=/^(splash_pad|nozzle)$/,FONT_PETITES=/^(drinking|bubbler|stone_block|nasone|toret|wallace|roman_wolf)$/;
const estFontaine=f=>f.k==='amenity=fountain'&&(f.p.length===1||!!f.c&&f.p.length>3);
const FONTAINES=(()=>{const F=OSM.feats.filter(estFontaine);if(!F.length)return [];
  const ferme=f=>f.c&&f.p.length>3,EAU=OSM.feats.filter(f=>ferme(f)&&/^(natural=water|landuse=reservoir|waterway=|water=)/.test(f.k)),BAS=F.filter(ferme),
    dans=(f,x,z)=>pipXZ(f.p,x,z)&&!(f.h||[]).some(H=>pipXZ(H,x,z)),bord=(f,x,z)=>Math.min(...[f.p].concat(f.h||[]).map(P=>procheSeg(P,x,z)));
  // ce que le bassin estimé d'un nœud ne doit pas mordre : [tracé, demi-largeur]
  const GENE=EAU.map(f=>[f.p,RIVE]).concat(BLDP.map(P=>[P,0]),OSM.feats.filter(f=>!f.c&&!f.in&&/^highway=/.test(f.k)).map(f=>[f.p,1.6]),Object.values(OSM.paths||{}).filter(P=>Array.isArray(P)&&P.length>1).map(P=>[P,1.6]),[[(OSM.cps||[]).map(q=>[q[0],q[2]]),1.5]]);
  return F.map(f=>{const type=String(tagOf(f,'fountain')||'').toLowerCase(),nd=f.p.length===1,[x,z]=nd?f.p[0]:centreAire(f.p),sol=FONT_JETS_SOL.test(type),petite=FONT_PETITES.test(type),
      eau=BAS.concat(EAU).find(e=>e!==f&&dans(e,x,z))||EAU.find(e=>e!==f&&bord(e,x,z)<RIVE)||null,o={id:f.id,x,z,eau,sol,petite,est:[]};
    o.rk=Math.max(rangOf(lvOf(f)),eau?rangOf(lvOf(eau)):0);o.m=colOf(tagOf(f,'colour'))||matOf(tagOf(f,'material'))||'#a8a394'; // pierre claire sourde, ESTIMÉE
    o.surf=tagOf(f,'surface');
    if(!eau||!nd&&!EAU.includes(eau)){
      if(nd){const d=numOf(f,'diameter')||numOf(f,'width');let r=d>0?d/2:petite?FONT_RMIN:FONT_R;
        if(!(d>0)){o.est.push('diamètre');for(const [P,l] of GENE)if(P.length>1)r=Math.min(r,procheSeg(P,x,z)-l);r=Math.max(FONT_RMIN,r);}
        o.P=Array.from({length:49},(_,i)=>[x+r*Math.cos(i%48*Math.PI/24),z+r*Math.sin(i%48*Math.PI/24)]);o.H=[];}
      else{o.P=f.p;o.H=f.h||[];}}
    const h=numOf(f,'height');o.h=h>0?h:eau?FONT_HL:FONT_H;if(!(h>0)&&!petite)o.est.push('hauteur du jet');
    // place libre autour du jet : jusqu'à la margelle (plus fine sur une petite vasque), sinon (plan d'eau) libre
    const place=o.P?Math.min(...[o.P].concat(o.H).map(P=>procheSeg(P,x,z))):1e9;o.marg=Math.min(MARGELLE,place*.3);o.lib=place-(sol?0:o.marg);
    const jetsAilleurs=!nd&&F.some(g=>g!==f&&g.p.length===1&&dans(f,...g.p[0])),dedans=nd||dans(f,x,z);
    o.R=Math.min(clamp(o.h*.3,.3,1.4),Math.max(.15,o.lib*.55)); // rayon de la gerbe vue du ciel
    o.jets=petite||jetsAilleurs||!dedans?[]:sol&&o.lib>1?[[x,z]].concat([.6,2.17,3.74,5.31].map(a=>[x+Math.cos(a)*o.lib*.6,z+Math.sin(a)*o.lib*.6])):[[x,z]];
    if(sol)o.R=Math.min(o.R,.35);
    const Q=o.P||[[x-3*o.R,z-3*o.R],[x+3*o.R,z+3*o.R]],X=Q.map(q=>q[0]),Z=Q.map(q=>q[1]);o.bb=[Math.min(...X)-.5,Math.max(...X)+.5,Math.min(...Z)-.5,Math.max(...Z)+.5];
    return o;});
  function procheSeg(P,x,z){let m=1e9;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1e-9),0,1);m=Math.min(m,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z));}return m;}
  function centreAire(P){let A=0,x=0,z=0;const o=P[0];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],k=(a[0]-o[0])*(b[1]-o[1])-(b[0]-o[0])*(a[1]-o[1]);A+=k;x+=(a[0]+b[0]-2*o[0])*k;z+=(a[1]+b[1]-2*o[1])*k;}return A?[o[0]+x/A/3,o[1]+z/A/3]:o;}
})();
const BASSINS=FONTAINES.filter(o=>o.P&&!o.sol); // obstacles : visiteurs des zones piétonnes, arbres des bois
const cheminFont=(P,H)=>{const p=mkPath(P,true);for(const h of H||[])p.addPath(mkPath(h,true));return p;};
function drawFontaine(o){const s=cam.s;
  if(o.P){const p=o.path||(o.path=cheminFont(o.P,o.H));
    if(o.sol){ctx.fillStyle=o.surf?solOf(o.surf)||TEX.asph:'#8b8d8a';ctx.fill(p);ctx.fillStyle='rgba(40,52,58,.18)';ctx.fill(p);} // sol mouillé
    else if((o.bb[1]-o.bb[0])*s<9){ctx.fillStyle=TEX.water;ctx.fill(p);ctx.strokeStyle=o.m;lw(o.marg,.6);ctx.stroke(p);} // de loin : une tache d'eau et son bord
    else{ctx.save();ctx.translate(MARG_H*SHX,MARG_H*SHZ);ctx.fillStyle=`rgba(12,28,14,${.3*(1-wet*.8)})`;ctx.fill(p);ctx.restore();
      ctx.save();ctx.clip(p,'nonzero');ctx.fillStyle=TEX.water;ctx.fill(p);ctx.fillStyle='rgba(150,176,172,.2)';ctx.fill(p); // eau peu profonde : un peu plus claire
      ctx.lineJoin='round';ctx.save();ctx.translate(MARG_H*SHX,MARG_H*SHZ);ctx.strokeStyle='rgba(14,26,30,.35)';ctx.lineWidth=2*o.marg;ctx.stroke(p);ctx.restore(); // ombre de la margelle dans l'eau
      ctx.strokeStyle=o.m;ctx.lineWidth=2*o.marg;ctx.stroke(p);ctx.restore(); // margelle : moitié intérieure du trait, l'emprise OSM est son bord extérieur
      ctx.strokeStyle='rgba(50,46,38,.45)';lw(.05,.5);ctx.stroke(p);}}
  const R=o.R,px=R*s;if(px<1.2||!o.jets.length)return; // de très loin : rien
  const pres=px>=5; // ondes et gouttes : seulement de près
  ctx.save();
  if(pres&&!o.sol){ctx.save();const E=o.eau,c=E?o.eauP||(o.eauP=cheminFont(E.p,E.h)):o.path;if(c)ctx.clip(c); // ondes dans l'eau seulement
    const L=Math.min(R*1.6,o.lib-R);lw(.06,.7);
    for(let k=0;k<3;k++){const u=(k/3+clock*.22)%1;ctx.strokeStyle=`rgba(206,222,222,${.3*(1-u)})`;ctx.beginPath();ctx.arc(o.x,o.z,R+Math.max(0,L)*u,0,2*Math.PI);ctx.stroke();}
    ctx.restore();}
  for(const [x,z] of o.jets){const g=ctx.createRadialGradient(x,z,0,x,z,R);g.addColorStop(0,'rgba(232,238,237,.8)');g.addColorStop(.25,'rgba(220,230,230,.42)');g.addColorStop(1,'rgba(214,226,227,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,z,R,0,2*Math.PI);ctx.fill();
    if(pres)for(let k=0;k<26;k++){const u=(k*.618+clock*.55)%1,a=k*k*1.7+k,d=R*(.12+.95*u),t=Math.max(R*.035,.45/s); // gouttes qui retombent du centre vers le bord
      ctx.fillStyle=`rgba(228,236,236,${(.6*(1-u*u)).toFixed(2)})`;ctx.beginPath();ctx.arc(x+Math.cos(a)*d,z+Math.sin(a)*d,t,0,2*Math.PI);ctx.fill();}}
  ctx.restore();}
