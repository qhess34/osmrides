# Décor OSM, escaliers, bâtiments survolés, toits

Quand la lire : zones piétonnes, chemins couverts, passerelles, escaliers, paliers, rochers, bâtiment survolé par la voie, toits effaçables.

Fiche de référence (extraite d'`AGENTS.md`, 21/11). Une règle n'est écrite qu'ici ; ailleurs on renvoie.

## Décor OSM (`tools/make_site.py`)

Décor OSM (`tools/make_site.py`) : zones piétonnes (`highway=pedestrian` + `area=yes`, `area:highway` piéton seulement (`footway`, `pedestrian`, `path`, `steps`, `living_street`, `cycleway`) ; les autres valeurs : aires au sol, section « Aires au sol » ci-dessous, `place=square`, multipolygones assemblés avec leurs trous) → surfaces praticables partout (rendu sable, `tools/offpath.js`)

- chemins à l'intérieur → `f.in` (non dessinés)
- chemins couverts (`tunnel`, `covered`, `indoor`, `layer<0`) → `f.cv` : le bâtiment qui les couvre s'efface au zoom et ils sont redessinés dessous, les visiteurs y passent sous la voie
- entrées / sorties (`entrance=*`) → `OSM.doors`
- passerelles (`bridge=*`) → `f.br` (`f.w` = width ; dessinées au-dessus de la voie qu'elles franchissent, visiteurs dessus ; escaliers ajoutés à leurs bouts par le moteur seulement si OSM n'en a aucun à moins de 5 m de chemin, `engine/queue.js` `STAIRS`)
- escaliers (`highway=steps`) → `OSM.stairs` (`{p, up, w}` : marches, garde-corps, visiteurs ralentis ; **largeur du chemin dessiné qu'ils prolongent** (file, passerelle), sinon width OSM, sinon 2 m (sortie), sans chevauchement, allées coupées dessus ; escalier parallèle à la gare près d'une porte et dans son emprise : **en applique** hors de la gare, palier jusqu'au mur, `LANDS` ; **palier rectangulaire au HAUT de chaque escalier** (lot 6), de sa largeur, aligné sur lui, aucun en bas : haut = sens OSM `incline` (`o.up`), sinon l'extrémité dans la gare / près d'une porte, puis au bout d'une passerelle (`o.top`, `engine/queue.js` `stairTops`) ; sommet sur le quai : le quai sert de palier ; sens inconnu : pas de palier ; allée coupée sous le palier, `LANDC`, `LANDG` ; un bout d'allée de moins de 2 m n'est écarté que s'il tient entièrement sous le palier : le chemin OSM porte → escalier, même court, reste dessiné, 3/12)
- rochers (`natural=rock|stone`) : massif en relief, voie en tunnel dessous (tunnel prolongé jusqu'aux bords du rocher, portails sombres), voie sans tunnel par-dessus (poteaux), file en tunnel dessous, s'efface au zoom / toits retirés
- jonctions continues (couloir couvert et escalier au sol et à la bordure du chemin extérieur, bordures masquées dans les zones piétonnes)
- barrières de file : **posées à la main dans l'éditeur, jamais calculées ni lues dans OSM** (décision du propriétaire, issue #37, 20/11, `osmrides_parks/docs/OSM-GUIDE.md` §5 ; `barrier=*` reste importé dans `OSM.barriers`, ignoré par le moteur ; règles : `GAME.barriers` ci-dessous)
- **file déduite** (lot 5, issue #34) : `SITE.queue.ways` = chemins de file OSM (`OSM.paths`, sens de marche) → tronçons, boucles (plus long chemin) et raccourcis (plus court) déduits des nœuds communs et du sens, du début du premier chemin au nœud le plus proche de `entrance=main` (`deduceParts`, bilan `QS.auto`, nom de fourche repris de `queue.parts` si les pointes coïncident)
- `SITE.queue.parts` en repli (échec, ou `ways` absent ; les 4 attractions sont déduites depuis l'issue #37, Zeus avec son raccourci ouest OSM 937019288)
- rochers et autres multipolygones assemblés à partir de leurs tronçons
- spec `base` (décor seul, voie gardée ; plus utilisé depuis le réimport complet de Zeus, issue #33)
- spec `skip` (clés non exportées, tous modes)
- `tunnels_ignore` de la spec : tag tunnel OSM ignoré
- `paths` de la spec : un tronçon ou une liste de tronçons mis bout à bout.

## Aires au sol `area:highway=*` non piétonnes, éléments de jeu (propriétaire 3/12 : « rien d'écarté, améliore l'affichage »)

Règle unique. L'import (`editor/import-osm.js` `add`, `make_site.py` équivalent) ne retire plus ces objets : polygone fermé `area:highway=<valeur>` autre que piéton (`service`, `parking`…) → `f.k = 'area:highway=<valeur>'`, `f.t` avec `surface`, `layer`, `level` ; polygone fermé `playground=*` (ex. `tunnel_tube`) → `f.k = 'playground=<valeur>'`, `f.t` avec `material`, `level`, `layer` ; `building:part=*` → importé (`f.k = 'building:part=<valeur>'`, hauteur et toit en `f.t`). Catégorie de réimport : « Sol, végétation… ».

Dessin (`decor.js`, `LY.aire`, passe après les surfaces `asph`, sous voies, bâtiments et chemins) : aplat teinté par `surface` (`solOf`, `carte.js` : asphalt = texture `TEX.asph`, concrete, paving_stones / sett, gravel / compacted, sand, grass, dirt / ground, wood… teintes sourdes ; absente ou inconnue : gris neutre `#8e8f88` ESTIMÉ) ; `playground` : teinte de `material` par la table commune `ROOF_MAT` (`bamboo` ajouté), puis `surface`, liseré sombre. Ordre vertical : `layer` / `level` > 0 lu par `rangOf` comme les autres surfaces au sol (`UPS`, section « Ordre vertical commun »). **Non praticable** : aucun visiteur, aucune allée, aucun chemin fondu. `building:part` : conservé dans les données, **non dessiné** (le bâtiment parent l'est ; ne compte ni pour les toits ni pour le bâtiment survolé). Micro-test `aires`.

**Autres objets (propriétaire 3/12 : tout importer sauf `demolished:building`)** : `KEYS` contient aussi `attraction`, `power`, `bridge:support`, `place`, `boundary`, `wall`, `level` (dernier : objet à `level` seul, ex. Zeus w1353118258 = ligne ouverte de 15 nœuds `level=2`, membre de la relation du circuit, sans autre tag : trait gris neutre à son niveau) ; `landuse=commercial` n'est plus écarté. Rendu (`autre()`, `decor.js`), teintes sourdes ESTIMÉES : `landuse` / `leisure` / `natural` divers fermés → sol teinté sous les zones piétonnes (`LY.sol`), contour seul au-delà de 15 ha ; `bridge:support` (béton), `place=islet` (herbe), `attraction=*` (emprise), objet fermé sans clé connue (`wall=no`…) → aire grise `#8e8f8c` à liseré (`LY.aire`, après les eaux) ; `power`, `boundary`, `amenity`, `tourism`, ligne ouverte sans clé → trait discret (`LY.trait`) ; `water=*` → plan d'eau. Jamais praticables. `highway`, `railway`, rochers : dessinés ailleurs, non repris ici. `demolished:building` : seul objet écarté exprès. Hors `bbox` : non importé. Micro-test `autres`.

## Bâtiment survolé par la voie

Bâtiment survolé par la voie (issue #14, `engine/render.js` `ROOFB`, `drawBld`) : la voie passe au-dessus de toute son emprise plus haut que lui (hauteur OSM `height`, sinon `building:levels` × 3 m, `f.bh` de `tools/make_site.py` ; sinon 7 m ESTIMÉ, 4 m auvent, 12 m hôtel) → toit dessiné sous la voie, ses supports, les passerelles et les trains, ombres de la voie / des trains / des passerelles portées sur le toit, poteaux posés sur le toit (raccourcis : `roofH`)

- sinon ordre inchangé
- gare, toits effaçables (`SITE.fade`) et bâtiments sur chemin couvert exclus.

## Tags OSM transportés (`f.t`, issue #68)

Format d'import (à produire par `tools/make_site.py` des jeux) : chaque objet de `OSM.feats` peut porter `t`, table des tags OSM bruts **utiles au moteur**, valeurs telles qu'OSM les donne (chaînes) ; clés absentes = non transmises ; `t` absent = comportement d'avant. Exemple : `{"k":"building=yes","c":1,"p":[…],"id":"w148160405","v":11,"t":{"height":"8","min_height":"5","roof:shape":"gabled","roof:orientation":"along","roof:height":"2","roof:colour":"#ccb281"}}`.

- clés lues : `height`, `min_height`, `building:levels`, `roof:shape`, `roof:orientation`, `roof:height`, `roof:angle`, `roof:levels`, `roof:direction`, `roof:material`, `roof:colour` (bâtiments ; l'import de l'éditeur, `TKEYS`, les transporte, un jeu dont `make_site.py` est plus ancien doit être réimporté pour les trois dernières) ; `layer`, `level`, `material` (tous objets, dont `man_made=tunnel`, `man_made=excavation`, `man_made=structure`, plans d'eau, chemins). Lecture : `tagOf`, `numOf`, `lvOf`, `colOf` (`engine/noyau/carte.js`).
- objets à exporter avec `t` : bâtiments (`building=*`), `man_made=tunnel|excavation|structure`, et tout objet portant `layer` / `level`.
- `access` (tous objets : chemins et zones, `TKEYS` de l'import de l'éditeur ; **`tools/make_site.py` d'un jeu : ajouter `if 'access' in t: f['t'] = {**f.get('t', {}), 'access': t['access']}` avant `feats.append(f)`**, sinon réimporter par l'éditeur) : voir « Promenade et sortie des visiteurs ».
- zones `railway=platform` (quai de la gare, `quai.md`) : dans `OSM.feats` (`k`, `c`, `p`), `t` facultatif.
- les anciennes clés restent lues : `f.bh` (hauteur), `f.lv` (niveau < 0 d'un chemin).

## Promenade et sortie des visiteurs (propriétaire 03/12, osmrides#53 ; `engine/noyau/chemins.js`)

Aucune clé de `SITE` : `SITE.noStroll` et `SITE.exit.tails` n'existent plus (ignorés s'ils sont encore écrits).

- **Promenade** (`decor.js`, `promenadeOk`) : par défaut **autorisée partout où il y a un chemin** (`highway=footway` ouvert, hors gare et file). Un objet OSM tagué `access=private`, `access=no` ou `access=permissive` l'interdit : sur le chemin lui-même, ou sur un chemin dont le sommet du milieu est dans une zone (polygone fermé) ainsi taguée. Le propriétaire a dit « `access=private` / `permissive` : pas de promenade » ; appliqué **tel quel aux trois valeurs** (`permissive` signifie pourtant « toléré » dans OSM : à confirmer). Le chemin reste dessiné ; les chemins de `SITE.paths` (écrits à la main) se parcourent toujours. L'import de l'éditeur transporte `access` dans `f.t` (`TKEYS`).
- **Sortie** (`personnes.js`, `exitPath` ; `chemins.js`, `suiteSortie`) : après le dernier point de `SITE.exit.path` (porte `entrance=exit` et chemin qui la prolonge, écrit à la main), les visiteurs suivent les chemins OSM : graphe des `highway=footway|steps|path|pedestrian` ouverts (en ligne) et de `SITE.paths`, sommets à moins de 0,6 m fusionnés (un nœud OSM commun). Départ : le nœud de la fin du trajet s'il se prolonge par un chemin autre que le trajet de sortie lui-même (jamais remonté) ; sinon le nœud le plus proche à moins de **12 m** (raccord non cartographié dans OSM, ESTIMÉ) ; sinon le trajet s'arrête là. À chaque carrefour : une branche au hasard (jamais demi-tour), jusqu'à la fin du chemin, la sortie des limites de la carte ou **80 m** (ESTIMÉ) ; pas de suite sur un chemin `access` interdit. Les visiteurs restent sur les chemins (écart de 0,7 m comme avant), par les barrières ouvertes, sans se superposer.
- **Ce qu'OSM doit porter** : le chemin de la porte `entrance=exit` jusqu'à un chemin du réseau piéton (sinon raccord ESTIMÉ de 12 m au plus). Une zone piétonne (`highway=pedestrian` fermé) n'est pas un chemin : un trajet qui s'y arrête s'arrête.

## Sol des remises (voies hors circuit dans un bâtiment, propriétaire 1/12)

Un bâtiment OSM (hors gare, hors `building=roof`) dont l'emprise contient des points d'une voie hors circuit a une dalle sous les rails : c'est le fait que la voie soit DANS le bâtiment qui matérialise le sol (rails mobiles sur `man_made=structure` : inchangés ; voie hors bâtiment : pas de sol). Voies prises en compte : garage (`LANES`), voies décoratives `OSM.deco`, voisines `OSM.others` non confondues avec le garage ; le noyau les demande au type par le crochet `voiesHorsCircuit()` (listes de `[x, z]`, `voie-dessin.js`) et teste chaque bâtiment une fois à la construction (`hasOffLine`, `b.fl`). Dessin : `drawFloors`, passe « sol » après les structures, avant la voie ; visible quand le toit s'efface (le bâtiment devient effaçable, `b.yd`). Couleur : `floor:material` puis `surface` du bâtiment (table des matières des toits, `f.t`, clés transportées par l'import de l'éditeur ; jeu à réimporter), sinon béton gris `#8b8c88` ESTIMÉ.

## Toits lus dans OSM

Toit d'un bâtiment OSM : `roofGeom` (`engine/noyau/carte.js`, calculé une fois à la construction du calque : pans, arêtes) et `drawPans` (`decor.js`, pans éclairés selon leur normale et leur pente, lumière du nord-ouest ; faîtage, arêtiers et ruptures de pente en trait clair). Géométrie sur le rectangle d'emprise minimal du polygone, dessin découpé par le polygone. Clé absente : repli ci-dessous ; ce qui est ESTIMÉ ne sert qu'à l'ombrage.

| Clé | Valeurs prises en charge | Repli |
|---|---|---|
| `roof:shape` | `flat`, `skillion` (1 pan), `gabled` (2), `half-hipped` (4 : croupes à mi-hauteur), `hipped` (4), `pyramidal` (4), `gambrel` (4 : bas raide, haut doux), `mansard` (5 : pourtour raide, dessus presque plat), `saltbox` (2 inégaux, faîtage décalé de 0,33 × demi-largeur), `round` (voûte en 8 bandes), `dome` (48 facettes), `onion` (72), `cone` (12) ; tirets ou soulignés (`half_hipped`) | autre valeur (dont `quadruple_saltbox`, non prise en charge) : plat, jamais inventée ; clé absente : aucun toit calculé (dessin d'avant) |
| `roof:orientation` | `along` (faîtage dans le sens de la plus grande longueur), `across` | `along` (défaut OSM) |
| `roof:direction` | skillion seulement : sens de descente de la pente, degrés (0 = nord, horaire) ou `N`…`NNW` | perpendiculaire au faîtage |
| `roof:height` | m, hauteur du toit | sinon `roof:angle` (× la demi-largeur ; skillion : × la largeur ; dôme, cône : × le rayon) |
| `roof:angle` | degrés | sinon `roof:levels` × 2,5 m ESTIMÉ |
| `roof:levels` | nombre | sinon pente par défaut ESTIMÉE : 30° (skillion 15° ; dôme = demi-sphère ; oignon 1,4 × rayon ; cône 1,5 × rayon) |
| `roof:colour` | hex ou nom courant (valeur multiple : la première) | sinon `roof:material` |
| `roof:material` | `roof_tiles` / `tile` / `clay_tiles`, `concrete_tiles`, `metal` / `metal_sheet` / `tin` / `steel`, `zinc`, `aluminium`, `copper`, `slate`, `stone`, `concrete`, `eternit`, `glass`, `thatch` / `reed`, `grass` / `green`, `gravel`, `asphalt` / `tar_paper` / `roofing_felt`, `wood` / `wood_shingle`, `plastic` / `membrane` (teintes sourdes, `ROOF_MAT`) | couleur par défaut du bâtiment |
| `height`, `building:levels` (× 3 m), `f.bh`, `min_height` | hauteur du bâtiment (« Bâtiment survolé ») ; `min_height` lu (`b.mh`), sans effet en vue aérienne | hauteur ESTIMÉE par type |

Non pris en charge : `roof:ridge`, `roof:edge`, `quadruple_saltbox`, `roof:slope:direction`, `building:colour` (inchangé : non lu pour le toit). Test : `tools/banc/toits.test.js` (`banc.md`).

- gare : couleur `GAME.look.roof` > `roof:colour` OSM (`OSM.attrs` ou `f.t`) > `SITE.stationRoofCol` ; forme OSM > `SITE.draw.stationRoof` (ancien dessin d'un jeu, gardé seulement si OSM ne donne aucune `roof:shape`). Le toit est le polygone OSM tel quel (`quai.md`).
- jamais de toit hors d'un bâtiment ou abri OSM (`AGENTS.md`).

## Ordre vertical commun (propriétaire 27/11 et 1/12 : « layer sert juste à savoir les positions verticales »)

**Décision 03/12 (audit du wiki OSM, propriétaire : « tranche »)** : deux écarts assumés avec le wiki, qui sont des conventions du projet et ne se changent pas sans accord du propriétaire. (1) Le wiki dit que `layer` n'ordonne que les croisements et que `level` sert aux étages ; le moteur garde l'ordre global (`layer`, sinon `level` > 0, sinon 0) car il rend les superpositions de parc lisibles et reste neutre sans niveau. (2) Le wiki demande `layer` négatif pour un tunnel ; le moteur lit ce cas (`layer<0`, `tunnel`, `covered`) et garde en plus la convention « galerie » : tunnel (`yes` ou `true`) avec `layer` positif, hors bâtiment et hors rocher, dessiné en galerie ouverte.

Règle unique, pour tout objet OSM qui porte un niveau : rang = `layer`, sinon `level` (plus basse des valeurs multiples), sinon 0 (`lvOf`, `rangOf` : `engine/noyau/carte.js`) ; **un objet de rang plus élevé est dessiné au-dessus d'un objet de rang plus bas ; à rang égal, l'ordre d'avant** ; aucune hauteur n'est déduite du rang. Les niveaux négatifs gardent leur dessin propre (rang 0 : `PROF_AFF`, couloirs couverts, tranchées). Sans aucun niveau, le rendu est identique à avant (séquence de dessin comparée, micro-test `rangs`).

- liste triée de la voie (`items`, `parRang` : rang puis `h`) : tronçons du circuit (`OSM.levels`) et leurs trains (rang des tronçons recouverts), tunnels, passerelles de service, voies hors circuit (`OSM.yardLv`), structures au-dessus (`level`), passerelles `f.br` (`layer` de la passerelle ; visiteurs redessinés dessus si elle passe au-dessus de la voie par le rang ou par la hauteur), rochers (rang 0) ;
- voies voisines `OSM.others` (niveau `OSM.othersLv`, `import-osm.md`) : groupées par rang ; groupe de rang inférieur à un objet trié : dans la liste triée, sinon place d'avant (après la voie et les personnes du quai) ;
- lignes au sol de rang > 0 (allées, canaux, routes, haies) : retirées des passes au sol et redessinées après elles, rang par rang, sous la file et les personnes ; toute surface de rang > 0 (ligne ou zone) qui recouvre une voie ou une voie voisine de rang inférieur entre dans la liste triée (au-dessus de tout le rang inférieur, sous la voie de même rang), visiteurs redessinés sur une allée ;
- bâtiments : un bâtiment de rang inférieur à la voie qui le survole est dessiné sous elle (« Bâtiment survolé »), de rang supérieur au-dessus ; à rang égal, comparaison des hauteurs d'avant (`ROOFB`) ;
- calcul une fois à la construction (`UPS`, `OTHG`, `rangMinSous` du type), aucun coût de dessin notable.

Non couvert (choix laissé au propriétaire ou hors périmètre) : zones fermées de rang > 0 sans voie dessous (zone piétonne, pelouse, eau…) entre elles : passe d'avant, rang ignoré (OzIris r6263886 `layer=1` recouvrirait ses pelouses et bois) ; bâtiments contre allées et canaux (toits toujours dessinés après) ; escaliers (`OSM.stairs` sans niveau) ; voies `railway=narrow_gauge|miniature` des `feats` : non dessinées par le moteur.

## Tranchées et niveaux (`man_made=excavation`, issue #68)

Polygone fermé `man_made=excavation` (`LY.exc`, `drawExc`) : tranchée ouverte dans les surfaces au sol qu'elle perce (eau, pelouses, sable), dessinée après elles et sous la voie, les chemins, les passerelles et les couvertures (niveaux supérieurs) ; fond en béton (`material=concrete|cement`) sinon en terre, murs ombrés, chaperon clair. Niveau lu (`lvOf`) ; ordre de la voie : `voie.md` (« Ordre vertical »).

## Polygones `man_made=tunnel` (osmrides#68, #63)

Sans tunnel de voie recoupé, couverture par défaut = remblai enherbé (`ground`) ; galerie (`roof`) seulement si OSM l'indique (`layer` > 0 du polygone, ou tronçon de voie recoupé en `roof`). Matière de la galerie : `material` (sinon `tunnel:material`, transporté par `TKEYS`) lue dans la table commune `ROOF_MAT` (`matOf` : concrete, stone, brick, wood, metal / steel / iron, glass, plaster…), teinte sourde, texture béton seulement pour `concrete` ; absente ou inconnue : gris neutre `#77746c` ESTIMÉ. Code : `TLIST` (`voie-dessin.js`), `drawTunnel`.

## Structures (`man_made=structure`, issue #68)

Polygone fermé `man_made=structure` (`LY.str`, `drawStruct`) : dessiné tel qu'OSM le donne, fixe ; `material` steel|metal|iron : charpente de profilés IPN vue d'en haut (`drawIPN`, Path2D calculé une fois : poutres parallèles au grand axe du rectangle orienté d'aire minimale, entretoises, cadre de contour ; semelles claires côté lumière nord-ouest, âme sombre ; ajourée, sans fond : on voit le sol, la voie et les trains entre les profilés ; ombre portée légère ; écartement des poutres 2,4 m, des entretoises 4,8 m, semelle 0,28 m : ESTIMÉS), concrete : béton ; wood : platelage de lames (~0,25 m) et solives (~1,2 m) ESTIMÉS, dessiné après le sol propre au type (terre battue) et sous le rail ; sans `material` : gris neutre plat ; ordre vertical : le `level` de la structure (absent = 0) est comparé au niveau de la voie sur son emprise (`niveauVoieSous` du type montagnes-russes : voie échantillonnée tous les ~1 m, niveau `OSM.levels` dominant, sans niveau = 0, null si aucune voie ; les voies hors circuit sous l'emprise (garage, rails mobiles) comptent avec `OSM.yardLv`, voir `voie.md` : niveau retenu = le plus élevé) : voie de niveau > structure : structure SOUS le rail (avec le sol) ; sinon `level` > 0 au-dessus de la voie et des trains (`STRUCT_H`, rang de tri, convention de dessin), <= 0 sous (`strAbove`). Rails mobiles : inchangé, non traité. Usage : structures sous les rails mobiles (`docs/manoeuvres.md`). Le moteur ne calcule **aucun** dessin sous le rail mobile ni autour : dalle des voies de garage du pont droit, heurtoirs des voies de garage, carter du tambour de l'appareil rotatif, fosse, chemins de roulement et chariot n'existent que si OSM les décrit en `man_made=structure` (`material`, `level`) ; sans objet, rien. Restent dessinés : rail, rail tournant avec ses faces et supports, voies de garage. `SITE.yard.buffer` (2 m, ESTIMÉ) est une marge d'arrêt sans dessin ; `SITE.yard.slab` est toléré et ignoré.

**Plateforme** (`man_made=platform` fermé, propriétaire 3/12, OzIris w420016978) : plancher plein praticable, rangé dans `LY.str` (drapeau `pf`) : même ordre vertical que les structures (`strAbove`, `niveauVoieSous`), dessiné par `drawPlancher`. `material` steel|metal|iron : tôle / caillebotis galvanisé gris clair sourd (maille ~0,5 m, cadre) ; concrete : dalle de béton ; wood : platelage (`drawWood`) ; sans `material` : gris neutre plat (ESTIMÉ, teintes et maille aussi). `wall=no` : aucun mur. Sans objet OSM : rien. `railway=platform` (quais de gare) reste traité à part. Export : `t` avec `material`, `level`, `layer`.

## Gabarit de la voie en bois (propriétaire 1/12, valeurs réelles)

Constantes en tête de `engine/montagnes-russes/voie-dessin.js` : `WOOD_GAUGE`=1 m (écartement des rails), `WOOD_BED`=1,4 m (lit des rails : traverses et bande sombre), `WOOD_DECK`=3 m (travée `DECKW` ; garde-corps à ±1,5 m). Dérivés : rails, traverses, garde-corps, ombre, bord de quai (`LIP`), voies de garage et pont transbordeur (même `strip`). Les supports et longerons de charpente (`wid`) ne changent pas. Largeur du train : `SITE.car.w` (défaut 1,24 inchangé, à régler par attraction, 1,4 m pour un bois). acier, inversé et bob : constantes propres, inchangés.

**Largeur du sable des allées** (propriétaire, 1/12) : une allée `LY.foot` dont un point suit un chemin à `width` OSM (`OSM.widths`, la plus petite si plusieurs) est dessinée à `width` + 0,4 m (`FOOT_MARGE`, ESTIMÉ) et son liseré à +0,6 m ; sans `width` OSM, `FOOT_W` = 3,2 m inchangé. Calcul paresseux au premier dessin (`footGroups()`, mis en cache), allées groupées par largeur (un seul `stroke` par largeur). Micro-test `allees`.

**Galerie d'un tunnel de voie** (`layer>0`, `OSM.tunnels` « roof », ou polygone `man_made=tunnel` en galerie) : dessinée seulement hors bâtiment et hors rocher (propriétaire 03/12) ; sous un rocher OSM (`ROCKP`) la couverture est le rocher (`under:'rock'`), sous un bâtiment OSM (`BLDP`, emprise `building=*`) c'est le bâtiment (`under:'bld'`) : rien n'est dessiné en plus, ni toit, ni murs de rampe, ni portails ni ombres d'ouverture (`drawTunnel` ne dessine rien). Le **rocher est dessiné au-dessus des voies en tunnel qu'il couvre** : son rang de tri (`r.rk`, crochet `hauteurRocher`) vaut le rang le plus élevé de ces tronçons, ce qui le place après eux malgré leur niveau OSM positif ; une voie qui passe AU-DESSUS du rocher (hors tunnel) reste au-dessus.

## Salle de contrôle : ordre de dessin (propriétaire, Zeus, 3/12)

La salle (bâtiment OSM `OSM.ctl[i].id`, drapeau `b.ctl` posé à la construction du calque dans `decor.js`) est un volume au-dessus du sol : son toit se dessine **après tous les autres toits** (`drawBld`), donc au-dessus d'un grand bâtiment voisin (toit à pans de la gare, ordre de la liste OSM) qui la recouvre en partie. Le pupitre (`drawBooth`) reste dessiné dans la passe « sol de la gare », donc au-dessus d'une dalle ou d'un quai ; le toit de la salle s'efface avec le zoom comme les autres (`fade`, `roofA`), le pupitre se voit alors. Sans `OSM.ctl` : ordre d'avant. Micro-test : `node tools/batterie.js --seulement=salle` (option `salle` du constructeur). Si la salle reste cachée, vérifier d'abord que `GAME.controlRooms[i].x / z` la place bien sur son bâtiment : le pupitre déplacé dans l'éditeur ne déplace pas le bâtiment OSM.

## Décors images (`GAME.decors`, propriétaire 03/12)

Décision du propriétaire : « on doit pouvoir, via l'éditeur, importer des images vectorielles (SVG) ou PNG transparentes, les positionner et les dimensionner » ; ces fichiers remplacent les dessins en dur des jeux (`SITE.draw.landmarks` / `shadows`, ex. statue de Zeus).

- **Format** (`editor/schema.js`, section `decors`) : `GAME.decors=[{id, src, x, z, w, h?, angle, haut, rang?}]` ; `src` = `img/decors/<nom>.svg|.png` du dépôt de jeu (relatif à `jeu.html`, a-z 0-9 - _) ; `x`, `z` = centre de l'image (m) ; `w` × `h` en m (`h` absent : proportions de l'image) ; `angle` en degrés, sens horaire vu du ciel (comme `ctx.rotate`) ; `haut` = hauteur de l'objet en m (ombre seulement) ; `rang` = ordre vertical commun, entier 0 à 5, absent = 0. Bornes ESTIMÉES : 200 images, côtés 0,2 à 300 m, `haut` 0 à 150 m. Aucun équivalent OSM (D12) : jamais envoyé.
- **Dessin** (`engine/noyau/decor.js` : `decorImg`, `decorList`, `decorH`, `drawDecor`) : image chargée par `Image()` (aucun `fetch`, marche en `file://`), mise à l'échelle en m et tournée ; relu à chaque image (l'éditeur modifie `GAME` en place). Place : liste triée de la voie (`items`, `parRang`) avec `{h: haut, r: rang}` : rang, puis hauteur à rang égal avec la voie, les trains, les rochers… ; donc au-dessus des visiteurs et des allées, sous les arbres, les barrières de file et les toits (comme l'ancien `landmarks` pour les barrières).
- **Ombre** (`decorShadow`) : silhouette (canal alpha) de l'image répétée du sol (décalage 0) au sommet (`haut` × (`SHX`, `SHZ`), direction du soleil des autres ombres), un pas par pixel, dans un canevas à 8 px/m (ESTIMÉ), teinte `rgb(12,28,14)`, opacité 0,3 × `dry` (météo), dessinée avec les autres ombres au sol (après `SITE.draw.shadows`), seulement par temps sec (`dry > 0,25`). Refaite seulement si `src`, `w`, `h`, `angle` ou `haut` changent. `haut` 0 : pas d'ombre. Approximation : prisme de la silhouette vue du ciel (un objet qui s'affine vers le haut a une ombre un peu trop large), ESTIMÉ.
- **Éditeur** : `docs/ref/editeur.md` « Décors images ». Test : micro-test `decor-image` (`banc.md`), bloc `decors` d'`tools/editor-test.js`.

## Étiquettes de la carte (propriétaire 3/12)

Règle générique : **les noms ne sont pas affichés sur la carte**, sauf au synoptique du pupitre (freins, lift, gare, voies : `dessin.js` `drawSyn`). `engine/noyau/etiquettes.js` tient la liste unique `etiquettes()` (`reEtiq()` la recalcule) :
- **noms OSM** : un par nom, objet non `highway` de `OSM.feats` (`PLACES`, `decor.js`), position = centroïde de l'objet, clé `osm:<id OSM>` (`p<n>` sans id), **masqués par défaut** (italique, échelle < 9 s'ils sont affichés) ;
- **`SITE.labels`** (liste `[texte, x, z]` ou fonction, facultatif) = « Origine » : clés `s1`, `s2`…, affichées (échelle < 16) ; `SITE.hideNames` et `SITE.helpGarage` ne sont plus lus (supprimés) ;
- **`GAME.labels`** = `{<clé>: {t?, x?, z?, hide?}}` : chaque champ absent = origine ; clé `c<n>` sans origine = étiquette propre au jeu (`t`, `x`, `z` obligatoires). Priorité GAME > SITE > OSM ; absent = comportement d'avant. Réglage dans l'éditeur : `ref/editeur.md`. Micro-test : `etiquettes`.

