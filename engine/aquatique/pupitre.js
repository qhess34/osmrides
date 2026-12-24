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
// atelier : les deux parties du tapis (la commande centrale reste au-dessus), le treuil, l'état de tous les bateaux (une case par bateau, cliquable : couleur selon l'usure)
{const z=$('deskZones'),doigt=matchMedia('(pointer:coarse)').matches,c=(id,act,arg,cls,txt,ti,pl)=>`<div class="ctl"><button class="pb sq ${cls}" id="${id}" data-act="${act}" data-arg="${arg}" title="${ti}">${txt}</button><div class="plate">${pl}</div></div>`;
  if(z&&ATL)z.insertAdjacentHTML('beforebegin','<div class="deskrow">'+c('bTapA','tapisPartie','amont','green','','Tapis de la gare en amont du local : marche ou arrêt','Tapis amont')+c('bTapB','tapisPartie','aval','green','','Tapis de la gare devant le local : marche ou arrêt','Tapis devant<br>le local')+
    c('bAtS','treuil','sortir','amber','SORTIR','Treuil : sortir le bateau sélectionné','Treuil')+c('bAtR','treuil','remettre','amber','RETOUR','Treuil : remettre un bateau révisé sur le tapis','Local <span id="nAt"></span>')+'</div>'+
    '<p class="note" id="atTxt" style="margin:4px 0"></p><div id="atB" style="display:grid;grid-template-columns:repeat(auto-fill,minmax('+(doigt?44:32)+'px,1fr));gap:4px;margin-bottom:8px">'+bateaux.map(o=>'<button data-act="bateauSel" data-arg="'+o.i+'" id="atB'+o.i+'" style="font-size:11px;min-height:'+(doigt?44:28)+'px;border-radius:3px;padding:0;border:2px solid transparent;color:#10151c"></button>').join('')+'</div>');}
function uiAtelier(){if(!ATL||!$('atB'))return;const T=auTreuil(),r=enRevision(),n=bateaux.filter(o=>!o.at&&aRevoir(o)).length,s=bateaux[G.atelier.sel],p=prets().length;
  for(const [id,m] of [['bTapA',tapisAmont()],['bTapB',tapisAval()]]){$(id).classList.toggle('lit',m);$(id).textContent=m?'MARCHE':'ARRÊT';}
  for(const [id,q] of [['bAtS','sortir'],['bAtR','remettre']]){const non=refusTreuil(q);$(id).classList.toggle('lit',!non);$(id).title=non||(q==='sortir'?'Treuil : sortir le bateau sélectionné':'Treuil : remettre un bateau révisé sur le tapis');}
  $('nAt').textContent=auLocal().length+' / '+(ATL.places+1);
  $('atTxt').textContent=(T?'Treuil : bateau '+(T.i+1)+(T.at.e==='sort'?' en sortie.':T.at.e==='mut'?' déplacé dans le local.':' vers le tapis.'):s?'Bateau '+(s.i+1)+' sélectionné. '+(refusTreuil('sortir')||'Prêt à sortir.'):'Cliquez sur un bateau pour le sélectionner.')+(r?' Réparation du bateau '+(r.i+1)+' : '+Math.ceil(r.at.rev)+' s.':'')+(p?' '+p+(p>1?' révisés à remettre.':' révisé à remettre.'):'')+(n?' '+n+' à réviser.':'');
  for(const o of bateaux){const e=$('atB'+o.i),et=o.at?o.at.e==='stock'?o.at.k<0&&o.at.rev>0?'en réparation':o.at.rev>0?'stocké, à réviser':'au local, révisé':'au treuil':o.hs?'hors service':aRevoir(o)?'à réviser':'bon état';
    e.textContent=o.i+1;e.title='Bateau '+(o.i+1)+' : '+et+', usure '+Math.round(o.wear)+' %';e.style.background=o.hs?'var(--bad)':o.wear>=ENTRETIEN.revoir?'var(--warn)':'var(--ok)';e.style.opacity=o.at?.45:1;e.style.borderColor=cible(o)?'#fff':'transparent';}}
