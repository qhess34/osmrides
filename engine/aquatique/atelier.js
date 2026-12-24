'use strict';
/* ══════════ ATELIER DES BATEAUX : local de maintenance, treuil, étagères, révision (docs/ref/aquatique.md) ══════════
   Propriétaire, 24/12 : le garage de Menhir Express est un local près de la gare, où les bateaux sont rangés sur étagère et réparés.
   Un seul treuil, sur une seule poutre (IPN) : translation perpendiculaire au parcours, le bateau reste parallèle au tapis.
   Le local a deux parties sous la poutre : la réparation (un bateau, côté tapis) et le stockage sur étagères (au fond ; disposition ESTIMÉE). L'équipe du local passe seule les bateaux de l'une à l'autre, tapis en marche (ainsi le treuil est libre quand le joueur arrête le tapis).
   OSM ne sait pas le décrire : il se pose dans l'éditeur, SITE.water.atelier = {x, z (milieu du local), angle (degrés, grand côté), w, d (m), places}. Sans local : ni usure ni révision des bateaux.
   Tout se fait à la main (propriétaire, 24/12) : le tapis de la gare est en deux parties, en amont du local et devant lui. Sortir : arrêter le tapis devant le local, cliquer sur le bateau, bouton Sortir.
   Remettre : tapis arrêté et place libre devant le local, bouton Retour. Un seul bateau au treuil et un seul en réparation à la fois. Durées, vitesses, usure et prix ESTIMÉS. */
const ENTRETIEN={parTour:6,revoir:50,seuil:55,plage:45,p:.35,duree:90,prix:80,treuil:.2,accroche:8,places:6}; // usure par tour, usure où la révision est conseillée, avarie (au tour : p × (usure − seuil) / plage), s, €, m/s, s, étagères
const ATL=(()=>{const a=(SITE.water||{}).atelier;if(!a||!isFinite(a.x)||!isFinite(a.z)||EAU.shape!=='buche'||EAU.arret||!STATION)return null;
  const f=mkF(),long=aval(STATION.s0,STATION.s1),pas=EAU.len+EAU.gap;let uc=null,D=1e9; // milieu du bateau en face du local : point de la gare le plus proche, avec un bateau et une place de part et d'autre
  for(let u=pas*1.5+1;u<=long-EAU.len/2;u+=.25){frameAt((STATION.s0+u)%L,f);const d=Math.hypot(f.p.x-a.x,f.p.z-a.z);if(d<D){D=d;uc=u;}}
  if(uc==null||D<EAU.channel/2)return null;const sc=(STATION.s0+uc)%L;frameAt(sc,f);
  const w=a.w>0?+a.w:10,d=a.d>0?+a.d:4,l=Math.hypot(f.T.x,f.T.z)||1,t=[f.T.x/l,f.T.z/l],k=(a.x-f.p.x)*-t[1]+(a.z-f.p.z)*t[0]>0?1:-1,n=[-t[1]*k,t[0]*k]; // t : sens du courant ; n : axe de l'IPN, du tapis vers le local
  const pas2=EAU.width+.35,cols=Math.max(1,Math.floor((d-.3)/pas2)-1);
  return {x:+a.x,z:+a.z,w,d,ang:(+a.angle||0)*Math.PI/180,sc,uc,D,c0:[f.p.x,f.p.z],t,n,h:f.p.y,places:Math.max(1,Math.min(40,Math.round(a.places>0?a.places:ENTRETIEN.places))),
    cols,col:k=>(cols/2-(k<0?cols:k%cols))*pas2,porte:.8,coupe:(STATION.s0+uc-EAU.len/2-EAU.gap-.5)%L, // porte : écart (m) toléré entre le bateau et la poutre ; coupe : jonction des deux tapis (l'avant des bateaux y attend)
    degage:EAU.channel/2+EAU.width/2+.25};})(); // cols : étagères côte à côte sous la poutre (le fond d'abord), le reste en hauteur ; k = -1 : place de réparation ; col : décalage de l'étagère k le long de la poutre ; degage : distance à l'axe où le bateau ne gêne plus le tapis
