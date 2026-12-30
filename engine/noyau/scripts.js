'use strict';
/* ══════════ SCRIPTS D'AUTOMATISME (propriétaire, 24/12 ; docs/ref/scripts.md, étude docs/plans/scripts.md) ══════════
   Capteurs de présence posés sur la voie et scripts en blocs (données de GAME.site.scripts, jamais du code), exécutés pas à pas pendant la partie. Communs aux trains et aux bateaux :
   chaque couche déclare ce qui se commande par extension({scripts:{vehicules(), zones(), rails()}}) (tableaux) :
   - vehicules : {i, s (abscisse de l'avant), l (longueur)} sur le parcours ;
   - zones : {id, name, frein (un script peut y retenir les véhicules), dedans() -> [{i, arret}] le plus en aval d'abord, libre() -> true ou raison,
     moteur:{av, ar, stop}} (sens possibles ; fonction qui rend '' ou la raison de ne pas le faire maintenant ; la couche applique G.zc[zone] = 1, -1 ou 0 tant que le bloc dure) ;
   - rails : {id, name, pos:[noms], cur() -> rang en place ou -1 (en mouvement), va(p) -> true ou raison du refus} ;
   - zone d'impasse (circuit à rebroussement, engine/voies/rebroussements.js) : repart() -> true ou raison ; le bloc « Repartir » pose G.zr[zone] = 1, la couche fait repartir le véhicule et l'efface ;
     aiguillage du circuit : un rail, avec libre() -> aucun véhicule dessus ni en approche ;
   - lifts : {id, name} (arrêt : liftScript(id), lu par la couche) ;
   - facultatif, simulation de l'éditeur : plage:[début, bout] de chaque zone et de chaque rail, passe(p) (rail en position p : voie continue), trace(p) (tracés du rail, m), noms() (« Bateau »), longueurs() ;
   - coupes : raisons pour lesquelles la couche arrête tous les scripts (liste vide sinon).
   Données : {capteurs:[{id, name, x, z, y}], liste:[{id, name, off?, quand, blocs}]} ;
   quand : {q:'arrive'|'quitte', c} | {q:'entre'|'sort'|'arret', z} | {q:'depart'} ; blocs : {b:'rail', r, p} | {b:'frein', z, e:'serre'|'lache'|'un'} | {b:'lift', l, e:'arret'|'marche'} | {b:'moteur', z, e:'av'|'ar'|'stop', s} | {b:'repart', z} | {b:'attends', s} | {b:'jusqua', si} | {b:'si', si, alors, sinon} ;
   condition : {t:'capteur', c, e:'occupe'|'libre'} | {t:'zone', z, e:'occupe'|'libre'|'arret'} | {t:'rail', r, p} | {t:'degage', r}.
   Un script ne fait que demander : les verrous des rails et le cantonnement restent maîtres (demande refusée = le bloc attend et réessaie). Freins : G.zs[zone] vrai = véhicules retenus par un
   script, lu par la couche (zone en AUTO seulement). Arrêt d'urgence : scripts figés. Pupitre en Manuel : scripts arrêtés, retenues levées ; ils repartent de zéro en Auto. */
const SCR_ESSAI=.5,SCR_AVIS=30; // s : délai entre deux essais d'une demande refusée ; attente signalée une fois au journal (ESTIMÉS)
Object.assign(G,{scr:null,zs:{},zl:{},zr:{}}); // état sauvegardé avec la partie : {sig, occ, arr, e:{<script>:{pc, w, f, n, q, t}}}
const scrDef=()=>SITE.scripts&&typeof SITE.scripts==='object'?SITE.scripts:{},scrListe=()=>(Array.isArray(scrDef().liste)?scrDef().liste:[]).filter(o=>!o.off),scrCapteurs=()=>Array.isArray(scrDef().capteurs)?scrDef().capteurs:[];
let SCRSIM=null; // simulation de l'éditeur (scripts-simulation.js) : remplace ce que les couches déclarent, le temps d'un pas
const scrTous=k=>{if(SCRSIM)return SCRSIM[k]?SCRSIM[k]():[];const r=[];for(const e of EXTENSIONS)if(e.scripts&&e.scripts[k])r.push(...e.scripts[k]());return r;};
/* Point de la voie le plus proche d'un point de la carte : {s, x, z, y} ; y (hauteur) choisit la bonne voie quand le circuit se croise, sinon la plus haute (celle qu'on voit). */
function scrVoie(x,z,y){const f=mkF();let b=null;for(let s=0;s<L;s+=.2){frameAt(s,f);const d=Math.hypot(f.p.x-x,f.p.z-z),k=d+(y!=null?Math.abs(f.p.y-y)*2:d<2?-f.p.y*.5:0);if(!b||k<b.k)b={k,s,x:f.p.x,z:f.p.z,y:f.p.y};}return b;}
// blocs mis à plat : {b, ch (chemin du bloc, éditeur), non (rang où aller si la condition est fausse)} ; b nul = saut vers `a`
function scrPlat(blocs,ch,P){(blocs||[]).forEach((b,i)=>{const c=ch+i;if(b.b!=='si'){P.push({b,ch:c});return;}
  const t={b,ch:c,non:0};P.push(t);scrPlat(b.alors,c+'.a',P);if((b.sinon||[]).length){const j={a:0};P.push(j);t.non=P.length;scrPlat(b.sinon,c+'.s',P);j.a=P.length;}else t.non=P.length;});return P;}
