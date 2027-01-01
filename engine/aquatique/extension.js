'use strict';
/* Couche « aquatique » (parcours d'eau : bûches, barques, bouées). Elle ne prend de la couche voies que le tracé (abscisse s, hauteurs) : ni cantons,
   ni garage, ni zones au pupitre (propriétaire, 23/12 : seul un arrêt des bateaux avant chaque descente, tant qu'elle n'est pas libre).
   docs/ref/aquatique.md. Gare en marche : quai.js et pupitre.js. Import et création : import.js ; réglages : schema.js, editeur.js. */
extension({nom:'aquatique',surcharges:['water'],
  fichiers:{modele:['../voies/trace','bateaux','plateau','selection','atelier'],carte:['bassin','dessin','bouee'],interface:['../voies/portillons','portillons','plateau-quai','quai','entretien','pupitre','sons'],voisine:['voisine']}});
