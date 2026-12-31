'use strict';
/* Réglages des montagnes russes appliqués à chaud (éditeur ; mécanisme : engine/noyau/applique.js, applyGame). Chaque fonction reçoit l'ancienne et la nouvelle valeur de SITE[clé]
   (déjà refusionnée) et rend faux quand la modification exige une reconstruction du jeu.
   - trains : noms, couleurs, usure (même nombre de trains, mêmes voies de garage ; sinon reconstruction : places de départ) ;
   - zones : vitesse limite, lancement, arrêt obligatoire, temps d'arrêt (BTRIM, BLAUNCH, BSTOP, BHOLD, ZFR, ZPR) ; freins ou moteurs d'une zone (propriétaire 10/12 : « modifier un frein
     régénère tout, c'est lourd ») : aussi à chaud, ligne du pupitre refaite (ZROW, pupitre.js), roues de propulsion redessinées (BZ[].us, voie-dessin.js), BDRV ; freins retirés : relâchés ;
   - lift : type (chaîne / roues de traction) et vitesse du lift ; entraînement des zones et de la gare (zones.<z>.drive, station.drive : aucun / roues / chaîne, vitesse, accélération) ;
   - catwalks : passerelles de service par zone (CATW recalculé) ; phys : roulement, traînée, vitesse minimale ; track : couleurs de la voie ; lap, maxRun : lus à l'usage.
   - tunnels (GAME.tunnels, #74) : matière de chaque tunnel (teinte de la galerie).
   - yard.rails, movs : positions des rails mobiles (nom, place, ajout, suppression, départ) ; yard.catwalks : leurs passerelles (propriétaire 29/12 : « pourquoi il y a encore des
     rafraîchissements lors de l'édition de ces positions »). Rails liés ou séparés (RA, SWI) et autres clés de yard (vitesses, noms de l'appareil) : reconstruction.
   Tout le reste (kind, car, trough, stopBack, plat, reste de yard, dropAfter, loadSide ; GAME.profile) : reconstruction. */
const zcfgDe=(Zs,z)=>Object.assign({brake:true,drive:BI(z)>=0?'fwd':true},Zs&&Zs[z.replace(/\d+$/,'')],Zs&&Zs[z]); // ZCFG (zones.js) pour une valeur donnée de SITE.zones
// Dessin des entraînements (voie-dessin.js BZ) : roues (une unité sur deux, u.ty) ou chaîne (BZ[].drv.type 'chain' : chaîne dessinée, patins seuls) ; moteurs ou entraînement changés à chaud.
function reDrvDessin(){for(const b of BZ){const Z=ZONES.find(o=>o.id===b.id);if(!Z)continue;b.drive=!!Z.drive;b.drv=Z.drv;b.eq=equipee(b);for(const u of b.us||[])unite(b,u);}}
const zFixe=Z=>Object.assign({},Z.id==='St'?{brake:false}:{},Z.sec==='gar'?{brake:false,drive:false}:{});
function reZones(av,ap){
  const Z1=ZONES.filter(Z=>Z.id!=='Lift');
  const fm=Z1.filter(Z=>{const n=zDrv(Object.assign({id:Z.id},zcfgDe(ap,Z.id),zFixe(Z)));return !!n.brake!==!!Z.brake||!!n.drive!==!!Z.drive;}); // freins ou moteurs changés : pupitre et dessin à refaire
  if(fm.length&&(typeof ZROW!=='function'||fm.some(Z=>Z.id!=='St'&&!document.getElementById('zr'+Z.id))))return false; // ligne du pupitre introuvable : reconstruction (gare : ligne sans moteurs, commandés par Départ)
  for(const Z of Z1){for(const k of Object.keys(zcfgDe(av,Z.id)))delete Z[k];Object.assign(Z,zcfgDe(ap,Z.id),zFixe(Z));zDrv(Z);}
  for(const Z of fm){if(!Z.brake)G.zk[Z.id]=false;const r=document.getElementById('zr'+Z.id);if(r)r.outerHTML=ZROW(Z);}
  reDrvDessin();const put=(A,f)=>A.splice(0,A.length,...BLK.map((_,i)=>f(BZONE(i))));
  put(BTRIM,Z=>Z.trim&&Z.trim.v||0);put(BLAUNCH,Z=>+Z.launch||0);put(BSTOP,Z=>!!Z.stop);put(BHOLD,Z=>Math.max(0,+Z.hold||0));put(BDRV,Z=>!!Z.drive);put(BDV,Z=>Z.drv||drvCfg(false));
  Object.assign(STDRV,(ZONES.find(o=>o.id==='St')||{}).drv||drvCfg(false));
  Object.assign(ZFR,ZRG(ZF));Object.assign(ZPR,ZRG(ZP));return true;}
