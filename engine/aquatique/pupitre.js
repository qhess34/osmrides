'use strict';
/* ══════════ PUPITRE des parcours d'eau : entrée, évacuation, arrêt d'urgence. La gare est en marche : ni portillons, ni départ, ni sécurités ══════════ */
{const cache=e=>{if(e)e.style.display='none';};
  for(const id of ['bRes','bByp','lOp0'])cache($(id)&&$(id).closest('.ctl'));cache($('lBrake'));
  for(const id of ['trains','tech'])cache($(id)&&$(id).closest('section'));}
// les deux boutons du quai commandent les opérateurs
for(const [id,texte,nom,aide] of EAU.arret?[EAU.envoi?['bGate','ENVOYER','Visiteurs','L\'opérateur envoie les visiteurs au bateau, ou arrête l\'envoi']:['bGate','OUVRIR','Portillons','Ouvrir ou fermer les portillons du quai'],['bGo','DÉPART','Départ','Donner le départ au bateau en gare']]:[['bGate','DESC.','Descente','Faire descendre les passagers du bateau en gare'],['bGo','MONTÉE','Montée','Faire monter les visiteurs qui attendent au quai']]){
  const b=$(id);if(!b)continue;b.textContent=texte;b.title=aide;const p=b.closest('.ctl').querySelector('.plate');if(p)p.textContent=nom;}
{const b=$('bAuto');if(b)b.title='Opérateurs automatiques ou à vos ordres';}
// sections titrées, comme sur les trains (propriétaire, 29/12 : ne pas mélanger les types de boutons)
const titreP=t=>`<div class="dsec"><span>${t}</span></div>`;
// une commande par lift et, pour les bûches, une pour le tapis de la gare : marche / arrêt, et bateaux présents dessus
const CMD_GARE=!!STATION&&!EAU.arret&&(EAU.shape==='buche'||!!PLATEAU),NOM_GARE=PLATEAU?'plateau':'tapis de la gare'; // gare entraînée, avec sa commande au pupitre
{const z=$('deskZones');if(z&&LIFTS.length)z.insertAdjacentHTML('beforebegin',titreP(CMD_GARE?PLATEAU?'Plateau et lift'+(LIFTS.length>1?'s':''):'Tapis et lifts':LIFTS.length>1?'Lifts':'Lift')+'<div class="deskrow">'+(CMD_GARE?'<div class="ctl"><button class="pb sq green" id="bTapisG" data-act="tapisGare" title="Mettre en marche ou arrêter le '+NOM_GARE+'"></button><div class="plate">'+(PLATEAU?'Plateau':'Tapis gare')+'<br><span id="nTapisG"></span></div></div>':'')+LIFTS.map((q,k)=>
    `<div class="ctl"><button class="pb sq green" id="bLift${k}" data-act="liftEau" data-arg="${k}" title="Mettre en marche ou arrêter le tapis du lift ${k+1}"></button><div class="plate">Lift ${k+1}<br><span id="nLift${k}"></span></div></div>`).join('')+'</div>');}
// lignes de frein : automatique ou serré, et lâcher un bateau (le canton suivant doit être libre)
{const z=$('deskZones');if(z&&FREINS.length)for(let i=0;i<FREINS.length;i+=2)z.insertAdjacentHTML('beforebegin',(i?'':titreP('Freins'))+'<div class="deskrow">'+FREINS.slice(i,i+2).map((f,j)=>{const k=i+j;return `<div class="ctl"><div style="display:flex;gap:4px"><button class="pb sq green" id="bFr${k}" data-act="freinEau" data-arg="${k}" title="Frein ${k+1} : automatique ou serré"></button>`+
    `<button class="pb sq amber" id="bLa${k}" data-act="lacherEau" data-arg="${k}" title="Lâcher un bateau dès que le canton suivant est libre">LÂCHER</button></div><div class="plate">Frein ${k+1}<br><span id="nFr${k}"></span></div></div>`;}).join('')+'</div>');}
