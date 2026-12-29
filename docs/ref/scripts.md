# Scripts d'automatisme et capteurs

Depuis 0.27.0 (propriétaire, 24/12). Étude et lots suivants : `docs/plans/scripts.md`. Code : `engine/noyau/scripts.js` (format, exécution), `schema-scripts.js` (données acceptées), `editeur-scripts.js` (fenêtre « Scripts et capteurs »).

- **Capteur** : point de la voie posé par un clic, allumé tant qu'un train ou un bateau est dessus (de l'avant à l'arrière). Propre au jeu, sans équivalent OSM. Se glisse le long de la voie. Voies qui se croisent : la plus haute sous le clic.
- **Déclencheurs** : les scripts démarrent ; un véhicule passe au capteur (son avant l'atteint), l'a quitté (son arrière l'a dépassé), s'arrête dans une zone. Un passage pendant que le script tourne est traité ensuite (9 au plus).
- **Blocs** : rail (ou appareil du garage) en position ; frein : activer (retient), désactiver (laisse repartir ; mots du propriétaire, 29/12), laisser passer un seul véhicule, ou faire avancer, reculer, arrêter pendant x s (1,5 m/s, ESTIMÉ ; `G.zc`) ; attendre un temps ; attendre un capteur, une zone, un rail ; si … sinon.
- **Sécurités** : un script demande, le verrou du rail et le cantonnement décident. Demande refusée : le bloc attend, réessaie toutes les 0,5 s, et la raison s'affiche dans l'éditeur (au journal après 30 s, ESTIMÉS).
- **Freins** : `G.zs[zone]` = véhicules retenus par un script ; la zone reste en AUTO. Zone passée en MANU au pupitre : le joueur est maître.
- **Arrêt d'urgence** : scripts figés. **Manuel** : scripts arrêtés, retenues levées ; ils repartent du début en Auto. **Sauvegarde** : bloc en cours de chaque script (`G.scr`).
- **Nouveau type d'attraction** : déclarer `extension({scripts:{vehicules, zones, rails}})`, voir la tête de `scripts.js`.

**Avancer / reculer** : le train recule au plus jusqu'au début de sa zone, et seulement si aucun train n'est derrière lui dans le canton ; il avance au-delà du frein seulement si la section suivante est libre. Le temps compte dès qu'un train est dans la zone. À la fin du bloc, la zone reprend son état (automatique ou activé). Pas de marche arrière sur une zone à chaîne, sans moteurs, ni pour les bateaux.

**Éloignement par capteurs** (propriétaire, 29/12) : capteur A juste après le frein, capteur B à la distance voulue ; « passe au capteur A » : activer le frein ; « a quitté le capteur B » : le désactiver. Bateaux : un frein cité dans un script actif n'obéit plus qu'aux scripts (ni nombre de bateaux admis, ni éloignement en mètres ; `scrFrein`) ; l'attente avant une descente reste. En Manuel, la règle ordinaire revient. « Laisser passer un seul » ne convient pas : les bateaux déjà en route au démarrage faussent l'écart.

Pas encore possible : repartir en arrière vers une autre voie (lot 3, circuit à rebroussement), commander le lift, le départ de la gare (jamais : séquence de sécurité), glisser les blocs (lot 2). Renommer une position de rail utilisée dans un script : le bloc affiche « introuvable », à choisir de nouveau.
