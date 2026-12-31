'use strict';
/* ══════════ TRAINS, ZONES DU CIRCUIT (repères OSM de la voie, engine/voies/trace.js) ══════════ */
const BOB=SITE.kind==='bob',INV=SITE.kind==='inverted',STL=SITE.kind==='steel',PH_DEF={roll:.098,drag:.0006,vmin:3},PH=Object.assign({},PH_DEF,SITE.phys);
// Écartement des rails d'une voie acier (m) : réglage SITE.track.gauge, sinon tag OSM gauge de la voie (OSM.gauge), sinon 1,24 (ESTIMÉ). Largeur du wagon sans réglage car.w : écartement connu + 20 cm (ESTIMÉ), sinon 1,24.
const GAUGE_LU=+(SITE.track&&SITE.track.gauge)||+OSM.gauge||0,STL_GAUGE=GAUGE_LU||1.24,CAR_W=SITE.car.w||(STL&&GAUGE_LU?+(GAUGE_LU+.2).toFixed(2):1.24);
const ST_Y=OSM.cps[0][1],CAR=SITE.car.len,NCARS=SITE.car.n,TLEN=CAR*NCARS,CSEATS=SITE.car.seats||2,SEATS=NCARS*CSEATS;
// Place r (0…CSEATS-1) d'un wagon : [décalage le long du wagon, décalage latéral]. Côte à côte par rangées de 2, ou l'un derrière l'autre (car.inline).
// car.abreast : nombre de places côte à côte par rangée (défaut 2 ; ex. 4 pour un wagon de coaster inversé, une seule rangée).
// car.rows (propriétaire 10/12, éditeur : liste 1 à 4) : nombre de rangées de places, l'une derrière l'autre ; places par rangée déduites (arrondi au-dessus) ; prioritaire sur abreast et inline.
// Absent : comportement d'avant (abreast / inline). Avec car.rows et des lapbars : une lapbar par rangée (RES_PER 'row', plus bas).
// car.cols (propriétaire 18/12, éditeur : liste « Places côte à côte par rangée » 1 à 4) : places côte à côte dans une rangée ; rangées l'une derrière l'autre déduites (arrondi au-dessus) ;
// prioritaire sur rows, abreast et inline. cols = 1 : places en ligne, l'une derrière l'autre (même géométrie que car.inline, Trace du Hourra).
const S_COLS0=SITE.car.cols>=1?Math.min(Math.round(SITE.car.cols),CSEATS,4):0;
const S_ROWS0=!S_COLS0&&SITE.car.rows>=1?Math.min(Math.round(SITE.car.rows),CSEATS):0;
const S_COLS=S_COLS0||(S_ROWS0?Math.ceil(CSEATS/S_ROWS0):SITE.car.inline?1:Math.min(SITE.car.abreast||2,CSEATS)),S_ROWS=Math.ceil(CSEATS/S_COLS);
const S_INL=S_COLS0?S_COLS0===1:!!SITE.car.inline; // places en ligne : car.cols = 1, sinon l'ancien car.inline (lu tel quel)
// car.inline : places réparties sur la longueur utile du wagon (≈ 45 % chacune pour deux places), un peu en arrière pour laisser la lapbar devant le passager avant.
// car.pitch : écart (m) d'axe à axe entre deux places l'une derrière l'autre (car.inline), centrées sur le wagon ; sans pitch : ≈ 45 % de la longueur.
// car.pitch ramené pour que toutes les places tiennent dans le wagon (0,5 m de marge ; sans effet sur 2 places en ligne de Hourra).
const S_PITCH=SITE.car.pitch&&S_ROWS>1?Math.min(SITE.car.pitch,Math.max(.2,(CAR-.5)/(S_ROWS-1))):0;
const seatOff=r=>{const c=r%S_COLS,w=Math.floor(r/S_COLS),d=Math.min(.66*(S_ROWS-1),CAR-.5);return [S_ROWS<2?0:S_INL?(S_PITCH?S_PITCH*((S_ROWS-1)/2-w):CAR*.45*(.5-w/(S_ROWS-1))*(S_ROWS>2?2*(S_ROWS-1)/S_ROWS:1)-.05):d/2*(1-2*w/(S_ROWS-1))-.03,S_COLS>2?(c-(S_COLS-1)/2)*.6:S_COLS>1?(c?.33:-.33):0];};
// Sécurités des passagers : SITE.car.restraint = 'lapbar' | 'otsr' (harnais par-dessus les épaules) | 'belt' ; SITE.car.restraintPer = 'seat' | 'row' | 'group' | 'car' (une barre par place, par rangée, par groupe de car.group rangées à la suite, ou commune au wagon).
// Défauts par SITE.kind : wood → lapbar par place (Zeus, propriétaire), bob → lapbar par wagon (Trace du Hourra, propriétaire), inverted → otsr par place (OzIris), steel → otsr par place (Goudurix, estimé, à confirmer).
// car.rows donné avec des lapbars : une lapbar par rangée de places ('row', propriétaire 10/12 : 4 places en 2 rangées = 2 lapbars), ouverte et fermée avec son wagon (t.rc).
// car.restraintPer 'group' + car.group = N (propriétaire 18/12, éditeur : liste « Une lap bar pour ») : une lapbar pour N rangées à la suite (N places en ligne quand cols = 1 :
// « deux paires l'une derrière l'autre par wagon » = 4 places en ligne, group 2, 2 lapbars par wagon) ; barre devant la première place du groupe (dessin.js RES_BARS).
// RES_GRP = rangées couvertes par une lapbar ('row' : 1 ; 'group' : N borné à 1…S_ROWS).
const RES_KIND=SITE.car.restraint||({wood:'lapbar',bob:'lapbar',inverted:'otsr',steel:'otsr'})[SITE.kind]||'lapbar',RES_PER0=SITE.car.restraintPer||((S_ROWS0||S_COLS0)&&RES_KIND==='lapbar'?'row':SITE.kind==='bob'?'car':'seat');
const RES_GRP=RES_PER0==='group'?Math.max(1,Math.min(S_ROWS,Math.round(SITE.car.group)||2)):1,RES_PER=RES_PER0==='group'&&RES_GRP===1?'row':RES_PER0;
const RES_N=RES_PER==='car'?1:RES_PER==='row'||RES_PER==='group'?Math.ceil(S_ROWS/RES_GRP):CSEATS,RES_T=1.5,RES_AIR=.5,RES_NAME={lapbar:'lapbars',otsr:'harnais',belt:'ceintures'}[RES_KIND]||'lapbars'; // RES_T : durée d'ouverture / de fermeture (s, estimée)
// Lift (propriétaire 10/12) : SITE.lift = {type, v} (GAME.site.lift, fenêtre du lift dans l'éditeur). type 'chain' (chaîne à taquets, cliquetis des anti-retours) ou 'tyre'
// (roues de traction : pneus motorisés qui pincent le train, pas de chaîne ni d'anti-retour) ; v = vitesse du lift (m/s), plafond de la vitesse du train sur le lift.
// Absent = chaîne à 5,5 m/s (comportement d'avant). OSM : aucun tag documenté pour le type de lift (wiki roller_coaster:track, 10/12) : chaîne par défaut.
// Roue : 8 m/s et 4 m/s² ESTIMÉS (un lift à roues monte en général plus vite qu'une chaîne) ; chaîne : 3 m/s² (valeur d'avant).
const LIFT_DEF={chain:{v:5.5,acc:3},tyre:{v:8,acc:4}},LIFT_VL=[2,12]; // LIFT_VL : bornes de la vitesse réglable (m/s, ESTIMÉES ; schema.js SL.liftV)
const liftCfg=()=>{const o=SITE.lift||{},type=o.type==='tyre'?'tyre':'chain',d=LIFT_DEF[type];return {type,v:+o.v>0?clamp(+o.v,LIFT_VL[0],LIFT_VL[1]):d.v,acc:d.acc,def:d.v};};
const LIFT=liftCfg();
// Arrêt en gare : SITE.stopBack m avant la fin de gare ; si l'arrière du train dépasserait alors du bâtiment de gare (SITE.stationPoly), le train avance d'autant
// (au plus jusqu'à la fin de gare TAG.st1) : un train long dans une gare courte reste sous le toit, portillons compris.
// Arrêt en gare : st1 - SITE.stopBack ; repère OSM « stp » (editor/import-osm.js : fin du dernier tronçon tagué station quand la gare est prolongée par des
// tronçons d'un autre type, « moving » d'OzIris, issue #13) : la tête s'arrête là (SITE.stopBack ignoré) ; puis avancé si l'arrière dépasse du bâtiment.
// Quai lu dans OSM (osmrides#57 point 3, #68 ; docs/ref/quai.md) : zone fermée railway=platform d'OSM.feats qui contient le milieu de la gare (st0-st1) ; null sans elle.
const pinP=(P,x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>z)!==(P[j][1]>z)&&x<(P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;return c;};
const QUAI_OSM=(()=>{const f=frameAt((TAG.st0+TAG.st1)/2,mkF()),Q=(OSM.feats||[]).find(o=>o.k==='railway=platform'&&o.c&&o.p&&o.p.length>3&&pinP(o.p,f.p.x,f.p.z));return Q?Q.p:null;})();
// Avec un quai OSM : même règle, l'arrière du train restant sur le quai (marge 0,3 m), mais avancé au plus jusqu'au bout du quai (marge 0,3 m), au-delà de st1 s'il le faut
// (gare taguée station plus courte que le train) ; sans quai OSM : bâtiment SITE.stationPoly, au plus jusqu'à st1 (inchangé).
function stationStop(){const s0=TAG.stp!=null?TAG.stp:TAG.st1-(SITE.stopBack||0),Q=QUAI_OSM,P=Q||SITE.stationPoly;if(!P||P.length<3)return s0;
  const f=mkF();let a=null;for(let q=-8;q<=TAG.st1;q+=.1){frameAt(q,f);if(pinP(P,f.p.x,f.p.z)){a=q;break;}}if(a===null)return s0;
  if(Q){let e=a;for(let q=a;q<=a+TLEN+60;q+=.1){frameAt(q,f);if(!pinP(Q,f.p.x,f.p.z))break;e=q;}return Math.min(e-.3,Math.max(s0,a+.3+TLEN));}
  return a+TLEN-s0>.1?Math.min(TAG.st1,a+.3+TLEN):s0;} // dépassement de plus de 10 cm : on avance (marge 0,3 m)
