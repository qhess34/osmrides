/* Essai automatique (éditeur, « Essayer l'attraction ») : le jeu tourne seul, sans dessin attendu, et un opérateur automatique fait les gestes du pupitre (entrée, barrières,
   sécurités, portillons, réarmement) ; les départs sont en AUTO. Lancé par l'éditeur dans un cadre caché, en bac à sable (ni panne ni orage) : jamais pendant une partie.
   essaiPas(n) avance de n pas de ESSAI_DT secondes et rend { fini, t } ou, à la fin, { fini:true, ok, faits, bloque, verifier } (textes pour l'éditeur). */
const ESSAI_DT=.05,ESSAI_MAX=1200,ESSAI_TOURS=3; // durée simulée au plus (s, ESTIMÉ) ; départs avec passagers attendus de chaque train
let ESSAI=null;
function essaiOperateur(){const s=trains.find(o=>o.st==='station'&&['unload','board','check','ready','fault'].includes(o.phase));if(!s)return;
  if(s.phase==='unload'){if(count(s)&&!G.resOpen)act('res');return;} // débarquement : sécurités ouvertes
  if(s.phase==='fault'){if(!G.job)act('rearm',trains.indexOf(s));return;}
  if(s.phase!=='board')return;
  if(!s.depReq){if(!G.resOpen&&!s.rcT)act('res');else if(!G.gatesOpen)act('gates');}
  else if(G.gatesOpen)act('gates');else if((G.resOpen||s.rcT)&&G.gate<.05)act('res');}
function essaiPas(n){
  if(!ESSAI){act('speed',0);G.auto=true;if(!G.open)act('open');BARS.forEach((b,i)=>{if(!QOUV&&!b.open)toggleBar(i);});
    ESSAI={t:0,max:0,T:trains.map(t=>({st:t.st,dep:0,plein:0,pax:0,parti:null,tour:null,un:null}))};}
  for(let i=0;i<n&&ESSAI.t<ESSAI_MAX;i++){step(ESSAI_DT);ESSAI.t+=ESSAI_DT;essaiOperateur();
    trains.forEach((t,k)=>{const r=ESSAI.T[k];if(!r||r.st===t.st)return;
      if(r.st==='station'&&t.st==='run'){const p=seated(t);r.dep++;r.parti=ESSAI.t;if(p){r.plein++;r.pax+=p;if(!ESSAI.un)ESSAI.un={t:ESSAI.t};else ESSAI.suite=(ESSAI.suite||0)+p;ESSAI.der=ESSAI.t;}}
      if(r.st==='run'&&t.st==='station'&&r.parti!=null){r.tour=ESSAI.t-r.parti;r.parti=null;}
      r.st=t.st;});
    if(ESSAI.T.every((r,k)=>trains[k].st==='garage'||(r.plein>=ESSAI_TOURS&&r.tour!=null)))return essaiBilan();}
  return ESSAI.t>=ESSAI_MAX?essaiBilan():{fini:false,t:ESSAI.t,max:ESSAI_MAX};
}
function essaiBilan(){
  const faits=[],bloque=[],verifier=[],nb=(v,m)=>v+' '+m+(v>1?'s':''),mn=s=>s<90?Math.round(s)+' s':(s/60).toFixed(1).replace('.',',')+' min';
  const R=ESSAI.T,dep=R.reduce((a,r)=>a+r.dep,0),pax=R.reduce((a,r)=>a+r.pax,0),tours=R.map(r=>r.tour).filter(v=>v!=null);
  if(!pax)bloque.push('Aucun visiteur n\'a pris place : vérifier la file, ses barrières et le quai.');
  if(!dep){const s=trains.find(o=>o.st==='station'),why=s&&blockReason(s);bloque.push('Aucun départ'+(why?' : '+why:'')+'.');}
  trains.forEach((t,k)=>{const r=R[k];if(t.st==='run'&&r.parti!=null&&ESSAI.t-r.parti>Math.max(180,3*(tours[0]||60)))bloque.push(t.name+' n\'est pas revenu en gare : à '+Math.round(t.s)+' m du début du circuit, '+(t.v<.1?'arrêté':'encore en route')+'.');
    else if(t.st!=='garage'&&dep&&!r.dep)bloque.push(t.name+' n\'est jamais parti.');});
  if(tours.length)faits.push('Un tour dure '+mn(tours.reduce((a,v)=>a+v,0)/tours.length)+', du départ au retour en gare.');
  if(dep)faits.push(nb(dep,'départ')+' et '+nb(pax,'passager')+' en '+mn(ESSAI.t)+'.');
  if(ESSAI.suite&&ESSAI.der>ESSAI.un.t)faits.push('Débit possible : environ '+Math.round(ESSAI.suite*3600/(ESSAI.der-ESSAI.un.t)/10)*10+' passagers par heure, avec un opérateur sans temps mort.'); // du premier au dernier départ chargé
  if(!GM.profile&&!(OSM.ele||[]).length)verifier.push('Hauteurs : absentes d\'OSM, à régler ou confirmer (Hauteurs du circuit).');
  if(!(GM.site||{}).car&&CAR===1.5&&NCARS===3&&CSEATS===2)verifier.push('Train : réglages par défaut (3 wagons de 2), choisir un modèle (Attraction, onglet Train).');
  if(trains.length<2&&TRAIN_MAX>1)verifier.push('Un seul train : on peut en ajouter (Attraction, onglet Trains).');
  if(!BARS.length)verifier.push('Aucune barrière de file posée.');
  if(!(GM.controlRooms||[]).length)verifier.push('Salle de contrôle : à placer (ou à confirmer).');
  return {fini:true,ok:!bloque.length,faits,bloque,verifier};
}
