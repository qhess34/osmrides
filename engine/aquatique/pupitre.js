'use strict';
/* ══════════ PUPITRE des parcours d'eau : entrée, évacuation, arrêt d'urgence. La gare est en marche : ni portillons, ni départ, ni sécurités ══════════ */
{const cache=e=>{if(e)e.style.display='none';};
  for(const id of ['bRes','bByp','lOp0'])cache($(id)&&$(id).closest('.ctl'));cache($('lBrake'));
  for(const id of ['trains','tech'])cache($(id)&&$(id).closest('section'));}
// les deux boutons du quai commandent les opérateurs
for(const [id,texte,nom,aide] of [['bGate','DESC.','Descente','Faire descendre les passagers du bateau en gare'],['bGo','MONTÉE','Montée','Faire monter les visiteurs qui attendent au quai']]){
  const b=$(id);if(!b)continue;b.textContent=texte;b.title=aide;const p=b.closest('.ctl').querySelector('.plate');if(p)p.textContent=nom;}
{const b=$('bAuto');if(b)b.title='Opérateurs automatiques ou à vos ordres';}
// une commande par lift et, pour les bûches, une pour le tapis de la gare : marche / arrêt, et bateaux présents dessus
{const z=$('deskZones');if(z&&LIFTS.length)z.insertAdjacentHTML('beforebegin','<div class="deskrow">'+(STATION&&EAU.shape==='buche'?'<div class="ctl"><button class="pb sq green" id="bTapisG" data-act="tapisGare" title="Mettre en marche ou arrêter le tapis de la gare"></button><div class="plate">Tapis gare<br><span id="nTapisG"></span></div></div>':'')+LIFTS.map((q,k)=>
    `<div class="ctl"><button class="pb sq green" id="bLift${k}" data-act="liftEau" data-arg="${k}" title="Mettre en marche ou arrêter le tapis du lift ${k+1}"></button><div class="plate">Lift ${k+1}<br><span id="nLift${k}"></span></div></div>`).join('')+'</div>');}
// vitesse de chaque tapis : moins vite / plus vite
{const z=$('deskZones'),T=(STATION?[['g',EAU.shape==='buche'?'Vitesse tapis gare':'Vitesse en gare']]:[]).concat(LIFTS.map((q,k)=>[k,'Vitesse lift '+(k+1)]));
  if(z&&T.length)z.insertAdjacentHTML('beforebegin','<div class="deskrow">'+T.map(([k,n])=>`<div class="ctl"><div style="display:flex;gap:4px">`+[['-','−','Ralentir'],['+','+','Accélérer']].map(([s,t,a])=>
    `<button class="pb sq" style="width:44px;min-width:44px" data-act="vitesseEau" data-arg="${k}:${s}" title="${a}">${t}</button>`).join('')+`</div><div class="plate">${n}<br><span id="vEau${k}"></span></div></div>`).join('')+'</div>');}
// aide et voyants : les textes communs parlent de trains
{const p=$('mHelp').querySelector('p');if(p)p.textContent='Vous êtes chef d\'attraction. Ouvrez l\'entrée de la file. Les bateaux traversent la gare au ralenti, sans s\'arrêter : les opérateurs font signe aux passagers de descendre, '+
    'puis aux suivants de monter. En manuel, c\'est vous qui donnez ces deux ordres (Descente, Montée). Montée envoie les visiteurs du quai vers le bateau vide le plus proche dans la gare : un bateau sans ordre repart avec ses passagers ou vide. Avant chaque descente, un bateau attend tant qu\'elle n\'est pas libre. Chaque lift se met en marche et s\'arrête à la main, et sa vitesse se règle avec − et +, comme celle du tapis de la gare. Attraction fermée : rangez les bateaux sur les lifts et dans la gare, dont le tapis s\'arrête aussi à la main. Arrêtez un lift, laissez les bateaux se serrer à son pied, remettez-le en marche, puis arrêtez-le quand il est plein. L\'arrêt d\'urgence coupe les tapis et le convoyeur de gare.';
  const l=$('lLift');if(l&&l.lastChild)l.lastChild.textContent='Lifts';}
const voyant=(id,etat)=>{const e=$(id);if(e)e.className='lamp'+(etat===2?' err':etat?' occ':' off');};
extension({nom:'aquatique',
  textes:{bilanCorrect:'Exploitation correcte. Des bateaux plus pleins feraient mieux.',bilanDifficile:'Exploitation difficile. Ouvrez l\'entrée et gardez le quai rempli.'},
  bilan:()=>[['Bateaux partis chargés',G.stats.disp]],
  ui(){LIFTS.forEach((q,k)=>{const b=$('bLift'+k);if(!b)return;const m=liftMarche(q);b.classList.toggle('lit',m);b.textContent=m?'MARCHE':'ARRÊT';$('nLift'+k).textContent=surLift(k)+' / '+capLift(k)+' bateaux';});
    {const v=(k,x)=>{const e=$('vEau'+k);if(e)e.textContent=x.toFixed(2).replace('.',',')+' m/s';};v('g',G.vGare);G.vLifts.forEach((x,k)=>v(k,x));}
    {const b=$('bTapisG'),m=gareMarche();if(b){b.classList.toggle('lit',m);b.textContent=m?'MARCHE':'ARRÊT';const n=dansStation();$('nTapisG').textContent=n+(n>1?' bateaux':' bateau');}}
    const garA=!gareMarche(),arr=LIFTS.filter(q=>!liftMarche(q)).length,n=G.plat.filter(Boolean).length;
    $('hPlat').textContent=n+'/'+EAU.seats;
    const espace=L/bateaux.length/EAU.current;$('hWait').textContent=Math.round(G.queue.length/EAU.seats*espace*.5)+' min'; // un bateau tous les `espace` secondes (estimé)
    $('bStop').classList.toggle('lit',G.estop);$('bAuto').classList.toggle('man',!G.auto);
    const d=!G.auto&&!garA&&!!aDescendre(),m=!G.auto&&!garA&&n>0&&!!aMonter();
    $('bGate').disabled=$('bGo').disabled=G.auto||garA;$('bGate').classList.toggle('lit',d);$('bGo').classList.toggle('lit',m);
    voyant('lGare',G.mont.length?1:0);voyant('lLift',G.estop?2:bateaux.some(o=>(secAt(o.s)||{}).t==='lift')?1:0);voyant('lCourse',bateaux.some(o=>enDescente(o))?1:0);
    $('opNote').textContent=G.estop?'ARRÊT D\'URGENCE enclenché.':arr||garA?(arr?arr===LIFTS.length?'Lifts à l\'arrêt.':'Un lift à l\'arrêt.':'')+(garA?(arr?' ':'')+'Tapis de la gare à l\'arrêt.':'')+(G.open?' Remettez en marche pour faire tourner les bateaux.':' Entrée fermée.'):G.open?G.auto?'Gare en marche : les opérateurs font descendre et monter les passagers.':d?'Bateau à quai : ordonnez la descente.':m?'Ordonnez la montée.':'Opérateurs à vos ordres.':'Entrée fermée.';},
  hud:()=>' · Quai '+G.plat.filter(Boolean).length+'/'+EAU.seats});
