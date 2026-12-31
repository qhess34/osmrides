# Recette automatique

Quand la lire : avant de dire qu'un correctif est « testé », avant une étiquette, pour ajouter un type d'objet ou un défaut connu.

Propriétaire, 17/12 : « mettre en place des tests via Playwright / code pour que les agents n'aient plus à vérifier chaque version ». Les corrections étaient déclarées faites sur des circuits synthétiques puis non confirmées sur les vraies données (rail moving w1590758112, chemin de file w1590758100 de Vol d'Icare, flou au déplacement, clic sur un objet). La recette tourne sur les **vraies données OSM figées**, hors ligne, en une commande.

## Commandes

| Commande | Quand | Durée (17/12, cette machine) |
|---|---|---|
| `node tools/recette.js --rapide` (ou `sh tools/recette-hook.sh`) | chaque correctif, avant de dire « testé » | 2 min 30 |
| `node tools/recette.js --complete [--parcs=<dépôt git osmrides_parks>]` | avant une étiquette | ≈ 32 min (éditeur 11 min, parcs 12 min) |
| `--seulement=banc,objets` | un ou plusieurs domaines | |

Sortie : une ligne par unité (PASS, FAIL, non testé), un tableau par domaine (résultat, unités, instables, défauts connus, durée), code 1 si un échec. Journal machine : `tools/recette-sortie/<date>-<mode>.json` et `dernier.json` (dossier ignoré par git ; fin de sortie de chaque unité en échec). Une règle d'usage seulement : `AGENTS.md`, « Vérifier avant de dire que c'est fait ».

## Domaines

