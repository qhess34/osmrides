'use strict';
/* ══════════ GARE À L'ARRÊT : quai à portillons des parcours d'eau (docs/ref/aquatique.md) ══════════
   Propriétaire, 24/12 (La Revanche des Pirates) : « portillons pour embarquer ». SITE.water.station='arret' : le bateau s'arrête, ses passagers sortent du côté de la sortie, les portillons s'ouvrent,
   une travée par rangée ; portillons fermés, le départ est donné si la ligne de frein suivante a une place. Aucune barre de maintien. Automatique : les opérateurs enchaînent ; manuel : boutons Portillons et Départ.
   Durées et distances ESTIMÉES. */
const T_SORTIE=5,T_ATTENTE=8,T_PAS=.35; // s : fin de la sortie des passagers avant d'ouvrir ; attente d'un visiteur de plus avant de fermer
Object.assign(G,{portes:false,porteA:0}); // portillons ouverts ; ouverture dessinée (0 à 1)
const aQuai=()=>bateaux.find(o=>!o.served&&!absent(o)&&o.v<.01&&(x=>x<.06||x>L-.06)(aval(o.s,ARRET)));
const apresGare=FREINS.findIndex(f=>FREINS.every(g=>aval(ARRET||0,f.s0)<=aval(ARRET||0,g.s0))); // ligne de frein qui suit la gare
const placeDevant=()=>apresGare<0||bateaux.filter(o=>!absent(o)&&(x=>x>.1&&x<=aval(ARRET,FREINS[apresGare].hp)+.02)(aval(ARRET,o.s))).length<FREINS[apresGare].cap;
// temps minimal entre deux départs (s, ESTIMÉ) : arrêt en gare, ou canton le plus lent
const cyclePossible=()=>{let t=EAU.len/EAU.station+T_SORTIE+EAU.seats*T_PAS+14;for(const f of FREINS){let c=0;for(let u=0;u<f.long;u+=1){const q=secAt((f.hp+u)%L);c+=1/(q&&q.t==='lift'?VL0[LIFTS.indexOf(q)]:q&&q.t==='drop'?6:EAU.current);}t=Math.max(t,c/f.adm);}return t;};
const refusPortillons=()=>{const o=aQuai();return G.estop?'Arrêt d\'urgence enclenché.':!o?'Aucun bateau arrêté en gare.':o.rev>0?'Bateau en révision.':o.hs&&o.descendu?'Bateau hors service : personne n\'y monte.':!o.descendu||o.tq<T_SORTIE?'Les passagers sortent encore du bateau.':null;};
const refusDepart=()=>{const o=aQuai();return G.estop?'Arrêt d\'urgence enclenché.':!o?'Aucun bateau arrêté en gare.':o.rev>0?'Bateau en révision.':equipArrete('gare')?'L\'entraînement de la gare est arrêté (panne ou révision).':G.portes||G.porteA>.05?(EAU.envoi?'L\'opérateur envoie encore des visiteurs.':'Portillons ouverts : fermez-les avant le départ.'):G.mont.length?'Des visiteurs montent encore.':!o.descendu?'Les passagers sortent encore du bateau.':!placeDevant()?'La ligne de frein après la gare est pleine.':null;};
// EAU.envoi (propriétaire 24/12 : « ou alors un envoi des visiteurs par opérateur, comme dans Menhir ») : mêmes étapes, sans portillon ; G.portes = l'opérateur fait signe de monter
function portillons(){if(G.portes){G.portes=false;log(EAU.envoi?'Envoi des visiteurs arrêté.':'Portillons fermés.');return;}const non=refusPortillons();if(non)return log(non,'warn');G.portes=true;aQuai().att=0;log(EAU.envoi?'L\'opérateur envoie les visiteurs au bateau.':'Portillons ouverts.');}
function departEau(){const non=refusDepart();if(non)return log(non,'warn');const o=aQuai();o.served=true;o.ferme=false;o.tq=0;if(o.seats.some(Boolean))departBateau();}
function pasPortillons(dt){
  G.porteA=portillonsPas(G.porteA,G.portes||G.mont.length>0&&G.porteA>0,dt);const o=aQuai();
  for(const b of bateaux)if(b.descendu&&dansGare(b)==null){b.descendu=false;b.tq=0;}
  if(!o||G.estop){G.portes=false;return;}
  o.tq=(o.tq||0)+dt;
  if(!o.descendu){ // un passager tous les T_PAS s, le plus proche de la porte de sortie d'abord : jamais l'un sur l'autre
    if(!o.sorti&&o.tq<=1)return; // bien arrêté
    if(!o.seats.some(Boolean)){o.descendu=true;o.tq=o.sorti?0:T_SORTIE;o.sorti=false;}
    else if(o.tq>T_PAS){const D=SITE.exit.door||SITE.exit.path[0],d=i=>{const q=siege(o,i);return Math.hypot(q[0]-D[0],q[1]-D[1]);};let k=-1;o.seats.forEach((v,i)=>{if(v&&(k<0||d(i)<d(k)))k=i;});descendre(o,k);o.sorti=true;o.tq=0;}
    return;}
  const pret=G.plat.some((r,i)=>r&&r.on&&!o.seats[i]),plein=o.seats.every(Boolean);
  if(G.portes&&G.porteA>.9&&pret){appeler(o);o.att=0;}
  if(!G.auto)return;
  if(!G.portes){if(cedeLeQuai(o)&&o.tq>T_SORTIE){if(!refusDepart())departEau();}
    else if(!plein&&!o.ferme&&!o.hs&&!o.rev&&pret&&o.tq>=T_SORTIE){G.portes=true;o.att=0;}
    else if((o.seats.some(Boolean)&&(plein||o.ferme||!pret&&o.tq>T_SORTIE+T_ATTENTE*2))||(!G.plat.some(Boolean)&&o.tq>12&&bateaux.some(b=>b!==o&&b.seats.some(Boolean)))){if(!refusDepart())departEau();}} // vide : seulement pour laisser rentrer ceux qui tournent encore
  else{o.att=(o.att||0)+dt;if(plein||(o.att>T_ATTENTE&&o.seats.some(Boolean))){G.portes=false;o.ferme=true;}}}