// vitesse de chaque tapis : moins vite / plus vite
{const z=$('deskZones'),T=(STATION&&!EAU.arret?[['g',PLATEAU?'Vitesse du plateau':EAU.shape==='buche'?'Vitesse tapis gare':'Vitesse en gare']]:[]).concat(LIFTS.map((q,k)=>[k,'Vitesse lift '+(k+1)]));
  if(z&&T.length)z.insertAdjacentHTML('beforebegin',titreP('Vitesses')+'<div class="deskrow">'+T.map(([k,n])=>`<div class="ctl"><div style="display:flex;gap:4px">`+[['-','−','Ralentir'],['+','+','Accélérer']].map(([s,t,a])=>
    `<button class="pb sq" style="width:44px;min-width:44px" data-act="vitesseEau" data-arg="${k}:${s}" title="${a}">${t}</button>`).join('')+`</div><div class="plate">${n}<br><span id="vEau${k}"></span></div></div>`).join('')+'</div>');}
// atelier : les deux parties du tapis (la commande centrale reste au-dessus) et le treuil
{const z=$('deskZones'),c=(id,act,arg,cls,txt,ti,pl)=>`<div class="ctl"><button class="pb sq ${cls}" id="${id}" data-act="${act}" data-arg="${arg}" title="${ti}">${txt}</button><div class="plate">${pl}</div></div>`;
  if(z&&ATL)z.insertAdjacentHTML('beforebegin',titreP('Local de maintenance')+'<div class="deskrow">'+c('bTapA','tapisPartie','amont','green','','Tapis de la gare en amont du local : marche ou arrêt','Tapis amont')+c('bTapB','tapisPartie','aval','green','','Tapis de la gare devant le local : marche ou arrêt','Tapis devant<br>le local')+
    c('bAtS','treuil','sortir','amber','SORTIR','Treuil : sortir le bateau sélectionné','Treuil')+c('bAtR','treuil','remettre','amber','RETOUR','Treuil : remettre un bateau révisé sur le tapis','Local <span id="nAt"></span>')+'</div>');
  // liste des bateaux, avec ou sans local : une case par bateau, cliquable (selection.js)
  if(z)z.insertAdjacentHTML('beforebegin',titreP('Bateaux')+casesVehicules(bateaux.length,'atB','atTxt','bateauSel'));}
// cases et texte de la liste. Sans local (ni usure ni révision) : la couleur dit où est le bateau, le texte donne l'état et les passagers du bateau sélectionné
const COUL_BAT={gare:'#7f9c80',arret:'#c0a465',marche:'#8b9ca8'};
function uiListe(){if(!$('atB'))return;if(ATL)return uiAtelier();const s=bateaux[G.atelier.sel]||bateaux[cam.follow]; // sélectionné, sinon suivi par la caméra
  $('atTxt').textContent=s?'Bateau '+(s.i+1)+(choisi(s)?' sélectionné : ':' suivi : ')+etatBateau(s).t+', '+passagers(s)+'.':'Cliquez sur une case pour suivre ce bateau et voir son état. Vert : en gare ; jaune : à l\'arrêt ; gris : en marche.';
  for(const o of bateaux){const q=etatBateau(o);uiCase('atB',o.i,'Bateau '+(o.i+1)+' : '+q.t+', '+passagers(o),COUL_BAT[q.c],o===s);}}
