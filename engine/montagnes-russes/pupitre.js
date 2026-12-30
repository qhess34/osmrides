'use strict';
/* ══════════ PUPITRE PAR ZONES, CASES DES TRAINS, VOYANTS ══════════ */
function trainStatus(t){
  const n=count(t);
  if(t.st==='garage'){const ln=LANES[t.lane]||{dev:0,name:'Garage'},w=t.lane<0||onCar(t)?'Sur le chariot de '+DEVL:t.g-TLEN>=ln.dev-.01?(LANES.length>1?'Voie '+(t.lane+1)+' — '+ln.name:ln.name):t.g>(LBK?YD.a-TLEN:YD.a)?'Sur '+DEVL:'Tronçon de liaison';
    return w+(t.mv>0?' — avance':t.mv<0?' — recule':t.rev>0?' — en révision, '+Math.ceil(t.rev)+' s':'')+(t.hs?' — hors service':'');}
  if(t.st==='station'){
    if(t.phase==='unload')return count(t)&&t.rc.some(v=>v<.95)?'En gare — sécurités verrouillées (à ouvrir)':'Débarquement';
    if(t.phase==='board'&&!t.hs&&!G.resOpen&&!t.rcT&&t.rc.every(v=>v<.05)&&!count(t))return 'À quai — sécurités verrouillées';
    if(t.phase==='board')return t.hs?'Hors service':'Embarquement ('+n+'/'+SEATS+')';
    if(t.phase==='check')return 'Fermeture et vérification des '+RES_NAME+' ('+OPS.filter(o=>o.ok).length+'/2 validé)';
    if(t.phase==='fault')return 'Défaut lapbar';
    const r=blockReason(t);return !G.auto&&!t.depReq?'Lapbars validés — en attente de l\'ordre de départ':r?'Prêt — en attente ('+r+')':'Départ…';
  }
  const z=zoneOf(t.s);
  if(z==='prelift')return 'Vers le lift';
  if(z==='lift')return t.wait?'En attente en haut du lift (canton occupé)':t.v===0?'Bloqué sur le lift ('+n+' passagers)':'Montée du lift';
  if(z==='course')return t.blk?(b=>b>=0&&BREB[b]?'Arrêté dans l\'impasse':'Arrêté au frein (section suivante occupée)')(BLK.findIndex(b=>Math.abs(b-t.s)<.6)):'Sur le parcours — '+Math.round(t.v*3.6)+' km/h';
  if(z==='brake')return t.v===0?(G.brakeFault?'Retenu aux freins (défaut)':'En attente aux freins'):'Freinage';
  return 'Entrée en gare';
}
const lamp=(id,st)=>{$(id).className='lamp'+(st===2?' err':st===1?' occ':'');};
// Tout ce qui concerne un train passe par sa case au pupitre (propriétaire, 30/12) : plus de carte par train à droite. trSel : train choisi, gardé quand la carte bouge
if($('trains'))$('trains').closest('section').style.display='none';
let trSel=-1;
function choisirTrain(i){if(!trains[i])return;const suivi=cam.follow===i,les2=suivi&&trSel===i;trSel=les2?-1:i;if(les2||!suivi)suivre(i);} // case : choisi et suivi par la caméra ; de nouveau : ni l'un ni l'autre
const posLigne=(k,r,B)=>`<div class="dsec"><span>${r.name}</span></div><div class="deskrow"><div class="ctl" style="flex:2"><div class="pair">${B.map((b,p)=>`<button class="pb sq sm blue" id="${k}${r.i}_${p}" data-act="${k}" data-arg="${r.i}:${p}" title="${b[1]}">${b[0]}</button>`).join('')}</div><div class="plate">${r.name}<br><span id="${k}S${r.i}"></span></div></div></div>`;
const posEtat=(k,r,s,o,noms)=>{noms.forEach((_,p)=>{const b=$(k+r.i+'_'+p);if(b)b.classList.toggle('lit',s.pos===s.to&&s.pos===p);});const e=$(k+'S'+r.i);if(e)e.textContent=s.pos!==s.to?'En mouvement vers « '+noms[s.to]+' »':'« '+noms[s.pos]+' »'+(o?' — verrouillé':'');}; // boutons de position : rails mobiles et aiguillages du circuit
const mvLignes=()=>MVR.filter(r=>r.pos.length>1).map(r=>posLigne('mv',r,r.pos.map((q,p)=>[r.abr[p],`${r.name} : « ${q.name} »${Math.abs(q.d)<RTOL?', sur le circuit':', circuit coupé'}`]))).join('')
  +AIG.map(r=>posLigne('ag',r,[['ARR',r.name+' : « Arrivée », le train entre dans l\'impasse'],['DÉP',r.name+' : « Départ », le train repart de l\'impasse par l\'autre voie']])).join(''); // rails mobiles du circuit (engine/voies/rails-mobiles.js) ; une seule position : rien à commander, pas de bouton (propriétaire, 29/12)
