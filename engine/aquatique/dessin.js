'use strict';
/* ══════════ DESSIN VU DU CIEL : canal, tapis et planches des montées, descentes, bateaux, gerbes (docs/ref/aquatique.md) ══════════
   Aucun support, toit ni décor : la voie d'eau seule, et son ombre quand elle est en hauteur. Teintes sourdes, largeurs ESTIMÉES. */
const JOINT=2; // m (ESTIMÉ)
const TRONCONS=(()=>{const out=[],W=EAU.channel,pas=.5;
  const bords=[0,L];for(const q of SECT){bords.push(q.s0,q.s1);}for(const q of ROUES)bords.push(q[0],q[1]);for(const d of DROPS)bords.push((d.s1+EAU.splash)%L);for(const l of NIV)bords.push(clamp(l[0],0,L),clamp(l[1],0,L));
  if(BASSIN)bords.push(...BASSIN.bornes);
  if(ATL)bords.push(ATL.coupe); // jonction des deux tapis de la gare
  bords.sort((a,b)=>a-b);
  for(let i=0;i<bords.length-1;i++){const a=bords[i],b=bords[i+1];if(b-a<.01)continue;
    const n=Math.max(1,Math.ceil((b-a)/5));
    for(let j=0;j<n;j++){const s0=a+(b-a)*j/n,s1=a+(b-a)*(j+1)/n,m=Math.max(1,Math.ceil((s1-s0)/pas)),P=[],f=mkF();
      let h=-1e9,hm=0,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
      for(let k=0;k<=m+1;k++){const s=k>m?s1+.12:s0+(s1-s0)*k/m;frameAt(s,f); // dépassement de 12 cm : pas de fil entre deux tronçons
       const l=Math.hypot(f.R.x,f.R.z)||1;
        P.push({s,x:f.p.x,z:f.p.z,h:f.p.y,rx:f.R.x/l,rz:f.R.z/l});h=Math.max(h,f.p.y);hm+=f.p.y/(m+1);
        x0=Math.min(x0,f.p.x-W);x1=Math.max(x1,f.p.x+W);z0=Math.min(z0,f.p.z-W);z1=Math.max(z1,f.p.z+W);}
      const mid=(s0+s1)/2,q=secAt(mid),gerb=!q&&DROPS.some(d=>dans(mid,d.s1,(d.s1+EAU.splash)%L));
      out.push({s0,s1,P,h,hm,roues:ROUES.some(q=>mid>q[0]&&mid<q[1]),r:rangEau(mid),x0,x1,z0,z1,t:q?q.t:gerb?'splash':'canal',k:q?LIFTS.indexOf(q):-1,belt:q&&q.belt||'tapis',bassin:!q&&!gerb&&!!BASSIN&&BASSIN.libre(mid)});}}
  // canal qui sort d'un bassin ou y entre : prolongé de JOINT m dans le bassin (joint, tracé P compris), le contour du bassin étant rarement d'équerre avec la voie
  if(BASSIN)for(const o of out){if(o.bassin||BASSIN.libre((o.s0+o.s1)/2))continue;const pt=s=>{const f=frameAt((s+L)%L,mkF()),l=Math.hypot(f.R.x,f.R.z)||1;return {s,x:f.p.x,z:f.p.z,h:f.p.y,rx:f.R.x/l,rz:f.R.z/l};},a=BASSIN.joints.some(s=>Math.abs(s-o.s0)<.01),b=BASSIN.joints.some(s=>Math.abs(s-o.s1)<.01);
    if(a||b)o.joint=(a?[pt(o.s0-JOINT),pt(o.s0-JOINT/2)]:[]).concat(o.P,b?[pt(o.s1+JOINT/2),pt(o.s1+JOINT)]:[]);}
  return out;})();
let HORS_B=null;const horsBassin=()=>{if(!HORS_B){HORS_B=new Path2D;HORS_B.rect(-5e3,-5e3,1e4,1e4);for(const P of BASSIN.B)HORS_B.addPath(mkPath(P,true));}return HORS_B;};
/* Supports d'un canal en hauteur (propriétaire 23/12) : une traverse et deux poteaux tous les SUP_PAS m, dès SUP_H m au-dessus du sol ; aucun dans la gare, sur un canal plus bas ni sur un chemin.
   Vu du ciel : les bouts de la traverse dépassent du canal ; l'ombre de chaque poteau relie son pied à l'ombre du canal. Pas, hauteur et tailles ESTIMÉS (OSM ne les donne pas). */
