'use strict';
/* ══════════ PUPITRE des parcours d'eau : entrée, évacuation, arrêt d'urgence. La gare est en marche : ni portillons, ni départ, ni sécurités ══════════ */
{const cache=e=>{if(e)e.style.display='none';};
  for(const id of ['bRes','bByp','lOp0'])cache($(id)&&$(id).closest('.ctl'));cache($('lBrake'));
  for(const id of ['trains','tech'])cache($(id)&&$(id).closest('section'));}
// les deux boutons du quai commandent les opérateurs
for(const [id,texte,nom,aide] of [['bGate','DESC.','Descente','Faire descendre les passagers du bateau en gare'],['bGo','MONTÉE','Montée','Faire monter les visiteurs qui attendent au quai']]){
  const b=$(id);if(!b)continue;b.textContent=texte;b.title=aide;const p=b.closest('.ctl').querySelector('.plate');if(p)p.textContent=nom;}
{const b=$('bAuto');if(b)b.title='Opérateurs automatiques ou à vos ordres';}
// aide et voyants : les textes communs parlent de trains
{const p=$('mHelp').querySelector('p');if(p)p.textContent='Vous êtes chef d\'attraction. Ouvrez l\'entrée de la file. Les bateaux traversent la gare au ralenti, sans s\'arrêter : les opérateurs font signe aux passagers de descendre, '+
    'puis aux suivants de monter. En manuel, c\'est vous qui donnez ces deux ordres (Descente, Montée) : un bateau sans ordre repart avec ses passagers ou vide. Avant chaque descente, un bateau attend tant qu\'elle n\'est pas libre. L\'arrêt d\'urgence coupe les tapis et le convoyeur de gare.';
  const l=$('lLift');if(l&&l.lastChild)l.lastChild.textContent='Montées';}
const voyant=(id,etat)=>{const e=$(id);if(e)e.className='lamp'+(etat===2?' err':etat?' occ':' off');};
extension({nom:'aquatique',
  textes:{bilanCorrect:'Exploitation correcte. Des bateaux plus pleins feraient mieux.',bilanDifficile:'Exploitation difficile. Ouvrez l\'entrée et gardez le quai rempli.'},
  bilan:()=>[['Bateaux partis chargés',G.stats.disp]],
  ui(){const n=G.plat.filter(Boolean).length;
    $('hPlat').textContent=n+'/'+EAU.seats;
    const espace=L/bateaux.length/EAU.current;$('hWait').textContent=Math.round(G.queue.length/EAU.seats*espace*.5)+' min'; // un bateau tous les `espace` secondes (estimé)
    $('bStop').classList.toggle('lit',G.estop);$('bAuto').classList.toggle('man',!G.auto);
    const d=!G.auto&&!G.estop&&!!aDescendre(),m=!G.auto&&!G.estop&&n>0&&!!aMonter();
    $('bGate').disabled=G.auto||G.estop;$('bGo').disabled=G.auto||G.estop;$('bGate').classList.toggle('lit',d);$('bGo').classList.toggle('lit',m);
    voyant('lGare',G.mont.length?1:0);voyant('lLift',G.estop?2:bateaux.some(o=>(secAt(o.s)||{}).t==='lift')?1:0);voyant('lCourse',bateaux.some(o=>enDescente(o))?1:0);
    $('opNote').textContent=G.estop?'ARRÊT D\'URGENCE enclenché.':G.open?G.auto?'Gare en marche : les opérateurs font descendre et monter les passagers.':d?'Bateau à quai : ordonnez la descente.':m?'Ordonnez la montée.':'Opérateurs à vos ordres.':'Entrée fermée.';},
  hud:()=>' · Quai '+G.plat.filter(Boolean).length+'/'+EAU.seats});
