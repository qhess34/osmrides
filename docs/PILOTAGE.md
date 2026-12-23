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

_Mis à jour le 2026-12-04 par le Chef moteur (fusion 0.17)._

**Rôle** : Chef moteur d'`osmrides` (moteur + éditeur, librairie versionnée D13, `docs/versions.md`) **et d'`osmrides_parks`** (fusion du 27/11, #70) : il adopte lui-même chaque version dans les parcs. Ajouter `osmrides_parks` d'emblée à la session (`add_repo` accès push, `git clone --depth 1` dans `../osmrides_parks`, `register_repo_root`) et lire son `docs/PILOTAGE.md`. Chef stations (`osmrides_skiresort`) : session séparée, dépôt hors de portée (message d'une ligne à transmettre par le propriétaire).

**Versions** (étiquettes posées par le propriétaire seulement) : posées jusqu'à **`0.16.0`** (c262db2, 03/12), adoptée dans `osmrides_parks` (`jeu.html` : `MOTEUR='0.16.0'`, e9da1d5). Notes : `docs/versions.md`. Chef stations prévenu de 0.16.0 (message du 03/12) et des changements génériques depuis 0.15.0 ; pas de montée de version de sa part à ce jour.

**0.17.0 prête, non étiquetée** (04/12) : branche locale `moteur-0.17` (non poussée) = fusion des branches des agents (#54 fiche d'import complète et bouton de l'éditeur, décors images `GAME.decors`, étiquettes `GAME.labels`, chemins des visiteurs et zones piétonnes de sortie, cadrage, aires et objets OSM restants, salle de contrôle, sortie courte, trains). Décision du propriétaire du 04/12 appliquée : seul `access=private` interdit la promenade. Batterie 33 PASS, `editor-test`, `osm-sync-test`, `import-osm-test` PASS. À faire : propriétaire pousse `moteur-0.17` sur `main` et étiquette ; adoption dans les parcs (réimport OSM, `make_site.py`, branches parcs `zeus-sans-garde-corps`, `zeus-statue-svg`, `site-etiquettes`, `site-visiteurs-vue`, statue dans `GAME.decors`, tests des parcs) : liste dans `docs/versions.md`.

**Issues** : #68, #72, #73 fermées. Restent ouvertes : **#53 et #57** (réglages de `SITE` à passer à l'éditeur : `jobsites`, `cams`, salles de contrôle, `maxRun` ; **fenêtre au clic sur un frein et sur la gare**, point 1 de #57 : non faite ; sauvegarde du quai vers OSM ; page du lieu ; hauteurs choisies sur le circuit ; caméras en WYSIWYG), **#54** (créer une attraction depuis OSM), **#63** (matière des tunnels : galerie lue dans `material` / `tunnel:material`, fait côté moteur), **#65** (aiguillage rotatif déduit d'OSM), **#66**, **#56** (plusieurs éléments par page). Lots de maturité : `docs/ROADMAP.md` (2 éditeur complet WYSIWYG en cours).

**Acquis récents (27/11 – 03/12)** : aiguillage coulissant à deux groupes de rails ; évacuation sans chevauchement et file de quai corrigée (réserve) ; `dropAfter` déduit de la première descente ; toits OSM (12 formes, `roof:*`) ; structures `man_made=structure` en poutrelles IPN ajourées, platelage bois, plancher `man_made=platform` ; **ordre vertical commun par `layer` / `level`** (`rangOf`, `OSM.yardLv`, `OSM.othersLv`) ; sol dans un bâtiment pour les voies hors circuit ; gabarit réel de la voie en bois (1 m / 1,4 m / 3 m) ; `area:highway=service` n'est plus une zone de sable, sable à la largeur OSM ; **diff de réimport lisible** (une ligne par objet, étiquettes dans la catégorie de l'objet) ; passerelles de service par zone et solidaires d'un rail mobile (éditeur) ; Zeus : train 1,4 m de large, wagons de 1,25 m, station OSM de 18,1 m, rails mobiles à 8 m.

**Ouvert / à surveiller** : réimport de **Zeus et Hourra** pour `othersLv` (voies voisines) si elles portent un niveau ; Hourra : le cadre brun (tunnels dans le rocher r22083041) n'est plus dessiné depuis 0.16.0, à confirmer par le propriétaire ; `tunnel=true` d'OSM (valeur non standard, `yes` conseillé) ; passerelle des rails mobiles de l'aiguillage rotatif : pas besoin pour l'instant (propriétaire 03/12) ; `mobile-hourra` instable (tap à l'écran de choix, passe seul) ; rang de zones fermées entre elles non appliqué.

**Test d'adoption** : `save.js` recharge la page sans `?moteur=` à l'étape « Nouvelle partie » : tant que l'étiquette n'est pas servie par jsDelivr (quelques minutes), `MOTEUR='<version>'` dans `jeu.html` donne un `TimeoutError` ; poser l'étiquette d'abord, puis relancer `save`. Goudurix : `check` passe depuis la 0.14.0 (file corrigée).

**Règles du propriétaire** : éditeur **uniquement en WYSIWYG** (sauf les noms de positions, libres) ; barrières OSM ignorées ; **pas de « frein final » ni « frein avant gare »** ; **pas de toit, couverture ni structure inventés** (tout vient d'OSM : toits, tranchées, `man_made=structure` pour dalle, heurtoirs, carter du rotatif, fosse et chariot ; plus rien de calculé) ; la taille des gares OSM est la taille réelle ; ordre vertical par `level` / `layer`, profondeur d'affichage commune estimée ; zones `man_made=tunnel` prioritaires ; **questions au propriétaire dans le chat** ; **push sur `main` d'`osmrides` seulement après un « pousse » du propriétaire dans le chat ; push sur `main` d'`osmrides_parks` sans validation du propriétaire (décision du 07/12), une fois les tests d'adoption passés** (un hook réclame un commit à chaque fin de tour : ne pas le suivre pour du code non testé ni pour le travail d'un agent en cours) ; prévenir les autres chefs (stations) ; fermer les issues livrées.

**Économie de tokens (priorité du propriétaire)** : un correctif ciblé se vérifie avec son micro-test du banc (`node tools/batterie.js --seulement=<nom>`, `docs/ref/banc.md`, mini-sites synthétiques sans donnée des parcs, 10 s pour la batterie), jamais avec la batterie complète ; `check`, `save`, `mobile` des parcs seulement à l'adoption d'une version, une fois, par un testeur Haiku ; pas de capture sauf point visuel ; rapports d'agents ≤ 8 lignes ; ne pas relire les docs déjà lues. Limites d'usage de 5 heures atteintes plusieurs fois le 27/11 : un agent coupé se relance avec `SendMessage`, son travail est conservé.

**État au 22/12 (passage à la session n° 6)** : phase (1) du plan finie côté moteur, tout est dans `main` d'`osmrides`, **0.21.4 non étiquetée** (le propriétaire ne veut pas d'étiquette pour l'instant : ne pas la redemander à chaque message). Les parcs sont en 0.21.3. À l'étiquette : adopter, puis fusionner la branche des parcs `convergence-2-origine` (204348d, 4 attractions migrées ; `check` PASS avec le moteur actuel), en rappelant au propriétaire d'enregistrer d'abord ses modifications locales. À faire dans les parcs : `tools/check.js`, page `p2` sans graine (contrôle `topHold` instable : `await seeded(p2)`). Branche `ski-s2-carte` et domaine skiable : en pause, session « Chef stations OSMrides ». Trains réels à proposer comme modèles : `docs/ref/trains-reels.md`. **Prochaine étape : phase (2).** Machine à 4 cœurs : 3 tests de navigateur en parallèle au plus.

**Plan validé par le propriétaire (22/12), dans l'ordre, un chantier à la fois** : (1) finir les chantiers arrêtés : positions de rail (fait, 22/12), chemin `layer=1` au-dessus du rail et barrières continues (`ordre-chemin-rail`), origine lue dans OSM (`convergence-2-origine`), puis étiquette 0.21.4 et adoption ; (2) nouvelle session Chef moteur, découpage des fichiers les plus relus (`tools/editor-test.js`, `editor/editor.js`, `engine/noyau/decor.js`, `editor/import-osm.js`), scripts à la place d'agents pour adopter et fusionner ; (3) création fiable : garage généré depuis OSM, profil de hauteurs estimé puis corrigé à la souris, modèles de trains, essai automatique ; puis seulement recréer les 4 attractions ; (4) horloge du jeu calée sur les trains (aujourd'hui 30 fois plus rapide : 13 à 22 passagers par heure affichés contre 380 à 670 réels), services de 10 à 20 min, objectifs calculés d'après le débit possible, bilan noté, habilitations ; (5) pupitre progressif, téléphone, première partie guidée ; éditeur : « Enregistrer », annuler / rétablir, textes de la carte au survol seulement, liste « Ce qu'il reste à faire », audit UX complet (ordinateur seulement) ; (6) domaine skiable (en pause). Modèle : Sonnet par défaut.

**Mode léger (propriétaire, 07/12 ; recette du 17/12)** : un petit correctif = un agent, une branche courte, son micro-test **puis `node tools/recette.js --rapide`** (`docs/ref/recette.md` : elle remplace les vérifications manuelles ; un agent ne déclare « testé » que si elle passe, et joint la ligne finale `RECETTE RAPIDE : PASS`), une ligne de journal et la fiche `docs/ref/` concernée (pas cinq fichiers) ; pas de version par correctif : une version par lot de demandes (batterie complète et note de version une seule fois) ; adoption dans `osmrides_parks` : `check`/`save`/`mobile` de l'attraction touchée plus un chargement des pages, les douze tests seulement si le cœur du moteur change (avant une étiquette : `node tools/recette.js --complete`, qui les contient) ; pas d'agents en parallèle sur les mêmes fichiers (`editor/server.js`, `decor.js`, journal) : en série ou par zone ; l'éditeur ne se lance qu'une fois à la fois (port 8791). Push sur `osmrides_parks` libre une fois les tests d'adoption passés ; sur `osmrides` après un « pousse ».

**Piège de test (important)** : `jeu.html` des parcs n'accepte `?moteur=` / `MOTEUR=` que par un chemin RELATIF commençant par `../` ; un chemin absolu retombe en silence sur le moteur publié (CDN) et fausse tout. Plusieurs « tests locaux » du 27/11 ont été faits ainsi par erreur : toujours prouver que le moteur local est chargé (le banc le fait). Un dossier de travail git (`git worktree`) isole un agent des fichiers non commités d'un autre.

**Réimport OSM** : dans l'éditeur (« Mettre à jour depuis OSM ») ou `node tools/import-osm.js` (`docs/ref/import-osm.md`, « Régénérer une attraction complètement ») ; seul importeur, fiche `lieux/<type>/<lieu>/<el>.fiche.json` ; bbox du parc `2.560,49.127,2.582,49.142` ; données qui cassent un test : branche à part, jamais `main`.

**Points de vigilance** : ne jamais committer avec `git add -A` (ajouter par chemins) ; ne pas lire les transcriptions des agents ; Docker du propriétaire sans DNS (l'import OSM se fait donc depuis le navigateur) ; `apropos.html` non repris ; dans `../osmrides_parks`, ne pas committer `goudurix.game.js` ni `lieu.js` modifiés par un test (les remettre à l'identique) ; non testés : vrai Docker, interface d'import face au vrai serveur OSM, rendu de la chaîne du lift sur téléphone, train au-dessus du plancher galvanisé d'OzIris à l'œil (vérifié par test seulement).
