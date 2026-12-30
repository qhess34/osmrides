'use strict';
/* ══════════ REBROUSSEMENTS ET AIGUILLAGES DU CIRCUIT (docs/ref/voie.md « Circuit à rebroussement ») ══════════
   Une impasse du circuit (REBS, engine/voies/trace.js) : le véhicule y entre par un aiguillage, s'arrête avant le butoir, puis repart dans l'autre sens par l'autre branche. Sa pointe est du côté de l'impasse.
   - Zone d'attente de l'impasse (z) : celle dont le point d'arrêt est entre la pointe et le butoir. Une seule voie pour l'aller et le retour : un seul véhicule à la fois, le canton qui mène à l'impasse
     ne se libère que quand il a quitté l'aiguillage (AIG.fin : la couche du type en fait la fin du canton).
   - Aiguillage à deux positions, 0 « Arrivée » (le véhicule entre dans l'impasse), 1 « Départ » (il en sort). Rotatif (deux voies sur un cadre qui tourne autour de son axe, comme l'aiguillage
     rotatif d'un garage : même dessin). Hors d'« Arrivée », la zone d'attente d'avant retient les véhicules ; hors de « Départ », la zone de l'impasse retient le sien.
   - Il ne bouge jamais sous un véhicule ni devant un véhicule en approche (agLock), et jamais seul : pupitre ou script (engine/noyau/scripts.js). État sauvegardé : G.ag[id] = {pos, to, k, d}.
   - Partie mobile : de la pointe au point où les deux branches sont écartées de AG_ECART m (ESTIMÉ, sauf OSM.rebs[k].len lu dans OSM). OSM.rebs = [{id (nœud railway=switch), len}] dans l'ordre de marche. */
const AG_ECART=1.5,AG_LMAX=9,AG_POS=['Arrivée','Départ'],AG_MARGE=.5; // m : écart des deux voies au bout du cadre, longueur au plus, marge derrière le véhicule (ESTIMÉS)
const REBZ={}; // zone d'attente -> aiguillage de son impasse
const AIG=REBS.map((q,i)=>{const o=(OSM.rebs||[])[i]||{},f=mkF(),p=s=>{frameAt(s,f);return [f.p.x,f.p.z];};
  let len=+o.len||0;if(!len){len=1;while(len<AG_LMAX){const a=p(q.a-len),b=p(q.b+len);if(Math.hypot(a[0]-b[0],a[1]-b[1])>=AG_ECART)break;len+=.25;}}
  const z=WZ.find(w=>zStop(w)>q.a&&zStop(w)<q.r);if(!z)throw new Error('Impasse '+q.k+' : aucune zone d\'attente (brake_run, block_brake ou waiting) entre l\'aiguillage et le butoir');
  const k=WZ.indexOf(z),av=k>0?WZ[k-1]:null,H=VOIES.retenue,haut=!!H&&H.s<q.a-len&&(av==null||H.s>zStop(av)); // retenue du type (haut du lift) plus proche de l'aiguillage que la zone d'avant
  if(!(k<WZ.length-1))throw new Error('Impasse '+q.k+' : il faut une zone d\'attente entre l\'impasse et la gare');
  if(zStop(z)-VL<q.a)console.warn('Impasse '+q.k+' : véhicule trop long ('+VL.toFixed(1)+' m) pour dégager l\'aiguillage à l\'arrêt ('+(zStop(z)-q.a).toFixed(1)+' m)');
  if(!haut&&av!=null)len=Math.max(.5,Math.min(len,q.a-zStop(av)-.3)); // le cadre commence après le point d'arrêt d'avant
  // axe du cadre : de la pointe vers le milieu des deux branches
  const P=p(q.a),A=p(q.a-len),B=p(q.b+len),ux=(A[0]+B[0])/2-P[0],uz=(A[1]+B[1])/2-P[1],l=Math.hypot(ux,uz)||1,ligne=(a,b)=>{const n=Math.max(2,Math.ceil((b-a)/.25));return Array.from({length:n+1},(_,j)=>p(a+(b-a)*j/n));};
  const r=REBZ[z]={i,id:'ag'+(o.id||i+1),name:REBS.length>1?'Aiguillage '+(i+1):'Aiguillage du circuit',pos:AG_POS,a:q.a,r:q.r,b:q.b,len,z,zs:zStop(z),fin:q.b+len+AG_MARGE,hold:haut?null:av,haut,holdS:haut?H.s:zStop(av),
    x:P[0],z0:P[1],vx:-uz/l,vz:ux/l,br:[[q.a-len,q.a],[q.b,q.b+len]],pts:[ligne(q.a-len,q.a),ligne(q.b,q.b+len)]};return r;});
Object.assign(G,{ag:{}});
const agSt=r=>{G.ag=G.ag&&typeof G.ag==='object'?G.ag:{};return G.ag[r.id]=G.ag[r.id]||{pos:0,to:0,k:1,d:MV.t};};
const agMoving=r=>{const s=agSt(r);return s.pos!==s.to;},agSur=(r,p)=>!agMoving(r)&&agSt(r).pos===p;
const agC=r=>{const s=agSt(r);return Math.cos(Math.PI*lerp(s.pos,s.to,s.k));}; // cos de l'angle du cadre : 1 sur « Arrivée », -1 sur « Départ »
// verrou : véhicule parti de la dernière retenue vers l'impasse et pas encore arrêté à son point, ou reparti sans avoir dégagé l'aiguillage
const agLock=r=>VEHICULES.find(o=>o.st==='run'&&(o.s>r.holdS+.05&&o.s<r.zs-.25&&!(r.haut&&VOIES.retenue.tient(o))||o.s>r.r&&o.s<r.fin+VL));
const agRetient=z=>AIG.find(r=>r.hold===z&&!agSur(r,0)||r.z===z&&!agSur(r,1));
const agHaut=()=>AIG.some(r=>r.haut&&!agSur(r,0)); // la retenue du type attend l'aiguillage
function agVa(i,p){const r=AIG[i];if(!r||!(p===0||p===1))return false;const s=agSt(r),N=r.name;
  if(G.estop)return refuse(N+' : commande refusée, arrêt d\'urgence enclenché.');
  if(agMoving(r))return refuse(N+' en mouvement : attendez qu\'il soit en place.');
  if(p===s.pos)return refuse(N+' déjà sur « '+r.pos[p]+' ».');
  const o=agLock(r);if(o)return refuse(N+' verrouillé : '+o.name+' y est ou s\'en approche.');
  s.to=p;s.k=0;s.d=MV.t;log(N+' commandé vers « '+r.pos[p]+' ».');return true;}
function avanceAiguillages(dt){if(G.estop)return;for(const r of AIG){const s=agSt(r);if(s.pos===s.to)continue;s.k+=dt/(s.d||MV.t);if(s.k>=1){s.k=1;s.pos=s.to;log(r.name+' en place sur « '+r.pos[s.pos]+' ».');}}}
// Éditeur et tests (lecture seule)
function aiguillagesEd(){return AIG.map(r=>({id:r.id,name:r.name,pos:r.pos.slice(),cur:agSt(r).pos,zone:r.z,hold:r.haut?'Lift':r.hold,len:+r.len.toFixed(2),a:r.a,r:r.r,b:r.b,pts:r.pts}));}
extension({nom:'voies',actions:{ag(arg){const q=String(arg).split(':');agVa(+q[0],+q[1]);}}});