/* Pupitre par zones (docs/manoeuvres.md, « Commandes au pupitre par zones ») : Gare, Lift, Zones de freinage, Garage. Audit #58 / #61 : un bouton = un effet visible ;
   colonnes Mode | Freins | Moteurs ; plus de STOP en double des freins, plus d'AR, plus de freins de voie ; libellés en toutes lettres, cibles tactiles ≥ 36 px (téléphone). */
{const zb=(z,c,cls,txt,ti)=>`<button class="pb sq sm ${cls}" id="z${z}_${c}" data-act="zone" data-arg="${z}:${c}" title="${ti}">${txt}</button>`,E='<span></span>';
  document.head.insertAdjacentHTML('beforeend','<style>#deskZones .zrow{grid-template-columns:1.6fr repeat(3,minmax(0,1fr))}#deskZones .zrow button.pb.sm{width:100%;max-width:84px;height:36px;padding:0 3px;font-size:9.5px;letter-spacing:.4px;border-width:2px}#deskZones button.pb:disabled{opacity:.42;filter:grayscale(.85) brightness(.85);box-shadow:none;cursor:not-allowed}#deskZones .zrow .wide,#deskZones .zrow button.pb.sm.wide{grid-column:2/-1;max-width:none;justify-self:stretch}</style>');
  const nm=Z=>`<div class="plate zn"><span class="zl" id="lz${Z.id}"></span>${Z.name}</div>`;
  const head=`<div class="zrow"><span></span><span class="plate">Mode</span><span class="plate">Freins</span><span class="plate">Moteurs</span></div>`;
  const row=Z=>{const z=Z.id;
    if(z==='St')return `<div class="zrow">${nm(Z)}<span class="plate wide" id="zSt_fr" title="Freins de gare : serrés tant qu'un train est à quai, relâchés par la seule séquence Départ (portillons fermés, lapbars validés)"></span></div>`;
    if(z==='Lift')return `<div class="zrow">${nm(Z)}${zb(z,'m','blue','AUTO','Mode du lift : AUTO (la chaîne démarre avant l\'arrivée du train et s\'arrête après son départ) ou MANU (marche / arrêt au pupitre)')}${E}${zb(z,'t','green','EN MARCHE','Moteurs du lift (MANU) : mettre la chaîne à l\'arrêt ou en marche (le train sur le lift y reste)')}</div>`;
    return `<div class="zrow" id="zr${z}">${nm(Z)}`+(Z.auto?zb(z,'m','blue','AUTO','Mode de la zone : AUTO (cantonnement automatique) ou MANU (freins et moteurs au pupitre)'):E)
      +(Z.brake?zb(z,'k','amber','FREIN','Freins de la zone : serrer (arrête le train qui s\'y trouve) / relâcher (refusé si la section suivante est occupée)'):Z.drive?zb(z,'x','amber','ARRÊT','Moteurs de la zone : arrêt'):E)
      +(Z.drive?zb(z,'f','green','AVANCER','Moteurs de la zone : faire avancer le train arrêté (freins relâchés)'):E)+'</div>';};
  window.ZROW=row; // ligne d'une zone refaite à chaud quand ses freins ou moteurs changent (chaud.js)
  const lrow=Z=>`<div class="zrow">${nm(Z)}`+zb(Z.id,'d','green wide','ENVOYER LE TRAIN','Envoyer le train : '+DEVN.toLowerCase()+' en place sur cette voie, fait entrer le train prêt ou sortir le train de tête vers '+DEVL+' ; le sens est déduit de la position de l\'appareil')+'</div>';
  const sec=(t,k,x,h)=>`<div class="dsec"><span>${t}</span>${x||''}</div>`+(h?head:'')+ZONES.filter(Z=>Z.sec===k).map(row).join('');
  $('deskZones').innerHTML=sec('Gare','st')+sec('Lift','lift')
    +sec('Zones de freinage','brk','<button class="pb sq sm blue" id="zAuto" data-act="zauto" title="Toutes les zones de freinage en AUTO">TOUT AUTO</button>',1)
    +`<div id="mvDesk" style="display:contents">${mvLignes()}</div>`
    +`<div class="dsec"${NOGAR?' hidden':''}><span>Garage</span></div><div class="deskrow"${NOGAR?' hidden':''}><div class="ctl" style="flex:2"><div class="pair" id="yPos"></div><div class="plate"><span id="yName"></span><br><span id="yState"></span></div></div></div>`
    +ZONES.filter(Z=>Z.sec==='gar').map(lrow).join('')
    // une case par train, comme les bateaux (propriétaire, 29/12) : couleur = état, pâle au garage ; clic = la caméra suit ce train ; son état, son usure et ses boutons s'affichent dessous ; second clic = plus rien
    +'<div class="dsec"><span>Trains</span></div>'+casesVehicules(trains.length,'trB','trTxt','trainSel',
      '<div class="row" id="trAct" style="display:none"><button id="tR" data-act="revise">Réviser (600 €)</button><button id="tA" data-act="rearm">Réarmer lapbars</button></div>');}
