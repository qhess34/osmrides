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
const ZONES=[{id:'St',name:'Gare',sec:'st'},{id:'Lift',name:'Lift',sec:'lift'}]
  .concat(BLK.map((_,i)=>({id:'B'+(i+1),name:'Frein '+(i+1),sec:'brk',auto:true,bloc:true})),[{id:ZF,name:'Frein '+ZF.slice(1),sec:'brk',auto:true}],
    SG?[{id:'RB',name:YD.railName||'Rail du pont',sec:'brk',auto:true}]:TRAV?[{id:'RA',name:RA?RAS:'Rail du parcours',sec:'brk',auto:true},{id:'RB',name:'Rail du chariot',sec:'brk'}]:[],
    PSB?[{id:ZP,name:'Frein '+ZP.slice(1),sec:'brk',auto:true}]:[],
    LANES.map((l,j)=>({id:'L'+(j+1),name:LANES.length>1?'Voie '+(j+1):l.name,sec:'gar'})))
  .map(Z=>Z.id==='Lift'?Z:Object.assign(Z,ZCFG(Z.id),Z.id==='St'?{brake:false}:{},Z.sec==='gar'?{brake:false,drive:false}:{})); // voies : bouton unique « Envoyer le train » #zL<k>_d (issues #11 et #61, laneDispatch dans engine/voies/garage.js), freins automatiques sans bouton
/* Frein de ralentissement (SITE.zones.B1.trim:{v}) : en passage normal (zone en AUTO, canton suivant libre), le train y est ramené à la vitesse v (m/s) puis continue ; il s'arrête
   seulement si le canton suivant est occupé ou si les freins sont serrés au pupitre. Par zone de frein de bloc : BTRIM[i] (m/s, 0 = pas de ralentissement). */
const BTRIM=BLK.map((_,i)=>{const Z=ZONES.find(o=>o.id==='B'+(i+1));return Z&&Z.trim&&Z.trim.v||0;});
/* Freins de bloc réglés par zone (osmrides#53, éditeur : GAME.site.zones.B<k>, bornes ESTIMÉES dans engine/montagnes-russes/schema.js) :
   - trim.v : vitesse limite (m/s), voir ci-dessus ; - launch : vitesse de lancement (m/s) à la relance d'un train arrêté, à la place de sa vitesse d'entrée (au moins VPROP, au plus trim.v) ;
   - stop : arrêt obligatoire en AUTO (le train s'arrête au frein même si le canton suivant est libre) ; - hold : temps d'arrêt (s) avant la relance, seulement avec stop.
   Sans ces clés rien ne change. BLAUNCH, BSTOP, BHOLD : par frein de bloc. */
const BZONE=i=>ZONES.find(o=>o.id==='B'+(i+1))||{};
const BLAUNCH=BLK.map((_,i)=>+BZONE(i).launch||0),BSTOP=BLK.map((_,i)=>!!BZONE(i).stop),BHOLD=BLK.map((_,i)=>Math.max(0,+BZONE(i).hold||0));
/* Roues de propulsion des freins de bloc (BDRV[i]) : en MANU, un train arrêté au frein n'en repart qu'au bouton AVANCER (#zB<k>_f, freins relâchés, canton suivant libre),
   poussé jusqu'à VPROP puis rendu à la gravité quand sa queue a passé le frein ; sans roues (drive:false), le relâchement suffit. En AUTO : inchangé. VPROP = PH.vmin, ESTIMÉ. */
// Aiguillage en amont (issue #38) : a > un train, sinon le train arrêté dans la zone de raccordement est sur l'appareil (entrée au garage : « Envoyer le train » de la voie)
if(LBK&&YZ!=='St'&&YD.a<TLEN+1)console.warn('SITE.yard.back : a = '+YD.a+' m, moins d\'un train : le train arrêté '+YZ+' est sur l\'appareil');
/* Mêmes réglages pour les zones de freinage sans canton propre (ZF, ZP ; #57 point 4 : toutes les zones de freinage sont identiques, éditeur : fenêtre au clic sur la zone).
   ZRG(z) : trim.v = vitesse limite à l'approche (défaut 6 m/s, ZP 4 m/s : vitesses d'avant) ; launch = vitesse de relance vers la section suivante (défaut 6 m/s vers la gare,
   4 m/s de ZF vers ZP, au plus trim.v) ; stop = arrêt obligatoire (défaut OUI : ces zones arrêtaient toujours le train ; NON : il continue sans s'arrêter si la section suivante
   est libre, comme une zone suivie d'un canton) ; hold = temps d'arrêt (s, au moins 1 s, défaut d'avant). Sans ces clés rien ne change. */
