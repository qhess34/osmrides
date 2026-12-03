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
- `area:highway` non piéton, `playground`, `building:part` : importés (règle : `decor.md`, « Aires au sol »). **`make_site.py` doit faire la même chose** (voir le diff de `editor/import-osm.js` : `KEYS` + `building:part`, `playground`, `attraction`, `power`, `bridge:support`, `place`, `boundary`, `wall`, `level` (dans cet ordre, à la suite de `railway`) ; plus de retrait de `landuse=commercial` ; `demolished:building` : objet écarté en tête de `add` ; `add` : kind `area:highway=<v>` si polygone fermé non piéton ; `t` transporté pour `area:highway=`).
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

## Fiche d'import déduite d'OSM (à venir, #54)

Ce qui se déduit d'une relation `type=site` (décisions du 23/11, #54) : `track_ways` (membres `roller_coaster=track`), `start_way` (tronçon `station`), `polys.station` (bâtiment qui contient la gare), `paths` / `queue_paths` (chemins `oneway=yes` membres, file finissant sur `entrance=main`, sortie partant de `entrance=exit`), `origin` et `bbox` (emprise + marge). Ce que l'utilisateur confirme dans l'éditeur : profil (tant que `ele` manque), repères forcés, zones `keep`, figures, physique, clés `skip`. La fiche gardera ces réponses ; elle reste dans le dépôt de jeu (`tools/specs/<el>.json`).