// Étendue de la course des rails : le dessin construit au chargement (fosse, poteaux, synoptique) n'est refait que si elle change, donc jamais pour un nom
const courseRails=()=>JSON.stringify([OFF,RET,MVR.map(r=>r.pos.map(q=>q.d))]);
function reRails(f){const a=courseRails();if(!f())return false;if(courseRails()!==a){reChunks();SYN.pts=SYN.lay=null;SYN.key='';for(const o of LY.str)o.up=undefined;}
  Object.assign(CATW,catwCalc());rePupitreRails();return true;}
extension({nom:'montagnes-russes',chaud:{
  'site.yard':(a,v)=>{const reste=y=>{const o=Object.assign({},y);delete o.rails;delete o.catwalks;delete o.equip;return JSON.stringify(Object.keys(o).sort().map(k=>[k,o[k]]));};
    if(reste(a)!==reste(v))return false;SITE.yard=YD;if(v&&v.catwalks)YD.catwalks=v.catwalks;else delete YD.catwalks;if(v&&v.equip)YD.equip=v.equip;else delete YD.equip;reDrvDessin(); // YD : même objet, lu partout
    return reRails(()=>rePositions(v&&v.rails)&&reMovs());},
  'site.movs':()=>reRails(reMovs),
  'site.trains':(a,v)=>{if(!Array.isArray(v)||!Array.isArray(a)||v.length!==trains.length||v.some((c,i)=>(c.lane||null)!==((a[i]||{}).lane||null)))return false;
    v.forEach((c,i)=>{const t=trains[i];t.name=c.name;t.col=c.col;t.col2=c.col2;if(c.wear!=null)t.wear=c.wear;});return true;},
  'site.zones':(a,v)=>reZones(a,v),
  'site.catwalks':(a,v)=>{const R=o=>JSON.stringify(((o||{}).rails||[]).map(q=>[q.s,q.side]));if(BOB&&R(a)!==R(v))return false; // bob : la gouttière se rétrécit, voie à redessiner
    Object.assign(CATW,catwCalc());return true;},
  'site.phys':()=>{for(const k of Object.keys(PH))delete PH[k];Object.assign(PH,PH_DEF,SITE.phys);VPROP=PH.vmin;return true;},
  'site.track':(a,v)=>{if(((a||{}).gauge||0)!==((v||{}).gauge||0))return false; // écartement : voie à redessiner
    for(const k of Object.keys(TKC))delete TKC[k];Object.assign(TKC,TKC_DEF,SITE.track);return true;},
  'site.lift':()=>{Object.assign(LIFT,liftCfg());LIFT_V=LIFT.v;return true;}, // type et vitesse du lift (train.js LIFT) : physique, dessin (chaîne ou roues, tronçons déjà construits) et son suivent
  'site.station':(a,v)=>reZones(SITE.zones,SITE.zones), // entraînement de la gare (SITE.station.drive, zones.js zDrv) : même mise à jour que les zones
  'site.lap':()=>true,'site.maxRun':()=>true,
  tunnels:()=>reTunnels()}}); // GAME.tunnels : matière des tunnels (dessin.js tunMat), relue à chaque image