function uiAtelier(){const T=auTreuil(),r=enRevision(),n=bateaux.filter(o=>!o.at&&aRevoir(o)).length,s=bateaux[G.atelier.sel],p=prets().length;
  for(const [id,m,c] of [['bTapA',tapisAmont(),G.convoyeur],['bTapB',tapisAval(),G.convoyeur2]]){$(id).classList.toggle('lit',m);$(id).textContent=etatCv(m,c);}
  for(const [id,q] of [['bAtS','sortir'],['bAtR','remettre']]){const non=refusTreuil(q);$(id).classList.toggle('lit',!non);$(id).title=non||(q==='sortir'?'Treuil : sortir le bateau sélectionné':'Treuil : remettre un bateau révisé sur le tapis');}
  $('nAt').textContent=auLocal().length+' / '+(ATL.places+1);
  $('atTxt').textContent=(T?'Treuil : bateau '+(T.i+1)+(T.at.e==='sort'?' en sortie.':T.at.e==='mut'?' déplacé dans le local.':' vers le tapis.'):s&&s.at?'Bateau '+(s.i+1)+' sélectionné : '+etatLocal(s)+'.':s?'Bateau '+(s.i+1)+' sélectionné. '+(refusTreuil('sortir')||'Prêt à sortir.'):'Cliquez sur un bateau pour le sélectionner.')+(r&&r!==s?' Réparation du bateau '+(r.i+1)+' : '+Math.ceil(r.at.rev)+' s.':'')+(p?' '+p+(p>1?' révisés à remettre.':' révisé à remettre.'):'')+(n?' '+n+' à réviser.':'');
  for(const o of bateaux){const et=o.at?etatLocal(o):o.hs?'hors service':aRevoir(o)?'à réviser':'bon état';
    uiCase('atB',o.i,'Bateau '+(o.i+1)+' : '+et+', usure '+Math.round(o.wear)+' %',o.hs?'var(--bad)':o.wear>=ENTRETIEN.revoir?'var(--warn)':'var(--ok)',cible(o),!!o.at);}}
// aide et voyants : les textes communs parlent de trains
{const p=$('mHelp').querySelector('p');if(p)p.textContent=(EAU.arret?'Vous êtes chef d\'attraction. Ouvrez l\'entrée de la file. Le bateau s\'arrête en gare et ses passagers descendent. En automatique, '+(EAU.envoi?'l\'opérateur envoie les visiteurs au bateau et donne le départ. En manuel, c\'est vous : Envoyer, puis Arrêter, puis Départ. ':'les opérateurs ouvrent les portillons, les ferment et donnent le départ. En manuel, c\'est vous : Portillons, puis Départ quand ils sont fermés. ')+
    (FREINS.length?'Les lignes de frein tiennent les bateaux éloignés : plusieurs peuvent s\'y suivre, et le premier part quand celui de devant est assez loin. Un frein serré retient tout ; Lâcher en laisse partir un seul. ':'')+'Avant chaque descente, un bateau attend tant que celui de devant n\'est pas assez loin. L\'arrêt d\'urgence coupe le lift, serre les freins et interdit les départs.':'Vous êtes chef d\'attraction. Ouvrez l\'entrée de la file. Les bateaux traversent la gare au ralenti, sans s\'arrêter : les opérateurs font signe aux passagers de descendre, '+
    'puis aux suivants de monter. En manuel, c\'est vous qui donnez ces deux ordres (Descente, Montée). Montée envoie les visiteurs du quai vers le bateau vide le plus proche dans la gare : un bateau sans ordre repart avec ses passagers ou vide. Avant chaque descente, un bateau attend tant qu\'elle n\'est pas libre. Chaque lift se met en marche et s\'arrête à la main, et sa vitesse se règle avec − et +, comme celle '+(PLATEAU?'du plateau. Le plateau tourne lentement avec les bouées : les visiteurs le traversent pour monter et descendre. S\'il est arrêté, plus aucune bouée n\'avance en gare, et le lift qui y mène s\'arrête aussi.':'du tapis de la gare. Un tapis s\'arrête avec celui qui le suit directement, et repart avec lui. Attraction fermée : rangez les bateaux sur les lifts et dans la gare, dont le tapis s\'arrête aussi à la main. Arrêtez un lift, laissez les bateaux se serrer à son pied, remettez-le en marche, puis arrêtez-le quand il est plein.')+(PLATEAU?' L\'arrêt d\'urgence arrête le lift et le plateau.':' L\'arrêt d\'urgence coupe les tapis et le convoyeur de gare.')+
    (ATL?' Les bateaux s\'usent à chaque tour ; à '+ENTRETIEN.revoir+' %, révisez-les : cliquez sur le bateau (personne n\'y montera plus), arrêtez le tapis devant le local quand il y arrive vide, puis Sortir. Pour le remettre : dès qu\'il y a une place libre devant le local, arrêtez ce tapis, puis Retour. Un bateau négligé finit hors service et tourne à vide.':''))+(ATL?'':' Cliquez sur un bateau, ou sur sa case au pupitre, pour voir où il est et combien de passagers il porte.');
  const l=$('lLift');if(l&&l.lastChild)l.lastChild.textContent='Lifts';}
