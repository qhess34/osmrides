'use strict';
/* ══════════ PUPITRE des parcours d'eau : on garde les boutons utiles du pupitre commun, on masque ce qui est propre aux trains ══════════ */
{const cache=e=>{if(e)e.style.display='none';};
  for(const id of ['bRes','bByp','lOp0'])cache($(id)&&$(id).closest('.ctl'));cache($('lBrake'));
  for(const id of ['trains','tech'])cache($(id)&&$(id).closest('section'));}
const voyant=(id,etat)=>{const e=$(id);if(e)e.className='lamp'+(etat===2?' err':etat?' occ':' off');};
extension({nom:'aquatique',
  ui(){const b=aQuai(),n=G.plat.filter(Boolean).length,r=refusDepart(b);
    $('hPlat').textContent=n+'/'+EAU.seats;
    const it=intervalles.length?intervalles.reduce((a,v)=>a+v,0)/intervalles.length:25;$('hWait').textContent=Math.round(G.queue.length/EAU.seats*it*.5)+' min';
    $('bAuto').classList.toggle('manu',!G.auto);$('bGate').classList.toggle('lit',G.gatesOpen);$('bGate').disabled=!G.gatesOpen&&(!b||b.debarque);
    $('bGo').disabled=!!r;$('bStop').classList.toggle('lit',G.estop);
    voyant('lGare',b?1:0);voyant('lLift',G.estop?2:bateaux.some(o=>(secAt(o.s)||{}).t==='lift')?1:0);voyant('lCourse',bateaux.some(o=>enDescente(o))?1:0);
    $('opNote').textContent=G.estop?'ARRÊT D\'URGENCE enclenché.':!b?'En attente du prochain bateau.':b.debarque?'Débarquement.':G.gatesOpen?'Embarquement : fermez les portillons quand le bateau est plein.':
      r?'Départ : '+r+'.':b.seats.some(Boolean)?'Bateau prêt à partir.':'Bateau à quai, vide : ouvrez les portillons.';},
  hud:()=>' · Quai '+G.plat.filter(Boolean).length+'/'+EAU.seats});
