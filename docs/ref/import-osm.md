# Import OSM d'un élément (éditeur, réimport sélectif)

Quand la lire : (ré)import des données OSM d'une attraction (`lieux/<type>/<lieu>/<el>.data.js`), fiche d'import `tools/specs/<el>.json` du dépôt de jeu, bouton « Réimporter depuis OSM » de l'éditeur. Issues osmrides#54 (création depuis OSM) et #57 point 7 (réimport sélectif). Format des données lues par le moteur : `fichiers.md`, `decor.md` (« Tags OSM transportés »), `voie.md`.

## Ce que fait `tools/make_site.py` (dépôt de jeu, référence)

- Entrées : un extrait OSM (`.osm` XML de l'API 0.6, zone du parc) et la fiche `tools/specs/<el>.json`.
- Fiche : `origin` (point 0, 0), `bbox` (zone gardée, m), `track_ways` + `start_way` (circuit fermé assemblé), `profile`, `level`, `flat`, `keep`, `smooth`, `cp_step`, `inversions`, `tags` (repères forcés, `null` retire), `roles`, `osm_brakes`, `tunnels_extra`, `tunnels_ignore`, `ele_ground`, `ele_keep`, `paths` / `queue_paths` (chemins de file et autres, un tronçon ou une liste), `polys` (gare, garage…), `drop_ways`, `skip` (clés non écrites), `phys`, `base` (ancien mode « décor seul »). Les clés `note*` sont des commentaires.
- Sortie : `const OSM={…}` : `cps`, `widths`, `stairs`, `doors`, `barriers`, `tunnels`, `inversions`, `feats`, `others`, `paths`, `polys`, `trees`, `pois`, `deco`, `src`, `ctl`, `elements`, `stations`, `ele`, `attrs` (traçabilité : `id` / `v` de chaque objet).

## Portage JavaScript : `editor/import-osm.js`

- Module sans dépendance, chargé par le serveur de l'éditeur (Node), par les tests et par la page de l'éditeur (`window.ImportOSM`, plan de téléchargement). Aucun nom ni coordonnée de lieu : tout vient de la fiche.
- **Même sortie que `make_site.py`, octet pour octet** (vérifié sur le même extrait : Zeus, OzIris, Goudurix ; `tools/import-osm-test.js`) : arrondis et `repr` des flottants de Python, entiers Python gardés entiers, `sum` compensée, `hypot` correctement arrondi. Seule la première ligne (commentaire) diffère.
- **En plus** : `f.t` (tags transportés : bâtiments, `man_made=tunnel|excavation|structure`, tout objet à `layer` / `level` ; liste des clés : `decor.md`) et `OSM.levels` (tronçons du circuit à `layer`, sinon `level`, non nul ; s du moteur). `OSM.othersLv` (1/12 : niveau des voies voisines `OSM.others`, même ordre, `null` sans niveau, absent si aucune n'en a ; diff : « Niveaux des voies voisines : — → 1, — ») ; `OSM.yardLv` (niveau des voies hors circuit, `voie.md`, non comparé à `make_site.py` comme `f.t` et `levels` ; diff : « Niveau des voies de garage : — → 2 »). `--sans-nouveaux` (ligne de commande) les retire pour comparer avec `make_site.py`.
- Erreurs qui arrêtaient `make_site.py` (circuit ouvert, tronçon supprimé, chemin de la fiche absent) : **avertissement**, la partie concernée du fichier actuel est gardée (ex. Trace du Hourra, tronçon de gare supprimé dans OSM).
- Mode `base` de la fiche : non repris (plus utilisé).
- Ligne de commande : `node tools/import-osm.js <extrait.osm|.json>[,…] <fiche.json> <sortie.data.js> [--actuel=…] [--cats=…] [--sans-nouveaux] [--log]`.

## Téléchargement : navigateur, puis serveur local

- Le serveur de l'éditeur (Docker du propriétaire) n'a pas de DNS : **le navigateur** télécharge (l'API OSM répond avec CORS) puis envoie les objets au serveur local, qui calcule, montre l'aperçu et écrit. Pas d'Overpass.
- Zone : `bbox` de la fiche + 60 m (ESTIMÉ), ou `osm_bbox` `[ouest, sud, est, nord]` en degrés si la fiche le donne ; découpée en tuiles de 0,01° au plus (`/api/0.6/map.json`).
- Compléments (`needed`) : tronçon de la fiche absent → `/way/<id>/full.json` ; multipolygone coupé par la zone → `/relation/<id>/full.json` (règle le cas OzIris, relation 8427077). Les extraits sont fusionnés et triés par id comme un extrait unique.
- Serveur OSM : `api` de `editor/osm.local.json` (même configuration que l'envoi vers OSM), sinon `https://api.openstreetmap.org`.

## Réimport sélectif

Catégories (cases à cocher, toutes cochées par défaut) : circuit et tronçons (`cps`, `tunnels`, `inversions`, `elements`, `stations`, `ele`, `levels`, `yardLv`, `others`, `othersLv`, `deco`) ; bâtiments et toits (`building*`, `polys`, `ctl`) ; chemins (`highway*`, `paths`, `stairs`, `widths`, `doors`, `barriers`) ; eau (`natural=water`, `waterway`, `water`) ; structures (`man_made*`, `railway*`) ; sol, végétation et autres (reste des `feats`, `trees`, `pois`) ; attributs de traçabilité (`attrs` seuls). Les étiquettes `f.t` d'un objet suivent **la catégorie de l'objet** (structure → « Structures », bâtiment → « Bâtiments et toits »…) : cocher une catégorie applique tous les changements de ses objets, étiquettes comprises. `src` suit la catégorie de chaque partie.

- Une catégorie non cochée reste **au caractère près** celle du fichier actuel (objets gardés, ordre gardé) ; cochée, ses objets sont remplacés, ajoutés ou retirés (identité : `id` + `k` + rang). Tout coché (et circuit relu) : exactement la sortie de l'import.
- Aperçu avant écriture : écarts par catégorie, **une ligne par objet** : `~ Structure en acier w1585408094 : layer : — → 1, level : 1 → —, version 1 → 2` (nature d'après `k` et `material`, id OSM, puis étiquettes `clé : ancienne → nouvelle`, « tracé modifié : 5 → 8 points » ou « déplacé de 0,3 m au plus », version en complément ; `+` ajouté, `-` retiré, `~` modifié ; aucun JSON brut), nombre d'objets, avertissements. Même texte avec `--log` de `tools/import-osm.js`.
- Écriture : seulement `lieux/<type>/<lieu>/<el>.data.js`, sur le bouton « Écrire », après l'aperçu ; puis l'éditeur recharge le jeu (le moteur charge-t-il ?) et affiche les nombres d'objets.

## Régénérer une attraction complètement (sans fichier OSM à fournir)

`tools/make_site.py` demande en premier argument un extrait `.osm` : **ce fichier n'est pas dans le dépôt** ; il se télécharge. Trois façons de tout régénérer, de la plus simple à la plus manuelle. Dans les trois cas, la **fiche** de l'attraction (`tools/specs/<attraction>.json` du dépôt de jeu : ways du circuit, relation de site, repères) est la seule donnée à tenir à jour à la main ; la sortie est `lieux/<type>/<lieu>/<attraction>.data.js`, régénéré en entier et jamais édité à la main.

1. **Dans l'éditeur (recommandé, aucun fichier)** : ouvrir l'attraction, « Réimporter depuis OSM », « Télécharger depuis OSM » (le navigateur télécharge la zone de l'attraction), cocher **toutes** les catégories, lire l'aperçu des écarts, « Écrire ». Puis relire `git diff` et committer.
2. **En ligne de commande avec l'extrait téléchargé** (même calcul que l'éditeur) :
   ```sh
   # 1) extrait du lieu : bbox = « extrait du parc » de docs/PILOTAGE.md du dépôt de jeu (ouest,sud,est,nord)
   curl -s -o extrait.osm "https://api.openstreetmap.org/api/0.6/map?bbox=<ouest>,<sud>,<est>,<nord>"
   # 2) régénération complète (toutes les catégories ; --actuel= pour comparer avec le fichier en place)
   node tools/import-osm.js extrait.osm tools/specs/<attraction>.json lieux/<type>/<lieu>/<attraction>.data.js --actuel=lieux/<type>/<lieu>/<attraction>.data.js
   ```
   L'API `/map` refuse une zone trop grande (limite de nœuds) : découper la bbox et passer plusieurs extraits séparés par des virgules (`a.osm,b.osm`). Le script est dans `osmrides/tools/`, la fiche et la sortie dans le dépôt de jeu. Les sessions cloud joignent `api.openstreetmap.org` ; **Overpass n'est pas utilisé**.
3. **Avec `make_site.py` (référence, Python)** : même extrait `.osm` qu'au point 2, puis `python3 tools/make_site.py extrait.osm tools/specs/<attraction>.json lieux/<type>/<lieu>/<attraction>.data.js [apercu.png]` (sortie identique à l'outil JS, hors `f.t` et `OSM.levels`).

Après régénération : lancer `check.js`, `save.js` et `mobile.js` de l'attraction avec le moteur voulu. **Un moteur local se donne par un chemin relatif qui commence par `../`** (`MOTEUR=../osmrides/engine/`) : un chemin absolu retombe en silence sur le moteur publié. Données qui cassent un test : branche à part, pas `main` (règle de `docs/PILOTAGE.md` d'`osmrides_parks`).

## Fiche d'import déduite d'OSM (#54, première tranche : noyau et ligne de commande)

`I.deduceSpec(extrait, { rel })` (`editor/import-osm.js`) lit la relation `type=site` (une seule avec des tronçons `roller_coaster=track`, sinon `rel` obligatoire) et rend `{ spec, site, notes, todo }` ; `spec` a la forme de `tools/specs/<el>.json` et passe tel quel à `build`. L'extrait doit contenir la relation et ses membres (`/relation/<id>/full.json`, plus la zone pour le décor).
- Déduit : `track_ways` + `start_way` (tronçon `roller_coaster:track=station`, le premier de la relation ; circuit = plus long cycle de tronçons membres qui revient au départ du tronçon de gare, dans le sens de celui-ci ; les autres membres `roller_coaster=track` restent hors fiche : voies décoratives ou de garage par les règles génériques) ; `polys.station` (plus petit bâtiment fermé qui contient le milieu du tronçon de gare) ; `paths` : chaîne de chemins `oneway=yes` membres touchant `entrance=main` = `queue` (et `queue_paths`), touchant `entrance=exit` = `exit`, autres = `path`, `path2`…, escaliers = `stair`… ; `origin` (centre de l'emprise du circuit) ; `bbox` (emprise du circuit, des chemins et de la gare + 80 m, ESTIMÉ). Tronçon de gare multiple, absence de bâtiment, de file ou de sortie : ligne `todo`.
- Profil (`profileFromEle`, `editor/import-osm.js`) : lu sur `ele` des nœuds du circuit (à défaut `height`, au-dessus du sol), sans autre source (les figures `roller_coaster:element` ne sont pas importées : le propriétaire règle pitch / roll / hauteurs nœud par nœud dans l'éditeur). Format de `GAME.profile` / `OSM.cps` (`voie.md`) : `profile = [[s, h], …]`, `s` = abscisse sur le circuit depuis le début du tronçon de gare, `h` relative à la gare (médiane des valeurs des nœuds du tronçon de gare ; `level` 0, `flat` = `[0, longueur]`) ; un point par nœud relevé (espacés d'au moins 0,5 m), départ et fermeture ajoutés. Nœuds sans valeur : interpolés, ESTIMÉ, abscisses signalées (`todo`) ; layer < 0 : profondeur non inventée, signalée. Aucune valeur sur la gare (pas de référence), ou toutes égales à celle de la gare : profil plat « à confirmer » comme sans `ele`, rien d'inventé.
- Laissé à l'utilisateur (`todo`) : profil plat de niveau 0 tant que les nœuds de voie n'ont pas `ele` (`profile`, `level`, `flat`), repères forcés (`tags`, `roles`), zones `keep`, figures (`inversions`), physique, clés `skip`. `I.withAnswers(spec, réponses)` : la fiche partielle de l'utilisateur l'emporte (`polys`, `paths`, `tags`, `phys` complétés clé par clé). La fiche finale reste dans le dépôt de jeu (`tools/specs/<el>.json`).
- Ligne de commande : `node tools/import-osm.js <extrait>[,…] <sortie.data.js> --site[=<id relation>] [--reponses=<fiche partielle.json>] [--ecrire-fiche=<fiche.json>] [--actuel=…] [--cats=…]` ; l'aperçu avant / après est celui du réimport (`--actuel`). Pour une attraction existante, passer `origin` (et `bbox`) dans `--reponses`, sinon le fichier est recentré (tous les objets « déplacés »).
- Essai : Zeus (relation 6267961) : mêmes 18 tronçons de circuit que la fiche écrite à la main, même nombre de points de contrôle (359) ; `bbox`, `origin` et décor diffèrent (zone plus petite, origine recentrée). Micro-test : `node tools/batterie.js --seulement=fiche-site`.
- Reste (tranches suivantes) : bouton de l'éditeur (téléchargement de la relation puis de la zone, questions de confirmation, enregistrement de la fiche), `queue_paths` des files secondaires, garage et aiguillage (`paths.garage`, `switch`) déduits des tronçons `maintenance` / `moving` hors circuit, figures depuis `roller_coaster:element`, création de bout en bout.

## Éléments OSM écartés à l'import (diagnostic du 3/12)

Même règle que `tools/make_site.py` (vérifiée sur un extrait récent de Zeus). Écartés : hors `bbox` de la fiche ; clés absentes de la liste `building highway natural landuse leisure water waterway barrier amenity tourism man_made railway` (donc `building:part` : 72 contours dans la zone de Zeus, `historic`, `shop`, `power`…) ; `landuse=commercial` ; `area:highway` autre que piéton ; `roller_coaster=*` (voie, pas décor) ; `drop_ways` ; nœuds autres que entrées, barrières, arbres, points nommés ; relations autres que `multipolygon`. **Salle de contrôle** : `OSM.ctl` ne retient qu'un bâtiment dont le **nom** contient « salle de contrôle » ou « control room » (way 148159968 : lu, `OSM.ctl` et `feats` ; avant la correction du nom du 20/11, « contôle » ne correspondait pas) ; l'éditeur (`GAME.controlRooms`) l'emporte sur `OSM.ctl`. `building:part` est le seul défaut probable : à traiter avec le moteur (hauteur `min_height`), pas ici.
