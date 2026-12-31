# Sons et ambiance sonore

Quand la lire : ajouter ou régler un son, une plainte sur un son, ou un nouveau type d'attraction qui doit se faire entendre.

Propriétaire, 25/12 : « améliorer les sons et l'ambiance sonore. A l'exception des bruits de freins les autres sons ne sont pas réalistes ». **Les bruits de freins (`sfx.brake`, `brakeOn`, `brakeOff`) lui conviennent : leur rendu ne change pas** (empreinte vérifiée par le micro-test `sons`). **31/12 : « le son des trains qui roulent et des freins n'est pas assez fort »** : roulement (acier, bois, bob) et freins montés de 6 dB (`FORT`, ESTIMÉ), timbre inchangé.

**Écoute du propriétaire, 29/12** : sons **d'origine** gardés pour le roulement acier et bois, le lift à roues, les lapbars, le signal de départ et la foule ; **aucun son de portillons** ; lift à chaîne : **seulement les cliquetis d'origine**, aucun bruit continu ; tout le reste validé dans sa nouvelle version. Ne pas « améliorer » de nouveau ces sons sans sa demande.

## Organisation

| Fichier | Rôle |
|---|---|
| `engine/noyau/sons-matieres.js` | `MATIERES_SON` : échantillons calculés (chocs, bulles d'eau, voix, oiseaux, aspérités de la voie) ; aucun enregistrement |
| `engine/noyau/sons.js` | `sfx` : mélangeur (voix continues, sons brefs, ambiance, freins, pause) |
| `engine/noyau/annonces.js` | annonces au micro : textes et déclencheurs |
| `engine/montagnes-russes/sons.js`, `engine/aquatique/sons.js` | point d'appel `sons()` du type : ce qui doit s'entendre à cet instant |

- Son coupé par défaut. **Rien n'est créé ni calculé tant qu'il l'est.** Au premier « Son activé », les matières sont calculées dans un Worker (texte de `fabriqueMatieres`), sinon par tranches de 4 ms entre les images ; chaque son devient audible dès que sa matière est prête. Mémoire : environ 15 Mo.
- Tous les volumes, distances, timbres et seuils sont **ESTIMÉS**.

## Liste des sons

| Son | Déclenchement | Fabrication | Avant |
|---|---|---|---|
| roulement `bob` | train en marche, `SITE.kind` `bob` | aspérités écrites en mètres, lues à la vitesse du train à travers les résonances de la gouttière | un seul bruit grave filtré |
| roulement acier et bois (`rumble`) | train le plus rapide hors gare et lift | **d'origine** : bruit grave filtré, non placé | gardé |
| cliquetis du lift | lift à chaîne sauf `bob` ; `SITE.liftSound` `{antiRollback, gain, pitch}` | **d'origine**, 2,5 fois plus forts (+ 8 dB, `FORT_CLIQUET`, estimé) ; aucun bruit continu avec eux | gardé, grondement retiré ; monté à sa demande (29/12, 0.28.1 trop discret) |
| lift, gare ou zone à roues `pneus` | entraînement à roues | **d'origine** : dent de scie et bruit grave | gardé |
| lapbars `resAir`, `resClose` | sécurités du train | **d'origine** : air ; cliquetis | gardé |
| départ `bell` | train envoyé | **d'origine** : deux notes | gardé |
| cris `scream` | chaque plongeon (pente et vitesse, `SON_CRI`) ; une voix par passager, 8 au plus, même force partout | 8 voix à formants, montée brusque, voix rauque, chute ; femmes, enfants, hommes, « wouh » | dents de scie, une fois par tour |
| canal, clapot, coque | parcours d'eau : point du canal le plus proche de la vue ; bateau en marche ; choc de temps en temps | souffle d'eau ondulant, sans bulles (elles s'entendaient comme un gazouillis : propriétaire, 29/12) | aucun |
| lifts et tapis de gare des bateaux | en marche, selon l'entraînement (`tapis`, `planches`, `roues`) | rouleaux ou lattes, moteur | aucun |
| descente `torrent`, `gerbe` | bateau en descente ; arrivée dans l'eau, selon la vitesse | eau vive ; choc, paquet d'eau, retombée, gouttes | aucun |
| foule | longueur de la file | **d'origine** : bruit filtré, non placé | gardé |
| vent, feuillage | météo, rafales | bruit rose à coupure mobile | seulement caméra sur un train |
| oiseaux | beau temps, toutes les 3 à 12 s ; jamais sur un parcours d'eau (propriétaire, 29/12) | moineau, merle, mésange, ramier (sifflés) | aucun |
| pluie, tonnerre | averse, orage | gouttes ; trait de foudre en segments, plus tardif et plus sourd s'il est loin | bruit aigu ; deux bouffées graves |
| bouton, alarme | clic sur un bouton `data-act` ; défauts, arrêt d'urgence | deux petits déclics ; avertisseur à 4 coups | aucun ; deux bips carrés |
| freins | inchangés | inchangés | inchangés |
| freins au garage | train qui se met en marche (desserrage) ou s'arrête (serrage) sur une voie de garage ou à quai en manœuvre : freins automatiques (`freinGarage`, `voies/garage.js`) ; rail du pont ou zone de freinage du raccordement : la zone elle-même (`brakeState`) | sons de freins inchangés | muets (propriétaire, 31/12) |

## Annonces au micro

Propriétaire, 25/12 ; textes mot pour mot dans `engine/noyau/annonces.js` (`ANNONCES`), les mêmes pour les trains et les bateaux. Chacune nomme l'attraction (propriétaire, 31/12) : « l'attraction <`SITE.title`> » ; sans titre, « l'attraction ».

| Annonce | Déclencheur |
|---|---|
| évacuation | bouton « Évacuer » (`act('evac')`), une fois par évacuation en cours |
| panne | `passagersBloques()` de la couche vrai pendant 1,5 s : véhicule **occupé et immobile** hors gare, par arrêt d'urgence, panne du lift (train sur le lift) ou défaut des freins (train dans la zone) ; bateaux : arrêt d'urgence seulement (seule panne qui les arrête), dès qu'il y a des passagers à bord, même si leur bateau dérive encore. Une fois par arrêt, redite toutes les 90 s réelles |
| reprise (propriétaire, 29/12, texte validé) | fin d'un arrêt annoncé, plus d'arrêt d'urgence ni de panne : une fois, au micro et au journal ; rien si l'arrêt n'avait pas été annoncé (aucun passager immobilisé) |

**À la main** (propriétaire, 29/12) : section « Annonces au micro », tout en bas du pupitre, trois boutons, `act('annonce', clé)` : Interruption, Reprise (impossible pendant un arrêt d'urgence ou une panne), Fermeture (texte d'évacuation). Ils disent seulement le texte, sans arrêter, relancer ni évacuer ; clignotent tant que l'annonce attend ou est dite. Une interruption annoncée à la main pendant une immobilisation remplace l'automatique (pas dite deux fois). Son coupé : journal seulement.

- Ne la déclenchent pas : lift arrêté à la main, frein serré au pupitre, défaut de lapbar à quai, attente normale d'un canton.
- Texte au journal, son activé ou non. Carillon, puis voix française de l'appareil (`speechSynthesis`, de préférence une voix locale), ambiance baissée à 30 %, freins non baissés. Une seule à la fois, la suivante attend.
- Coupée par le bouton Son, la pause, la page cachée ou quittée ; elle n'est pas reprise ensuite.
- Limites : la voix ne passe pas par Web Audio (ni effet de haut-parleur, ni placement) et dépend de l'appareil. Sans voix française : carillon et journal.
- Micro-test : `annonces` (voix simulée).

## Mélange

- **Écoute** (`ecoute`) : le micro est au-dessus du centre de la vue, d'autant plus haut que l'on voit large. Le volume baisse avec la distance et hors du cadre, les aigus aussi ; le panoramique suit la position à l'écran. Les freins gardent leur ancienne règle (`spat`).
- **Limiteur** sur tout sauf les freins et les sons d'origine (sortie `brut`). 7 voix placées au plus à la fois (les plus fortes), 70 sons brefs au plus.
- **Boucles** : 9 s ou plus, refermées sans saut ; les fonds sont joués deux fois, à gauche et à droite, à des vitesses un peu différentes.
- **Pause, fenêtre ouverte, page cachée, son coupé** : fondu puis silence, contexte audio suspendu (aucun calcul).
- Réglages refaits 20 fois par seconde, pas à chaque image.

## Ajouter un son

- Continu : une entrée de `VOIX` (`sons.js`), au besoin une matière ; la couche du type rend dans `sons()` `{sources: [{id, type, v, n, x, z}], lift, wind}` : `id` stable tant que le son dure, `n` volume de 0 à 1, `v` vitesse en m/s.
- Bref : une matière à variantes et une fonction de `sfx` qui appelle `joue`, avec son compteur `sfx.N`.
- `rumble` (0 à 0,5) : roulement d'origine, non placé.
- `essieux()` (facultatif) : position des essieux d'un véhicule, pour le « tac-tac » des joints.

## Mesurer

`tools/banc/ecoute.js` rend le son du jeu hors ligne (OfflineAudioContext), à graine fixe : niveaux, saturation, silences. Le réalisme, lui, se juge à l'oreille : fournir au propriétaire un fichier avant / après.

## Limites

- Trains en manœuvre au garage : freins seulement, pas de roulement. Rails mobiles : pas de son propre. Gare : freins muets hors manœuvre de garage. Pas d'effet Doppler. Oiseaux et feuillage ne dépendent pas des arbres d'OSM.
- Page du lieu : chaque attraction garde son propre bouton Son.