const yATitre=p=>`${RAN} (rail du circuit) : ${RAP?'« '+RA_NM[p]+' »'+(p?', aucune voie en face':', sur le circuit'):p?'retiré vers l\'extérieur':'sur le circuit'}`;
const yBoutons=()=>{$('yPos').innerHTML=POS_ORDER.map(p=>`<button class="pb sq sm blue" id="y${posId(p)}" data-act="pos" data-arg="${p}" title="${DEVN} : ${(POSN[p]&&POSN[p]!==posId(p)?'« '+POSN[p]+' », ':'')+(p===PG?'position G, rail de garage sur le circuit':p>=PX0?'position sans voie en face':p?'position voie '+p+' ('+LANES[p-1].name+')':'position P, circuit')}">${posId(p)}</button>`).join('');};yBoutons();
$('yName').textContent=DEVN;
if(RM)$('yPos').parentElement.insertAdjacentHTML('beforebegin','<div class="ctl"><div class="pair">'+[0,1].map(p=>`<button class="pb sq sm blue" id="yA${p}" data-act="ra" data-arg="${p}" title="${yATitre(p)}">${p?'E':'C'}</button>`).join('')+'</div><div class="plate">'+RAS+'<br><span id="yAState"></span></div></div>');
$('trackName').textContent=SITE.trackName||'Voie';