G.atelier={sel:-1};G.convoyeur2=G.convoyeur; // bateau sélectionné ; tapis devant le local (G.convoyeur : tapis amont)
bateaux.forEach((o,i)=>{o.wear=ATL?(i*37)%58:0;o.hs=false;o.at=null;}); // usure de départ étalée : tous les bateaux n'ont pas le même âge
/* o.at : bateau au treuil ou au local {e:'sort'|'stock' (posé)|'mut' (du stockage à la réparation ou l'inverse)|'remise', s (abscisse de son milieu sur le tapis), d (m parcourus le long de la poutre depuis l'axe du tapis), t (s d'accroche restantes), k (étagère, -1 : réparation), rev (s de révision restantes)} */
const finA=k=>ATL.D+ATL.col(k);
function poseAtelier(o){const a=o.at,e=a.e==='sort'?(aval(STATION.s0,a.s)-ATL.uc)*clamp(a.t/ENTRETIEN.accroche,0,1):0; // écart au droit de la poutre, rattrapé pendant l'accroche
  return {x:ATL.c0[0]+ATL.n[0]*a.d+ATL.t[0]*e,z:ATL.c0[1]+ATL.n[1]*a.d+ATL.t[1]*e,a:Math.atan2(ATL.t[1],ATL.t[0])};}
const auLocal=()=>bateaux.filter(o=>o.at&&o.at.e==='stock'),auTreuil=()=>bateaux.find(o=>o.at&&o.at.e!=='stock')||null;
const prets=()=>auLocal().filter(o=>o.at.rev<=0).sort((a,b)=>a.at.k-b.at.k),aReparer=()=>auLocal().find(o=>o.at.k<0)||null,enRevision=()=>{const o=aReparer();return o&&o.at.rev>0?o:null;};
const aRevoir=o=>o.hs||o.wear>=ENTRETIEN.revoir;
const cible=o=>!!ATL&&G.atelier.sel===o.i; // bateau sélectionné : les opérateurs n'y font plus monter
const uMil=o=>aval(STATION.s0,(o.s-EAU.len/2+L)%L),devantLocal=o=>!o.at&&surAval(o)&&Math.abs(uMil(o)-ATL.uc)<=ATL.porte;
// place libre sous la poutre : abscisse du milieu du bateau, sinon null
function placeLibre(){const m=EAU.len+EAU.gap,s=(ATL.sc+EAU.len/2)%L;return bateaux.some(o=>!absent(o)&&(x=>x<m-.05||x>L-m+.05)(aval(s,o.s)))?null:ATL.sc;}
function etagere(){for(let k=0;k<ATL.places;k++)if(!bateaux.some(o=>o.at&&o.at.k===k))return k;return null;}
const placeLocal=()=>bateaux.some(o=>o.at&&o.at.k<0)?etagere():-1; // bateau sorti : à la réparation si elle est libre, sinon sur étagère ; null : local plein
function mutation(){if(!tapisAval())return;const r=aReparer(),w=auLocal().find(o=>o.at.k>=0&&o.at.rev>0);if(!w||r&&r.at.rev>0)return; // un bateau attend sur étagère : la réparation se libère, puis il y passe
  const o=r||w,k=r?etagere():-1;if(k==null)return;o.at.e='mut';o.at.k=k;o.at.t=ENTRETIEN.accroche;}
