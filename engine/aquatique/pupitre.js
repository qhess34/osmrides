'use strict';
/* ══════════ PUPITRE des parcours d'eau : entrée, évacuation, arrêt d'urgence. La gare est en marche : ni portillons, ni départ, ni sécurités ══════════ */
{const cache=e=>{if(e)e.style.display='none';};
  for(const id of ['bAuto','bGate','bRes','bGo','bByp','lOp0'])cache($(id)&&$(id).closest('.ctl'));cache($('lBrake'));
  for(const id of ['trains','tech'])cache($(id)&&$(id).closest('section'));}
// aide et voyants : les textes communs parlent de trains
{const p=$('mHelp').querySelector('p');if(p)p.textContent='Vous êtes chef d\'attraction. Ouvrez l\'entrée de la file. Les bateaux traversent la gare au ralenti, sans s\'arrêter : les opérateurs font signe aux passagers de descendre, '+
    'puis aux suivants de monter. Avant chaque descente, un bateau attend tant qu\'elle n\'est pas libre. L\'arrêt d\'urgence coupe les tapis et le convoyeur de gare.';
  const l=$('lLift');if(l&&l.lastChild)l.lastChild.textContent='Montées';}
const voyant=(id,etat)=>{const e=$(id);if(e)e.className='lamp'+(etat===2?' err':etat?' occ':' off');};
extension({nom:'aquatique',
  textes:{bilanCorrect:'Exploitation correcte. Des bateaux plus pleins feraient mieux.',bilanDifficile:'Exploitation difficile. Ouvrez l\'entrée et gardez le quai rempli.'},
  bilan:()=>[['Bateaux partis chargés',G.stats.disp]],
  ui(){const n=G.plat.filter(Boolean).length;
    $('hPlat').textContent=n+'/'+EAU.seats;
    const espace=L/bateaux.length/EAU.current;$('hWait').textContent=Math.round(G.queue.length/EAU.seats*espace*.5)+' min'; // un bateau tous les `espace` secondes (estimé)
    $('bStop').classList.toggle('lit',G.estop);
    voyant('lGare',G.mont.length?1:0);voyant('lLift',G.estop?2:bateaux.some(o=>(secAt(o.s)||{}).t==='lift')?1:0);voyant('lCourse',bateaux.some(o=>enDescente(o))?1:0);
    $('opNote').textContent=G.estop?'ARRÊT D\'URGENCE enclenché.':G.open?'Gare en marche : les opérateurs font descendre et monter les passagers.':'Entrée fermée.';},
  hud:()=>' · Quai '+G.plat.filter(Boolean).length+'/'+EAU.seats});
