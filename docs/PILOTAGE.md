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

_Mis à jour le 23/12 par le Chef moteur (session n° 7, passage à la n° 8)._

**Où on en est** : phase (3) avancée sur Vol d'Icare (rejoué à la souris sur une copie des parcs, données OSM figées) et poussée sur `main` (d168588), **pas dans la 0.21.3 du propriétaire** : profil ESTIMÉ sans `ele` (`profile_auto`, le sommet tiré entraîne tout le parcours), modèles de train (onglet « Train »), essai automatique (« Essayer l'attraction », section Fichier ; les 5 attractions passent), sol qui disparaissait après une reconstruction corrigé. Testé : recette rapide, `editor-test` hauteurs / rechargement / attraction. **Non testé** : recette `--complete`, machine du propriétaire, trains avec visiteurs hors essai, autres modèles que 2 × 4 en ligne.

**Reste de la phase (3)** : garage (OSM n'en a aucun pour Vol d'Icare : à dessiner dans OSM s'il existe) ; puis recréer les 4 attractions. Une version pour essayer les nouveautés n'a pas été demandée (proposée ; avant étiquette : `tools/recette.js --complete`, note de version, `index.html`). Un Vol d'Icare créé avant (0.21.3) n'a pas `profile_auto` : le supprimer et le recréer.

**Session aquatique en parallèle** (`session_01UxooiT5AxxKauaGbKrCCPN`, à la demande du propriétaire : Grand Splatch, Menhir Express, Romus et Rapidus) : branche `claude/etude-aquatique` (couche `engine/aquatique/`, gare, sauvegarde, lecture OSM du Menhir `editor/import/eau.js`), rendu et gare validés par le propriétaire, **pas de merge** sans la liste des fichiers existants touchés. Autorisée à toucher `editor/creation.js`, `editor/server.js`, `editor/ed/` sur sa branche : la prévenir avant de reprendre ces fichiers.

**Rôle** : Chef moteur d'`osmrides` **et d'`osmrides_parks`** (fusion du 27/11, #70) : il adopte lui-même chaque version dans les parcs. Ajouter `osmrides_parks` d'emblée (`add_repo` accès push, clone dans `../osmrides_parks`). Chef stations (`osmrides_skiresort`) : session séparée, dépôt hors de portée ; domaine skiable et branche `ski-s2-carte` **en pause**.

**Versions** : étiquettes posées par le propriétaire seulement. Parcs en 0.21.3 ; **0.21.4 prête, non étiquetée** (il n'en veut pas pour l'instant : ne pas la redemander à chaque message). À l'étiquette : `sh tools/adopter.sh 0.21.4`, puis fusionner la branche des parcs `convergence-2-origine` (204348d, 4 attractions migrées) en rappelant au propriétaire d'enregistrer d'abord ses modifications locales. À faire dans les parcs : `tools/check.js`, page `p2` sans graine (`topHold` instable : `await seeded(p2)`).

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
