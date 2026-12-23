'use strict';
/* ══════════ PUPITRE des parcours d'eau : on garde les boutons utiles du pupitre commun, on masque ce qui est propre aux trains ══════════ */
{const cache=e=>{if(e)e.style.display='none';};
  for(const id of ['bRes','bByp','lOp0'])cache($(id)&&$(id).closest('.ctl'));cache($('lBrake'));
  for(const id of ['trains','tech'])cache($(id)&&$(id).closest('section'));}
// aide et voyants : les textes communs parlent de trains
{const p=$('mHelp').querySelector('p');if(p)p.textContent='Vous êtes chef d\'attraction. Ouvrez l\'entrée de la file. Quand un bateau s\'arrête à quai, les voyageurs descendent ; ouvrez les portillons, laissez embarquer, '+
    'refermez-les, puis donnez le départ (en mode automatique, le bateau part seul une fois les portillons fermés). Avant chaque descente, un bateau attend tant qu\'elle n\'est pas libre.';
  const l=$('lLift');if(l&&l.lastChild)l.lastChild.textContent='Montées';}
const voyant=(id,etat)=>{const e=$(id);if(e)e.className='lamp'+(etat===2?' err':etat?' occ':' off');};
extension({nom:'aquatique',
  textes:{bilanCorrect:'Exploitation correcte. Des départs plus réguliers feraient mieux.',bilanDifficile:'Exploitation difficile. Ouvrez l\'entrée et ne laissez pas les bateaux attendre à quai.'},
  bilan:()=>[['Bateaux envoyés',G.stats.disp]],
  ui(){const b=aQuai(),n=G.plat.filter(Boolean).length,r=refusDepart(b);
    $('hPlat').textContent=n+'/'+EAU.seats;
    const it=intervalles.length?intervalles.reduce((a,v)=>a+v,0)/intervalles.length:25;$('hWait').textContent=Math.round(G.queue.length/EAU.seats*it*.5)+' min';
    $('bAuto').classList.toggle('manu',!G.auto);$('bGate').classList.toggle('lit',G.gatesOpen);$('bGate').disabled=!G.gatesOpen&&(!b||b.debarque);
    $('bGo').disabled=!!r;$('bStop').classList.toggle('lit',G.estop);
    voyant('lGare',b?1:0);voyant('lLift',G.estop?2:bateaux.some(o=>(secAt(o.s)||{}).t==='lift')?1:0);voyant('lCourse',bateaux.some(o=>enDescente(o))?1:0);
    $('opNote').textContent=G.estop?'ARRÊT D\'URGENCE enclenché.':!b?'En attente du prochain bateau.':b.debarque?'Débarquement.':G.gatesOpen?'Embarquement : fermez les portillons quand le bateau est plein.':
      r?'Départ : '+r+'.':b.seats.some(Boolean)?'Bateau prêt à partir.':'Bateau à quai, vide : ouvrez les portillons.';},
  hud:()=>' · Quai '+G.plat.filter(Boolean).length+'/'+EAU.seats});
