# Entretien et pannes

Quand la lire : usure, pannes, travaux, section « Maintenance » du pupitre, révision des trains et des bateaux.

## Commun à tous les types (`engine/noyau/entretien.js`)

- **`equipement({…})`** : un type déclare chaque équipement qui s'use (usure `G.wear[cle]`, panne = un champ de `G` nommé par `risque.panne`, travaux `fix` et `rev`). Le noyau fait le reste : usure (`useEquip`), tirage (`tirePanne`, loi de `ESTIME.tirage`), panne (`tombeEnPanne`), travaux (`JOBS`, `base.js`), cartes du pupitre (`cartesEntretien`, à la place de celles écrites dans `jeu.html`), bac à sable, sauvegarde, page du lieu (`profilEquip`, `repriseEquip`), annonce de reprise interdite pendant une panne.
- **Lois et travaux** : `USURES`, `TRAVAUX` (**ESTIMÉS**). Lift : dépannage 18 s, 250 €, révision 30 s, 450 €. Frein : 14 s, 200 € et 25 s, 350 €. Un dépannage retire 15 points d'usure, une révision la remet à zéro. Une seule équipe technique, une intervention à la fois.
- **Véhicules** : `useVehicule`, `etatVehicule`, `horsService`, `debutRevision`, `finRevision`. Tour et intervalle mesurés : `lapMesure`, `departMesure`.

## Montagnes russes (`montagnes-russes/etat.js`)

Chaîne du lift, voie, zones de freinage ; trains révisés au garage (`exploitation.js`). La panne d'un train est le défaut de lapbar.

## Parcours d'eau (`aquatique/entretien.js`)

- **Équipements présents seulement** : un par lift, l'entraînement de la gare (tapis, plateau ou roues ; aucun si la gare est un simple canal), un par ligne de frein. Lois, durées et coûts des montagnes russes (la gare : ceux du lift, **ESTIMÉ**).
- Un bateau passe bien plus souvent qu'un train : usure et probabilité par passage réduites selon l'intervalle possible, pour la même usure par minute qu'avec un train par minute (`PART_BATEAU`, **ESTIMÉ**).
- **Panne** : lift ou gare arrêté avec ses bateaux, frein resté serré ; les autres attendent derrière. Un convoyeur qui déverse sur un équipement arrêté s'arrête aussi, bouton `ATTEND` (`aquatique.md`, convoyeurs enchaînés). Passagers retenus par l'équipement : annonce au micro. Bouton du pupitre : `PANNE` ou `RÉVIS.`.
- **Révision d'un équipement** : refusée si un bateau avec des passagers s'y trouve ; il s'arrête pendant les travaux.
- **Bateaux** : usure par tour et avarie, table `ENTRETIEN` (`atelier.js`, **ESTIMÉE**) ; un bateau hors service tourne à vide. Avec un local à treuil : révision au local (`aquatique.md`).
- **Sans local** : révision sur l'eau, le long du quai, sans bouton, quand l'entrée est fermée et qu'il n'y a plus aucun visiteur. Gare en marche ou plateau : le joueur l'arrête, l'équipe révise ensemble tous les bateaux qui y sont, puis il la remet en marche pour les suivants. Gare à l'arrêt : le bateau à quai, puis en automatique il cède la place au suivant. 90 s et 80 € par bateau, dès 25 % d'usure (`REV_MIN`) : **ESTIMÉS**. La gare reste arrêtée pendant la révision.
- **Page du lieu** : `profilLieu`, `attenteLieu`, `repriseLieu` ; attraction jamais ouverte : `ESTIME.fiche` lit `SITE.water` (**ESTIMÉ**).

Micro-tests : `eau-pannes`, `eau-revision`, `eau-atelier`, `revision`, `estime-etats`. Dans les mini-sites d'eau, les pannes au hasard sont coupées sauf option `pannes`.
