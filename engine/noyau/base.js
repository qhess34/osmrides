'use strict';
/* Noyau du moteur OSMrides (jeu de fan, non officiel ; docs/ARCHITECTURE.md D14) : commun à tous les types de jeux (carte, visiteurs, file, zone d'attente, météo,
   partie, sauvegarde). Le lieu est décrit par OSM (données générées) et SITE (configuration), chargés avant le moteur ; le type d'attraction est une couche
   inscrite par extension(). Unités : mètres, secondes. */
const $=id=>document.getElementById(id);
// Données du jeu écrites par l'éditeur (lieux/<type>/<lieu>/<el>.game.js, `const GAME={…}`, facultatif, docs/ARCHITECTURE.md D1) : priorité GAME > SITE > calcul du moteur.
// Aperçu de l'éditeur (cadre `?editeur=`) : le brouillon complet voyage dans window.name (`t2z-draft:<JSON>`), pour que les modifications non enregistrées survivent au rechargement du jeu.
const GM=(()=>{let g=typeof GAME!=='undefined'&&GAME&&typeof GAME==='object'?GAME:{};try{if(/[?&]editeur=/.test(location.search)&&/^t2z-draft:/.test(window.name)){const d=JSON.parse(window.name.slice(10));if(d&&typeof d==='object')g=d;}}catch(e){}return g;})();
/* ══════════ COUCHES (docs/ARCHITECTURE.md D14) ══════════
   Le noyau ne connaît aucun type d'attraction : chaque couche (engine/voies/, engine/montagnes-russes/…) s'inscrit par extension({nom, …}), une ou plusieurs fois,
   depuis n'importe lequel de ses fichiers ; le noyau appelle ce qui est inscrit, dans l'ordre d'inscription. Champs reconnus :
   - fichiers : {<étape> : [noms]} (manifeste <couche>/extension.js, lu par engine/moteur.js) ; surcharges : clés de SITE que GAME.site peut surcharger ;
   - actions : {nom : fonction(arg)} (boutons data-act, act) ; sauvegarde : {horsEtat, signature(n), capture(d), marcheur(k, o), finMarcheur(o, k) (o : marcheur sauvegardé, k : marcheur repris), restaure(d), cible(i)} ;
     embarquement : repère et ligne du quai de la zone d'attente (engine/noyau/attente.js) ; textes : {bilanCorrect, bilanDifficile} ;
   - fonctions (appel, vrai, fournit) : step(dt), bacASable(), ui(), enCours() (ids des boutons dont l'action temporaire est en cours, interface.js), hud(), bilan(), accueil(), alarme(), passagersBloques() (véhicule occupé immobilisé par une panne ou l'arrêt d'urgence, annonces.js), aEvacuer(), evacuer(), escaliers(), hauteurSous(P, r),
     surVoieDeGarage(P), couvreVoie(P), voiesHorsCircuit(), sousVoie(P), pointsAbri(), presDeLaVoie(x, z, r), degagement(S), horsGardeCorps(x, z), hauteurRocher(P), angleQuai(), rangMinSous(P, ferme, d), rangMaxA(x, z, d), rangQuaiSous(P),
     surQuai(k), dessin(étape, s, dt, dry, vis), objets(items, dt, vis), dessinObjet(o), boutonsCamera(), suivi(i), sons() (rend {sources, lift, wind, oiseaux: false pour les faire taire}, noyau/sons.js update), essieux() (position des essieux d'un véhicule, m), clicEcran(x, y), surEcran(x, y), revisionEnCours() (vrai, ou [x, z] de l'équipe), clicCarte(x, z) (clic sur la carte, m, hors barrière) ;
   - niveaux affichés (niveaux.js) : niveauxVoie() (niveaux de la voie du type), niveauxA(x, z, d) (niveaux de ses voies à moins de d du point), niveauGare() ;
   - attractions voisines (voisines.js, voisine-cadre.js) : figer() (retire tout ce qui vit), empriseObjet(o) (points au sol d'un objet trié), decorsVoisins(), voisinesPart() ;
   - règles qu'un type fournit à la couche voies : liste en tête de engine/voies/reseau.js. */
