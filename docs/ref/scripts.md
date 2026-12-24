# Scripts d'automatisme et capteurs

Depuis 0.27.0 (propriétaire, 24/12). Étude et lots suivants : `docs/plans/scripts.md`. Code : `engine/noyau/scripts.js` (format, exécution), `schema-scripts.js` (données acceptées), `editeur-scripts.js` (fenêtre « Scripts et capteurs »).

- **Capteur** : point de la voie posé par un clic, allumé tant qu'un train ou un bateau est dessus (de l'avant à l'arrière). Propre au jeu, sans équivalent OSM. Se glisse le long de la voie. Voies qui se croisent : la plus haute sous le clic.
- **Déclencheurs** : les scripts démarrent ; un véhicule arrive sur un capteur, l'a quitté, s'arrête dans une zone. Un passage pendant que le script tourne est traité ensuite (9 au plus).
- **Blocs** : rail (ou appareil du garage) en position ; frein : retenir, laisser repartir, laisser passer un seul ; attendre un temps ; attendre un capteur, une zone, un rail ; si … sinon.
- **Sécurités** : un script demande, le verrou du rail et le cantonnement décident. Demande refusée : le bloc attend, réessaie toutes les 0,5 s, et la raison s'affiche dans l'éditeur (au journal après 30 s, ESTIMÉS).
- **Freins** : `G.zs[zone]` = véhicules retenus par un script ; la zone reste en AUTO. Zone passée en MANU au pupitre : le joueur est maître.
- **Arrêt d'urgence** : scripts figés. **Manuel** : scripts arrêtés, retenues levées ; ils repartent du début en Auto. **Sauvegarde** : bloc en cours de chaque script (`G.scr`).
- **Nouveau type d'attraction** : déclarer `extension({scripts:{vehicules, zones, rails}})`, voir la tête de `scripts.js`.

Pas encore possible : avancer ou reculer un train à une vitesse choisie (lot 3, circuit à rebroussement), commander le lift, le départ de la gare (jamais : séquence de sécurité), glisser les blocs (lot 2). Renommer une position de rail utilisée dans un script : le bloc affiche « introuvable », à choisir de nouveau.
