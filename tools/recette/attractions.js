'use strict';
/* Attractions réelles de la recette (docs/ref/recette.md) : relation OSM type=site et type de montagnes russes si OSM ne le dit pas (choix de l'écran « Jeu »).
   signales : objets signalés par le propriétaire, toujours essayés (même en --rapide) ; ancien : versions OSM d'un état antérieur (historique de l'API), pour essayer
   « Mettre à jour depuis OSM » d'une attraction créée avec cet état.
   Données figées : tools/recette/fixtures/<id>.osm.json.gz (tools/recette/telecharger.js). Ajouter une attraction = une ligne ici, puis télécharger ses données. */
module.exports = [
  { id: 'vol-d-icare', nom: 'Vol d\'Icare', rel: 22754616, kind: 'steel', signales: [1590758100, 1590758112],
    // état d'OSM du 07/12 au matin (attraction ajoutée alors, avant le tracé du rail moving w1590758112) : relation v2, tronçons redécoupés depuis
    ancien: { relation: 2, ways: { 937024763: 3, 1590617861: 1, 937024762: 2, 603259220: 6, 937024764: 3 } } },
  { id: 'zeus', nom: 'Tonnerre 2 Zeus', rel: 6267961, kind: 'wood' },
  { id: 'hourra', nom: 'Trace du Hourra', rel: 22231220, kind: 'bob' },
  { id: 'oziris', nom: 'OzIris', rel: 22231216, kind: 'inverted' },
  { id: 'goudurix', nom: 'Goudurix', rel: 22231193, kind: 'steel' },
];
