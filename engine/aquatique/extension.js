'use strict';
/* Couche « aquatique » (parcours d'eau : bûches, barques, bouées). Elle ne prend de la couche voies que le tracé (abscisse s, hauteurs) : ni cantons,
   ni garage, ni zones au pupitre (propriétaire, 23/12 : seul un arrêt des bateaux avant chaque descente, tant qu'elle n'est pas libre).
   docs/ref/aquatique.md. Pas encore : visiteurs à bord, quai à portillons, pupitre, import OSM. */
extension({nom:'aquatique',fichiers:{modele:['../voies/trace','bateaux'],carte:['dessin']}});
