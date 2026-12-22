# Positions d'un rail mobile : interaction de l'éditeur

Quand la lire : régler les positions d'un rail mobile (rail `moving` du circuit, ou rail porté par l'appareil du garage) dans l'éditeur. Demande du propriétaire (18/12) : « améliore la gestion des positions de rail avec une expertise UI/UX ». Format des données : `docs/ref/editeur.md` (« Rails mobiles du circuit », « Rails mobiles ») ; règle générale : `docs/ref/garage.md` (« Rails mobiles du circuit »).

## Frictions relevées (avant, 0.21.3, Vol d'Icare et Hourra)

1. **La fenêtre couvrait le rail** qu'on règle (posée au centre de la carte, là où l'éditeur centre l'objet) : on ne voyait ni le rail ni ses positions en les réglant.
2. **Ajouter une position = trois gestes cachés** : glisser le rail (rien n'est écrit, état ambigu), rouvrir la fenêtre, « Ajouter une position ici ». Seul un paragraphe l'expliquait.
3. **Aucune annulation** : « Supprimer la position » agit tout de suite, sans retour possible ; « Origine » efface tout.
4. **Pas de position de départ** : le rail commence toujours sur le circuit, rien ne la montre ni ne la règle.
5. **Noms peu clairs au pupitre** : position du circuit nommée « P » ; boutons = 3 premières lettres (« Position 2 » et « Position 3 » donnaient « Pos » deux fois).
6. Positions seulement en tirets gris, sans lien avec la fenêtre ; pas de sens de déplacement visible ; lâcher sur une position existante ou trop d'une position : refus muet.
7. Deux fenêtres (« Rail mobile » puis « Position ») et deux verbes pour un même geste (« Enregistrer ici », « Redéplacer sur la carte ») ; jargon (`roller_coaster:track=moving`, « de 10 à 14,3 m »).

## Interaction retenue

- **Fantômes sur la carte** : rail choisi, chaque position est dessinée en tirets à sa place, avec son nom, « (départ) » pour la position de départ et « — circuit coupé » hors du circuit. Un pointillé fin à travers le rail montre l'**axe de coulissement** (sens du déplacement).
- **Ajouter = glisser le rail lui-même** jusqu'à sa nouvelle place : aperçu en direct (« Nouvelle position — circuit coupé / sur le circuit »), aimant sur le circuit et sur les autres positions (cercle blanc). Au lâcher, la position est créée et nommée ; lâché sur une position existante, rien n'est ajouté (message). Le bouton « Ajouter une position » ferme la fenêtre et affiche « Glisser le rail vers sa nouvelle place » sur la carte.
- **Déplacer = glisser un fantôme** (aimanté de même). La seule position sur le circuit ne bouge pas et ne se supprime pas (bouton grisé avec sa raison).
- **Une seule fenêtre**, posée à côté du rail (jamais dessus) : une ligne par position avec son **nom modifiable en place** (noms proposés en liste, nom libre accepté), son effet en clair (« sur le circuit : les trains passent », « décalée à gauche (3 m) : circuit coupé »), **Départ** (position du rail au début de la partie), **Essayer** (envoie le rail sur cette position dans le jeu affiché : on le voit bouger ; un refus du jeu est affiché), **Supprimer**. Survoler une ligne surligne la position sur la carte ; cliquer un fantôme sur la carte surligne sa ligne.
- **Annuler** : chaque modification affiche « « X » ajoutée / déplacée / supprimée / renommée… » avec un bouton « Annuler » (et Ctrl+Z hors champ de texte) ; aucune boîte de confirmation bloquante.
- **Pupitre** : position du circuit nommée « Circuit » ; boutons courts tous différents (« Cir », « Ent », « P2 », « P3 »).
- **Rails portés par le garage** (Hourra, OzIris : section « Rails mobiles », `yard.rails`) : même fenêtre posée à côté du rail, même « Annuler », survol d'une position = surlignée sur la carte, et **glisser le rail puis le lâcher ajoute une position** (sauf sur une position existante : aperçu seulement, comme avant). Le reste de cette fenêtre (groupes, nom proposé) est inchangé.
- Aucun chiffre à saisir  ; éditeur sur ordinateur seulement (propriétaire, 22/12) : souris et clavier, aucune adaptation tactile.

## Données

Format inchangé sauf un champ ajouté : `GAME.site.movs.<id>.start` = nom de la position de départ (absent = la position sur le circuit ; relu par le moteur `engine/voies/rails-mobiles.js`, `r.p0` ; schéma `engine/montagnes-russes/schema.js`). Anciens réglages (`movs` sans `start`, `yard.rails`, position « P ») relus à l'identique. Placement des fenêtres : `editor/editor.js` `mFree` (point cliqué, ou étendue donnée par la section : `X.evite`), valable pour toutes les fenêtres ouvertes par un clic sur la carte.

Tests : `tools/recette/creation-test.js` (à la souris : deux positions glissées, renommer, départ, supprimer puis annuler, jeu et pupitre), `tools/editor-test.js --seulement=rail-mobile`, `--seulement=rails`.
