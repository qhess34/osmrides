# Le domaine skiable (note de conception, lot 5, étape 8 du lieu complet)

Quand la lire : lot 5 de `docs/ROADMAP.md`, étape 8 de `docs/ref/lieu-complet.md`, suivi osmrides#74 ; études antérieures #48, #49 et `docs/vars-notes.md` (Vars Les Claux, Escondus V15). Note du 17/12 ; **S1 (import) faite le 17/12** (§7), le reste n'est pas codé ; les 6 questions du §6 sont validées par le propriétaire (« oui aux 6 questions », 17/12). Chiffres marqués ESTIMÉ : calculés, pas mesurés. Le dépôt `osmrides_skiresort` n'était pas lisible depuis cette session : son état n'est pas repris ici.

## 1. Ce qu'est un domaine skiable pour OSMrides

Un **lieu** de type `domaine-skiable` (`lieux/domaine-skiable/<lieu>/`, rôle `station` dans `lieu.js`), dont les **éléments** sont les remontées ; les pistes relient les remontées entre elles.

| Objet OSM | Rôle dans le jeu |
|---|---|
| `landuse=winter_sports` (ou relation `site=piste`) | emprise du domaine (`bbox` de `lieu.js`) |
| way `aerialway=` chair_lift, gondola, mixed_lift, cable_car, drag_lift, platter, t-bar, magic_carpet… | une remontée = un élément ; `aerialway:capacity` (débit/h), `:occupancy` (places), `:duration`, `:detachable`, `oneway`, `name` |
| nœuds `aerialway=station` (`aerialway:access`), `aerialway=pylon` | gares aval / amont, pylônes ; `ele` s'il existe |
| way ou polygone `piste:type=downhill` + `piste:difficulty` (novice, easy, intermediate, advanced, expert, freeride), `piste:grooming` | pistes ; aussi `nordic`, `sled`, `snow_park` (dessinés, pas simulés au début) |
| `amenity=restaurant` ou `cafe`, `building`, `highway`, `natural`, forêts | décor et carte du domaine (déjà lus par l'import) |

**Ce que le moteur sait déjà faire** : page du lieu avec carte par niveaux, une attraction en plein détail dans un cadre, toutes les autres en régime ESTIMÉ (`engine/noyau/estime.js` : arrivées, file, abandons, départs, usures, pannes) ; heure, météo et argent communs ; sauvegarde et reprise du lieu ; rôle « Chef de station » déjà déclaré (`engine/noyau/role.js` : ouvertures, vitesse des remontées 75 / 100 / 125 %, sécurité, débit, maintenance ; objectifs sécurité, débit, passagers, abandons, satisfaction) ; voie et abscisse `s`, file à barrières, quai à portillons, commande par zones, éditeur WYSIWYG et renvoi vers OSM (D12) ; dessin par type d'objet OSM (`engine/noyau/types-osm.js`, `ATT_TYPES`, `VOIES_OSM`).

**Ce qui manque** : aucune ligne du dépôt ne lit `aerialway` ni `piste:*` ; pas de modèle de câble (sièges à pas fixe, une vitesse commune, débrayage en gare) ; pas de skieurs ni de flux entre remontées par les pistes ; pas de vent, neige, visibilité, avalanche ; pas d'état ouvert / fermé / damé d'une piste ; pas de relief (aucun `ele` sur les remontées de Vars).

## 2. Étapes livrables (la plus petite utile d'abord)

Chaque étape se vérifie sur un **domaine fictif** du banc (constructeur, aucune donnée de Vars dans `osmrides`), puis une fois sur Vars Les Claux dans `osmrides_skiresort`.

| # | Livrable | Essai en émulation (critère de sortie) |
|---|---|---|
| S1 | **FAIT 17/12 (§7)** **Import du domaine** : `tools/import-osm.js` lit remontées, gares, pylônes, pistes et emprise dans la carte du lieu (`plan.data.js`, champs `remontees`, `pistes`) et propose une fiche par remontée au catalogue (`lieux/index.js`) | micro-test Node sur un extrait OSM synthétique : 100 % des tags lus, rien d'inventé ; Vars : 50 remontées, 206 pistes, plan ≤ 1 Mo |
| S2 | **Carte du domaine** dans la page du lieu : remontées en trait fin avec gares, pistes colorées par difficulté (teintes sourdes, aucun pictogramme), nom au toucher | `lieu-perf.js --tel` sur le domaine fictif : ≥ 30 images/s, page ≤ 40 Mo |
| S3 | **Remontées en régime ESTIMÉ** : fiche tirée d'OSM (débit = `aerialway:capacity`, places, durée ; sinon ESTIMÉ par type et longueur, signalé) ; ouvrir, fermer, vitesse, réviser depuis la carte (rôle existant) | `role-test`, `lieu-test` étendus à un lieu `station` : passagers par heure = débit OSM × vitesse ± 5 % |
| S4 | **Une remontée en plein détail** : couche de type `engine/remontees/` (câble, sièges, débrayage, file, portillons, gares en zones aval / ligne / amont, arrêt d'urgence, vitesse) dans le cadre, réconciliée avec S3 | micro-test du banc `remontee-cable` (pas constant des sièges, aucun siège ne se chevauche, débit mesuré = places × vitesse / pas) ; écart détail / estimé ≤ 10 % ; Escondus V15 jouable |
| S5 | **Flux de skieurs ESTIMÉ** : un graphe gare amont → pistes → gare aval (rattachement par proximité, ESTIMÉ, corrigé dans l'éditeur) ; les arrivées d'une remontée = clientèle de la base + skieurs qui descendent ; une piste ou une remontée fermée reporte le flux | micro-test Node : aucun skieur créé ni perdu ; fermer une piste vide sa remontée aval en moins de 10 min de jeu |
| S6 | **Chef de station complet** : état des pistes (ouverte, fermée, damée), vent dans la météo commune (ralentir, arrêter), sécurité (fermeture préventive), maintenance et damage ; objectifs du rôle | `role-test` étendu ; essai téléphone émulé sur Vars (comme l'étape 7 du parc) |

Neige, enneigement et risque d'avalanche : après S6, seulement si le propriétaire le demande (états fournis par le joueur, jamais tirés comme une vérité).

## 3. Données et formats

- **Dossiers** : `lieux/domaine-skiable/<lieu>/lieu.js` (`role: 'station'`, `bbox`, `origines`, horaires = `opening_hours` OSM), `plan.data.js` (carte du domaine), `<remontee>.data.js` / `.js` / `.game.js` pour une remontée jouable en détail, comme une attraction.
- **Fiche d'import** d'une remontée : la relation ou le way `aerialway` (identifiant OSM), ses gares, son sens (ordre des nœuds si `oneway=yes`, sinon gare `access=entry`), et la liste des écarts (`oneway=no` d'Escondus, deux gares `entry` de Sibières) affichée, jamais corrigée en silence.
- **Dessin** : une table `AERIAL_TYPES` et une table `PISTES` (difficulté → teinte) à côté d'`ATT_TYPES` dans `types-osm.js` (un seul endroit) ; `piste:difficulty` : novice = vert, easy = bleu, intermediate = rouge, advanced et expert = noir (convention française), freeride = trait pointillé gris.
- **Rôle** : rien à changer dans `ROLE.LIEUX.station` pour S3 ; S6 ajoute l'action `pistes` (ouvrir, fermer, damer) et l'objectif « pistes ouvertes » (au moins N). Actions du chef : ouvertures de pistes et de remontées, vitesse des remontées, sécurité (arrêt par vent, fermeture d'accès), débit (cadence), maintenance (révision, damage).

## 4. Règles du propriétaire appliquées

- **Rien d'inventé** : seul ce qui est dans OSM est dessiné ; débit, vitesse, nombre de sièges, rattachement des pistes, flux de skieurs sont **ESTIMÉS**, signalés dans le code et dans la page.
- **Éditeur WYSIWYG** : rattachements piste / remontée, sens, zones des gares se règlent sur la carte, au clic, jamais par saisie.
- **Renvoi vers OSM** (D12) : `oneway`, `aerialway:access`, `aerialway:capacity`, `:occupancy`, `:duration`, `ele` des gares sont lus dans OSM et renvoyables à la demande.
- Commande par zones, jamais par siège ; aucun nom de station ni coordonnée dans `engine/` ou `editor/` : Vars vit dans `osmrides_skiresort`.

## 5. Risques et budgets

| Risque | Parade |
|---|---|
| Domaine 20 fois plus grand qu'un parc (≈ 10 × 11 km, OSM brut 22 Mo) | import simplifié à 2 m, plan ≤ 1 Mo (ESTIMÉ), une couche figée, rien hors écran ; budget page ≤ 40 Mo, total ≤ 100 Mo |
| 50 remontées, 200 pistes à l'écran sur téléphone | même dessin par niveaux que le parc ; ≥ 30 images/s à vérifier à S2 (émulation × 4), vrai téléphone non testé tant que le propriétaire ne l'essaie pas |
| Un siège par « train » : 100 à 300 véhicules par remontée | modèle de câble propre (une abscisse, sièges en décalage fixe), pas la physique des montagnes russes |
| Pas de relief dans OSM | sol plat et durée OSM jusqu'à des `ele` dans OSM (question 3) |
| Flux de skieurs faux (pistes mal rattachées) | rattachement visible et corrigible dans l'éditeur ; flux toujours marqué ESTIMÉ |

## 6. Questions au propriétaire

1. **Premier jalon = S1 à S3** (carte du domaine et remontées en régime estimé, sans remontée jouable en détail) ? Recommandation : **oui**.
2. **Couleurs des pistes** : convention française (vert, bleu, rouge, noir) en teintes sourdes, freeride en pointillé gris ? Recommandation : **oui**.
3. **Relief** : seulement les `ele` d'OSM (tu les ajoutes aux gares), sinon sol plat ; pas de modèle de terrain externe ? Recommandation : **oui**.
4. **Code du type remontée** générique dans `osmrides` (`engine/remontees/`), Vars dans `osmrides_skiresort` ? Recommandation : **oui**.
5. **Flux de skieurs** : rattachement piste → remontée déduit de la carte (ESTIMÉ) et corrigeable dans l'éditeur, sans exiger de relation OSM ? Recommandation : **oui**.
6. **Météo** : vent seulement d'abord (ralentir, arrêter) ; neige et avalanche plus tard ? Recommandation : **oui**.

## 7. S1 faite : l'import du domaine (17/12, branche `ski-s1-import`, pas de version)

**Commande** : `node tools/import-osm.js --domaine <extrait.osm|.json>[,…] lieux/domaine-skiable/<lieu> [--origine=lat,lon] [--tolerance=2] [--max=octets] [--nom=texte]` (sans réseau ; l'éditeur et les tests appellent `ImportOSM.domaine(extrait, fiche)` de `editor/import-osm.js`). Écrit `plan.data.js` et `domaine.fiche.json` dans le dossier du lieu ; relit la fiche existante (origine, tolérance, nom). Téléchargement : mêmes tuiles `/api/0.6/map.json` que `plan()` (tronçons de relations hors zone : pas encore complétés, signalés « absent(s) de l'extrait »).

**`plan.data.js`** : `const PARK={…}`, lisible par la page du lieu SANS le moteur (mêmes couches que le plan des parcs : `forest lawn plaza water rock bld` = objets de polygones, `paths roads steps` = polylignes plates ; `CARTE.planVers` les lit déjà) plus : `origin [lat, lon]`, `emprise`, `remontees`, `pistes`, `pois`, `divers`. Mètres depuis `origin`, x est, z sud, polylignes plates `[x0, z0, x1, z1, …]`, précision 0,1 m.

| Clé | Contenu |
|---|---|
| `emprise[]` | `{id, nom, site, bbox [x0,z0,x1,z1], l (anneaux), o}` : `landuse=winter_sports` (polygone ou multipolygone) et relation `site=piste` (boîte des tronçons membres) |
| `remontees[]` | `{id 'w…', nom, t (valeur `aerialway`), cat (catégorie, `types-osm.js` `AERIAL_TYPES`), l (tracé, jamais simplifié), cap (`aerialway:capacity`, personnes/h), pl (`:occupancy`), dur (`:duration`, minutes), deb (`:detachable` 1/0), oneway (texte OSM), sens (1 = ordre des nœuds = montée ; -1 inverse ; 0 inconnu), g[] gares, py[] pylônes, long (m, calculée), o (tous les autres tags)}` ; champ absent = absent d'OSM, jamais rempli |
| `g[]` | `{id 'n…', x, z, nom, acc (`aerialway:access`), ele, i (rang du point sur `l`), prox (1 = rattachée par proximité), o}` |
| `py[]` | `[x, z, ele]` ou `[x, z, ele, autres tags, 1 si proximité]` |
| `pistes[]` | `{id 'w…' ou 'r…', nom, type (`piste:type`), diff (`piste:difficulty` telle quelle), grooming, poly (1 = polygone `area=yes`), l (liste de polylignes ou d'anneaux), ref (tronçons étiquetés d'une relation), o}` |
| `pois[]` | `[x, z, 'clé=valeur', nom, ele, id, autres tags]` : nœuds étiquetés (restaurant, sommet…) et gares / pylônes sans remontée à moins de 25 / 10 m (ESTIMÉ) |
| `divers[]` | `{id, t, nom, l}` : tout objet étiqueté qui n'a pas de couche (rien n'est écarté) |

**Table** (`engine/noyau/types-osm.js`, à côté d'`ATT_TYPES`, aucune forme dessinée : S2) : `AERIAL_TYPES` (valeur `aerialway` → catégorie `siege mixte cabine funiculaire perche corde tapis tyrolienne marchandises`, sinon `autre`) et `PISTES` (difficulté → teinte sourde : novice vert, easy bleu, intermediate rouge, advanced et expert noir, freeride gris pointillé, `inconnue` gris plein). `piste:difficulty` absente ou inconnue = gris neutre + écart, jamais devinée. Dossier de lieu `domaine-skiable` (le plan de S1 disait `station` : c'est la clé du rôle, `ROLE.LIEUX.station`, qui reste dans `lieu.js`).

**`domaine.fiche.json`** (fiche d'import) : `origine`, `tolerance`, `taille_octets`, `max_octets`, `remontees[]` (id, nom, type, catégorie, longueur, débit, places, durée, débrayable, `sens {valeur, source: oneway | gare}`, nombre de gares et de pylônes, dénivelé des gares si les deux ont `ele`, `manque` = tags absents d'OSM que S3 estimera), `pistes` (total, par difficulté), `emprise`, `elements` (une fiche proposée par remontée pour `lieux/index.js` : id, nom, rel) et `origines` (position en degrés), `bilan`, `ecartes`, `ecarts` (liste lue par le propriétaire, jamais corrigée en silence : `oneway=no`, deux gares `entry`, tag numérique illisible, type inconnu, piste sans difficulté, tronçon absent de l'extrait, gare sans remontée).

**Ni perte ni doublon** : chaque objet étiqueté (chemin, relation, nœud) tombe dans une seule catégorie ; `bilan` : entrées = sorties. Les tronçons sans étiquette des relations (piste, multipolygone) sont repris dans leur relation. **Seul `demolished:building` est écarté** (listé dans `ecartes`).

**Précision et taille** : coordonnées à 0,1 m ; pistes et décor simplifiés (Douglas-Peucker) avec un écart maximal à l'original de `tolerance` (2 m, relevée par paliers 3, 5, 8, 12 m tant que le plan dépasse 1 Mo, et dit) ; remontées, gares et pylônes jamais simplifiés. Mesures : domaine fictif de test 32 Ko ; domaine fictif de la taille de Vars (50 remontées, 206 pistes de 300 à 600 sommets en marche aléatoire, 2000 forêts, 2500 bâtiments) 0,92 Mo à 8 m de tolérance (cas défavorable : des tracés réels sont plus lisses) ; essai réel sur une emprise de 6 x 4 km autour de Vars Les Claux : 20 remontées, 94 pistes, 380 Ko à 2 m. Le total « 50 remontées, 206 pistes » de Vars reste à vérifier sur l'extrait complet (non fait).

**Essai** : `node tools/banc/domaine-import.test.js` (`docs/ref/banc.md`, domaine fictif `tools/banc/domaine-fictif.js`). **Non fait** : dessin (S2), complétion des relations coupées par la zone, bouton de l'éditeur, interprétation de `ele` en relief.
