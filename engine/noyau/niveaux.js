'use strict';
/* Niveaux affichés (propriétaire 30/12, Pégase Express : « il y a beaucoup des layers, regarde pour ajouter des boutons pour masquer des niveaux individuellement »). */
/* Un bouton de carte par niveau OSM (layer, sinon level) présent autour de l'attraction : voie, file, sortie, escaliers, bâtiments, structures, passerelles. Aucun allumé : tout est montré. Un ou plusieurs allumés :
   seulement ces niveaux (propriétaire 31/12 : « plutôt en affichant un niveau plutôt qu'en le masquant ») ; éteindre le dernier remontre tout. Un niveau masqué retire de l'IMAGE tout ce qui
   est à ce niveau (sans tag : niveau 0), ombres et visiteurs compris ; le paysage (herbe, eau, arbres, zones piétonnes, sol des bâtiments) reste. La simulation ne lit jamais NIVM : trains, file et
   barrières continuent. Non sauvegardé. L'éditeur n'accepte aucun clic sur un objet masqué (cheminA, escA, nivVoieMasquee, nivVus).
   Le type donne : niveauxVoie() (niveaux de sa voie), niveauxA(x, z, d) (niveaux de ses voies à moins de d du point), niveauGare() ; ses objets triés portent nv (niveau exact) quand il diffère de r (rang). */
const NIVV=new Set,NIVM=new Set; // niveaux choisis (boutons allumés) ; niveaux masqués : tous les autres, aucun sans choix
const nivOff=n=>NIVM.size>0&&NIVM.has(n||0);
const nivObjet=o=>nivOff(o.nv!=null?o.nv:o.r); // objet de la liste triée ; nv 'tous' : jamais masqué en bloc
const nivGare=()=>NIVM.size>0&&nivOff(fournit('niveauGare',0));
// niveau d'un escalier : son layer / level, sinon le plus bas des chemins qui y arrivent (il monte de celui-là, ESTIMÉ), sinon 0
const nivEsc=o=>{if(o.niv===undefined){const v=lvOf(o);let m=null;if(v==null)for(const a of QWAYS)if([o.p[0],o.p[o.p.length-1]].some(e=>a.p.some(q=>Math.hypot(q[0]-e[0],q[1]-e[1])<.12))){const n=lvOf(a)||0;if(m==null||n<m)m=n;}
  o.niv=v!=null?v:m||0;}return o.niv;};
const NIVW=new Map,nivWay=id=>{if(!NIVW.has(id)){const m=/^marches (\d+)$/.exec(id||''),a=m?null:QWAYS.find(a=>a.id===id);NIVW.set(id,m?nivEsc(STAIRS[+m[1]]):a?lvOf(a)||0:0);}return NIVW.get(id);}; // chemin (ou escalier « marches i ») de la file
// niveau de la file à d m du début du tronçon e (points QWS, 0,5 m) ; recalculé quand la file est retracée (nivFileRaz)
let NIVE=new Map;const nivFileRaz=()=>{NIVE=new Map;};
function nivFileA(e,d){let T=NIVE.get(e);if(!T){const pi=SEGS.indexOf(e);let l=0,p=null;T=[];for(const q of QWS)if(q.pi===pi){if(p)l+=Math.hypot(q.x-p.x,q.z-p.z);p=q;T.push([l,nivWay(q.wid),q]);}NIVE.set(e,T);}
  if(!T.length)return null;let a=0,b=T.length-1;while(a<b){const m=(a+b)>>1;if(T[m][0]<d)a=m+1;else b=m;}return a&&d-T[a-1][0]<T[a][0]-d?T[a-1]:T[a];}
// étages superposés de la file (simulation, segSpots) : numéro d'étage d'une place si une autre allée de la file, sans nœud commun tout près, passe dessus ou dessous ; 0 sinon. Deux visiteurs d'étages différents
// ne se gênent pas. Chemin : son niveau (> 0), si l'autre est d'un autre niveau ; escalier : un numéro à lui (il passe d'un niveau à l'autre, volées empilées)
function nivEtage(e,d){const T=nivFileA(e,d);if(!T)return 0;const q=T[2];if(q.nvs===undefined){const lie=o=>{const a=nivFile(q.wid),b=nivFile(o.wid);return !a||!b||a.p.some(m=>Math.hypot(m[0]-q.x,m[1]-q.z)<1.2&&b.p.some(n=>Math.hypot(m[0]-n[0],m[1]-n[1])<.1));},
    esc=/^marches (\d+)$/.exec(q.wid||''),croise=QWS.some(o=>o.wid!==q.wid&&Math.abs(o.x-q.x)<1.2&&Math.abs(o.z-q.z)<1.2&&(esc||nivWay(o.wid)!==T[1])&&!lie(o));
  q.nvs=!croise?0:esc?1000+ +esc[1]:Math.max(0,T[1]);}return q.nvs;}
