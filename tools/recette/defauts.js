'use strict';
/* Défauts connus de la recette (« attendu en échec », docs/ref/recette.md) : un VRAI défaut trouvé par la recette, pas encore corrigé, est listé ici au lieu d'être corrigé
   par l'agent de la recette. Une vérification dont le nom correspond à `test` (expression régulière) :
     - échoue : « connu » (la recette reste verte, la raison est affichée) ;
     - passe : ÉCHEC « défaut corrigé : retirer la ligne de tools/recette/defauts.js » (la recette devient rouge tant que la ligne reste : elle vérifie alors le bon comportement).
   Une ligne = un défaut, avec sa raison et où il est suivi (branche, issue). */
module.exports = [
  { test: ' garage w\\d+ : clic|^(hourra|oziris|goudurix) garage w\\d+ : dessiné', raison: 'voies maintenance de la relation ni dessinées ni réglables après « Ajouter une attraction » (editor/creation.js : aucun garage généré)', suivi: 'à ouvrir (création d\'un garage depuis OSM)' },
  { test: ' rail-mobile w(1353118266|1582324008) : (dessiné|clic|étendue)', raison: 'rail moving HORS du circuit (tronçon en S de l\'aiguillage de Zeus, rail du chariot du pont de Hourra) : pièce de l\'appareil du garage, qui n\'est pas généré à la création (garage ci-dessus)', suivi: 'avec le garage ci-dessus (les rails moving du circuit sont réglables : branche rail-moving-general)' },
  { test: ' aiguillage (w(1353118255|1580112201) : (dessiné|clic)|w938337766 : clic)', raison: 'voie d\'aiguillage hors circuit ni dessinée ni cliquable après création (garage non généré)', suivi: 'avec le garage ci-dessus' },
  { test: '^editeur : éditeur : base : exception', raison: 'lot 1 de tools/editor-test.js arrêté au cadrage (glisser le rectangle n\'écrit pas GAME.site.view : « undefined » ligne 560), seul ou dans la recette, sur main 856012c : la suite du lot 1 (Goudurix, Zeus) n\'est pas jouée', suivi: 'à diagnostiquer (test ou éditeur)' },
  { test: '^editeur : éditeur : rechargement : exception', raison: 'bloc « rechargement » : attend les horaires du lieu sur l\'écran « Jeu » (select[data-h=open]), passés dans la page du lieu (onglets) : test à mettre à jour ; échec constant (2 sur 2), parfois bloqué sans fin (arrêté à 7 min)', suivi: 'à mettre à jour (tools/editor-test-rechargement.js)' },
  { test: '^editeur : éditeur : cameras : limites : « Origine » retire GAME.site.view', raison: 'bloc « cameras » : « Origine » des limites ne retire pas GAME.site.view (échec constant, 2 sur 2) ; même zone que le lot 1 (cadrage)', suivi: 'à diagnostiquer avec le lot 1' },
  { test: '^(vol-d-icare allee-file w1590758100|oziris chemin w1580105927) : réglage visible sur la carte', raison: 'chemin sous le toit OSM de la gare : changer son sol ne se voit pas vu du ciel, aucun retour visuel du réglage (mesure sur la carte seule depuis 0.22 ; avant, la fenêtre posée sur le point cliqué faisait passer la vérification)', suivi: 'audit UX (reporté) : surligner l\'objet réglé même sous un toit' },
];
