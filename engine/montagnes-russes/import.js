'use strict';
/* Montagnes russes à l'import (contrat des types : editor/import/fiche.js) : étiquettes OSM, lecture du circuit (import-circuit.js), garage (import-garage.js), création (import-creation.js).
   Type par défaut (id vide, premier de la liste) : une fiche sans `type` est une fiche de montagnes russes. */
(function (I) {
  const { circuit, impasses, deduceYard, estimateProfile, creation } = I.MR;
  I.types.unshift({ id: '', famille: 'montagnes russes', voie: t => t.roller_coaster === 'track', gare: t => t['roller_coaster:track'] === 'station', tag: 'roller_coaster=track', attractions: ['roller_coaster'],
    circuit, impasses, garage: deduceYard, profilAuto: true, estimateProfile, creation });
})(typeof module === 'object' && module.exports ? require('../../editor/import/socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
