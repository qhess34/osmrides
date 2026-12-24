'use strict';
/* ══════════ ATELIER DES BATEAUX : local de maintenance, treuil, étagères, révision (docs/ref/aquatique.md) ══════════
   Propriétaire, 24/12 : le garage de Menhir Express est un local près de la gare ; un treuil sort le bateau et le glisse dans le local, où il est rangé sur étagère et réparé.
   OSM ne sait pas le décrire : il se pose dans l'éditeur, SITE.water.atelier = {x, z (milieu du local), angle (degrés, grand côté), w, d (m), places}. Sans local : ni usure ni révision des bateaux.
   Tout se fait à la main (propriétaire, 24/12) : le tapis de la gare est en deux parties, en amont du local et devant lui. Sortir : arrêter le tapis devant le local, cliquer sur le bateau, bouton Sortir.
   Remettre : tapis arrêté et place libre devant le local, bouton Retour. Un seul bateau au treuil et un seul en réparation à la fois. Durées, vitesses, usure et prix ESTIMÉS. */
const ENTRETIEN={parTour:6,revoir:50,seuil:55,plage:45,p:.35,duree:90,prix:80,treuil:.2,accroche:8,places:6}; // usure par tour, usure où la révision est conseillée, avarie (au tour : p × (usure − seuil) / plage), s, €, m/s, s, étagères
const ATL=(()=>{const a=(SITE.water||{}).atelier;if(!a||!isFinite(a.x)||!isFinite(a.z)||EAU.shape!=='buche'||!STATION)return null;
  const f=mkF(),long=aval(STATION.s0,STATION.s1),pas=EAU.len+EAU.gap;let uc=null,D=1e9; // milieu du bateau en face du local : point de la gare le plus proche, avec un bateau et une place de part et d'autre
  for(let u=pas*1.5+1;u<=long-EAU.len/2;u+=.25){frameAt((STATION.s0+u)%L,f);const d=Math.hypot(f.p.x-a.x,f.p.z-a.z);if(d<D){D=d;uc=u;}}
  if(uc==null||D<EAU.channel/2)return null;const sc=(STATION.s0+uc)%L;frameAt(sc,f);
  const w=a.w>0?+a.w:10,d=a.d>0?+a.d:4,t=(+a.angle||0)*Math.PI/180;let ux=Math.cos(t),uz=Math.sin(t);if(ux*f.T.x+uz*f.T.z<0){ux=-ux;uz=-uz;} // u : grand côté, dans le sens du courant
  const cols=Math.max(1,Math.floor((w-.3)/(EAU.len+.25))),porte=Math.max(1,(w-EAU.len)/2);
  return {x:+a.x,z:+a.z,w,d,u:[ux,uz],v:[-uz,ux],sc,uc,h:f.p.y,ang1:Math.atan2(uz,ux),places:Math.max(1,Math.min(40,Math.round(a.places>0?a.places:ENTRETIEN.places))),
    cols,col:k=>(k%cols-(cols-1)/2)*(EAU.len+.25),porte,umax:Math.min(uc+porte,long-EAU.len/2),coupe:(STATION.s0+uc-EAU.len/2-EAU.gap-.5)%L, // porte : écart (m) au milieu du local où le treuil prend un bateau ; coupe : jonction des deux tapis (l'avant des bateaux y attend)
    degage:EAU.channel/2+EAU.width/2+.25};})(); // col : décalage de l'étagère k le long du local ; degage : distance à l'axe où le bateau ne gêne plus le tapis
G.atelier={sel:-1};G.convoyeur2=G.convoyeur; // bateau sélectionné ; tapis devant le local (G.convoyeur : tapis amont)
bateaux.forEach((o,i)=>{o.wear=ATL?(i*37)%58:0;o.hs=false;o.at=null;}); // usure de départ étalée : tous les bateaux n'ont pas le même âge
/* o.at : bateau au treuil ou au local {e:'sort'|'stock'|'remise', s (abscisse de son milieu sur le tapis), d (m parcourus depuis le tapis), t (s d'accroche restantes), k (étagère), rev (s de révision restantes)} */
function chemin(a){const f=frameAt(a.s,mkF()),lim=Math.max(0,(ATL.w-EAU.len)/2),e=clamp((f.p.x-ATL.x)*ATL.u[0]+(f.p.z-ATL.z)*ATL.u[1],-lim,lim),q=[ATL.x+ATL.u[0]*e,ATL.z+ATL.u[1]*e],c=ATL.col(a.k); // droit vers le local, puis le long des étagères
  return {p:[f.p.x,f.p.z],a0:Math.atan2(f.T.z,f.T.x),q,D:Math.hypot(q[0]-f.p.x,q[1]-f.p.z),e,c,fin:Math.hypot(q[0]-f.p.x,q[1]-f.p.z)+Math.abs(c-e)};}
