'use strict';
/* ══════════ ZONES DES MONTAGNES RUSSES (commande commune : engine/voies/zones.js ; docs/manoeuvres.md, « Principe de commande ») ══════════
   Le joueur commande des zones, jamais des trains : St (gare), Lift, B1…Bm (zones de freinage « Frein 1…m », ordre de marche : train.js ZF, ZP), RA / RB (pont droit :
   rail A du circuit, rail B du chariot), L1…Ln (voies de garage). Chaque zone a des freins (G.zk[z] = serrés) et, selon SITE.zones,
   des moteurs (pneus / roues de propulsion) : bouton Avancer au pupitre (pas de Reculer, #58 point 7 ; Arrêt seulement sur une zone sans freins, serrer les freins arrête déjà) ;
   moteurs de la gare : dessinés, commandés par le seul bouton Départ. Les zones de freinage B*, RA sont en AUTO par défaut (cantonnement) ;
   le joueur peut passer chacune en MANU (G.zm[z]) : ses freins et moteurs obéissent alors au pupitre. Gare, rail B et voies : toujours manuels.
   SITE.zones : { <zone ou groupe B / L> : {brake, drive} } (drive : true | 'fwd' | false) ; défauts : freins et moteurs partout, zones suivies d'un canton en marche avant seule
   (drive:'fwd', propriétaire 2026-11-17 : roues de propulsion, marche avant seule ; disposition ESTIMÉE ; true et 'fwd' se commandent pareil depuis la fin de l'AR). */
const Z_ANC=Object.fromEntries(Object.entries(Z_OLD).map(([a,b])=>[b,a])); // ZF → 'Fin', ZP → 'Pre' : seulement la signature des anciennes sauvegardes (plus lus dans SITE)
const ZCFG=z=>Object.assign({brake:true,drive:BI(z)>=0?'fwd':true},SITE.zones&&SITE.zones[z.replace(/\d+$/,'')],SITE.zones&&SITE.zones[z]);
/* Entraînement d'une zone (propriétaire 11/12 : « choisir roues ou lift sur les zones de frein et la station » ; docs/ref/editeur.md) : SITE.zones.<z>.drive (gare : SITE.station.drive,
   prioritaire sur SITE.zones.St.drive) = false | 'none' (aucun : frein seul) | true | 'fwd' (roues, comportement d'avant : aucune vitesse d'entraînement) | 'tyre' | 'chain'
   | {type:'none'|'tyre'|'chain', v, a}. Avec 'tyre' / 'chain' (ou l'objet), la zone entraîne le train à la vitesse v (m/s) avec l'accélération a (m/s²) en AUTO, puis le relâche
   quand sa queue a quitté la zone : roues (pneus qui pincent le train) = vitesse ramenée vers v dans les deux sens ; chaîne (taquets) = le train n'est que tiré jusqu'à v
   (un train plus rapide passe sur les taquets ; anti-recul : jamais de marche arrière). Défauts ESTIMÉS (DRV_DEF) ; bornes DRV_VL, DRV_AL (schema.js SL.drvV, SL.drvA).
   drvCfg(d) → {type, v (0 = aucune vitesse d'entraînement : comportement d'avant), acc}. Z.drive reste vrai / faux (pupitre : bouton AVANCER) ; Z.drv = entraînement normalisé. */
const DRV_DEF={tyre:{v:4,acc:2},chain:{v:3,acc:1}},DRV_VL=[1,12],DRV_AL=[.5,5]; // ESTIMÉS : roues 4 m/s et 2 m/s² (relance d'un frein), chaîne 3 m/s et 1 m/s² (chaîne de transfert)
function drvCfg(d){const o=d&&typeof d==='object',ty=o?d.type:d,type=ty==='chain'?'chain':ty===false||ty==='none'||ty==null?'none':'tyre';
  if(type==='none')return {type,v:0,acc:0};const D=DRV_DEF[type],neu=o||ty==='tyre'||ty==='chain';
  return {type,v:neu?(+(o&&d.v)>0?clamp(+d.v,DRV_VL[0],DRV_VL[1]):D.v):0,acc:+(o&&d.a)>0?clamp(+d.a,DRV_AL[0],DRV_AL[1]):D.acc};}
