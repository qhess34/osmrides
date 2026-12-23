# Parcours aquatiques (`engine/aquatique/`)

Quand la lire : bateaux, bouées, montées à tapis ou à planches, descentes, gerbes. Étude et plan : `docs/plans/aquatique.md`.

Couche `SITE.extensions=['aquatique']` : de `voies/` elle ne prend que le tracé (`trace.js`). Ni cantons, ni garage, ni zones au pupitre (propriétaire, 23/12).

| Fichier | Rôle |
|---|---|
| `bateaux.js` | réglages `EAU`, tronçons, mouvement des bateaux, attente avant descente, gouttes (`GERBES`) |
| `dessin.js` | canal, tapis et planches, glissière, écume, bateaux, gerbes, ombres |

## Données

`SITE.water = { sections, boats, boat: { shape: 'buche' | 'bouee', len, width, seats }, current, belt, stationSpeed, dwell, friction, splash, drag, channel }`
`sections` : `{ t: 'station' | 'lift' | 'drop', s0, s1, belt: 'tapis' | 'planches' }` ; ailleurs, canal. Toutes les valeurs par défaut sont **estimées** (OSM ne les donne pas).

## Règles

- Canal : le bateau rejoint la vitesse du courant. Montée : vitesse du tapis. Gare : arrêt `dwell` secondes.
- Descente : gravité selon la pente de la voie, moins le frottement ; à la réception, freinage par l'eau et gerbe.
- **Avant une descente**, le bateau attend en haut tant qu'un autre est entre ce point et la fin de la gerbe (plus une longueur de bateau).
- Deux bateaux ne se chevauchent jamais (le suivant reste derrière).
- Dessin : aucun support ni toit ; une ombre quand la voie est en hauteur.

## Pas encore fait

Visiteurs à bord, quai, file, pupitre, pannes, sauvegarde, réglages dans l'éditeur, lecture d'OSM.

## Essai

`node tools/batterie.js --seulement=eau` (`tools/banc/eau.test.js`, parcours fictif `tools/banc/eau.js`).