const etatCv=(m,cmd)=>m?'MARCHE':cmd!==false&&!G.estop?'ATTEND':'ARRÊT'; // ATTEND : en marche au pupitre, arrêté avec le convoyeur suivant
const voyant=(id,etat)=>{const e=$(id);if(e)e.className='lamp'+(etat===2?' err':etat?' occ':' off');};
extension({nom:'aquatique',
  textes:{bilanCorrect:'Exploitation correcte. Des bateaux plus pleins feraient mieux.',bilanDifficile:'Exploitation difficile. Ouvrez l\'entrée et gardez le quai rempli.'},
  bilan:()=>[['Bateaux partis chargés',G.stats.disp]],
  ui(){uiListe();FREINS.forEach((f,k)=>{const b=$('bFr'+k);if(!b)return;b.classList.toggle('lit',G.freins[k]);b.textContent=G.freins[k]?'AUTO':'SERRÉ';$('bLa'+k).classList.toggle('lit',!!G.lacher[k]);$('nFr'+k).textContent=surFrein(k)+' / '+f.cap+(parScripts()?' · script':' · devant '+dansCanton(k)+' / '+f.adm);});LIFTS.forEach((q,k)=>{const b=$('bLift'+k);if(!b)return;const m=liftMarche(q);b.classList.toggle('lit',m);const sc=liftScript('Lift'+(k+1)),at=!sc&&G.lifts[k]!==false&&!m&&!G.estop,p=apres(q);b.textContent=etatCv(m,sc?false:G.lifts[k]);$('nLift'+k).textContent=surLift(k)+' / '+capLift(k)+' bateaux'+(at?' · attend '+(p===STATION?PLATEAU?'le plateau':'la gare':'le lift suivant'):'')+(liftScript('Lift'+(k+1))?' · arrêté par un script':'');});
    {const v=(k,x)=>{const e=$('vEau'+k);if(e)e.textContent=x.toFixed(2).replace('.',',')+' m/s';};v('g',G.vGare);G.vLifts.forEach((x,k)=>v(k,x));}
    {const b=$('bTapisG'),m=gareMarche();if(b){b.classList.toggle('lit',m);b.textContent=etatCv(m,ATL?G.convoyeur2:G.convoyeur);const n=dansStation();$('nTapisG').textContent=n+(n>1?' bateaux':' bateau');}}
    const garA=!tapisAmont()&&!tapisAval(),arr=LIFTS.filter(q=>!liftMarche(q)).length,n=G.plat.filter(Boolean).length;
    $('hPlat').textContent=n+'/'+EAU.seats;
    const espace=L/Math.max(1,bateaux.filter(o=>!o.at&&!o.hs).length)/EAU.current;$('hWait').textContent=Math.round(G.queue.length/EAU.seats*espace*.5)+' min'; // un bateau tous les `espace` secondes (estimé)
    $('bStop').classList.toggle('lit',G.estop);
    if(EAU.arret){const o=aQuai(),p=!G.auto&&!refusPortillons()&&!G.portes&&G.plat.some((r,i)=>r&&r.on&&!o.seats[i]),d=!G.auto&&!refusDepart()&&o.seats.some(Boolean);
      $('bGate').textContent=G.portes?EAU.envoi?'ARRÊTER':'FERMER':EAU.envoi?'ENVOYER':'OUVRIR';$('bGate').disabled=$('bGo').disabled=G.auto;$('bGate').classList.toggle('lit',G.portes||p);$('bGo').classList.toggle('lit',d);
      voyant('lGare',o?1:0);voyant('lLift',G.estop?2:LIFTS.some((q,k)=>surLift(k))?1:0);voyant('lCourse',bateaux.some(o=>enDescente(o))?1:0);
      const s=FREINS.map((f,k)=>G.freins[k]?0:k+1).filter(Boolean);$('opNote').textContent=G.estop?'ARRÊT D\'URGENCE enclenché.':(arr?'Lift à l\'arrêt. ':'')+(s.length?'Frein '+s.join(', ')+' serré. ':'')+(!G.open?'Entrée fermée.':!o?'En attente d\'un bateau.':G.auto?EAU.envoi?'Opérateurs : envoi des visiteurs et départs.':'Opérateurs : portillons et départs.':refusPortillons()||(G.portes?(EAU.envoi?'Visiteurs envoyés : arrêtez l\'envoi quand le bateau est plein.':'Portillons ouverts : fermez-les quand le bateau est plein.'):d?'Donnez le départ.':p?EAU.envoi?'Envoyez les visiteurs.':'Ouvrez les portillons.':refusDepart()||'Opérateurs à vos ordres.'));return;}
    const d=!G.auto&&!garA&&!!aDescendre(),m=!G.auto&&!garA&&n>0&&!!aMonter();
    $('bGate').disabled=$('bGo').disabled=G.auto||garA;$('bGate').classList.toggle('lit',d);$('bGo').classList.toggle('lit',m);
    voyant('lGare',G.mont.length?1:0);voyant('lLift',G.estop?2:bateaux.some(o=>(secAt(o.s)||{}).t==='lift')?1:0);voyant('lCourse',bateaux.some(o=>enDescente(o))?1:0);
    $('opNote').textContent=G.estop?'ARRÊT D\'URGENCE enclenché.':arr||garA?(arr?arr===LIFTS.length?'Lifts à l\'arrêt.':'Un lift à l\'arrêt.':'')+(garA?(arr?' ':'')+(PLATEAU?'Plateau':'Tapis de la gare')+' à l\'arrêt.':'')+(G.open?' Remettez en marche pour faire tourner les bateaux.':' Entrée fermée.'):G.open?G.auto?'Gare en marche : les opérateurs font descendre et monter les passagers.':d?'Bateau à quai : ordonnez la descente.':m?'Ordonnez la montée.':'Opérateurs à vos ordres.':'Entrée fermée.';},
  enCours(){const R=[],T=ATL&&auTreuil(),r=ATL&&enRevision(); // boutons dont l'action est en cours (engine/noyau/interface.js)
    if(T)R.push(T.at.e==='sort'?'bAtS':T.at.e==='remise'&&'bAtR','atB'+T.i); // treuil ; déplacement dans le local (équipe seule) : la case du bateau
    if(r)R.push('atB'+r.i); // réparation
    FREINS.forEach((f,k)=>{if(G.lacher[k])R.push('bLa'+k);}); // lâcher demandé, jusqu'au départ du bateau
    if(QUAI){const monte=G.mont.some(m=>!m.out);
      if(!EAU.arret)R.push((G.signeD>0||G.mont.some(m=>m.out))&&'bGate',monte&&'bGo');else if(EAU.envoi?monte:G.porteA!==(G.portes?1:0))R.push('bGate');}
    return R;},
  hud:()=>' · Quai '+G.plat.filter(Boolean).length+'/'+EAU.seats});
