# Zones, cantonnement, garage

Quand la lire : zones de freinage, cantonnement, règle de retenue, garage. Les manœuvres détaillées sont dans `docs/manoeuvres.md` (non recopié ; lire la section utile par grep).

Fiche de référence (extraite d'`AGENTS.md`, 21/11). Une règle n'est écrite qu'ici ; ailleurs on renvoie.

## Commande

**Commande par zones, jamais par train** : gare, lift, zones de freinage (AUTO par défaut, MANU au choix), appareil, voies de garage

- portillons ouverts et fermés seulement au bouton (en auto aussi), sécurités (lapbars, harnais) ouvertes et verrouillées au bouton, le verrouillage lançant la fermeture et la vérification par les deux opérateurs (`docs/manoeuvres.md`)
- les barrières de la file se cliquent sur la carte.

## Zones et cantonnement

Zones : gare, avant-lift, lift, parcours, zones de freinage. Cantonnement : un train ne franchit un frein de bloc que si le canton suivant est libre

- pont droit : un train porté par le chariot ne compte dans le dernier canton que chariot en ligne avec le circuit (`yardBlocks`)
- retour du chariot en ligne refusé seulement si un train ROULE dans le dernier canton ou est sur l'appareil, un train arrêté à la dernière zone de freinage (`ZF`) y reste retenu (`anchorFree`, `docs/manoeuvres.md`).

Zones toutes équivalentes (issue #36, `docs/manoeuvres.md` « Modèle ») : la gare est une zone d'attente comme les autres (`St`, `B1…Bm`, point d'arrêt `zStop`), un canton ordinaire entre deux zones consécutives ; zones de freinage toutes ordinaires « Frein 1…m » (#57 point 4 : ids `Fin` / `Pre` devenus `B<n+1>` / `B<n+2>`, boutons `#zB<k>_…`)

- garage branché sur une zone quelconque (`SITE.yard.at` = `'St'|'B<k>'`, alias `'station'`, `'brake'`, `'Fin'`, `'Pre'` ; `YZ`, `ANCH`, `CARR`, `yardBlocks(self,b)`, `anchorFree`, `placeAt` ; pont droit : `ZF` seulement ; aiguillage en amont `back` : gare ou zone à marche arrière, issue #38 ; essai `node tools/yard-zone.js <site> <zone> [back]`).

Règle de retenue : appareil hors de P (ou manœuvre de garage), la dernière zone d'attente avant l'appareil (`HOLD_Z`, `engine/voies/garage.js`) retient le train

- si c'est la gare, départ vers le circuit refusé avec la raison (`docs/manoeuvres.md`) ; gare de raccordement à aiguillage en aval : Départ envoie le train vide au garage (`versGarage`, `departGarage`, `engine/montagnes-russes/exploitation.js`, issue #62).

## Rails mobiles du circuit (règle générale, propriétaire 17/12)

Verbatim : « un rail moving est un rail mobile où on règle ses positions, garage ou pas. L'aspect garage est géré par le rail maintenance uniquement. » ; « on se base sur OSM, ensuite le moteur interprète, l'éditeur corrige ».

- **OSM** : chaque way `roller_coaster:track=moving` du circuit → `OSM.movs = [{id: 'w<id>', s: [s0, s1], p: [[x, z]…]}]` (import, catégorie « circuit » ; `s` estimé, `p` = géométrie du way). Données plus anciennes : repères `tr0`/`tr1`.
- **Moteur** (`engine/voies/rails-mobiles.js`) : un appareil par way ; étendue = les deux bouts du way projetés sur le circuit du moteur (à moins de 1,5 m, ESTIMÉ), sans extension (recette : ± 0,5 m) ; positions `GAME.site.movs.<id>.pos = [{name, d}]` (`d` : décalage latéral en m, |d| < 0,3 m = sur le circuit ; une position sur le circuit est toujours présente) ; état `G.mv[<id>]` ; retenue et verrou : `docs/manoeuvres.md` « Rails mobiles du circuit ». Indépendant de `SITE.yard` : aucune forme exigée.
- **Garage** : seulement les voies de garage (`SITE.yard.lanes`, rails `maintenance`/`storage`) et leur appareil (aiguillage, pont transbordeur). **Sans voie : aucun appareil de garage** (`NOGAR`, `SW_A = SW_B`, rien de dessiné ni de cliquable). Un way `moving` qui EST le rail porté par l'appareil du garage (même portion du circuit que le pont ou le tronçon de l'aiguillage : Hourra, OzIris) reste ce rail, réglé avec l'appareil (`railsEd`, fenêtre des rails du garage) ; jamais deux appareils sur un même rail. Les `moving` HORS du circuit (S de l'aiguillage de Zeus, rail du chariot de Hourra) sont des pièces de l'appareil du garage.
- **Éditeur** : `engine/voies/editeur-rails-mobiles.js` (clic sur le rail : fenêtre « Rail mobile », positions, passerelle ; interaction : `docs/ref/ux-positions-rail.md`) ; position de départ `GAME.site.movs.<id>.start` (nom ; absent = celle du circuit) ; format : `docs/ref/editeur.md` « Rails mobiles du circuit ».
- **Création** (`editor/creation.js`) : `SITE.yard = {at: 'station', lanes: []}`, sauf pont transbordeur entre la gare et le lift (ci-dessous) ; autres garages : pas encore générés ; plus d'aiguillage « par défaut ».
- **Longueur du train et voies** : un train plus long que les voies dépasse sur le pont et le verrouille (Vol d'Icare, 23/12 : nacelles ramenées à 2,5 m, ESTIMÉ d'après les voies OSM de 5,2 et 5,4 m). Voie pleine : le pont refuse d'y porter un train, même arrêté sur le rail du circuit.
- **Gare droite** (toute attraction, 23/12) : un tronçon `station` droit dans OSM reste exactement sur sa droite à l'import, même raccord de 8 m de chaque côté. Test `import-osm-test`.
- **Rail mobile droit avant le lift** (attraction ajoutée depuis sa relation, 23/12) : l'import garde ce tronçon exactement sur la droite d'OSM et raccorde le virage suivant sur 8 m (ESTIMÉ) ; les voies de garage, parallèles au rail, tombent alors sur celles d'OSM. Micro-test `rail-moving-osm`.
- **Pont entre la gare et le lift** (`yard.at:'pont'`, rail unique ; Vol d'Icare) : un rail `moving` du circuit entre la gare et le lift, prolongé par des voies `maintenance` membres de la relation (décalées sur le côté) → la création écrit les voies (`d`, `len`, `side`). Le rail est la zone de freinage `RB` avant le lift : freins serrés, le train s'y arrête ; le pont l'emporte ; retour : il repart vers le lift (tour à vide). Pas de départ quand le rail n'est pas sur le circuit. Bout du rail et pied du lift : même nœud OSM, un écart de calcul de moins de 1 m est accepté (Pégase Express). Micro-test `pont-avant-lift`.