/* Valeurs déduites (osmrides#53, décision du propriétaire : SITE ne les donne plus, l'éditeur ne sert qu'à corriger un cas particulier ; priorité GAME.site > SITE > déduction) :
   - dropAfter : distance entre le haut du lift (S_LIFT1) et le point où la voie redescend, déduite du profil des hauteurs : début de la première descente, premier point après le haut du lift
     d'où la voie perd au moins 1 m sur les 5 m suivants (pente de 0,2, seuil ESTIMÉ ; sert au cri des passagers ; un plateau ou une pente douce ne compte pas). Sans lift : 14 m (valeur d'origine du moteur).
   - loadSide : voir quai.js (côté de la file par rapport à la voie de gare).
   Les valeurs déduites sont exposées dans DEDUIT (éditeur, comparaison avec SITE). */
/* Arrêt dans la zone de freinage ZF (S_HOLD), même règle que les autres zones : fin de la zone lue dans OSM (repère fin), sinon 4 m avant la gare ; pont droit : bout du
   rail de transfert (tr1 - yard.post) ; ramené 0,6 m (ESTIMÉ) avant un aiguillage en amont de la gare (yard.back) qui commence dans la zone. SITE.holdBack : ignoré. */
function holdStop(){const Y=SITE.yard||{},P=(SITE_BASE.yard||Y).post;if(Y.device==='traverser'&&Y.at!=='pont'&&TAG.tr1!=null)return TAG.tr1-(P!=null?P:.6);
  let s=TAG.fin!=null?TAG.fin:L-4;if(Y.back&&Y.device!=='traverser'&&(Y.at==null||Y.at==='station'||Y.at==='St')&&Y.b>0){const a=S_ST-Y.b+L;if(a>TAG.brk&&a-.6<s)s=a-.6;}return s;}
