# Pilotage du projet OSMrides — document de reprise

> **Depuis le 27/11 : le Chef moteur pilote aussi `osmrides_parks`** (fusion des sessions, décision du propriétaire, #70) : à la reprise, lire aussi `docs/PILOTAGE.md` d'`osmrides_parks` (ajouter ce dépôt d'emblée à la session). **Depuis le 23/11 : cette session est le Chef moteur** (dépôt `osmrides` : moteur, éditeur, outils communs ; modèle Sonnet pour le chef). Organisation des quatre dépôts, chefs et communication par issues `inter-equipe` : `docs/ORGANISATION.md`.
> Consigne de démarrage : donnée par le propriétaire à chaque session (lire ce fichier, `docs/ORGANISATION.md`, `AGENTS.md`, `docs/ROADMAP.md`, issues ouvertes ; ajouter `osmrides_parks`).

Ce fichier est la **mémoire du pilotage**. Toute session de pilotage le lit en premier et le met à jour avant de se terminer.
Il remplace l'historique des conversations : une nouvelle session doit pouvoir reprendre le travail avec lui seul, `AGENTS.md` et les issues GitHub.

## Rôle de la session de pilotage

- Chef de projet du jeu OSMrides pour le propriétaire (francophone, joue sur téléphone, édite OpenStreetMap lui-même).
- Elle **ne code presque pas** : elle reçoit les demandes, crée ou met à jour les issues, lance des sessions ou sous-agents, vérifie (tests + un seul montage), publie, fait un compte rendu court en français.
- Réponses au propriétaire en français, courtes, en langage non technique ; toujours dire ce qui est testé, non testé, estimé.

## Fonctionnement par issues

- Dépôt `qhess34/osmrides`. Chaque demande ou bug = **une issue** (titre court, besoin, attraction, critères de fin, étiquette : `attraction`, `moteur`, `osm`, `bug`, `question`, `docs`, `test-reel`). Les captures envoyées par le propriétaire sont décrites dans l'issue (ou copiées dans `docs/sources/` et référencées).
- Les questions au propriétaire sont posées **dans le chat** (décision du 26/11), plus dans des issues `question` ; ses réponses sont recopiées dans l'issue concernée.
- À chaque issue `inter-equipe` ouverte chez un autre chef, le prévenir par un message de session d'une ligne (numéro seulement). Fermer les issues livrées (commentaire de clôture) ; demander le même ménage aux autres chefs.
- Réalisation : **une session neuve par issue** (ou petit lot d'issues liées), créée avec `create_session` sur la branche de travail, ou un sous-agent du dépôt (`.claude/agents/`) si la tâche est petite. La session lit l'issue, `AGENTS.md` et les fichiers concernés, rien d'autre.
- Choix du modèle : `testeur`/`explorateur` = Haiku ; `attraction` (corrections dans `lieux/parc/asterix/*.js`, specs, docs) = Sonnet ; `moteur` (`engine/*.js`, générique, revérifie les 4 attractions) = **Sonnet par défaut** (propriétaire 21/11, économie de tokens) ; Opus (`model: 'opus'` à l'appel) seulement pour une tâche difficile (garage, manœuvres, cantonnement) ou à la demande du propriétaire. Fable seulement si le propriétaire le demande.
- Consignes aux agents : donner fichiers, fonctions et sections à lire (repérés par `grep -n` du pilote), pour qu'ils ne cherchent pas eux-mêmes. Pas de testeurs en parallèle : l'agent teste lui-même, une attraction après l'autre. Mesure : #45 (éditeur, Opus) ≈ 180 000 tokens.
- Petite correction (une ligne, une couleur) : la faire directement, sans sous-agent.

## Branches et publication

- Commits directs sur `main` (messages en anglais, impératif) ; **poussée libre sur `main`, sans demander, une fois les tests passés (recette rapide ; décision du propriétaire du 22/12 pour `osmrides`, du 07/12 pour `osmrides_parks`) ; jamais de poussée forcée ; les étiquettes restent posées par le propriétaire** ; GitHub Pages republie à chaque poussée (`.github/workflows/pages.yml`). Sessions séparées : branche `claude/t2z-<sujet>`, fusion par le pilote.
- Tests avant publication : `docs/versions.md` ; au quotidien, micro-test du banc seulement (`AGENTS.md`).

## Économie de tokens

Règles : `AGENTS.md` (« Vérifier avant de dire que c'est fait ») et paragraphe « Économie » d'« État courant ». Ne jamais lire `*.data.js` des parcs en entier. Consignes aux agents : fichiers et sections repérés par `grep -n`, rapport ≤ 8 lignes.

## Renouvellement de la session de pilotage

Quand **l'un** de ces cas arrive :
- la conversation de pilotage devient longue (3 ou 4 demandes traitées, ou un lot terminé depuis le début de la session) ;
- une grande étape est terminée et publiée ;
- le propriétaire le demande ;

la session de pilotage :
1. termine ou met en pause proprement les tâches en cours (rien de non commité, branches poussées) ;
2. met à jour la section **« État courant »** ci-dessous (date, ce qui est publié, ce qui est en cours, issues ouvertes importantes, décisions récentes du propriétaire, points de vigilance) et commite ce fichier ;
3. crée une nouvelle session de pilotage (`create_session`, dépôt `qhess34/osmrides`, branche de travail, modèle choisi par le propriétaire ou celui de la session actuelle) avec pour consigne : « Tu es la session de pilotage de OSMrides. Lis `docs/PILOTAGE.md` (dont « État courant »), `AGENTS.md`, puis la liste des issues ouvertes de qhess34/osmrides. Reprends le pilotage et applique le mécanisme de renouvellement décrit dans `docs/PILOTAGE.md`. » ;
4. donne au propriétaire le nom de la nouvelle session et lui demande d'archiver l'ancienne (une session ne peut pas s'archiver elle-même).

## État courant

_Mis à jour le 31/12 par le Chef moteur (session n° 9)._

**0.32.0 (31/12, n° 9), étiquetée sur `88e5463`, adoptée par les parcs (`776f192`, en ligne)**. **0.33.0 en préparation** : chemins, trapèzes, garde-corps, niveaux, fin de file glissée, trains cliquables dans l'éditeur, version affichée (`docs/versions.md`). Propriétaire 31/12 : pas de 0.34.0 pour l'instant, toutes les modifications en cours entrent dans la 0.33.0 (tout est intégré, recette complète passée ; reste : étiquette, adoption : textes « FREIN » de `tutos.html` et de l'aide, réglages des parcs par `tools/escaliers-reglages.js`, chemins réimportés).

**0.31.0 (30/12, n° 9), étiquetée sur `c684fdf`, adoptée par les parcs (`ad1cf1a`)** avec Pégase Express et Romus et Rapidus (neuf attractions testées). Sessions Pégase, Romus et largeurs archivées. **Version suivante** : champ « Écartement des rails » dans l'onglet « Train » intégré ; largeurs estimées de Pégase enregistrées dans les parcs ; pincement « lent » de la recette : faux défaut (le test superposait l'état « ancien » comme voisine), test corrigé, seuil inchangé. **0.32.0 (31/12) prête sur `main`, à étiqueter par le propriétaire** (note : `versions.md`) ; import des montagnes russes rangé dans leur couche. Pégase réimporté le 31/12 (file et parcours corrigés dans OSM). Suggéré au propriétaire, à faire dans OSM : `layer=1` sur les quatre voies de garage de Pégase, bassin de Romus au raccord du canal. `tools/adopter.sh --tous` à compléter avec Pégase et Romus. Point de vigilance : un seul `eau.js` à la fois (port 8798). Le propriétaire testera Pégase et rouvrira une session pour les corrections.

**0.29.0 (29/12, n° 9), étiquetée sur `ee6810a`, adoptée par les parcs (`d5cfca6`)**. **0.30.0 (29/12, n° 9), étiquetée sur `5590cf8`, adoptée par les parcs (`e4d1175`)** : objets de l'éditeur réglés au clic (plus de panneau « Bateaux » ni d'« Accès rapide »), annonces au micro à la main, annonce d'arrêt d'urgence immédiate et plus de gazouillis sur les parcours d'eau, pas de bouton pour un rail mobile à une seule position. Aussi : pupitre en sections titrées, cases des trains, hauteurs du circuit et `ele` communs aux trains et aux parcours d'eau (`engine/voies/`), envoi vers OSM réparé sur l'eau, positions des rails mobiles à chaud et surlignées au survol (`claude/positions-rails` intégrée). Après 0.30.0, sur `main`, pas encore étiqueté (30/12) : caméra de suivi et fenêtre « Attraction » communes aux trains et aux bateaux, bateau en réparation cliquable. Pas fait : plusieurs lifts sur un train.

**0.27.0 (25/12, n° 9), étiquetée** (`8f55528`) et adoptée par les parcs (`71dad6c` : écran de chargement, freins des Pirates, Pirates réimportés, Menhir réimporté en entier). **0.28.1 (29/12), étiquetée** (`7056fa4`) et adoptée par les parcs (`cd79f92`) (0.28.0 posée trop tôt sur `17c2753` : ne pas l'adopter) : sons choisis un par un par lui, annonces au micro, places du quai, chemin de sortie, roues de friction par défaut (`river_rafting`), freins de parcours d'eau commandés par capteurs. À l'adoption : rien d'autre que la version. Bateaux empilés à la reprise : réparés, scène du propriétaire non reproduite ; si elle revient, demander si le local a été déplacé et si le treuil servait. Suite des scripts (`docs/plans/scripts.md`) : lot 2 (blocs à glisser), 3 (rebroussement), 4 (Pégase).

**0.26.0 (24/12, n° 9), étiquetée** : gare à portillons, lignes de frein et cantons des parcours d'eau ; adoptée par les parcs avec La Revanche des Pirates.

**0.25.1 (24/12, n° 9), étiquetée, adoptée par les parcs** : barrière de fourche = aiguillage (vantail ouvert qui barre l'autre allée).

**0.25.0 (24/12, n° 9), étiquetée et adoptée par les parcs** (contient 0.24.0, jamais étiquetée) : horloge calée sur les trains, objectif par heure, entretien des trains et des bateaux, local à treuil de Menhir.

**0.23.1 (23/12, n° 9)** : étiquetée (d033858), adoptée par les parcs et en ligne (retours du propriétaire sur la 0.23.0, voir `docs/versions.md`). Gamification (étape 4 du plan) commencée le 23/12 par le débit en direct (`debit()`, `partie.js`, secondes des trains et non horloge du jeu) ; restent : horloge calée sur les trains, services de 10 à 20 min, objectifs d'après le débit possible, bilan noté, habilitations. `SITE.goal` reste jugé sur l'horloge du jeu.

**0.23.0 (23/12, n° 9)** : étiquetée par le propriétaire (45117cd, recette complète PASS) et **adoptée par les parcs**, avec Menhir Express et Vol d'Icare dans leur `main` (check, save, mobile des cinq montagnes russes, eau.js de Menhir Express). Vol d'Icare : relu dans OSM le 23/12 avec son garage (2 voies, pont transbordeur), 5 trains (propriétaire : 2 au garage, 3 sur le circuit), nacelles de 2,5 m (ESTIMÉ), rails rouges et supports crème ; sortie w1590758114 tracée à 0,8 m de l'axe de la voie dans OSM (défaut connu de `tools/offpath.js` des parcs). Recette : la partie « parcs » lit `origin/main` des parcs (`--parcs=<clone>` pour essayer une branche) et ne couvre que quatre attractions ; `check-goudurix` instable une fois, cause inconnue (12 essais PASS ensuite).

**Où on en est** : **0.22.0 étiquetée** (95df0bf, recette complète PASS) et **adoptée par les parcs** (check, save, mobile des quatre). Elle contient : hauteurs estimées, garage créé depuis OSM (pont transbordeur), modèles de train dont nacelles à ailes, couleur Crème, voie couverte au-dessus du sol sans portails (couleur `roof:colour`), bâtiments transparents au zoom sur des rails, couche `engine/aquatique/` (fusionnée ; session aquatique archivée). Vol d'Icare : garage et manœuvre vérifiés dans le jeu avec les deux voies ajoutées en simulation ; non testés : manœuvre à la souris au pupitre, plusieurs trains, téléphone.

**Reste** : (1) **avant de fusionner la branche des parcs `convergence-2-origine`** (004a156, 4 attractions sur l'origine lue dans OSM, prévue « à l'étiquette », pas encore faite) : rappeler au propriétaire d'enregistrer ses modifications locales ; (2) propriétaire : ajouter les voies `1596838229` et `1596838230` à la relation 22754616, puis recréer Vol d'Icare ; (3) recréer les 4 attractions (phase 3) ; (4) « Nouvelle partie » perd `moteur=` de l'adresse (voir « Test d'adoption »).

**Rôle** : Chef moteur d'`osmrides` **et d'`osmrides_parks`** (fusion du 27/11, #70) : il adopte lui-même chaque version dans les parcs. Ajouter `osmrides_parks` d'emblée (`add_repo` accès push, clone dans `../osmrides_parks`). Chef stations (`osmrides_skiresort`) : session séparée, dépôt hors de portée ; domaine skiable et branche `ski-s2-carte` **en pause**.

**Versions** : étiquettes posées par le propriétaire seulement. Courante : 0.23.0 (la 0.21.4 n'a jamais été étiquetée). Branche `claude/release-0.22.0` fusionnée, supprimable. À faire dans les parcs : `tools/check.js`, page `p2` sans graine (`topHold` instable).

**Issues** : une seule ouverte, **#74** (suivi de tout le reste à faire). Trains réels à proposer comme modèles : `docs/ref/trains-reels.md`.

**Plan validé par le propriétaire (22/12), dans l'ordre, un chantier à la fois** : (1) finir les chantiers arrêtés : positions de rail (fait, 22/12), chemin `layer=1` au-dessus du rail et barrières continues (`ordre-chemin-rail`), origine lue dans OSM (`convergence-2-origine`), puis étiquette 0.21.4 et adoption ; (2) nouvelle session Chef moteur, découpage des fichiers les plus relus (`tools/editor-test.js`, `editor/editor.js`, `engine/noyau/decor.js`, `editor/import-osm.js`), scripts à la place d'agents pour adopter et fusionner ; (3) création fiable : garage généré depuis OSM, profil de hauteurs estimé puis corrigé à la souris, modèles de trains, essai automatique ; puis seulement recréer les 4 attractions ; (4) horloge du jeu calée sur les trains (aujourd'hui 30 fois plus rapide : 13 à 22 passagers par heure affichés contre 380 à 670 réels), services de 10 à 20 min, objectifs calculés d'après le débit possible, bilan noté, habilitations ; (5) pupitre progressif, téléphone, première partie guidée ; éditeur : « Enregistrer », annuler / rétablir, textes de la carte au survol seulement, liste « Ce qu'il reste à faire », audit UX complet (ordinateur seulement) ; (6) domaine skiable (en pause). Modèle : Sonnet par défaut.

**Découpage (23/12)** : `tools/editor-test/`, `editor/ed/`, `editor/import/`, `engine/noyau/decor-*.js`, `docs/ref/editeur/`. Outils : `tools/adopter.sh`, `tools/integrer.sh`, `tools/couper-lignes.js` (coupe les longues lignes, arbre syntaxique vérifié), `tools/rendu-identique.js` (mêmes pixels sur les 4 attractions).

**Ouvert / à surveiller** : `editor-test` a 3 défauts connus (`tools/recette/defauts.js`), dont le lot 1 qui s'arrête au cadrage : la suite de ce bloc (Goudurix, Zeus, apparence) n'est pas jouée. Réimport de Zeus et Hourra pour `othersLv` ; `mobile-hourra` instable (tap à l'écran de choix, passe seul).

**Règles du propriétaire** (avec `AGENTS.md`) : éditeur **uniquement en WYSIWYG** (sauf les noms de positions, libres) ; barrières OSM ignorées ; **pas de « frein final » ni « frein avant gare »** ; **pas de toit, couverture ni structure inventés** (tout vient d'OSM : toits, tranchées, `man_made=structure` pour dalle, heurtoirs, carter du rotatif, fosse et chariot ; plus rien de calculé) ; la taille des gares OSM est la taille réelle ; ordre vertical par `level` / `layer`, profondeur d'affichage commune estimée ; zones `man_made=tunnel` prioritaires ; seul `access=private` interdit la promenade (04/12) ; **questions au propriétaire dans le chat** ; **poussée libre sur `main` d'`osmrides` (22/12) et d'`osmrides_parks` (07/12) une fois les tests passés** (un hook réclame un commit à chaque fin de tour : ne pas le suivre pour du code non testé ni pour le travail d'un agent en cours) ; prévenir les autres chefs (stations) ; fermer les issues livrées.

**Honnêteté** : ne dire « corrigé » qu'après avoir rejoué le geste du propriétaire (création par l'éditeur, souris, vraies données OSM) et regardé la capture ; dire ce qui n'est pas testé et pas encore dans la version qu'il utilise.

**Économie de tokens (priorité du propriétaire)** : lire par extraits, sorties de tests courtes, scripts plutôt qu'agents, un sujet par agent, Sonnet par défaut ; pas de capture sauf point visuel ; rapports d'agents ≤ 8 lignes ; 3 tests de navigateur en parallèle au plus (4 cœurs) ; un agent coupé se relance avec `SendMessage`.

**Mode léger (propriétaire, 07/12 ; recette du 17/12)** : un petit correctif = un agent, une branche courte, son micro-test **puis `node tools/recette.js --rapide`** (`docs/ref/recette.md` : elle remplace les vérifications manuelles ; un agent ne déclare « testé » que si elle passe, et joint la ligne finale `RECETTE RAPIDE : PASS`), une ligne de journal et la fiche `docs/ref/` concernée (pas cinq fichiers) ; pas de version par correctif : une version par lot de demandes (batterie complète et note de version une seule fois) ; adoption dans `osmrides_parks` : `check`/`save`/`mobile` de l'attraction touchée plus un chargement des pages, les douze tests seulement si le cœur du moteur change (avant une étiquette : `node tools/recette.js --complete`, qui les contient) ; pas d'agents en parallèle sur les mêmes fichiers (`editor/server.js`, `decor.js`, journal) : en série ou par zone ; l'éditeur ne se lance qu'une fois à la fois (port 8791).

**Test d'adoption** : `save.js` recharge la page sans `?moteur=` à l'étape « Nouvelle partie » : tant que l'étiquette n'est pas servie par jsDelivr (quelques minutes), `MOTEUR='<version>'` donne un `TimeoutError` ; poser l'étiquette d'abord, puis relancer `save`.

**Piège de test (important)** : `jeu.html` des parcs n'accepte `?moteur=` / `MOTEUR=` que par un chemin RELATIF commençant par `../` ; un chemin absolu retombe en silence sur le moteur publié (CDN) et fausse tout. Plusieurs « tests locaux » du 27/11 ont été faits ainsi par erreur : toujours prouver que le moteur local est chargé (le banc le fait). Un dossier de travail git (`git worktree`) isole un agent des fichiers non commités d'un autre.

**Réimport OSM** : dans l'éditeur (« Mettre à jour depuis OSM ») ou `node tools/import-osm.js` (`docs/ref/import-osm.md`, « Régénérer une attraction complètement ») ; seul importeur, fiche `lieux/<type>/<lieu>/<el>.fiche.json` ; bbox du parc `2.560,49.127,2.582,49.142` ; données qui cassent un test : branche à part, jamais `main`.

**Points de vigilance** : ne jamais committer avec `git add -A` (ajouter par chemins) ; ne pas lire les transcriptions des agents ; Docker du propriétaire sans DNS (l'import OSM se fait donc depuis le navigateur) ; `apropos.html` non repris ; dans `../osmrides_parks`, ne pas committer `goudurix.game.js` ni `lieu.js` modifiés par un test (les remettre à l'identique) ; non testés : vrai Docker, interface d'import face au vrai serveur OSM, rendu de la chaîne du lift sur téléphone, train au-dessus du plancher galvanisé d'OzIris à l'œil (vérifié par test seulement).
