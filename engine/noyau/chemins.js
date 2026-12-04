'use strict';
/* Chemins des visiteurs lus dans OSM (propriétaire, 03/12, osmrides#53 ; docs/ref/decor.md « Promenade et sortie ») : aucune clé de SITE (ni noStroll, ni exit.tails).
   - Promenade : autorisée partout où il y a un chemin ; un objet OSM `access=private`, `access=no` ou `access=permissive` l'interdit (le propriétaire : « access=private / permissive :
     pas de promenade », appliqué tel quel aux trois valeurs) sur le chemin lui-même ou sur un chemin dont le milieu est dans une zone (polygone) ainsi taguée. Le chemin reste dessiné.
   - Sortie : après la dernière porte du trajet de sortie (SITE.exit.path), les visiteurs suivent les chemins OSM qui la prolongent (graphe des chemins piétons : highway=footway|steps|path|pedestrian
     en ligne, plus SITE.paths) ; à chaque carrefour ils choisissent au hasard une branche (jamais demi-tour), jusqu'à la fin du chemin, la sortie de la carte ou LONG_SORTIE m ; le trajet de sortie lui-même n'est jamais remonté. */
const SANS_PROMENADE=['private','no','permissive'];
const sansPromenade=f=>SANS_PROMENADE.includes(tagOf(f,'access'));
const ZONES_SANS=OSM.feats.filter(f=>f.c&&f.p.length>3&&sansPromenade(f)).map(f=>f.p); // zones taguées access=private|no|permissive
const promenadeOk=f=>{if(sansPromenade(f))return false;const m=f.p[f.p.length>>1];return !ZONES_SANS.some(P=>pipXZ(P,m[0],m[1]));};
const LONG_SORTIE=80,RACCORD_SORTIE=12,FUSION_SORTIE=.6; // longueur suivie après la porte, distance maximale entre la fin du trajet de sortie et un chemin OSM, fusion des nœuds : ESTIMÉS
const CH_KINDS=/^highway=(footway|steps|path|pedestrian)$/;
// graphe : nœuds {x, z, v:[voisins]} ; deux sommets à moins de FUSION_SORTIE m (un nœud OSM commun) sont le même nœud
function grapheChemins(lignes,tol){
  const N=[],cell=new Map(),K=2,cl=(x,z)=>Math.floor(x/K)+','+Math.floor(z/K);
  const noeud=(x,z)=>{const cx=Math.floor(x/K),cz=Math.floor(z/K);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const n of cell.get((cx+i)+','+(cz+j))||[])if(Math.hypot(n.x-x,n.z-z)<=tol)return n;
    const n={x,z,v:[]};N.push(n);let c=cell.get(cl(x,z));if(!c)cell.set(cl(x,z),c=[]);c.push(n);return n;};
  for(const L of lignes){let a=null;for(const p of L){const b=noeud(p[0],p[1]);if(a&&a!==b&&!a.v.includes(b)){a.v.push(b);b.v.push(a);}a=b;}}
  return N;}
// chemin suivi depuis le point dep : [[x, z]…] au hasard à chaque carrefour. Départ : le nœud de dep s'il se prolonge par un chemin permis ; sinon le nœud permis le plus proche à moins de
// raccord m (raccord non cartographié, ESTIMÉ) ; sinon rien (le trajet de sortie s'arrête). exclus(n) : nœuds interdits (le trajet de sortie lui-même).
function suiteChemins(N,dep,raccord,lmax,dans,exclus,tol){
  const ok=n=>!(exclus&&exclus(n)),d=n=>Math.hypot(n.x-dep[0],n.z-dep[1]);
  let n0=null,d0=tol;for(const n of N)if(d(n)<=d0){d0=d(n);n0=n;}
  if(!n0||!n0.v.some(ok)){n0=null;d0=raccord;for(const n of N)if(ok(n)&&d(n)>tol&&d(n)<d0){d0=d(n);n0=n;}}
  if(!n0)return [];
  const out=[[n0.x,n0.z]];let prev=null,cur=n0,L=0;
  while(L<lmax){const c=cur.v.filter(n=>n!==prev&&ok(n));if(!c.length)break;const nx=c[Math.floor(Math.random()*c.length)];
    L+=Math.hypot(nx.x-cur.x,nx.z-cur.z);out.push([nx.x,nx.z]);prev=cur;cur=nx;if(dans&&!dans(nx.x,nx.z))break;}
  return out;}
let GRAPHE_CH=null;
function suiteSortie(dep){
  if(!GRAPHE_CH){const L=OSM.feats.filter(f=>!f.c&&CH_KINDS.test(f.k)&&promenadeOk(f)).map(f=>f.p).concat(SITE.paths||[]);GRAPHE_CH=grapheChemins(L,FUSION_SORTIE);}
  const B=VIEW.bounds,X=SITE.exit.path.slice(0,-1); // le trajet de sortie lui-même n'est jamais remonté
  return suiteChemins(GRAPHE_CH,dep,RACCORD_SORTIE,LONG_SORTIE,(x,z)=>x>B[0]-30&&x<B[1]+30&&z>B[2]-30&&z<B[3]+30,n=>X.some(q=>Math.hypot(q[0]-n.x,q[1]-n.z)<=FUSION_SORTIE),FUSION_SORTIE);}
