'use strict';
/* ══════════ SÉLECTION D'UN BATEAU : clic sur le bateau ou sur sa case au pupitre, avec ou sans local de maintenance (docs/ref/aquatique.md) ══════════
   Avec un local (atelier.js), le bateau sélectionné est celui à sortir : plus personne n'y monte. Sans local, la sélection montre le bateau et son état ; elle ne change rien au service.
   La caméra peut suivre un bateau (boutons de la carte, case du pupitre) ; un clic sur le bateau le sélectionne sans déplacer la carte. */
G.atelier={sel:-1}; // numéro du bateau sélectionné, -1 : aucun (nom gardé pour les parties enregistrées)
const choisi=o=>G.atelier.sel===o.i,lieuBateau=o=>o.at?poseAtelier(o):frameAt((o.s-EAU.len/2+L)%L,mkF()).p; // point {x, z} de son milieu, sur l'eau, au treuil ou au local
// où est le bateau, lu dans la simulation ; c : 'gare', 'arret' (immobile ailleurs) ou 'marche', pour la couleur de sa case
function etatBateau(o){const c=(o.s-EAU.len/2+L)%L,q=secAt(c),arret=o.v<.01,f=FREINS.findIndex(f=>dans(o.s,f.s0,(f.hp+.02)%L)),r=(t,k)=>({t,c:k||(arret?'arret':'marche')});
  if(q&&q===STATION)return r(EAU.arret&&aQuai()===o?'à quai':'en gare','gare');
  if(f>=0)return r((arret?'arrêté au frein ':'sur le frein ')+(f+1));
  if(q&&q.t==='lift')return r((arret?'arrêté sur le lift ':'sur le lift ')+(LIFTS.indexOf(q)+1));
  if(enDescente(o))return r('dans une descente');
  return r(!arret?'en parcours':o.held>=0?'en attente avant une descente':'arrêté dans le canal');}
const passagers=o=>{const n=o.seats.filter(s=>s&&s.on).length;return n?n+(n>1?' passagers':' passager')+' pour '+EAU.seats+' places':'aucun passager';};
// au local de maintenance (propriétaire, 30/12 : un bateau en réparation se clique aussi) : le sélectionner ne fait que montrer où il en est
const etatLocal=o=>o.at.e!=='stock'?'au treuil':o.at.k<0&&o.at.rev>0?'en réparation, encore '+Math.ceil(o.at.rev)+' s':o.at.rev>0?'stocké, à réviser':'au local, révisé';
function selectionne(i){if(!bateaux[i])return;const o=bateaux[i];
  G.atelier.sel=choisi(o)?-1:i;if(!choisi(o))return;
  log('Bateau '+(i+1)+' sélectionné'+(o.at?' : '+etatLocal(o)+'.':ATL?' (usure '+Math.round(o.wear)+' %'+(o.hs?', hors service':'')+') : les opérateurs n\'y font plus monter.':' : '+etatBateau(o).t+', '+passagers(o)+'.'));}
extension({nom:'aquatique',
  // case du pupitre : bateau sélectionné et suivi par la caméra (noyau/carte.js) ; de nouveau : ni l'un ni l'autre
  actions:{bateauSel(i){i=+i;const o=bateaux[i];if(!o)return;const suivi=cam.follow===i,les2=suivi&&choisi(o);if(les2||!choisi(o))selectionne(i);if(les2||!suivi)suivre(i);}},
  boutonsCamera:()=>boutonsSuivi(bateaux.map(o=>'B'+(o.i+1)),'un bateau'),
  suivi:i=>bateaux[i]?lieuBateau(bateaux[i]):null,
  clicCarte(x,z){let b=null,m=EAU.len/2+.2;for(const o of bateaux){const q=lieuBateau(o),d=Math.hypot(q.x-x,q.z-z);if(d<m||b&&d<m+.01&&o.at&&b.at&&o.at.k>b.at.k){m=d;b=o;}}if(b)selectionne(b.i);}}); // clic sur un bateau (propriétaire, 24/12), au local compris ; empilés sur une étagère : celui du dessus