const verrouTreuil=()=>{const o=ATL&&auTreuil();return !!o&&(o.at.e==='remise'||!absent(o));}; // sécurité : le tapis devant le local ne repart pas tant qu'un bateau est au-dessus
function pasAtelier(dt){if(!ATL)return;
  {const r=enRevision();if(r){if(r.at.rev===ENTRETIEN.duree)pay(ENTRETIEN.prix);r.at.rev-=dt;if(r.at.rev<=0){r.at.rev=0;r.wear=0;r.hs=false;G.stats.rev=(G.stats.rev||0)+1;log('Bateau '+(r.i+1)+' révisé, prêt à retourner sur le tapis.','good');}}}
  const o=auTreuil();if(G.estop)return;if(!o)return mutation(); // arrêt d'urgence : treuil coupé aussi
  const a=o.at,sens=a.e==='sort'?1:-1;if(a.t>0){a.t-=dt;return;}
  if(a.e==='mut'){const f=finA(a.k),v=ENTRETIEN.treuil*2*dt;if(Math.abs(f-a.d)<=v){a.d=f;a.e='stock';}else a.d+=Math.sign(f-a.d)*v;return;}
  const av=absent(o),fin=finA(a.k);a.d+=sens*ENTRETIEN.treuil*dt*(a.d>ATL.degage?2:1); // plus lent au-dessus du tapis
  if(sens>0&&!av&&absent(o))log('Bateau '+(o.i+1)+' dégagé : le tapis devant le local peut repartir.');
  if(sens>0&&a.d>=fin){a.d=fin;a.e='stock';a.rev=ENTRETIEN.duree;log('Bateau '+(o.i+1)+(a.k<0?' en réparation ('+ENTRETIEN.duree+' s, '+ENTRETIEN.prix+' €).':' rangé sur étagère, en attente de réparation.'));}
  else if(sens<0&&a.d<=0){o.at=null;o.s=(a.s+EAU.len/2)%L;o.v=0;o.descendu=o.monte=false;log('Bateau '+(o.i+1)+' remis sur le tapis : vous pouvez le remettre en marche.','good');}}
/* Partie reprise : le local a pu être déplacé dans l'éditeur. Bateaux posés remis à leur place ; bateau en cours de remise : il descend sous la poutre d'aujourd'hui, ou retourne au local si la place est prise ;
   bateau encore sur le tapis qui n'est plus sous la poutre : décroché. Le tapis devant le local reste verrouillé sous le treuil. */
function repriseAtelier(){if(!ATL)return espacer();
  for(const o of bateaux)if(o.at&&o.at.e==='stock')o.at.d=finA(o.at.k);
  const o=auTreuil(),a=o&&o.at;if(o&&a.e==='sort'){if(absent(o))a.s=ATL.sc;else if(Math.abs(aval(STATION.s0,a.s)-ATL.uc)>ATL.porte+.1)o.at=null;}
  if(!o||a.e!=='remise')espacer();
  else{const d=a.d;a.d=finA(a.k);espacer();a.s=ATL.sc;o.s=(a.s+EAU.len/2)%L; // sorti du canal le temps de voir si sa place est libre
    if(bateaux.some(q=>!absent(q)&&(x=>x<EAU.len||x>L-EAU.len)(aval(o.s,q.s)))){a.e='stock';a.t=0;}else a.d=d;}
  if(verrouTreuil())G.convoyeur2=false;}
function selectionne(i){if(!ATL||!bateaux[i])return;const o=bateaux[i];if(o.at)return log('Bateau '+(i+1)+(o.at.e!=='stock'?' au treuil.':o.at.k<0&&o.at.rev>0?' en réparation.':o.at.rev>0?' stocké, à réviser.':' au local, révisé.'));
  G.atelier.sel=G.atelier.sel===i?-1:i;if(G.atelier.sel===i)log('Bateau '+(i+1)+' sélectionné (usure '+Math.round(o.wear)+' %'+(o.hs?', hors service':'')+') : les opérateurs n\'y font plus monter.');}