function poseAtelier(o){const a=o.at,C=chemin(a),r=Math.min(1,a.d/C.D),g=Math.max(0,a.d-C.D)*Math.sign(C.c-C.e);
  let da=ATL.ang1-C.a0;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;
  return {x:C.p[0]+(C.q[0]-C.p[0])*r+ATL.u[0]*g,z:C.p[1]+(C.q[1]-C.p[1])*r+ATL.u[1]*g,a:C.a0+da*r};}
const auLocal=()=>bateaux.filter(o=>o.at&&o.at.e==='stock'),auTreuil=()=>bateaux.find(o=>o.at&&o.at.e!=='stock')||null;
const prets=()=>auLocal().filter(o=>o.at.rev<=0),enRevision=()=>auLocal().find(o=>o.at.rev>0)||null;
const aRevoir=o=>o.hs||o.wear>=ENTRETIEN.revoir;
const cible=o=>!!ATL&&G.atelier.sel===o.i; // bateau sélectionné : les opérateurs n'y font plus monter
const uMil=o=>aval(STATION.s0,(o.s-EAU.len/2+L)%L),devantLocal=o=>!o.at&&surAval(o)&&Math.abs(uMil(o)-ATL.uc)<=ATL.porte+.3;
// place libre devant le local, la plus proche de son milieu : abscisse du milieu du bateau, sinon null
function placeLibre(){const m=EAU.len+EAU.gap;for(let e=0;e<=ATL.porte;e+=.25)for(const c of [1,-1]){const u=ATL.uc+c*e,s=(STATION.s0+u+EAU.len/2)%L;
  if(u>ATL.umax||aval(ATL.coupe,s)>L/2||aval(ATL.coupe,s)<m-.1)continue;if(!bateaux.some(o=>!absent(o)&&(x=>x<m-.05||x>L-m+.05)(aval(s,o.s))))return (STATION.s0+u)%L;}return null;}
function etagere(){for(let k=0;k<ATL.places;k++)if(!bateaux.some(o=>o.at&&o.at.k===k))return k;return -1;}
const verrouTreuil=()=>{const o=ATL&&auTreuil();return !!o&&(o.at.e==='remise'||!absent(o));}; // sécurité : le tapis devant le local ne repart pas tant qu'un bateau est au-dessus
function pasAtelier(dt){if(!ATL)return;
  {const r=enRevision();if(r){if(r.at.rev===ENTRETIEN.duree)pay(ENTRETIEN.prix);r.at.rev-=dt;if(r.at.rev<=0){r.at.rev=0;r.wear=0;r.hs=false;G.stats.rev=(G.stats.rev||0)+1;log('Bateau '+(r.i+1)+' révisé, prêt à retourner sur le tapis.','good');}}}
  const o=auTreuil();if(!o||G.estop)return; // arrêt d'urgence : treuil coupé aussi
  const a=o.at,sens=a.e==='sort'?1:-1;if(a.t>0){a.t-=dt;return;}
  const av=absent(o),fin=chemin(a).fin;a.d+=sens*ENTRETIEN.treuil*dt*(a.d>ATL.degage?2:1); // plus lent au-dessus du tapis
  if(sens>0&&!av&&absent(o))log('Bateau '+(o.i+1)+' dégagé : le tapis devant le local peut repartir.');
  if(sens>0&&a.d>=fin){a.d=fin;a.e='stock';a.rev=ENTRETIEN.duree;log('Bateau '+(o.i+1)+' rangé sur étagère : révision ('+ENTRETIEN.duree+' s, '+ENTRETIEN.prix+' €).');}
  else if(sens<0&&a.d<=0){o.at=null;o.s=(a.s+EAU.len/2)%L;o.v=0;o.descendu=o.monte=false;log('Bateau '+(o.i+1)+' remis sur le tapis : vous pouvez le remettre en marche.','good');}}
