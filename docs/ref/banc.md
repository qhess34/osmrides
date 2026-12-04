# Banc d'essai et micro-tests

Quand la lire : toute vérification d'un correctif du moteur, ajout d'un test, ou doute sur ce qui doit être lancé avant de dire « c'est fait ».

Propriétaire, 27/11 : alléger la consommation de tokens, moteur générique, tests **unitaires** sur la partie qui pose problème (un souci d'affichage d'un coaster inversé se vérifie sur une portion de coaster inversé, pas sur une journée d'un parc). La règle d'usage (quel test pour quel cas) est écrite une seule fois, dans `AGENTS.md`, « Vérifier avant de dire que c'est fait ».

## Contenu (`tools/banc/`, aucune donnée de parc, aucun réseau)

| Fichier | Rôle |
|---|---|
| `banc.html` | page de jeu minimale (même squelette DOM que `jeu.html` des jeux, sans style de jeu). `banc.html?site=<site.js>[&moteur=<dossier engine/>][&mode=sandbox\|career]` : charge `site.js` (qui déclare `OSM` et `SITE`) puis le moteur local `../../engine/moteur.js` (`file://`, comme un jeu). Définit `cleSauvegarde` (le catalogue des jeux la fournit) |
| `constructeur.js` | fabrique un mini-site synthétique : circuit fermé d'environ 207 m (gare de 14 m, lift de 8 m, descente, retour en zone finale `brk`/`fin`), file, sortie, garage (le moteur exige `SITE.yard`). `ecrire(dossier, options)` écrit `site.js` ; `construire(options)` rend `{OSM, site}` |
| `lib.js` | `essai(nom, corps)` : lance Chromium, passe `ouvrir(options, {mode, width, height})` (page prête, vitesse 0, météo figée) et `ok(nom, condition, info)` au corps du test ; une ligne `ok` / `FAIL` par assertion, `PASS` / `FAIL (n)`, toute erreur de page échoue. Trouve Playwright seul |
| `*.test.js` | un micro-test par fonction (ci-dessous) |
| `../batterie.js` | lance les micro-tests l'un après l'autre : une ligne par test (nom, PASS / FAIL, durée, première assertion en échec) puis un total |

Options du constructeur (toutes fausses par défaut) : `pont: 'deux'` (pont à deux rails), `yard` (objet fusionné dans `SITE.yard`), `passerellesRails` (`SITE.yard.catwalks`), `passerelle` (vrai = lift à droite ; objet `{Lift:'both', B1:'left'…}` = côté par zone), `remise` (bâtiments w40-w42 sur voie de garage / sans voie / sur voie décorative), `bois` (SITE.kind 'wood', train de 1,4 m), `inverse` (coaster inversé), `passerelle` (passerelles de service du lift, plancher galvanisé sous la voie d'un inversé), `toit` (bâtiment `building=roof` de la gare, tags de toit), `quai` (zone `railway=platform`), `quaiCourt` (gare taguée de 4 m, plus courte que le train de 6 m), `tranchee` (`man_made=excavation` niveau -2 béton, voie de niveau -1 sur s 120-150), `toits` (20 bâtiments OSM : un par valeur de `roof:shape`, `quadruple_saltbox` et une valeur inconnue, plus combinaisons de tags ; id `w10`…), `plateau` (après le lift : pente douce de 2 m sur les 40 % premiers de la descente, puis chute de 10 m), `structure` (deux `man_made=structure` en acier, niveaux -1 et 1), `structureNiveaux` (trois structures acier level 1 : sous le lift de niveau 2, sans voie dessous, sous le retour de niveau 1), `freins` (zone de bloc B1, repères `bz1`/`blk1`), `montee` (B1 en montée, bosse de 3 m), `pont` (pont transbordeur, rail mobile, à la place de l'aiguillage), `railsS` (aiguillage à deux groupes de rails `yard.rails` : tronçon droit seul, tronçon en S seul), `rangs` / `rangsSansTags` (lift de niveau 1, retour de niveau 2, allée, canal et voies voisines à `layer`, ou la même géométrie sans aucun niveau), `decors` (trois décors images `GAME.decors` en `data:`), `wagons` (4), `trains` (2), `jeu` (objet écrit en `const GAME` du mini-site : données de l'éditeur). Une option = un objet OSM ou un réglage de `SITE` ; en ajouter une quand un nouveau défaut en demande une.

## Micro-tests

| Test (`--seulement=`) | Vérifie | Commit du défaut |
|---|---|---|
| `passerelle` | ordre de dessin d'un plancher de passerelle et du train : inversé, plancher avant le train suspendu ; assis, passerelle latérale avant le wagon (journal des appels `drawCatwalk` / `drawCar`) | c554d7b |
| `passerelle-cotes` | côté des passerelles de service par zone (option `passerelle` = objet `{Lift, B1…}`) : `both` deux passerelles de côtés opposés et tour une seule fois, `left` / `right` / `-1` un côté, `none` aucune, absent = `auto` ; lift, zone surélevée (`freins` + `montee`) et zone au sol (`freins`) | 03/12 ; capture `docs/img/banc-passerelles.jpg` (`CAPTURE=`) |
| `freins` | mâchoires de frein (`BZS[zone].c`) : écartées zone libre, serrées en MANU, serrées sur un train retenu, restées écartées sur un train qui ralentit seul en montée (`brakeState`, `freeA`) | 7fb216f, abc21dc |
| `lift` | chaîne du lift : AUTO (démarre à l'approche, rampe de 3 s, s'arrête 4 s après), MANU (marche, arrêt, refus en AUTO), blocage net par panne ou arrêt d'urgence ; taquets dessinés gris / clairs / brique (appels `stroke`), phase `CHAINE.pv` | 3287a2f |
| `gare` | gare lue dans OSM : quai = zone `railway=platform` (profondeurs lues), toit = bâtiment OSM, arrêt le long du quai plus court que le train, places d'attente jamais superposées, zone d'attente éditée trop courte | f1ed74a |
| `descente` | `dropAfter` déduit = début de la première descente (première pente soutenue après le lift : 1 m perdu sur 5 m), pas d'un plateau doux (option `plateau`) | |
| `plateforme` | `man_made=platform` (option `plateforme`) : plancher plein calculé, level 0 sans voie dessous et level 1 sous une voie de niveau 2 : sous le rail ; sans objet : rien | |
| `structure-bois` | structure `man_made=structure` en bois (option `structureBois`) : platelage calculé, dessinée après le sol propre au type, sous le rail | |
| `tunnel-bat` | galerie d'un tunnel de voie `layer>0` : dessinée hors bâtiment, rien (ni galerie, ni portails) sous un bâtiment (`batTunnel`) ou un rocher (`rocherTunnel`) ; le rocher a le rang des voies en tunnel (`niveauCircuit`) | |
| `salle` | salle de contrôle (`OSM.ctl`) : son bâtiment se dessine après un grand bâtiment qui la recouvre ; sans `OSM.ctl`, ordre de la liste ; option `salle` | 3/12 |
| `toits` | toits OSM (`roofGeom`) : un bâtiment par `roof:shape` (nombre de pans, faîtage, hauteur `roof:height` / `roof:angle` / `roof:levels`, orientation, `roof:direction` du skillion, matériau et couleur), formes inconnues = plat, rendu sans erreur de page ; `CAPTURE=<fichier.jpg>` : une vue des toits | |
| `etiquettes` | étiquettes de la carte : noms OSM masqués, `SITE.labels` affichées, `GAME.labels` (texte, position, afficher / masquer, étiquette propre), centroïde par défaut ; options `noms`, `siteLabels` | propriétaire 3/12 |
| `tunnel-poly` | polygone `man_made=tunnel` sans tunnel de voie : `ground` par défaut, `roof` si layer > 0, matière (`material`, `tunnel:material`) -> teinte ; option `tunnelPoly` | #68, #63 |
| `chemins-osm` | promenade (`access=private|no|permissive` sur un chemin ou dans une zone, option `acces`) ; sortie qui suit les chemins OSM (`suiteSortie`, `exitPath`, option `sortieFourche` : deux chemins ouverts suivis, un privé jamais) ; cadrage calculé sans `SITE.view` (option `sansVue`) ; `GAME.site.view` prioritaire (`ouvrir(opt, {draft})`) |
| `allees` | largeur du sable des allées : `width` OSM + 0,4 m, sinon 3,2 m ; option `allees` (deux allées, l'une avec `OSM.widths`) ; capture `docs/img/banc-allees.jpg` | 1/12 |
| `sortie-courte` | un court tronçon d'allée (< 2 m) qui aboutit au palier d'un escalier reste dessiné (Goudurix, way 1580112210) ; option `sortieCourte` | 3/12 |
| `aires` | aires `area:highway=*` non piétonnes (service, parking) : teinte selon `surface`, gris neutre sans surface, `layer` lu (rang), tube `playground=tunnel_tube` bambou `level 3`, `building:part` conservé non dessiné ; option `aires` | 3/12 |
| `autres` | objets OSM sans dessin propre : sols (landuse, leisure), aires (pilier, îlot, attraction, wall), traits (amenity, power, boundary, level seul) ; option `autres` | 3/12 |
| `niveaux` | tranchées, voie de niveau -1 (`PROF_AFF`), structures `man_made=structure` lues et dessinées ; rien sans objet OSM | #68 |
| `remise` | sol intérieur des remises (`voiesHorsCircuit`, `b.fl`) : bâtiment sur la voie de garage ou une voie décorative = dalle ; sans voie, voie hors bâtiment, rail mobile sur structure = aucun sol ; option `remise` ; `CAPTURE=<png>` | 1/12 |
| `trains-game` | noms et couleurs des trains : sans GAME, SITE inchangé ; `GAME.site.trains` prioritaire (option `jeu`), `SITE_BASE` garde l'origine, GAME repris de SITE = aucun changement |
| `bois` | gabarit réel de la voie en bois (propriétaire 1/12) : rails à 1 m, lit 1,4 m, travée 3 m mesurés sur `strip()` ; l'acier garde le sien |
| `structures` | ordre vertical des structures selon le niveau de la voie dessous, circuit ou hors circuit (`yardLv`, options `structureGarage`, `yardLv` ; `niveauVoieSous`, `strAbove`) et acier dessiné en poutrelles IPN ; `CAPTURE=<png>` pour une vue | |
| `rangs` | ordre vertical commun (options `rangs`, `rangsSansTags`) : tronçons de niveau 2 après ceux de niveau 1 malgré un profil plus bas, allée layer 2 sur la voie de niveau 1 dans la liste triée, canal layer 1 sous une allée layer 2, voies voisines selon `OSM.othersLv` ; sans niveau : tri par hauteur seule, voies voisines à leur place d'avant ; `CAPTURE=<jpg>` | 1/12 |
| `tour` | un tour complet (gare, lift, bloc, zone finale, retour) sans erreur de page : assis, inversé + passerelle, pont, gare / tranchée / structures | |
| `evacuation` | évacuation devant une barrière de file fermée (osmrides#73) : deux évacués partis collés, celui qui suit plus rapide : il ne traverse ni ne double celui qui le précède, écart `QD` en marche, arrêtés à `QPW` au moins | #73 |
| `reserve` | premier arrivé, premier servi : réserve de la zone d'attente pleine (`resFree() < 0`), place de portillon libre : l'arrivant de la file attend, il ne passe jamais devant ceux de la réserve (`jumpQ`, `passQ` de Goudurix) | — |
| `passerelle-rail` | passerelle de service d'un rail mobile (`yard.catwalks`) : pont à deux rails, `both` sur le rail du chariot = 2 passerelles qui suivent le chariot du même décalage que le rail (`railShift` = `railsEd().d`), `left` / `right` côtés opposés, `none` / absent rien, rail du circuit escamotable suit `raC()`, aiguillage `railsS` : tronçon en S et tronçon droit ; `CAPTURE=<fichier.jpg>` : deux images (rail en deux positions) | — |
| `fiche-site` | fiche d'import déduite de la relation `type=site` (`deduceSpec`, extrait synthétique, sans navigateur) : circuit depuis la gare, bâtiment de gare, file / sortie / escalier, zone, réponses prioritaires, refus (plusieurs relations, circuit ouvert, aucune) | #54 |
| `fiche-files` | files de la fiche déduite : principale, branches, accès alternatif, sorties multiples, escalier terminal, tronçon hors relation qui relie la file, questions et avertissements (`deduceQueues`, sans navigateur) | #54 |
| `fiche-garage` | garage et aiguillage de la fiche déduite (`deduceYard`) : aiguillage coulissant, pont transbordeur à deux rails et à rail unique, aiguillage rotatif à nœud à trois branches, tronçon mobile ambigu (question à choix), lecture par `build` | #54, #65 |
| `decor-image` | décors images `GAME.decors` (option `decors` : SVG en `data:`) : image à sa place, à l'échelle, tournée, `h` absent = proportions ; ombre de la silhouette (coins transparents, centre opaque) étirée vers (`SHX`, `SHZ`) sur `haut`, opacité 0,3 × `dry`, aucune au sol ; ombres avant la voie ; rang égal : trié avec la voie par la hauteur ; rang 1 au-dessus de la voie de rang 0 ; sans décor rien ; `CAPTURE=<jpg>` | 03/12 |
| `aiguillage-rails` | aiguillage coulissant (osmrides#72) : sans `yard.rails`, groupe unique inchangé et défaisable ; deux groupes : S seul déplacé, circuit passant tant que le tronçon droit est en ligne, S refusé sur la voie tant que le tronçon droit est en ligne, train retenu en gare quand aucun rail n'est en ligne, tronçon droit bloqué tant que le S est en ligne | |

Chaque test a été vérifié sur un défaut réel : moteur d'avant le correctif (`git revert --no-commit` de c554d7b, abc21dc, f1ed74a dans un worktree) ou défaut introduit à la main dans une copie du moteur ; il échoue alors, sans sortie de captures. Un test pour une option du constructeur ne dépend d'aucune attraction : il tourne en 1 à 5 s (le dessin coûte 8 ms l'image, donc quelques images seulement : un rendu tous les 2 à 5 pas).

Non couvert : groupes de rails mobiles de l'éditeur (`editor-test.js`, serveur nécessaire : inchangé) ; sauvegarde, interface mobile et parcours des visiteurs (tests des parcs, ci-dessous).

## Commandes

- `node tools/batterie.js` : tous les micro-tests (10 s environ). `--seulement=<nom>` : un seul (nom contenant la valeur). Variable `MOTEUR=<dossier engine/, chemin absolu>` : essayer un autre moteur (version publiée, worktree d'avant un correctif).
- `node tools/batterie.js --parcs=<dépôt de jeu> [--attractions=hourra,zeus]` : ajoute `check.js`, `save.js`, `mobile.js` de chaque attraction (défaut : zeus, hourra, oziris, goudurix), une après l'autre, avec le moteur local. **Piège** : `jeu.html` des parcs n'accepte le moteur local que sous la forme d'un chemin relatif commençant par `../` (`a-z 0-9 _ . / -` seulement) ; tout autre forme (chemin absolu…) retombe en silence sur le moteur publié. La batterie calcule le chemin relatif elle-même et vérifie dans le navigateur que `moteur.js` vient de ce dépôt avant de lancer le moindre test des parcs (échec sinon).
- Réservées à l'adoption ou à la publication d'une version, une seule fois (`AGENTS.md`).

## Limites

- `banc.html` copie le squelette DOM de `jeu.html` des jeux : un identifiant ajouté à l'interface du moteur doit y être ajouté (l'oubli se voit à une erreur de page à l'ouverture).
- Le site fabriqué n'a ni parc, ni plan, ni catalogue : la sauvegarde (`cleSauvegarde`) et les lieux ne sont pas testés ici.