// pourquoi l'ordre est refusé ('' : possible)
function refusTreuil(q){if(G.estop)return 'Arrêt d\'urgence enclenché : treuil coupé.';if(auTreuil())return 'Le treuil est occupé : attendez la fin de la manœuvre.';
  if(q==='remettre'&&!prets().length)return 'Aucun bateau révisé à remettre.';if(q==='sortir'&&!bateaux[G.atelier.sel])return 'Cliquez d\'abord sur le bateau à sortir.';
  if(tapisAval())return 'Arrêtez d\'abord le tapis devant le local.';
  if(q==='remettre')return placeLibre()==null?'Pas de place libre sous la poutre du treuil : laissez avancer le tapis, puis arrêtez-le.':'';
  const o=bateaux[G.atelier.sel];if(placeLocal()==null)return 'Local plein : remettez d\'abord un bateau révisé.';if(o.at||!devantLocal(o))return 'Le bateau '+(o.i+1)+' n\'est pas sous la poutre du treuil.';
  return o.seats.some(Boolean)?'Le bateau '+(o.i+1)+' a des passagers.':'';}
function treuil(q){if(!ATL)return;const non=refusTreuil(q);if(non)return log(non,'warn');
  if(q==='sortir'){const o=bateaux[G.atelier.sel];o.v=0;o.at={e:'sort',s:(o.s-EAU.len/2+L)%L,d:0,t:ENTRETIEN.accroche,k:placeLocal(),rev:0};G.atelier.sel=-1;log('Bateau '+(o.i+1)+' accroché au treuil.');}
  else{const o=prets()[0],a=o.at;a.s=placeLibre();o.s=(a.s+EAU.len/2)%L;o.v=0;a.e='remise';a.t=ENTRETIEN.accroche;a.d=finA(a.k);log('Bateau '+(o.i+1)+' quitte le local.');}}
// fin d'un tour : usure, puis avarie possible ; un bateau hors service fait le tour à vide jusqu'à ce qu'il soit sorti
function useBateau(o){if(!ATL||G.sandbox)return;const E=ENTRETIEN,av=o.wear;o.wear=Math.min(100,o.wear+E.parTour);
  if(!o.hs&&(o.wear>=100||Math.random()<Math.max(0,(o.wear-E.seuil)/E.plage)*E.p)){o.hs=true;G.stats.avaries=(G.stats.avaries||0)+1;sfx.alarm();log('Bateau '+(o.i+1)+' hors service : il tourne à vide, sortez-le au treuil.','bad');}
  else if(av<E.revoir&&o.wear>=E.revoir)log('Bateau '+(o.i+1)+' à réviser (usure '+Math.round(o.wear)+' %).','warn');}
/* Dessin : sol du local et étagères ; au-dessus des bateaux, l'IPN et son treuil. Aucun toit (il vient d'OSM s'il existe : bâtiment au-dessus du local, effacé au zoom comme une remise). */
const repereA=f=>{ctx.save();ctx.translate(ATL.c0[0],ATL.c0[1]);ctx.rotate(Math.atan2(ATL.n[1],ATL.n[0]));f();ctx.restore();}; // x le long de la poutre, y le long du tapis
function dessinAtelier(){const {w,d}=ATL,l=EAU.len/2,o=auTreuil();ctx.save();ctx.lineCap='butt';ctx.lineJoin='miter';
  ctx.save();ctx.translate(ATL.x,ATL.z);ctx.rotate(ATL.ang);ctx.fillStyle='#7f7c74';ctx.fillRect(-w/2,-d/2,w,d);ctx.beginPath();ctx.rect(-w/2,-d/2,w,d);ctx.restore();ctx.save();ctx.clip(); // sol en béton ; partie réparation plus claire, muret entre les deux parties, établi
  repereA(()=>{const m=(finA(-1)+finA(ATL.cols-1))/2;ctx.fillStyle='#8f8c83';ctx.fillRect(0,-w,m,2*w);ctx.fillStyle='#55524b';for(const c of [-1,1])ctx.fillRect(m-.06,c>0?l+.35:-w,.12,w-l-.35);ctx.fillStyle='#6b5038';ctx.fillRect(finA(-1)-.7,l+.45,1.4,.55);ctx.fillStyle='#4b5157';ctx.fillRect(finA(-1)-.5,l+.6,.35,.2);});ctx.restore();
  ctx.save();ctx.translate(ATL.x,ATL.z);ctx.rotate(ATL.ang);ctx.strokeStyle='#55524b';ctx.lineWidth=.16;ctx.strokeRect(-w/2,-d/2,w,d);ctx.restore(); // murs
  repereA(()=>{for(let k=0;k<Math.min(ATL.cols,ATL.places);k++){const x=finA(k),b=EAU.width/2+.08; // étagères : longerons de bois et montants
    ctx.fillStyle='#6b5038';for(const c of [-1,1])ctx.fillRect(x+c*b-.06,-l,.12,2*l);ctx.fillStyle='#4d3a29';for(const c of [-.42,0,.42])ctx.fillRect(x-b,c*2*l-.09,2*b,.18);}
    ctx.fillStyle='#5b6165';for(const c of [-.3,.3])ctx.fillRect(finA(-1)-EAU.width/2-.1,c*2*l-.08,EAU.width+.2,.16); // tréteaux de la réparation
    if(!tapisAval()&&!o&&prets().length&&placeLibre()!=null){ctx.strokeStyle='rgba(236,226,190,.85)';ctx.lineWidth=.09;ctx.setLineDash([.35,.25]);ctx.strokeRect(-EAU.width/2,-l,EAU.width,2*l);ctx.setLineDash([]);}}); // place libre : un bateau révisé peut y redescendre
  if(o){const q=poseAtelier(o),k=o.at.e==='sort'?1-Math.max(0,o.at.t)/ENTRETIEN.accroche:1,u=.9*k;ctx.fillStyle='rgba(20,20,18,.28)';ctx.beginPath();ctx.ellipse(q.x+SHX*u,q.z+SHZ*u,l,EAU.width/2,q.a,0,7);ctx.fill();} // ombre du bateau soulevé
  ctx.restore();}
