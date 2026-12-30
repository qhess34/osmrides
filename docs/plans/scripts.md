# Scripts d'automatisme et rebroussements : étude (24/12/2026)

Demande du propriétaire (24/12) : un éditeur de scripts « type Scratch » dans l'éditeur (capteurs de présence des trains et bateaux, actions : changer un rail mobile de position, avancer ou reculer un train sur un frein, attendre…), pour préparer des attractions comme Pégase Express. **Ordre choisi (24/12) : « Scripts d'abord ».** Lot 1 codé en 0.27.0 : `docs/ref/scripts.md`.

## 1. Pégase Express dans OSM (API openstreetmap.org, lue le 24/12)

13 voies `roller_coaster=track` reliées, 877 m. Deux nœuds `railway=switch`, chacun suivi d'une impasse finie par `railway=buffer_stop`. Trajet déduit du sens et de l'alignement des voies :

| Étape | Voies | Sens du train |
|---|---|---|
| 1. grand parcours | 603283896 (244 m), 1231614703 (99 m), 1231614704 (104 m) | avant |
| 2. aiguillage A (n5727663554) par 937029857, puis impasse A | 603940635 (22 m, couverte) | avant, arrêt au butoir |
| 3. l'aiguillage A passe sur 937029858 ; retour | 603283897 (204 m) | **arrière** |
| 4. aiguillage B (n8682206543), tout droit dans l'impasse B | 1221389076 (18 m) | arrière, arrêt au butoir |
| 5. l'aiguillage B passe sur 937019290 ; retour | 937019290, 937019289, 1231614705, 1597045150, rail mobile 1597045151 | avant |

Trajet complet, impasses comptées deux fois : environ 915 m (longueur publiée : 928 m).

Manquent dans OSM : relation `type=site`, gare (`roller_coaster:track=station`), zones de frein, lift ou propulsion, file et sortie ; `fixme=layer` sur quatre voies. Hauteurs absentes.

## 2. Ce que le moteur sait faire et ce qui manque

- **Existe** : rails mobiles à positions, verrouillés tant qu'un train y est ou s'en approche (`rails-mobiles.js`) ; zones de freinage avec roues ou chaîne ; aiguillage du garage ; import des nœuds à trois branches ; marche arrière, mais seulement pour le garage.
- **Manque** : (a) un circuit qui change de sens (l'import refuse tout circuit qui n'est pas une boucle simple) ; (b) capteurs et scripts.

Les deux sont indépendants : un script sans (a) sert déjà sur les attractions actuelles, mais ne suffit pas à Pégase.

## 3. Circuit à rebroussement : proposition

« Déplier » le trajet : le moteur garde une seule abscisse `s` et une seule boucle ; l'impasse y figure deux fois (aller, retour) et un repère de **rebroussement** marque le butoir. À ce point le train change de sens : l'ancien arrière devient l'avant. Physique, cantons, lifts et zones restent ceux d'aujourd'hui. À ajouter : le sens de dessin du train, et le fait que l'aller et le retour d'une impasse sont la même voie (un seul train).
Autre voie, écartée : un vrai réseau de tronçons. Plus général, mais tout le moteur (cantons, zones, éditeur, sauvegarde) serait à reprendre.

## 4. Scripts : proposition

Un script = un déclencheur, puis des blocs à la suite. Rangés dans `GAME.site.scripts` en JSON strict (données validées par le schéma, jamais du code exécuté).

| Famille | Blocs |
|---|---|
| Déclencheurs | quand un train **arrive sur** / **a quitté** un capteur ; quand un train est **arrêté** dans une zone ; à l'ouverture |
| Actions | mettre un **rail** (ou aiguillage) en position … ; **frein** : serrer, relâcher ; **avancer** / **reculer** dans une zone à … m/s jusqu'à (capteur, butoir, zone suivante) ; attendre … s |
| Attentes et conditions | attendre que (capteur libre ou occupé, rail en position, canton libre) ; si … sinon … |

- **Capteur** : un point de la voie posé par un clic sur la carte, nommé ; allumé tant qu'un véhicule est dessus. Propre au jeu : aucun équivalent OSM connu.
- **Par zones, jamais par train** (règle du dépôt) : « reculer » vise la zone, pas « le train 2 ».
- **Les sécurités passent toujours avant** : un script ne peut ni bouger un rail sous un train, ni envoyer un train dans un canton occupé ; le bloc attend que ce soit possible et l'éditeur affiche pourquoi. L'arrêt d'urgence suspend les scripts.
- **Pupitre** : scripts actifs en Auto ; en Manuel, le joueur fait les mêmes gestes au bouton.
- **OSM d'abord** : un aiguillage suivi d'un butoir donne un script tout prêt, que l'éditeur permet de modifier.
- Sauvegarde : la partie garde le bloc en cours de chaque script.

Exemple, impasse A :

```
quand un train est arrêté dans « Impasse A »
  attendre 2 s
  mettre « Aiguillage A » en position « Retour »
  attendre que le canton « Retour » soit libre
  reculer dans « Impasse A » à 3 m/s jusqu'à la zone suivante
  attendre que le capteur « Sortie A » soit libre
  mettre « Aiguillage A » en position « Arrivée »
```

## 5. Éditeur

Fenêtre « Scripts » : palette de blocs à gauche, script à droite, blocs glissés et emboîtés, valeurs choisies dans des listes (rails, zones, capteurs existants). Un clic sur un rail, une zone ou un capteur de la carte remplit le bloc. Pendant l'essai, le bloc en cours est surligné et les capteurs s'allument. Fait maison, sans bibliothèque (règle « aucune dépendance »).

## 6. Découpage proposé

1. **Capteurs et moteur de scripts**, sur les rails mobiles et freins actuels ; script en liste simple dans l'éditeur ; banc d'essai.
2. **Blocs à glisser**, essai en direct.
3. (fait, 30/12) **Circuit à rebroussement** : import (aiguillage et butoir), marche arrière sur le circuit, dessin ; mini-site synthétique du banc avec une impasse.
4. (fait, 30/12) **Pégase Express** : aiguillages commandés par deux scripts visibles dans l'éditeur (`docs/pegase-express-notes.md` du dépôt des parcs).

## 7. À décider par le propriétaire

1. Ordre : scripts d'abord (1, 2, 3, 4), ou rebroussement d'abord (3, 1, 2, 4) pour voir Pégase rouler plus tôt avec un automatisme fixe.
2. En Manuel : le joueur commande lui-même aiguillage et marche arrière au pupitre (aujourd'hui aucune marche arrière au pupitre hors garage, #58), ou l'impasse reste automatique.
