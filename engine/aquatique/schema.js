'use strict';
/* Sections de GAME propres aux parcours d'eau (éditeur) : site.water (bateaux, vitesses, surface des montées). Bornes ESTIMÉES. S = editor/schema.js. */
(function (inscrit) {
  inscrit(function (S) {
    const NB = { boats: [1, 40], current: [0.3, 4], belt: [0.3, 4], stationSpeed: [0.1, 1.5], channel: [1, 8] }, B = { len: [1.5, 9], width: [0.8, 4], seats: [1, 40], cols: [1, 6] };
    const SURF = ['tapis', 'planches', 'roues'], FORMES = ['buche', 'bouee'], COQUES = ['barque', 'tronc', 'menhir', 'large'], GARES = ['marche', 'arret', 'operateur'], FREINS = ['garnitures'].concat(SURF),
      rangs = v => Array.isArray(v) && v.length > 0 && v.length <= 6 && v.every(n => Number.isInteger(n) && n >= 1 && n <= 12), objet = v => v && typeof v === 'object' && !Array.isArray(v);
    S.EAU = Object.assign({}, NB, B); // bornes des curseurs (editeur.js)
    S.sitePart({ keys: ['water'],
      validate(T, E) {
        if (!('water' in T)) return; const w = T.water; if (!objet(w)) { E.push('site.water : objet attendu'); return; }
        for (const [k, v] of Object.entries(w)) {
          if (NB[k]) { if (!S.num(v, NB[k][0], NB[k][1])) E.push('site.water.' + k + ' : de ' + NB[k][0] + ' à ' + NB[k][1]); }
          else if (k === 'stationBelt') { if (!SURF.concat('canal').includes(v)) E.push('site.water.stationBelt : ' + SURF.concat('canal').join(' | ')); }
          else if (k === 'belt_type') { if (!SURF.includes(v)) E.push('site.water.belt_type : ' + SURF.join(' | ')); }
          else if (k === 'belts') { if (!objet(v) || Object.entries(v).some(([n, x]) => !/^\d{1,2}$/.test(n) || !SURF.includes(x))) E.push('site.water.belts : {numéro de montée: ' + SURF.join(' | ') + '}'); }
          else if (k === 'station') { if (!GARES.includes(v)) E.push('site.water.station : ' + GARES.join(' | ')); }
          else if (k === 'guide') { if (!['aucun', 'bois'].includes(v)) E.push('site.water.guide : aucun | bois'); }
          else if (k === 'departs') { if (!['cantons', 'scripts'].includes(v)) E.push('site.water.departs : cantons | scripts'); }
          else if (k === 'brake') { if (!FREINS.includes(v)) E.push('site.water.brake : ' + FREINS.join(' | ')); }
          else if (k === 'brakes') { if (!objet(v) || Object.entries(v).some(([n, x]) => !/^\d{1,2}$/.test(n) || !FREINS.includes(x))) E.push('site.water.brakes : {numéro de frein: ' + FREINS.join(' | ') + '}'); }
          else if (k === 'cantons') { if (!objet(v) || Object.entries(v).some(([n, x]) => !/^\d{1,2}$/.test(n) || !Number.isInteger(x) || x < 1 || x > 9)) E.push('site.water.cantons : {numéro de frein: nombre de bateaux, 1 à 9}'); }
          else if (k === 'beltSpeeds') { if (!objet(v) || Object.entries(v).some(([n, x]) => !/^\d{1,2}$/.test(n) || !S.num(x, NB.belt[0], NB.belt[1]))) E.push('site.water.beltSpeeds : {numéro de montée: vitesse de ' + NB.belt[0] + ' à ' + NB.belt[1] + '}'); }
          else if (k === 'atelier') { const A = { x: [-5000, 5000], z: [-5000, 5000], angle: [-360, 360], w: [4, 40], d: [2, 20], places: [1, 40] }; // local de maintenance (atelier.js)
            if (!objet(v) || !('x' in v) || !('z' in v) || Object.entries(v).some(([q, x]) => !A[q] || !S.num(x, A[q][0], A[q][1]) || q === 'places' && !Number.isInteger(x))) E.push('site.water.atelier : {x, z, angle, w (4 à 40), d (2 à 20), places (1 à 40)}'); }
          else if (k === 'boat' && objet(v)) { for (const [q, x] of Object.entries(v)) if (q === 'shape' ? !FORMES.includes(x) : q === 'look' ? !COQUES.includes(x) : q === 'rows' ? !rangs(x) : q === 'col' ? !/^#[0-9a-fA-F]{6}$/.test(x) : !B[q] || !S.num(x, B[q][0], B[q][1])) E.push('site.water.boat.' + q + ' : valeur refusée'); }
          else E.push('site.water.' + k + ' : clé refusée');
        }
      },
      normalize(t, o) { if ('water' in t) o.water = JSON.parse(JSON.stringify(t.water)); } });
  });
})(typeof module !== 'undefined' && module.exports ? f => { module.exports = f; } : f => f(window.T2ZSchema));
