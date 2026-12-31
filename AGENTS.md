# AGENTS.md — consignes pour travailler sur ce dépôt

## Le projet

`osmrides` = **moteur et éditeur** génériques des jeux OSMrides, publiés par version (`docs/versions.md`, décision D13). Les jeux sont dans d'autres dépôts : `qhess34/osmrides_parks` (Parc Astérix), `qhess34/osmrides_skiresort` (stations). Organisation : `docs/ORGANISATION.md`. Jeu de fan non officiel ; textes en français.

## Attentes du propriétaire

- **Réalisme avant tout** : rendu aérien crédible, couleurs sourdes, aucun pictogramme ni emoji, rien d'enfantin.
- **Fidélité** : ce qui vient d'OSM est lu dans OSM ; ce qui est estimé est signalé dans le code et dit au propriétaire.
- **Pas de toit ni de couverture inventés** (propriétaire, 26/11) : un toit, un abri ou une halle n'est dessiné que s'il correspond à un bâtiment ou à un abri d'OSM ; sinon la voie n'est pas recouverte. Aucun toit estimé au-dessus d'un frein, d'un pont transbordeur ou d'un garage.
- **Synchronisation vers OSM** (issue #46, `docs/ARCHITECTURE.md` D12) : tout réglage de l'éditeur qui a un équivalent OSM est lu dans OSM et peut y être renvoyé à la demande.
- **Commande par zones, jamais par train** ; portillons et sécurités au bouton seulement ; barrières de file posées à la main.
- **Visiteurs** : seulement sur les chemins, seulement par les barrières ouvertes, jamais l'un sur l'autre, face à leur marche.
- **Mutualiser** (propriétaire, 29/12 : « le principe d'avoir un moteur c'est de mutualiser ») : un réglage ou un affichage qui a un sens pour plusieurs types d'attraction est écrit une fois, dans `noyau/` ou `voies/`, jamais dans la couche d'un seul type.
- **Générique, KISS, lisible** : aucune coordonnée ni texte propre à un lieu dans `engine/` ou `editor/` ; ce qui est propre aux parcs ou au ski est codé dans leur dépôt (#51).
- **Pas de « frein final » ni de « frein avant gare »** (propriétaire, 26/11) : ces notions n'existent pas ; il n'y a que des zones de freinage ordinaires (freins de bloc), toutes identiques au pupitre et dans l'éditeur. Aucun nouveau texte, bouton ou réglage ne les distingue ; l'existant (`Fin`, `Pre`, `holdBack`) se supprime avec #57 point 4.
- **Éditeur sur ordinateur seulement** (propriétaire, 22/12) : souris et clavier, aucune adaptation tactile ni téléphone pour l'éditeur ; le jeu reste jouable au téléphone.
- Vocabulaire : lapbars, portillons, pupitre, zone de freinage, canton, aiguillage, pont transbordeur.

## Organisation du code

Aucune dépendance, aucun serveur pour le jeu : `file://`, sans `fetch` ni modules ES.

| Fichier | Rôle |
|---|---|
| `index.html` | présentation du moteur (GitHub Pages) ; à mettre à jour à chaque version |
| `jeu.html`, `sw.js` | redirection de l'ancienne adresse du jeu, retrait de l'ancien mode hors ligne |
| `engine/moteur.js` | point d'entrée : charge le noyau puis les couches de `SITE.extensions` (manifeste `extension.js`), étape par étape (`docs/ARCHITECTURE.md` D14) |
| `engine/noyau/` | commun à tous les jeux : inscription des couches (`base.js`), scripts et capteurs (`scripts.js`), son (`sons.js`, `docs/ref/sons.md`), carte, visiteurs, file, zone d'attente, météo, partie, sauvegarde |
| `engine/voies/` | mécanique partagée sans dessin : tracé, abscisse `s`, cantonnement facultatif, zones d'attente et arrêt, garage, aiguillage et pont transbordeur, commande par zones (le type déclare ses zones : `reseau.js`) ; éditeur des hauteurs et des rails |
| `engine/montagnes-russes/` | propre au type : physique, lift, freins, zones de freinage déclarées à `voies/`, quai à portillons, pupitre, tout le dessin ; `schema.js`, `editeur.js` (sections de l'éditeur), `import.js`, `import-*.js` (lecture d'OSM et création, jamais chargés par le jeu) |
| `editor/` | éditeur local (`editor/README.md`) : sert `editor/` et `engine/` d'ici, `jeu.html` et `lieux/` du dépôt de jeu (`T2Z_ROOT`) ; page : `editor/ed/*.js` ; import OSM, partie commune : `editor/import/*.js` (chaque type déclare la sienne) |
| `tools/adopter.sh`, `tools/integrer.sh` | adopter une version dans un dépôt de jeu ; intégrer une branche (à préférer à un agent) |
| `tools/rendu-identique.js`, `tools/couper-lignes.js` | prouver qu'un remaniement ne change aucun pixel ; couper les longues lignes sans changer le code |
| `tools/jeu/compose.yaml`, `tools/editeur.sh` | lancer l'éditeur d'une version depuis un dépôt de jeu |
| `tools/banc/`, `tools/batterie.js` | banc d'essai : mini-sites synthétiques et micro-tests du moteur, sans donnée de parc (`docs/ref/banc.md`) |
| `tools/recette.js`, `tools/recette/` | recette automatique : orchestre tous les tests, objets OSM réels figés, gestes de carte (`docs/ref/recette.md`) |
| `docs/` | `ARCHITECTURE.md` (décisions), `versions.md`, `ref/` (référence du moteur), `ROADMAP.md`, `journal/` |

Repères du moteur : mètres, secondes ; `x` est, `z` sud ; `s` = abscisse le long de la voie. `OSM.cps` = `[x, hauteur, z, dévers, repère…]` (`docs/ref/voie.md`). État `G`, `trains[]`, `act(nom, arg)`, `step(dt)`, `render(dt)`.

## Vérifier avant de dire que c'est fait

Playwright et Chromium sont préinstallés. **Règle d'économie** (propriétaire, 27/11) :

- **Un correctif ciblé se vérifie avec son micro-test du banc d'essai** (`docs/ref/banc.md`, sans aucune donnée de parc) : `node tools/batterie.js --seulement=<nom>` (quelques secondes, une ligne de sortie). Jamais avec la batterie complète ni avec les tests des parcs. Un défaut nouveau corrigé = un micro-test ajouté au banc (au besoin une option du constructeur `tools/banc/constructeur.js`).
- **Recette automatique** (propriétaire, 17/12 ; `docs/ref/recette.md`) : un correctif n'est déclaré « testé » que si `node tools/recette.js --rapide` passe (≈ 3 min, vraies données OSM figées, hors ligne) ; avant une étiquette : `--complete`. Elle remplace les vérifications manuelles. Un défaut réel trouvé et corrigé ailleurs : une ligne dans `tools/recette/defauts.js` (attendu en échec), jamais un test affaibli.
- **La batterie complète** (`node tools/batterie.js`) **et les tests des parcs** (`--parcs=<dépôt de jeu>` : `check.js`, `save.js`, `mobile.js` de chaque attraction, moteur local) sont réservés à l'adoption ou à la publication d'une version (ils sont dans `tools/recette.js --complete`), une attraction après l'autre, sans sous-agent.
- Pas de capture sauf point visuel : aucune pour la logique, une seule petite par point visuel (skill `captures-jeu`). Une ligne de sortie par test (`| tail -3` pour les tests de parcs).
- Éditeur : `NODE_PATH=$(npm root -g) node tools/editor-test.js 2>&1 | tail -2` puis `tools/osm-sync-test.js` (variable `JEU=` pour un autre dépôt de jeu ; les parcs sont clonés à côté, `../osmrides_parks`).
- Dire au propriétaire ce qui a été testé et non testé.

## Versions

Publier : `docs/versions.md` (tests, note de version, mise à jour de `index.html`). L'étiquette est posée par le propriétaire (les sessions cloud ne peuvent pas pousser d'étiquette), puis issue `inter-equipe` aux chefs des jeux.

## Git

- Dépôt `qhess34/osmrides`, branche `main`, commits directs, messages en anglais à l'impératif ; pas de pull request sauf demande.

## Plusieurs demandes à la fois

**Une session par thème** (propriétaire, 24/12) : quand il demande plusieurs choses en même temps, le chef crée une session par thème (`create_session`, branche propre `claude/<sujet>`, poussée sur cette branche seulement), sans redemander. Il donne à chacune la demande mot pour mot, les fichiers à lire, ceux que les autres sessions modifient ; puis il intègre les branches une par une, tests passés, et rend compte.

## Sous-agents

`.claude/agents/` : `explorateur` (Haiku, lecture seule), `moteur` (Sonnet par défaut, Opus sur demande), `testeur` (Haiku). Petite correction : directement.

## Pilotage et économie de tokens

- `docs/PILOTAGE.md` (« État courant ») à lire en premier par le Chef moteur.
- Lire seulement la fiche `docs/ref/` utile ; une règle n'est écrite qu'à un endroit ; journal = `docs/journal/<mois>.md`, ajout en fin sans relire.
