# Le domaine skiable (note de conception, lot 5, étape 8 du lieu complet)

Quand la lire : lot 5 de `docs/ROADMAP.md`, étape 8 de `docs/ref/lieu-complet.md`, suivi osmrides#74 ; études antérieures #48, #49 et `docs/vars-notes.md` (Vars Les Claux, Escondus V15). Note du 17/12, **rien n'est codé**. Chiffres marqués ESTIMÉ : calculés, pas mesurés. Le dépôt `osmrides_skiresort` n'était pas lisible depuis cette session : son état n'est pas repris ici.

## 1. Ce qu'est un domaine skiable pour OSMrides

Un **lieu** de type `station` (`lieux/station/<lieu>/`), dont les **éléments** sont les remontées ; les pistes relient les remontées entre elles.

| Objet OSM | Rôle dans le jeu |
|---|---|
| `landuse=winter_sports` (ou relation `site=piste`) | emprise du domaine (`bbox` de `lieu.js`) |
| way `aerialway=` chair_lift, gondola, mixed_lift, cable_car, drag_lift, platter, t-bar, magic_carpet… | une remontée = un élément ; `aerialway:capacity` (débit/h), `:occupancy` (places), `:duration`, `:detachable`, `oneway`, `name` |
| nœuds `aerialway=station` (`aerialway:access`), `aerialway=pylon` | gares aval / amont, pylônes ; `ele` s'il existe |
| way ou polygone `piste:type=downhill` + `piste:difficulty` (novice, easy, intermediate, advanced, expert, freeride), `piste:grooming` | pistes ; aussi `nordic`, `sled`, `snow_park` (dessinés, pas simulés au début) |
| `amenity=restaurant` ou `cafe`, `building`, `highway`, `natural`, forêts | décor et carte du domaine (déjà lus par l'import) |

**Ce que le moteur sait déjà faire** : page du lieu avec carte par niveaux, une attraction en plein détail dans un cadre, toutes les autres en régime ESTIMÉ (`engine/noyau/estime.js` : arrivées, file, abandons, départs, usures, pannes) ; heure, météo et argent communs ; sauvegarde et reprise du lieu ; rôle « Chef de station » déjà déclaré (`engine/noyau/role.js` : ouvertures, vitesse des remontées 75 / 100 / 125 %, sécurité, débit, maintenance ; objectifs sécurité, débit, passagers, abandons, satisfaction) ; voie et abscisse `s`, file à barrières, quai à portillons, commande par zones, éditeur WYSIWYG et renvoi vers OSM (D12) ; dessin par type d'objet OSM (`engine/noyau/types-osm.js`, `ATT_TYPES`, `VOIES_OSM`).

**Ce qui manque** : aucune ligne du dépôt ne lit `aerialway` ni `piste:*` ; pas de modèle de câble (sièges à pas fixe, une vitesse commune, débrayage en gare) ; pas de skieurs ni de flux entre remontées par les pistes ; pas de vent, neige, visibilité, avalanche ; pas d'état ouvert / fermé / damé d'une piste ; pas de relief (aucun `ele` sur les remontées de Vars).

## 2. Étapes livrables (la plus petite utile d'abord)

Chaque étape se vérifie sur un **domaine fictif** du banc (constructeur, aucune donnée de Vars dans `osmrides`), puis une fois sur Vars Les Claux dans `osmrides_skiresort`.

| # | Livrable | Essai en émulation (critère de sortie) |
|---|---|---|
| S1 | **Import du domaine** : `tools/import-osm.js` lit remontées, gares, pylônes, pistes et emprise dans la carte du lieu (`plan.data.js`, champs `remontees`, `pistes`) et propose une fiche par remontée au catalogue (`lieux/index.js`) | micro-test Node sur un extrait OSM synthétique : 100 % des tags lus, rien d'inventé ; Vars : 50 remontées, 206 pistes, plan ≤ 1 Mo |
| S2 | **Carte du domaine** dans la page du lieu : remontées en trait fin avec gares, pistes colorées par difficulté (teintes sourdes, aucun pictogramme), nom au toucher | `lieu-perf.js --tel` sur le domaine fictif : ≥ 30 images/s, page ≤ 40 Mo |
| S3 | **Remontées en régime ESTIMÉ** : fiche tirée d'OSM (débit = `aerialway:capacity`, places, durée ; sinon ESTIMÉ par type et longueur, signalé) ; ouvrir, fermer, vitesse, réviser depuis la carte (rôle existant) | `role-test`, `lieu-test` étendus à un lieu `station` : passagers par heure = débit OSM × vitesse ± 5 % |
| S4 | **Une remontée en plein détail** : couche de type `engine/remontees/` (câble, sièges, débrayage, file, portillons, gares en zones aval / ligne / amont, arrêt d'urgence, vitesse) dans le cadre, réconciliée avec S3 | micro-test du banc `remontee-cable` (pas constant des sièges, aucun siège ne se chevauche, débit mesuré = places × vitesse / pas) ; écart détail / estimé ≤ 10 % ; Escondus V15 jouable |
| S5 | **Flux de skieurs ESTIMÉ** : un graphe gare amont → pistes → gare aval (rattachement par proximité, ESTIMÉ, corrigé dans l'éditeur) ; les arrivées d'une remontée = clientèle de la base + skieurs qui descendent ; une piste ou une remontée fermée reporte le flux | micro-test Node : aucun skieur créé ni perdu ; fermer une piste vide sa remontée aval en moins de 10 min de jeu |
| S6 | **Chef de station complet** : état des pistes (ouverte, fermée, damée), vent dans la météo commune (ralentir, arrêter), sécurité (fermeture préventive), maintenance et damage ; objectifs du rôle | `role-test` étendu ; essai téléphone émulé sur Vars (comme l'étape 7 du parc) |

Neige, enneigement et risque d'avalanche : après S6, seulement si le propriétaire le demande (états fournis par le joueur, jamais tirés comme une vérité).

## 3. Données et formats

- **Dossiers** : `lieux/station/<lieu>/lieu.js` (`role: 'station'`, `bbox`, `origines`, horaires = `opening_hours` OSM), `plan.data.js` (carte du domaine), `<remontee>.data.js` / `.js` / `.game.js` pour une remontée jouable en détail, comme une attraction.
- **Fiche d'import** d'une remontée : la relation ou le way `aerialway` (identifiant OSM), ses gares, son sens (ordre des nœuds si `oneway=yes`, sinon gare `access=entry`), et la liste des écarts (`oneway=no` d'Escondus, deux gares `entry` de Sibières) affichée, jamais corrigée en silence.
- **Dessin** : une table `AERIAL_TYPES` et une table `PISTES` (difficulté → teinte) à côté d'`ATT_TYPES` dans `types-osm.js` (un seul endroit) ; `piste:difficulty` : novice = vert, easy = bleu, intermediate = rouge, advanced et expert = noir (convention française), freeride = trait pointillé gris.
- **Rôle** : rien à changer dans `ROLE.LIEUX.station` pour S3 ; S6 ajoute l'action `pistes` (ouvrir, fermer, damer) et l'objectif « pistes ouvertes » (au moins N). Actions du chef : ouvertures de pistes et de remontées, vitesse des remontées, sécurité (arrêt par vent, fermeture d'accès), débit (cadence), maintenance (révision, damage).

## 4. Règles du propriétaire appliquées

- **Rien d'inventé** : seul ce qui est dans OSM est dessiné ; débit, vitesse, nombre de sièges, rattachement des pistes, flux de skieurs sont **ESTIMÉS**, signalés dans le code et dans la page.
- **Éditeur WYSIWYG** : rattachements piste / remontée, sens, zones des gares se règlent sur la carte, au clic, jamais par saisie.
- **Renvoi vers OSM** (D12) : `oneway`, `aerialway:access`, `aerialway:capacity`, `:occupancy`, `:duration`, `ele` des gares sont lus dans OSM et renvoyables à la demande.
- Commande par zones, jamais par siège ; aucun nom de station ni coordonnée dans `engine/` ou `editor/` : Vars vit dans `osmrides_skiresort`.

## 5. Risques et budgets

| Risque | Parade |
|---|---|
| Domaine 20 fois plus grand qu'un parc (≈ 10 × 11 km, OSM brut 22 Mo) | import simplifié à 2 m, plan ≤ 1 Mo (ESTIMÉ), une couche figée, rien hors écran ; budget page ≤ 40 Mo, total ≤ 100 Mo |
| 50 remontées, 200 pistes à l'écran sur téléphone | même dessin par niveaux que le parc ; ≥ 30 images/s à vérifier à S2 (émulation × 4), vrai téléphone non testé tant que le propriétaire ne l'essaie pas |
| Un siège par « train » : 100 à 300 véhicules par remontée | modèle de câble propre (une abscisse, sièges en décalage fixe), pas la physique des montagnes russes |
| Pas de relief dans OSM | sol plat et durée OSM jusqu'à des `ele` dans OSM (question 3) |
| Flux de skieurs faux (pistes mal rattachées) | rattachement visible et corrigible dans l'éditeur ; flux toujours marqué ESTIMÉ |

## 6. Questions au propriétaire

1. **Premier jalon = S1 à S3** (carte du domaine et remontées en régime estimé, sans remontée jouable en détail) ? Recommandation : **oui**.
2. **Couleurs des pistes** : convention française (vert, bleu, rouge, noir) en teintes sourdes, freeride en pointillé gris ? Recommandation : **oui**.
3. **Relief** : seulement les `ele` d'OSM (tu les ajoutes aux gares), sinon sol plat ; pas de modèle de terrain externe ? Recommandation : **oui**.
4. **Code du type remontée** générique dans `osmrides` (`engine/remontees/`), Vars dans `osmrides_skiresort` ? Recommandation : **oui**.
5. **Flux de skieurs** : rattachement piste → remontée déduit de la carte (ESTIMÉ) et corrigeable dans l'éditeur, sans exiger de relation OSM ? Recommandation : **oui**.
6. **Météo** : vent seulement d'abord (ralentir, arrêter) ; neige et avalanche plus tard ? Recommandation : **oui**.
