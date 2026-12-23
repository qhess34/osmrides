# Parcours aquatiques (`engine/aquatique/`)

Quand la lire : bateaux, bouées, montées à tapis ou à planches, descentes, gerbes. Étude et plan : `docs/plans/aquatique.md`.

Couche `SITE.extensions=['aquatique']` : de `voies/` elle ne prend que le tracé (`trace.js`). Ni cantons, ni garage, ni zones au pupitre (propriétaire, 23/12).

| Fichier | Rôle |
|---|---|
| `bateaux.js` | réglages `EAU`, tronçons, mouvement des bateaux, attente avant descente, gouttes (`GERBES`) |
| `dessin.js` | canal, tapis et planches, glissière, écume, bateaux, voyageurs assis, gerbes, ombres |
| `quai.js` | quai, portillons, places d'attente, embarquement, débarquement, départs, évacuation |
| `pupitre.js` | pupitre commun : boutons utiles gardés, ceux des trains masqués |

## Données

`SITE.water = { sections, boats, boat: { shape: 'buche' | 'bouee', len, width, seats }, current, belt, stationSpeed, dwell, friction, splash, drag, channel }`
`sections` : `{ t: 'station' | 'lift' | 'drop', s0, s1, belt: 'tapis' | 'planches' }` ; ailleurs, canal. Toutes les valeurs par défaut sont **estimées** (OSM ne les donne pas).

## Règles

- Canal : le bateau rejoint la vitesse du courant. Montée : vitesse du tapis. Gare : au ralenti.
- Descente : gravité selon la pente de la voie, moins le frottement ; à la réception, freinage par l'eau et gerbe.
- **Avant une descente**, le bateau attend en haut tant qu'un autre est entre ce point et la fin de la gerbe (plus une longueur de bateau).
- Deux bateaux ne se chevauchent jamais (le suivant reste derrière).
- Dessin : aucun support ni toit ; une ombre quand la voie est en hauteur.

## Gare

En marche, sans arrêt ni barrière ni portillon (propriétaire, 23/12) : les bateaux traversent la gare au ralenti (`water.stationSpeed`, 0,4 m/s **estimé**), les opérateurs font signe de descendre (à 30 % de la gare, côté opposé à la file) puis de monter (à 65 %, côté file, `SITE.board.via`). Une place d'attente par siège au bord du quai. Arrêt d'urgence : convoyeur de gare et tapis coupés. Planchers, points de descente et de montée **estimés**. `water.quai: false` : pas de gare (essais de la physique, bateau arrêté `dwell` s).

## Lecture d'OSM

`editor/import/eau.js` : relation `type=site` dont les membres sont les voies `water_ride=track` (boucle dans le sens des voies), `water_ride:track` = `station`, `lift_hill`, `wheeled` ou `slide` ; bâtiments membres = seuls toits. **Hauteurs estimées** : 4 m par `layer`, 2 m de plus en haut d'une montée suivie de `incline=down`. Pas encore dans l'éditeur ; essai : `tools/eau-osm.js` (file et sortie **fictives**).

## Sauvegarde et aide

La partie garde les bateaux (position, vitesse, voyageurs), les places du quai et les voyageurs qui montent. Elle est ignorée si le parcours, le nombre de bateaux ou de places change. L'aide, le voyant « Montées » et le bilan parlent de bateaux.

## Pas encore fait

Pannes et maintenance, zone d'attente éditable, synoptique et caméras de suivi, réglages dans l'éditeur, import dans l'éditeur.

## Essai

`node tools/batterie.js --seulement=eau` (physique) et `--seulement=eau-gare` (gare en marche) ; parcours fictif `tools/banc/eau.js`.