const SUP_PAS=4,SUP_H=1,SUPPORTS=SITE.supports===false?[]:(()=>{const out=[],f=mkF(),e=EAU.channel/2+.45,ch=(OSM.feats||[]).filter(q=>/^highway=/.test(q.k)&&!q.c&&!q.br&&!(rangOf(lvOf(q))>0)).map(q=>q.p).concat(SITE.exit&&SITE.exit.path?[SITE.exit.path]:[],...((SITE.queue||{}).ways||[]));
  const libre=(x,z,h,s)=>{for(let i=0;i<N;i++){const q=TR[i].p,d=aval(s,i*DS);if(q.y<h-SUP_H&&Math.min(d,L-d)>EAU.channel*2&&Math.hypot(q.x-x,q.z-z)<EAU.channel/2+.5)return false;}return !ch.some(P=>dPl(x,z,P)<1.1);};
  for(let s=SUP_PAS/2;s<L;s+=SUP_PAS){frameAt(s,f);const h=f.p.y;if(h<SUP_H||(secAt(s)||{}).t==='station')continue;const l=Math.hypot(f.R.x,f.R.z)||1,rx=f.R.x/l,rz=f.R.z/l,x=f.p.x,z=f.p.z;
    const P=[-1,1].map(c=>[x+rx*e*c,z+rz*e*c]);if(P.every(q=>libre(q[0],q[1],h,s)))out.push({s,x,z,rx,rz,h,e,P});}
  return out;})();
for(const o of TRONCONS)o.sup=SUPPORTS.filter(q=>q.s>=o.s0&&q.s<o.s1);
const axe=(P,d=0)=>{ctx.beginPath();P.forEach((p,i)=>i?ctx.lineTo(p.x+p.rx*d,p.z+p.rz*d):ctx.moveTo(p.x+p.rx*d,p.z+p.rz*d));};
const trait=(P,w,c,d)=>{axe(P,d);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();};
// traverses du tapis ou planches : positions fixes dans le repère de la bande qui avance (phase)
function travers(o,pas,phase,fn){const f=mkF();for(let s=Math.ceil((o.s0-phase)/pas)*pas+phase;s<o.s1;s+=pas){frameAt(s,f);const l=Math.hypot(f.R.x,f.R.z)||1;fn(f.p.x,f.p.z,f.R.x/l,f.R.z/l);}}
function barre(x,z,rx,rz,demi,ep,c){ctx.strokeStyle=c;ctx.lineWidth=ep;ctx.beginPath();ctx.moveTo(x-rx*demi,z-rz*demi);ctx.lineTo(x+rx*demi,z+rz*demi);ctx.stroke();}
/* Roues de friction d'un frein, d'un lift ou de la gare (q : tronçon entier, phase : mètres parcourus ; propriétaire 24/12, La Revanche des Pirates : « roue de friction avec axe perpendiculaire au parcours ») : une rangée au milieu du canal, chaque roue dans le
   sens de la marche sur un axe en travers, tenu par un palier de chaque côté. Diamètre, largeur, écartement et teintes ESTIMÉS (OSM ne les donne pas). */
const ROUE={d:.75,l:.42,pas:2.4}; // écartées à la demande du propriétaire (29/12) ; valeurs ESTIMÉES
function dessinRoues(o,q,phase){const W=EAU.channel,f=mkF(),n=Math.max(1,Math.floor((aval(q.s0,q.s1)-ROUE.d)/ROUE.pas)+1),u0=(aval(q.s0,q.s1)-(n-1)*ROUE.pas)/2;
  for(let i=0;i<n;i++){const s=(q.s0+u0+i*ROUE.pas)%L;if(s<o.s0||s>=o.s1)continue;frameAt(s,f);const m=ROUE.d/2,l=ROUE.l/2;
    ctx.save();ctx.translate(f.p.x,f.p.z);ctx.rotate(Math.atan2(f.T.z,f.T.x)); // x : sens de la marche ; y : en travers
    ctx.fillStyle='#2f3233';ctx.fillRect(-.09,-W/2,.18,W);ctx.fillStyle='#9da19f';ctx.fillRect(-.05,-W/2,.08,W); // axe
    for(const c of [-1,1]){ctx.fillStyle='#5d6163';ctx.fillRect(-.2,c*(W/2-.13)-.13,.4,.26);} // paliers
    ctx.fillStyle='rgba(12,24,28,.35)';ctx.fillRect(-m+.08,-l+.08,ROUE.d,ROUE.l);
    ctx.beginPath();ctx.roundRect(-m,-l,ROUE.d,ROUE.l,.09);ctx.fillStyle='#232526';ctx.fill();ctx.fillStyle='rgba(150,154,152,.28)';ctx.fillRect(-m*.45,-l,m*.9,ROUE.l); // bandage, dessus éclairé
    ctx.strokeStyle='rgba(176,180,176,.5)';ctx.lineWidth=.035;ctx.beginPath();for(let a=(phase/m)%(Math.PI/4)-Math.PI/2;a<Math.PI/2;a+=Math.PI/4){const x=Math.sin(a)*m*.96;ctx.moveTo(x,-l);ctx.lineTo(x,l);}ctx.stroke(); // sculptures : avancent avec la rotation
    ctx.restore();}}
