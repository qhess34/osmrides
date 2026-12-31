'use strict';
/* Escaliers d'évacuation des passerelles de SERVICE du circuit (lift, zones de freinage, rails ordinaires ; propriétaire 31/12 : « editer les escaliers […] et choisir le type »).
   Réglages (rien sans réglage : OSM ne donne pas ces escaliers) : SITE.catwalks.stairs = {Lift|B<k> : [{s, type, side}]} et, pour une passerelle de rail, SITE.catwalks.rails[i].stairs.
     s : abscisse d'ORIGINE (PROF : suit un changement des hauteurs), ramenée au bout le plus proche si elle sort de la passerelle ;
     type : 'ladder' échelle à crinoline, 'straight' escalier droit à volées superposées et demi-tours, 'spiral' colimaçon ;
     side : 'left' | 'right' dans le sens de marche (utile si la passerelle est des deux côtés, ou plancher d'un coaster inversé ; sinon le côté de la passerelle).
   Pas dessiné : passerelle absente, au sol (moins de minH), en tunnel ou voie très penchée ; voie en bois : jamais (aucune passerelle, dessin.js catwCalc).
   Toutes les dimensions sont ESTIMÉES (ordres de grandeur d'accès industriels, aucun relevé). Décor seulement : personne ne les emprunte. */
const ESC_TYPES=['ladder','straight','spiral'],
  ESC_ECH={l:.5,cage:.72,max:10,pal:1.9}, // échelle : largeur, saillie de la crinoline, hauteur d'une seule volée ; au-delà, palier intermédiaire (longueur) et seconde échelle décalée (m)
  ESC_COL={r:.95,fut:.1,pas:22.5,h:.2}, // colimaçon : rayon, rayon du fût (m), angle d'une marche (degrés), hauteur d'une marche (m)
  ESC_OMBRE_SV=.6; // ombre d'un ouvrage ajouré, plus claire que celle d'un plancher
/* Géométrie d'un escalier. o = ancre {x, z (axe de la voie), y (plancher), h (hauteur à descendre), ux, uz (sens de l'escalier le long de la voie), nx, nz (vers l'extérieur), d0 (bord du plancher + 10 cm), W} ;
   repère local c(u le long de la voie, v vers l'extérieur). poly : emprise (ombre, tri). */