// Abri OSM (amenity=shelter, seul ou avec building=* ; propriétaire 24/12) : un toit ouvert, traité partout comme un auvent building=roof (visiteurs, chemins, carte, décor)
const estAbri=f=>!!f&&(f.k==='amenity=shelter'||/^building=/.test(f.k)&&!!f.t&&f.t.amenity==='shelter');
const EXTENSIONS=[];
function extension(def){if(def.surcharges)fusionSite(def.surcharges);EXTENSIONS.push(def);return def;}
function appel(nom,...a){const r=[];for(const e of EXTENSIONS)if(typeof e[nom]==='function')r.push(e[nom](...a));return r;} // résultats de chaque couche qui déclare `nom`
const vrai=(nom,...a)=>appel(nom,...a).some(Boolean); // une couche au moins répond oui
function fournit(nom,def,...a){for(const e of EXTENSIONS)if(typeof e[nom]==='function'){const v=e[nom](...a);if(v!==undefined)return v;}return def;} // première réponse, sinon def
// GAME.site (docs/ARCHITECTURE.md D9) : surcharges partielles de SITE, liste blanche déclarée par chaque couche (extension({surcharges})), fusionnées à son inscription,
// avant tout calcul de la couche (objets fusionnés en profondeur, tableaux remplacés). Clé hors liste : ignorée (l'éditeur la refuse, editor/schema.js).
/* Couche du LIEU (lieux/<type>/<lieu>/lieu.js, `const LIEU`, chargé par engine/moteur.js ; page du lieu de l'éditeur, osmrides#74) : réglages communs à toutes les attractions du lieu, appliqués
   entre SITE et GAME.site. Priorité : GAME.site de l'attraction > lieu > SITE > défaut du moteur. Clés lues :
   - goal <- LIEU.objectifs, entrée {pour:'attraction', type:'passagers', valeur} (objectif commun ; les autres rôles et types sont réservés, ignorés ici) ;
   - jobsites <- LIEU.postes [{nom, pos:[lon, lat]}] placés dans le repère de l'attraction par son origine LIEU.origines[SITE.id] = [lat, lon] (même projection que l'import OSM) :
     chaque travail de SITE.jobsites va au poste du lieu le plus proche de sa position d'origine. Sans poste ou sans origine connue : SITE.jobsites inchangé. */
let LIEU_D=typeof LIEU!=='undefined'&&LIEU&&typeof LIEU==='object'?LIEU:{}; // remplacé à chaud par l'éditeur (applyGame {lieu})
function postesLieu(L){const o=L.origines&&typeof SITE!=='undefined'&&L.origines[SITE.id],P=Array.isArray(L.postes)?L.postes:[];
  if(!Array.isArray(o)||!P.length)return [];const kx=111320*Math.cos(o[0]*Math.PI/180),r2=v=>Math.round(v*100)/100;
  return P.filter(q=>q&&Array.isArray(q.pos)&&isFinite(q.pos[0])&&isFinite(q.pos[1])).map(q=>[r2((q.pos[0]-o[1])*kx),r2(-(q.pos[1]-o[0])*111320)]);}
function coucheLieu(k,v){const L=LIEU_D||{};
  if(k==='goal'){const o=(Array.isArray(L.objectifs)?L.objectifs:[]).find(q=>q&&q.pour==='attraction'&&q.type==='passagers'&&Number.isInteger(q.valeur)&&q.valeur>0);return o?o.valeur:v;}
  if(k==='jobsites'&&v&&typeof v==='object'){const P=postesLieu(L);if(!P.length)return v;const r={};
    for(const j of Object.keys(v)){const a=Array.isArray(v[j])?v[j]:[0,0];let b=null,d=Infinity;for(const q of P){const e=Math.hypot(q[0]-a[0],q[1]-a[1]);if(e<d){d=e;b=q;}}r[j]=b.slice();}return r;}
  return v;}
