# Attractions aquatiques du Parc Astérix : étude (23/12/2026)

Étude avant code, à valider par le propriétaire. Source : API openstreetmap.org, lue le 23/12 (longueurs calculées sur les nœuds).

## 1. Dans OSM aujourd'hui

| Attraction | Nœud d'attraction | Voies (`waterway=canal`) | Ce qui manque |
|---|---|---|---|
| Menhir Express | n8684291149, `attraction=log_flume` | boucle fermée de 13 tronçons, ≈ 580 m ; 2 montées `bridge` + `incline=up` (w937263454, w937263446), 2 descentes (w161214234, w937263447), `layer`, 4 tronçons `covered` | gare, relation ; 3 tronçons sans nom (w161214232, w937263446, w937263447) |
| Grand Splatch | n1732018730, `attraction=log_flume` | boucle fermée de 3 tronçons, ≈ 520 m (w541427585 à 587), aussi tagués `attraction=log_flume` | gare, montées, chutes, hauteurs, relation |
| Romus et Rapidus | n8682840630, `attraction=river_rafting` ; doublon de nom n12147707501 | boucle fermée de 3 tronçons, ≈ 460 m (w541391527, 534, 531 sans nom) | gare, montée, relation |

Sens des voies cohérent sur les trois boucles. Aucune hauteur (`height`, `ele`) sur les voies : profil à estimer. Aucune relation `type=site`.
Deux bâtiments partagent des nœuds avec le canal du Menhir (w148160698, w148158874) ; un `building=roof` est à 4 m du Splatch (w148159039). Gare non identifiable avec certitude.

## 2. Bonnes pratiques et chantier en cours

- Wiki `Key:attraction` : `log_flume` en zone, voie ou nœud (« souvent une voie linéaire ») ; `river_rafting` en voie ou nœud. Pas de page dédiée à ces deux valeurs.
- Aucune page wiki lue ne décrit gare, montée ou chute d'un parcours aquatique.
- Proposition [Flat ride and water ride detail](https://wiki.openstreetmap.org/wiki/Proposal:Flat_ride_and_water_ride_detail) (brouillon du 24/10/2026, statut « Proposed », pas de vote) : `water_ride=track` sur les voies ; `water_ride:track=channel|tow_rope|lift_hill|wheeled|slide|station|maintenance` ; `attraction:part=station|platform|…` ; relation `type=site` + `site=attraction` (rôles `attraction`, `track`, `station`, `entrance`, `queue`) ; `attraction=log_flume` réservé au nœud ou à la zone. Elle cite `waterway=canal` sur ces parcours comme un étiquetage « pour le rendu ».
- Non lus (hôtes refusés par le réseau de la session) : fil du forum community.openstreetmap.org/t/149354, taginfo.
- Le « chantier attributs » est supposé être cette proposition : à confirmer par le propriétaire.

## 3. Moteur

- Réutilisable (`engine/voies/`) : tracé, abscisse, cantonnement facultatif, arrêts, garage, appareils, commande par zones.
- Dans `engine/montagnes-russes/` et nécessaire aussi à l'eau : quai à portillons, exploitation, pupitre, profil de hauteurs ; à sortir dans une couche commune ou à dupliquer.
- Manque : un seul lift aujourd'hui (le Menhir en a 2 dans OSM) ; bateaux sans lapbars ; entraînement par le courant et les bandes ; eau, gerbes, dessin des canaux et bateaux.
- Import : `editor/import/fiche.js` exige des tronçons `roller_coaster=track` ; à étendre à `water_ride=track`.

## 4. Découpage proposé

1. Corrections OSM (propriétaire) : relation de site, `water_ride=track` + `water_ride:track` (gare, montées, chutes), en gardant `waterway=canal`.
2. Lecture OSM et création dans l'éditeur (après accord avec le Chef moteur : `fiche.js`, `circuit.js`, `creation.js`).
3. Couche `engine/aquatique/` : Menhir Express (le mieux cartographié), 2 lifts, bateaux, eau.
4. Grand Splatch : même type, une fois ses montées et chutes dans OSM.
5. Romus et Rapidus : type à part dans la même couche (bouées flottantes, courant, rapides).