const zDrv=Z=>{if(Z.id==='St'&&SITE.station&&SITE.station.drive!==undefined)Z.drive=SITE.station.drive;Z.drv=drvCfg(Z.drive);Z.drive=Z.drv.type==='none'?false:Z.drive==='fwd'?'fwd':true;return Z;};
const ZONES=[{id:'St',name:'Gare',sec:'st'},{id:'Lift',name:'Lift',sec:'lift'}]
  .concat(BLK.map((_,i)=>({id:'B'+(i+1),name:'Frein '+(i+1),sec:'brk',auto:true,bloc:true})),[{id:ZF,name:'Frein '+ZF.slice(1),sec:'brk',auto:true}],
    SG?[{id:'RB',name:YD.railName||'Rail du pont',sec:'brk',auto:true}]:TRAV?[{id:'RA',name:RA?RAS:'Rail du parcours',sec:'brk',auto:true},{id:'RB',name:'Rail du chariot',sec:'brk'}]:[],
    PSB?[{id:ZP,name:'Frein '+ZP.slice(1),sec:'brk',auto:true}]:[],
    LANES.map((l,j)=>({id:'L'+(j+1),name:LANES.length>1?'Voie '+(j+1):l.name,sec:'gar'})))
  .map(Z=>Z.id==='Lift'?Z:zDrv(Object.assign(Z,ZCFG(Z.id),Z.id==='St'?{brake:false}:{},Z.sec==='gar'?{brake:false,drive:false}:{}))); // voies : bouton unique « Envoyer le train » #zL<k>_d (issues #11 et #61, laneDispatch dans engine/voies/garage.js), freins automatiques sans bouton
/* Frein de ralentissement (SITE.zones.B1.trim:{v}) : en passage normal (zone en AUTO, canton suivant libre), le train y est ramené à la vitesse v (m/s) puis continue ; il s'arrête
   seulement si le canton suivant est occupé ou si les freins sont serrés au pupitre. Par zone de frein de bloc : BTRIM[i] (m/s, 0 = pas de ralentissement). */
const BTRIM=BLK.map((_,i)=>{const Z=ZONES.find(o=>o.id==='B'+(i+1));return Z&&Z.trim&&Z.trim.v||0;});
/* Freins de bloc réglés par zone (osmrides#53, éditeur : GAME.site.zones.B<k>, bornes ESTIMÉES dans engine/montagnes-russes/schema.js) :
   - trim.v : vitesse limite (m/s), voir ci-dessus ; - launch : vitesse de lancement (m/s) à la relance d'un train arrêté, à la place de sa vitesse d'entrée (au moins VPROP, au plus trim.v) ;
   - stop : arrêt obligatoire en AUTO (le train s'arrête au frein même si le canton suivant est libre) ; - hold : temps d'arrêt (s) avant la relance, seulement avec stop.
   Sans ces clés rien ne change. BLAUNCH, BSTOP, BHOLD : par frein de bloc. */
const BZONE=i=>ZONES.find(o=>o.id==='B'+(i+1))||{};
/* Impasse (engine/voies/rebroussements.js) : BREB[i] = aiguillage de l'impasse où s'arrête la zone i, sinon undefined. BFIN[i] : abscisse de la tête quand la queue a quitté les roues de la zone
   (dans une impasse, comptée sur le retour). CFIN(i) : fin du canton qui mène à la zone i (impasse : jusqu'à ce que le train reparti ait dégagé l'aiguillage). */
const BREB=BLK.map((_,i)=>REBZ['B'+(i+1)]),BFIN=BLK.map((b,i)=>BREB[i]?2*BREB[i].r-BZ0[i]+TLEN:b+TLEN),CFIN=i=>BREB[i]?BREB[i].fin:BLK[i];
const BLAUNCH=BLK.map((_,i)=>+BZONE(i).launch||0),BSTOP=BLK.map((_,i)=>!!BZONE(i).stop),BHOLD=BLK.map((_,i)=>Math.max(0,+BZONE(i).hold||0));
/* Roues de propulsion des freins de bloc (BDRV[i]) : en MANU, un train arrêté au frein n'en repart qu'au bouton AVANCER (#zB<k>_f, freins relâchés, canton suivant libre),
   poussé jusqu'à VPROP puis rendu à la gravité quand sa queue a passé le frein ; sans roues (drive:false), le relâchement suffit. En AUTO : inchangé. VPROP = PH.vmin, ESTIMÉ. */
