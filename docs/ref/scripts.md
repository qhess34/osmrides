# Scripts d'automatisme et capteurs

Depuis 0.27.0 (propriétaire, 24/12). Étude et lots suivants : `docs/plans/scripts.md`. Code : `engine/noyau/scripts.js` (format, exécution), `schema-scripts.js` (données acceptées), `editeur-scripts.js` (fenêtre « Scripts et capteurs »).

- **Capteur** : point de la voie posé par un clic, allumé tant qu'un train ou un bateau est dessus (de l'avant à l'arrière). Propre au jeu, sans équivalent OSM. Se glisse le long de la voie. Voies qui se croisent : la plus haute sous le clic.
- **Déclencheurs** : les scripts démarrent ; un véhicule passe au capteur (son avant l'atteint), l'a quitté (son arrière l'a dépassé), entre dans un frein, la gare ou un lift, en sort (repéré à son avant) ou s'y arrête, sans capteur (propriétaire, 29/12 ; `entre`, `sort`, `arret`). Un passage pendant que le script tourne est traité ensuite (9 au plus).
- **Blocs** : rail (ou appareil du garage) en position ; frein : activer (retient), désactiver (laisse repartir ; mots du propriétaire, 29/12), laisser passer un seul véhicule, ou faire avancer, reculer, arrêter pendant x s (1,5 m/s, ESTIMÉ ; `G.zc`) ; lift : arrêter, remettre en marche (`G.zl`, `liftScript` ; propriétaire, 29/12) ; attendre un temps ; attendre un capteur, une zone, un rail ; si … sinon.
- **Sécurités** : un script demande, le verrou du rail et le cantonnement décident. Demande refusée : le bloc attend, réessaie toutes les 0,5 s, et la raison s'affiche dans l'éditeur (au journal après 30 s, ESTIMÉS).
- **Freins** : `G.zs[zone]` = véhicules retenus par un script ; la zone reste en AUTO. Zone passée en MANU au pupitre : le joueur est maître.
- **Arrêt d'urgence** : scripts figés. **Actifs en Auto seulement** (propriétaire, 29/12) : pupitre en Manuel, scripts arrêtés, freins et lifts relâchés ; ils repartent du début en Auto ; la fenêtre « Scripts » dit lequel des deux est en cours. **Sauvegarde** : bloc en cours de chaque script (`G.scr`).
- **Nouveau type d'attraction** : déclarer `extension({scripts:{vehicules, zones, rails}})`, voir la tête de `scripts.js`.

**Lift** : le bloc arrête le lift jusqu'au bloc « remettre en marche » ; un véhicule engagé y reste, le suivant attend au pied. Trains : lift en MANU au pupitre, le joueur est maître ; pas de départ de gare lift arrêté. L'éditeur nomme freins, lifts et gare sur la carte (bateaux : `tronconsNommes`, `aquatique/bateaux.js` ; trains : `freins`).

**Avancer / reculer** : le train recule au plus jusqu'au début de sa zone, et seulement si aucun train n'est derrière lui dans le canton ; il avance au-delà du frein seulement si la section suivante est libre. Le temps compte dès qu'un train est dans la zone. À la fin du bloc, la zone reprend son état (automatique ou activé). Pas de marche arrière sur une zone à chaîne, sans moteurs, ni pour les bateaux.

**Éloignement par capteurs** (propriétaire, 29/12) : capteur A juste après le frein, capteur B à la distance voulue ; « passe au capteur A » : activer le frein ; « a quitté le capteur B » : le désactiver. Bateaux : mode des freins « par scripts et capteurs » ou « par cantons » (ce dernier arrête tous les scripts), voir `aquatique.md` ; en mode scripts le nombre de bateaux admis ne compte plus ; l'attente avant une descente reste. En Manuel, la règle ordinaire revient. « Laisser passer un seul » ne convient pas : les bateaux déjà en route au démarrage faussent l'écart.

Pas encore possible : repartir en arrière vers une autre voie (lot 3, circuit à rebroussement), le départ de la gare (jamais : séquence de sécurité), glisser les blocs (lot 2). Renommer une position de rail utilisée dans un script : le bloc affiche « introuvable », à choisir de nouveau.
