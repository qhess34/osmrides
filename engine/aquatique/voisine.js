'use strict';
/* Parcours d'eau dessiné comme voisine (noyau/voisine-cadre.js) : aucun bateau, aucun voyageur, aucune gerbe ; tapis et eau immobiles. */
extension({nom:'aquatique',figer(){bateaux.length=0;GERBES.length=0;},
  empriseObjet(o){if(o.eau)return [[o.eau.x0,o.eau.z0],[o.eau.x1,o.eau.z1]];if(o.plateau){const {x,z,r}=PLATEAU;return [[x-r,z-r],[x+r,z+r]];}if(o.tunEau)return o.tunEau.P.map(p=>[p.x,p.z]); // points qui bornent un objet de la liste triée
    if(o.atelier||o.poutre){const m=ATL.w+ATL.d;return [[ATL.x-m,ATL.z-m],[ATL.x+m,ATL.z+m]];}}});