const D_DROP=(()=>{if(TAG.lift1==null)return null;const a=TAG.lift1;for(let s=a;s<=a+150&&s<L-6;s+=.5)if(hAt(s)-hAt(s+5)>=1)return +(s-a).toFixed(1);return null;})(); // première descente : première pente soutenue après le haut du lift (>= 1 m perdu sur 5 m, 0,2 de pente : seuil ESTIMÉ)
const S_ST=stationStop(),S_LIFT0=TAG.lift0,S_LIFT1=TAG.lift1,S_REL=S_LIFT1+TLEN*.75,S_BRK=TAG.brk,S_HOLD=holdStop(),S_DROP=S_LIFT1+(SITE.dropAfter!=null?SITE.dropAfter:D_DROP!=null?D_DROP:14);

/* Autres lifts du circuit (repères l<k>a / l<k>b, k = 2, 3… : tronçons lift_hill séparés du premier) : même type, même vitesse et même commande au pupitre que le premier ; script : « Lift<k> ».
   Le train y est tiré de l'entrée de sa tête (a) jusqu'à ce que les trois quarts du train aient passé le haut (b), comme sur le premier. */
const LIFTX=Object.keys(TAG).filter(k=>/^l\d+a$/.test(k)).map(k=>({id:'Lift'+k.slice(1,-1),n:+k.slice(1,-1),a:TAG[k],b:TAG[k.slice(0,-1)+'b']})).filter(o=>o.b>o.a).sort((p,q)=>p.a-q.a),liftX=s=>LIFTX.find(o=>s>=o.a&&s<o.b+TLEN*.75);
/* Faisabilité du profil (osmrides#53 lot 2, éditeur) : le train part du haut du lift (S_REL, à la vitesse du lift LIFT.v) et suit la gravité jusqu'au début de la première zone de freinage,
   avec l'accélération de exploitation.js (pente, roulement, traînée ; usure 30, ESTIMÉE), sans le plancher de vitesse PH.vmin. Rend la vitesse la plus basse et son abscisse ;
   « bloque » = le train s'arrêterait (ou ne dépasserait pas PH.vmin) avant la fin : profil infaisable. Estimation, hors freins de bloc et trim. null sans lift. */
