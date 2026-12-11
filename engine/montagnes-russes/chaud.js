'use strict';
/* Réglages des montagnes russes appliqués à chaud (éditeur ; mécanisme : engine/noyau/applique.js, applyGame). Chaque fonction reçoit l'ancienne et la nouvelle valeur de SITE[clé]
   (déjà refusionnée) et rend faux quand la modification exige une reconstruction du jeu.
   - trains : noms, couleurs, usure (même nombre de trains, mêmes voies de garage ; sinon reconstruction : places de départ) ;
   - zones : vitesse limite, lancement, arrêt obligatoire, temps d'arrêt (BTRIM, BLAUNCH, BSTOP, BHOLD, ZFR, ZPR) ; freins ou moteurs d'une zone (propriétaire 10/12 : « modifier un frein
     régénère tout, c'est lourd ») : aussi à chaud, ligne du pupitre refaite (ZROW, pupitre.js), roues de propulsion redessinées (BZ[].us, voie-dessin.js), BDRV ; freins retirés : relâchés ;
   - lift : type (chaîne / roues de traction) et vitesse du lift ;
   - catwalks : passerelles de service par zone (CATW recalculé) ; phys : roulement, traînée, vitesse minimale ; track : couleurs de la voie ; lap, maxRun : lus à l'usage.
   - tunnels (GAME.tunnels, #74) : matière de chaque tunnel (teinte de la galerie).
   Tout le reste (kind, car, trough, stopBack, plat, yard, dropAfter, loadSide ; GAME.profile) : reconstruction. */
const zcfgDe=(Zs,z)=>Object.assign({brake:true,drive:BI(z)>=0?'fwd':true},Zs&&Zs[z.replace(/\d+$/,'')],Zs&&Zs[z]); // ZCFG (zones.js) pour une valeur donnée de SITE.zones
const zFixe=Z=>Object.assign({},Z.id==='St'?{brake:false}:{},Z.sec==='gar'?{brake:false,drive:false}:{});
function reZones(av,ap){
  const Z1=ZONES.filter(Z=>Z.id!=='Lift');
  const fm=Z1.filter(Z=>{const n=Object.assign(zcfgDe(ap,Z.id),zFixe(Z));return !!n.brake!==!!Z.brake||!!n.drive!==!!Z.drive;}); // freins ou moteurs changés : pupitre et dessin à refaire
  if(fm.length&&(typeof ZROW!=='function'||fm.some(Z=>!document.getElementById('zr'+Z.id))))return false; // ligne du pupitre introuvable : reconstruction
  for(const Z of Z1){for(const k of Object.keys(zcfgDe(av,Z.id)))delete Z[k];Object.assign(Z,zcfgDe(ap,Z.id),zFixe(Z));}
  for(const Z of fm){if(!Z.brake)G.zk[Z.id]=false;document.getElementById('zr'+Z.id).outerHTML=ZROW(Z);const b=BZ.find(o=>o.id===Z.id);if(b){b.drive=!!Z.drive;for(const u of b.us||[])u.ty=b.drive&&u.k%2===1;}}
  const put=(A,f)=>A.splice(0,A.length,...BLK.map((_,i)=>f(BZONE(i))));
  put(BTRIM,Z=>Z.trim&&Z.trim.v||0);put(BLAUNCH,Z=>+Z.launch||0);put(BSTOP,Z=>!!Z.stop);put(BHOLD,Z=>Math.max(0,+Z.hold||0));put(BDRV,Z=>!!Z.drive);
  Object.assign(ZFR,ZRG(ZF));Object.assign(ZPR,ZRG(ZP));return true;}
extension({nom:'montagnes-russes',chaud:{
  'site.trains':(a,v)=>{if(!Array.isArray(v)||!Array.isArray(a)||v.length!==trains.length||v.some((c,i)=>(c.lane||null)!==((a[i]||{}).lane||null)))return false;
    v.forEach((c,i)=>{const t=trains[i];t.name=c.name;t.col=c.col;t.col2=c.col2;if(c.wear!=null)t.wear=c.wear;});return true;},
  'site.zones':(a,v)=>reZones(a,v),
  'site.catwalks':()=>{Object.assign(CATW,catwCalc());return true;},
  'site.phys':()=>{for(const k of Object.keys(PH))delete PH[k];Object.assign(PH,PH_DEF,SITE.phys);VPROP=PH.vmin;return true;},
  'site.track':()=>{for(const k of Object.keys(TKC))delete TKC[k];Object.assign(TKC,TKC_DEF,SITE.track);return true;},
  'site.lift':()=>{Object.assign(LIFT,liftCfg());LIFT_V=LIFT.v;return true;}, // type et vitesse du lift (train.js LIFT) : physique, dessin (chaîne ou roues, tronçons déjà construits) et son suivent
  'site.lap':()=>true,'site.maxRun':()=>true,
  tunnels:()=>reTunnels()}}); // GAME.tunnels : matière des tunnels (dessin.js tunMat), relue à chaque image
