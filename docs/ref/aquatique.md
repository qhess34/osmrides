# Parcours aquatiques (`engine/aquatique/`)

Quand la lire : bateaux, bouées, montées à tapis ou à planches, descentes, gerbes. Étude et plan : `docs/plans/aquatique.md`.

Couche `SITE.extensions=['aquatique']` : de `voies/` elle ne prend que le tracé (`trace.js`). Cantons seulement si OSM a des lignes de frein (voir « Freins »). Ni garage, ni zones au pupitre (propriétaire, 23/12).

| Fichier | Rôle |
|---|---|
| `bateaux.js` | réglages `EAU`, tronçons, mouvement des bateaux, attente avant descente, gouttes (`GERBES`) |
| `selection.js` | bateau sélectionné (clic dans la vue ou case du pupitre), état d'un bateau |
| `dessin.js` | canal, tapis et planches, glissière, écume, bateaux, voyageurs assis, gerbes, ombres |
| `portillons.js` | gare à l'arrêt : arrêt du bateau, portillons, départ, séparations des rangées |
| `quai.js` | quai, portillons, places d'attente, embarquement, débarquement, départs, évacuation |
| `plateau.js`, `plateau-quai.js` | gare à plateau tournant : disque, rotation, place des bouées ; descente et montée des voyageurs portés par lui |
| `bassin.js` | bassins navigables : largeur d'eau, dérive et rebonds, eau et murs |
| `bouee.js` | bouées (boudin, laçage, bord de couleur, rotation libre), remous, petites vagues, poutre de guidage |
| `entretien.js` | pannes et entretien des équipements, révision des bateaux sans local (`docs/ref/entretien.md`) |
| `pupitre.js` | pupitre commun : boutons utiles gardés, ceux des trains masqués |

## Données

`SITE.water = { sections, boats, boat: { shape: 'buche' | 'bouee', len, width, seats }, current, belt, stationSpeed, dwell, friction, splash, drag, channel }`
`sections` : `{ t: 'station' | 'lift' | 'drop', s0, s1, belt: 'tapis' | 'planches' }` ; ailleurs, canal. Toutes les valeurs par défaut sont **estimées** (OSM ne les donne pas).

## Règles