function faisabilite(){if(S_LIFT1==null)return null;const end=typeof BZ0!=='undefined'&&BZ0.length?BZ0[0]:S_BRK!=null?S_BRK:L-4,ds=.25;let e=LIFT.v*LIFT.v/2,vm=LIFT.v,sm=S_REL;
  for(let s=S_REL;s<end;s+=ds){const v=Math.sqrt(Math.max(0,2*e)),a=-9.81*(hAt(s)-hAt(s-TLEN))/TLEN-(PH.roll+30*.0003)-PH.drag*v*v;e+=a*ds;if(e<0)e=0;if(liftX(s))e=Math.max(e,LIFT.v*LIFT.v/2);const w=Math.sqrt(2*e);if(w<vm){vm=w;sm=s;}}
  return {vMin:+vm.toFixed(2),s:+sm.toFixed(1),sOrig:+(sm*PROF.L0/L).toFixed(1),bloque:vm<PH.vmin,vmin:PH.vmin,fin:+end.toFixed(1)};}
// Repères lus dans OSM par l'import (editor/import-osm.js) (roller_coaster:track), zones de freinage dans l'ordre de marche : blkN / bzN = arrêt / début des zones suivies d'un canton,
// brk / fin = début / fin de la dernière zone avant la gare (ou avant le rail du pont) ; tr0/tr1 = rail de transfert (pont transbordeur) ; pre0/pre1 = zone entre le pont et la gare.
// Impasse (REBS, engine/voies/trace.js) : le train s'arrête REB_BUT m avant le butoir (ESTIMÉ), quel que soit le bout de la zone de freinage dans OSM.
const REB_BUT=.6;for(const k in TAG)if(/^blk\d+$/.test(k)){const q=REBS.find(o=>TAG[k]>o.a&&TAG[k]<=o.r+.3);if(q)TAG[k]=Math.min(TAG[k],q.r-REB_BUT);}
const BLK=Object.keys(TAG).filter(k=>/^blk\d+$/.test(k)).map(k=>TAG[k]).sort((a,b)=>a-b); // freins de bloc en parcours
const BZ0=BLK.map(b=>{const k=Object.keys(TAG).find(q=>/^blk\d+$/.test(q)&&TAG[q]===b),a=TAG['bz'+k.slice(3)];return a!=null&&a<b?a:b-9;}); // début de chaque zone de frein de bloc (OSM, sinon 9 m avant l'arrêt)
// courbure signée (virage à droite > 0) : sert au balancement des bobs dans la gouttière
const KAP=TR.map((f,i)=>{const a=TR[(i-2+N)%N].T,b=TR[(i+2)%N].T;return ((b.x-a.x)*f.R.x+(b.z-a.z)*f.R.z)/(4*DS);});
/* Zones de freinage (propriétaire, 26/11, #57 point 4) : toutes ordinaires, « Frein 1…n » dans l'ordre de marche, chacune attend que la section suivante soit libre.
   Ids : B1…Bn (BLK, suivies d'un canton), ZF = B<n+1> (dernière avant la gare ou le rail du pont : S_BRK → S_HOLD), ZP = B<n+2> (entre le pont et la gare, si OSM la donne :
   repères pre0/pre1, PSB_A → S_PSB ; le train y attend la gare libre). BI(z) : indice dans BLK, sinon -1. Anciens ids 'Fin' / 'Pre' : seulement
   les anciennes sauvegardes (Z_OLD) ; plus lus dans SITE (zones, catwalks, yard.at). SITE.preBrake et SITE.holdBack (anciennes clés) : ignorés. */
