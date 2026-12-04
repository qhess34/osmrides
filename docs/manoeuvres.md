# Manœuvres communes à toutes les attractions

Ce document est la référence unique pour tout ce qui déplace un train hors du circuit normal : aiguillage, pont transbordeur, garage, marche arrière.
Chaque attraction décrit son installation dans `SITE.yard` (configuration) ; le moteur applique les règles ci-dessous sans rien savoir de l'attraction.
Une nouvelle attraction ne réécrit pas ces règles : elle déclare ses voies et ses positions.

## Modèle : zones toutes équivalentes (propriétaire, 20/11, issue #36)

- Le circuit est une suite de **zones d'attente** dans l'ordre de marche : gare `St`, puis **zones de freinage `B1…Bm`, toutes ordinaires**, affichées « Frein 1…m » au pupitre, dans l'éditeur et dans le journal (propriétaire, 26/11, #57 point 4 : il n'existe ni « frein final » ni « frein avant gare ») ; chacune a un **point d'arrêt** de l'avant du train (`zStop(z)` : `S_ST`, `BLK[k-1]`, `S_HOLD`, `S_PSB`) = **fin de la zone lue dans OSM**. La **gare est une zone d'attente comme les autres** ; le lift retient en haut le train qui en sort.
- **Règle commune : chaque zone de freinage retient son train tant que la section suivante n'est pas libre** (canton, rail du pont, zone suivante ou gare). Repères internes (`engine/montagnes-russes/train.js`) : `B1…Bn` = zones suivies d'un canton (`BLK`, `BI(z)`), `ZF` = `B<n+1>` dernière zone avant la gare ou le rail du pont (`S_BRK` → `S_HOLD` ; pont droit : `S_HOLD` au bout du rail de transfert, `tr1` − `yard.post` ; aiguillage en amont de la gare commençant dans la zone : 0,6 m avant lui, ESTIMÉ), `ZP` = `B<n+2>` zone entre le rail du pont et la gare (repères OSM `pre0`/`pre1`, seulement s'ils existent). Anciens ids `Fin` / `Pre` : lus dans `SITE.yard.at`, `SITE.zones`, `SITE.catwalks` et les sauvegardes (`Z_OLD`), jamais réécrits ; `SITE.holdBack`, `SITE.preBrake` (et `GAME.site`) : ignorés.
- Le **garage** (aiguillage, plaque, pont transbordeur) est branché sur **une zone d'attente quelconque**, `SITE.yard.at` = `'St'` ou `'B<k>'` (alias compatibles : `'station'` = `St`, `'brake'` / `'Fin'` = `ZF`, `'Pre'` = `ZP`) : zone de raccordement `YZ`, point de raccordement `ANCH` = son point d'arrêt, zone porteuse `CARR` = `YZ` (pont droit : `RB`). Les règles ci-dessous (entrée, sortie, cantonnement, retenue) ne dépendent que de cette zone.
- **Cantonnement du garage** : un train du garage qui occupe ou va occuper le raccordement (`yardBusy`) occupe **le canton qui mène à la zone de raccordement** (`yardBlocks(self, b)`, fin de canton `Y_CEND` : point d'arrêt d'une zone suivie d'un canton, ou fin du circuit pour `ZF` / `ZP`) ; raccordement en gare : il occupe la gare (`stationBusy`).
- **Sortie du garage** (`anchorFree`) : la place d'arrivée est libre si aucun train ne roule dans le canton qui mène à la zone (depuis le point d'arrêt de la zone d'attente précédente, `prevStop` ; haut du lift pour `B1`) et si aucun train n'est arrêté sur la place ; un train arrêté à la zone précédente y est retenu par le cantonnement et ne bloque pas. Raccordement en gare : gare vide, aucun train qui y entre. Le train sorti est posé arrêté au point d'arrêt de la zone, dans l'état de cette zone (`placeAt`, `engine/state.js`, le même que pour les places de départ `TRAIN_SPOTS`), puis la zone le relâche selon ses règles.
- **Entrée au garage** : train **vide** arrêté au point d'arrêt de la zone de raccordement (`atAnchor`) ; en gare, portillons fermés et sécurités verrouillées en plus.
- **Limites** : pont transbordeur droit (`traverser`) seulement sur `ZF` (sa géométrie suit le rail de transfert OSM) ; un garage branché en hauteur garde des voies dessinées au niveau de la gare (`ST_Y`) : à revoir le jour où une attraction en a besoin. Essai : `node tools/yard-zone.js <site> <zone>` (aiguillage ESTIMÉ posé en mémoire sur une zone de freinage, entrée et sortie d'un train, aucune collision) ; `node tools/yard-zone.js <site> <zone> back` (aiguillage en amont, ci-dessous).
- **Aiguillage en amont d'une zone de freinage** (issue #38) : `yard.back:true` se branche en gare ou sur toute zone d'attente (les moteurs de la zone ne sont plus commandés en marche arrière au pupitre depuis #58 : l'entrée se commande à la voie). Train vide arrêté au point d'arrêt de la zone (MANU, freins serrés puis relâchés), appareil sur la voie : **« Envoyer le train » de la voie** = recul jusqu'à l'aiguillage puis dans la voie ; refusé appareil sur P ou en mouvement, freins de la zone serrés. Sortie : « Envoyer le train », le train avance jusqu'au point d'arrêt de la zone, qui le relâche ensuite selon ses règles (l'appareil est derrière lui : Avancer permis, la zone ne retient pas). `a` / `b` mesurés en remontant le circuit depuis ce point d'arrêt ; `a` doit dépasser une longueur de train (avertissement console sinon). Retenue : dernière zone d'attente avant l'appareil (frein de bloc précédent ; s'il n'y en a pas, la gare : départ refusé).

## Vocabulaire

| Terme | Sens dans le jeu |
|---|---|
| Circuit | La boucle principale (gare → lift → parcours → zones de freinage → gare). Abscisse `s`. |
| Point de raccordement | Point d'arrêt de la zone d'attente où l'on peut quitter la boucle (`at` : `'St'` gare, `'B<k>'` ; alias `'station'`, `'brake'`, `'Fin'`, `'Pre'`). |
| Appareil de voie | Ce qui relie le circuit aux voies de garage : aiguillage (2 positions) ou pont transbordeur / rampe coulissante (N positions). |
| Position | Une valeur de l'appareil : `P` (circuit, voie principale) ou `1…n` (voie de garage n°k). |
| Tronçon de liaison | Voie courte entre le point de raccordement et l'appareil. |
| Voie de garage | Voie en impasse où l'on range un ou plusieurs trains. |
| Canton | Portion de voie qu'un seul train peut occuper. Le tronçon de liaison et chaque voie de garage sont des cantons. |
| Lift | Règle par défaut (propriétaire, 2026-11-15) : un seul train sur le lift ; le suivant, parti de la gare, attend au pied du lift. Le train arrivé en haut y est retenu (chaîne arrêtée pour lui) tant que la zone de freinage suivante (1re zone suivie d'un canton, sinon `ZF`) est occupée. |

## Modèle de voies (`SITE.yard`)

```
yard: {
  at: 'St' | 'B<k>', // zone d'attente de raccordement (alias 'station' = 'St', 'brake' / 'Fin' = ZF, 'Pre' = ZP)
  device: 'switch' | 'table',     // aiguillage à 2 positions ou pont transbordeur à N+1 positions (P, 1…n)
  a, b,                           // l'appareil occupe le circuit de raccordement+a à raccordement+b (m)
  slide, side, len,               // course du chariot (m), côté du garage (-1/1), longueur dessinée du chariot
  lanes: [ {name, pts, cap, off}, … ], // voies : tracé (pts[0] = entrée de la voie), capacité (défaut : ce qui tient), décalage du chariot pour cette voie (défaut slide × k)
  move: { v: 2.4, t: 3 },         // vitesse de manœuvre (m/s) et durée d'un déplacement de l'appareil (s) — estimées
  devName, devLabel               // facultatif : nom au pupitre (« Aiguillage ») et dans une phrase (« l'aiguillage »)
}
```

Le tronçon de transfert de chaque voie est calculé par le moteur : courbe en S du circuit (raccordement + `a`) jusqu'à `pts[0]`.
L'appareil est un chariot qui coulisse à l'opposé du garage et porte le tronçon du circuit et le tronçon de transfert : en position `k`, le transfert de la voie `k` est en place.
Le train ne reste jamais sur le chariot pendant qu'il bouge : il franchit l'appareil une fois celui-ci en place (`table` : un seul tronçon de transfert dessiné, celui de la voie visée).
Zeus = `device: 'switch'`, 1 voie (trains en file, capacité calculée : 1). Trace du Hourra = `device: 'traverser'` (ci-dessous), 6 voies (un train par voie).
Lecture dans OSM : la fiche d'import déduite reconnaît voies de garage, rails mobiles et nœud à trois branches, et propose l'appareil, la zone de raccordement et le sens d'entrée (`docs/ref/import-osm.md`, « Garage et aiguillage ») ; le reste de `SITE.yard` reste écrit dans le jeu.

### Pont transbordeur droit qui emporte le train (`device: 'traverser'`)

```
yard: {
  at: 'brake', device: 'traverser',
  side: 1,                 // côté du garage (1 = droite du sens de marche) ; le rail mobile du parcours sort du circuit du côté opposé
  gap: 3.2,                // écart entre les axes des rails A (circuit) et B (garage) sur le chariot
  pre: .6, post: .6,       // rail au-delà du train arrêté au point de raccordement (arrière, avant) : rail = un train + pre + post
  laneGap: .8,             // jeu entre le bout du rail du chariot et le début des voies
  rails: {…},              // facultatif : positions des rails mobiles réglées sur la carte de l'éditeur (ci-dessous)
  lanes: [ {name, d, len, cap}, … ],  // voies droites parallèles aux rails ; d = distance de l'axe du circuit à l'axe de la voie
  move: { v: 1.8, vc: .6, t: 4 },     // vitesse des trains, vitesse du chariot (m/s), durée minimale d'un déplacement (s)
  retract: { d: 3.2, name: 'Rail mobile du parcours', short: 'Rail parcours', rest: 1 }  // facultatif : rail mobile du parcours escamotable, indépendant du chariot (ci-dessous)
}
```

**Pont à rail unique (`single: true`, OzIris ; propriétaire, 2026-11-15 : « c'est la voie du parcours qui vient chercher les trains au garage »).** Le chariot porte **un seul rail**, qui **est** le tronçon du circuit (fin de `ZF`) : pas de rail B distinct, pas de `gap`, pas de position `G`.
- Positions : `P` (`#yP`, rail en ligne avec le circuit) et `1…n` (`#y1…#yN`, le même rail face à la voie k ; le circuit est alors interrompu).
- Zone unique `RB`, nom `yard.railName` (défaut « Rail du pont ») : zone de freinage du circuit en `P` (**AUTO** par défaut, comme `RA` : un train s'y arrête, y est stocké et repart vers la gare dès qu'elle est libre ; MANU : freins `#zRB_k`, Avancer `#zRB_f`) **et** zone porteuse face à une voie (le train porté entre dans la voie par **« Envoyer le train »** de la voie, `#zL<k>_d` ; `#zRB_f` refusé tant qu'un train est porté face à une voie).
- Garer : Rail du pont en MANU, freins serrés (`#zRB_m`, `#zRB_k`) ; Départ (train vide) : il s'arrête sur le rail ; pont sur une voie libre (`#y<k>`, il emporte le train) ; relâcher (`#zRB_k`) puis `#zL<k>_d` (il recule dans la voie) ; `#yP` (rail vide), TOUT AUTO.
- Sortir : pont (vide) face à la voie (`#y<k>`), `#zL<k>_d` (le train avance sur le rail), `#yP` (dernier canton libre, `maxRun`) : il retrouve le circuit sur le rail et, zone en AUTO, repart vers la gare dès qu'elle est libre.
- Verrouillages : ceux du chariot ci-dessous (pas de mouvement avec un train qui roule sur le rail ou s'en approche, qui n'y est qu'en partie ou qui a des passagers ; voie occupée ; retour en `P` refusé si un train **roule** dans le dernier canton **en amont** du pont (un train arrêté à `ZF` ne l'empêche pas, il y reste retenu par le cantonnement, propriétaire 2026-11-17) ; un train déjà passé au-delà du pont (`ZP`, gare) ne l'empêche pas : le rail du pont, zone de freinage, retient le train remis en ligne jusqu'à ce que la section suivante se libère) ; rail hors de `P` : les trains du circuit s'arrêtent avant le pont (`ZF` en AUTO), le cantonnement retient les suivants ; un train porté ne tient le dernier canton pour occupé que si le rail est en `P` (voir « Train porté et cantonnement ») ; l'arrêt d'urgence fige le chariot. Synoptique : un seul rail, circuit coupé tant que le rail n'est pas en `P`.
- Vérifié par `tools/check.js oziris` (garer dans la voie 3, sortir les voies 1 et 2 ; refus : rail commandé pendant qu'un train y roule, train du circuit retenu rail hors de `P`, retour en `P` refusé avec un train qui roule dans le dernier canton (`refuseRollingLast`), autorisé avec un train arrêté avant le pont qui reste retenu (`backStopped2`, `held1`), arrêt d'urgence).

**Voies en amont du pont (`rev: true`, OzIris).** Les voies partent du bord amont du chariot, à côté du circuit, à contre-sens : le train porté entre dans la voie en **marche arrière** et en ressort en **marche avant**, les deux au **Dispatch** de la voie (`#zL<k>_d`), qui choisit le sens. Le moteur garde ses abscisses et ses verrouillages ; seule la géométrie (l'avant du train est en u = 2·G_B − g) est retournée.

**Rail mobile du parcours escamotable (`retract`, Trace du Hourra, prioritaire sur la description à deux rails ci-dessous).** Deux éléments mobiles indépendants :
- rail mobile du parcours (rail du circuit, zone de freinage) : deux positions seulement, sur le circuit (`#yA0`) ou retiré de `d` m à l'opposé du garage (`#yA1`) ; il ne porte jamais de train vers les voies ;
- chariot du rail du chariot (rail de garage, porte le train) : `G` (`#yG`, rail du chariot en ligne) ou face à la voie k (`#yk`) ; pas de position `P` (pas de `#yP`) ; au départ face à la voie `rest`.
- Verrouillages : le rail du chariot ne vient en ligne que si le rail mobile du parcours est retiré (et immobile) ; le rail mobile du parcours ne revient sur le circuit que si le chariot n'est ni en ligne ni en mouvement ; le rail mobile du parcours ne bouge pas si un train y est, y roule ou s'en approche ; le chariot garde les verrouillages ci-dessous (train en partie dessus, qui roule, passagers) ; les trains du circuit ne passent que si le rail mobile du parcours est sur le circuit ou le rail du chariot en ligne (règle « à vide » inchangée) ; l'arrêt d'urgence fige les deux.
- Séquences : voir « Commandes au pupitre par zones » ci-dessous.

- Le chariot porte deux rails **droits et parallèles**, chacun long d'un train, posés sur une ligne droite du circuit (le train arrêté au point de raccordement y tient entier). Rail mobile du parcours = rail du circuit (zone de freinage), rail du chariot = rail de garage (freins et pneus).
- Positions : `P` (rail mobile du parcours en ligne), `G` (rail du chariot en ligne, bouton `#yG`), `1…n` (rail du chariot face à la voie k). La durée d'un déplacement dépend de la course.
- Le train arrêté sur le rail du chariot est **emporté** par le chariot (il suit le décalage du chariot à l'écran et dans la simulation). Il entre dans la voie en marche avant et en ressort en arrière jusque sur le rail du chariot (« Envoyer le train » de la voie).
- Rail du circuit hors ligne : les trains du circuit s'arrêtent avant le chariot ; seul un train vide conduit par AVANCER de la zone `ZF` roule sur le rail du chariot en ligne, et il n'en repart vers la gare que sur Rail du chariot AVANCER.
- Verrouillages propres : le chariot ne bouge pas si un train y roule, n'y est qu'en partie ou est en manœuvre ; il n'emporte qu'un train arrêté, vide, entièrement sur le rail du chariot ; il ne porte pas un train vers une voie occupée ; il ne remet un train sur le circuit (`G`) que si aucun train ne **roule** dans le dernier canton **en amont** du pont (train qui arriverait sur le rail) et que `maxRun` le permet ; un train **arrêté** à `ZF` ou avant le pont ne bloque pas (propriétaire, 2026-11-17, `anchorFree` dans `engine/sim.js` : seul `v ≥ 0,05 m/s` ou un train sur l'appareil bloque) : il est retenu par ses freins et le cantonnement tant que le rail du pont est occupé. **Le rail du chariot est aussi une zone d'attente temporaire** (propriétaire, 2026-11-17) : un train sur `ZP` ou en gare n'empêche pas le retour ; le train remis en ligne y reste freins serrés et n'avance que quand la section suivante est libre (cantonnement habituel). Vérifié par `tools/check.js` (`carHoldsAhead`).
- **Train porté et cantonnement** (propriétaire, 2026-11-17 : « la présence d'un train sur le chariot doit bloquer les sections précédentes uniquement si le chariot est sur le parcours ») : le train porté par le chariot (ou qui entre / sort d'une voie) ne compte dans le dernier canton que si le rail porteur est en ligne avec le circuit (`PC` : `G`, ou `P` pour un rail unique) ; chariot face à une voie ou en mouvement : il ne bloque pas. Un train du parcours franchit alors la dernière zone suivie d'un canton et est retenu à `ZF` avant le pont (aucun rail en ligne : `circIn`), jamais dans le vide ; avec un rail A escamotable sur le circuit, il roule sur le rail A comme d'habitude. Le retour du chariot en ligne avec un train est refusé tant qu'un train **roule** dans le dernier canton (« Dernier canton occupé ») ; une fois ce train arrêté à `ZF`, le retour est permis et il y reste retenu tant que le rail porteur est occupé. `engine/garage.js` `yardBlocks` ; `tools/check.js` ligne `carBlk:`.
- Chaque voie est un canton ; le rail du chariot en est un aussi.
- Dessin (issue #16) : les voies fixes sont dessinées jusqu'au bout du rail du chariot (jeu visuel 4 cm, le tablier passe dessous, comme pour le circuit) ; le jeu simulé `laneGap` ne change pas. Toutes les voies de garage (tous appareils) portent freins et pneus comme le circuit. Coaster inversé : le train garé ou porté est dessiné sous la poutre.
Au départ, tous les trains sauf le premier sont au garage (`SITE.trains[i].lane`, sinon première voie libre) ; voie demandée pleine ou absente : première voie libre ; garage plein : les trains suivants partent arrêtés sur les zones de freinage du circuit, dans l'ordre `ZP`, `ZF`, puis les zones suivies d'un canton de la dernière au premier (`TRAIN_SPOTS`, `engine/state.js`, issue #32). Nombre de trains au plus = `TRAIN_MAX` = 1 (gare) + places des voies de garage + ces zones ; au-delà, `SITE.trains` est tronqué (avertissement console) et l'éditeur refuse l'ajout (message des places, `editor/schema.js` `validate(g, {trainMax})`, 8 au plus).

### Positions des rails mobiles (`yard.rails`, osmrides#64, #69)

Réglées sur la carte de l'éditeur (format et édition : `docs/ref/editeur.md` « Rails mobiles ») ; absentes, les positions d'origine ci-dessus valent (P, G, voies 1…n, `retract`).
- **Un seul mécanisme** pour le pont transbordeur (deux rails), le rail unique et l'aiguillage coulissant : des **groupes** de rails ; un groupe de N rails = rails verrouillés ensemble, déplacés d'un bloc (un chariot les porte), chaque position du groupe vaut pour tous ses rails ; un groupe d'un rail = rail indépendant avec ses propres positions. Le moteur ramène les groupes au format par rail (`railsPerRail`, `engine/voies/garage.js`) : le rail du circuit porte les positions du bloc, les autres lui sont verrouillés.
- Groupes possibles selon l'appareil (`railsEd().lockable`) : pont à deux rails, les deux rails en un groupe (un chariot) ou en deux groupes (rail du circuit escamotable, `retract` : sa position en face du circuit et sa première position hors circuit, course `RET`) ; aiguillage coulissant (osmrides#72, propriétaire 27/11 : le groupement est un choix de l'éditeur, pas de la mécanique) : tronçon droit du circuit et tronçon en S en un groupe (un chariot, comportement d'origine) ou en deux groupes (`SWI`, `engine/voies/garage.js`) : tronçon droit seul, en ligne ou retiré (sa position à d = 0 et sa première position hors circuit, course `RET` ; pupitre `#yA0` / `#yA1`, action `ra`), tronçon en S seul avec ses positions (P = hors ligne, voies, positions sans voie en face). Deux groupes : circuit passant tant que le tronçon droit est en ligne, même si le S bouge ; le S ne vient sur une voie que si le tronçon droit est retiré ; le tronçon droit ne revient que si le S n'est ni sur une voie ni en mouvement ; aucun des deux en ligne : retenue comme hors de P (jamais de train dans le vide) ; chacun immobile tant qu'un train est sur l'appareil ou s'en approche. Rail unique : un groupe d'un rail (« Défaire le groupe » grisé avec sa raison, `railsEd().lockWhy`).
- Chaque position enregistrée du groupe porté par le chariot donne un décalage du chariot ; elle est **en face du circuit** (P : rail du circuit en ligne ; G : rail du chariot en ligne), **en face de la voie k** (pont : axe du rail sur l'axe de la voie ; aiguillage : tronçon en S en place, course `slide` ou `lanes[].off`), à 0,3 m près (ESTIMÉ, l'éditeur aimante exactement), sinon **non connectée** (pupitre `#yX1`, `#yX2`… : le chariot y va, aucun train ne peut entrer ni sortir, retenue comme hors de P). Les boutons du pupitre suivent l'ordre enregistré ; une voie sans position n'est plus desservie ; la position qui raccorde le circuit (P, ou G pour un pont à deux rails) est ajoutée si elle manque (avertissement).
- Structures sous le rail mobile (propriétaire 27/11, osmrides#68) : chariot, fosse du pont transbordeur et tronçon coulissant ne sont plus calculés ni dessinés ; seuls les objets OSM `man_made=structure` (`material`, `level` : <= 0 sous le rail, > 0 au-dessus) sont dessinés, fixes (`drawStruct`, `docs/ref/decor.md`) ; sans objet OSM, rien sous le rail mobile. `PIT_VA`, `PIT_VB` (`engine/voies/appareil.js`) ne servent plus qu'à l'espace balayé (passerelles, poteaux) ; plus de réglage de longueur, `post`, `laneGap` ni course dans l'éditeur.
- Verrouillages, retenue, cantonnement : inchangés.


### Passerelle solidaire d'un rail mobile (`yard.catwalks`)

`SITE.yard.catwalks` / `GAME.site.yard.catwalks` = `{<id de rail>: 'left' | 'right' | 'both'}` (format et éditeur : `docs/ref/editeur.md`). La passerelle de service est dessinée AVEC le rail, sur toute sa longueur : géométrie construite au repos (`CATW.yard`, `dessin.js`) puis décalée à chaque image du MÊME décalage que le rail, `railShift(id)` (`engine/voies/appareil.js`, utilisé aussi par `railsEd()`) : rail porté par le chariot (rail du chariot du pont, tronçon en S de l'aiguillage) = `devC()` + écart du rail ; rail du circuit escamotable ou tronçon droit de l'aiguillage = `raC()`. Un rail « retiré » emporte sa passerelle. Même hauteur, même style (caillebotis galvanisé, garde-corps, largeur `W` ; coaster inversé : plancher pleine largeur) et même rang de tri, même ombre que le tronçon du rail. Décor seulement (ni techniciens ni visiteurs). Absent / `'none'` : rien. Les passerelles de zone (`catwalks.side`) restent exclues des tronçons portés par un appareil. Appareils gérés : pont transbordeur (deux rails, rail unique) et aiguillage coulissant ; pas l'aiguillage rotatif ni `yard.back` (aucun rail réglable, `railsEd()` nul). Test : `passerelle-rail`.
## Principe de commande (décision du propriétaire, 2026-11-14)

**Le joueur ne commande pas les trains, il commande les zones.** Chaque zone de voie a ses actionneurs ; les trains réagissent à ce qui se trouve sous eux.

Code (0.1.0, `docs/ARCHITECTURE.md` D14) : tout ce document est propre aux montagnes russes (`engine/montagnes-russes/`) ; seul le **cantonnement** (occupation d'un canton, `dansCanton`) est dans la couche partagée `engine/voies/cantons.js`, **facultatif** : les montagnes russes l'activent (`voies:{cantonnement:true}`), un tram ou un bus pourra rouler à vue.

| Zone | Actionneurs au pupitre |
|---|---|
| Gare | freins liés au départ (pas de bouton) ; moteurs (pneus) commandés par le seul bouton Départ |
| Lift | AUTO / MANU puis, en MANU, marche / arrêt de la chaîne |
| Zones de freinage (Frein 1…m, rail du chariot) | freins serrés / relâchés (serrer arrête aussi les moteurs) ; moteurs : Avancer là où il y en a |
| Chariot / aiguillage | position (P ou voie k) |
| Voies de garage | un seul bouton, **« Envoyer le train »** (issues #11 et #61) : entrée ou sortie, sens déduit de la position de l'appareil ; freins automatiques, sans bouton |

Fait en T7 (ci-dessous). Les verrouillages restent valables.

**Complément du propriétaire** : les zones de freinage sont **automatiques** par défaut (cantonnement, anti-collision) ; chacune peut passer en manuel au pupitre, et revenir en auto.

## Commandes au pupitre par zones (T7, implémenté)

Le moteur découpe la voie en zones (`ZONES`, `tZone(t)` dans `engine/montagnes-russes/zones.js`) ; une commande agit sur le train qui se trouve dans la zone (`zoneCmd` dans `engine/voies/zones.js`, `act('zone', '<zone>:<cmd>')`).

| Zone | Id | Commandes | Mode |
|---|---|---|---|
| Gare | `St` | **aucun bouton** : plaque « Freins serrés / libres » (serrés tant qu'un train est à quai, relâchés par la seule séquence Départ) ; le train part au bouton **Départ** (vers le circuit, ou vers le garage aiguillage sur une voie) ; `St:f` est refusé avec renvoi au Départ | manuel |
| Lift | `Lift` | **AUTO / MANU** `m` (`#zLift_m`) puis, en MANU seulement, **marche / arrêt** `t` (`#zLift_t`, libellé = état : « EN MARCHE », « À L'ARRÊT » allumé ambre ; `on` / `off` acceptés) ; en AUTO `t` est refusé et le bouton est **grisé** (`disabled`, style sourd ; propriétaire, #67). AUTO : la chaîne démarre quand un train approche du pied du lift et s'arrête peu après son départ du sommet, vitesse lissée par rampes ; MANU : elle suit le bouton. Chaîne arrêtée : le train sur le lift y reste, départs bloqués. Constantes ESTIMÉES (`LIFT_AVANCE` 25 m, `LIFT_RAMPE_ACC` 3 s, `LIFT_RAMPE_FREIN` 2 s, `LIFT_APRES` 4 s) en tête de `exploitation.js` ; état `G.liftM` (MANU), `G.liftOff` (chaîne arrêtée en MANU) ; ancienne sauvegarde avec `liftOff` seul = MANU. Panne ou arrêt d'urgence : chaîne bloquée. | — |
| Zones de freinage « Frein 1…m » | `B1…Bm` (`#zB<k>_…`) | freins `k` (FREIN), Avancer `f` (AVANCER) ; zones suivies d'un canton : roues de propulsion **marche avant seule** (`drive:'fwd'`, propriétaire 2026-11-17) ; `ZP` : Avancer vers la gare | AUTO / MANU `m` |
| Rail mobile du parcours du pont droit (rail A, plaque « Rail parcours ») | `RA` | freins `k`, Avancer `f` | AUTO / MANU `m` |
| Rail du chariot (rail B, chariot) | `RB` | freins `k`, Avancer `f` (rail en ligne : vers la gare ; face à une voie : refusé, « Envoyer le train » de la voie) | manuel |
| Rail du pont (pont à rail unique, `single`) | `RB` | freins `k`, Avancer `f` (face à une voie : entrée par « Envoyer le train » de la voie) ; pas de `RA` | AUTO / MANU `m` |
| Voies de garage | `L1…Ln` | **« Envoyer le train »** `d` (`#zL<k>_d`, propriétaire, issues #11 et #61), seul bouton ; freins automatiques | manuel |
| Appareil | — | positions `#yP`, `#y1…#yN`, `#yG` (deux rails), rail mobile du parcours `#yA0`/`#yA1` ; rail unique : `#yP`, `#y1…#yN` seulement | manuel |

- **Pupitre (audit #58 points 6 à 9 et #61, 26/11)** : colonnes Mode | Freins | Moteurs ; un bouton = un effet visible ; pas de bouton en double. **Serrer les freins arrête aussi les moteurs de la zone** (`t.mv`, `t.fdrive`, `t.bgo`) : plus de bouton Arrêt (STOP) à côté des freins ; Arrêt `x` (ARRÊT) n'apparaît que sur une zone à moteurs **sans** freins (`SITE.zones.<z>.brake:false`). **Aucune marche arrière au pupitre** (`b` sans effet) : le garage se commande à la voie. Libellés en toutes lettres (FREIN, AVANCER, ENVOYER LE TRAIN), cibles ≥ 36 px (44 px avec la feuille mobile du jeu). Portillons, sécurités, Départ, arrêt d'urgence : inchangés.
- **Moteurs** : `SITE.zones = { <id ou groupe B / L> : {brake, drive} }`, `drive` = `true`, `'fwd'` (roues de marche avant seule) ou `false` ; au pupitre `true` et `'fwd'` donnent le même bouton Avancer. Défaut : freins et moteurs partout ; freins de bloc en `'fwd'` (propriétaire, 2026-11-17 ; disposition des roues ESTIMÉE).
- **Frein de bloc à roues (MANU)** : un train arrêté au frein n'en repart pas au seul relâchement ; **Avancer** (`#zB<k>_f`) le pousse (jusqu'à sa vitesse d'entrée dans la zone, relance ci-dessous, au moins `VPROP` = `PH.vmin`, ESTIMÉ, puis gravité quand sa queue a passé le frein), freins relâchés requis, refusé au journal si le canton suivant est occupé ou l'appareil hors de P (règle de départ) ; serrer les freins l'arrête tant qu'il n'a pas passé le frein. Sans roues (`drive:false`), le relâchement suffit (ancien comportement). En AUTO : inchangé (cantonnement). `engine/garage.js` `BDRV`, `engine/sim.js` `t.bst` / `t.bgo`.
- **Relance à la vitesse d'entrée** (propriétaire, issue #33, 20/11 : « les waiting freinent aussi, ils font repartir le train à la même vitesse si arrêté » ; `waiting`, `brake_run` et `moving` sont toutes des zones d'attente qui freinent) : un train **arrêté** à un frein de bloc qui en repart (AUTO quand le canton se libère, MANU au bouton AVANCER) est poussé par la zone jusqu'à la vitesse qu'il avait **en entrant** dans la zone (`t.bvin`, relevée au début de zone `BZ0`), ramenée à `trim.v` si la zone ralentit les trains, au moins `VPROP` ; accélération des roues v² / 2 `TLEN` entre 2 et 5 m/s² (ESTIMÉ), jusqu'à ce que la queue ait passé le point de frein, puis gravité (`blkRelaunch`, `engine/sim.js`). Un train qui passe sans s'arrêter n'est pas concerné. `ZF`, rail du pont et `ZP` : vitesse d'approche de la gare inchangée.
- **AUTO / MANU** (zones de freinage) : en AUTO (défaut) le cantonnement serre et relâche seul ; en MANU, `k` serre / relâche et les moteurs obéissent au pupitre. Passer en MANU serre les freins si un train y est arrêté. `#zAuto` remet toutes les zones en AUTO. En MANU, freins relâchés, le cantonnement reste actif (sécurité).
- **Anti-collision** : relâcher les freins d'une zone qui retient un train est refusé si la section suivante est occupée (canton suivant, chariot, gare).
- **`ZF` `f`** : pont droit, rail du chariot en ligne : conduit le train **vide** arrêté avant le pont sur le rail du chariot (il s'y arrête) ; appareil sur une voie (raccordement à `ZF`) : refusé, l'entrée se commande à la voie (« Envoyer le train ») ; sinon vers la gare. `ZF` serrée (MANU) : le train est retenu avant le pont (pont droit) ou au point d'arrêt (sinon). C'est ce qui remplace « Retenir pour le garage ».
- **Rail du chariot `f`** : rail du chariot en ligne : le train part vers la gare (jamais automatiquement) ; train porté face à une voie : refusé (« Envoyer le train » de la voie).
- **« Envoyer le train »** (propriétaire, issues #11 et #61, ancien « Dispatch ») : chaque voie `L<k>` n'a qu'un bouton (`#zL<k>_d`, `act('zone','L<k>:d')`, `laneDispatch` dans `engine/voies/garage.js`). Le moteur décide :
  1. appareil en mouvement ou pas en place sur la voie k : refus (« … n'est pas en place sur cette voie : positionnez-le d'abord sur k ») ; train de la voie déjà en mouvement : refus ;
  2. train de la voie arrêté pendant son entrée ou sa sortie (arrêt d'urgence, freins de la zone porteuse serrés) : il reprend son mouvement ;
  3. train prêt sur la zone porteuse (`CARR` = zone de raccordement : `St` train vide à quai, portillons fermés, sécurités verrouillées ; zone de freinage : train vide arrêté à son point d'arrêt ; `RB` train porté par le chariot) **et** place dans la voie (capacité ; pont droit : voie vide) : il **entre** (marche avant, ou arrière avec `rev` / `back`) ; freins de la zone porteuse serrés : refus ;
  4. **zone porteuse à un seul train** (propriétaire, issue #11 : « sur la voie chariot il n'y a la place que pour un train ») : si elle porte déjà un train (train prêt sans place dans la voie, ou, pont droit, tout train sur le chariot / rail du pont), « Envoyer le train » ne fait **jamais** sortir le train garé : refus « … porte déjà un train (…), voie pleine … ». Le pont droit refuse déjà de porter un train face à une voie occupée (`yardPos` : « … ne peut pas y être porté ») ; cette garde couvre tout autre cas ;
  5. sinon, train dans la voie : le **train de tête** (le plus proche de l'appareil) **sort** vers l'appareil (rail du chariot / du pont, ou jusqu'au point d'arrêt de la zone de raccordement ; arrière, ou avant avec `rev` / `back`), si la place d'arrivée est libre (`anchorFree`, rail du chariot libre, `maxRun`) ;
  6. sinon : refus (aucun train à faire entrer ni à sortir).
  Les refus de `yardFwd` / `yardBack` (passagers, portillons, sécurités, voie pleine, gare occupée…) sont repris tels quels au journal. Les freins des voies sont automatiques ; l'arrêt en fin de mouvement est automatique.
- **Freins des voies** (issue #61, 26/11) : automatiques, sans bouton (le bouton F de freins forcés de l'issue #11 est retiré : il ne faisait rien de visible, #58 point 8). Un mouvement de voie s'arrête de lui-même en fin de course, à l'arrêt d'urgence, ou quand les freins de la zone porteuse (`RB`) sont serrés ; « Envoyer le train » le reprend. Avancer de la zone porteuse ne pousse pas dans une voie (refus qui renvoie à la voie).
- **Marge au butoir** (propriétaire, issue #11) : un train qui entre s'arrête à `SITE.yard.buffer` m (défaut **2 m, ESTIMÉ**) du butoir, et à la même distance du train garé devant lui (`GSTEP` = un train + marge) ; point d'arrêt `LANES[k].stop`, capacité calculée avec lui. Voie trop courte : la marge se réduit à ce qui reste, l'arrière du train dégageant l'appareil d'au moins 0,2 m (OzIris, voies de 13,3 m relevées dans OSM : 0,7 m). Voies du pont droit sans `len` (Trace du Hourra, ESTIMÉ) : un train + marge + 0,2 m.
- **Positions lues dans OSM (2026-11-16)** : quand le circuit OSM porte ses zones (`roller_coaster:track=waiting|brake_run|…`, lues par `tools/make_site.py`, rôle selon la position), les repères `blkN`/`bzN`, `brk`/`fin`, `tr0`/`tr1` (rail de transfert d'un pont droit) et `pre0`/`pre1` fixent les zones de freinage sans réglage dans `SITE` (points d'arrêt : « Modèle » ci-dessus) ; rail du pont de `tr0` à `tr1` si `yard.pre` n'est pas donné ; le train qui attend avant le pont s'arrête à la fin de `ZF` lue dans OSM (`fin`).
- **Zone `ZP`** (entre le rail du pont et la gare, Trace du Hourra, OzIris) : zone de freinage ordinaire, avec pneus. En AUTO, le train qui quitte `ZF` (ou le rail mobile du parcours) n'y va que si elle est libre, s'y arrête et attend que la gare soit libre ; en MANU, `k` serre / relâche (relâchement refusé gare occupée) et `f` envoie le train en gare.
- Aucune marche arrière au pupitre (gare, freins, rail mobile du parcours / rail du chariot) : seules les voies de garage reculent, par « Envoyer le train ».
- L'arrêt d'urgence arrête tous les moteurs et refuse toute commande de moteur.

Le joueur enchaîne lui-même ces commandes : rien n'est automatique entre deux étapes de manœuvre ; l'exploitation normale du circuit reste automatique (zones en AUTO).

### Portillons

Ils ne s'ouvrent et ne se ferment **qu'au bouton du pupitre** (`#bGate`), en auto comme en manuel. Un train prêt (départ décidé en auto) attend leur fermeture (indication au journal).

### Sécurités des passagers (lapbars, harnais)

Bouton **Sécurités** du pupitre (`#bRes`, `act('res')`, voyant `#lRes` : vert = verrouillées et fermées, ambre = ouvertes, clignotant = en mouvement), en auto comme en manuel ; type par attraction : `SITE.car.restraint` / `car.restraintPer` (`engine/core.js` `RES_KIND`, `RES_PER`, défauts par `kind`).
- À l'arrivée en gare, les sécurités restent **verrouillées** (rappel au journal) ; le débarquement ne commence qu'une fois ouvertes.
- **Ouvrir** : immédiat (`G.resOpen`), toutes les places s'ouvrent (~1,5 s). L'embarquement se fait sécurités ouvertes (un visiteur ne monte que si les sécurités de son wagon sont ouvertes).
- **Verrouiller** (portillons fermés, sinon refus au journal) : verrouille le système et **lance la vérification** (propriétaire : « le verrouillage des harnais lance la vérification des opérateurs, qui ferment les harnais ») : Op. 1 (avant) et Op. 2 (arrière) (postes d'attente et boutons de validation au bout de leur quai, toujours sur le quai : `opHome`, `opPost`, issue #23) passent wagon par wagon, ferment chaque harnais ou lapbar resté ouvert (`t.rcT`, `t.rc[k]` : animation de fermeture au passage) puis valident ; les deux validés → départ possible. By-pass : barres fermées sans contrôle.
- Portillons par rangée (`SITE.plat.gatesPer:'row'`, Goudurix, lot 6) : les opérateurs passent portillon par portillon (chaque rangée), ferment les sécurités du wagon au premier portillon et vérifient chaque rangée ; deux visiteurs par portillon. Bord de quai et portillons : `PEDGE`, `PGATE` (`engine/garage.js`) ; travées d'attente peu profondes : visiteurs collés à leur portillon, deux de front, rangs à 0,6 m (`SLOT0`, `SLOT_P`, `GDEPTH`, `BWALK`, ESTIMÉS, `SITE.plat.slot` pour forcer) ; une allée de file visible qui longe le quai d'embarquement reste hors de cette zone (`QGATE_CLR` = `GDEPTH` + 0,2 m, ESTIMÉ), sinon elle est dessinée plus étroite à cet endroit (0,6 m au plus étroit, `QGATE_WMIN`, ESTIMÉ ; `gateClear`, `engine/render.js`, issue #19). Bob : gouttière étroite (gabarit du wagon + `BOB_RIM`, ESTIMÉ) partout où la voie n'est pas inclinée — gare, lift, zones de freinage, rail du pont, voies de garage — raccord en S sur 3 m (`TRF`, `engine/render.js`, issue #6) ; `PEDGE` suit ce gabarit. Garde-corps de la file sur le quai et dans les zones piétonnes (`engine/render.js` `buildRails`, issue #19) : jamais dans une travée d'attente, sur un palier, une fin d'escalier ou une autre allée ; jambes d'un lacet à moins de 1 m (ESTIMÉ) : un seul garde-corps partagé.
- Départ refusé tant que les sécurités sont ouvertes (journal, raison) ; manœuvre de garage depuis la gare aussi. Ouvrir les portillons ou les sécurités pendant la vérification la reprend à zéro.
- Un train vide jamais déverrouillé (sorti du garage) part sans vérification. État sauvegardé (`engine/save.js`).

**Aiguillage rotatif** : dessiné seul (tronçon tournant, faces, supports), sans dalle au sol ; `yard.slab:true` pour en dessiner une (propriétaire, Goudurix : « pas de plateforme sous l'aiguillage »).

### Séquence type : rentrer un train au garage (raccordement en gare, Zeus)

1. Train vide à quai, portillons fermés, sécurités verrouillées ; aiguillage sur la voie `k` libre → attendre « en place ».
2. **Départ** (propriétaire, issue #62 : « Départ = envoyer le train hors de la gare, que ce soit vers le garage ou vers le circuit ») : le train quitte la gare et roule jusqu'à 2 m du butoir. Aiguillage sur `P`. « Envoyer le train » de la voie le fait encore (compatibilité, ancienne séquence), mais il sert à faire **sortir** un train garé.
   Refus au journal : passagers à bord (« … a des passagers : il n'entre jamais au garage. Remettez l'aiguillage sur P… »), portillons ouverts, sécurités ouvertes, aiguillage en mouvement, voie pleine. Pupitre : « Départ vers le garage (train vide) ».

### Séquence type : sortir un train (Zeus)

1. Gare libre (au besoin un frein en MANU et serré pour retenir l'autre train).
2. Aiguillage sur la voie, « Envoyer le train » de la voie : le train recule jusqu'en gare. Aiguillage sur `P`.

### Pont droit à rail mobile du parcours escamotable (Trace du Hourra)

**Stockage (propriétaire, 2026-11-15).** Le rail mobile du parcours est une **zone de freinage de stockage** : en AUTO, un train arrive à `ZF`, avance sur le rail mobile s'il est sur le circuit et libre, s'y arrête entièrement et y est retenu jusqu'à ce que la gare soit libre ; le train suivant est retenu à `ZF` derrière lui (`ZF` et le rail mobile retiennent un train chacun, le canton B3 retient le suivant). Le synoptique colore les deux zones (vert libre, ambre train retenu, rouge freins serrés). Avec `ZP` : trois positions d'attente quand la gare est occupée — `ZP`, rail mobile du parcours, `ZF` — puis chaque train entre en gare à son tour (`ZP` → gare, RA → `ZP` → gare, `ZF` → RA → `ZP` → gare). Vérifié par `tools/check.js hourra` (storePre, storeRA, storeFin, refusePre, enterA, enterB, enterC).

- Garer : train vide (Départ), `ZF` (Frein 4) MANU serrée (arrêt avant le pont), rail mobile du parcours retiré, chariot sur G, relâcher, Frein 4 AVANCER (sur le rail du chariot), chariot sur une voie libre (il l'emporte), « Envoyer le train » de cette voie (il y entre), chariot au repos, rail mobile du parcours sur le circuit, TOUT AUTO.
- Sortir : chariot face à la voie, « Envoyer le train » de la voie (il recule sur le rail du chariot), rail mobile du parcours retiré, chariot sur G (dernier canton libre), Rail du chariot AVANCER (vers Frein 5, puis la gare), chariot sur une voie, rail mobile du parcours sur le circuit.

## Verrouillages (sécurité, toujours actifs)

- L'appareil ne bouge pas si un train est dessus ou à moins d'une longueur de train de lui (train du garage sur le circuit, la liaison ou l'appareil ; train du circuit qui le franchit). Pas de nouvelle commande pendant qu'il bouge.
- Un train ne franchit l'appareil que si celui-ci est en place sur la voie qu'il vise.
- Un train n'entre pas sur une voie déjà occupée au-delà de sa capacité (`cap`).
- Appareil hors de `P` : la dernière zone d'attente avant l'appareil retient les trains (**règle de retenue** ci-dessous ; gare : départ refusé).
- Un train avec passagers ne quitte jamais le circuit.
- Au plus `SITE.maxRun` trains sur le circuit : au-delà, la sortie du garage est refusée (Trace du Hourra : 5 sur 6).
- Le train qui sort du garage occupe le canton qui mène à la zone de raccordement ; les trains du parcours sont retenus à la zone d'attente précédente (`ZF` : dernière zone suivie d'un canton). Serrer un frein de bloc au pupitre (zone `B<n>` en MANU, `#zB<n>_k`) aide à libérer le dernier canton avant une sortie.
- L'arrêt d'urgence immobilise aussi les manœuvres (moteurs de zone arrêtés, il faut redonner l'ordre) et fige l'appareil.

Chaque refus s'affiche dans le journal avec la raison (« Voie 3 occupée », « Pont en mouvement »…).

## Règle de retenue avant l'appareil (propriétaire, 2026-11-15 ; uniforme, issue #36)

« Le train peut partir de la gare si l'aiguillage est activé, tant qu'une zone de frein peut le mettre en attente avant. »

- Appareil hors de `P` (ou manœuvre de garage en cours) : la **dernière zone d'attente avant l'appareil** (`HOLD_Z`, `engine/voies/garage.js`) retient le train, quelle qu'elle soit. Candidates : la zone de raccordement, puis toute zone d'attente dont le point d'arrêt est après le sien (gare : une fois le train sorti du quai) et à plus de 0,5 m avant l'appareil (un train arrêté plus près verrouillerait l'appareil).
- Zones de freinage : le train y est **retenu automatiquement** (AUTO ou MANU) tant que l'appareil n'est pas revenu sur `P` ; relâcher la zone au pupitre est refusé (« … hors de P ») ; Avancer de la zone de raccordement : « entre au garage au bouton « Envoyer le train » de la voie ». Journal au départ : « Départ avec l'aiguillage hors de P : … sera retenu au frein n ».
- Gare (aucune autre zone avant l'appareil) : « retenir » = **départ vers le circuit refusé**. Aiguillage juste après le quai (raccordement en gare, Tonnerre 2 Zeus) : Départ envoie alors le train **vide** au garage (séquence ci-dessus, issue #62), avec passagers refus ; AUTO : le train prêt n'y part jamais seul, il attend (« … seul un train vide quitte la gare, vers le garage (bouton Départ) »). Garage d'une zone de freinage en aval (`yard.back`, la gare est la zone de retenue) : départ refusé (« … aucune zone de freinage entre la gare et l'aiguillage pour retenir le train »).
- Pont transbordeur droit (Trace du Hourra, OzIris) : le train est retenu avant le chariot quand aucun rail n'est en ligne (`S_PRE`, `circIn`) ; départ toujours autorisé.
- Exemples : Zeus → gare (départ refusé) ; aiguillage en amont de B3 (Hourra, essai) → B2 ; en amont de B1 de Goudurix (essai : rien entre la gare et l'aiguillage) → gare ; Goudurix (aiguillage en amont de la gare) → B2 (`ZF`, arrêt 0,6 m avant l'appareil depuis #57 point 4 ; avant : B1, arrêt `holdBack` à 0,4 m, trop près) ; garage branché sur `B2` → B2 lui-même.
- Moteur : `HOLD_Z`, `HOLD_S`, `devHoldIn(z)` (`updateRun`, `nextBusy`, `zoneCmd`), `DEV_HOLD` = indice du frein de bloc `HOLD_Z` sinon `-1` (compatibilité) ; `blockReason` refuse seulement si `HOLD_Z` est la gare. L'appareil est verrouillé dès qu'un train a quitté `HOLD_Z` vers lui.
- Vérifié par `tools/check.js <site>`, ligne `dep:` (`refuseNoBrake` pour Zeus ; `departOk heldBefore stillHeld released` pour les trois autres) et par `tools/yard-zone.js`.

## Hypothèses à signaler

Visiteurs après la porte de sortie (propriétaire 03/12) : ils suivent les chemins OSM (`docs/ref/decor.md`, « Promenade et sortie des visiteurs ») ; raccord de 12 m au plus entre la fin du trajet de sortie et le réseau piéton, longueur suivie de 80 m: ESTIMÉS, à dire au propriétaire ; seul `access=private` interdit la promenade et la suite de sortie (propriétaire, 04/12).

La position de l'appareil, l'orientation des voies, la longueur des wagons et les vitesses de manœuvre ne figurent pas dans OpenStreetMap.
Elles sont estimées ; le dire en commentaire dans `lieux/parc/asterix/<el>.js` et au propriétaire.


**Règle du lift (propriétaire, 2026-11-15)** : un seul train sur le lift ; en haut, le train attend tant que la zone de freinage suivante est occupée. Zone suivante = premier frein de bloc s'il y en a ; un train arrêté à `ZF` ne retient donc le lift que s'il n'existe aucune zone suivie d'un canton avant `ZF` (ex. Zeus).


## Aiguillage rotatif en S, garage en amont (Goudurix) et frein de ralentissement

- `yard.back:true` (aiguillage en amont de la zone de raccordement : gare, ou zone à marche arrière, issue #38, « Modèle » ci-dessus) : le train entre au garage en marche arrière depuis la zone (« Envoyer le train » de la voie, aiguillage sur la voie), en sort en marche avant (même bouton). `a` / `b` : distances en remontant le circuit depuis l'arrêt de la tête du train.
- `yard.rotary:true` : l'aiguillage est un tronçon qui tourne autour de l'axe du tube (vu du dessus : largeur ∝ cos θ). `yard.s:true` : face droite = circuit, face en S (courbe de Bézier) = voie de garage ; `lanes[0].pts[0]` est le bout du S, `b − a` doit égaler sa longueur (avertissement console sinon).
- Frein de ralentissement : `SITE.zones.B<n>.trim:{v}` (m/s) : un frein de bloc en AUTO ramène le train à `v` puis le laisse continuer ; arrêt seulement si le canton suivant est occupé ou freins serrés (MANU).
- Freins de bloc réglés par zone (osmrides#53, éditeur `GAME.site.zones.B<n>`, bornes ESTIMÉES) : vitesse limite `trim.v` (ci-dessus), vitesse de lancement `launch` (m/s : relance d'un train arrêté à cette vitesse au lieu de sa vitesse d'entrée, plafonnée par `trim.v`, au moins `VPROP`), arrêt obligatoire `stop` (zone en AUTO : le train s'arrête au frein même si le canton suivant est libre, puis repart selon les règles ordinaires), temps d'arrêt `hold` (s : durée minimale à l'arrêt avant la relance, avec `stop` seulement). Zone en MANU : commandes du pupitre, `stop` et `hold` sans effet. Sans ces clés rien ne change.

## Frein de bloc en haut du lift (Trace du Hourra, propriétaire 2026-11-16)

Une zone de freinage qui suit immédiatement le lift (OSM `roller_coaster:track=waiting` au sommet) est un **frein de bloc** comme les autres (`B1`, AUTO/MANU au pupitre, rôle déduit de la position, ou `osm_brakes` de la spec : `blk1`). Cantonnement : `LIFT_NEXT` = ce frein ; la chaîne retient le train en haut tant que B1 est occupé, et B1 ne libère son train que si le canton suivant (jusqu'à B2) est libre. Rien de propre à l'attraction dans le moteur.

## Passerelles de service et évacuation (issue #7, 2026-11-16)

Lift et zones de freinage surélevées ont une passerelle de service (coaster inversé : plancher pleine largeur sous la voie, issue #20) et un escalier jusqu'au sol (`SITE.catwalks`, voir `osmrides_parks/docs/NOUVELLE-ATTRACTION.md` §3 et `docs/ref/voie.md`). Appareil de voie : ni passerelle ni poteau de voie sur le tronçon qu'il porte ni dans l'espace qu'il balaie (`inSweep`, `engine/render.js`) ; ailleurs, toute voie surélevée a ses poteaux. Pour l'instant **décor seulement** : l'équipe technique reste dessinée à `SITE.jobsites` et il n'existe pas d'évacuation d'un train arrêté en parcours. Suite possible : faire marcher les techniciens et les passagers évacués par ces passerelles (itinéraire déjà calculé : `CATW.walks[].segs`, `CATW.towers`).

## Évacuation de la file (issue #21, 2026-11-19)

« Évacuer la file » (`act('evac')`) fait ressortir tous les visiteurs de la file par l'entrée, au plus court par les barrières ouvertes (un évacué s'arrête devant une barrière fermée, en file derrière ceux qui l'y précèdent, jamais collé à eux (issue #40) ; en chemin, chacun garde son côté de l'allée et ne traverse jamais celui qui le précède (#73), et repart dans l'ordre quand le joueur l'ouvre ; tant qu'un évacué est dans la file, personne n'entre ni n'avance vers la gare, issue #37), **et** ceux qui attendent derrière les portillons : à leur place dans la travée (`G.plat`) ou en chemin vers elle (marcheurs `wait`, couloir d'attente `SITE.board.walk`). Trajet (`engine/queue.js` `platEvac`) : travée → couloir d'attente → `SITE.board.via` à rebours → toute la file à rebours → entrée ; le quai de débarquement, de l'autre côté de la voie, n'est jamais traversé. Les visiteurs assis ou qui franchissent le portillon pour embarquer restent. Commun à toutes les attractions, rien à écrire par site.

Suivi au pupitre (issue #41, `engine/sim.js` `evacTick`, `engine/ui.js`) : voyant **« Évacuation en cours »** (`#lEvac`, sous les voyants Gare / Lift / Parcours / Freins) allumé ambre tant que `evacOn()` ; à la fin, journal « Évacuation terminée, la file peut reprendre. » (entrée fermée : invitation à la rouvrir). Évacués arrêtés devant une barrière fermée (marcheur `evac`, `k.bk` = la barrière) : voyant rouge clignotant « Évacuation bloquée — barrière n° k », message au journal qui nomme la barrière (numéro de sa clé `b<n>`, boucle ou raccourci et nom de la fourche, distance à l'entrée le long de la file), une fois, puis rappel toutes les 60 s de simulation (30 min de jeu) tant qu'elle les retient ; barrière entourée d'un halo rouge pulsé sur la carte (`b.evHi`, `engine/render.js`) jusqu'à son ouverture. État transitoire, non sauvegardé.

Zone d'attente éditée (issue #22, `GAME.boardAreas`) : les visiteurs qui attendent dans le polygone en ressortent par le même chemin intérieur, puis `board.via` à rebours et la file (`boardOut`). La zone se remplit (issue #24) : places des portillons d'abord, puis **réserve** `BRES` (rangs successifs au pas `RES_P` = 2,4 m ESTIMÉ, 4 × le pas des travées à la demande du propriétaire, `SITE.plat.slot.res`, dans tout le polygone derrière les places des portillons, 400 au plus) ; un visiteur de la réserve avance à une place de portillon libérée (`G.platR`, `resTo`) ; l'évacuation vide aussi la réserve. Profondeur des travées réglée (issue #27, `GAME.board.depth`, éditeur ; repli `SITE.plat.depth`) : nombre de rangs des travées, séparateurs, couloir d'attente `BWALK` juste derrière ; les rangs au-delà des places des portillons sont des places de réserve de leur portillon (avec ou sans zone éditée ; sans zone, on n'avance que dans sa travée, entrée et évacuation par le couloir d'attente) ; la réserve espacée de la zone éditée commence derrière le dernier rang. Sans valeur, rien ne change.

Train à quai (issue #26) : si les sécurités sont **ouvertes** (`G.resOpen`, train en phase `board`), l'évacuation fait aussi descendre ses passagers assis, un par un comme au débarquement (siège → quai de débarquement → `SITE.exit.door` → `SITE.exit.path`, `alightWalk`, `exitPath`), sans recette ni passager compté ; un visiteur encore en train de monter descend dès qu'il est assis ; pas d'embarquement pendant ce temps (`t.evq`). Le train reste en gare, vide. Sécurités **verrouillées** : rien ne change, les passagers restent assis ; un verrouillage pendant la descente l'arrête. Bouton « Évacuer la file » actif dès qu'il y a quelque chose à évacuer (`evacCan`, `engine/sim.js`). Contrôle : `tools/check.js` ligne `trainEvac`.

## Exploitation continue (propriétaire, 2026-11-17)

Pas de journée ni de remise à zéro : l'horloge boucle sur la plage d'ouverture (10:00–19:00 par défaut, puis 10:00 ; horaires réglables par lieu : `lieux/<type>/<lieu>/lieu.js` `LIEU.hours`, osmrides#53), les trains, la file, le quai, les zones et la météo gardent leur état. L'entrée de la file ne ferme qu'au bouton `#bOpen` du joueur (aucune fermeture à 18:00). Salaires prélevés en continu ; bilan cumulé au bouton `#bBil` ; budget sous −2 000 € en carrière : fin de partie (Recommencer).

## Hors périmètre

Barrières de la file (issue #37 : posées à la main dans l'éditeur, `GAME.barriers` `b<n>` ; chacune ouverte / fermée seule au clic sur la carte ; fermée, elle arrête quiconque essaie de la franchir ; itinéraire : plus court trajet vers la gare par des barrières ouvertes ; fermée dans une branche de fourche, les visiteurs déjà derrière elle repartent à rebours et prennent l'autre branche, 0.7.1), file à la width OSM, escaliers (largeur du chemin, sortie 2 m, en applique, palier rectangulaire, raccord régulier), quais en béton clair et personnes du quai dessinées au-dessus de la voie et des portillons, passerelles et rochers (tunnel prolongé jusqu'aux bords) : `osmrides_parks/docs/NOUVELLE-ATTRACTION.md` §2–§3 ; ce ne sont pas des manœuvres de train et aucune commande par train ne s'y ajoute : une barrière se commande à la carte, une à une, jamais par train.