// Aiguillage en amont (issue #38) : a > un train, sinon le train arrêté dans la zone de raccordement est sur l'appareil (entrée au garage : « Envoyer le train » de la voie)
if(LBK&&YZ!=='St'&&YD.a<TLEN+1)console.warn('SITE.yard.back : a = '+YD.a+' m, moins d\'un train : le train arrêté '+YZ+' est sur l\'appareil');
/* Mêmes réglages pour les zones de freinage sans canton propre (ZF, ZP ; #57 point 4 : toutes les zones de freinage sont identiques, éditeur : fenêtre au clic sur la zone).
   ZRG(z) : trim.v = vitesse limite à l'approche (défaut 6 m/s, ZP 4 m/s : vitesses d'avant) ; launch = vitesse de relance vers la section suivante (défaut 6 m/s vers la gare,
   4 m/s de ZF vers ZP, au plus trim.v) ; stop = arrêt obligatoire (défaut OUI : ces zones arrêtaient toujours le train ; NON : il continue sans s'arrêter si la section suivante
   est libre, comme une zone suivie d'un canton) ; hold = temps d'arrêt (s, dès 0 ; 1 s sans réglage). Sans ces clés rien ne change. */
// Entraînement réglé (Z.drv.v, plus haut) : sa vitesse remplace la vitesse de lancement, son accélération celle des pneus (2 m/s², valeur d'avant).
const ZRG=z=>{const Z=ZONES.find(o=>o.id===z)||{},D=Z.drv||{},tr=Z.trim&&+Z.trim.v||0,la=D.v||+Z.launch||0,st=Z.stop!==false;return {tr,la:la&&tr?Math.min(la,tr):la,stop:st,hold:st&&Z.hold!=null&&isFinite(+Z.hold)?Math.max(0,+Z.hold):1,acc:D.v?D.acc:2};};
const ZFR=ZRG(ZF),ZPR=ZRG(ZP);
const BDRV=BLK.map((_,i)=>!!(ZONES.find(o=>o.id==='B'+(i+1))||{}).drive),BDV=BLK.map((_,i)=>BZONE(i).drv||drvCfg(false)); // BDV : entraînement de chaque frein de bloc (drvCfg)
const STDRV=Object.assign({},(ZONES.find(o=>o.id==='St')||{}).drv||drvCfg(false)); // entraînement de la gare (SITE.station.drive) : départ du train, approche
let VPROP=PH.vmin; // let : physique réglée à chaud (chaud.js)
// PONT : pont transbordeur entre la gare et le lift (yard.at:'pont') ; TRAVF : pont dans la zone de freinage de fin de circuit (les autres ponts).
const PONT=!!VOIES.pont,TRAVF=TRAV&&!PONT;
// S_PRE : arrêt avant le chariot du pont droit (aucun rail en ligne, ZF serrée, rail occupé) = fin de la zone ZF lue dans OSM (repère fin) si elle est avant le pont.
const S_PRE=TAG.fin!=null&&TAG.fin<R0-.4&&TAG.fin>S_BRK?TAG.fin:R0-.4;
const DEV_HOLD=HOLD_Z?BI(HOLD_Z):-1,devHoldAt=i=>devHoldIn('B'+(i+1)); // frein de bloc qui retient le train avant l'appareil (engine/voies/garage.js HOLD_Z)
const stHeld=()=>trains.some(t=>t.st==='station'&&!t.depReq); // freins de gare : serrés automatiquement tant qu'un train est à quai, relâchés par la seule séquence Départ
function tZone(t){ // zone où se trouve un train
  if(t.st==='station')return 'St';
  if(t.st==='garage')return TRAV&&(t.lane<0||onCar(t))?'RB':'L'+(t.lane+1);
  const z=zoneOf(t.s);
  if(z==='station')return 'St';
  if(PONT&&z==='prelift'&&t.s>R0+.5)return 'RB';
  if(z==='lift'||z==='prelift')return 'Lift';
  if(z==='course'){for(let i=0;i<BLK.length;i++)if(t.s>BLK[i]-10&&t.s<BLK[i]+.6)return 'B'+(i+1);return '';}
  if(PSB&&t.s>PSB_A)return ZP;
  if(TRAVF&&t.s>R0+.5)return SG||bIn()?'RB':'RA';
  return ZF;
}
/* Éditeur (engine/montagnes-russes/editeur.js, section « Freins et gare », #57 point 4) : zones de freinage Frein 1…n et gare, cliquables sur la carte. Pour chaque zone :
   tronçon du circuit (début a, fin b = point d'arrêt, points [x, z] tous les mètres environ), nom, réglages effectifs et défauts du moteur (sans SITE ni GAME). Gare : tronçon
   d'arrêt du train (S_ST − longueur du train → S_ST) et emprise (quai lu dans OSM, sinon SITE.stationPoly). Lift : tronçon lift0 → lift1, type (chaîne / roues de traction), vitesse (LIFT_V) et défauts par type. Lecture seule, rien ne change dans le jeu. */