// travées et portillons, un par rangée : dessin commun avec les trains (engine/voies/portillons.js), vantaux ouverts vers le bateau ; clôture jusqu'aux bouts du quai
let TRAVEES=null;function travees(){if(TRAVEES)return TRAVEES;const n=Math.ceil(EAU.seats/EAU.cols),U=Array.from({length:n},(_,r)=>QUAI.place(r*EAU.cols)).sort((a,b)=>b-a),h=n>1?(U[0]-U[n-1])/(n-1)/2:.45;
  return TRAVEES=U.map(u=>{const o=QUAI.at(u,0),q=QUAI.at(u,1),f=frameAt((STATION.s0+u)%L,mkF()),l=Math.hypot(f.T.x,f.T.z)||1;return {u,b:{x:o[0],z:o[1],tx:f.T.x/l,tz:f.T.z/l,rx:q[0]-o[0],rz:q[1]-o[1]},c:0,h};});}
function dessinPortillons(){if(!QUAI.pg)return;const T=travees(),{pe,pg,at,long}=QUAI,h=T[0].h;portillonsFixes(T,pe,pg,.8+(EAU.cols-1)*.6);
  ctx.beginPath();for(const [a,b] of [[0,T[T.length-1].u-h],[T[0].u+h,long]])if(b>a){const p=at(a,pg),q=at(b,pg);ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);}ctx.strokeStyle=LK.gate||'#4d525a';lw(.09,.6);ctx.stroke();
  portillonsVantaux(T,pe,pg,G.porteA);}