function dessinPoutre(){const a=-EAU.channel/2-.2,b=finA(0)+EAU.width/2+.2,o=auTreuil(),x=o?o.at.d:ATL.D;
  ctx.save();ctx.translate(SHX*2.4,SHZ*2.4);repereA(()=>{ctx.fillStyle='rgba(20,20,18,.22)';ctx.fillRect(a,-.11,b-a,.22);});ctx.restore();
  repereA(()=>{ctx.fillStyle='#5d6468';ctx.fillRect(a,-.11,b-a,.22);ctx.fillStyle='#8b9296';ctx.fillRect(a,-.035,b-a,.07); // IPN vu de dessus
    ctx.fillStyle='#39434c';ctx.fillRect(x-.3,-.24,.6,.48);ctx.fillStyle='#a08a3e';ctx.fillRect(x-.16,-.17,.32,.34);});} // chariot et treuil
extension({nom:'aquatique',step:pasAtelier,
  bacASable(){for(const o of bateaux){o.wear=0;o.hs=false;}},
  couvreVoie(pts){return ATL&&pipXZ(pts,ATL.x,ATL.z)?true:undefined;}, // bâtiment OSM au-dessus du local : toit effacé au zoom
  actions:{treuil(q){treuil(q);},bateauSel(i){selectionne(+i);}},
  clicCarte(x,z){if(!ATL)return;let b=null,m=EAU.len/2+.2;for(const o of bateaux){if(o.at)continue;const f=frameAt((o.s-EAU.len/2+L)%L,mkF()),d=Math.hypot(f.p.x-x,f.p.z-z);if(d<m){m=d;b=o;}}if(b)selectionne(b.i);}, // clic sur un bateau (propriétaire, 24/12)
  bilan:()=>ATL&&!G.sandbox?[['Bateaux révisés',G.stats.rev||0],['Bateaux mis hors service',G.stats.avaries||0]]:[],
  objets(items){if(ATL)items.push({h:ATL.h+.02,r:rangEau(ATL.sc),atelier:true},{h:ATL.h+.25,r:rangEau(ATL.sc),poutre:true});},
  dessinObjet(o){if(o.atelier){dessinAtelier();return true;}if(o.poutre){dessinPoutre();return true;}}});
