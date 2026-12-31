'use strict';
/* ══════════ SURFACES OSM : UNE SEULE TABLE (tag `surface` -> rendu) ══════════
   docs/ref/decor.md « Surfaces OSM ». Chargé par le moteur (noyau, avant carte.js) ET par l'éditeur (editor/index.html, editor/schema.js) : une seule table, aucune copie.
   Fusion des trois tables d'avant (SOL_SURF de carte.js, OSM_TEX de decor.js, SURF_IN de editor/schema.js), valeurs conservées :
     c   : teinte sourde du sol (aires area:highway, routes, allées) ; null = asphalte texturé (TEX.asph) ;
     tex : texture générée du moteur (FLOOR_DEF de decor.js : concrete, asphalt, sand, pavers, deck, metal, galva) quand le jeu en a une ; absente = teinte seule.
   Valeur absente ou inconnue : gris neutre SURF_DEF (ESTIMÉ). Valeur multiple (« asphalt;concrete ») : la première.
   SURF_ENVOI : texture réglée dans l'éditeur -> valeur `surface` renvoyée vers OSM (issue #46, D12). */
const SURF_OSM={asphalt:{c:null,tex:'asphalt'},concrete:{c:'#a3a29c',tex:'concrete'},paving_stones:{c:'#8f8577',tex:'pavers'},sett:{c:'#8f8577',tex:'pavers'},cobblestone:{c:'#8f8577'},
  gravel:{c:'#a39b8a'},fine_gravel:{c:'#a39b8a',tex:'sand'},compacted:{c:'#a39b8a',tex:'sand'},pebblestone:{c:'#a39b8a'},sand:{c:'#c6b48f'},grass:{c:'#6a7c55'},dirt:{c:'#86705a'},
  ground:{c:'#86705a'},earth:{c:'#86705a'},mud:{c:'#7a6a55'},unpaved:{c:'#98896f'},wood:{c:'#8a6c4c',tex:'deck'},metal:{c:'#7d8489',tex:'metal'},metal_grid:{c:'#9aa09f',tex:'galva'},rock:{c:'#85837c'},paved:{c:'#8e8f8c'}},
  SURF_DEF='#8e8f8c',
  SURF_ENVOI={concrete:'concrete',asphalt:'asphalt',sand:'compacted',pavers:'paving_stones',deck:'wood',metal:'metal',galva:'metal_grid'};
// valeur OSM normalisée (première d'une liste, minuscules) ; entrée de la table ou null
const surfOf=v=>{v=v?String(v).split(';')[0].trim().toLowerCase():'';return Object.prototype.hasOwnProperty.call(SURF_OSM,v)?SURF_OSM[v]:null;};
if(typeof module!=='undefined')module.exports={SURF_OSM,SURF_DEF,SURF_ENVOI,surfOf};
