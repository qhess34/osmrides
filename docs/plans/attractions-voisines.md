# Attractions voisines dessinées avec leurs vrais graphismes (24/12/2026)

Demande du propriétaire (24/12) : « si une autre attraction qui a été créée est présente sur l'attraction à laquelle on joue, ajoute ses graphismes (sans l'animation, trains, ...) ».

## Choix (cadre caché, dessin vectoriel)

1. Une image figée par un outil serait légère, mais floue au zoom et périmée en silence dès que la voisine change : refusée.
2. Des données de dessin exportées resteraient nettes, mais demandent un outil à relancer et un second code de dessin à tenir.
3. Retenu : après le démarrage, chaque voisine du catalogue est lue dans un cadre caché de la même page (marche sous `file://`), avec ses fichiers actuels et ce même moteur, sans démarrage, partie ni sauvegarde.
4. Le cadre dessine dans le contexte de la page, avec sa caméra : traits vectoriels nets à tout zoom, toujours à jour, aucun fichier en plus dans les jeux.
5. Une couche figée garde le dessin entre deux images ; seuls les objets placés au-dessus d'un objet d'ici sont triés un par un.

## Règles

- **Placement** : objets OSM communs aux deux jeux de données (même identifiant, même nombre de points, trois au moins), écart médian. Écart aux origines des fiches du Parc Astérix : 5 cm au plus.
- **Sur la carte** : un tiers au moins de sa voie (ESTIMÉ) se trouve là où l'attraction jouée a des données OSM ; ailleurs le sol est nu, elle n'est pas dessinée.
- **Dessiné** : voie, supports, lift, freins, passerelles, tunnels, ombres, sol de gare, images posées dans l'éditeur (`GAME.decors`). Bâtiments, chemins, eau et arbres restent ceux de l'attraction jouée.
- **Retiré** : véhicules, opérateurs, visiteurs, sons, simulation (crochet `figer` de chaque type). Le tracé simplifié (`OSM.others`) et le canal OSM d'une voisine dessinée ne sont plus tracés.
- **Ordre vertical** : liste triée commune (rang OSM, puis hauteur : `docs/ref/decor.md`).
- **Voisine absente, illisible, incomplète ou hors de la carte** : cadre retiré, rien ne change ; la raison est dans `VOISINES_REFUS`.
- `LIEU.origines`, s'il existe, évite de lire les attractions à plus de 1 000 m.

## Mesures (Menhir Express, trois voisines, dessin logiciel sans carte graphique)

| | sans | avec |
|---|---|---|
| jeu prêt, ordinateur | 0,77 à 0,81 s | 0,81 s |
| jeu prêt, téléphone émulé (processeur / 4) | 4,06 s | 4,29 s |
| image, vue d'ensemble, ordinateur | 60 ms | 67 ms |
| image, vue proche, ordinateur | 25 ms | 40 ms à l'arrêt, 28 ms en glissant |
| image, vue d'ensemble, téléphone émulé | 414 ms | 436 ms |
| image, vue proche, téléphone émulé | 168 ms | 172 ms |

Plus longue tâche pendant l'arrivée des voisines : 0,1 s sur ordinateur, 0,75 s sur le téléphone émulé (0,5 s au démarrage du jeu lui-même).
Les voisines apparaissent ensuite, partie déjà jouable : 5 à 10 s après l'ouverture sur ordinateur, environ 45 s sur le téléphone émulé. Aucune mesure sur un vrai téléphone.

## Limites

- Partie d'une voie voisine hors des données OSM importées : dessinée sur l'herbe nue.
- Portillons et mobilier de quai des voisines non dessinés ; les toits de gare des voisines ne s'effacent pas au zoom.
- Une attraction absente du catalogue garde son tracé simplifié.
- Mémoire : un moteur chargé par voisine (non mesurée sur téléphone).