// visiteur masqué : dans la file, le niveau de sa place ; ailleurs, celui des chemins et escaliers sous ses pieds (un seul visible suffit), 0 sans chemin
const nivV=v=>NIVM.size>0&&(v.mode==='q'&&v.e?nivOff((nivFileA(v.e,v.e.len-v.r)||[0,0])[1]):nivPas(v.x,v.z));
function nivPas(x,z){let n=0;for(const a of QWAYS)if(dPl(x,z,a.p)<Math.min(a.hw,1.2)){if(!nivOff(lvOf(a)))return false;n++;}
  for(const o of STAIRS)if(x>o.x0&&x<o.x1&&z>o.z0&&z<o.z1&&dPl(x,z,o.p)<(o.w||1.5)/2){if(!nivOff(nivEsc(o)))return false;n++;}return n?true:nivOff(0);}
// barrière de file : masquée avec les chemins qu'elle barre
const nivBar=g=>NIVM.size>0&&(()=>{const m=[(g.h[0]+g.a[0])/2,(g.h[1]+g.a[1])/2],W=QWAYS.filter(a=>a.q&&dPl(m[0],m[1],a.p)<1);return W.length?W.every(a=>nivOff(lvOf(a))):nivOff(0);})();
// éditeur : point où toutes les voies sont masquées ; morceaux visibles d'un tracé (niv : niveau de chaque point)
const nivVoieMasquee=(x,z,d)=>{if(!NIVM.size)return false;const L=fournit('niveauxA',null,x,z,d);return !!L&&L.length>0&&L.every(nivOff);};
const nivVus=(pts,niv)=>{if(!NIVM.size||!niv)return [pts];const o=[];let r=[];pts.forEach((q,i)=>{if(nivOff(niv[i])){if(r.length>1)o.push(r);r=[];}else r.push(q);});if(r.length>1)o.push(r);return o;};
// niveaux présents : à moins de NIV_PRES de la voie ou de la file (le reste du parc n'ajoute pas de bouton)
const NIV_PRES=8; // m, ESTIMÉ
const NIVEAUX=(()=>{const S=new Set([0].concat(fournit('niveauxVoie',[]))),pres=P=>(P||[]).some(q=>vrai('presDeLaVoie',q[0],q[1],NIV_PRES)||QWS.some(s=>Math.abs(s.x-q[0])<3&&Math.abs(s.z-q[1])<3)),
    add=(v,P)=>{if(v!=null&&!S.has(v)&&pres(P))S.add(v);};
  for(const a of QWAYS)add(lvOf(a),a.p);for(const o of STAIRS)add(lvOf(o),o.p);for(const b of LY.bld)add(b.r,b.pts);for(const o of LY.str)add(o.lv,o.pts);for(const o of LY.part)add(o.rk,o.pts);for(const b of BRIDGES)add(b.rk,b.P);for(const o of FONTAINES)add(o.rk,[[o.x,o.z]]);
  return [...S].sort((a,b)=>a-b);})();
const nivNom=n=>'Niveau '+String(n).replace('.',',').replace('-','−');
const nivBoutons=()=>NIVEAUX.length<2?'':NIVEAUX.map(n=>`<button data-act="niveau" data-arg="${n}" title="N'afficher que le niveau ${n} (layer OSM), avec les autres niveaux allumés ; tout éteint : tout est affiché. Seul l'affichage change">${nivNom(n)}</button>`).join('');
function uiNiveaux(){for(const b of document.querySelectorAll('#cams button[data-act=niveau]')){const n=+b.dataset.arg,k=NIVV.has(n);b.classList.toggle('on',k);b.setAttribute('aria-pressed',k);}}
function nivBascule(n){n=+n;if(!NIVEAUX.includes(n))return;if(NIVV.has(n))NIVV.delete(n);else NIVV.add(n);NIVM.clear();if(NIVV.size)for(const m of NIVEAUX)if(!NIVV.has(m))NIVM.add(m);reNiveaux();}
camBoutons(); // les boutons de carte sont posés avant le décor : refaits une fois les niveaux connus
