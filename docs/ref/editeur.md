# Éditeur et clés `GAME`

Quand la lire : éditeur local, `lieux/parc/asterix/<el>.game.js` (`barriers`, `controlRooms`, `boardAreas`, `board`, `site`, `queueEntry`, `look`…). Ne jamais écrire `game.js` à la main hors du format (`editor/schema.js`).

Fiche de référence (extraite d'`AGENTS.md`, 21/11). Une règle n'est écrite qu'ici ; ailleurs on renvoie.

**Lire seulement le fichier du sujet** (les renvois « ref/editeur.md « Titre » » désignent ces titres) :

| Fichier (`docs/ref/`) | Sections |
|---|---|
| `editeur/donnees.md` | « Données de l'éditeur » |
| `editeur/rechargement.md` | « Mise à jour sans rechargement » ; « Fluidité de la carte » |
| `editeur/osm.md` | « Réimport depuis OSM » ; « Synchronisation vers OSM » |
| `editeur/reglages.md` | « Réglages de SITE par l'éditeur » (objectif, cadrage, vue, limites, caméras, lieu, hauteurs `GAME.profile`) |
| `editeur/rails-mobiles.md` | Rails mobiles, passerelle d’un rail, fenêtre modale commune |
| `editeur/freins-lift.md` | Zones de freinage, gare, entraînement, lift, passerelles de zone |
| `editeur/decor.md` | « Décors images » ; « Étiquettes de la carte » ; « Parties de bâtiment » |
| `editeur/circuit.md` | « Hauteurs du circuit » ; « Disposition des places et lap bars » |
| `editeur/fenetres.md` | « Fenêtre « Attraction » et panneau allégé » |

## Fichiers de l'éditeur

- `lieux/parc/asterix/<el>.game.js` | `const GAME={…}` (corps JSON strict) — données du jeu écrites **par l'éditeur** seulement (barrières, salle de contrôle) ; facultatif ; priorité `GAME` > `SITE` > calcul (`docs/ARCHITECTURE.md` D1-D3)
- `editor/`, `compose.yaml` | éditeur local WYSIWYG (lot 1, `editor/README.md`) : `editor/server.js` (Node 22 sans dépendance, n'écrit que `lieux/parc/asterix/<el>.game.js`, `lieu.js` et, au réimport OSM, `<el>.data.js` ; écran « Jeu », création de bout en bout (`<el>.js` généré par `editor/creation.js`) et alertes OSM : `editeur-general.md`), `editor/index.html` + `editor.js` (couche d'édition sur `jeu.html` en cadre), `editor/schema.js` (format, validation, diff) ; `docker compose up -d` → http://127.0.0.1:8787/ ; non publié
