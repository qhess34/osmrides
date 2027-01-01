'use strict';
/* ══════════ PANNES ET ENTRETIEN DES PARCOURS D'EAU (docs/ref/entretien.md) ══════════
   Équipements que l'attraction possède vraiment (tronçons d'OSM) : chaque lift, l'entraînement de la gare (tapis, plateau, roues ; aucun si la gare n'est qu'un canal), chaque ligne de frein. Usure, pannes, travaux et
   cartes du pupitre : engine/noyau/entretien.js, mêmes lois, durées et coûts que les montagnes russes. Un équipement en panne ou en révision s'arrête (bateaux.js : liftMarche, tapisAmont, freinLache) : les bateaux
   attendent derrière, sans se chevaucher.
   Bateaux : usure par tour et avarie (atelier.js). Sans local à treuil, l'équipe d'entretien les révise sur l'eau, en gare, hors exploitation : entrée fermée, plus aucun visiteur, bateau à l'arrêt.
   Ni bâtiment ni voie inventés. */
// usure par bateau : la même par minute de service qu'avec un train par minute (ESTIMÉ) ; les bateaux passent bien plus souvent, l'usure et la probabilité de panne d'un passage sont réduites d'autant
const PART_BATEAU=Math.min(1,intervallePossible()/60);
const risqueEau=(R,panne)=>Object.assign({panne},R,{parTour:R.parTour*PART_BATEAU,p:R.p*PART_BATEAU});
const occupe=(o,q)=>!absent(o)&&o.seats.some(Boolean)&&dans((o.s-EAU.len/2+L)%L,q.s0,q.s1); // bateau avec des passagers sur le tronçon q
const posteEau=q=>{const f=frameAt((q.s0+aval(q.s0,q.s1)/2)%L,mkF()),l=Math.hypot(f.R.x,f.R.z)||1,c=(QUAI?-QUAI.cote:1)*(EAU.channel/2+.8)/l;return [f.p.x+f.R.x*c,f.p.z+f.R.z*c];}; // au bord du canal, du côté opposé à la file (ESTIMÉ)
const ENTRAINE={tapis:'Tapis de la gare',planches:'Tapis de la gare',roues:'Roues de la gare',plateau:'Plateau tournant'};
const EQ_EAU=new Map(); // tronçon -> clé de son équipement
function equipementEau(q,cle,sorte,nom,id,dep,suite){const R=sorte==='frein'?USURES.frein:USURES.lift,T=TRAVAUX[sorte==='frein'?'frein':'lift'],bas=nom[0].toLowerCase()+nom.slice(1);EQ_EAU.set(q,cle);
  equipement({cle,id,nom,suite,u0:sorte==='frein'?40:45,risque:risqueEau(R,'panne'+id),poste:()=>posteEau(q),
    fix:{type:sorte+'Fix'+dep,label:'Dépannage : '+bas,bouton:sorte==='frein'?'Débloquer':'Dépanner',...T.fix,dit:nom+' : dépannage terminé.'},
    rev:{type:sorte+'Rev'+dep,label:'Révision : '+bas,bouton:'Réviser',...T.rev,ok:()=>!bateaux.some(o=>occupe(o,q))&&!(q===STATION&&G.mont.length),dit:nom+' : révision terminée.',aide:'Révision possible quand aucun bateau avec des passagers ne s\'y trouve'}});}
LIFTS.forEach((q,k)=>equipementEau(q,'lift'+(k+1),'lift',LIFTS.length>1?'Lift '+(k+1):'Lift','Lift'+(k+1),k+1,'les bateaux y restent arrêtés'));
if(QUAI&&ENTRAINE[typeGare()])equipementEau(STATION,'gare','gare',ENTRAINE[typeGare()],'Gare','','les bateaux n\'avancent plus en gare');
SECT.filter(q=>q.t==='frein').forEach((q,k)=>equipementEau(q,'frein'+(k+1),'frein','Frein '+(k+1),'Frein'+(k+1),k+1,'resté serré, il retient les bateaux'));
/* Passage d'un bateau d'un tronçon au suivant (son milieu) : l'équipement s'use, une panne peut être tirée ; un frein se bloque tout de suite, un lift ou la gare quand le bateau y a parcouru une part tirée au sort */
function passageEquip(o){if(G.sandbox||o.at)return;const c=(o.s-EAU.len/2+L)%L,q=secAt(c)||null;
  if(o.sec!==q){const debut=o.sec===undefined,cle=EQ_EAU.get(q);o.sec=q;o.panneA=-1;if(debut||!cle)return;
    useEquip(cle);if(!equipArrete(cle)&&tirePanne(cle))o.panneA=q.t==='frein'?0:aval(q.s0,q.s1)*rnd(.2,.8);}
  if(o.panneA>=0&&aval(q.s0,c)>=o.panneA){const e=equip(EQ_EAU.get(q));for(const b of bateaux)if(b.sec===q)b.panneA=-1; /* une seule panne : pas une autre, déjà tirée, juste après le dépannage */if(!equipArrete(e.cle))tombeEnPanne(e.cle,'Panne : '+e.nom[0].toLowerCase()+e.nom.slice(1)+', '+e.suite+'.');}}