let SCRC={sig:null,F:new Set(),I:new Set()}; // scripts compilés : refaits quand les données changent
function scrCompile(){const sig=JSON.stringify(scrDef());if(SCRC.sig===sig)return SCRC;
  const L=scrListe().map(o=>({id:o.id,name:o.name,quand:o.quand||{},P:scrPlat(o.blocs,'',[])}));
  return SCRC={sig,L,F:new Set(L.flatMap(o=>o.P.filter(i=>i.b&&i.b.b==='frein').map(i=>i.b.z))),I:new Set(L.flatMap(o=>o.P.filter(i=>i.b&&i.b.b==='repart').map(i=>i.b.z))),C:scrCapteurs().map(c=>({id:c.id,name:c.name,s:scrVoie(c.x,c.z,c.y).s}))};}
const scrCoupe=()=>!G.auto?'pupitre en Manuel':scrTous('coupes')[0]||''; // raison pour laquelle les scripts sont arrêtés, vide s'ils tournent
const scrFrein=z=>!scrCoupe()&&SCRC.F.has(z); // un script en marche commande cette zone de freinage
const scrRepart=z=>!scrCoupe()&&SCRC.I.has(z); // un script en marche commande le départ de cette impasse
const liftScript=l=>!scrCoupe()&&!!(G.zl&&G.zl[l]); // lift arrêté par un script (propriétaire, 29/12)
const scrOcc=(c,V)=>[c.s,typeof jumeau==='function'?jumeau(c.s):null].some(s=>s!=null&&V.some(v=>(((v.s-s)%L)+L)%L<=v.l)); // un véhicule est sur le capteur, de l'avant à l'arrière ; impasse : le même point à l'aller et au retour (jumeau, engine/voies/trace.js)
const scrZone=z=>scrTous('zones').find(o=>o.id===z),scrRail=r=>scrTous('rails').find(o=>o.id===r);
function scrVrai(q){if(!q)return true;
  if(q.t==='capteur')return !!G.scr.occ[q.c]===(q.e!=='libre');
  if(q.t==='degage'){const r=scrRail(q.r);return !!r&&(!r.libre||r.libre());}
  if(q.t==='rail'){const r=scrRail(q.r);return !!r&&r.cur()>=0&&r.pos[r.cur()]===q.p;}
  const z=scrZone(q.z),D=z?z.dedans():[];return q.e==='libre'?!D.length:q.e==='arret'?D.some(v=>v.arret):!!D.length;}
// un bloc : vrai = fini (bloc suivant), texte = ce qu'il attend (vide : attente ordinaire)
function scrBloc(b,e,dt){
  if(b.b==='attends'){e.w=(e.w||0)+dt;return e.w>=b.s||'';}
  if(b.b==='jusqua')return scrVrai(b.si)||'';
  if(b.b!=='moteur'&&e.w>0){e.w-=dt;return e.q||'';} // demande refusée : on réessaie un peu plus tard
  if(b.b==='moteur'){const z=scrZone(b.z),m=z&&z.moteur&&z.moteur[b.e];if(!m)return 'Zone sans moteurs pour ce sens.'; // le temps ne compte qu'une fois un véhicule dans la zone et la commande possible
    if(!e.f){if(!z.dedans().length)return '';e.f=1;e.w=0;}const k=m();if(k)return k;e.w=(e.w||0)+dt;if(e.w>=b.s)return true;G.zc[b.z]=b.e==='av'?1:b.e==='ar'?-1:0;return '';}
  if(b.b==='lift'){if(!scrTous('lifts').some(o=>o.id===b.l))return 'Lift introuvable.';(G.zl=G.zl||{})[b.l]=b.e==='arret';return true;}
  if(b.b==='repart'){const z=scrZone(b.z);if(!z||!z.repart)return 'Zone d\'impasse introuvable.'; // un véhicule arrêté dans l'impasse repart par l'autre branche ; fini quand il est reparti
    if(e.f)return !(G.zr&&G.zr[b.z])||'';if(!z.dedans().some(v=>v.arret))return '';const k=z.repart();if(k!==true){e.w=SCR_ESSAI;return k;}e.f=1;(G.zr=G.zr||{})[b.z]=1;return '';}
  if(b.b==='rail'){const r=scrRail(b.r),p=r?r.pos.indexOf(b.p):-1;if(p<0)return r?r.name+' : position « '+b.p+' » introuvable.':'Rail introuvable.';
    if(r.cur()===p)return true;if(r.cur()<0)return '';const k=r.va(p);if(k!==true)e.w=SCR_ESSAI;return k===true?'':k;}
  if(b.b==='frein'){const z=scrZone(b.z);if(!z||!z.frein)return 'Zone de freinage introuvable.';
    if(b.e!=='un'){G.zs[b.z]=b.e==='serre';return true;}
    const D=z.dedans();if(!e.f){if(!D.length){G.zs[b.z]=true;return '';}e.f=1;e.n=D[0].i;G.zs[b.z]=false;} // un seul véhicule : le premier de la zone ; les suivants sont retenus dès qu'il l'a quittée
    if(D.some(v=>v.i===e.n)){const k=z.libre?z.libre():true;return k===true?'':k;}G.zs[b.z]=true;return true;}
  return true;}