// entraînement d'un lift, de la gare ou d'un frein : roues de friction, tapis en caoutchouc noir et ses jointures, ou planches de bois ; phase : mètres parcourus ; q : tronçon entier
function bande(o,type,phase,q){const W=EAU.channel;
  if(type==='roues'){if(o.t==='lift')trait(o.P,W,'#4b4a46');dessinRoues(o,q,phase);return;} // montée : fond sec ; ailleurs, au-dessus de l'eau
  if(type==='planches'){trait(o.P,W,'#2b2a27');travers(o,.55,phase,(x,z,rx,rz)=>{barre(x,z,rx,rz,W*.4,.34,'#7d6248');barre(x,z,rx,rz,W*.4,.07,'#9a7d5e');});for(const c of [-1,1])trait(o.P,.1,'#55565a',c*W*.43);return;}
  trait(o.P,W,'#46484a');trait(o.P,W*.72,'#1d1e1f');travers(o,1.1,phase,(x,z,rx,rz)=>barre(x,z,rx,rz,W*.36,.09,'#3b3d3e'));for(const c of [-1,1])trait(o.P,.06,'rgba(200,198,188,.35)',c*W*.38);}
function dessinCanal(o){if(o.bassin)return; // eau et murs du bassin (bassin.js)
  const W=EAU.channel,gare=o.t==='station'&&/^(tapis|planches)$/.test(typeGare()),lift=o.t==='lift'||gare,kf=o.t==='frein'?FREINS.findIndex(f=>dans((o.s0+o.s1)/2,f.s0,f.s1)):-1,phG=ATL&&surAval({s:(o.s0+o.s1)/2})?tapisGare2:tapisGare; // gare des bûches : tapis roulant noir (propriétaire 23/12) ; bouées et grandes barques : roues (typeGare)
  ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';if(BASSIN&&JETEES.length&&JETEES.some(P=>P.some(q=>q[0]>o.x0-2&&q[0]<o.x1+2&&q[1]>o.z0-2&&q[1]<o.z1+2)))ctx.clip(horsJetees(),'evenodd');
  for(const q of o.sup){barre(q.x,q.z,q.rx,q.rz,q.e+.2,.42,'#4d4a44');barre(q.x,q.z,q.rx,q.rz,q.e+.14,.26,'#8a857a');} // traverses des supports
  const mur=EAU.shape==='bouee'?'#a19d91':'#8c8779',plein=lift||o.t==='drop'||kf>=0&&/^(tapis|planches)$/.test(typeFrein(kf)),P=!plein&&o.joint||o.P,murets=f=>{if(P!==o.P){ctx.save();ctx.clip(horsBassin(),'evenodd');f();ctx.restore();}else f();}; // aucun muret dans un bassin
  if(plein)trait(o.P,W+.5,lift?'#6c675c':mur);else murets(()=>{for(const c of [-1,1])trait(P,.3,mur,c*(W/2+.1));}); // murets de la goulotte ; de l'eau : les deux bords seulement, sinon un fil gris apparaît entre deux tronçons
  if(lift){
    if(gare)bande(o,typeGare(),phG);else bande(o,o.belt,tapis[o.k],LIFTS[o.k]);
    if(gare&&ATL&&Math.abs(o.s0-ATL.coupe)<.01){const p=o.P[0];barre(p.x,p.z,p.rx,p.rz,W*.47,.22,'#8f938f');} // plaque de jonction
  }else if(kf>=0&&/^(tapis|planches)$/.test(typeFrein(kf)))bande(o,typeFrein(kf),rouesFr[kf]);
  else if(o.t==='drop'&&o.roues){trait(o.P,W,'#4b4a46'); // descente sur roues (OSM wheeled) : fond sec, traverses et deux rails ; écartement et pas ESTIMÉS
    travers(o,1.2,0,(x,z,rx,rz)=>barre(x,z,rx,rz,W*.38,.2,'#6e6a62'));
    for(const c of [-1,1]){trait(o.P,.17,'#2c2c2b',c*W*.28);trait(o.P,.08,'#a9adae',c*W*.28);}
  }else if(o.t==='drop'){trait(o.P,W,TEX.water);trait(o.P,W,'rgba(236,242,242,.2)');trait(o.P,W*.62,'rgba(236,242,242,.16)'); // même eau, blanchie par la vitesse (voile ESTIMÉ)
    ctx.setLineDash([1.4,1.1]);ctx.lineDashOffset=-(courant*4)%2.5-o.s0%2.5;
    for(const c of [-.26,0,.24])trait(o.P,.08,'rgba(230,238,238,.6)',c*W);ctx.setLineDash([]);
  }else{trait(P,W,TEX.water);if(EAU.shape==='bouee')trait(P,W,'rgba(74,132,124,.2)'); // voile sur tout le tronçon, débord compris : sinon une bande sombre au raccord
    // même eau que les plans d'eau (propriétaire 24/12)
    ctx.setLineDash([.7,2.3]);ctx.lineDashOffset=-((courant+o.s0)%3);
    if(EAU.shape!=='bouee')for(const c of [-.22,.27])trait(o.P,.07,'rgba(196,214,214,.42)',c*W);ctx.setLineDash([]);if(EAU.shape==='bouee')vagues(o);poutreGuide(o);
    if(kf>=0&&typeFrein(kf)==='roues')dessinRoues(o,FREINS[kf],rouesFr[kf]);else if(o.t==='station'&&typeGare()==='roues')dessinRoues(o,STATION,phG);
    else if(o.t==='frein'){for(const c of [-1,1]){trait(o.P,.2,'#3b3d3e',c*W*.43);trait(o.P,.07,'#8d8f8c',c*W*.43);} // ligne de frein : garnitures le long des murets, butée au bout (formes ESTIMÉES)
      const f=FREINS.find(f=>dans((o.s0+o.s1)/2,f.s0,f.s1)),k=FREINS.indexOf(f);if(f&&f.hp>=o.s0&&f.hp<o.s1){const g=frameAt((f.hp+.2)%L,mkF()),l=Math.hypot(g.R.x,g.R.z)||1;barre(g.p.x,g.p.z,g.R.x/l,g.R.z/l,W*.42,.2,freinLache(k)?'#59786a':'#8e4a3a');}}
    if(o.t==='splash'){ // écume du bassin de réception, plus dense au pied de la descente
      const d=DROPS.find(d=>dans((o.s0+o.s1)/2,d.s1,(d.s1+EAU.splash)%L)),f=mkF();
      for(let s=o.s0;s<o.s1;s+=.45){const k=1-aval(d.s1,s)/EAU.splash;frameAt(s,f);
        const u=Math.sin(s*37.7+courant*.9)*W*.36;ctx.fillStyle=`rgba(226,234,232,${.45*Math.max(0,k)})`;ctx.beginPath();ctx.arc(f.p.x+f.R.x*u,f.p.z+f.R.z*u,.16+.22*k,0,7);ctx.fill();}}}
  murets(()=>{for(const c of [-1,1])trait(P,EAU.shape==='bouee'?.16:.1,EAU.shape==='bouee'?'#c6c1b3':'#b4ae9c',c*(W/2+.2));}); // arête claire des murets
  ctx.restore();}
