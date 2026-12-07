# Éditeur : écran « Jeu » (menu général)

Quand la lire : étage de l'éditeur au-dessus des attractions (`editor/jeu.js`), registre des attractions d'un lieu, création d'une attraction ou d'un lieu depuis OSM. Demande du propriétaire (04/12) : « Fiche d'import depuis OSM » hors de l'édition d'une attraction ; un menu général avec les réglages généraux du jeu et l'import / édition / suppression des attractions ; importer une attraction hors de la carte affichée ; créer un nouveau parc.

## Menu général

État des lieux (04/12, avant ce changement) :

- L'éditeur ouvrait **une attraction à la fois** (`?site=<type>/<lieu>/<el>`), choisie dans une liste en haut ; cette liste venait des **fichiers** `lieux/<type>/<lieu>/<el>.js` du dépôt de jeu servi (`T2Z_ROOT`, `JEU=` pour les tests), pas d'un registre.
- Panneau de droite : sections de l'attraction (`GAME`, couches du moteur), plus une section « Lieu » (horaires, `engine/noyau/editeur.js`) qui écrivait déjà `lieux/<type>/<lieu>/lieu.js` pour tout le lieu.
- En-tête : « Réimporter depuis OSM » (`<el>.data.js` d'après la fiche `tools/specs/<el>.json`) et « Fiche d'import depuis OSM » (fiche déduite de la relation `type=site`, cherchée dans la **zone visible** ou d'après l'origine de la **fiche actuelle** : impossible pour une attraction neuve ou hors champ).
- Attractions d'un jeu : dans le dépôt de jeu, `lieux/index.js` (catalogue `TYPES`, `LIEUX[].elements` {id, nom} : **données dans du code**, avec migration des sauvegardes) ; l'écran de choix (`index.html`) a des **vignettes écrites à la main** (image, résumé) et ne lit dans le catalogue que les noms ; `jeu.html` est unique (`?type=&lieu=&el=`) et charge `lieux/index.js`, puis l'élément ; le moteur charge `lieu.js` s'il existe. `docs/hierarchie.md` §2.1 prévoyait déjà `lieu.js` = `{nom, …, elements:[{id, nom, resume}]}`. Plusieurs lieux sont prévus par les dossiers et l'URL, pas par l'écran de choix (un seul `plan.data.js`, catalogue codé).
- Réglages **généraux** (jeu ou lieu) : horaires du lieu (`lieu.js`, seul déjà éditable), nom du lieu (catalogue codé), menu et ordre des attractions (vignettes codées), version du moteur (`MOTEUR` de `jeu.html`, liée à la version de l'éditeur : lecture seule). Pas de météo par défaut ni d'objectif commun aujourd'hui (objectifs communs : lot 4, #57 point 1). Réglages **d'attraction** : tout `GAME` (`<el>.game.js`) et `SITE` (`<el>.js`), dont l'objectif `goal`.

## Écran « Jeu » (`editor/jeu.js`)

- Ouvert sans `?site=` (donc au lancement : `/` redirige vers `/editor/`) et par le bouton **Jeu** de l'en-tête d'une attraction (abandon des modifications non enregistrées confirmé). L'en-tête d'une attraction ne garde que ce qui règle SON contenu : Recharger, Envoyer vers OSM, Différences et enregistrement.
- Par lieu (`GET /api/jeu` : lieux, `lieu.js`, fichiers `<el>.js` / `.data.js` / `.game.js` / fiche de chaque attraction, `SITE.title`, `MOTEUR` de `jeu.html`) :
  - **Attractions du jeu** = registre du lieu dans le **catalogue `lieux/index.js`** (ordre du menu ; nom affiché = `name` de la relation OSM `type=site`, non saisissable : « Relire le nom dans OSM », il se corrige dans OSM, D12) : Monter / Descendre, **Modifier** (éditeur de l'attraction), **Réimporter depuis OSM** (déplacé de l'en-tête ; vérification : le jeu de l'attraction chargé dans un cadre caché), **Supprimer** : confirmation dans la fenêtre commune (#69, `T2ZEd.ask`) puis retrait du **registre seul** ; l'attraction passe « hors du jeu » (fichiers gardés, « Remettre dans le jeu »). **Supprimer les fichiers** (seulement hors du jeu) : seconde confirmation distincte, liste des fichiers, `POST /api/element/<site>/supprimer {confirme}` (refusé 409 pour une attraction du registre). Retour arrière tant que rien n'est commité : `git restore lieux/<type>/<lieu>/lieu.js` (registre), `git restore <fichiers>` (fichiers déjà commités ; un fichier jamais commité est perdu).
  - Lieu absent du catalogue : liste déduite des fichiers `<el>.js` (nom = `name` de la relation de la fiche, sinon `SITE.title`), écrite dans le catalogue à la première modification. Migration : un `lieu.js` qui porte encore `elements` / `nom` (version précédente de cet écran) fournit le registre et le nom du lieu ; à la première écriture ils passent dans le catalogue et sortent de `lieu.js`.
  - **Nouvelle attraction depuis OSM** (l'ancienne « Fiche d'import », déplacée) : relation `type=site` désignée par son **identifiant**, une **adresse openstreetmap.org** collée (`relation/…`, `way/…` : relations `type=site` qui le contiennent, `#map=z/lat/lon` : relations d'une zone de 0,002° autour), ou une **recherche par nom** (Nominatim, depuis le navigateur ; `nominatim` de `osm.local.json`, défaut le service public ; injoignable : message, on donne l'identifiant). Aucune carte affichée ni fiche existante requise : relation téléchargée (`/relation/<id>/full`), emprise déduite (`deduceSpec`, zone `/map` en tuiles), origine = centre du circuit. Identifiant de l'attraction proposé d'après le `name` OSM (modifiable ; refusé s'il existe déjà : `?nouveau=1`, 409). **Enregistrer** écrit `tools/specs/<el>.json` (avec `site_rel` et `site_name` : relation et son `name`) et `lieux/<type>/<lieu>/<el>.data.js`. L'attraction est alors « en préparation » : sa configuration `<el>.js` reste à écrire (création sans fichier écrit à la main : lot 3) ; une attraction n'entre au registre qu'avec son `<el>.js` (validé par le serveur).
  - **Réglages généraux** : horaires d'ouverture et de fermeture du lieu, **choisis** dans une liste (demi-heures, aucune valeur à saisir), écrits aussitôt dans `lieu.js` ; Origine retire le réglage. Jamais lus dans `opening_hours` d'OSM (décision du propriétaire 04/12). Version du moteur affichée.
- **Nouveau lieu** : type (`S.TYPES_LIEU`, aujourd'hui parc d'attractions), objet OSM du lieu (identifiant `way/…` / `relation/…`, adresse, `#map=…` = point, ou nom) : nom et emprise lus dans OSM (`bbox` des nœuds ; point : 0,005° autour, ESTIMÉ) ; identifiant du dossier proposé d'après le nom. `POST /api/lieu-nouveau` ajoute le lieu au catalogue (`{type, id, nom, elements: []}`, type ajouté à `TYPES` s'il manque) et crée `lieux/<type>/<lieu>/lieu.js` (`rel` si relation, `bbox`). On y importe ensuite des attractions. Retour arrière : supprimer le dossier et `git restore lieux/index.js`.

## Registre : catalogue `lieux/index.js` (décisions du propriétaire 04/12)

Le registre des attractions est le catalogue du dépôt de jeu, réduit à des **données** (aucun code), lu et écrit par l'éditeur (`editor/schema.js` `parseCat`, `validateCat`, `textCat` ; `PUT /api/catalogue`) :

```js
const TYPES = [{ "id": "parc", "nom": "Parcs d'attractions" }];
const LIEUX = [{ "type": "parc", "id": "<lieu>", "nom": "<nom du lieu>", "elements": [
  { "id": "<el>", "nom": "<name de la relation OSM>", "rel": 123, "resume": "<facultatif>", "img": "img/accueil/<el>.jpg" } ] }];
```

- Ordre de `LIEUX` et de `elements` = ordre de l'écran de choix ; `id` = nom des fichiers `lieux/<type>/<lieu>/<el>.*`, unique dans tout le jeu (fiches `<el>.fiche.json` / `tools/specs/<el>.json` communes), avec son `<el>.js` ; `nom` 80 caractères ; `rel` = relation OSM `type=site` ; `resume` (120 caractères) et `img` (vignette `img/….jpg|png|webp` du dépôt de jeu) : facultatifs, sans équivalent OSM, écrits à la main aujourd'hui (l'éditeur les garde).
- Lecture : JSON strict ou littéral JS simple (clés sans guillemets, apostrophes), sans `eval`. Un catalogue qui contient encore du code (fonctions, migration de sauvegardes) est **lu mais jamais réécrit** : l'écran « Jeu » l'indique et tout ajout, retrait ou ordre est refusé avec la raison.
- `lieu.js` ne garde que `{rel?, bbox?, hours?}` (`validateLieu`) ; le moteur n'en lit que `hours`.
- Clé de sauvegarde : le moteur la forme lui-même (`t2z.save.<type>.<lieu>.<el>.<mode>`, `engine/noyau/sauvegarde.js`) si le jeu ne définit plus `cleSauvegarde` ; micro-test `sauvegarde-cle`.

## Écran de choix du jeu (décision du propriétaire 04/12 : un seul écran, plusieurs lieux)

Un seul `index.html` : type (sauté s'il n'y en a qu'un), puis **« Choisir un lieu »** (sauté s'il n'y en a qu'un), puis l'attraction, lus dans `lieux/index.js` seul ; aucun `lieu.js` chargé par l'écran de choix (une seule `const LIEU` par page : `jeu.html` ne charge que celui du lieu choisi, par `?type=&lieu=`). Le moteur ne fournit pas de page : le script générique est un **modèle pour le dépôt de jeu**, `tools/jeu/choix.js` (`choixJeu({boite, titre, mode}).dessiner()`, `.retour()`), qui fait les vignettes (`img`, `nom`, `resume`, partie en cours) et les liens `jeu.html?type=&lieu=&el=&mode=`. Testé par `editor-test.js --seulement=jeu` (deux lieux).

Reste côté parcs (à l'adoption) : (1) sortir de `lieux/index.js` `lieuDir`, `cleSauvegarde` et la migration des anciennes clés `t2z.save.<el>.<mode>` (dans `index.html` ou un script du jeu ; `plan.html` utilise `lieuDir`) ; (2) écrire `lieux/index.js` en données, avec `rel`, `resume` et `img` des quatre attractions ; (3) remplacer les vignettes écrites à la main d'`index.html` par `choix.js` (copié de `tools/jeu/`), en gardant le style `tile card` ; (4) fond animé : `plan.data.js` du lieu choisi (ou du premier) ; (5) les `name` OSM des relations deviennent les noms du menu.

## Reste à faire

Création de bout en bout (générer `<el>.js` depuis la fiche, lot 3) ; adoption côté parcs (ci-dessus) ; point choisi sur une carte de situation (aujourd'hui : adresse `#map=` collée) ; essai en jeu d'une attraction créée ainsi ; renvoi d'un nom vers OSM (D12) si le propriétaire le veut.

Test : `NODE_PATH=$(npm root -g) node tools/editor-test.js --seulement=jeu` (dépôt de jeu simulé dans un dossier temporaire, faux OSM et Nominatim).
