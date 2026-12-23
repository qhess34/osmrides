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

- Canal : le bateau rejoint la vitesse du courant. Montée : vitesse du tapis. Gare : arrêt `dwell` secondes.
- Descente : gravité selon la pente de la voie, moins le frottement ; à la réception, freinage par l'eau et gerbe.
- **Avant une descente**, le bateau attend en haut tant qu'un autre est entre ce point et la fin de la gerbe (plus une longueur de bateau).
- Deux bateaux ne se chevauchent jamais (le suivant reste derrière).
- Dessin : aucun support ni toit ; une ombre quand la voie est en hauteur.

## Gare

Un bateau à l'arrêt. Débarquement du côté opposé à la file, puis sortie par les chemins. Une place d'attente par siège derrière les portillons, côté file (`SITE.board.via`). Portillons au bouton seulement ; départ refusé portillons ouverts, débarquement ou embarquement en cours, arrêt d'urgence. En auto : départ seul, portillons refermés. Planchers et distances **estimés** (pas encore lus dans OSM). `water.quai: false` : pas de gare (essais de la physique).

## Sauvegarde et aide

La partie garde les bateaux (position, vitesse, voyageurs), les places du quai et les visiteurs qui montent. Elle est ignorée si le parcours, le nombre de bateaux ou de places change. L'aide, le voyant « Montées » et le bilan parlent de bateaux.

## Pas encore fait

Pannes et maintenance, zone d'attente éditable, synoptique et caméras de suivi, réglages dans l'éditeur, lecture d'OSM.

## Essai

`node tools/batterie.js --seulement=eau` (physique) et `--seulement=eau-gare` (gare) ; parcours fictif `tools/banc/eau.js`.