const SITE_BASE={},SITE_LIEU={},SURCHARGES=new Set(); // SITE_LIEU : SITE puis couche du lieu (origine affichée par l'éditeur d'une attraction) // valeurs d'origine de SITE (affichées par l'éditeur) ; clés surchargeables (liste blanche de toutes les couches, relue à chaud : applique.js)
function fusionSite(cles){cles.forEach(k=>SURCHARGES.add(k));cles.forEach(k=>{if(typeof SITE!=='undefined'&&SITE[k]!==undefined)SITE_BASE[k]=JSON.parse(JSON.stringify(SITE[k]));});
  if(typeof SITE!=='undefined')cles.forEach(k=>{const v=coucheLieu(k,SITE[k]);if(v!==SITE[k])SITE[k]=v;if(v!==undefined)SITE_LIEU[k]=JSON.parse(JSON.stringify(v));});
  if(GM.site&&typeof GM.site==='object'&&typeof SITE!=='undefined'){const mg=(a,b)=>{for(const k of Object.keys(b)){const v=b[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))mg(a[k],v);else a[k]=JSON.parse(JSON.stringify(v));}};
    cles.forEach(k=>{if(k in GM.site){const v=GM.site[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&SITE[k]&&typeof SITE[k]==='object'&&!Array.isArray(SITE[k]))mg(SITE[k],v);else SITE[k]=JSON.parse(JSON.stringify(v));}});}}
fusionSite(['goal','cams','text','strike','jobsites','supports']); // réglages communs à tous les types (editor : engine/noyau/schema.js) : objectif, caméras, textes d'orage et de bilan, éclair, postes de maintenance
fusionSite(['view']); // cadrage de départ et limites de la carte (GAME.site.view, section « Cadrage » : engine/noyau/schema-vue.js, editeur-vue.js)
class V3{
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
  clone(){return new V3(this.x,this.y,this.z);}
  addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this;}
  multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this;}
  normalize(){const l=Math.hypot(this.x,this.y,this.z)||1;return this.multiplyScalar(1/l);}
  lerpVectors(a,b,k){this.x=a.x+(b.x-a.x)*k;this.y=a.y+(b.y-a.y)*k;this.z=a.z+(b.z-a.z)*k;return this;}
  dot(v){return this.x*v.x+this.y*v.y+this.z*v.z;}
  crossVectors(a,b){const x=a.y*b.z-a.z*b.y,y=a.z*b.x-a.x*b.z,z=a.x*b.y-a.y*b.x;return this.set(x,y,z);}
}
const rnd=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,k)=>a+(b-a)*k;

/* ══════════ ÉTAT DU JEU ══════════ */
const PAL=['#8a3d3d','#b59a62','#5c7f68','#4a6790','#75658e','#a8848a','#d6d3cc','#a8733f','#4c7f7c','#8990ad','#5a5780','#3c4250'];
const C_GREY=PAL.length,C_TECH=PAL.length+1; PAL.push('#6f6f6f','#d9772b');
/* Horaires d'ouverture du lieu (LIEU.hours {open, close}, 'hh:mm', lieux/<type>/<lieu>/lieu.js chargé par engine/moteur.js ; propriétaire, osmrides#53) : l'horloge du jeu tourne de T_OPEN à T_CLOSE (minutes),
   puis repart à T_OPEN. Défaut 10:00 à 19:00 ; ouverture d'au moins 2 h (ESTIMÉ), sinon défaut. */
const horaires=L=>{const h=L&&L.hours||{},p=v=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(v));return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:NaN;},o=p(h.open),c=p(h.close);return o>=0&&c<=1439&&c-o>=120?[o,c]:[600,1140];};
let [T_OPEN,T_CLOSE]=horaires(typeof LIEU!=='undefined'&&LIEU); // let : horaires réglés à chaud par l'éditeur (applyGame, engine/noyau/applique.js)
/* Mode de jeu : carrière (budget, météo, pannes) ou bac à sable (?mode=sandbox, ou choix mémorisé t2z.mode) : ni budget, ni météo, ni pannes. */
const MODE=(()=>{const m=/[?&]mode=([a-z]+)/.exec(location.search);if(m)return m[1]==='sandbox'?'sandbox':'career';try{return localStorage.getItem('t2z.mode')==='sandbox'?'sandbox':'career';}catch(e){return 'career';}})();
const G={sandbox:MODE==='sandbox',time:T_OPEN,played:0,wage:0,speed:1,money:3000,sat:75,open:false,
  queue:[],walkers:[],crowd:1,patL:1,wx:METEO.neuve(),flash:0,job:null,
  stats:null,over:false}; // jeu continu : stats cumulées, aucune journée (engine/noyau/partie.js step) ; chaque couche y ajoute son propre état (Object.assign(G, …))