const ZRG=z=>{const Z=ZONES.find(o=>o.id===z)||{},tr=Z.trim&&+Z.trim.v||0,la=+Z.launch||0,st=Z.stop!==false;return {tr,la:la&&tr?Math.min(la,tr):la,stop:st,hold:Math.max(1,st&&+Z.hold||0)};};
const ZFR=ZRG(ZF),ZPR=ZRG(ZP);
const BDRV=BLK.map((_,i)=>!!(ZONES.find(o=>o.id==='B'+(i+1))||{}).drive);let VPROP=PH.vmin; // let : physique réglée à chaud (chaud.js)
// S_PRE : arrêt avant le chariot du pont droit (aucun rail en ligne, ZF serrée, rail occupé) = fin de la zone ZF lue dans OSM (repère fin) si elle est avant le pont.
const S_PRE=TAG.fin!=null&&TAG.fin<R0-.4&&TAG.fin>S_BRK?TAG.fin:R0-.4;
const DEV_HOLD=HOLD_Z?BI(HOLD_Z):-1,devHoldAt=i=>devHoldIn('B'+(i+1)); // frein de bloc qui retient le train avant l'appareil (engine/voies/garage.js HOLD_Z)
const stHeld=()=>trains.some(t=>t.st==='station'&&!t.depReq); // freins de gare : serrés automatiquement tant qu'un train est à quai, relâchés par la seule séquence Départ
function tZone(t){ // zone où se trouve un train
  if(t.st==='station')return 'St';
  if(t.st==='garage')return TRAV&&(t.lane<0||onCar(t))?'RB':'L'+(t.lane+1);
  const z=zoneOf(t.s);
  if(z==='station')return 'St';
  if(z==='lift'||z==='prelift')return 'Lift';
  if(z==='course'){for(let i=0;i<BLK.length;i++)if(t.s>BLK[i]-10&&t.s<BLK[i]+.6)return 'B'+(i+1);return '';}
  if(PSB&&t.s>PSB_A)return ZP;
  if(TRAV&&t.s>R0+.5)return SG||bIn()?'RB':'RA';
  return ZF;
}
/* Éditeur (engine/montagnes-russes/editeur.js, section « Freins et gare », #57 point 4) : zones de freinage Frein 1…n et gare, cliquables sur la carte. Pour chaque zone :
   tronçon du circuit (début a, fin b = point d'arrêt, points [x, z] tous les mètres environ), nom, réglages effectifs et défauts du moteur (sans SITE ni GAME). Gare : tronçon
   d'arrêt du train (S_ST − longueur du train → S_ST) et emprise (quai lu dans OSM, sinon SITE.stationPoly). Lift : tronçon lift0 → lift1, type (chaîne / roues de traction), vitesse (LIFT_V) et défauts par type. Lecture seule, rien ne change dans le jeu. */
function freinsEd(){const f=mkF(),pts=(a,b)=>{if(b<a)b+=L;const n=Math.max(2,Math.ceil(b-a)),P=[];for(let i=0;i<=n;i++){frameAt((((a+(b-a)*i/n)%L)+L)%L,f);P.push([+f.p.x.toFixed(2),+f.p.z.toFixed(2)]);}return P;};
  const Z=BLK.map((b,i)=>({id:'B'+(i+1),a:BZ0[i],b})).concat([{id:ZF,a:S_BRK!=null&&S_BRK<S_HOLD?S_BRK:S_HOLD-TLEN,b:TRAV?S_PRE:S_HOLD}],PSB?[{id:ZP,a:PSB_A,b:S_PSB}]:[]);
  return {zones:Z.map(o=>{const C=ZONES.find(q=>q.id===o.id)||{},i=BI(o.id),R=i<0?ZRG(o.id):null;
      return Object.assign(o,{name:C.name||o.id,pts:pts(o.a,o.b),raccord:o.id===YZ,
        eff:i>=0?{trim:BTRIM[i],launch:BLAUNCH[i],stop:BSTOP[i],hold:BHOLD[i],drive:BDRV[i]}:{trim:R.tr,launch:R.la,stop:R.stop,hold:R.hold,drive:!!C.drive},
        def:i>=0?{trim:0,launch:0,stop:false,hold:0,drive:true}:{trim:o.id===ZP?4:6,launch:o.id===ZF&&PSB?4:6,stop:true,hold:1,drive:true}});}),
    lift:S_LIFT0!=null&&S_LIFT1>S_LIFT0?{id:'Lift',name:'Lift',a:S_LIFT0,b:S_LIFT1,pts:pts(S_LIFT0,S_LIFT1),v:LIFT_V,type:LIFT.type,def:LIFT_DEF,vl:LIFT_VL,avance:LIFT_AVANCE,apres:LIFT_APRES}:null, // lift (propriétaire 08/12 : cliquable) : tronçon lu dans OSM, chaîne (exploitation.js, non réglable)
    gare:{id:'St',name:(ZONES.find(q=>q.id==='St')||{}).name||'Gare',pts:pts(S_ST-TLEN,S_ST),poly:QUAI_OSM||(SITE.stationPoly&&SITE.stationPoly.length>2?SITE.stationPoly:null),osm:!!QUAI_OSM}};}