// modèles de coque des bûches (SITE.water.boat.look, éditeur « Bateaux ») ; repère du bateau : x vers l'avant, mètres. menhir : pierre claire couchée sur un radeau de rondins, d'après une photo du propriétaire (23/12)
const COQUES={menhir:function(ctx,b){
  const l=b.len/2,w=b.width/2,rond=(x0,x1,y)=>{ctx.beginPath();ctx.ellipse((x0+x1)/2,0,(x1-x0)/2,y,0,0,7);};
  ctx.fillStyle='#5f412c';ctx.fillRect(-l,-w*.82,l*1.78,w*1.64); // radeau
  ctx.strokeStyle='#3d291b';ctx.lineWidth=.05;ctx.beginPath();for(const y of [-.5,0,.5]){ctx.moveTo(-l,y*w);ctx.lineTo(l*.78,y*w);}ctx.stroke();
  ctx.fillStyle='#74513a';for(const x of [-l,l*.68])ctx.fillRect(x,-w*.95,.17,w*1.9); // rondins en travers
  ctx.beginPath();ctx.moveTo(l,0);ctx.bezierCurveTo(l*.86,-w*.5,l*.5,-w,-l*.1,-w);ctx.bezierCurveTo(-l*.6,-w,-l*.92,-w*.85,-l*.92,0); // coque
  ctx.bezierCurveTo(-l*.92,w*.85,-l*.6,w,-l*.1,w);ctx.bezierCurveTo(l*.5,w,l*.86,w*.5,l,0);ctx.closePath();
  ctx.fillStyle='#aea697';ctx.fill();ctx.strokeStyle='#6f685b';ctx.lineWidth=.07;ctx.stroke();
  ctx.fillStyle='rgba(120,110,94,.45)';for(let i=0;i<14;i++){const a=i*2.4,r=.86;ctx.beginPath();ctx.arc(Math.cos(a)*l*.8*r-.05*l,Math.sin(a)*w*r,.04+.03*(i%3),0,7);ctx.fill();} // pierre usée
  ctx.strokeStyle='#7f6f52';ctx.lineWidth=.09;for(const x of [.66,.74,-.84]){const y=w*(x>0?.62:.55);ctx.beginPath();ctx.moveTo(l*x-.05,-y);ctx.quadraticCurveTo(l*x+.1,0,l*x-.05,y);ctx.stroke();} // cordages
  rond(-l*.8,l*.6,w*.68);ctx.fillStyle='#38332c';ctx.fill();ctx.strokeStyle='#857e70';ctx.lineWidth=.06;ctx.stroke(); // intérieur
  ctx.fillStyle='#7f868c';for(const x of b.separations)ctx.fillRect(x-.07,-w*.62,.14,w*1.24); // séparation grise entre deux rangs
  ctx.strokeStyle='#5d6873';ctx.lineWidth=.14;ctx.lineCap='round';ctx.beginPath();ctx.ellipse(-l*.1,0,l*.68,w*.66,0,-.75,.75);ctx.stroke(); // boudin avant
  ctx.beginPath();ctx.ellipse(-l*.1,0,l*.68,w*.66,0,Math.PI-.6,Math.PI+.6);ctx.stroke(); // dossier arrière
},
// large : grande barque à rangées de front (shoot-the-chutes), d'après une photo du propriétaire (24/12, La Revanche des Pirates) : coque évasée à l'avant, plat-bord clair, une banquette par rangée ; couleur : boat.col
large(ctx,b){const l=b.len/2,w=b.width/2,n=Math.ceil(b.seats/b.cols),bord=(a,c,e)=>{ctx.beginPath();ctx.moveTo(-l+e,-c*.94);ctx.lineTo(l*.45,-c);ctx.bezierCurveTo(l*.8-e*.5,-c,l-e,-c*.72,l-e,0);ctx.bezierCurveTo(l-e,c*.72,l*.8-e*.5,c,l*.45,c);ctx.lineTo(-l+e,c*.94);ctx.closePath();ctx.fillStyle=a;ctx.fill();};
  bord(b.col||'#b5532e',w,0);ctx.strokeStyle='rgba(40,20,12,.6)';ctx.lineWidth=.06;ctx.stroke();bord('rgba(255,226,196,.28)',w*.93,.09);bord(b.col||'#b5532e',w*.86,.18); // plat-bord éclairé
  ctx.strokeStyle='rgba(50,24,14,.35)';ctx.lineWidth=.05;ctx.beginPath();for(const y of [-.45,0,.45]){ctx.moveTo(l*.62,y*w);ctx.lineTo(l*(.94-Math.abs(y)*.16),y*w*.8);}ctx.stroke(); // bordés de l'étrave
  const x1=b.siege(0)[0]+.42,x0=b.siege((n-1)*b.cols)[0]-.42;ctx.beginPath();ctx.roundRect(x0,-w*.8,x1-x0,w*1.6,.1);ctx.fillStyle='#3a3029';ctx.fill(); // fond
  for(let r=0;r<n;r++){const x=b.siege(r*b.cols)[0];ctx.fillStyle='#8a4a2c';ctx.fillRect(x-.3,-w*.78,.42,w*1.56);ctx.fillStyle='#5d3320';ctx.fillRect(x-.38,-w*.78,.1,w*1.56);ctx.fillStyle='rgba(208,205,196,.7)';ctx.fillRect(x+.3,-w*.74,.05,w*1.48);} // banquettes, dossiers, mains courantes
},
// tronc : gros tronc d'arbre couché et creusé (bûche classique) : écorce, bouts sciés à cernes, creux avec un dossier par place ; formes et teintes ESTIMÉES (aucune photo)
tronc(ctx,b){const l=b.len/2,w=b.width/2,dos=(b.len*.72)/b.seats;
  ctx.fillStyle='#5a4330';ctx.beginPath();ctx.moveTo(-l+.12,-w*.94);for(let i=1;i<=12;i++){const x=-l+.12+(2*l-.3)*i/12;ctx.lineTo(x,-w*(.94+.05*Math.sin(i*2.3)));} // écorce : bord irrégulier
  ctx.quadraticCurveTo(l+.02,0,l-.18,w*.94);for(let i=12;i>=0;i--){const x=-l+.12+(2*l-.3)*i/12;ctx.lineTo(x,w*(.94+.05*Math.sin(i*1.9+1)));}ctx.closePath();ctx.fill();ctx.strokeStyle='#33241a';ctx.lineWidth=.06;ctx.stroke();
  ctx.strokeStyle='rgba(40,28,19,.55)';ctx.lineWidth=.035;ctx.beginPath();for(const e of [-1,1])for(let i=0;i<9;i++){const x=-l*.86+i*l*.19,y=e*w*(.78+.1*(i%2));ctx.moveTo(x,y);ctx.lineTo(x+l*.15,y+e*.02);}ctx.stroke(); // sillons de l'écorce
  for(const [x,e] of [[l*.86,1],[-l*.93,-1]]){ctx.fillStyle='#b08d61';ctx.beginPath();ctx.ellipse(x,0,.13,w*.74,0,0,7);ctx.fill();ctx.strokeStyle='#8a6a45';ctx.lineWidth=.03;for(const k of [.72,.42]){ctx.beginPath();ctx.ellipse(x,0,.13*k,w*.74*k,0,0,7);ctx.stroke();}} // bouts sciés
  ctx.beginPath();ctx.roundRect(-l*.82,-w*.62,l*1.58,w*1.24,.26);ctx.fillStyle='#a07d55';ctx.fill();ctx.beginPath();ctx.roundRect(-l*.82+.09,-w*.62+.09,l*1.58-.18,w*1.24-.18,.2);ctx.fillStyle='#352a20';ctx.fill(); // lèvre de bois clair, creux
  ctx.fillStyle='#6d5238';if(b.separations.length)for(const x of b.separations)ctx.fillRect(x-.07,-w*.5,.14,w);else for(let i=0;i<b.seats;i++)ctx.fillRect(b.siege(i)[0]-dos*.42,-w*.5,.1,w); // dossiers
}};
function coque(o,part){
  const c=(o.s-EAU.len/2+L)%L,l=EAU.len/2,w=EAU.width/2,at=o.at?poseAtelier(o):null,f=at||poseBateau(o);
  ctx.save();ctx.translate(f.x,f.z);if(EAU.shape==='bouee'&&!at&&!part){const q=secAt(c);ctx.save();ctx.rotate(f.a);remousBouee(o,q&&q.t==='lift');ctx.restore();}ctx.rotate(f.a+(at||part?0:o.ang));;if(part){ctx.beginPath();ctx.rect(part[0],-9,part[1]-part[0],18);ctx.clip();if(!at)ctx.rotate(o.ang);}ctx.lineWidth=.08;
  if(EAU.shape==='bouee')dessinBouee(o,f.a+(at?0:o.ang)); // bouee.js
  else if(EAU.look!=='barque'&&(COQUES[EAU.look]||SITE.draw&&SITE.draw.bateau))(COQUES[EAU.look]||SITE.draw.bateau)(ctx,{len:EAU.len,width:EAU.width,seats:EAU.seats,cols:EAU.cols,col:EAU.col,siege:siegeLocal,separations:RANGS?RANGS.sep:[]}); // coque propre au jeu, dans le repère du bateau (x vers l'avant)
  else{ // barque allongée : étrave arrondie, intérieur creux, un banc par place
    const forme=(a,b)=>{ctx.beginPath();ctx.moveTo(-a,-b);ctx.lineTo(a*.55,-b);ctx.quadraticCurveTo(a,-b*.75,a,0);ctx.quadraticCurveTo(a,b*.75,a*.55,b);ctx.lineTo(-a,b);ctx.closePath();};
    forme(l,w);ctx.fillStyle='#6b4d36';ctx.fill();ctx.strokeStyle='#3d2b1d';ctx.stroke();forme(l*.82,w*.66);ctx.fillStyle='#3b3128';ctx.fill();
    const n=EAU.seats,pas=l*1.45/n;if(RANGS){ctx.fillStyle='#80858a';for(const x of RANGS.sep)ctx.fillRect(x-.06,-w*.62,.12,w*1.24);} // séparation grise entre deux rangs
    else for(let i=0;i<n;i++){ctx.fillStyle='#8c6e50';ctx.fillRect(-l*.74+i*pas,-w*.62,pas*.34,w*1.24);}}
  if(choisi(o)){ctx.strokeStyle='#e9dfb8';ctx.lineWidth=.12;ctx.beginPath();ctx.ellipse(0,0,l+.15,w+.2,0,0,7);ctx.stroke();} // bateau sélectionné
  if(EAU.shape!=='bouee'&&o.v>.5&&(secAt(c)||{}).t!=='lift'){ctx.strokeStyle=`rgba(214,230,230,${Math.min(.55,o.v*.09)})`;ctx.lineWidth=.14;
    for(const k of [-1,1]){ctx.beginPath();ctx.moveTo(l*.7,k*w);ctx.lineTo(-l-o.v*.25,k*(w+.35));ctx.stroke();}} // sillage
    for(let i=0;i<o.seats.length;i++){const v=o.seats[i];if(!v||!v.on)continue;const [x,y]=siegeLocal(i); // voyageurs assis : épaules et tête
    ctx.fillStyle=PAL[v.ci];ctx.beginPath();ctx.ellipse(x,y,.15,.26,EAU.shape==='bouee'?Math.atan2(y,x):0,0,7);ctx.fill();ctx.fillStyle='#3a2a1e';ctx.beginPath();ctx.arc(x,y,.11,0,7);ctx.fill();}
  ctx.restore();}