const newStats=()=>({riders:0,quits:0,income:0,costs:0,disp:0,fines:0,turned:0});
G.stats=newStats();
const fmtTime=m=>{m=Math.floor(m);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
function log(msg,cls){
  msg=msg.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu,'').trim();
  const d=document.createElement('div');if(cls)d.className=cls;d.innerHTML='<span>'+fmtTime(G.time)+'</span>'+msg;
  const el=$('log');el.prepend(d);while(el.children.length>60)el.lastChild.remove();
}
function pay(n,fine){if(G.sandbox)return;G.money-=n;G.stats.costs+=n;if(fine)G.stats.fines+=n;}

/* ══════════ TRAVAUX DE MAINTENANCE ══════════
   JOBS[type] = {label, dur (s), cost (€), lock (exploitation bloquée), ok(t) (possible ?), fin(t) (effet)}, déclarés par les couches ; t : cible facultative (un train…). */
const JOBS={};
function startJob(type,t){
  const j=JOBS[type];if(G.job||!j.ok(t))return;if(t)t.outReq=false;
  pay(j.cost);G.job={type,t,rem:j.dur,dur:j.dur,lock:!!j.lock,label:j.label+(t?' — '+t.name:'')};
  log('🔧 '+G.job.label+' en cours…');
}
function finishJob(){const {type,t}=G.job;G.job=null;JOBS[type].fin(t);}
/* Voies de train, jamais des chemins de visiteurs (propriétaire, 04/12) : voie de garage ou de maintenance, rail mobile, circuit. Les visiteurs ne peuvent pas être envoyés au garage.
   Une voie de train n'entre dans aucun graphe de promenade, de sortie ni de marche des visiteurs, quelle que soit sa déclaration :
   - OSM.paths : clés garage, switch, moving, circuit, garA, garB, gar<n>, gS (`cheminsOSM()` rend OSM.paths sans elles ; la file, la sortie et les allées restent) ;
   - SITE.paths (et tout tracé confondu avec une voie) : un tracé dont tous les points sont à moins de CONFOND_VOIE m d'une voie de train (OSM.paths de train, OSM.others, circuit OSM.cps,
     voies SITE.yard.lanes) est écarté (`cheminsSite()`). CONFOND_VOIE : ESTIMÉ. */
const CLE_VOIE_TRAIN=/^(garage|switch|moving|circuit|gar[AB]|gar\d+|gS)$/,CONFOND_VOIE=1;
const cheminsOSM=()=>{const o={};for(const k in OSM.paths||{})if(!CLE_VOIE_TRAIN.test(k))o[k]=OSM.paths[k];return o;};
function voiesTrain(){const L=[];for(const k in OSM.paths||{})if(CLE_VOIE_TRAIN.test(k)&&Array.isArray(OSM.paths[k]))L.push(OSM.paths[k]);
    for(const P of OSM.others||[])L.push(P.p||P);if(Array.isArray(OSM.cps))L.push(OSM.cps.map(c=>[c[0],c[2]]));
    for(const l of ((typeof SITE!=='undefined'&&SITE.yard&&SITE.yard.lanes)||[]))if(l&&Array.isArray(l.pts))L.push(l.pts);
  return L.filter(P=>Array.isArray(P)&&P.length>1);}
function surVoieTrain(P,V){if(!Array.isArray(P)||!P.length)return false;
  const d=(q,V)=>{let m=1e9;for(let i=1;i<V.length;i++){const a=V[i-1],b=V[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1e-9,t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dz)/l));m=Math.min(m,Math.hypot(a[0]+dx*t-q[0],a[1]+dz*t-q[1]));}return m;};
  return P.every(q=>V.some(W=>d(q,W)<CONFOND_VOIE));}
const cheminsSite=()=>{const V=voiesTrain();return (SITE.paths||[]).filter(P=>!surVoieTrain(P,V));};