function selectionne(i){if(!ATL||!bateaux[i])return;const o=bateaux[i];if(o.at)return log('Bateau '+(i+1)+(o.at.e!=='stock'?' au treuil.':o.at.rev>0?' au local, à réviser.':' au local, révisé.'));
  G.atelier.sel=G.atelier.sel===i?-1:i;if(G.atelier.sel===i)log('Bateau '+(i+1)+' sélectionné (usure '+Math.round(o.wear)+' %'+(o.hs?', hors service':'')+') : les opérateurs n\'y font plus monter.');}
// pourquoi l'ordre est refusé ('' : possible)
function refusTreuil(q){if(G.estop)return 'Arrêt d\'urgence enclenché : treuil coupé.';if(auTreuil())return 'Le treuil est occupé : attendez la fin de la manœuvre.';
  if(q==='remettre'&&!prets().length)return 'Aucun bateau révisé à remettre.';if(q==='sortir'&&!bateaux[G.atelier.sel])return 'Cliquez d\'abord sur le bateau à sortir.';
  if(tapisAval())return 'Arrêtez d\'abord le tapis devant le local.';
  if(q==='remettre')return placeLibre()==null?'Pas de place libre devant le local : laissez avancer le tapis, puis arrêtez-le.':'';
  const o=bateaux[G.atelier.sel];if(etagere()<0)return 'Étagères pleines : remettez d\'abord un bateau révisé.';if(o.at||!devantLocal(o))return 'Le bateau '+(o.i+1)+' n\'est pas devant le local.';
  return o.seats.some(Boolean)?'Le bateau '+(o.i+1)+' a des passagers.':'';}
function treuil(q){if(!ATL)return;const non=refusTreuil(q);if(non)return log(non,'warn');
  if(q==='sortir'){const o=bateaux[G.atelier.sel];o.v=0;o.at={e:'sort',s:(o.s-EAU.len/2+L)%L,d:0,t:ENTRETIEN.accroche,k:etagere(),rev:0};G.atelier.sel=-1;log('Bateau '+(o.i+1)+' accroché au treuil.');}
  else{const o=prets()[0],a=o.at;a.s=placeLibre();o.s=(a.s+EAU.len/2)%L;o.v=0;a.e='remise';a.t=ENTRETIEN.accroche;a.d=chemin(a).fin;log('Bateau '+(o.i+1)+' quitte l\'étagère.');}}
// fin d'un tour : usure, puis avarie possible ; un bateau hors service fait le tour à vide jusqu'à ce qu'il soit sorti
function useBateau(o){if(!ATL||G.sandbox)return;const E=ENTRETIEN,av=o.wear;o.wear=Math.min(100,o.wear+E.parTour);
  if(!o.hs&&(o.wear>=100||Math.random()<Math.max(0,(o.wear-E.seuil)/E.plage)*E.p)){o.hs=true;G.stats.avaries=(G.stats.avaries||0)+1;sfx.alarm();log('Bateau '+(o.i+1)+' hors service : il tourne à vide, sortez-le au treuil.','bad');}
  else if(av<E.revoir&&o.wear>=E.revoir)log('Bateau '+(o.i+1)+' à réviser (usure '+Math.round(o.wear)+' %).','warn');}