function scrPas(dt){
  G.zc=null;
  if(scrCoupe()){if(G.scr){G.scr=null;G.zs={};G.zl={};G.zr={};}return;}
  if(G.estop)return;
  const C=scrCompile();if(!C.L.length){if(G.scr){G.scr=null;G.zs={};G.zl={};G.zr={};}return;}
  let neuf=false;if(!G.scr||G.scr.sig!==C.sig){G.scr={sig:C.sig,occ:{},arr:{},e:{}};G.zs={};G.zl={};G.zr={};neuf=true;}
  G.zc={};const S=G.scr,V=scrTous('vehicules'),faits=neuf?['depart']:[];
  for(const c of C.C){const o=scrOcc(c,V);if(o!==!!S.occ[c.id])faits.push((o?'arrive:':'quitte:')+c.id);S.occ[c.id]=o;}
  if(C.L.some(o=>o.quand.q==='arret'))for(const z of scrTous('zones')){const a=z.dedans().filter(v=>v.arret).map(v=>v.i),av=S.arr[z.id]||[];if(a.some(i=>!av.includes(i)))faits.push('arret:'+z.id);S.arr[z.id]=a;}
  // frein, gare ou lift comme déclencheur, sans capteur (propriétaire, 29/12) : véhicule entré ou sorti (son avant) depuis le pas d'avant ; ceux déjà là au démarrage ne comptent pas
  if(C.L.some(o=>o.quand.q==='entre'||o.quand.q==='sort')){const av=S.ded,D=S.ded={};for(const z of scrTous('zones')){const a=D[z.id]=z.dedans().map(v=>v.i),b=av&&av[z.id];if(!b)continue;for(const i of a)if(!b.includes(i))faits.push('entre:'+z.id);for(const i of b)if(!a.includes(i))faits.push('sort:'+z.id);}}
  for(const o of C.L){const q=o.quand,k=q.q==='depart'?'depart':q.q+':'+(q.z||q.c),e=S.e[o.id]=S.e[o.id]||{pc:-1,n:0,w:0,a:0};
    for(const f of faits)if(f===k)e.a=Math.min(9,e.a+1); // a : passages à traiter (un véhicule arrivé pendant que le script tourne n'est pas oublié)
    for(let n=0;n<200;n++){
      if(e.pc<0){if(!e.a)break;e.a--;e.pc=0;e.w=0;e.f=0;e.q='';e.t=0;}
      const i=o.P[e.pc];if(!i){e.pc=-1;continue;}
      if(!i.b){e.pc=i.a;continue;}
      if(i.b.b==='si'){e.pc=scrVrai(i.b.si)?e.pc+1:i.non;continue;}
      const r=scrBloc(i.b,e,dt);if(r===true){e.pc++;e.w=0;e.f=0;e.q='';e.t=0;continue;}
      e.q=r;if(r){const t=e.t||0;e.t=t+dt;if(!SCRSIM&&t<SCR_AVIS&&e.t>=SCR_AVIS)log('Script « '+o.name+' » en attente : '+r,'warn');}break;}}}
/* Éditeur et tests (lecture seule) : ce que les scripts peuvent commander, et leur état en direct. */
function scriptsEd(){return SIM?simCalc(scriptsLus):scriptsLus();}
function scriptsLus(){const C=scrCompile(),S=G.scr;return {zones:scrTous('zones').map(z=>({id:z.id,name:z.name,frein:!!z.frein,impasse:!!z.repart,moteur:Object.keys(z.moteur||{})})),rails:scrTous('rails').map(r=>({id:r.id,name:r.name,pos:r.pos.slice(),libre:!!r.libre})),lifts:scrTous('lifts'),coupe:scrCoupe(),coupe0:SIM?SIM.reel():'',
  actif:!scrCoupe()&&!G.estop,occ:S?Object.assign({},S.occ):{},zs:Object.assign({},G.zs),
  etat:Object.fromEntries(C.L.map(o=>{const e=S&&S.sig===C.sig&&S.e[o.id],i=e&&e.pc>=0?o.P[e.pc]:null;return [o.id,{ch:i?i.ch:null,q:i&&e.q||''}];}))};}
extension({nom:'scripts',surcharges:['scripts'],step:scrPas,chaud:{'site.scripts':()=>true}});
