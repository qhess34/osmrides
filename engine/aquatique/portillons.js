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
const cyclePossible=()=>{let t=EAU.len/EAU.station+T_SORTIE+EAU.seats*T_PAS+14;for(const f of FREINS){let c=0;const m=f.ecart?Math.min(f.long,f.ecart+EAU.len):f.long;for(let u=0;u<m;u+=1){const q=secAt((f.hp+u)%L);c+=1/(q&&q.t==='lift'?VL0[LIFTS.indexOf(q)]:q&&q.t==='drop'?6:EAU.current);}t=Math.max(t,f.ecart?c:c/f.adm);}return t;};
const refusPortillons=()=>{const o=aQuai();return G.estop?'Arrêt d\'urgence enclenché.':!o?'Aucun bateau arrêté en gare.':!o.descendu||o.tq<T_SORTIE?'Les passagers sortent encore du bateau.':null;};
const refusDepart=()=>{const o=aQuai();return G.estop?'Arrêt d\'urgence enclenché.':!o?'Aucun bateau arrêté en gare.':G.portes||G.porteA>.05?(EAU.envoi?'L\'opérateur envoie encore des visiteurs.':'Portillons ouverts : fermez-les avant le départ.'):G.mont.length?'Des visiteurs montent encore.':!o.descendu?'Les passagers sortent encore du bateau.':!placeDevant()?'La ligne de frein après la gare est pleine.':null;};
// EAU.envoi (propriétaire 24/12 : « ou alors un envoi des visiteurs par opérateur, comme dans Menhir ») : mêmes étapes, sans portillon ; G.portes = l'opérateur fait signe de monter
function portillons(){if(G.portes){G.portes=false;log(EAU.envoi?'Envoi des visiteurs arrêté.':'Portillons fermés.');return;}const non=refusPortillons();if(non)return log(non,'warn');G.portes=true;aQuai().att=0;log(EAU.envoi?'L\'opérateur envoie les visiteurs au bateau.':'Portillons ouverts.');}
function departEau(){const non=refusDepart();if(non)return log(non,'warn');const o=aQuai();o.served=true;o.ferme=false;o.tq=0;if(o.seats.some(Boolean))G.stats.disp++;}
function pasPortillons(dt){
  G.porteA=clamp(G.porteA+(G.portes?dt:-dt)*1.6,0,1);const o=aQuai();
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
  if(!G.portes){if(!plein&&!o.ferme&&pret&&o.tq>=T_SORTIE){G.portes=true;o.att=0;}
    else if((o.seats.some(Boolean)&&(plein||o.ferme||!pret&&o.tq>T_SORTIE+T_ATTENTE*2))||(!G.plat.some(Boolean)&&o.tq>12&&bateaux.some(b=>b!==o&&b.seats.some(Boolean)))){if(!refusDepart())departEau();}} // vide : seulement pour laisser rentrer ceux qui tournent encore
  else{o.att=(o.att||0)+dt;if(plein||(o.att>T_ATTENTE&&o.seats.some(Boolean))){G.portes=false;o.ferme=true;}}}
// séparations des travées et portillons, un par rangée : ouverts, les vantaux se rabattent le long des séparations
function dessinPortillons(at,gl){if(EAU.envoi)return;const n=Math.ceil(EAU.seats/EAU.cols),U=Array.from({length:n},(_,r)=>QUAI.place(r*EAU.cols)).sort((a,b)=>a-b),d=n>1?(U[n-1]-U[0])/(n-1):.9,la=gl+.12,fond=gl+.45+(EAU.cols-1)*.55+.2,
    t=(a,b,c,w)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();};
  for(let i=0;i<=n;i++){const u=(i<n?U[i]:U[n-1]+d)-d/2;t(at(u,la),at(u,fond),'#4a4338',.12);t(at(u,la),at(u,fond),'#8b7a5f',.06);
    if(i<n){const a=G.porteA*Math.PI/2,l=d*.86,g=v=>at(u+.06+v*Math.cos(a),la+v*Math.sin(a)),c=at(u,la);t(g(0),g(l),'#2f3336',.2);t(g(.04),g(l-.04),G.portes?'#8fae78':'#c9cdca',.1); // vantail métallique, lisible au-dessus du quai (propriétaire 24/12)
      ctx.fillStyle='#2f3336';ctx.beginPath();ctx.arc(c[0],c[1],.13,0,7);ctx.fill();}}
  for(const [a,b] of [[0,U[0]-d/2],[U[n-1]+d/2,QUAI.long]])if(b>a)t(at(a,la),at(b,la),'#5b5143',.1);}