/* Bouton de position d'un rail mobile (appareil du garage, rail du circuit, rails mobiles) sous la souris ou au focus clavier : ses rails surlignés sur la carte à cette position ; aucune commande. */
function rePupitreRails(){yBoutons();$('mvDesk').innerHTML=mvLignes();if(RM)for(const p of [0,1])$('yA'+p).title=yATitre(p);posVue=null;} // positions changées à chaud (chaud.js)
let posVue=null; // tracés (m), null = rien
function posTraces(b){const a=b.dataset.arg;if(b.dataset.act==='pos')return devTrace(+a);
  if(b.dataset.act==='ag'){const q=a.split(':');return [AIG[+q[0]].pts[+q[1]]];}
  if(b.dataset.act==='mv'){const q=a.split(':'),r=MVR.find(o=>o.i===+q[0]),d=r.pos[+q[1]].d;return [r.pts.map(p=>[p[0]+r.vx*d,p[1]+r.vz*d])];}
  const E=railsEd(),F=E&&E.frame;return E?E.rails.filter(r=>!r.car).map(r=>r.pts.map(q=>{const v=q[1]+(+a?RET:0);return [F.x+q[0]*F.tx+v*F.vx,F.z+q[0]*F.tz+v*F.vz];})):[];}
{const D=$('deskZones'),de=e=>e.target.closest&&e.target.closest('[data-act=pos],[data-act=ra],[data-act=mv]'),montre=b=>{posVue=b?posTraces(b):null;};
  D.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')montre(de(e));});D.addEventListener('pointerleave',()=>montre(null));
  D.addEventListener('focusin',e=>{const b=de(e);montre(b&&b.matches(':focus-visible')?b:null);});D.addEventListener('focusout',()=>montre(null));}