/* Tunnels de la voie d'eau (OSM tunnel=*, OSM.tunnels) : couverture de terre enherbée et portails de pierre, au-dessus du canal et des bateaux, effacée au zoom comme les toits. Sous un rocher ou un bâtiment
   d'OSM, la couverture est ce rocher ou ce bâtiment : rien n'est dessiné en plus. */
const dansTunnel=s=>(OSM.tunnels||[]).some(t=>dans(s,t[0],t[1]));
const TUNNELS=(()=>{const f=mkF(),couvre=(OSM.feats||[]).filter(q=>q.c&&/^(natural=(rock|stone)|building(:part)?=)/.test(q.k)).map(q=>q.p),out=[];
  for(const [a,b] of (OSM.tunnels||[])){const l=aval(a,b),n=Math.max(1,Math.ceil(l/.5));let run=null;for(let i=0;i<=n;i++){const s=(a+l*i/n)%L;frameAt(s,f);const m=Math.hypot(f.R.x,f.R.z)||1,p={x:f.p.x,z:f.p.z,rx:f.R.x/m,rz:f.R.z/m,h:f.p.y,s};
    if(couvre.some(P=>pipXZ(P,p.x,p.z))){run=null;continue;}if(!run)out.push(run=[]);run.push(p);}}
  return out.filter(P=>P.length>3).map(P=>({P,W:BASSIN?Math.max(EAU.channel,...P.filter(p=>BASSIN.libre(p.s)).map(p=>2*Math.max(...BASSIN.mur(p.s).map(Math.abs)))):EAU.channel,h:Math.max(...P.map(p=>p.h))+2.6,r:rangEau(P[P.length>>1].s)}));})();
