# Le lieu complet : un parc ou un domaine entier dans une page (note de conception)

Quand la lire : lot 4 de `docs/ROADMAP.md` (« Le lieu complet »), suivi osmrides#74, décisions de #56 (fermée). Note de conception du 14/12 ; étapes 1 à 7 faites (7 en émulation) (« État d'avancement », §6). Les chiffres marqués ESTIMÉ sont calculés d'après le code, pas mesurés.

Décisions du propriétaire déjà prises (#56, 24/11 et 26/11) : le mode « un élément » reste ; les éléments non commandés restent dans l'état laissé par le joueur, qui peut les passer en automatique ; organisation en cinq points validée (état à plusieurs éléments, niveaux de détail, deux régimes de simulation, commande, chargement) ; **un rôle par lieu** (chef de parc, chef des pistes) avec des **types d'objectifs différents**.

## 1. État actuel

| Sujet | Aujourd'hui (0.20.1) |
|---|---|
| Page | `jeu.html?type=&lieu=&el=` (dépôt de jeu) charge `lieux/index.js`, `<el>.data.js` (`OSM`), `<el>.js` (`SITE`), `<el>.game.js` (`GAME`), puis `engine/moteur.js`, qui charge `lieu.js` (`LIEU` : horaires) puis le noyau et les couches de `SITE.extensions`. |
| État `G` (`noyau/base.js`) | **global à la page** : heure (`time`, `played`), argent, satisfaction, météo (`wx`), affluence (`crowd`), entrée ouverte, file (`queue`), visiteurs (`walkers`), travail en cours (`job`), bilan (`stats`) ; chaque couche y ajoute le sien (usures `wear`, pannes, zones). |
| Propre à l'élément | trains (`trains[]` = `VEHICULES`), voie, garage, zones et commandes, quai et portillons, file et barrières, zone d'attente, caméra, décor. |
| Boucle | `frame()` (`noyau/demarrage.js`) : `step(dt)` × vitesse puis `render(dt)` à chaque `requestAnimationFrame` ; l'horloge avance comme les trains (`ESTIME.HORLOGE`, 0.24.0 ; avant : 30 fois plus vite). |
| Sauvegarde | une clé par élément et par mode : `t2z.save.<type>.<lieu>.<el>.<mode>`, état complet (visiteurs compris), toutes les 30 s et à la sortie. |
| Carte du lieu | `plan.html` + `plan.data.js` (`PARK` : zones piétonnes, eau, bâtiments, chemins, 133 voies, 54 attractions ; 150 Ko), propres au dépôt des parcs, sans simulation. |

Ce qui explose avec 40 éléments :

| Coût | Par élément | × 40 |
|---|---|---|
| Noms globaux (`const`, `function`… : noyau 400, `voies/` 96, `montagnes-russes/` 228) | un seul élément par contexte JavaScript | impossible sans tout réécrire |
| Canevas : image + 3 couches figées (sol, ombres des arbres, arbres ; vue + 15 % de marge de chaque côté) | ≈ 40 Mo sur téléphone 780 × 1688 px (ESTIMÉ : 11 Mo par couche) | ≈ 1,6 Go |
| Tas JavaScript (mesure #56) | 9 à 13 Mo | ≈ 450 Mo |
| Dessin (mesure #56, Chromium sans carte graphique) | 15 à 25 images/s : un élément remplit déjà le budget | — |
| `step(dt)` : physique de chaque train, chaque visiteur de la file et des accès | ≈ 10 ms de script par seconde | ≈ 400 ms/s |
| Données `*.data.js` | 40 à 100 Ko, chargées en série | ≈ 3,6 Mo |
| Sauvegarde complète (visiteurs compris) | quelques dizaines de Ko (ESTIMÉ) | proche du quota de 5 Mo |
| Son : un `AudioContext` par élément | 1 | Chrome en limite le nombre |

## 2. Architecture proposée

**Principe** : une **page du lieu**, légère, tient l'état commun `GL` et simule tous les éléments en régime agrégé ; l'élément qu'on regarde de près est **le moteur actuel, inchangé, dans un cadre** (`iframe`) de cette page. Le cadre donne gratuitement un contexte JavaScript séparé : `G`, `trains[]`, `SITE`, `OSM` restent globaux **à leur cadre**, aucun des 720 noms n'est à réécrire, et un élément d'un autre type (parcours aquatique, télésiège) s'ouvre de la même façon.

| Partagé (`GL`, page du lieu) | Propre à chaque élément |
|---|---|
| horloge (`time`, `played`, vitesse), horaires (`LIEU.hours`) | trains, voie, garage, zones AUTO / MANU |
| météo (`wx`) : un seul orage pour tout le lieu | file, barrières, quai, zone d'attente |
| argent, salaires, satisfaction (`sat`), affluence (`crowd`) | usures, pannes, travaux en cours |
| bilan du lieu, objectifs du rôle | résumé agrégé (ci-dessous), sauvegarde détaillée |

```
GL = {time, played, speed, money, sat, crowd, wx, stats, objectifs,
      el: {<id>: {etat, auto, file, attente, usures, panne, fiche:{places, intervalle, tour, usureTour}, cumul:{passagers, abandons, incidents}}}}
```

- **Échanges cadre ↔ page** : par `postMessage` seulement (un cadre `file://` est d'une autre origine pour Chrome : pas d'accès direct à ses variables ; même code en `https://`). Page → cadre, 4 fois par seconde : heure, vitesse, météo, argent, affluence, satisfaction. Cadre → page, chaque seconde : résumé (même forme que `GL.el[id]`) et les écarts d'argent et de bilan depuis le dernier envoi.
- **Côté moteur**, un seul ajout au noyau : un « mode hébergé » (`jeu.html?…&dans=lieu`) où l'horloge, la météo et l'argent viennent de la page (sa propre `updateWeather` ne tire plus rien), où un résumé part chaque seconde (`fournit('resume')` : chaque type dit ce qu'il sait : places, intervalle mesuré, tour mesuré `lapDur()`, usures), et où la clé de sauvegarde change (§5). Sans `dans=lieu`, rien ne change.
- **Chargement** : la page du lieu lit `lieux/index.js` (`LIEUX[].elements`), `lieu.js` (horaires, objectifs, postes, `origines` de chaque élément : branche `page-du-lieu`) et la carte du lieu (`plan.data.js` aujourd'hui). Les `<el>.data.js` ne sont chargés **que dans le cadre**, à l'ouverture : la page du lieu n'a besoin, pour chaque élément, que de son tracé simplifié (pris dans la carte du lieu, relié par la relation OSM `rel` du catalogue) et de sa fiche agrégée.
- **Combien de cadres** : un seul à la fois (téléphone et ordinateur) ; le cadre fermé est **détruit** (mémoire rendue). Un cadre caché ne tourne pas (navigateur : `requestAnimationFrame` suspendu) : « plein détail » veut donc dire « à l'écran ».

Écartée pour l'instant : un état par élément dans un même contexte (`G` passé en paramètre partout). Réécriture de tout le moteur et de toutes les couches, gros risque de régression, pour un gain nul tant qu'un seul élément peut être dessiné en détail (budget, §4).

## 3. Deux régimes de simulation

| | Plein détail (élément ouvert) | Agrégé (tous les autres) |
|---|---|---|
| Où | cadre, moteur actuel | page du lieu, quelques lignes de calcul par élément |
| Trains | physique, cantonnement, pupitre | aucun ; un débit |
| Visiteurs | individuels (file, accès, quai) | un nombre dans la file |
| Coût | ≈ 10 ms/s, ≈ 50 Mo | < 0,1 ms/s pour 40 éléments (ESTIMÉ) |

**État d'un élément agrégé** (décision du 24/11) : il garde l'état laissé par le joueur. « En marche » si l'entrée est ouverte, toutes ses zones en AUTO et aucune panne bloquante ; sinon « à l'arrêt » (débit nul, la file se vide par abandons). Le joueur peut le passer **en automatique** depuis la carte du lieu (un automate met les zones en AUTO, ouvre l'entrée, suspend les départs pendant l'orage).

**Formules** (pas de temps `dt` de la page, en secondes réelles comme le moteur) :

| Grandeur | Formule | Source |
|---|---|---|
| arrivées λ | `0,42 × crowd × heure × météo × (0,5 + sat/100) × max(0,1 ; 1 − N/Nmax)` | même formule que `updateVisitors` (`personnes.js`), `Nmax` = longueur de file / pas entre visiteurs |
| capacité μ | `places d'un train / intervalle`, intervalle = **mesuré** en plein détail (moyenne des derniers départs), sinon `max(temps de quai, tour / trains en service)` | fiche agrégée envoyée par le cadre ; tour = `lapDur()` |
| file N | `N += (λ − passagers − abandons)·dt`, passagers = `min(μ·dt, N)` si en marche | — |
| abandons | `N·dt / patience`, patience = 320 s | milieu de `pat` (220 à 420 s) du moteur |
| attente affichée | `N / μ` | comme le pupitre |
| argent | `+ prix × passagers`, salaire par élément ouvert au public | prix du type (5 €), salaire `WAGE` du noyau |
| usures | `+ usure par tour × tours`, tours = passagers / places | fiche agrégée (mesurée en détail, sinon valeurs du type) |
| pannes | tirage par tour avec la probabilité du type ; panne = « à l'arrêt » + alerte sur la carte | `fournit('risque')` du type |

**Précision visée** (critère de l'étape 3) : écart de passagers par plage d'ouverture ≤ 10 % et de file moyenne ≤ 20 % entre les deux régimes, en AUTO stable, sur les quatre attractions du parc. Les transitoires (pannes, manœuvres) ne sont pas reproduits : c'est voulu.

**Réconciliation** (aucun passager créé ni perdu : `arrivés = passagers + abandons + file` à chaque passage) :

| Passage | Ce qui se fait |
|---|---|
| Fermer (détail → agrégé) | le cadre envoie son résumé final (file, état des zones, entrée, usures, pannes, intervalle et tour mesurés), enregistre son état détaillé, puis il est détruit ; `GL.el[id]` reprend. |
| Ouvrir (agrégé → détail) | le cadre relit son état détaillé (ou l'état de départ s'il n'a jamais été ouvert), puis la page lui impose : heure, météo, argent ; usures et pannes de `GL.el[id]` ; **file** : visiteurs ajoutés en fin de file ou retirés du bout pour atteindre `N` ; **trains** : si l'élément était à l'arrêt, ils restent où le joueur les a laissés ; s'il était en marche, ils sont remis aux points d'attente (gare, freins de bloc, garage : `VOIES.attentes`), le premier à quai. Fondu d'une demi-seconde : aucun train ne « saute » à l'écran. |

## 4. Niveaux de détail du dessin

| Zoom | Ce qui est dessiné | Source |
|---|---|---|
| Lieu (tout le parc, tout le domaine) | sol, eau, bâtiments simplifiés, chemins, routes, une couche figée unique ; chaque élément = son tracé en trait épais, couleur selon l'état (en marche, file longue, à l'arrêt, en panne : teintes sourdes, aucun pictogramme), nom et attente en étiquette ; file en densité (trait plus ou moins plein le long de la file) | carte du lieu (`plan.data.js`), `GL` |
| Quartier (zoom intermédiaire) | idem plus trains symboliques (rectangle avançant au débit agrégé, à titre d'illustration) et foule en densité sur les chemins | idem |
| Élément | moteur actuel dans le cadre, plein écran de la carte | `<el>.data.js`, `SITE`, `GAME` |

- On ouvre un élément d'un **clic** sur son tracé (puis « Retour au lieu ») ; le zoom continu qui ouvre tout seul est une étape possible plus tard (§7).
- Couches figées : la page du lieu reprend le principe de `figee()` (`noyau/decor-image.js`) : fond dessiné une fois dans un canevas hors écran, recopié pendant les glissements ; on ne dessine que ce qui est à l'écran.
- Budget visé : **≥ 30 images/s au zoom du lieu** sur téléphone moyen (essai : Chromium, émulation téléphone, processeur ralenti × 4), avec 40 éléments ; plein détail : la cadence actuelle de l'élément. Mémoire : page du lieu ≤ 40 Mo (carte, une couche figée ≈ 11 Mo, `GL`), + ≈ 50 Mo pour l'élément ouvert ; **≤ 100 Mo** au total sur téléphone.

## 5. Sauvegarde, éditeur, rôle par lieu

**Sauvegarde**

| Clé | Contenu | Taille |
|---|---|---|
| `t2z.lieu.<type>.<lieu>.<mode>` (nouvelle) | `GL` complet, dont les résumés de tous les éléments | ≈ 200 o par élément, ≤ 10 Ko pour 40 (ESTIMÉ) |
| `t2z.save.<type>.<lieu>.<el>.lieu-<mode>` | état détaillé d'un élément **déjà ouvert** dans la partie du lieu, format actuel, sans les visiteurs (la file est refaite depuis `N`) | quelques Ko |
| `t2z.save.<type>.<lieu>.<el>.<mode>` | partie « un élément », **inchangée** | — |

La partie du lieu est donc **séparée** des parties par élément (heure et argent communs n'ont pas de sens avec une partie déjà commencée seule) : question 1.

**Éditeur** : rien de nouveau pour un élément (il reste édité seul, WYSIWYG). La page du lieu de l'éditeur (écran « Jeu », branche `page-du-lieu` : horaires, postes de maintenance, objectif commun) gagne la carte du lieu en lecture seule et les objectifs du rôle. Ils s'écrivent dans `lieu.js`, comme aujourd'hui.

**Rôle par lieu** : le format `lieu.js` `objectifs: [{pour, type, valeur}]` (branche `page-du-lieu`, `editor/schema.js` `LIEU_OBJ`, lu par `coucheLieu` de `noyau/base.js`) sert tel quel :

- `pour: 'attraction'` : objectif de **chaque élément** (déjà lu : `type: 'passagers'` → `SITE.goal`) ;
- `pour: 'lieu'` (nouveau) : objectif du **rôle**, lu par la page du lieu seulement.

Le noyau du lieu ne connaît **aucun nom de rôle ni d'objectif** : il tient des compteurs génériques dans `GL.stats` (passagers, débit horaire, attente moyenne et maximale, abandons, incidents = arrêts d'urgence et pannes, départs pendant un orage, capacité offerte en places/h, temps d'arrêt). Le **type de lieu** déclare son rôle en **données**, dans le dépôt du jeu (`lieux/<type>/role.js`, règle #51) :

```js
const ROLE = { nom: "Chef de parc", objectifs: [
  { type: "frequentation", libelle: "Passagers servis par jour", mesure: "passagers", sens: "min" },
  { type: "debit", libelle: "Débit du parc (passagers/h)", mesure: "debit", sens: "min" },
  { type: "attente", libelle: "Attente maximale (min)", mesure: "attenteMax", sens: "max" } ] };
// domaine skiable : « Chef des pistes » ; securite (incidents, sens max, valeur 0 ; départs pendant le vent fort), capacite (places/h offertes), attente
```

L'éditeur propose les `type` du `ROLE` du lieu (choix, pas de saisie libre hors de la valeur) et refuse les autres, comme aujourd'hui.

## 6. Plan en étapes

| # | Livrable | Critère de sortie mesurable | Modèle |
|---|---|---|---|
| 1 | **Page du lieu en lecture seule** : carte du lieu, liste des éléments ; clic → l'élément s'ouvre dans un cadre (sa partie « un élément » actuelle), « Retour au lieu » le détruit | 4 attractions ouvertes et fermées 10 fois : tas de la page revenu à ± 5 Mo ; ≥ 30 images/s au zoom du lieu (essai téléphone) ; batterie et `check.js` inchangés | Sonnet |
| 2 | **Hébergement** : `?dans=lieu`, horloge, météo, argent communs, résumé chaque seconde, clés de sauvegarde du lieu | micro-test du banc `lieu-hote` : deux éléments ouverts tour à tour partagent heure et argent (écart nul), un seul orage ; mode « un élément » : batterie PASS | Opus |
| 3 | **Régime agrégé et réconciliation** : formules du §3, automate, fiche agrégée mesurée | écarts ≤ 10 % (passagers par plage) et ≤ 20 % (file) entre régimes sur les 4 attractions ; 20 ouvertures / fermetures : conservation des passagers exacte | Opus |
| 4 | **Dessin par niveaux** (faite, § État d'avancement) : états colorés, attente, file en densité, couche figée unique, rien hors écran | 40 éléments fictifs (constructeur du banc) : ≥ 30 images/s, page ≤ 40 Mo | Sonnet |
| 5 | **Sauvegarde et reprise du lieu** (faite, § État d'avancement) | rechargement : heure, argent et 40 résumés identiques ; clé du lieu ≤ 10 Ko ; micro-test | Sonnet |
| 6 | **Rôle et objectifs** (faite, § État d'avancement) : `pour: 'lieu'`, `ROLE` du type, page du lieu de l'éditeur, bilan du lieu | objectifs du chef de parc affichés et évalués en jeu ; `editor-test` PASS (refus d'un type hors `ROLE`) | Sonnet |
| 7 | **Essai complet** (fait en émulation, vrai téléphone non testé) : Parc Astérix (4) + 40 fictifs, téléphone | cadence, mémoire ≤ 100 Mo, sauvegarde ; compte rendu | `testeur` Haiku |
| 8 | **Domaine skiable** (lot 5) : rôle « Chef des pistes », remontées agrégées, flux de skieurs entre remontées par les pistes | Vars Les Claux jouable au zoom du domaine ; Escondus ouvrable en détail | Opus |

### État d'avancement

- **Étape 1 faite (14/12, branche `lieu-etape1`)** : modèles `tools/jeu/lieu.html` + `tools/jeu/lieu.js` (à copier dans le dépôt de jeu, comme `choix.js`) : `lieu.html?type=&lieu=[&mode=][&moteur=]` lit seulement `lieux/index.js` et `lieux/<type>/<lieu>/lieu.js` (aucun moteur, aucun `*.data.js`). Carte : emprise `bbox` du lieu, sinon emprise des attractions positionnées + 300 m (ESTIMÉ), sinon cadre neutre ; position d'une attraction = `LIEU.origines[<id>]` (seule position géographique disponible sans charger un moteur : les `*.data.js` sont en mètres locaux) ; sans position : point creux sur une rangée au bas de la carte et « Position non renseignée ». Liste : nom, « Dans le jeu » (lecture seule), « Partie en cours » lue dans la sauvegarde du mode ; « Retour au choix du lieu » = `index.html`. Clic (point ou liste) : **un seul** `iframe` plein écran `jeu.html?type=&lieu=&el=&mode=&dans=lieu` ; Échap, bouton de la page ou bouton du jeu le **détruit** ; ouvrir une autre attraction détruit d'abord l'ancien.
- **Message du moteur** (`engine/noyau/demarrage.js`, mode `?dans=lieu` seulement dans un cadre ; sans lui rien ne change) : `postMessage({quoi:'pret'|'ferme', el}, '*')` vers la page parente, `el` = paramètre `el` de l'adresse ; `pret` une fois le jeu démarré, `ferme` au bouton « Retour au lieu » (inséré en tête de `header`, l'ancien lien « ← » est masqué) ou à Échap (sauf plein écran de la carte, quitté d'abord) ; la partie est enregistrée juste avant (même fonction que `pagehide`). La page ignore tout message qui ne vient pas de son cadre. Rien d'autre n'est lu ni écrit (pas d'horloge commune : étape 2).
- **Limites** : les positions n'existent que si `origines` est renseigné (aujourd'hui le serveur ne l'écrit que quand le lieu a des postes : à rendre systématique avant l'adoption par les parcs) ; pas de fond de carte (sol uni, grille, échelle : le tracé des attractions et `plan.data.js` viendront avec l'étape 4) ; pas de simulation ni d'état coloré ; critères mesurés de l'étape 1 (tas à ± 5 Mo après 10 ouvertures de 4 attractions, ≥ 30 images/s au zoom du lieu en émulation téléphone) **non mesurés** : l'essai ne fait que 5 ouvertures de 2 attractions fabriquées et vérifie qu'aucun cadre ne reste.
- Essai : `NODE_PATH=$(npm root -g) node tools/lieu-test.js [--shot=f.png]` (dépôt de jeu jetable simulé, une ligne par vérification, `PASS`).
- **Étape 2 faite (14/12, branche `lieu-etape2`) : heure, météo et argent communs** (sans le résumé par élément, voir limites).
  - **Météo extraite** dans `engine/noyau/meteo.js` (`METEO.neuve(alea)`, `METEO.pas(w, dt, alea)` qui rend le changement survenu, `METEO.nom`), chargé en premier par le moteur ; `updateWeather` (`noyau/partie.js`) garde le journal, l'éclair et le bac à sable. Mêmes suites qu'avant pour une même graine (micro-test du banc `meteo-identique`).
  - **Page du lieu** (`tools/jeu/lieu.js`) : état commun `GL = {time, played, day, speed, sandbox, money, sat, wx, stats, statsJour, vu}`, simulé toutes les 250 ms même sans attraction ouverte : horloge comme le moteur (30 s de jeu par seconde réelle × vitesse, horaires de `LIEU.hours`, retour à l'ouverture = jour suivant, `statsJour` remis à zéro), météo `METEO` (lue par `lieu.html` dans le même moteur que `jeu.html` : `MOTEUR` ou `?moteur=` ; absente : beau temps fixe ; bac à sable : beau temps), départ 3000 € et 75 % comme le moteur. Barre d'état sobre dans l'en-tête : « Jour 1 · 10:24 · Beau temps · 2 950 € · Satisfaction 76 % ».
  - **Moteur dans le cadre** (`HOTE`, `noyau/partie.js` ; protocole dans `noyau/demarrage.js`) : n'avance plus `G.time` et ne tire plus de météo ; `G.played` (temps d'exploitation de l'attraction) avance toujours ; sauvegarde de l'attraction sous `t2z.save.<type>.<lieu>.<el>.lieu-<mode>`, séparée de la partie « un élément » (Q1). Sans `?dans=lieu` : rien ne change.
  - **Protocole** (`postMessage`, toujours avec `el`) :

| Sens | Message | Quand | Effet |
|---|---|---|---|
| cadre → page | `{quoi:'pret'}` | tout le moteur chargé et la partie relue (évènement `t2z-moteur-charge` de `engine/moteur.js`) | la page envoie aussitôt l'état |
| page → cadre | `{quoi:'etat', heure, jour, wx, argent, satisfaction, vu}` | à `pret` puis à chaque pas (250 ms) | le jeu adopte l'heure et la météo (journal « Averse », « Orage… » comme avant) ; argent et satisfaction = ceux de la page + variations envoyées non encore vues (`vu` = dernier `n` reçu) + variations pas encore envoyées |
| cadre → page | `{quoi:'delta', n, argent, satisfaction, bilan:{riders, income, costs, fines, quits, turned, disp}, vitesse}` | toutes les 250 ms s'il y a du nouveau, et juste avant `ferme` | ajouté à `GL.money`, `GL.sat`, `GL.stats`, `GL.statsJour` ; `GL.speed` = vitesse choisie dans le jeu |
| cadre → page | `{quoi:'ferme'}` | « Retour au lieu », Échap | la page détruit le cadre ; `GL` est gardé (vitesse 0 ramenée à 1) |

  - **Limites** : `GL` n'est pas enregistré (étape 5 : recharger la page du lieu le remet au départ) ; ni salaires ni recettes sans attraction ouverte (régime estimé : étape 3) ; affluence (`crowd`) restée propre à chaque attraction ; fenêtres du jeu ouvertes (aide, bilan) : le jeu est en pause mais l'heure du lieu avance ; « Nouvelle partie » dans le cadre quitte le mode du lieu ; résumé par élément (`fournit('resume')`) et micro-test `lieu-hote` du plan non faits (le protocole est essayé par `tools/lieu-test.js`) ; horaires lus par une copie de `horaires()` dans `lieu.js` (page sans moteur).
  - Essai : `tools/lieu-test.js` vérifie en plus : météo du moteur chargée et barre d'état, horloge qui avance cadre fermé, heure et pluie de la page adoptées par le jeu, dépense de 100 € reportée dans `GL.money` et le bilan, état gardé après fermeture, argent du lieu repris à la réouverture (pas celui de la sauvegarde), clé `…lieu-career`, horloge propre hors lieu.

- **Étape 3 faite (15/12, branche `lieu-etape3`) : régime estimé et passage entre régimes.**
  - **Module** `engine/noyau/estime.js` (`ESTIME`, sans dépendance au moteur ; chargé par le moteur après `meteo.js` et par `lieu.html`). État d'une attraction estimée : `{ouvert, suspendu (orage), pannes, barrieres, fileOuverte, file, fileQ, route, affluence, patience, usures, trains:[{i, usure, hs, panne}], arrivees, passagers, abandons, refoules, departs, recettes, recettesJour}` ; paramètres `p = {capacite, placesQuai, trajet, intervalle, tour, enLigne, prix, longFile, risques, train, mesure}`.
  - **Formules** (pas `dt` en secondes de simulation, comme le moteur) :

| Grandeur | Régime estimé | Source dans le moteur |
|---|---|---|
| arrivées | `ESTIME.arrivees(crowd, heure, ouverture, fermeture, météo, sat, N, longueur de file, dt)` = `0,42·crowd·heure·météo·(0,5+sat/100)·max(0,1 ; 1 − N·0,42/longueur/max(1, crowd²))·dt` ; file pleine (`N·0,42+1 > longueur`) → refoulé | **la même fonction** est appelée par `updateVisitors` (micro-test `estime-identite` : identique sur 20 000 entrées et 5 000 pas) |
| trajet | un arrivant met `trajet` = accès / 3,2 m/s + file / 4,5 m/s avant d'être au quai | vitesses de `joinQueue` et de la file |
| abandons | attente prévue `W = max(0, file − placesQuai)/μ × impatience` (personne ne part une fois aux places d'attente du quai) ; part `(W − 220)/(420 − 220)` des arrivants partira, après sa patience moyenne ; sans départ de train, toute la file s'en va en 320 s en moyenne | `pat` tiré entre 220 et 420 s × `PAT_M`, attente comptée ×3 orage, ×1,5 pluie |
| départs | un train toutes les `intervalle` s, avec `min(places, file)` ; aucun départ si panne, voie hors service, orage | intervalle **mesuré** (moyenne des 8 derniers écarts entre départs, `intervalleMes`), sinon `max(26 s ; tour / trains en service)` |
| usure, pannes | à chaque départ, usures `parTour` et tirage `p·((u − seuil)/plage)²` (lift, freins) ou linéaire (lapbars), train hors service à 100 | table `RISQUES` de `montagnes-russes/etat.js` (parcours d'eau : `aquatique/entretien.js`), lue par le moteur ET envoyée dans le profil |
| argent | `+ prix` par passager ; fonctionnement 1 170 € par heure (ESTIMÉ) tant que l'attraction est ouverte au public ; aucune amende (l'automate ne fait partir aucun train sous l'orage) | `PRIX`, `WAGE` (= `ESTIME.SALAIRE`) |
| satisfaction | `+0,07 / 0,04 / 0,015` par passager selon `W` (< 80 s, < 180 s, au-delà), ×0,4 si voie usée > 75 ; −0,35 par abandon, −0,01 par refoulé | `updateStation`, `updateVisitors`, `joinQueue` |

  - **Automate** : l'orage suspend départs et entrée, sa fin les rend ; entrée fermée hors de la plage d'ouverture (jamais aujourd'hui : l'horloge du lieu y reste) ; il ne change JAMAIS `ouvert`, pannes, barrières, affluence, patience (décision du propriétaire) : une panne tirée en estimé reste jusqu'à la réparation par le joueur, dans l'attraction ouverte.
  - **Fiche sans profil** (attraction jamais ouverte, ESTIMÉ) : lue par la page dans un cadre jetable (`<el>.data.js` et `<el>.game.js` facultatifs, `<el>.js`), une attraction à la fois : places = wagons × places, trains en service = 1 s'il y a un garage (le moteur y range les autres), sinon tous ; tour = longueur du circuit / 9 m/s + 26 s à quai (ESTIMÉ d'après les mesures de Zeus et Hourra : 10,4 et 8,0 m/s, 31 et 22 s) ; places d'attente = places d'un train (réserve inconnue) ; aucune panne tirée tant que les lois du type ne sont pas connues (premier profil).
  - **Protocole** (en plus de l'étape 2) :

| Sens | Message | Quand | Effet |
|---|---|---|---|
| cadre → page | `{quoi:'profil', ouvert, file, abord, barrieres, fileOuverte, longFile, trajet, affluence, patience, capacite, placesQuai, prix, tour, tourMesure, intervalle, enLigne, usures, pannes, trains, risques, train}` (`lieuProfil()`) | chaque seconde, et juste avant `ferme` | gardé ; à la fermeture, `ESTIME.reprendre` : l'état réel devient l'état estimé, les passagers assis (`abord`) sont comptés transportés (recette comprise) |
| page → cadre | `{quoi:'etat-attraction', etat}` (`ESTIME.versMoteur`) | juste après `pret`, avant le premier `etat` | `lieuReprise` : entrée, barrières, affluence, patience, usures, pannes (`repriseLieu` du type ; défaut de lapbars remis seulement sur le train à quai) ; places d'attente et sièges vidés (`videLieu`), file **refaite** à `file` visiteurs (`fileRemplir` : de la gare vers l'entrée, puis par l'accès) ; trains laissés où la partie de l'attraction les a laissés |
| page → cadre | `{quoi:'fermer'}` | Échap sur la page, autre attraction ouverte, `fermer()` | le jeu fait comme « Retour au lieu » (sauvegarde, `delta`, `profil`, `ferme`) ; la page détruit le cadre au plus tard 2 s après |

  - **Conservation** : au passage détail → estimé, file estimée = file + accès + places d'attente du moteur, assis = transportés ; estimé → détail, le moteur refait exactement cette file ; dans le régime estimé, `arrivés = transportés + abandons + Δ(file)` exactement (micro-test `estime-conservation`, 20 allers-retours). États gardés : `estime-etats` (panne et barrière fermée gardées dans les deux sens, panne non réparée par l'automate, orage qui suspend puis rend, entrée fermée, panne tirée avec les lois du moteur).
  - **Écarts mesurés** (`node tools/lieu-ecart.js --jeu=<parcs> --type=parc --lieu=<lieu> --el=zeus,hourra --affluence=0.3,1,2 --chauffe=540 --mesure=1080` ; moteur local vérifié ; beau temps, AUTO stable sans panne, opérateur scripté ; 18 h de jeu mesurées après 9 h de chauffe ; graine 1) :

| Attraction, affluence | Passagers détail / estimé (écart) | File moyenne détail / estimé (écart) | Fiche seule : passagers, file |
|---|---|---|---|
| Zeus 30 % | 398 / 389 (−2,3 %) | 37,4 / 27,1 (**−27,8 %**) | −7,3 %, −17,6 % |
| Zeus 100 % | 448 / 448 (0 %) | 212,9 / 214,5 (+0,8 %) | −6,3 %, −41,6 % |
| Zeus 200 % | 448 / 448 (0 %) | 256,7 / 273,9 (+6,7 %) | −6,3 %, −22,9 % |
| Hourra 30 % | 252 / 252 (0 %) | 89,4 / 90,5 (+1,2 %) | +11,1 %, −30,0 % |
| Hourra 100 % | 266 / 252 (−5,3 %) | 112,3 / 119,5 (+6,4 %) | +5,3 %, −14,9 % |
| Hourra 200 % | 252 / 252 (0 %) | 175,3 / 204,4 (+16,6 %) | +11,1 %, +3,0 % |

    Objectif atteint avec le profil mesuré (passagers ≤ 10 %, file ≤ 20 %) sauf **Zeus à 30 %** (file −28 %) : file courte, l'essentiel de l'attente est le trajet jusqu'au quai, plus long dans le jeu (escaliers, arrêts derrière les autres) que la marche libre comptée ici. Les abandons sont sous-estimés (Zeus 100 % : 70 contre 185) : non visé. Avec la seule fiche (attraction jamais ouverte), la file est fausse jusqu'à −42 % (réserve de la zone d'attente inconnue sans le moteur). Passagers égaux à 0 % : file saturée, le débit est celui de l'intervalle mesuré.
  - **Limites** : un seul cas de file courte hors objectif (ci-dessus) ; régime estimé seulement en « AUTO stable » : ni manœuvres de garage, ni travaux, ni évacuation ; trains au garage ou en ligne non changés par l'automate (`enLigne` du dernier profil) ; attente déjà faite inconnue à la reprise (visiteurs refaits avec une attente nulle) ; passagers estimés comptés au départ du train (le moteur les compte à la descente) ; salaires payés seulement par une attraction ouverte au public (le moteur les paie toujours) ; `GL` toujours non enregistré (étape 5) ; la fiche lit les données de chaque attraction au chargement de la page (40 attractions : quelques Mo, une seule fois) ; « 20 ouvertures et fermetures » du plan faites au banc (`estime-conservation`), pas dans la page.
  - Essai : `tools/lieu-test.js` vérifie en plus : fiches lues, état en texte dans la liste, ouverture d'une attraction estimée (file, panne, entrée, affluence reprises), l'autre attraction vit en estimé pendant ce temps et pas l'ouverte, fermeture : état réel repris.

- **Étape 4 faite (15/12, branche `lieu-etape4`) : dessin par niveaux de la carte de la page du lieu** (aucun changement du moteur : `tools/jeu/lieu.js`, `lieu.html`, nouveau `lieu-carte.js` à copier avec eux ; `plan.data.js` du lieu lu s'il existe).
  - **Deux niveaux de dessin, selon l'échelle `pm` (pixels par mètre)** ; seuil `S_QUARTIER` = **0,3 px/m (ESTIMÉ : un circuit de 500 m y fait 150 px)**. *Lieu* (`pm` < 0,3) : sol, emprise, grille, échelle, plan du lieu simplifié (eau, pelouses, forêts, zones piétonnes, routes et chemins longs de 30 px au moins, bâtiments réduits à leur boîte), un symbole par attraction : acier = disque, bois = carré, inversé = losange, bobsleigh = triangle (type lu dans `SITE.kind`, ajouté au message `fiche` de l'étape 3 ; disque tant qu'il n'est pas lu), nom (jamais deux noms qui se recouvrent), état en couleur sourde (ouverte vert, fermée gris, en panne brun-rouge, départs suspendus jaune terne, ouverte à l'écran or ; sans pictogramme), file = trait d'épaisseur proportionnelle au nombre de visiteurs (1 à 8 px). *Quartier* (`pm` ≥ 0,3) : idem, plan complet (contours des bâtiments à partir de 1,5 px/m) et **tracé simplifié du circuit de chaque attraction**, en couleur d'état. *Plein détail* : n'est pas un niveau de dessin, un clic sur le symbole ou, au niveau quartier, sur le tracé (à 12 px) ouvre le cadre comme à l'étape 1.
  - **Lecture à la demande** : au niveau *quartier* seulement, une attraction est lue quand son origine est à moins de `MARGE_CHARGE` = 150 m de la vue (ESTIMÉ : portée d'un circuit autour de sa gare) ; une à la fois, dans un cadre jetable qui lit `<el>.data.js` (puis `<el>.js` si `OSM` n'y est pas) et renvoie `OSM.cps` (x, z) ; tracé simplifié à 1 m (Douglas-Peucker), gardé en mémoire (quelques centaines d'octets), re-simplifié à la tolérance du zoom (puissances de 2 m, en cache). Au niveau *lieu* rien n'est lu. Limite : un circuit dont l'origine est à plus de 150 m de la vue n'est dessiné qu'une fois lue ; les fiches du régime estimé (étape 3) lisent toujours toutes les attractions au chargement de la page.
  - **Couches comme `figee()` du moteur** : deux canevas plus grands que la vue (marge de 30 % de la plus grande dimension, entre 100 et 200 px ; au plus 2,5 millions de pixels chacun), déplacés par transformation CSS pendant un glissement (zéro redessin). *Couche statique* (sol, grille, plan) redessinée seulement si la vue sort de 80 % de la marge, si l'échelle s'écarte de plus de × 1,25 de celle du dessin (agrandie en attendant, nette 160 ms après la dernière molette) ou si le niveau change ; seuls les éléments du plan dans la fenêtre sont dessinés (grille de culling, 150 m) et un seul chemin par couche. *Surcouche d'états* (tracés, symboles, noms, files) redessinée au pas de la page (4 par seconde au plus) et seulement si un état ou une file a changé, ou quand la vue sort de la marge. Commandes : glisser (un doigt ou la souris), molette, pincement, boutons + et −.
  - **Mesure reproductible** : `NODE_PATH=$(npm root -g) node tools/lieu-perf.js [--tel] [--cpu=4] [--naif]` sur le **lieu fictif** de `node tools/lieu-fictif.js <dossier>` (40 attractions réparties sur 2,2 km, circuits synthétiques de 250 à 700 m, 4 types de voie, plan de 376 bâtiments / 303 chemins et routes ; 3 attractions jouables du banc ; états variés par `varier`). Chromium sans carte graphique (dessin logiciel), mesures du 15/12 : **fenêtre 1000 x 650** : glissement « lieu » 60 images/s, glissement « quartier » 60, molette 56 ; même mesure de la version « tout redessiné à chaque image » (`?naif=1`, avant la couche figée) : 55, 34, 36. **Téléphone émulé 390 x 780, densité 2, processeur ralenti × 4** : 51 / 42 / 35 images/s (avant d'alléger le tracé des routes et d'élargir la marge : 37 / 38 / 35 avec des images de 150 à 300 ms ; le dessin d'une couche coûtait 170 à 290 ms à ce régime, 100 ms après). Premier affichage : 78 ms (fenêtre), 340 ms (téléphone × 4). **Mémoire** : tas JavaScript 5 Mo + canevas 8 Mo (fenêtre) ou 12 Mo (téléphone) = **14 à 17 Mo** (`performance.memory` après ramasse-miettes + estimation largeur x hauteur x 4 octets), loin de 40 Mo (page) et de 100 Mo (total) ; les 4 attractions ouvertes en cadre s'ajoutent (≈ 50 Mo chacune : une seule à la fois). Écran réel : non mesuré.
  - **Essais** : `node tools/lieu-carte-test.js` (Node pur : seuil de niveau, simplification, grille, conversion du plan, distance), `node tools/lieu-test.js` étendu (vue d'ensemble au niveau lieu sans rien lire ; quartier : seule l'attraction dans la vue est lue ; glissement sans redessin de la couche statique ; surcouche ≤ 4 redessins/s au repos ; vue déplacée = lecture à la demande, tracé gardé ; clic sur un tracé hors du symbole ouvre le cadre ; molette passe au niveau quartier ; lieu fictif : un coin de la carte ne lit que ses voisines).
  - **Limites** : seuil de niveau, portée de lecture, couleurs et tailles ESTIMÉS ; pas de zoom automatique vers le plein détail (clic seulement) ; pas de trains symboliques ni de foule en densité (non demandés ici) ; la file est un trait au symbole (pas le long de la vraie file : `SITE.queue` n'est pas lu) ; les routes et chemins de `plan.data.js` sont dessinés sans largeur réelle ; couches `evenodd` : deux pelouses qui se recouvrent s'annulent ; non essayé sur le plan réel du Parc Astérix ni sur un vrai téléphone ; essai à 40 attractions jouables (ouvertes dans le cadre) non fait : seules 3 le sont dans le lieu fictif.

- **Étape 5 faite (15/12, branche `lieu-etape5`) : sauvegarde et reprise de l'état commun du lieu** (moteur inchangé : `tools/jeu/lieu.js`, `lieu.html`, nouveau `lieu-sauve.js` à copier avec eux, facultatif : sans lui, pas de sauvegarde).
  - **Clé** `t2z.lieu.<type>.<lieu>.<mode>`, texte JSON de version `v: 1` : `{v, time, played, day, speed, money, sat, wx, stats, statsJour, ouverte, el: {<id>: {e: état estimé, p: fiche ou profil mesuré, k: type de voie}}}` (nombres arrondis à 4 décimales). Écriture pure et lecture tolérante dans `lieu-sauve.js` (`SAUVE.ecrire`, `SAUVE.lire`, sans page ni stockage) ; la page lit et écrit le stockage.
  - **Quand** : au plus toutes les 5 s (pas de la page), à l'ouverture et à la fermeture d'une attraction, à la fermeture de la page (`pagehide`, `beforeunload`, page cachée). **Au chargement** : s'il existe une sauvegarde utilisable, bandeau sobre « Partie enregistrée : jour N, hh:mm, argent. [Reprendre] [Nouvelle partie] » ; tant qu'il est là rien n'avance et rien n'est écrit. `?reprise=oui` reprend sans question, `?reprise=non` repart à zéro. « Reprendre » rouvre l'attraction qui était ouverte. « Nouvelle partie » efface la clé du lieu et les parties `…lieu-<mode>` des attractions dans le lieu (jamais la partie « un élément »).
  - **Tolérance** (micro-test `tools/lieu-sauve-test.js`, essai `tools/lieu-test.js`) : texte absent, tronqué, non JSON, version inconnue, sans argent lisible : ignoré, partie neuve, sans bandeau (la clé est réécrite à la première sauvegarde, y compris une version inconnue : un navigateur plus ancien écrase une sauvegarde plus récente) ; champ de mauvais type : valeur par défaut (satisfaction 75 %, jour 1, vitesse 1, beau temps, bilan à zéro) ; heure hors des horaires actuels : retour à l'ouverture ; attraction retirée du lieu : ignorée (et l'attraction ouverte oubliée) ; attraction ajoutée : état neuf, fiche relue dans ses données ; fiche inutilisable (sans places ni intervalle) : écartée, relue ; météo inconnue du moteur de la page : beau temps. Stockage indisponible (accès refusé) : aucun bandeau, aucune écriture, aucune erreur, le lieu et le jeu dans le cadre se jouent normalement ; écriture refusée (quota) : réessayée au pas suivant.
  - **Une seule source de vérité avec le cadre** : l'attraction ouverte n'est pas copiée dans `GL` pendant qu'elle est ouverte (la page ne la fait pas vivre : `enDetail`) ; ce qui s'écrit pour elle est calculé à l'écriture sur une COPIE de son état estimé reprise avec le dernier profil du cadre (`ESTIME.reprendre`, profil envoyé chaque seconde : au plus 1 s de retard) ; à la fermeture le même profil est versé pour de bon dans `GL`. Au rechargement, `etat-attraction` (étape 3) impose cet état au jeu, qui refait sa file ; sa propre sauvegarde `…lieu-<mode>` ne sert plus qu'aux trains et à ce que le profil ne porte pas. Essayé : ouvrir, jouer, fermer ; recharger page fermée ; recharger attraction ouverte puis « Reprendre » : file (± 3), panne, affluence retrouvées.
  - **Rechargement identique** (essai) : horloge figée, `sauver()`, rechargement, « Reprendre » : le texte relu puis réécrit est identique à la sauvegarde (heure, argent, satisfaction, météo, bilans, état et fiche de chaque attraction) ; vitesse 0 (pause) ramenée à 1, la page ne reste jamais en pause sans attraction ouverte. Aussi mesuré sur le lieu fictif de 40 attractions (3 jouables) : identique.
  - **Taille** : lieu fictif, 40 attractions (3 profils mesurés, 37 fiches) : **23 Ko**, une sérialisation 0,4 ms ; micro-test avec 4 lois de risque par fiche (pire cas plausible) : 56 Ko, soit 1,4 Ko par attraction (pas 200 octets : la fiche et ses lois de risque sont écrites pour ne pas relire 40 jeux de données) ; < 200 Ko visés, mais **supérieur aux 10 Ko estimés au §5 pour 40 résumés** (la fiche en fait l'essentiel). Quota de 5 Mo de localStorage : 1 %.
  - **Limites** : les passagers déjà assis dans l'attraction ouverte au moment d'un rechargement brutal ne sont pas comptés (reversés à la fermeture normale seulement) ; l'argent dépensé dans le cadre depuis le dernier `delta` (250 ms) n'est pas dans la sauvegarde ; deux onglets du même lieu s'écrasent mutuellement (pas de verrou) ; la partie « un élément » n'est ni lue ni écrite ; rien n'est écrit tant que le bandeau attend, donc fermer l'onglet sans choisir laisse la sauvegarde telle quelle ; non essayé sur le lieu réel du Parc Astérix ni sur un vrai téléphone (quota, mode privé).
  - Essais : `node tools/lieu-sauve-test.js` (Node pur, 16 vérifications), `tools/lieu-test.js` étendu (départ sans sauvegarde, aller-retour avec cadre, bandeau et attente, reprise identique, rechargement avec attraction ouverte, nouvelle partie, 5 sauvegardes abîmées, lieu modifié, stockage indisponible).

- **Étape 6 faite (15/12, branche `lieu-etape6`) : rôle du joueur et objectifs du lieu** (moteur de jeu inchangé ; nouveau `engine/noyau/role.js`, chargé par la page du lieu et par l'éditeur ; `tools/jeu/lieu.js`, `lieu.html`, `lieu-sauve.js` à recopier ; éditeur : `schema.js`, `jeu.js`, `index.html`).
  - **Table des rôles dans les données** (`ROLE.LIEUX`, `role.js`) : type de lieu → libellé du type, libellé du rôle, actions, types d'objectifs. `parc` : « Chef de parc » (ouvertures, débit, maintenance, sécurité) ; `station` : « Chef de station » (ouvertures, réglages = vitesse des remontées, sécurité, débit, maintenance). Aucun texte de rôle dans un parc : un nouveau type de lieu = une ligne de la table. Le type de lieu s'écrit dans `lieu.js` (`role: 'parc' | 'station'`) par l'éditeur ; **sans `role`, aucun rôle, aucun bouton d'action** (comportement d'avant). Ce n'est pas le dossier `lieux/<type>/` de l'adresse qui décide.
  - **Page du lieu** : le rôle s'affiche sobrement dans l'en-tête (« Chef de parc ») ; sous chaque attraction qui n'est pas à l'écran, seulement les boutons du rôle, qui agissent sur son état estimé (aucune valeur à saisir) : **Ouvrir / Fermer** (`ouvert`), **Débit − / +** (affluence par paliers 30, 60, 100, 150, 200 %), **Réviser** (pannes et usures remises à zéro, grisé tant que rien n'est usé), **Fermer / Rouvrir l'accès** (sécurité : `fileOuverte`), et pour la station **Vitesse − / +** (75, 100, 125 % : nouveau champ `vitesse` de l'état estimé, `ESTIME.pas` en tient compte ; affiché dans la ligne de l'attraction). Une action hors du rôle est refusée (`agir()` rend faux). L'attraction ouverte à l'écran se commande dans le jeu : boutons grisés.
  - **Objectifs du lieu** : `LIEU.objectifs` `{pour: 'lieu', type, valeur}` (le format de la branche `page-du-lieu` sert tel quel ; `pour: 'attraction'` inchangé, toujours lu par le moteur, qui ignore les `pour: 'lieu'`). Types (`ROLE.OBJECTIFS`) : passagers servis par jour, débit moyen (passagers par heure), visiteurs partis sans monter (au plus), satisfaction, attractions en panne en même temps (au plus), argent en caisse (parc seulement, pas en bac à sable). **Mesures prises sur l'état commun `GL`** : `statsJour.riders`, `statsJour.quits`, `sat`, `money` ; **deux sont dérivées (ESTIMÉ)** : débit = passagers du jour / heures de jeu écoulées (mesuré à partir d'une heure d'ouverture), sécurité = nombre d'attractions en panne au même instant (état estimé, ou dernier profil pour l'attraction à l'écran). Aucun nouveau compteur dans le moteur ; les « arrêts d'urgence » et « départs pendant un orage » du §5 n'existent pas dans `GL.stats` : non repris. Bornes, pas et cibles de départ ESTIMÉS.
  - **Évaluation** (`ROLE.etat`, `ROLE.avancer`, pure) par jour de jeu : « au moins » atteint dès que la cible est atteinte (conservé même si le chiffre retombe), manqué si la journée se termine avant ; « au plus » manqué dès le dépassement (conservé), atteint si la journée se termine sans dépassement. Compteurs « jours : N atteint(s), M manqué(s) » gardés d'un jour à l'autre, états remis à « en cours » au jour suivant. Affichage : liste, valeur sur cible, barre de progression, état.
  - **Sauvegarde** : `t2z.lieu.…` passe à `v: 2` avec un champ facultatif `obj: {jour, r: {<type>: {e, ok, ko}}}` (écrit seulement s'il y a des objectifs) ; **la version 1 de l'étape 5 est toujours lue** (objectifs repartis à neuf), `vitesse` des attractions retombe à 1 par la fusion avec l'état neuf. Une version inconnue (3 et plus) reste ignorée ; un navigateur de l'étape 5 ne lit pas une sauvegarde de version 2 (il repart à neuf).
  - **Éditeur** (page du lieu, onglet « Objectifs communs », en dessous de l'objectif commun des attractions, tout au clic ou au curseur) : liste « Type de lieu » (Non précisé, Parc d'attractions, Domaine skiable) qui annonce le rôle ; « Ajouter un objectif » = liste des types permis par le rôle (ou tous sans rôle), cible de départ réglée ensuite au curseur (bornes et pas du type), « Retirer » ; changer de type de lieu est refusé tant qu'un objectif n'est pas permis par le nouveau rôle (message du serveur, rien d'écrit). `validateLieu` refuse type inconnu, type hors du rôle et cible hors bornes ; l'objectif commun des attractions (Origine, curseur) ne touche plus aux objectifs du lieu.
  - **Compatibilité** : lieu sans `role` ni objectifs = page d'avant, sans erreur ; moteur sans `role.js` (version antérieure) : `lieu.html` le charge en facultatif, page normale.
  - **Limites** : « Réviser » est gratuite et instantanée (coût et délai de la maintenance non modélisés, ESTIMÉ) et la maintenance détaillée reste dans l'attraction ouverte ; la vitesse de la remontée n'agit que sur le régime estimé (l'attraction ouverte à l'écran ne la reçoit pas : pas de remontée jouable avant l'étape 8) ; « sécurité » = fermer l'accès à la file, pas d'arrêt d'urgence distinct ; le débit d'un objectif est une moyenne du jour, pas un débit mesuré par attraction ; objectifs évalués seulement pendant que la page du lieu est ouverte ; non essayé sur un vrai lieu de parc ni sur téléphone.
  - Essais : `node tools/role-test.js` (Node pur, 19 vérifications : rôle selon le type, objectifs permis, mesures, évaluation, jours successifs, lecture tolérante), `node tools/lieu-sauve-test.js` (+3 : objectifs, version 1), `tools/lieu-test.js` étendu (rôle de parc et de station, actions du rôle seules, action hors rôle refusée, objectifs évalués, atteint conservé, fin de journée, rechargement, sauvegarde de version 1, lieu sans rôle, `role.js` absent), `node tools/editor-test.js --seulement=lieu` étendu (type de lieu, ajout, curseur, retrait, refus, aucun champ à saisir), batterie 60 PASS.


- **Étape 7 faite en ÉMULATION (15/12, branche `lieu-etape7`) : essai complet sur téléphone émulé. UN VRAI TÉLÉPHONE N'A PAS ÉTÉ ESSAYÉ (aucun n'est disponible ici) : tout ce qui suit vient de Chromium sans carte graphique, ralenti × 4 ; les images/s d'un vrai téléphone (carte graphique) peuvent être meilleures ou pires, la mémoire réelle dépend de l'appareil.**
  - **Mesure reproductible** : `NODE_PATH=$(npm root -g) node tools/lieu-telephone.js [--cible=fictif|asterix] [--parcs=<export de origin/main de osmrides_parks>] [--cpu=4] [--cycles=5] [--secondes=20]` : Chromium 390 x 780, densité 2, tactile (événements tactiles du protocole : un doigt, deux doigts), processeur × 4. Scénario : page neuve, glisser, pincer (écarter, rapprocher), rechargement et « Reprendre », ouvrir une attraction au toucher, jeu accéléré (vitesse × 8), fin de journée (le moteur n'a pas de rendu de nuit : le passage au jour suivant en tient lieu), orage imposé, fermeture, rechargement et reprise, cycles ouvrir / fermer. Le Parc Astérix s'essaie avec l'export de `git archive origin/main` des parcs (lu seulement) copié dans un dossier jetable avec les modèles de `tools/jeu/` ; moteur de ce dépôt.
  - **Lieu fictif, 40 attractions** (3 jouables) : premier affichage 0,3 s ; glisser 57 à 58 images/s, pincer 50 à 84 (quelques images de 100 à 135 ms au changement de niveau) ; **mémoire de la page 5 Mo de tas + 11,6 Mo de canevas** ; pendant le jeu (page + cadre) **tas 11 Mo + canevas 7,3 Mo + 11,6 Mo = 30 Mo, soit 30 % du budget de 100 Mo** ; ouverture d'une attraction 2,6 à 4,6 s ; 5 cycles ouvrir / fermer : **tas inchangé (+ 0,1 Mo)**, aucun cadre qui reste ; rechargement : bandeau, reprise fidèle (jour, argent, heure) ; fin de journée : le cadre prend l'heure et le jour de la page ; orage : le cadre le reçoit ; aucune erreur.
  - **Parc Astérix (4 attractions, lieu réel des parcs)** : s'ouvre ; carte 60 images/s partout (aucune image longue) ; mémoire pendant Zeus : tas 13 Mo + canevas 15 Mo = **29 Mo** ; 5 cycles : tas inchangé ; fin de journée, orage, rechargement : comme ci-dessus. Les parcs n'ont pas encore `origines` ni `bbox` dans `lieu.js` (les quatre points sont donc sur une rangée au bas de la carte, « Position non renseignée ») et `plan.data.js` n'est pas dessiné faute d'emprise : à renseigner avant l'adoption (déjà listé en « Limites » de l'étape 1).
  - **Cadence du jeu dans le cadre** : seulement 6,5 à 7 images/s (fictif) et 2,5 à 2,8 (Zeus) à ce régime, mais le jeu seul fait 7,6 et 3,2 dans les mêmes conditions : c'est le dessin de l'attraction, pas la page (Chromium logiciel × 4 n'est pas un téléphone ; la cadence de l'élément est « inchangée » comme prévu au §4). Reste un surcoût de la page de 15 à 20 % en les comparant ; **défaut corrigé** : la carte cachée derrière le cadre se redessinait encore (surcouche des états, jusqu'à 4 fois par seconde, sur le même processeur que le jeu) ; elle ne se redessine plus tant qu'une attraction est ouverte et reprend à la fermeture (micro-test `tools/lieu-cache-test.js`, rouge sans la correction) ; gain mesuré : jeu à vitesse 1 de 5,8 à 6,8 images/s.
  - **Faux positif écarté** : un premier essai montrait + 0,4 Mo de tas par cycle ; cause : `waitForFunction` de Playwright dans le cadre (objets laissés dans le tas partagé), pas la page. Sans cette attente : + 0,1 Mo après 5 cycles. Le tas de la page et du cadre est un seul chiffre (`performance.memory` est celui du processus, cadre de même origine).
  - **Non testé** : vrai téléphone (cadence réelle avec carte graphique, mémoire réelle, toucher réel, quota de stockage, mode privé) ; jeu de 2 minutes complètes à vitesse 1 (20 s réelles à vitesse × 8 = 80 min de jeu essayées) ; 40 attractions toutes jouables dans le cadre (3 le sont dans le lieu fictif) ; lieu réel avec positions et plan (voir ci-dessus) ; autres attractions du Parc Astérix (seule Zeus est ouverte) ; critère « ≥ 30 images/s dans le cadre » : non atteint dans l'émulation, ni par le jeu seul.


## 7. Risques et points non décidés

| Risque | Parade |
|---|---|
| Simulation suspendue dans un cadre caché ou un onglet en arrière-plan | « plein détail » = à l'écran ; tout le reste en agrégé ; la page du lieu rattrape le temps écoulé en agrégé (plafonné, comme aujourd'hui `dt` ≤ 0,05 s) |
| Mémoire sur téléphone à l'ouverture / fermeture répétée | cadre détruit à la fermeture ; essai de l'étape 1 |
| Écart visible entre agrégé et détail (file, trains) | réconciliation §3, fondu, précision mesurée à l'étape 3 |
| Version du moteur différente entre page du lieu et cadre | même `MOTEUR` pour les deux (le cadre reçoit la version de la page) |
| Carte du lieu propre aux parcs (`plan.data.js`, `make_park.py`) | étape 1 : lu tel quel ; ensuite import générique dans `tools/import-osm.js` (emprise `bbox` de `lieu.js`), nécessaire au ski |
| Lisibilité de 40 étiquettes | étiquettes au zoom quartier seulement, au lieu : nom au survol ou au toucher |

Non décidé : zoom continu qui ouvre l'élément ; deux éléments côte à côte sur ordinateur ; flux de visiteurs entre attractions d'un parc (v1 : arrivées indépendantes par élément) ; pannes en agrégé tirées ou désactivées en bac à sable (proposé : comme aujourd'hui, aucune) ; nom de la page du jeu (`lieu.html` nouvelle, ou `plan.html` qui évolue).

## 8. Questions au propriétaire

1. **La partie du lieu est-elle séparée des parties par attraction** (heure et argent propres ; une attraction déjà jouée seule repart de son état de départ dans le lieu) ? Recommandation : **oui**.
2. **Une seule attraction en plein détail à la fois**, toutes les autres en estimé, téléphone et ordinateur ? Recommandation : **oui** (deux côte à côte sur ordinateur : plus tard si besoin).
3. **En automatique, l'automate ne gère que l'exploitation** (départs, entrée, orage), pannes et révisions restant au joueur (alerte sur la carte) ? Recommandation : **oui**.
4. **Types d'objectifs** : chef de parc = fréquentation, débit, attente maximale ; chef des pistes = sécurité (zéro incident), capacité, attente maximale ? Recommandation : **oui**, d'autres s'ajouteront dans `role.js` sans changer le moteur.

## Décisions du propriétaire (réponses aux questions de la note)
- **Q1, partie du lieu séparée des parties par attraction : oui.**
- **Q4, rôles et objectifs** (formulation du propriétaire) : **chef de parc** = gère les ouvertures, le débit, la maintenance, la sécurité ; **chef de station** (domaine skiable, remplace « chef des pistes ») = gère les ouvertures, les réglages (vitesses ?), la sécurité, le débit, la maintenance. Le point « réglages (vitesses ?) » du chef de station reste à préciser (vitesses des remontées ?). Conséquence : la maintenance est une responsabilité du joueur dans les deux rôles : l'automate du régime estimé ne la fait pas.
- **Q2, une seule attraction en plein détail à la fois : oui** (les autres tournent en régime estimé).
- **Q3, l'automate ne gère que l'exploitation courante : oui, EN GARDANT LES ÉTATS** : ouvert / fermé, pannes, barrières, affluence, etc. d'une attraction en régime estimé sont conservés (rien n'est réinitialisé quand on l'ouvre ou la ferme) ; pannes et révisions restent au joueur.
- **Q4 confirmée** ; « réglages (vitesses) » du chef de station = vitesses des remontées (confirmé par « oui »). Réalisé à l'étape 6 : le libellé du rôle vient du type de lieu (`ROLE.LIEUX`).