/* ── Révision des bateaux sur l'eau, sans local à treuil ── */
const REV_MIN=ENTRETIEN.revoir/2; // usure à partir de laquelle l'équipe s'en occupe pendant la fermeture (ESTIMÉ)
const horsExploitation=()=>!G.open&&!G.queue.length&&!G.plat.some(Boolean)&&!(G.platR||[]).some(Boolean)&&!G.mont.length&&!G.walkers.some(k=>k.kind==='wait')&&!bateaux.some(o=>o.seats.some(Boolean));
const aEntretenir=o=>o.hs||o.wear>=REV_MIN;
const accessible=o=>o.v<.01&&(EAU.arret?aQuai()===o:!gareMarche()&&dansGare(o)!=null); // arrêté le long du quai : l'équipe l'atteint sans treuil
const nomBateau=o=>'Bateau '+(o.i+1);
function pasRevisionEau(dt){if(ATL||!QUAI||G.sandbox)return;const R=bateaux.filter(o=>o.rev>0);
  for(const o of R){o.rev-=dt;if(o.rev<=0)finRevision(o,nomBateau(o)+' révisé.');}
  if(R.length||!horsExploitation()){if(R.length&&!EAU.arret&&!bateaux.some(o=>o.rev>0)&&bateaux.some(aEntretenir))log('Bateaux en gare révisés : remettez '+(PLATEAU?'le plateau':'la gare')+' en marche pour amener les suivants.');return;}
  for(const o of bateaux)if(aEntretenir(o)&&accessible(o))debutRevision(o,nomBateau(o),ENTRETIEN.duree,ENTRETIEN.prix);} // tous ceux que la gare tient, ensemble
// gare à l'arrêt, opérateurs en automatique : un bateau hors service repart à vide ; pendant la fermeture, le bateau révisé laisse sa place au suivant
const cedeLeQuai=o=>!o.seats.some(Boolean)&&!o.rev&&(horsExploitation()?!G.sandbox&&!aEntretenir(o)&&bateaux.some(b=>b!==o&&aEntretenir(b)):o.hs);
const parEquip=q=>{const c=EQ_EAU.get(q),p=apres(q);return !!c&&equipArrete(c)||!!p&&parEquip(p);}; // arrêté par sa panne ou sa révision, ou par celle du convoyeur où il déverse (bateaux.js)
const immobilise=o=>parEquip(secAt((o.s-EAU.len/2+L)%L)); // retenu par un équipement en panne
extension({nom:'aquatique',
  step(dt){pasRevisionEau(dt);for(const o of bateaux)passageEquip(o);},
  revisionEnCours(){const o=bateaux.find(o=>o.rev>0);if(!o)return false;const u=dansGare(o);return u==null?false:QUAI.at(u,PLATEAU?EAU.width/2+.5:-(EAU.channel/2+.6));}, // place de l'équipe, au bord du bateau
  alarme:()=>G.estop||enPanne().length>0,
  bilan:()=>G.sandbox||!QUAI?[]:[['Bateaux révisés',G.stats.rev||0],['Bateaux mis hors service',G.stats.avaries||0]],
  // page du lieu (docs/ref/lieu-complet.md étape 3) : ce que l'attraction sait d'elle ; un bateau hors service tourne à vide sans arrêter les autres (loi sans champ panne)
  profilLieu(){const S=bateaux.filter(o=>!absent(o)&&!(o.rev>0)),tour=lapsMes.length?lapDur():L/EAU.current;
    return {capacite:EAU.seats,placesQuai:EAU.seats+BRES.length,prix:PRIX_EAU,tour,tourMesure:lapsMes.length>0,intervalle:intervalleMes()||Math.max(intervallePossible(),tour/Math.max(1,S.length)),enLigne:S.length,trainsTotal:bateaux.length,
      ...profilEquip(),trains:S.map(o=>({i:o.i,usure:o.wear,hs:!!o.hs,panne:''})),train:{parTour:ENTRETIEN.parTour,revoir:ENTRETIEN.revoir,seuil:ENTRETIEN.seuil,plage:ENTRETIEN.plage,p:ENTRETIEN.p,loi:'lin',hs:100}};},
  attenteLieu:()=>({quai:G.plat.filter(Boolean).length+(G.platR||[]).filter(Boolean).length,abord:bateaux.reduce((n,o)=>n+o.seats.filter(Boolean).length,0)}),
  repriseLieu(e){repriseEquip(e);for(const t of Array.isArray(e.trains)?e.trains:[]){const o=bateaux[t.i];if(!o)continue;if(isFinite(t.usure))o.wear=clamp(+t.usure,0,100);o.hs=!!t.hs;}}});
