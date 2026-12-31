/* Point d'entrée du moteur (docs/versions.md, docs/ARCHITECTURE.md D14). Le jeu charge seulement ce fichier, local (engine/moteur.js)
   ou en ligne à une version (https://cdn.jsdelivr.net/gh/qhess34/osmrides@0.1.0/engine/moteur.js) ; il charge ensuite les autres fichiers, dans l'ordre,
   en scripts classiques (file://, ni module ni fetch). Trois couches :
   - noyau/ : commun à tous les jeux (carte, visiteurs, file, zone d'attente, météo, partie, sauvegarde), depuis le dossier de ce fichier ;
   - les couches de SITE.extensions, dans l'ordre : un nom (dossier voisin de ce fichier : 'voies', 'montagnes-russes') ou un chemin finissant par « / »,
     relatif à jeu.html (couche prise dans le dépôt du jeu). Sans SITE.extensions : ['voies','montagnes-russes'] (TRANSITOIRE, jeux d'avant 0.1.0).
   Ordre : noyau de base, puis le manifeste de chaque couche (<dossier>/extension.js, qui déclare ses fichiers par étape), puis, étape par étape, les fichiers
   du noyau suivis de ceux de chaque couche. Un fichier ajouté au moteur n'oblige pas à changer les jeux. */
(function(){
  const base=document.currentScript.src.replace(/[^/]*$/,'');
  const VERSION='0.33.1'; // version en préparation ou publiée : changée avec la note de version (docs/versions.md ; vérifiée par tools/banc/version.test.js)
  window.T2Z_VERSION=(/osmrides@([^/]+)\//.exec(base)||[])[1]||VERSION+' (locale)'; // chargé en ligne : la version demandée ; dossier local : celle du code
  if(!window.T2Z_VOISINE)window.T2Z_PAGE=document.body.innerHTML; // page d'origine, reprise par les cadres des attractions voisines (noyau/voisines.js)
  const ETAPES=['modele','reseau','personnes','interface','carte','decor','fin']; // modèle (voie, véhicules, zones d'attente déclarées par le type), réseau (garage, appareils, commande par zones, puis
  // l'exploitation du type), visiteurs, pupitre, carte, décor et image, démarrage
  const NOYAU={base:['meteo','estime','base','entretien','sons-matieres','sons','attente'],personnes:['largeurs','personnes'],interface:['annonces','partie','interface','scripts','scripts-simulation'],carte:['surfaces','carte','faitages','textures','fontaines','chemins'],decor:['types-osm','parties','decor-sol','decor-chemins','decor-file','decor-ouvrages','decor-garde-corps','decor-apparence','decor-batiments','decor-ordre','niveaux','decor-image'],fin:['voisines','demarrage','sauvegarde','applique'],voisine:['voisine-cadre']};
  if(window.T2Z_VOISINE)ETAPES.splice(-1,1,'voisine'); // cadre caché d'une attraction voisine (noyau/voisines.js) : tout sauf le démarrage, la partie et la sauvegarde
  const COUCHES=(typeof SITE!=='undefined'&&Array.isArray(SITE.extensions)?SITE.extensions:['voies','montagnes-russes']).map(c=>/\/$/.test(c)?c:base+c+'/');
  const ENSEMBLE=!!window.T2Z_VOISINE||/[?&]editeur=/.test(location.search); // fichiers demandés ensemble, exécutés dans l'ordre (async=false) : cadre d'une voisine, jeu de l'éditeur (reconstruction plus courte)
  /* Progression annoncée à la page : un évènement t2z-moteur-progres par fichier exécuté, detail.part = part du moteur chargée (0 à 1, ne recule jamais, 1 au dernier fichier). Facultatif : une page qui
     ne l'écoute pas (jeu.html plus ancien) n'y perd rien. Le nombre de fichiers des étapes n'est connu qu'après les manifestes : le début (réglages du lieu, base, manifestes) vaut DEBUT, part mesurée. */
  const DEBUT=.12;let phase=0,faits=0,total=1;
  const compte=(p,n)=>{phase=p;faits=0;total=n;};
  const avance=()=>{if(window.T2Z_VOISINE)return;faits++;dispatchEvent(new CustomEvent('t2z-moteur-progres',{detail:{part:phase?1-(1-DEBUT)*(1-faits/total):DEBUT*faits/total}}));};
  const charge=(src,ok)=>{const s=document.createElement('script');s.src=src;if(ENSEMBLE)s.async=false;s.onload=()=>{avance();if(ok)ok();};
    s.onerror=()=>{document.body.innerHTML='<p style="padding:2em;color:#fff">Moteur incomplet : '+s.src+' introuvable.</p>';};document.body.appendChild(s);};
  const suite=(L,i,fin)=>ENSEMBLE&&L.length?L.forEach((u,k)=>charge(u,k<L.length-1?null:fin)):
    i>=L.length?fin():charge(L[i],()=>suite(L,i+1,fin));
  const F=[]; // fichiers de chaque couche, par étape (manifeste)
  const manifeste=i=>{if(i>=COUCHES.length)return etapes();const n=EXTENSIONS.length;
    charge(COUCHES[i]+'extension.js',()=>{const d=EXTENSIONS.slice(n).find(e=>e.fichiers);F.push(d?d.fichiers:{});manifeste(i+1);});};
  const etapes=()=>{const L=[];for(const e of ETAPES){for(const f of NOYAU[e]||[])L.push(base+'noyau/'+f+'.js');COUCHES.forEach((c,i)=>{for(const f of F[i][e]||[])L.push(c+f+'.js');});}
    compte(1,L.length);
    suite(L,0,()=>dispatchEvent(new Event('t2z-moteur-charge')));}; // tout est chargé (partie relue comprise) : noyau/demarrage.js, mode « dans le lieu », s'annonce alors
  // Réglages du lieu (facultatif, commun à toutes ses attractions) : lieux/<type>/<lieu>/lieu.js, relatif à jeu.html, `const LIEU={hours:{open:'10:00',close:'19:00'}, objectifs, postes, origines}` (horaires, objectif commun, postes de maintenance : noyau/base.js coucheLieu) ; SITE.type et SITE.lieu
  // sont posés par jeu.html avant le moteur. Absent ou illisible : valeurs par défaut du moteur (noyau/base.js, T_OPEN / T_CLOSE). Écrit par la section « Lieu » de l'éditeur.
  const lieu=(typeof SITE!=='undefined'&&/^[a-z0-9_-]+$/i.test(SITE.type||'')&&/^[a-z0-9_-]+$/i.test(SITE.lieu||''))?'lieux/'+SITE.type+'/'+SITE.lieu+'/lieu.js':null;
  const debut=()=>suite(NOYAU.base.map(f=>base+'noyau/'+f+'.js'),0,()=>manifeste(0));
  const lire=lieu&&typeof LIEU==='undefined';compte(0,NOYAU.base.length+COUCHES.length+(lire?1:0));
  if(lire){const s=document.createElement('script');s.src=lieu;s.onload=s.onerror=()=>{avance();debut();};document.body.appendChild(s);}else debut();
})();