- Gare des bûches : tapis roulant noir (propriétaire, 23/12), il avance à `stationSpeed` et s'arrête à l'arrêt d'urgence ; gare des bouées : roues de friction (propriétaire, 29/12).
- **Lifts commandés un par un** (propriétaire, 23/12) : `G.lifts[k]`, bouton Marche / Arrêt par lift au pupitre (action `liftEau`), avec le nombre de bateaux présents et la place. Lift arrêté : ses bateaux restent sur le tapis, les suivants se serrent à son pied. Le tapis de la gare des bûches a le même bouton (`G.convoyeur`, action `tapisGare`) ; arrêté : ni descente ni montée de voyageurs. **Attraction fermée : les bûches sont rangées sur les lifts, puis dans la gare, tapis à l'arrêt** (propriétaire, 23/12) ; c'est l'état de départ d'une partie. Les bateaux en trop attendent dans l'eau au pied des lifts, la plus longue réserve d'abord (**estimé**). `water.range: false` et bouées : départ réparti, lifts en marche. Fermer l'entrée ne range rien tout seul : c'est au joueur.
- Places serrées par rangs : `SITE.water.boat.rows`, de l'avant vers l'arrière (Menhir Express : `[3, 2]`, propriétaire 23/12), séparation grise entre deux rangs ; écarts **estimés** (0,42 m, 0,7 m à la séparation). Total différent de `seats` : places réparties comme avant.
- Coque propre à un jeu : `SITE.draw.bateau(ctx, { len, width, seats, siege, separations })` dans le dépôt du jeu (Menhir Express : menhir couché, d'après la photo du propriétaire).
- Canal : le bateau rejoint la vitesse du courant. Montée : vitesse du tapis. Gare : au ralenti.
- Descente : gravité selon la pente de la voie, moins le frottement ; à la réception, freinage par l'eau et gerbe.
- **Avant une descente**, le bateau attend en haut tant qu'un autre est entre ce point et la fin de la gerbe (plus une longueur de bateau).
- Deux bateaux ne se chevauchent jamais (le suivant reste derrière).
- Dessin : aucun toit ; canal en hauteur (dès 1 m) sur des supports, une traverse et deux poteaux tous les 4 m, avec leur ombre (propriétaire, 23/12 ; pas et tailles **estimés** ; aucun en gare, sur un canal plus bas ni sur un chemin : `SUPPORTS`, `dessin.js`).

## Gare

En marche, sans arrêt ni barrière ni portillon (propriétaire, 23/12) : les bateaux traversent la gare au ralenti (`water.stationSpeed`, 0,4 m/s **estimé**), les opérateurs font signe de descendre (à 30 % de la gare, côté opposé à la file) puis de monter (à 65 %, côté file, `SITE.board.via`). Une place d'attente par siège au bord du quai. Pupitre : **Auto** (les opérateurs font signe seuls) ou **Manuel** (boutons Descente et Montée ; sans ordre, les passagers font un tour de plus, le bateau repart vide). **Montée ordonnée** (propriétaire, 23/12) : elle vise le bateau vide le plus proche du point de montée dans toute la gare, si les visiteurs peuvent le rejoindre avant la sortie ; ils longent le quai (1,6 m/s **estimé**) puis montent. Arrêt d'urgence : convoyeur de gare et tapis coupés. Planchers, points de descente et de montée **estimés**. `water.quai: false` : pas de gare (essais de la physique, bateau arrêté `dwell` s).

### Gare à l'arrêt, à portillons (propriétaire, 24/12, La Revanche des Pirates)

`water.station: 'arret'` (éditeur : « Gare ») : le bateau s'arrête (`ARRET`), ses passagers sortent, les portillons s'ouvrent (une travée par rangée, les voyageurs y attendent l'un derrière l'autre), puis départ si les portillons sont fermés, si plus personne ne monte et si la ligne de frein suivante a une place. **Auto** : les opérateurs enchaînent (bateau plein, ou plus personne pendant 8 s) ; un bateau vide ne part que pour laisser rentrer les autres. **Manuel** : boutons Portillons et Départ. Ni barres, ni tapis de gare, ni local à treuil. Durées **estimées**. Micro-test `eau-freins`.

**Envoi par l'opérateur** (propriétaire, 24/12) : `water.station: 'operateur'` (éditeur : « Gare », « bateau à l'arrêt, envoi par l'opérateur »). Mêmes étapes, sans portillon ni séparation : un opérateur au bord du quai fait signe de monter ; boutons Envoyer / Arrêter et Départ. Code : `EAU.envoi`, `portillons.js`. Micro-test `eau-operateur`.

### Gare à plateau tournant (propriétaire, 30/12, Romus et Rapidus)

« La station est un plateau rotatif qui entraîne les bouées, le chargement se fait en mouvement lent (comme Menhir). » Aucun réglage : la gare prend ce mode si `OSM.polys.plateau` existe, disque lu dans OSM (`man_made=pier` fermé et rond, membre de la relation, dont la voie `station` suit le bord ; `polys()`, `import.js`).

- Le disque tourne dans le sens de l'eau et entraîne les bouées à **sa vitesse angulaire** (`vPlateau`), posées contre son bord (`poseBateau`, raccord sur 3 m). Vitesse au bord `G.vGare`, départ `water.stationSpeed`, bornée de 0,1 à 0,8 m/s (**estimé**).
- **Étiquettes OSM** (propriétaire, 30/12) : plateau `man_made=pier` + `area=yes` + `conveying=forward` ou `backward` (dans le sens du tracé du contour, ou contre) ; centre fixe : second contour rond de même centre (à 10 % du rayon près), `man_made=pier` + `area=yes` sans `conveying`. Tous deux membres de la relation. Sans `conveying`, le disque est reconnu à sa forme ; `conveying=no` : disque fixe, gare ordinaire. Le plateau suit toujours l'eau : un sens contraire ou absent est signalé à l'import avec la valeur attendue.
- **Moyeu fixe** au centre : `OSM.polys.moyeu` ; sinon rayon **estimé**, là où finissent file et sortie avec une allée. L'attente se fait à son bord ; les voyageurs montent et descendent en marche, placés dans le repère du plateau (`versPlateau`, `G.mont`). Montée refusée s'il ne reste pas le temps de finir avant le bout de la gare.
- File et sortie passent au-dessus ou au-dessous du plateau selon leur `layer` OSM (`rangQuaiSous`, `quai.js`) : un escalier `layer=1` passe au-dessus, visiteurs compris.
- Pupitre : « Plateau » Marche / Arrêt et vitesse, arrêt d'urgence, Auto / Manuel comme une gare en marche. Son : celui du tapis. Éditeur, onglet « Gare » : la vitesse seule.
- Sans descente ni frein, les bouées sont réparties sur tout le parcours au départ, à intervalles de temps égaux. Micro-test `eau-plateau`.

### Bouées (propriétaire, 30/12, d'après sa photo)

`boat.shape: 'bouee'` : boudin noir strié, laçage clair, bord de couleur variable d'une bouée à l'autre (`BORDS`), numéro, dossiers noirs en couronne, passagers face au centre. Elles tournent librement dans l'eau (`o.ang`). Teintes et formes **estimées**. `water.guide: 'bois'` (éditeur, onglet « Canal ») : poutre de bois dans les virages, place **estimée**. Petites vagues masquées de loin. Les grandes barques ne changent pas.

### Bassins (propriétaire, 30/12)

« Les bouées peuvent aller dans l'ensemble du bassin qui entoure le track. »

- **Étiquettes OSM** : contour fermé `natural=water` + `water=basin`, **membre de la relation** `type=site` et traversé par la voie. Îlot : trou (`inner`) d'un multipolygone `natural=water`, qui est alors lui-même membre de la relation. La voie `water_ride=track` reste le trajet moyen (sens, longueur). Hors relation, un plan d'eau est du décor. L'import écrit `polys.bassin1`, `bassin2`…, `ilot1`… (`import.js`, `bassins`).
- Un bateau garde son abscisse `s` et s'écarte de `o.y` m (positif : à droite du courant) entre les murs (`BASSIN.borne`). Dans un virage, il avance selon la distance vraiment parcourue (`echelle`). Les bateaux se touchent, se poussent et se doublent s'il y a la place (31/12, « les bouées doivent pouvoir se toucher voire se doubler ») : `limite` (avance permise), `allure` (vitesse un peu différente de l'un à l'autre), `contacts` (jamais l'un sur l'autre ; celui de derrière recule un peu). « Il peut y avoir des bouchons mais pas irréversibles. » Dans un canal, en gare, sur un lift ou un frein : à la file, comme avant.
- **Estimé** (OSM ne donne que les contours) : dérive au fil du courant, attirée par l'extérieur des virages, rebonds amortis sur les murs et entre bouées, vitesse de travers de 0,6 m/s au plus. Suite fixe : même partie, même trajet.
- Avant un canal, un lift, un frein ou la gare, la largeur se resserre (0,5 m de côté par mètre) : les bateaux se remettent en file ; celui de derrière laisse passer celui de devant (`BASSIN.entree`, `FILE`).
- Dessin : eau et murs suivent les contours, ouverts là où le parcours entre et sort et entre deux bassins qui se touchent ; plus de canal de largeur fixe. Le bras derrière un îlot est dessiné mais pas parcouru.
- Raccord avec un canal : le canal est prolongé de `JOINT` = 2 m (estimé) dans le bassin, sans muret dedans (31/12). Sa largeur est fixe (`EAU.channel`) : une bouche de bassin plus large fait un décrochement, à corriger dans OSM.
- Butoir au bord du bassin : une jetée fermée (`man_made=pier`) qui touche l'eau garde son mur entier, le canal ne passe pas dessus (31/12, Romus et Rapidus).
- Sans bassin membre : rien ne change. Tous les types de bateaux peuvent s'en servir. Micro-test `eau-bassin`.

## Freins et cantons (propriétaire, 24/12)

**Entraînement** (propriétaire, 24/12) : le même choix pour chaque lift (`water.belts` {n°: type}), chaque frein (`water.brakes` {n°: type}, sinon `water.brake` pour tous) et la gare (`water.stationBelt`, aussi `'canal'` : aucun entraînement) : `'tapis'` noir, `'planches'` ou `'roues'` (`bande`, `dessin.js`). Sans réglage, `attraction=river_rafting` (bouées, ou grandes barques `boat.look: 'large'` ; `RIVIERE`, `bateaux.js`) : roues en gare et sur tous les freins (propriétaire, 29/12) ; autres bateaux : lifts et gare en marche en tapis, gare à l'arrêt en canal, freins en garnitures le long du canal (`'garnitures'`). Dessin seul, la marche des bateaux ne change pas. Roues : une rangée de roues de friction au milieu du canal, axe en travers du parcours, qui tournent quand le frein laisse passer (`dessinRoues`, `dessin.js`). Diamètre 0,75 m, largeur 0,42 m, une roue tous les 2,4 m (propriétaire, 29/12 : plus écartées) : **estimés**.

**Mode des freins** (propriétaire, 29/12) : clic sur un frein, « Départ de tous les freins » (`water.departs`) : `cantons` (nombre de bateaux admis ; tous les scripts arrêtés) ou `scripts` (tous les freins n'obéissent qu'aux scripts, sans compter les bateaux ; un frein qu'aucun script ne retient laisse passer). Sans réglage : `scripts` dès qu'un script actif commande un frein. En Manuel, règle des cantons (`departs`, `voieLibre`, `bateaux.js` ; `docs/ref/scripts.md`). Micro-test `eau-capteurs`.

« Les freins servent à réguler les cantons, plusieurs bateaux peuvent aller sur une même ligne de frein. » Tronçons `frein` (`water_ride:track=brake_run`, aussi lus `break` et `brake` ; repères `f<k>a` / `f<k>b`), table `FREINS` : `cap` = bateaux qui tiennent sur la ligne ; `adm` = bateaux admis dans le canton (de ce frein au frein suivant ou à la gare), `water.cantons.<n° de frein>`, sinon un par 80 m (**estimé**). Le premier bateau est lâché quand le canton a de la place. Pupitre, par ligne : Auto / Serré, et Lâcher (un seul bateau) ; arrêt d'urgence : tout serré. La règle « avant une descente » s'ajoute toujours. Au départ, les bateaux sont en gare et sur les lignes de frein (pas sur les lifts).

## Création depuis OSM et éditeur

La couche se déclare à l'import générique, comme les montagnes russes (contrat : `editor/import/fiche.js`, `I.types` ; `import.js` : étiquettes, lecture du circuit, configuration). Éditeur, « Ajouter une attraction » : relation `type=site` dont les membres sont les voies `water_ride=track` (boucle), `water_ride:track` = `station`, `lift_hill`, `wheeled`, `slide` ou `brake_run` ; `attraction=log_flume`/`flume_ride` (bûches) ou `river_rafting` (bouées). File, sortie, bâtiments et décor : comme pour les autres attractions. Le moteur lit les tronçons sur les repères de `OSM.cps` (`st0`/`st1`, `m<k>a`/`b`, `d<k>a`/`b`). **Hauteurs estimées** : 4 m par `layer`, 2 m de plus en haut d'une montée suivie de `incline=down`. **Bosse** : dans une descente en plusieurs voies, une voie `incline=up` remonte d'un quart de la hauteur de la descente (**estimé** ; moins si l'élan du bateau ne suffit pas) ; c'est toujours une seule descente pour le moteur.

Ordre vertical : l'import écrit les niveaux OSM des voies d'eau (`OSM.levels`, `layer` sinon `level`) ; canaux et bateaux prennent leur rang dans l'ordre commun (`docs/ref/decor.md`), si bien qu'une file `layer=1` passe au-dessus d'un canal sans niveau et sous un canal `layer=2`. Une attraction importée avant doit être réimportée pour avoir ses niveaux (sinon 0).

**Réglages par clic sur la carte** (propriétaire, 29/12 : plus de panneau « Bateaux » à droite ; `editeur.js`, `schema.js` : `GAME.site.water`) : un **frein** (entraînement, bateaux admis, départ de tous les freins), un **lift** (entraînement, vitesse), la **gare** (fonctionnement, entraînement, vitesse, accès au quai, ajout du local de maintenance), un **bateau** (réglages communs à tous ; bouton « Régler dessous » si un frein, un lift ou la gare est sous lui), le **canal** ailleurs (courant, largeur d'eau), le **local**. Sélection `{t:'secEau', id}` (`F1`…, `Lift1`…, `St`, `bateau`, `canal`, `atelier`), objet choisi surligné, glisser = déplacer la carte. Le bateau porte : **type de bateau** (barque en bois, tronc d'arbre creusé, menhir, grande barque à rangées de front `large` avec `boat.cols` places par rangée et couleur `boat.col`, bouée ronde : `boat.shape`, `boat.look` ; remplit places et dimensions **estimées** ; coques : `COQUES`, `dessin.js`), nombre, places (réparties ou en deux groupes : `boat.rows`), longueur, largeur, vitesses, largeur d'eau, surface de chaque lift (tapis noir ou à planches).
Bateaux, canal et gare sont des **onglets de la fenêtre « Attraction »** (29/12, `docs/ref/editeur/fenetres.md`), ouverts par le clic sur l'objet ; frein, lift et local gardent leur fenêtre.

## Sauvegarde et aide

La partie garde les bateaux (position, vitesse, voyageurs), les places du quai, les voyageurs qui montent et l'état de chaque lift. Elle est ignorée si le parcours, le nombre de bateaux ou de places change. À la reprise, les bateaux qui se chevauchent (partie enregistrée ainsi, longueur des bateaux changée, local déplacé) sont espacés vers l'amont, jamais dans une descente (`espacer`, `repriseAtelier`) ; un bateau en cours de remise dont la place est prise retourne au local. Une vitesse changée dans l'éditeur depuis l'enregistrement remplace celle de la partie (`d.eau.vit`). Micro-test `eau-reprise`. L'aide, le voyant « Lifts » et le bilan parlent de bateaux.

## Liste et sélection des bateaux (`selection.js`, propriétaire 29/12)

Tous les parcours d'eau, avec ou sans local : une case par bateau au pupitre (44 px au doigt), un clic sur la case ou sur le bateau dans la vue le sélectionne, un second clic retire la sélection. Contour clair autour du bateau, case entourée. `G.atelier.sel` (nom gardé pour les parties enregistrées), `choisi(o)`.

- **Caméra** (29/12, `noyau/carte.js`, la même que pour les trains) : un bouton « Suivre B1 » par bateau, ou au-delà de 8 bateaux un seul bouton « Suivre un bateau » qui passe au suivant à chaque clic. La case du pupitre sélectionne le bateau et le suit ; un second clic arrête les deux. Un clic sur le bateau dans la vue ne déplace pas la carte.
- **Au local ou au treuil** (30/12) : le bateau se clique aussi, dans la vue comme au pupitre ; le texte dit où il en est (`etatLocal` : en réparation et temps restant, stocké, révisé). Empilés sur une étagère : celui du dessus. Micro-test `camera-suivi`.
- **Avec un local** : couleur selon l'usure, et plus personne ne monte dans le bateau sélectionné (`cible`), pour le sortir au treuil.
- **Sans local** : couleur selon l'état lu dans la simulation (`etatBateau` : vert en gare, jaune à l'arrêt ailleurs, gris en marche ; en carrière, orange à réviser et rouge hors service) ; le texte donne l'état (à quai, frein ou lift et son numéro, descente, canal) et les passagers à bord du bateau sélectionné. Aucun effet sur l'embarquement ni sur la marche. Micro-test `eau-selection`.

