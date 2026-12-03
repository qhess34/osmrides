'use strict';
/* Étiquettes de la carte (osmrides, décision du propriétaire 3/12). Liste unique, construite à partir de :
   - les noms OSM des objets (PLACES, decor.js : `name`, un seul par nom, position = centroïde de l'objet) : clé `osm:<id OSM>`, MASQUÉS par défaut (règle générique : les noms ne sont
     pas affichés sur la carte, sauf au synoptique du pupitre, qui nomme freins, lift, gare, voies) ;
   - SITE.labels (liste [texte, x, z] ou fonction, « Origine » écrite à la main dans le jeu, facultative) : clés `s1`, `s2`… affichées ;
   - GAME.labels (éditeur, schéma editor : engine/noyau/schema.js) : {<clé>: {t, x, z, hide}}, chaque champ absent = valeur d'origine ; une clé `c<n>` sans origine est une étiquette
     propre au jeu (t, x, z obligatoires). Priorité GAME > SITE > OSM ; absent = comportement d'avant (SITE.labels affichées, noms OSM non affichés).
   etiquettes() : [{k, t, x, z, hide, src:'osm'|'site'|'game', mod (modifiée par GAME), o (origine : {t, x, z, hide} ou null)}] ; reEtiq() : à rappeler après une modification (éditeur). */
let _etiq=null;
function etiqBase(){
  const L=[];
  for(const [t,x,z,k] of PLACES)L.push({k,t,x,z,hide:true,src:'osm'});
  (Array.isArray(LABELS)?LABELS:[]).forEach(([t,x,z],i)=>L.push({k:'s'+(i+1),t,x,z,hide:false,src:'site'}));
  return L;
}
function etiquettes(){
  if(_etiq)return _etiq;
  const G=GM.labels&&typeof GM.labels==='object'&&!Array.isArray(GM.labels)?GM.labels:{},B=etiqBase(),out=[];
  for(const b of B){const g=G[b.k],e=Object.assign({},b,{o:{t:b.t,x:b.x,z:b.z,hide:b.hide},mod:false});
    if(g&&typeof g==='object'){if(typeof g.t==='string'&&g.t.trim())e.t=g.t;if(isFinite(g.x)&&isFinite(g.z)){e.x=g.x;e.z=g.z;}if(typeof g.hide==='boolean')e.hide=g.hide;e.mod=true;}
    out.push(e);}
  for(const k of Object.keys(G)){const g=G[k];if(B.some(b=>b.k===k)||!g||typeof g.t!=='string'||!isFinite(g.x)||!isFinite(g.z))continue;
    out.push({k,t:g.t,x:g.x,z:g.z,hide:g.hide===true,src:'game',o:null,mod:true});}
  return _etiq=out;
}
function reEtiq(){_etiq=null;return etiquettes();}
