'use strict';
/* Largeur des chemins et des escaliers (propriétaire 30/12 ; docs/ref/decor.md « Largeurs »). UN SEUL ENDROIT : largeurDe(objet, estimation) rend {w (m), src}, lu par le dessin (allées, voies, file,
   paliers, escaliers, passerelles) et, par la largeur dessinée, par les garde-corps, les visiteurs et les barrières.
   Priorité : 'editeur' GAME.look.ways[id].w (saisie ou confirmée) > 'osm' width > 'osm_est' est_width d'OSM > 'import' largeur ESTIMÉE à l'import pour ne pas
   chevaucher un voisin (OSM.impWidths, editor/import/largeurs.js ; jamais envoyée vers OSM) > 'estimee' GAME.look.ways[id] {w, est:true} (estimation recopiée, pas encore
   confirmée) > 'moteur' estimation passée par l'appelant (ESTIMÉ). Une estimation, même recopiée, ne passe jamais devant une valeur d'OSM. Sans réglage ni est_width : comme avant. */
const LARG_OSM=new Map,LARG_EST=new Map,LARG_IMP=new Map((OSM.impWidths||[]).map(([w,id])=>[id,+w])), // identifiant -> width, est_width (import : [largeur, tracé, identifiant, version])
  LARG_EST_TAG=new Set((OSM.estWidths||[]).map(o=>o[2])); // chemins qui portent est_width, même illisible (0) ou à côté de width
for(const [L,M] of [[OSM.widths,LARG_OSM],[OSM.estWidths,LARG_EST]])for(const o of L||[])if(o[2]&&o[0]>0&&!M.has(o[2]))M.set(o[2],+o[0]);
const largReglee=id=>{const W=GM.look&&GM.look.ways,g=id&&W&&W[id];return g&&typeof g.w==='number'&&g.w>.3&&g.w<20?g:null;}; // bornes de l'import ; celles de l'éditeur, plus serrées : editor/schema.js LOOK.w
const largOsm=o=>LARG_OSM.get(o.id)||Math.max(0,parseFloat(o.t&&o.t.width)||0);
function largeurDe(o,est){const g=largReglee(o.id);if(g&&!g.est)return {w:g.w,src:'editeur'};
  let w=largOsm(o);if(w)return {w,src:'osm'};
  w=LARG_EST.get(o.id);if(w)return {w,src:'osm_est'};
  w=LARG_IMP.get(o.id);if(w)return {w,src:'import'};
  return g?{w:g.w,src:'estimee'}:{w:est||0,src:'moteur'};}
/* Largeurs pour l'éditeur : un objet par chemin et par escalier d'OSM cliquable {id, v, esc, src, w (largeur retenue, m), dessin (largeur dessinée, bordure non comprise), osm, est (valeurs d'OSM, 0 sinon), imp (estimée à l'import, 0 sinon), estTag (est_width présente dans OSM)}.
   Chemin de la file : largeur médiane de ses points (elle s'adapte à la place entre deux allées tant que rien ne la fixe). */
function largeursEd(){const F=new Map,r=v=>+v.toFixed(2);for(const q of QWS)if(q.wid){if(!F.has(q.wid))F.set(q.wid,[]);F.get(q.wid).push(q.w);}
  const med=L=>L.sort((a,b)=>a-b)[L.length>>1];
  return QWAYS.concat(PONTS,escOsm()).map(a=>{const L=largeurDe(a),f=a.q&&!a.esc&&F.get(a.id),d=r(a.esc?a.w:f?med(f):a.lg?a.lg.w:0);
    return {id:a.id,v:a.v,esc:a.esc||0,src:L.src,w:L.src==='moteur'?d:L.w,dessin:d,osm:largOsm(a),est:LARG_EST.get(a.id)||0,imp:LARG_IMP.get(a.id)||0,estTag:LARG_EST_TAG.has(a.id)};}).filter(a=>a.w>0);}
