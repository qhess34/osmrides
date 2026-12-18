# Audit de la règle générale (17/12/2026, branche `audit-regles-menage`)

Exigence du propriétaire, verbatim : « les règles doivent être générales, pas spécifiques : on se base sur OSM, ensuite le moteur interprète, l'éditeur corrige ».
Précision du propriétaire (même jour) : « un rail moving est un rail mobile où on règle ses positions, garage ou pas. L'aspect garage est géré par le rail maintenance uniquement ».

## 1. Carte du code

| Couche | Fichiers | Taille (lignes / Ko) | Remarque |
|---|---|---|---|
| Import OSM | `editor/import-osm.js` (+ `tools/import-osm.js`) ; **double** : `make_site.py` du dépôt des parcs | 935 / 108 ; py 735 | deux importeurs tenus « octet pour octet » : ils ont déjà divergé (`yardLv`, `othersLv`, `f.t`, `levels`) |
| Données | `<el>.data.js` (`OSM`), `<el>.js` (`SITE`), `<el>.game.js` (`GAME`), `<el>.fiche.json` (fiche d'import) | — | la fiche d'import et `OSM.attrs` décident encore de rôles qui devraient venir des tags |
| Moteur, noyau | `engine/noyau/` dont **`decor.js` 891 / 125 Ko**, `personnes.js` 464 / 61 Ko, `carte.js`, `types-osm.js` | — | `decor.js` mélange au moins 6 métiers : sol et surfaces, allées et promenade, file (largeur, raccords, garde-corps), escaliers et passerelles, toits et structures, textures |
| Moteur, voies | `engine/voies/` (`garage.js` 260 / 31 Ko, `appareil.js`) | — | rail mobile et garage |
| Moteur, montagnes russes | `engine/montagnes-russes/` (`dessin.js` 70 Ko, `exploitation.js` 49 Ko, `editeur.js` 78 Ko) | — | |
| Éditeur | `editor/editor.js` 88 Ko, `jeu.js` 70 Ko, `schema.js` 48 Ko, `server.js`, `creation.js` | — | `creation.js` écrit un `SITE.yard` qui conditionne le rail mobile |
| Page du lieu | `tools/jeu/lieu*.js` (`lieu.js` 51 Ko) | — | séparée, propre |
| Tests | `tools/batterie.js` + 61 micro-tests `tools/banc/`, `tools/editor-test*.js` (169 Ko pour le seul `editor-test.js`) | — | |

Fichiers à responsabilités multiples (> 800 lignes ou > 60 Ko) : `decor.js`, `import-osm.js`, `editor.js`, `montagnes-russes/editeur.js`, `dessin.js`, `editor/jeu.js`, `personnes.js`, `tools/editor-test.js`.

## 2. Vérification de la règle

Bonne nouvelle : aucun nom d'attraction ni identifiant OSM n'est **testé** dans le code (ils n'apparaissent que dans des commentaires de provenance). Les écarts sont des règles qui dépendent de l'**état de l'import** ou de **la forme d'un fichier** au lieu des tags OSM.

### A. Spécifiques ou dépendants de l'import : à remplacer par une règle lue dans OSM (8)

1. **RÉSOLU le 18/12 (branche `chemins-generaux`, `docs/ref/decor.md` « Chemins »)** : `QDER` supprimé ; tout chemin est dessiné et cliquable d'après ses tags, la file d'après la topologie de l'import (`OSM.src.paths`), `OSM.attrs` n'est plus lu pour le rôle. Constat d'origine : **Pourquoi le chemin 1590758100 n'est pas traité comme tout chemin.** Les chemins piétons ne sont pas dessinés d'après leurs tags mais d'après un **rôle** donné par l'import (`OSM.attrs` rôle `queue`, clés de la fiche) : chemin « de file » = sol de la file ; tout autre `highway=footway` = **sable**, quelle que soit sa `surface` (`decor.js:113-115`, `:683`, `:763`) ; un `highway=path` suit au contraire `surface` et `width` (`decor.js:116`, `types-osm.js`). Un chemin oublié par un réimport sélectif change donc d'aspect. Le correctif du 17/12 (`QDER`, `decor.js:60-64`) **devine** le rôle par la géométrie (sur l'axe de la file, `layer` > 0, 80 % des points à moins de 1,6 m) : rustine spécifique, à supprimer. Règle générale proposée : tout chemin est dessiné d'après `highway`, `surface`, `width`, `layer`/`level` ; l'appartenance à la file vient de la relation OSM de l'attraction (membres) à chaque import, jamais d'une liste figée.
2. **Pourquoi le rail moving (way 1590758112) n'est pas réglable.** Le rail mobile n'existe que si **quatre conditions d'import** sont réunies (`garage.js:14` `YMOB`) : `SITE.yard.device === 'switch'`, **aucune** voie de garage (`lanes` vide, forme écrite par `creation.js:92-94`), repères `tr0`/`tr1` présents. Or `tr0`/`tr1` ne sont posés que si le `moving` suit le lift (`import-osm.js:211-216`, noms par **ordre** des zones) ou, avant le lift, seulement si la fiche n'a **aucune** clé de garage (`import-osm.js:226-229`). Sinon : `railOSM()` (`appareil.js:92`) le montre en lecture seule. Règle générale demandée : tout tronçon `roller_coaster:track=moving` est un rail mobile à positions réglables ; le garage n'existe que par les voies `maintenance`. **Résolu le 18/12 (branche `rail-moving-general`)** : `OSM.movs` lu à chaque import, un rail mobile par way `moving` du circuit (`engine/voies/rails-mobiles.js`), étendue = le way projeté, positions `GAME.site.movs` ; `YMOB`, `MOB`, `railOSM()` et l'aiguillage « par défaut » de `creation.js` supprimés ; sans voie de garage, aucun appareil de garage (`docs/ref/garage.md` « Rails mobiles du circuit »). Reste : la création ne génère pas encore le garage reconnu par l'import (`defauts.js`).
3. Noms de zones par position (`blk`, `brk`, `tr`, `pre`, `fin`, `import-osm.js:211-221`) : `pre`/`fin` font revivre « frein avant gare » et « frein final », notions **interdites** (AGENTS.md) : `train.js:46`, `:64-67` (`PSB`), `zones.js:10`, `:53`, `etat.js:35-38`. À remplacer par des zones de freinage toutes identiques, dans l'ordre OSM.
4. Clés de la fiche comme types de voie : même expression `garage|switch|moving|circuit|gar…` copiée **trois** fois (`base.js:177`, `import-osm.js:229`, `import-osm.js:835`). Le type d'une voie devrait venir de `roller_coaster:track` / `railway`, pas du nom de clé.
5. `OSM.attrs` sert à la fois de traçabilité et de source de rôles (`tunnel` : `voie-dessin.js:35` ; couleur de voie : `montagnes-russes/extension.js:7` ; valeurs par défaut de l'apparence `decor.js:534`) : mêmes risques qu'en 1 après un réimport partiel.
6. `SITE.stairsOut:false` (`quai.js:174-175`, posé pour OzIris) : réglage propre à un site, ni dans OSM ni dans l'éditeur.
7. `SITE.draw.floor / stationRoof / shadows / underRoof` (`dessin.js:349`, `decor.js:495`, `:664-665`, `:791`, `:855`) : crochets de dessin propres à un site ; aucun parc ne s'en sert (à confirmer chez les stations), contraire à « rien d'inventé ».
8. Deux importeurs (`make_site.py` et `import-osm.js`) : toute règle d'import est écrite deux fois ; `import-osm-test` avec extrait échoue déjà sur l'équivalence.

### B. Heuristiques documentées (ESTIMÉ) : acceptables, à rassembler en une table réglable (environ 30 dans `decor.js` seul)

Distances « se confond avec » : 1,6 m de l'axe de la file (`decor.js:54`, `:59`), 80 % des sommets (`:59`), 1,5 m d'une voie de garage (`decor.js:15`), 2 m pour la barrière OSM qui remplace le garde-corps ; largeurs par défaut : allée 3,2 m (`decor.js:157`), débord du sable 0,4 m (`:164`), voies par type (`types-osm.js:9-12`) ; file : bouche 5 m (`personnes.js:139`), début de file 15 m / 0,6 m (`personnes.js:64-66`) ; hauteur de bâtiment 7 m, étage 3 m (`carte.js:107`). Elles sont signalées ESTIMÉ mais éparpillées.

### C. Interprétations multiples d'un même tag (5)

- `surface` (**RÉSOLU 18/12** : table unique `SURF_OSM`, `engine/noyau/surfaces.js`, lue par le moteur et l'éditeur ; `footway` la suit) : trois tables (`SOL_SURF` `carte.js:118` pour aires et voies ; `OSM_TEX` `decor.js:533` pour la file ; `SURF_IN`/`SURF_OUT` `editor/schema.js:362-363`, copie de `OSM_TEX`) et **ignorée** pour les `footway` (sable).
- `material` : `ROOF_MAT` (`carte.js:114`), `OSM_RAIL` (`decor.js:533`) et sa copie `MAT_IN` (`schema.js:364`), `TUN_MAT` (`schema.js:367`).
- `width` (**RÉSOLU 18/12 pour les allées** : `fwOf`, par identifiant ; la file garde `osmWAt`) : lue par identifiant pour les voies (`OSMWID`, `decor.js:57`) mais **par proximité** (0,35 m) pour les allées et la file (`osmWAt`, `decor.js:169`).
- `roller_coaster:track` : `ROLE_OF` (`import-osm.js:190`), `ROLES` et valeurs connues (`creation.js:148`, `:151`).
- `layer` / `level` : `rangOf` commun (bien) ; **`QDER` supprimé le 18/12**.

## 3. Superflu mesuré

Mesure : recherche de chaque nom déclaré dans tout le code (moteur, éditeur, outils, dépôt des parcs) et couverture des fonctions pendant la batterie complète (61 tests). Le code mort réel est faible : 6 déclarations jamais utilisées. Beaucoup de fonctions non couvertes par le banc (garage, évacuation, sons) sont utilisées par les tests des parcs : ne pas les supprimer.

**Supprimé dans cette branche** : `forkList` et `kname`, `_qp` (`personnes.js`), `boardIn` (`quai.js`), `rise` (`dessin.js`), `depthEd` (`montagnes-russes/editeur.js`) ; `tools/gare-osm-test.js` et `tools/toits-niveaux-test.js` (périmés : échouent sur les données actuelles des parcs, remplacés par les micro-tests `gare`, `toits`, `niveaux`) ; `docs/JOURNAL.md` (ancienne feuille de route, parlait de « frein final » et de `sites/`) ; 3 captures non référencées ; un renvoi vers une capture absente.

**Gardé exprès** : lecture tolérante d'anciens `GAME` (`labels`, `jobsites`, `holdBack`, `preBrake`, `lap`, `dropAfter` : encore présents dans les `.game.js` des parcs) ; `bugs58/59/62-test.js`, `pupitre-visible-test.js` (passent sur Zeus, régressions utiles, à porter un jour dans le banc) ; `docs/vars-notes.md` (étude des stations, à déplacer chez elles).

**À supprimer plus tard (changement de comportement, hors ménage sûr)** : `pre`/`fin`/`PSB`/`Z_OLD` (point A3), ~~`QDER` (A1)~~ (supprimé le 18/12), conditions de `YMOB` (A2, fait le 18/12), crochets `SITE.draw` (A7), `make_site.py` (A8).

## 4. Modularité : propositions classées (gain / risque), dans l'ordre conseillé

1. **Table unique des tags OSM** (`engine/noyau/types-osm.js` étendu, chargée aussi par l'éditeur et l'import) : `surface`, `material`, `colour`, `highway`, `roller_coaster:track` → type, teinte, texture, largeur ESTIMÉE, envoi vers OSM. Gain fort (supprime C et A4), risque faible.
2. **Un seul importeur** : `import-osm.js` devient la référence, `make_site.py` retiré des parcs. Gain fort, risque faible (décision du propriétaire).
3. **Rôles lus dans OSM à chaque import** (membres de la relation de l'attraction, `roller_coaster:track`) et plus dans la fiche ni dans `OSM.attrs` ; `OSM.attrs` ne garde que la traçabilité (id, version). Corrige A1, A2, A5 à la racine.
4. **Chemins dessinés par tags** : un seul style pour `footway`, `path`, `steps`, `pedestrian` (surface, largeur, niveau), la file n'ajoutant que garde-corps et barrières. Supprime `QDER` et le « sable par défaut ».
5. **Rail mobile = tout `moving`** ; garage = voies `maintenance` ; plus de forme `yard.lanes: []` ni de noms de zones par position. (Rails mobiles : fait le 18/12 ; noms de zones par position : reste.)
6. **Découper `decor.js`** en `sol.js` (surfaces, eau, pelouses), `allees.js` (chemins et promenade), `file-dessin.js` (largeur, raccords, garde-corps), `ouvrages.js` (escaliers, passerelles, structures, toits) ; même ordre de dessin, aucune règle changée. Gain moyen, risque moyen (beaucoup de variables partagées).
7. **Table des seuils ESTIMÉS** (`engine/noyau/estimes.js`) relue par l'éditeur (affichage « ESTIMÉ » et correction) : gain moyen, risque faible.
8. **Registre de types d'élément** (montagnes russes, remontées, aquatique, attractions plates) sur le modèle de `SITE.extensions` : chaque type déclare ses tags OSM, ses zones et ses sections d'éditeur. À faire après 1 à 5 ; gain fort à terme, risque élevé.

Tests : pour que les agents n'aient plus à vérifier à la main, chaque règle de la table (1) reçoit un micro-test généré (un tag → un rendu attendu) dans le banc.