// aide et voyants : les textes communs parlent de trains
{const p=$('mHelp').querySelector('p');if(p)p.textContent='Vous êtes chef d\'attraction. Ouvrez l\'entrée de la file. Les bateaux traversent la gare au ralenti, sans s\'arrêter : les opérateurs font signe aux passagers de descendre, '+
    'puis aux suivants de monter. En manuel, c\'est vous qui donnez ces deux ordres (Descente, Montée). Montée envoie les visiteurs du quai vers le bateau vide le plus proche dans la gare : un bateau sans ordre repart avec ses passagers ou vide. Avant chaque descente, un bateau attend tant qu\'elle n\'est pas libre. Chaque lift se met en marche et s\'arrête à la main, et sa vitesse se règle avec − et +, comme celle du tapis de la gare. Attraction fermée : rangez les bateaux sur les lifts et dans la gare, dont le tapis s\'arrête aussi à la main. Arrêtez un lift, laissez les bateaux se serrer à son pied, remettez-le en marche, puis arrêtez-le quand il est plein. L\'arrêt d\'urgence coupe les tapis et le convoyeur de gare.'+
    (ATL?' Les bateaux s\'usent à chaque tour ; à '+ENTRETIEN.revoir+' %, révisez-les : cliquez sur le bateau (personne n\'y montera plus), arrêtez le tapis devant le local quand il y arrive vide, puis Sortir. Pour le remettre : dès qu\'il y a une place libre devant le local, arrêtez ce tapis, puis Retour. Un bateau négligé finit hors service et tourne à vide.':'');
  const l=$('lLift');if(l&&l.lastChild)l.lastChild.textContent='Lifts';}
const voyant=(id,etat)=>{const e=$(id);if(e)e.className='lamp'+(etat===2?' err':etat?' occ':' off');};
extension({nom:'aquatique',
  textes:{bilanCorrect:'Exploitation correcte. Des bateaux plus pleins feraient mieux.',bilanDifficile:'Exploitation difficile. Ouvrez l\'entrée et gardez le quai rempli.'},
  bilan:()=>[['Bateaux partis chargés',G.stats.disp]],
  ui(){uiAtelier();LIFTS.forEach((q,k)=>{const b=$('bLift'+k);if(!b)return;const m=liftMarche(q);b.classList.toggle('lit',m);b.textContent=m?'MARCHE':'ARRÊT';$('nLift'+k).textContent=surLift(k)+' / '+capLift(k)+' bateaux';});
    {const v=(k,x)=>{const e=$('vEau'+k);if(e)e.textContent=x.toFixed(2).replace('.',',')+' m/s';};v('g',G.vGare);G.vLifts.forEach((x,k)=>v(k,x));}
    {const b=$('bTapisG'),m=gareMarche();if(b){b.classList.toggle('lit',m);b.textContent=m?'MARCHE':'ARRÊT';const n=dansStation();$('nTapisG').textContent=n+(n>1?' bateaux':' bateau');}}
    const garA=!tapisAmont()&&!tapisAval(),arr=LIFTS.filter(q=>!liftMarche(q)).length,n=G.plat.filter(Boolean).length;
    $('hPlat').textContent=n+'/'+EAU.seats;
    const espace=L/Math.max(1,bateaux.filter(o=>!o.at&&!o.hs).length)/EAU.current;$('hWait').textContent=Math.round(G.queue.length/EAU.seats*espace*.5)+' min'; // un bateau tous les `espace` secondes (estimé)
    $('bStop').classList.toggle('lit',G.estop);$('bAuto').classList.toggle('man',!G.auto);
    const d=!G.auto&&!garA&&!!aDescendre(),m=!G.auto&&!garA&&n>0&&!!aMonter();
    $('bGate').disabled=$('bGo').disabled=G.auto||garA;$('bGate').classList.toggle('lit',d);$('bGo').classList.toggle('lit',m);
    voyant('lGare',G.mont.length?1:0);voyant('lLift',G.estop?2:bateaux.some(o=>(secAt(o.s)||{}).t==='lift')?1:0);voyant('lCourse',bateaux.some(o=>enDescente(o))?1:0);
    $('opNote').textContent=G.estop?'ARRÊT D\'URGENCE enclenché.':arr||garA?(arr?arr===LIFTS.length?'Lifts à l\'arrêt.':'Un lift à l\'arrêt.':'')+(garA?(arr?' ':'')+'Tapis de la gare à l\'arrêt.':'')+(G.open?' Remettez en marche pour faire tourner les bateaux.':' Entrée fermée.'):G.open?G.auto?'Gare en marche : les opérateurs font descendre et monter les passagers.':d?'Bateau à quai : ordonnez la descente.':m?'Ordonnez la montée.':'Opérateurs à vos ordres.':'Entrée fermée.';},
  hud:()=>' · Quai '+G.plat.filter(Boolean).length+'/'+EAU.seats});