function escForme(o,type){const t=Object.assign({type},o),W=o.W,c=(u,v)=>[t.x+t.ux*u+t.nx*v,t.z+t.uz*u+t.nz*v],d0=t.d0,arc=(u,v,r,a,b,n)=>Array.from({length:n+1},(_,i)=>{const k=a+(b-a)*i/n;return c(u+r*Math.cos(k),v+r*Math.sin(k));});
  t.c=c;t.lands=[];t.fl=[];
  if(type==='ladder'){const E=ESC_ECH,v0=d0+.02,hl=E.l/2,cage=u=>({m:[c(u-hl,v0+.08),c(u+hl,v0+.08)],barreau:[c(u-hl,v0+.17),c(u+hl,v0+.17)],arc:[c(u-hl,v0+.08)].concat(arc(u,v0+E.cage-hl-.06,hl+.06,Math.PI,0,10),[c(u+hl,v0+.08)])});
    t.seuil=[c(-hl,d0-W/2),c(hl,d0-W/2),c(hl,v0+.08),c(-hl,v0+.08)];t.cages=[cage(0)];
    if(t.h>E.max){t.lands.push([c(-hl-.15,v0),c(E.pal-hl,v0),c(E.pal-hl,v0+E.cage+.12),c(-hl-.15,v0+E.cage+.12)]);t.cages.push(cage(E.pal-2*hl-.15));}
    const u1=t.cages.length>1?E.pal-hl:hl+.06;t.poly=[c(-hl-.06,v0),c(u1,v0),c(u1,v0+E.cage),c(-hl-.06,v0+E.cage)];t.TL=u1;t.TW=E.cage;return t;}
  if(type==='spiral'){const E=ESC_COL,R=E.r,v=d0+R,da=E.pas*Math.PI/180,a0=-Math.PI/2,n=Math.max(1,Math.min(Math.floor((2*Math.PI-Math.PI/2)/da),Math.floor(t.h/E.h)));
    t.o=c(0,v);t.R=R;t.lands=[[c(-.4,d0-W/2),c(.4,d0-W/2)].concat(arc(0,v,R,a0+Math.PI/4,a0+Math.PI/4+.001,1).slice(0,1),[c(0,v)],arc(0,v,R,a0-Math.PI/4,a0-Math.PI/4+.001,1).slice(0,1))]; // palier d'arrivée : quart de cercle raccordé à la passerelle
    t.marches=[];for(let k=0;k<n;k++){const a=a0+Math.PI/4+k*da;t.marches.push({p:[c(0,v)].concat(arc(0,v,R,a,a+da,3)),k:1-k/14});} // dernier tour visible, de plus en plus sombre en descendant
    t.main=arc(0,v,R,a0+Math.PI/4,a0+Math.PI/4+n*da,Math.max(4,2*n));t.poly=arc(0,v,R,0,2*Math.PI*15/16,15);t.TL=R;t.TW=2*R;return t;}
  // droit : volées superposées de 2 m de montée (vues du dessus : les deux dernières), paliers de demi-tour
  t.nf=Math.max(1,Math.ceil(t.h/2));t.run=t.nf>1?3.2:Math.max(1.2,t.h*1.6);t.TL=t.run+(t.nf>1?1.8:.9);t.TW=t.nf>1?2*W+.1:W;
  const v0=d0-.1,v1=d0+t.TW,L0=.9;t.poly=[c(-.2,v0),c(t.TL,v0),c(t.TL,v1),c(-.2,v1)];t.seuil=[c(-.1,d0-W/2),c(L0-.1,d0-W/2),c(L0-.1,d0+.1),c(-.1,d0+.1)]; // palier haut (raccordé à la passerelle par le seuil), volées, palier bas
  for(let k=0;k<Math.min(t.nf,2);k++){const va=d0+k*(W+.1),vb=va+W,tr=[];for(let u=L0;u<=L0+t.run+1e-6;u+=.28)tr.push([...c(u,va),...c(u,vb),(k===0?1-(u-L0)/t.run:(u-L0)/t.run)]);
    t.fl.push({p:[c(L0,va),c(L0+t.run,va),c(L0+t.run,vb),c(L0,vb)],tr});}
  t.lands=t.nf>1?[[c(-.2,v0),c(L0,v0),c(L0,v1),c(-.2,v1)],[c(L0+t.run,d0),c(t.TL,d0),c(t.TL,v1),c(L0+t.run,v1)]]:[[c(-.2,v0),c(L0,v0),c(L0,v1),c(-.2,v1)]];
  return t;}
