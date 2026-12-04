'use strict';
/* Clé GAME.site.view (section « Cadrage » de l'éditeur, osmrides#53, propriétaire 03/12 : « à personnaliser dans l'éditeur en WYSIWYG ») : cadrage de départ {x, z, w, h} (centre et
   étendue visible, en m) et limites de la carte `bounds` [x0, x1, z0, z1] (la caméra ne sort pas de ce rectangle). Objet complet obligatoire. Bornes ESTIMÉES (sûres pour le moteur,
   pas des mesures). Clé absente = SITE.view, sinon emprise de l'attraction calculée par le moteur (engine/noyau/carte.js, vueEmprise). Lecture : engine/noyau/carte.js (VIEW). */
(function (inscrit) {
  inscrit(function (S) {
  const VL = { xz: 5000, size: [30, 3000], span: [30, 10000] };
  S.VUE = VL;
  S.sitePart({ keys: ['view'],
    validate(T, E) {
      if (!('view' in T)) return;
      const V = T.view;
      if (!V || typeof V !== 'object' || Array.isArray(V)) { E.push('site.view : objet {x, z, w, h, bounds} attendu'); return; }
      for (const k of Object.keys(V)) if (!['x', 'z', 'w', 'h', 'bounds'].includes(k)) E.push('site.view.' + k + ' : clé refusée');
      for (const k of ['x', 'z']) if (!S.num(V[k], -VL.xz, VL.xz)) E.push('site.view.' + k + ' : en m, de -' + VL.xz + ' à ' + VL.xz);
      for (const k of ['w', 'h']) if (!S.num(V[k], VL.size[0], VL.size[1])) E.push('site.view.' + k + ' : étendue visible de ' + VL.size[0] + ' à ' + VL.size[1] + ' m');
      const B = V.bounds;
      if (!Array.isArray(B) || B.length !== 4 || !B.every(c => S.num(c, -VL.xz, VL.xz))) { E.push('site.view.bounds : [x0, x1, z0, z1] en m, de -' + VL.xz + ' à ' + VL.xz); return; }
      if (B[1] - B[0] < VL.span[0] || B[1] - B[0] > VL.span[1] || B[3] - B[2] < VL.span[0] || B[3] - B[2] > VL.span[1]) E.push('site.view.bounds : largeur et hauteur de ' + VL.span[0] + ' à ' + VL.span[1] + ' m, x0 < x1 et z0 < z1');
      else if (!(V.x >= B[0] && V.x <= B[1] && V.z >= B[2] && V.z <= B[3])) E.push('site.view : le centre du cadrage (x, z) doit être dans les limites (bounds)');
    },
    normalize(t, o) { if ('view' in t) { const V = t.view; o.view = { x: S.r2(V.x), z: S.r2(V.z), w: S.r2(V.w), h: S.r2(V.h), bounds: V.bounds.map(S.r2) }; } } });
  });
})(typeof module !== 'undefined' && module.exports ? f => { module.exports = f; } : f => f(window.T2ZSchema));