function drawPosVue(){if(!posVue)return;const s=cam.s,w=Math.max(4,1.2*s);ctx.save();ctx.lineCap='butt';ctx.setLineDash([]);
  for(const [col,l] of [['rgba(255,255,255,.9)',w+4],['#f2c14e',w]]){ctx.strokeStyle=col;ctx.lineWidth=l;
    for(const P of posVue){ctx.beginPath();P.forEach((q,i)=>{const x=(q[0]-cam.x)*s+VW/2,y=(q[1]-cam.z)*s+VH/2;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();}}
  ctx.restore();}

const inSynXY=(x,y)=>{const b=SYN.box;if(!synOn||!b)return false;return x>=b[0]&&x<=b[0]+b[2]&&y>=b[1]&&y<=b[1]+b[3];}; // point de l'écran sur le synoptique
extension({nom:'montagnes-russes',
  ui(){ // pupitre, voyants, trains (engine/noyau/interface.js ui)
  const active=trains.filter(t=>t.st!=='garage').length;
  $('hWait').textContent=active?Math.round((G.queue.length+(G.platR||[]).filter(r=>r).length)/(SEATS/lapDur()*active)*.5)+' min':'—';
  {const can=trains.some(o=>o.st==='station'&&['board','check','ready'].includes(o.phase)&&!o.hs);$('bGate').classList.toggle('lit',G.gatesOpen);$('bGate').disabled=!G.gatesOpen&&!can;$('hPlat').textContent=G.plat.filter(r=>r).length+'/'+SEATS;}
  {const s=trains.find(o=>o.st==='station'),op=G.resOpen||!!(s&&s.rcT),mv=!!s&&s.rc.some((v,k)=>v>.02&&v<.98); // sécurités : bouton allumé = ouvertes ; voyant vert = verrouillées et fermées, ambre = ouvertes, clignotant = en mouvement
    $('bRes').classList.toggle('lit',op);$('bRes').disabled=!s;$('lRes').className='zl '+(op||(s&&s.rc.some(v=>v>.02))?'occ':'ok')+(mv?' blink':'');}
  $('bGo').disabled=!(versGarage()&&trains.some(o=>o.st==='station'&&(o.phase==='board'||o.phase==='ready'))||(G.auto?trains.some(o=>o.st==='station'&&o.phase==='board'&&!o.depReq):trains.some(o=>o.st==='station'&&!o.depReq&&(o.phase==='ready'||(o.phase==='board'&&!G.gatesOpen&&(G.bypass||count(o)===0))))));$('bGo').classList.toggle('lit',!$('bGo').disabled);
  $('bByp').classList.toggle('manu',G.bypass);OPS.forEach(o=>{$('lOp'+o.i).className='lamp'+(o.ok?'':' off');});
  $('bStop').classList.toggle('lit',G.estop);
  const inZ=z=>trains.some(t=>t.st==='run'&&zoneOf(t.s)===z);
  lamp('lGare',trains.some(t=>t.fault)?2:stationBusy()?1:0);
  lamp('lLift',G.liftBroken||G.estop?2:(inZ('lift')||inZ('prelift'))?1:0);
  lamp('lCourse',G.wear.track>=100?2:inZ('course')?1:0);
  lamp('lBrake',G.brakeFault?2:inZ('brake')?1:0);
  $('opNote').textContent=G.wx.type==='storm'?(G.estop?'ORAGE : arrêt d\'urgence enclenché ; désenclenchez-le une fois l\'orage terminé.':'ORAGE : aucun départ autorisé.'):G.wx.over>0?(G.estop?'Orage terminé : désenclenchez l\'arrêt d\'urgence pour reprendre.':'Orage terminé : exploitation normale.'):G.wx.type==='warn'?'Orage imminent : passez en manuel ou enclenchez l\'arrêt d\'urgence.'
    :active===0?'Aucun train en service : sortez un train du garage.':G.estop?'ARRÊT D\'URGENCE enclenché.':trains.some(o=>o.st==='station'&&o.phase==='check')?'Vérification des lapbars par les opérateurs : '+OPS.filter(o=>o.ok).length+'/2 validé.':G.resOpen&&trains.some(o=>o.st==='station')?'Sécurités ouvertes : fermez les portillons puis verrouillez-les pour le départ.':G.bypass?'BY-PASS lapbars actif : départ sans vérification.':ZONES.some(Z=>Z.auto&&zK(Z.id))?(q=>q.join(', ')+' serré'+(q.length>1?'s':'')+' (MANU) : trains retenus.')(ZONES.filter(Z=>Z.auto&&zK(Z.id)).map(Z=>Z.name)):G.liftOff?'Lift à l\'arrêt (commande du pupitre).':G.auto&&G.gatesOpen&&trains.some(o=>o.st==='station'&&o.depReq)?'Train prêt : fermez les portillons.':devOff()&&!(TRAV&&inLine())?(devMoving()?DEVN+' en mouvement vers '+posName(G.dev.to)+'.':DEVN+' sur '+posName(G.dev.pos)+' : '+(TRAV?'rail du circuit hors ligne, trains retenus avant le pont.':YZ==='St'?(versGarage()?'Départ vers le garage (train vide).':'départs bloqués.'):'trains retenus '+zSur(HOLD_Z)+'.')):!G.open?(G.queue.length||G.plat.some(r=>r)?'Entrée fermée — '+(G.queue.filter(v=>v.mode==='q').length+G.plat.filter(r=>r).length)+' visiteurs restent à embarquer.':'Entrée fermée — file vide.'):(G.auto?'Mode auto':'Mode manuel')+' — exploitation normale.';
  {if(cam.follow>=0&&trains[cam.follow])trSel=cam.follow; // suivi par un bouton de la carte ou le synoptique : choisi aussi
    const s=trains[trSel],lieu=t=>trainStatus(t)+(tZone(t)?', '+zName(tZone(t)):''),aVoir=trains.filter(t=>t.fault||t.hs||t.wear>=RISQUES.train.revoir&&!(t.rev>0));
    $('trTxt').textContent=s?s.name+' : '+lieu(s)+'.':'Cliquez sur un train pour le suivre, voir son état, le réviser ou réarmer ses lapbars. Pâle : au garage.'+(aVoir.length?' À voir : '+aVoir.map(t=>t.name+' ('+(t.fault==='lapbars'?'défaut lapbars':t.fault||t.hs?'hors service':'usure '+Math.round(t.wear)+' %')+')').join(', ')+'.':'');
    uiUsure('trB',s?s.wear:null,s&&etatTrain(s));$('trAct').style.display=s?'':'none';
    if(s){for(const id of ['tR','tA'])$(id).dataset.arg=s.i;
      const o=enRev(),non=o?(o===s?'Révision en cours':'L\'équipe du garage révise déjà '+o.name):s.st!=='garage'?'Envoyez d\'abord ce train au garage':s.mv?'Train en mouvement':'';$('tR').disabled=!!non;$('tR').title=non||'Réviser ce train au garage';
      $('tA').disabled=!!G.job||s.fault!=='lapbars';$('tA').title=s.fault!=='lapbars'?'Aucun défaut de lapbar sur ce train':G.job?'L\'équipe technique est occupée':'Réarmer les lapbars de ce train';}
    for(const t of trains)uiCase('trB',t.i,t.name+' : '+lieu(t)+', '+etatTrain(t)+', usure '+Math.round(t.wear)+' %',t.hs||t.fault?'var(--bad)':t.wear>=RISQUES.train.revoir?'var(--warn)':'var(--ok)',t===s,t.st==='garage');}
  for(const Z of ZONES){const z=Z.id,ts=zT(z),mv=ts.some(t=>t.st==='garage'?t.mv:t.v>0),err=(z==='Lift'&&(G.liftBroken||G.estop))||((z===ZF||z===ZP)&&G.brakeFault);
    $('lz'+z).className='zl'+(err?' err':mv?' mv':ts.length?' occ':''); // voyant de zone : vert = train en mouvement, orange = occupée, rouge = défaut
    if(Z.sec==='gar'){const b=$('z'+z+'_d');b.classList.toggle('lit',ts.some(t=>t.mv));b.disabled=!!G.estop;continue;} // voie : allumé pendant un mouvement
    if(z==='Lift'){const m=$('zLift_m'),b=$('zLift_t');m.classList.toggle('lit',!!G.liftM);m.textContent=G.liftM?'MANU':'AUTO';b.disabled=!G.liftM;b.title=G.liftM?'Moteurs du lift (MANU) : mettre la chaîne à l\'arrêt ou en marche (le train sur le lift y reste)':'Grisé en AUTO : la chaîne suit les trains ; passez en MANU pour la commander';b.textContent=G.liftOff?'À L\'ARRÊT':'EN MARCHE';b.classList.toggle('green',!G.liftOff);b.classList.toggle('amber',G.liftOff);b.classList.toggle('lit',G.liftM&&G.liftOff);continue;} // couleur = état de la chaîne, allumé (ambre) seulement à l'arrêt
    if(z==='St'){$('zSt_fr').textContent=stHeld()?'Freins serrés':'Freins libres';continue;}
    const man=!Z.auto||!!G.zm[z];
    if(Z.auto){const b=$('z'+z+'_m');b.classList.toggle('lit',man);b.textContent=man?'MANU':'AUTO';}
    if(Z.brake){const b=$('z'+z+'_k');b.classList.toggle('lit',zK(z)||(!man&&ts.some(t=>t.st==='run'&&t.v===0)));b.disabled=!man;} // allumé = freins serrés (en AUTO : train retenu par le cantonnement)
    else if(Z.drive)$('z'+z+'_x').disabled=!man;
    if(Z.drive){const f=$('z'+z+'_f');f.classList.toggle('lit',ts.some(t=>t.st==='garage'?t.mv>0:t.entering||t.toPre||t.fdrive||t.bgo)||(z===CARR&&trains.some(t=>t.st==='garage'&&t.mv>0)));f.disabled=!man;}}
  $('zAuto').disabled=!ZONES.some(Z=>Z.auto&&G.zm[Z.id]);
  POS_ORDER.forEach(p=>{const b=$('y'+posId(p));b.classList.toggle('lit',!devMoving()&&G.dev.pos===p);});
  if(RM){[0,1].forEach(p=>{const b=$('yA'+p);b.classList.toggle('lit',!raMoving()&&G.ra.pos===p);});
    $('yAState').textContent=raMoving()?'En mouvement':(G.ra.pos?'Retiré':'Sur le circuit')+(raLock()?' — verrouillé':'');}
  for(const r of MVR)posEtat('mv',r,mvSt(r),mvLock(r),r.pos.map(q=>q.name));for(const r of AIG)posEtat('ag',r,agSt(r),agLock(r),r.pos);
  {const o=devLock();$('yState').textContent=devMoving()?'En mouvement vers '+posId(G.dev.to):'En place sur '+posId(G.dev.pos)+(o?' — verrouillé':'');}
  bar('wChain',G.wear.chain);bar('wTrack',G.wear.track);bar('wBrake',G.wear.brake);
  for(const [id,k] of [['bLiftFix','liftFix'],['bChainRev','chainRev'],['bTrackRev','trackRev'],['bBrakeFix','brakeFix'],['bBrakeRev','brakeRev']])
    $(id).disabled=!!G.job||!JOBS[k].ok();
  },
  enCours(){const s=trains.find(o=>o.st==='station'),R=[]; // boutons dont l'action est en cours (engine/noyau/interface.js)
    if(G.gatesOpen?G.gate<1:G.gate>0)R.push('bGate'); // portillons en mouvement (ou retenus par un visiteur qui les franchit)
    if(s&&(s.phase==='check'||s.rc.some(v=>G.resOpen?v<.98:v>.02)))R.push('bRes'); // sécurités en mouvement, vérification par les opérateurs
    if(s&&s.depReq&&s.phase==='ready')R.push('bGo'); // départ ordonné, train retenu (canton, arrêt d'urgence…)
    if(devMoving())R.push('y'+posId(G.dev.to));if(raMoving())R.push('yA'+G.ra.to);
    for(const r of MVR)if(mvMoving(r))R.push('mv'+r.i+'_'+mvSt(r).to);for(const r of AIG)if(agMoving(r))R.push('ag'+r.i+'_'+agSt(r).to);
    LANES.forEach((_,j)=>{if(trains.some(t=>t.st==='garage'&&t.mv&&t.lane===j))R.push('zL'+(j+1)+'_d');}); // train envoyé, du premier au dernier mètre
    for(const Z of ZONES)if(Z.drive&&(!Z.auto||G.zm[Z.id])&&zT(Z.id).some(t=>t.st==='run'&&(t.fdrive||t.bgo||t.entering||t.toPre)))R.push('z'+Z.id+'_f'); // AVANCER, zone en MANU
    for(const t of trains)if(t.rev>0)R.push('trB'+t.i,t.i===trSel&&'tR');
    if(G.job&&G.job.type==='rearm'&&G.job.t)R.push('trB'+G.job.t.i,G.job.t.i===trSel&&'tA');
    return R;},
  hud:()=>' · Quai '+G.plat.filter(r=>r).length+'/'+SEATS, // barre du plein écran
  boutonsCamera:()=>boutonsSuivi(trains.map(t=>'T'+(t.i+1)),'un train')
    +'<button data-act="syn" id="bSyn" title="Afficher ou masquer le synoptique du circuit">Synoptique</button>',
  suivi(i){carFrame(trains[i],0,_cf);return _cf.p;}, // caméra « Suivre T<i> »
  surEcran:(x,y)=>inSynXY(x,y),
  clicEcran(x,y){if(!inSynXY(x,y))return;const h=SYN.hits.find(h=>Math.hypot(h.x-x,h.y-y)<=h.r);if(h)setCam('suivi'+h.i);}, // clic sur un train du synoptique : caméra qui le suit
  dessinEcran(){drawPosVue();drawSyn();}});
