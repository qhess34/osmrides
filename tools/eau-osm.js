'use strict';
/* Essai d'un parcours aquatique lu dans OSM, dans la page du banc (pas encore dans l'éditeur). La file, la sortie et le quai ne sont pas dans OSM : FICTIFS.
   node tools/eau-osm.js <extrait.json de l'API OSM (relation/…/full ou map)> <id de la relation> <dossier de sortie> [nombre de bateaux] */
const fs = require('fs'), path = require('path');
const { lireParcours } = require('../editor/import/eau.js'), { source } = require('./banc/constructeur.js');
const [fichier, id, dossier, bateaux] = process.argv.slice(2);
const P = lireParcours(JSON.parse(fs.readFileSync(fichier, 'utf8')).elements, +id);
// gare : file à 2 m à droite ou à gauche du milieu de la voie de gare (côté extérieur de la boucle), sortie de l'autre côté
const st = P.sections.find(q => q.t === 'station'), i0 = P.cps.findIndex(c => c[4] === st.s0), i1 = P.cps.findIndex(c => c[4] === st.s1), m = Math.floor(i0 + (i1 - i0) * .65);
const a = P.cps[m - 2], b = P.cps[m + 2], l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l,
  cx = P.cps.reduce((s, c) => s + c[0], 0) / P.cps.length, cz = P.cps.reduce((s, c) => s + c[2], 0) / P.cps.length, M = P.cps[m],
  s = (M[0] - cx) * nx + (M[2] - cz) * nz > 0 ? 1 : -1, pt = (d, av) => [+(M[0] + nx * s * d + (b[0] - a[0]) / l * av).toFixed(2), +(M[2] + nz * s * d + (b[2] - a[2]) / l * av).toFixed(2)];
const file = [pt(22, -10), pt(14, -10), pt(8, -4), pt(3.4, -1)], sortie = [pt(-2.4, -6), pt(-9, -6), pt(-16, 0)];
const xs = P.cps.map(c => c[0]), zs = P.cps.map(c => c[2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
const poly = [pt(-2, -8), pt(2, -8), pt(2, 8), pt(-2, 8)];
const set = (k, v) => k + '=' + JSON.stringify(v) + ';\n';
fs.mkdirSync(dossier, { recursive: true });
fs.writeFileSync(path.join(dossier, 'site.js'), source({}) + '\n' +
  set('OSM.cps', P.cps) + set('OSM.feats', P.bat) + set('OSM.doors', []) + set('OSM.paths', { queue: file }) + set('OSM.polys', {}) +
  set('SITE.extensions', ['aquatique']) + set('SITE.title', P.nom) + set('SITE.water', { boats: +bateaux || 14, sections: P.sections }) +
  set('SITE.queue', { entry0: file[0], link: [pt(22, -18)], ways: [file], parts: [{ pts: file }] }) + set('SITE.approach', [{ w: 1, pts: [pt(30, -18), pt(22, -10)] }]) +
  set('SITE.board', { via: [file[file.length - 1]] }) + set('SITE.exit', { door: sortie[0], path: sortie }) + set('SITE.stationPoly', poly) + set('SITE.stationAt', [M[0], M[2], 8]) +
  set('SITE.fade', [[M[0], M[2], 16]]) + set('SITE.paths', []) + set('SITE.jobsites', {}) + set('SITE.booth', pt(9, 9)) + set('SITE.beacon', pt(9, 9)) +
  set('SITE.view', { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0 + 30, h: z1 - z0 + 30, bounds: [x0 - 30, x1 + 30, z0 - 30, z1 + 30] }));
console.log(P.nom + ' : ' + Math.round(P.longueur) + ' m, ' + P.sections.map(q => q.t + ' (' + q.voies.join(' ') + ')').join(', '));
