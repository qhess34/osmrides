'use strict';
/* Import OSM d'un élément (osmrides#54, #57 point 7 ; docs/ref/import-osm.md) : le seul importeur OSMrides (JavaScript, sans dépendance ; l'ancien script Python des jeux,
   dont il est le portage, est retiré depuis le 18/12). Entrée : extrait OSM (JSON de l'API 0.6 ou XML .osm) et fiche d'import lieux/<type>/<lieu>/<el>.fiche.json du dépôt de jeu ;
   sortie : lieux/<type>/<lieu>/<el>.data.js (`const OSM={…}`, nombres écrits comme l'ancien script), avec les tags transportés `f.t` et `OSM.levels` (docs/ref/decor.md, voie.md).
   Réimport sélectif par catégorie (merge) : ce qui n'est pas choisi reste tel quel dans le fichier, au caractère près.
   Partagé par le serveur de l'éditeur (Node, require), les tests (Node) et l'interface (navigateur, window.ImportOSM : plan de téléchargement).
   Aucun nom ni coordonnée de lieu ici : tout vient de la fiche d'import. */
/* Les parties sont dans editor/import/, chargées dans cet ordre (editor/index.html fait de même) ; ce fichier rassemble ce qui est offert. */
(function (root) {
  const node = typeof module === 'object' && module.exports;
  const I = node ? require('./import/socle.js') : root.ImportOSMParts;
  if (node) for (const f of ['nombres', 'extraits', 'voie', 'largeurs', 'construire', 'reimport', 'fiche']) require('./import/' + f + '.js');
  // types d'attraction déclarés par les couches du moteur (engine/<couche>/import*.js, import.js en dernier) ; navigateur : balises ajoutées à la page par editor/server.js
  const API = { types: I.types };
  if (node) { const fs = require('fs'), path = require('path'), E = path.join(__dirname, '..', 'engine');
    API.fichiersTypes = fs.readdirSync(E).sort().flatMap(d => fs.statSync(path.join(E, d)).isDirectory() ? fs.readdirSync(path.join(E, d)).filter(f => /^import(-[a-z]+)?\.js$/.test(f)).sort().map(f => d + '/' + f) : []);
    for (const f of API.fichiersTypes) require(path.join(E, f)); }
  for (const k of ['build', 'LARG', 'largeursImport', 'deduceSpec', 'origineOSM', 'deduceQueues', 'profileFromEle', 'siteRelations', 'withAnswers', 'merge', 'summary', 'counts', 'text',
    'parseData', 'parseRaw', 'dumps', 'plan', 'needed', 'mergeElements', 'xmlElements', 'CATS', 'catOfFeat', 'pyRound', 'pyRepr', 'pysum', 'Raw']) API[k] = I[k];
  if (node) module.exports = API; else root.ImportOSM = API;
})(typeof self !== 'undefined' ? self : this);