## Local de maintenance (`atelier.js`, propriétaire 24/12)

`site.water.atelier = {x, z, angle, w, d, places}` (milieu, orientation du grand côté, taille, étagères), posé dans l'éditeur : OSM ne décrit ni treuil ni étagères. Bûches avec gare à tapis seulement ; sans local, révision en gare hors exploitation (`docs/ref/entretien.md`). Aucun toit dessiné : seul un bâtiment d'OSM le couvre (effacé au zoom).

- **Deux tapis** : la gare est coupée juste en amont du bateau en face du treuil (`ATL.coupe`, calculée depuis la position du local). `G.convoyeur` = amont, `G.convoyeur2` = devant le local ; « Tapis gare » commande les deux.
- **Un seul treuil sur un IPN** perpendiculaire au parcours, au droit du local : le bateau est soulevé, reste parallèle au tapis et va droit aux étagères (tolérance de 0,8 m sous la poutre, estimée).
- **Deux parties** sous la poutre : réparation (un bateau, côté tapis) et stockage sur étagères (`places`, au fond) ; disposition **estimée**. Un bateau sorti va à la réparation si elle est libre, sinon au stockage ; l'équipe du local fait les échanges avec le même treuil, seulement quand le tapis devant le local tourne.
- **Sortir** : clic sur le bateau (carte ou pupitre ; plus personne n'y monte), tapis devant le local arrêté, bateau vide en face, bouton Sortir. **Remettre** : même tapis arrêté, place libre en face, bouton Retour. Le tapis reste verrouillé tant que le bateau est au-dessus.
- Usure par tour, avarie (le bateau tourne à vide), révision au local un bateau à la fois : table `ENTRETIEN`, tout **ESTIMÉ**.
- Bateau hors du canal : `o.at`, `absent(o)`. Micro-test `eau-atelier`.

## Hauteurs et tunnels

- **Comme les montagnes russes** (propriétaire 29/12) : « Hauteurs du circuit » règle `GAME.profile` et « Envoyer vers OSM » renvoie `ele` (`editeur/circuit.md`, `editeur/osm.md`). Import : `ele` des nœuds de voie donne la hauteur exacte à ces nœuds, référence = médiane des nœuds de la gare ; entre deux nœuds relevés, l'écart avec l'estimation est réparti selon la distance (ESTIMÉ). Sans `ele`, estimation ci-dessous. Lecture commune : `lusEle`, `solEle`, `noeudsVoie` (`editor/import/circuit.js`).
- **Aucun `layer` sur le parcours** : hauteurs déduites des descentes, en remontant depuis la gare au sol (`PENTE` = 0,375, **estimée** ; une voie `slide` sans `incline` à côté d'une voie `incline=down` est plate), la montée rattrape le tout. Rivière sans aucune descente étiquetée : l'eau descend régulièrement de la gare au pied du lift, qui remonte tout (`PENTE_LIFT` = 0,15, **estimée**). Avec des `layer` : 4 m par niveau.
- **Tunnels** : voies `tunnel=*` → `OSM.tunnels` ; couverture enherbée en talus, portails de pierre et ombre des entrées (`TUNNELS`, `dessin.js` ; formes **estimées**), couverture effacée au zoom et par « Toits », portails toujours visibles ; sous un rocher ou un bâtiment d'OSM, rien de plus n'est dessiné.

## Portillons du quai

Mêmes portillons que les trains (propriétaire, 29/12) : `engine/voies/portillons.js` dessine et anime les deux ; un vantail par rangée, ouvert vers la voie sans dépasser le bord du quai ; couleur `GAME.look.gate`. Écarts des trains (portillons à 0,8 m du bord, rangs à 0,6 m, ESTIMÉS).

## Zone d'attente du quai

- **Éditable** (propriétaire, 29/12, La Revanche des Pirates) : même polygone que sur les trains (`GAME.boardAreas`, `engine/noyau/attente.js`, `quai.md`), à déplacer sur la carte (clic sur le quai, puis « Zone d'attente du quai »). Contour de départ : travées et allée (`boardArea`, `quai.js`).
- Agrandie derrière l'allée, elle se remplit de places de réserve (`BRES`, pas `RES_EAU` = 2,4 m comme les trains) : l'arrivant de la file y entre, le plus ancien avance à une place libérée en face de son siège ; personne n'en frôle un autre, sinon il attend. Entrée de la zone libre (0,8 m).
- Sans polygone, ou sans place derrière l'allée : la file mène droit aux places du quai, comme avant. Pas de « travées d'attente » réglables. Micro-test `eau-attente`.

## Pas encore fait

Synoptique.

## Essai

`node tools/batterie.js --seulement=eau` (physique) et `--seulement=eau-gare` (gare en marche), `--seulement=eau-lifts` (lifts et rangement) ; parcours fictif `tools/banc/eau.js`.

- **Toit au-dessus du parcours** (23/12) : un bâtiment qui recouvre le canal au sol ou en tunnel s'efface au zoom et par « Toits », comme une remise (`couvreVoie`, `dessin.js`). Micro-test `eau-gare`.
- **Descente sur roues** (23/12) : `water_ride:track=wheeled` donne les repères `r<k>a` / `r<k>b` en plus de `d<k>a` / `d<k>b` ; fond sec, traverses et deux rails (écartement ESTIMÉ). `slide` reste une glissière mouillée. Physique inchangée. Micro-test `eau-osm`.
- **Vitesses** (23/12) : chaque lift et le tapis de la gare se règlent au pupitre avec − et + (`G.vLifts`, `G.vGare`, gardés par la sauvegarde ; lift 0,3 à 4 m/s, gare 0,1 à 1,5 m/s, bornes **estimées**). Valeurs de départ : éditeur, panneau « Bateaux » (`water.beltSpeeds.<n° de lift>`, sinon `belt` ; `stationSpeed`).
- **Convoyeurs enchaînés** (propriétaire, 31/12 : « lorsqu'un convoyeur est arrêté, en amont le suivant s'arrête aussi ») : un tapis, un lift ou un plateau qui déverse sur un convoyeur arrêté s'arrête aussi, de proche en proche, et repart avec lui ; l'inverse non. Enchaînés : moins d'une place de bateau entre les deux (`apres`, `suite`, `bateaux.js`) : à Menhir Express les deux tapis de la gare, à Romus et Rapidus le lift et le plateau ; ailleurs les bateaux attendent sur l'eau. La commande du joueur est gardée : bouton « ATTEND ». Vaut pour toute cause d'arrêt (bouton, script). Micro-test `eau-convoyeurs`.
