'use strict';
/* Défauts connus de la recette (« attendu en échec », docs/ref/recette.md) : un VRAI défaut trouvé par la recette, pas encore corrigé, est listé ici au lieu d'être corrigé
   par l'agent de la recette. Une vérification dont le nom correspond à `test` (expression régulière) :
     - échoue : « connu » (la recette reste verte, la raison est affichée) ;
     - passe : ÉCHEC « défaut corrigé : retirer la ligne de tools/recette/defauts.js » (la recette devient rouge tant que la ligne reste : elle vérifie alors le bon comportement).
   Une ligne = un défaut, avec sa raison et où il est suivi (branche, issue). */
module.exports = [
  { test: '^vol-d-icare-ancien après mise à jour : rail-mobile w1590758112 ', raison: 'mise à jour depuis OSM avec la fiche du 07/12 : circuit non relu (tronçons redécoupés), rail moving non réglable (seulement « Appareil de voie »)', suivi: 'branche corrige-rail-1590758112' },
  { test: '^vol-d-icare frein w1590758104 : clic', raison: 'voie waiting non lue comme zone de freinage (Zeus, Hourra : oui) et clic pris par l\'allée de file w1590758100 posée sur la voie', suivi: 'branche corrige-way-1590758100' },
  { test: ' garage w\\d+ : clic|^(hourra|oziris|goudurix) garage w\\d+ : dessiné', raison: 'voies maintenance de la relation ni dessinées ni réglables après « Ajouter une attraction » (editor/creation.js : aucun garage généré)', suivi: 'à ouvrir (création d\'un garage depuis OSM)' },
  { test: ' rail-mobile (w(1353118266|1582324008) : (dessiné|clic)|w(1353118267|1583729715) : clic)', raison: 'rail moving hors du circuit ou de garage : pas de fenêtre « Rail mobile » (positions) après création (rien, gare ou « Appareil de voie »)', suivi: 'à ouvrir (propriétaire 17/12 : un rail moving est toujours un rail mobile réglable)' },
  { test: ' aiguillage (w(1353118255|1580112201) : (dessiné|clic)|w938337766 : clic)', raison: 'voie d\'aiguillage hors circuit ni dessinée ni cliquable après création (garage non généré)', suivi: 'avec le garage ci-dessus' },
  { test: '^editeur : éditeur : base : exception', raison: 'lot 1 de tools/editor-test.js arrêté au cadrage (glisser le rectangle n\'écrit pas GAME.site.view : « undefined » ligne 560), seul ou dans la recette, sur main 856012c : la suite du lot 1 (Goudurix, Zeus) n\'est pas jouée', suivi: 'à diagnostiquer (test ou éditeur)' },
  { test: '^editeur : éditeur : rechargement : exception', raison: 'bloc « rechargement » : attend les horaires du lieu sur l\'écran « Jeu » (select[data-h=open]), passés dans la page du lieu (onglets) : test à mettre à jour ; échec constant (2 sur 2), parfois bloqué sans fin (arrêté à 7 min)', suivi: 'à mettre à jour (tools/editor-test-rechargement.js)' },
  { test: '^editeur : éditeur : cameras : limites : « Origine » retire GAME.site.view', raison: 'bloc « cameras » : « Origine » des limites ne retire pas GAME.site.view (échec constant, 2 sur 2) ; même zone que le lot 1 (cadrage)', suivi: 'à diagnostiquer avec le lot 1' },
];