function dessinTunnel(t){const W=t.W,P=t.P; // W : canal, ou bassin plus large
  ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';const n=P.length-1;ctx.globalAlpha=.12+.88*roofA;
  trait(P,W+2.8,'rgba(18,26,14,.55)');trait(P,W+2.5,TEX.dirt);trait(P,W+1.7,TEX.lawn);for(const [c,k] of [['rgba(14,26,10,.34)',1],['rgba(14,26,10,.2)',.62]])for(const e of [-1,1])trait(P,W*.3,c,e*(W/2+.85-W*.15)*k); // talus : flancs à l'ombre
  trait(P,W*.34,'rgba(236,240,206,.2)'); // sommet éclairé
  // portails toujours lisibles, même couverture effacée : ombre de l'ouverture sur le canal, puis tête de pierre
  ctx.globalAlpha=.5+.5*roofA;for(const [p,q] of [[P[0],P[1]],[P[n],P[n-1]]]){const l=Math.hypot(p.x-q.x,p.z-q.z)||1,ox=(p.x-q.x)/l,oz=(p.z-q.z)/l,h=W/2,g=ctx.createLinearGradient(p.x,p.z,p.x+ox*2,p.z+oz*2);g.addColorStop(0,'rgba(8,10,12,.85)');g.addColorStop(1,'rgba(8,10,12,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(p.x+p.rx*h,p.z+p.rz*h);ctx.lineTo(p.x+p.rx*h+ox*2,p.z+p.rz*h+oz*2);ctx.lineTo(p.x-p.rx*h+ox*2,p.z-p.rz*h+oz*2);ctx.lineTo(p.x-p.rx*h,p.z-p.rz*h);ctx.fill();
    barre(p.x,p.z,p.rx,p.rz,W/2+1.25,.75,'#4f4b42');barre(p.x,p.z,p.rx,p.rz,W/2+1.18,.5,'#aaa392');}ctx.restore();}
function dessinGerbes(){for(const g of GERBES){const k=1-g.t/g.vie;ctx.fillStyle=`rgba(232,240,240,${.75*k})`;ctx.beginPath();ctx.arc(g.x,g.z,g.r*(1.4-k*.4),0,7);ctx.fill();}}
// place(s) d'un bateau dans l'ordre vertical : après les tronçons qu'il recouvre (marge 0,6 m à chaque bout) ; à cheval sur deux rangs (layer OSM) : entier au rang le plus bas,
// puis la seule partie posée sur le canal de rang supérieur redessinée à ce rang (part [u0, u1], m depuis son centre), comme les wagons
const places=o=>{if(o.at)return [{h:ATL.h+.03+(o.at.e==='stock'?Math.max(0,Math.floor(o.at.k/ATL.cols))*.01:.1),r:rangEau(ATL.sc)}];
  const a=(o.s-EAU.len-.6+L)%L,l=EAU.len+1.2,M=new Map;
  for(const t of TRONCONS){const d=aval(a,t.s0);if(!(d<l||aval(t.s0,a)<t.s1-t.s0))continue;const u0=d<l?d-l/2:-9,u1=aval(a,t.s1)<l?aval(a,t.s1)-l/2:9,m=M.get(t.r);
    if(m){m.h=Math.max(m.h,t.h+.1);m.part=[Math.min(m.part[0],u0),Math.max(m.part[1],u1)];}else M.set(t.r,{h:t.h+.1,r:t.r,part:[u0,u1]});}
  const P=[...M.values()].sort((x,y)=>x.r-y.r);if(P.length)delete P[0].part;return P.length?P:[{h:-1e9,r:0}];};
// points de la voie d'eau (tous les 0,5 m) : ce qui la croise prend place au-dessus ou au-dessous selon les niveaux OSM (ordre vertical commun, docs/ref/decor.md)
const surEau=(on,fn)=>{for(let i=0;i<N;i++){const q=TR[i].p;if(on(q.x,q.z))fn(i*DS);}};
extension({nom:'aquatique',
  couvreVoie(pts){let c=false;surEau((x,z)=>pipXZ(pts,x,z),s=>{if(nivEau(s)<=0)c=true;});return c;}, // bâtiment au-dessus du parcours (canal au sol ou en tunnel) : toit effacé au zoom (propriétaire 23/12, première descente de Menhir Express)
  rangMinSous(pts,ferme,d){let m=null;surEau((x,z)=>ferme?pipXZ(pts,x,z):dPl(x,z,pts)<d+EAU.channel/2,s=>{const r=rangEau(s);if(m==null||r<m)m=r;});return m;},
  niveauxVoie:()=>[...new Set(TRONCONS.map(o=>o.r))],
  niveauxA(x,z,d){const S=new Set;surEau((a,b)=>Math.hypot(a-x,b-z)<d+EAU.channel/2,s=>S.add(rangEau(s)));return [...S];},
  rangMaxA(x,z,d){let m=null;surEau((a,b)=>Math.hypot(a-x,b-z)<d+EAU.channel/2,s=>{const r=rangEau(s);if(!nivOff(r)&&(m==null||r>m))m=r;});return m;},
  hauteurRocher(P){let ty=-1,tu=-1,to=1e9,rk=0;for(let i=0;i<N;i++){const q=TR[i].p;if(!pipXZ(P,q.x,q.z))continue;ty=Math.max(ty,q.y);if(dansTunnel(i*DS)){tu=Math.max(tu,q.y);rk=Math.max(rk,rangEau(i*DS));}else to=Math.min(to,q.y);}return {ty,tu,to:tu>=0?1e9:to,rk};}, // rocher traversé en tunnel : il recouvre le canal et ses entrées
  niveauVoieSous(pts){const c=new Map;surEau((x,z)=>pipXZ(pts,x,z),s=>{const v=nivEau(s);c.set(v,(c.get(v)||0)+1);});return c.size?[...c].sort((a,b)=>b[1]-a[1])[0][0]:null;}, // niveau dominant
  dessin(e,D){if(e!=='ombres')return;ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';ctx.lineWidth=EAU.channel+.5;
    ctx.beginPath();let suite=false; // un seul tracé : aucun recouvrement d'ombres entre tronçons
    for(const o of TRONCONS){if(o.hm<=.3){suite=false;continue;}for(const p of o.P){const x=p.x+p.h*SHX,z=p.z+p.h*SHZ;suite?ctx.lineTo(x,z):ctx.moveTo(x,z);suite=true;}}
    ctx.stroke();ctx.lineWidth=.36;ctx.beginPath();for(const q of SUPPORTS)for(const [x,z] of q.P){ctx.moveTo(x,z);ctx.lineTo(x+q.h*SHX,z+q.h*SHZ);}ctx.stroke(); // poteaux : du pied à l'ombre du canal
    ctx.restore();},
  objets(items,dt,vis){
    for(const o of TRONCONS)if(vis(o.x0,o.x1,o.z0,o.z1))items.push({h:o.h,r:o.r,eau:o});
    // un bateau se dessine après tous les tronçons qu'il recouvre
    for(const o of bateaux)for(const q of places(o))items.push(Object.assign(q,{bateau:o}));
    for(const t of TUNNELS)items.push({h:t.h,r:t.r,tunEau:t});
    if(GERBES.length)items.push({h:GERBES.reduce((m,g)=>Math.max(m,g.h),-1e9)+1,r:GERBES.reduce((m,g)=>Math.max(m,g.rg||0),0),gerbes:true});},
  dessinObjet(o){if(o.eau){dessinCanal(o.eau);return true;}if(o.bateau){coque(o.bateau,o.part);return true;}if(o.tunEau){dessinTunnel(o.tunEau);return true;}if(o.gerbes){dessinGerbes();return true;}}});