const ZF='B'+(BLK.length+1),ZP='B'+(BLK.length+2),Z_OLD={Fin:ZF,Pre:ZP},BI=z=>{const m=/^B(\d+)$/.exec(z),i=m?m[1]-1:-1;return i<BLK.length?i:-1;};
const PSB=TAG.pre0!=null&&TAG.pre1!=null,S_PSB=PSB?Math.min(TAG.pre1,L-.5):L,PSB_A=PSB?(TAG.pre0<S_PSB-TLEN?TAG.pre0:S_PSB-(TLEN+.5)):L;
if(PSB&&PSB_A<S_HOLD+1)throw new Error('Repères pre0/pre1 : pas de place entre la zone de freinage précédente et la gare');
/* Zones toutes équivalentes (propriétaire, issue #36) : la gare est une zone d'attente comme les autres ; entre deux zones d'attente consécutives, un canton ordinaire ;
   le garage est branché sur une zone d'attente quelconque du circuit, YZ = SITE.yard.at : 'St' (gare) ou 'B<k>' (frein k) ; alias compatibles 'station' = 'St',
   'brake' = ZF (alias toléré, à remplacer par 'B<k>' dans SITE). ANCH = point d'arrêt de l'avant du train dans cette zone (point de raccordement).
   Pont transbordeur droit : seulement sur ZF (sa géométrie suit le rail de transfert OSM, S_HOLD). Aiguillage en amont (yard.back) : gare ou zone à marche arrière (contrôle après ZONES). */