/* Dessin : sol du local, étagères, rails et câble du treuil ; aucun toit (il vient d'OSM s'il existe : bâtiment au-dessus du local, effacé au zoom comme une remise). */
function dessinAtelier(){const {u,v,w,d}=ATL,P=(a,b)=>[ATL.x+u[0]*a+v[0]*b,ATL.z+u[1]*a+v[1]*b],f=frameAt(ATL.sc,mkF()),c0=[f.p.x,f.p.z],cote=(c0[0]-ATL.x)*v[0]+(c0[1]-ATL.z)*v[1]>0?-1:1;
  const poly=(...Q)=>{ctx.beginPath();Q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();},ligne=(p,q)=>{ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();};
  ctx.save();ctx.lineCap='butt';ctx.lineJoin='miter';
  poly(P(-w/2,-d/2),P(w/2,-d/2),P(w/2,d/2),P(-w/2,d/2));ctx.fillStyle='#7f7c74';ctx.fill();ctx.strokeStyle='#55524b';ctx.lineWidth=.16;ctx.stroke(); // sol en béton, murs
  for(let k=0;k<Math.min(ATL.cols,ATL.places);k++){const a=ATL.col(k),b=EAU.width/2+.12;ctx.strokeStyle='#6b5038';ctx.lineWidth=.14;for(const s of [-1,1])ligne(P(a-EAU.len/2,s*b),P(a+EAU.len/2,s*b)); // étagères : longerons de bois et montants
    ctx.strokeStyle='#4d3a29';ctx.lineWidth=.18;for(const s of [-.42,0,.42])ligne(P(a+s*EAU.len,-b),P(a+s*EAU.len,b));}
  const lg=Math.max(EAU.len*.3,(ATL.umax-ATL.uc+ATL.porte)/2+EAU.len*.2);for(let e=-lg;e<=lg+.01;e+=lg/3){const g=frameAt((ATL.sc+e+L)%L,mkF()),l=Math.hypot(g.R.x,g.R.z)||1,c=Math.sign((ATL.x-g.p.x)*g.R.x+(ATL.z-g.p.z)*g.R.z)||1,x=(EAU.channel/2+.25)*c/l, // chemins de glissement, du tapis au local
      p=[g.p.x+g.R.x*x,g.p.z+g.R.z*x],q=P(clamp(e,-w/2+.2,w/2-.2),-cote*(d/2-.6));ctx.strokeStyle='#3c3b38';ctx.lineWidth=.17;ligne(p,q);ctx.strokeStyle='#a3a6a5';ctx.lineWidth=.07;ligne(p,q);}
  if(!tapisAval()&&!auTreuil()&&prets().length){const s=placeLibre();if(s!=null){const g=frameAt(s,mkF());ctx.save();ctx.translate(g.p.x,g.p.z);ctx.rotate(Math.atan2(g.T.z,g.T.x));ctx.strokeStyle='rgba(236,226,190,.85)';ctx.lineWidth=.09;ctx.setLineDash([.35,.25]);ctx.strokeRect(-EAU.len/2,-EAU.width/2,EAU.len,EAU.width);ctx.restore();}} // place libre : un bateau révisé peut y redescendre
  {const m=P(0,cote*(d/2-.45));ctx.save();ctx.translate(m[0],m[1]);ctx.rotate(ATL.ang1);ctx.fillStyle='#39434c';ctx.fillRect(-.5,-.28,1,.56);ctx.fillStyle='#8b8f90';ctx.fillRect(-.3,-.2,.6,.4);ctx.restore(); // tambour du treuil, au fond
    const o=auTreuil();if(o){const q=poseAtelier(o);ctx.strokeStyle='#1c1d1f';ctx.lineWidth=.07;ligne(m,[q.x,q.z]);}}
  ctx.restore();}
extension({nom:'aquatique',step:pasAtelier,
  bacASable(){for(const o of bateaux){o.wear=0;o.hs=false;}},
  couvreVoie(pts){return ATL&&pipXZ(pts,ATL.x,ATL.z)?true:undefined;}, // bâtiment OSM au-dessus du local : toit effacé au zoom
  actions:{treuil(q){treuil(q);},bateauSel(i){selectionne(+i);}},
  clicCarte(x,z){if(!ATL)return;let b=null,m=EAU.len/2+.2;for(const o of bateaux){if(o.at)continue;const f=frameAt((o.s-EAU.len/2+L)%L,mkF()),d=Math.hypot(f.p.x-x,f.p.z-z);if(d<m){m=d;b=o;}}if(b)selectionne(b.i);}, // clic sur un bateau (propriétaire, 24/12)
  bilan:()=>ATL&&!G.sandbox?[['Bateaux révisés',G.stats.rev||0],['Bateaux mis hors service',G.stats.avaries||0]]:[],
  objets(items){if(ATL)items.push({h:ATL.h+.02,r:rangEau(ATL.sc),atelier:true});},
  dessinObjet(o){if(o.atelier){dessinAtelier();return true;}}});