function freinsEd(){const f=mkF(),niv=(a,b)=>{if(b<a)b+=L;const n=Math.max(2,Math.ceil(b-a));return Array.from({length:n+1},(_,i)=>lvAt((((a+(b-a)*i/n)%L)+L)%L)||0);}, // niveau de chaque point de pts (niveaux.js)
  pts=(a,b)=>{if(b<a)b+=L;const n=Math.max(2,Math.ceil(b-a)),P=[];for(let i=0;i<=n;i++){frameAt((((a+(b-a)*i/n)%L)+L)%L,f);P.push([+f.p.x.toFixed(2),+f.p.z.toFixed(2)]);}return P;};
  const Z=BLK.map((b,i)=>({id:'B'+(i+1),a:BZ0[i],b})).concat([{id:ZF,a:S_BRK!=null&&S_BRK<S_HOLD?S_BRK:S_HOLD-TLEN,b:TRAVF?S_PRE:S_HOLD}],PSB?[{id:ZP,a:PSB_A,b:S_PSB}]:[]);
  const esc=id=>CATW.infos(id); // escaliers de service de la passerelle (escaliers.js)
  return {zones:Z.map(o=>{const C=ZONES.find(q=>q.id===o.id)||{},i=BI(o.id),R=i<0?ZRG(o.id):null;
      return Object.assign(o,{name:C.name||o.id,pts:pts(o.a,o.b),niv:niv(o.a,o.b),raccord:o.id===YZ,esc:esc(o.id),
        eff:i>=0?{trim:BTRIM[i],launch:BLAUNCH[i],stop:BSTOP[i],hold:BHOLD[i],drive:BDRV[i],drv:BDV[i]}:{trim:R.tr,launch:(l=>l&&R.tr?Math.min(l,R.tr):l)(+C.launch||0),stop:R.stop,hold:R.hold,drive:!!C.drive,drv:C.drv},
        def:i>=0?{trim:0,launch:0,stop:false,hold:0,drive:true}:{trim:o.id===ZP?4:6,launch:o.id===ZF&&PSB?4:6,stop:true,hold:1,drive:true}});}),
    lift:S_LIFT0!=null&&S_LIFT1>S_LIFT0?{id:'Lift',name:'Lift',esc:esc('Lift'),a:S_LIFT0,b:S_LIFT1,pts:pts(S_LIFT0,S_LIFT1),niv:niv(S_LIFT0,S_LIFT1),v:LIFT_V,type:LIFT.type,def:LIFT_DEF,vl:LIFT_VL,avance:LIFT_AVANCE,apres:LIFT_APRES}:null, // lift (propriétaire 08/12 : cliquable) : tronçon lu dans OSM, chaîne (exploitation.js, non réglable)
    rails:railsCw().map((o,i)=>({id:'T'+i,name:'Passerelle '+(i+1),esc:esc('T'+i),a:o.a,b:o.b,side:o.side,pts:pts(o.a,o.b),niv:niv(o.a,o.b)})), // passerelles posées sur un rail ordinaire (SITE.catwalks.rails)
    drv:{def:DRV_DEF,vl:DRV_VL,al:DRV_AL}, // entraînement des zones et de la gare (drvCfg) : défauts et bornes
    gare:{id:'St',name:(ZONES.find(q=>q.id==='St')||{}).name||'Gare',drv:STDRV,pts:pts(S_ST-TLEN,S_ST),niv:niv(S_ST-TLEN,S_ST),poly:QUAI_OSM||(SITE.stationPoly&&SITE.stationPoly.length>2?SITE.stationPoly:null),osm:!!QUAI_OSM}};}