// Déclaration à la couche « voies » (engine/voies/reseau.js) : longueur des trains, hauteur du garage, zones d'attente dans l'ordre de marche, raccordement du garage.
(()=>{const YD=SITE.yard;const YZ=(a=>a==null||a==='station'?'St':a==='brake'?ZF:String(a))(YD.at),k=/^B(\d+)$/.exec(YZ);
// pont transbordeur ENTRE LA GARE ET LE LIFT (yard.at:'pont', osmrides#74) : le rail mobile OSM du circuit (OSM.movs) porte le train ; c'est une zone de freinage 'RB' avant le lift
// (freins serrés au pupitre : le train s'y arrête, le pont l'emporte). Point d'arrêt à 0,6 m (ESTIMÉ) du bout du rail.
const f=mkF(),sDe=q=>{let b=0,d=1e9;for(let s=S_ST-1;s<=S_LIFT0+1;s+=.05){frameAt(s,f);const e=Math.hypot(f.p.x-q[0],f.p.z-q[1]);if(e<d){d=e;b=s;}}return d<1.5?b:null;}; // bouts du way projetés sur le circuit du moteur
// le bout du rail et le pied du lift sont le même nœud d'OSM : un écart d'arrondi de moins de 1 m est ramené au pied du lift (Pégase Express : 0,4 m)
const M=YZ==='pont'&&(OSM.movs||[]).map(m=>{const a=sDe(m.p[0]),b=sDe(m.p[m.p.length-1]);return {s:[a,b!=null&&b>S_LIFT0&&b<S_LIFT0+1?S_LIFT0:b]};}).find(m=>m.s[0]!=null&&m.s[1]!=null&&m.s[0]>=S_ST-.3&&m.s[1]>m.s[0]+1&&m.s[1]<=S_LIFT0+.3);
if(YZ==='pont'&&!(M&&YD.device==='traverser'&&YD.single&&(YD.lanes||[]).length))throw new Error('SITE.yard.at « pont » : il faut un pont à rail unique, des voies et un rail moving OSM entre la gare et le lift');
if(!M&&YZ!=='St'&&!(k&&+k[1]>=1&&+k[1]<=BLK.length+(PSB?2:1)))throw new Error('SITE.yard.at : zone d\'attente inconnue « '+YD.at+' » (St, B1…B'+(BLK.length+(PSB?2:1))+', ou les alias station / brake)');
if(YD.device==='traverser'&&(YD.lanes||[]).length&&YZ!==ZF&&!M)throw new Error('SITE.yard : pont transbordeur droit seulement sur la zone de freinage qui précède le pont (at:\'brake\')');
  const fr=(id,s,o)=>Object.assign({id,s,dit:'le frein '+id.slice(1)},o);
  if(S_LIFT1!=null)VOIES.retenue={s:S_LIFT1-4,tient:t=>!!t.wait}; // haut du lift : retient un train (updateRun), en plus des zones d'attente
  Object.assign(VOIES,{long:TLEN,hauteur:ST_Y,raccord:M?'RB':YZ,pont:M?{a:M.s[0],b:M.s[1]}:null,
    attentes:[{id:'St',s:S_ST,dit:'la gare',conseil:' (passez au besoin une zone de freinage en MANU, à l\'arrêt, pour retenir l\'autre train).'}]
      .concat(BLK.map((b,i)=>fr('B'+(i+1),b,{bloc:true})),(M?[{id:'RB',s:M.s[1]-.6,dit:'le rail du pont',conseil:'.'}]:[]),[fr(ZF,S_HOLD)],PSB?[fr(ZP,S_PSB)]:[])});})();