/* Escaliers réglés et places possibles sur les passerelles calculées par catwCalc. K = {fr (point de la voie), ed (bord du plancher), yp (hauteur du plancher), EL (hauteur minimale), W, FL (plancher pleine largeur), pen (gêne d'un point)}. */
function escCalc(walks,K){const {fr,ed,yp,EL,W,FL,pen}=K,C=SITE.catwalks||{},de=id=>walks.filter(w=>w.ids.includes(id)),
  bon=i=>{const f=fr(i);return yp(f)-ST_Y>=EL&&!inTunS(f.s)&&!envers(i);},
  dans=(w,i)=>{const d=((i-w.i0)%N+N)%N,n=w.i1-w.i0;return d<=n?w.i0+d:d-n<N-d?w.i1:w.i0;}, // point de la voie ramené dans la passerelle
  ancre=(w,i,sd)=>{const f=fr(i),dir=i-w.i0<=w.i1-i?1:-1,y=yp(f),k=j=>((j%N)+N)%N; // l'escalier part vers le milieu de la passerelle ; dessiné juste après le plancher, dont il ouvre le garde-corps
    return {x:f.x,z:f.z,y,h:y-ST_Y,hd:FL?y+.3:Math.max(chunkH[k(i)],chunkH[k(i+dir*4)])-.005,r:chunkR[k(i)],ux:f.tx*dir,uz:f.tz*dir,nx:f.nx*sd,nz:f.nz*sd,d0:ed(f.s)+.1,W,s:f.s,sd};},
  place=(t,i)=>({s:+PROF.inv(t.s).toFixed(2),side:t.sd>0?'right':'left',i,x:t.x+t.nx*(t.d0+.35),z:t.z+t.nz*(t.d0+.35),h:t.h}),
  cote=(W1,v)=>v==='right'?1:v==='left'?-1:W1[0].sd,
  poser=(id,o)=>{const W1=de(id);if(!W1.length)return null;const sd=cote(W1,o.side),w=FL?W1[0]:W1.find(q=>q.sd===sd)||W1[0],i=dans(w,Math.round(PROF.eff(o.s)/DS)),t=escForme(ancre(w,i,FL?sd:w.sd),o.type);t.vu=bon(i);t.i=i;return t;},
  regles=id=>{const L=/^T/.test(id)?((C.rails||[])[+id.slice(1)]||{}).stairs:(C.stairs||{})[id];return Array.isArray(L)?L:[];};
  const ids=[...new Set(walks.flatMap(w=>w.ids))],liste=ids.flatMap(id=>regles(id).map((o,k)=>{const t=poser(id,o);return Object.assign(t,{zone:id,k});}));
  /* Place proposée pour un nouvel escalier : bout de la passerelle le plus dégagé (ni autre voie, ni file, ni gare ; pied du lift resté en hauteur, sinon son sommet), puis le point le plus loin de ceux déjà posés. */
  const proposer=(id,deja)=>{const w=de(id)[0];if(!w)return null;const B=[];for(let i=w.i0;i<=w.i1;i++)if(bon(i))B.push(i);if(!B.length)return null;
    const L=(deja||regles(id)).map(o=>poser(id,o).i);if(L.length)return place(ancre(w,B.reduce((a,b)=>{const d=i=>Math.min(...L.map(j=>Math.abs(j-i)));return d(b)>d(a)?b:a;}),w.sd),0);
    let best=null;for(const i of w.lift?w.pied?[w.i0]:[w.i1]:[w.i0,w.i1]){if(!bon(i))continue;const t=escForme(ancre(w,i,w.sd),'straight');let p=0;
      for(let u=0;u<=t.TL;u+=1)for(const v of [t.d0,t.d0+t.TW]){const q=t.c(u,v);p+=pen(q[0],q[1],t.y,t.s,.3);}if(!best||p<best.p)best={p,t,i};}
    return best?place(best.t,best.i):place(ancre(w,B[B.length>>1],w.sd),0);};
  // éditeur : point de la passerelle le plus proche de (x, z), du côté du pointeur quand les deux côtés existent
  const suivre=(id,x,z)=>{const W1=de(id);let b=null;for(let i=W1.length?W1[0].i0:1;W1.length&&i<=W1[0].i1;i++){if(!bon(i))continue;const f=fr(i),d=Math.hypot(f.x-x,f.z-z);if(!b||d<b.d)b={d,i,f};}
    if(!b)return null;const c=(x-b.f.x)*b.f.nx+(z-b.f.z)*b.f.nz>0?1:-1,sd=FL||W1.length>1?c:W1[0].sd;return place(ancre(W1.find(q=>q.sd===sd)||W1[0],b.i,sd),b.i);};
  const infos=id=>{const W1=de(id);return {ok:W1.some(w=>{for(let i=w.i0;i<=w.i1;i++)if(bon(i))return true;}),n:W1.length,cotes:W1.length>1||FL&&W1.length>0,L:liste.filter(t=>t.zone===id).map(t=>Object.assign(place(t,t.i),{k:t.k,type:t.type,vu:t.vu}))};};
  return {towers:liste.filter(t=>t.vu),proposer,suivre,infos};}