| Domaine | Rapide | Complète en plus |
|---|---|---|
| `banc` | `tools/batterie.js` (micro-tests synthétiques, `docs/ref/banc.md`) ; un micro-test en échec est relancé seul | |
| `import` | `tools/import-osm-test.js` | `tools/osm-sync-test.js` (faux serveur OSM) |
| `lieu` | `role-test`, `lieu-carte-test`, `lieu-sauve-test` | `lieu-test`, `lieu-cache-test`, `lieu-telephone` (court), `lieu-perf` |
| `objets` | `tools/recette/objets-test.js --rapide` : un objet réel par type et par attraction, plus les objets signalés ; `tools/recette/chemins-test.js` (way 1590758100 réel : tel qu'importé, sans `OSM.attrs`, sorti de la file) | tous les objets réels |
| `gestes` | `tools/recette/gestes-test.js --rapide` : ordinateur | téléphone émulé (glisser, pincer) |
| `editeur` | | chaque bloc de `tools/editor-test.js --seulement=<bloc>` (dont `base` = lot 1), sur une copie jetable de l'export des parcs |
| `parcs` | | `check`, `save`, `mobile` des quatre attractions (export de `origin/main` du dépôt de jeu, moteur local vérifié, comme l'adoption) |

Le banc d'essai et le reste tournent en deux files parallèles ; dans chaque file, une unité après l'autre ; un seul éditeur par port (8791 blocs, 8793 objets, 8794 gestes).

**Instables** : une unité en échec est relancée une fois ; ce qui passe alors est « instable » (pas un échec) et compté dans `tools/recette-sortie/historique.json` (essais, instables, échecs par unité : le taux est affiché). Connus instables avant la recette : `mobile-hourra` / `mobile-oziris` (tap à l'écran de choix) : passés 1 fois sur 1 le 17/12. Blocs `cameras` et `rechargement` de l'éditeur : en échec constant à la création de la recette, ils passent de nouveau (recette complète du 31/12) et ne sont plus des défauts connus. Une unité bloquée est arrêtée (7 min pour un bloc de l'éditeur, 15 min sinon).

## Données réelles figées

`tools/recette/fixtures/<id>.osm.json.gz` (+ `<id>.source.json` : date, adresses, licence ODbL) : relation `type=site` complète, zone que l'éditeur télécharge pour « Ajouter une attraction » (`ImportOSM.plan` de la fiche déduite) et compléments (`ImportOSM.needed`). Téléchargées une fois par `node tools/recette/telecharger.js [id…]` (API OSM, réessaie sur 429) ; ≈ 1 Mo pour les cinq attractions. Les attractions : `tools/recette/attractions.js` (relation, type si OSM ne le dit pas, `signales` = objets signalés par le propriétaire, toujours essayés ; `ancien` = versions OSM d'un état antérieur, `<id>.ancien.osm.json.gz`, pour essayer « Mettre à jour depuis OSM »). Rafraîchir les données = relancer le téléchargement et committer (les écarts deviennent visibles dans la recette).

Chaque attraction est créée dans un dépôt de jeu jetable **comme l'écran « Jeu » de l'éditeur** (API du serveur : `fiche-apercu`, `fiche-ecrire`, `creer` ; fiche déduite, réponses par défaut) : aucune donnée réglée à la main, on lit ce que le moteur et l'éditeur font de l'OSM réel. `jeu.html` jetable : squelette du banc d'essai et chargeur des jeux (`tools/recette/lib.js`).

## Table des objets (`tools/recette/objets.js`)

Une ligne par type d'objet de l'import (chemin membre de la relation, chemin ordinaire non listé, allée de file : fenêtre « Chemin <id> » pour tous, escalier, quai, bâtiment, partie de bâtiment, rail du circuit, rail mobile `moving`, voie de garage, aiguillage, lift, zone de freinage, gare, tunnel, barrière de file du moteur). Pour chaque objet OSM réel du type : **importé** (présent dans `<el>.data.js`), **dessiné** (60 % de ses points sous un tracé du moteur), **clic** de souris réel dans l'éditeur (cinq points de l'objet essayés ; titre de fenêtre attendu, `{id}` = l'objet lui-même), **réglage** (premier contrôle présent de la fenêtre : GAME change, la carte change si `voit`), puis **enregistrement** et **jeu seul** (`jeu.html` relit le GAME enregistré). Types sans fenêtre propre (`fenetre: null`) : ce qui s'ouvre est relevé.

Ajouter un type : une ligne `{ id, nom, est(w, c), dessin, tol, fenetre, reglage, voit }` (champs décrits en tête du fichier) ; `est` lit seulement les étiquettes OSM, le rôle dans la relation et la fiche (aucun id, aucun nom d'attraction). Ajouter une attraction : une ligne dans `attractions.js`, puis `node tools/recette/telecharger.js <id>` et committer la donnée.

## Défauts connus (attendu en échec)

`tools/recette/defauts.js` : un vrai défaut trouvé par la recette et corrigé ailleurs (branche, issue) y a une ligne `{ test, raison, suivi }`. La vérification correspondante en échec s'affiche « connu » (recette verte) ; quand elle passe, la recette devient rouge (« défaut corrigé : retirer la ligne ») : l'agent du correctif retire la ligne, la recette vérifie alors le bon comportement. Ne jamais ajouter une ligne pour faire passer une régression.

## Création à la souris (`tools/recette/creation-test.js`)

Flux du propriétaire : écran « Jeu », « Ajouter une attraction », numéro de la relation, « Ajouter au jeu », API OSM servie depuis les données figées (requêtes du navigateur interceptées). Vérifie la fiche d'import écrite, « Mettre à jour depuis OSM » actif et abouti, aussi après perte de la fiche (déduite de la relation), puis chaque rail moving du circuit de l'attraction créée : étendue = way OSM (± 0,5 m), clic = fenêtre « Rail mobile » avec ses positions (posée sans couvrir le rail), à la souris : deux positions ajoutées en glissant le rail, renommée en place, choisie comme départ, supprimée puis « Annuler » (`docs/ref/ux-positions-rail.md`), réglage écrit dans GAME, jeu seul : rail au départ sur sa position (bouton du pupitre allumé, libellés courts uniques) = circuit coupé et train retenu, rail commandé sur le circuit = le train passe.

## Gestes de carte (`tools/recette/gestes-test.js`)

Jeu seul de Vol d'Icare, simulation à l'arrêt : glisser et molette (ordinateur 1280 x 800), glisser et pincer (téléphone émulé 390 x 780, densité 2, événements tactiles). Vérifie : la vue bouge, images/s pendant le geste (≥ 30 ordinateur ; ≥ 8 téléphone émulé : 10 à 15 mesurées le 17/12 en dessin logiciel, seuil de régression ESTIMÉ ; `SEUIL_IMS`, `SEUIL_IMS_TEL`), **netteté** (image après le geste = redessin frais, couches figées invalidées, écart moyen < 2/255), pas de fuite (tas après 3 cycles < 8 Mo de plus), aucune erreur de page.

## Intégration continue

`.github/workflows/recette.yml` : `--rapide` sur poussée et pull request (Playwright et Chromium installés par le flux).