function drawEscalier(t){ctx.save();ctx.lineJoin='round';ctx.lineCap='butt';
  const bord=P=>{polyP(P);ctx.strokeStyle='rgba(0,0,0,.35)';lw(.09,.6);ctx.stroke();ctx.strokeStyle=CW_RL;lw(.05,.5);ctx.stroke();},trait=(P,col,w,mn)=>{ctx.beginPath();P.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.strokeStyle=col;lw(w,mn);ctx.stroke();},
    teinte=k=>{const c=Math.round(80+60*k);return `rgb(${c},${c+2},${c})`;};
  if(t.type==='ladder'){for(const L of t.lands){polyP(L);ctx.fillStyle='#4a4d4b';ctx.fill();bord(L);} // palier intermédiaire, plus bas donc plus sombre
    polyP(t.seuil);ctx.fillStyle=CW_GR;ctx.fill();
    for(const g of t.cages.slice().reverse()){polyP(g.arc);ctx.fillStyle='rgba(30,32,34,.6)';ctx.fill();trait(g.barreau,'#7c7f7b',.04,.3);trait(g.m,CW_RL,.05,.4);trait(g.arc,'rgba(0,0,0,.4)',.09,.6);trait(g.arc,CW_RL,.045,.5); // vide de la crinoline, barreaux, arceau
      if(cam.s>7){ctx.fillStyle=CW_EDGE;for(const q of g.m.concat(g.arc.filter((_,i)=>i%3===1)))ctx.fillRect(q[0]-.03,q[1]-.03,.06,.06);}} // montants et filants verticaux, vus en bout
    ctx.restore();return;}
  if(t.type==='spiral'){polyP(t.poly);ctx.fillStyle='rgba(30,32,34,.5)';ctx.fill(); // vide de la cage
    for(const m of t.marches.slice().reverse()){polyP(m.p);ctx.fillStyle=teinte(m.k*.75);ctx.fill();if(cam.s>3){ctx.strokeStyle='rgba(25,26,28,.55)';lw(.03,.3);ctx.stroke();}}
    for(const L of t.lands){polyP(L);ctx.fillStyle=CW_GR;ctx.fill();if(cam.s>3)trait([L[2],L[3],L[4]],CW_EDGE,.04,.3);}
    trait(t.main,'rgba(0,0,0,.35)',.09,.6);trait(t.main,CW_RL,.05,.5); // main courante extérieure
    ctx.beginPath();ctx.arc(t.o[0],t.o[1],ESC_COL.fut,0,7);ctx.fillStyle=CW_RL;ctx.fill();ctx.strokeStyle=CW_EDGE;lw(.03,.3);ctx.stroke();ctx.restore();return;}
  polyP(t.poly);ctx.fillStyle='rgba(30,32,34,.5)';ctx.fill(); // vide de la cage (on voit les volées du dessous)
  for(const L of t.lands){polyP(L);ctx.fillStyle=CW_GR;ctx.fill();}
  for(const f of t.fl){polyP(f.p);ctx.fillStyle='#676a66';ctx.fill();if(cam.s>3){lw(.05,.4);for(const r of f.tr){ctx.strokeStyle=teinte(r[4]);ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(r[2],r[3]);ctx.stroke();}}}
  bord(t.poly);polyP(t.seuil);ctx.fillStyle=CW_GR;ctx.fill();ctx.restore();} // garde-corps de la cage, ouvert au seuil
// Ombre portée : l'emprise balayée du sol au plancher (enveloppe convexe de l'emprise et de son ombre à la hauteur y), donc d'autant plus longue que l'escalier est haut
function escOmbre(t){if(!t.omb){const P=t.poly.concat(t.poly.map(q=>[q[0]+t.y*SHX,q[1]+t.y*SHZ])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),demi=Q=>{const H=[];for(const q of Q){while(H.length>1){const a=H[H.length-2],b=H[H.length-1];if((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])<=0)H.pop();else break;}H.push(q);}H.pop();return H;};
    t.omb=mkPath(demi(P).concat(demi(P.slice().reverse())),1);}
  ctx.save();ctx.globalAlpha*=ESC_OMBRE_SV;ctx.fill(t.omb);ctx.restore();}
