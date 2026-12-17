'use strict';
// Micro-test (Node pur, sans navigateur) des fonctions de la carte de la page du lieu (tools/jeu/lieu-carte.js, docs/ref/lieu-complet.md étape 4) : node tools/lieu-carte-test.js
// niveau selon l'échelle, simplification de tracé (écart maximal, extrémités, boucle fermée, points inutiles), grille de culling, plan converti, distance à une polyligne.
const CARTE = require('./jeu/lieu-carte.js');
let fails = 0; const ok = (nom, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + nom + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const A = (() => { let s = 5; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();

// niveau
ok('niveau : zoom large = « lieu », seuil à 0,3 px/m, au-delà = « quartier »', CARTE.niveau(.05) === 'lieu' && CARTE.niveau(.2999) === 'lieu' && CARTE.niveau(.3) === 'quartier' && CARTE.niveau(6) === 'quartier');
// simplification
const droite = []; for (let i = 0; i <= 100; i++) droite.push(i, 2 * i); // 101 points alignés
ok('simplifier : des points alignés se réduisent aux deux extrémités', CARTE.simplifier(droite, .1).length === 4);
const coin = [0, 0, 5, 0, 10, 0, 10, 5, 10, 10]; const sc = CARTE.simplifier(coin, .1);
ok('simplifier : un angle droit garde ses trois sommets', sc.length === 6 && sc[2] === 10 && sc[3] === 0, Array.from(sc));
const brut = []; for (let i = 0; i < 400; i++) { const t = i / 400 * 2 * Math.PI; brut.push(100 * Math.cos(t) * (1 + .1 * Math.sin(5 * t)) + (A() - .5) * .4, 60 * Math.sin(t) + (A() - .5) * .4); } brut.push(brut[0], brut[1]); // boucle fermée bruitée
let bon = true, pire = 0;
for (const tol of [.5, 1, 2, 5]) { const s = CARTE.simplifier(brut, tol), n = s.length / 2;
  const ecart = CARTE.distPoly; let m = 0; for (let i = 0; i < brut.length; i += 2) m = Math.max(m, ecart(brut[i], brut[i + 1], s)); pire = Math.max(pire, m / tol);
  if (m > tol * 1.001 || s[0] !== Math.fround(brut[0]) || s[s.length - 2] !== Math.fround(brut[brut.length - 2]) || n >= brut.length / 2) bon = false; }
ok('simplifier : boucle fermée bruitée, aucun point original à plus de la tolérance du tracé simplifié (0,5 à 5 m), extrémités gardées, moins de points', bon, pire);
const n1 = CARTE.simplifier(brut, 1).length, n5 = CARTE.simplifier(brut, 5).length; ok('simplifier : plus la tolérance est large, moins il reste de points (' + brut.length / 2 + ' → ' + n1 / 2 + ' → ' + n5 / 2 + ')', n5 < n1 && n1 < brut.length / 2);
ok('simplifier : deux points ou un seul point rendus tels quels', CARTE.simplifier([1, 2, 3, 4], 9).length === 4 && CARTE.simplifier([1, 2], 9).length === 2);
// distance et boîte
ok('distPoly : distance au segment (pied dans le segment, puis au-delà d\'une extrémité)', Math.abs(CARTE.distPoly(5, 3, [0, 0, 10, 0]) - 3) < 1e-9 && Math.abs(CARTE.distPoly(13, 4, [0, 0, 10, 0]) - 5) < 1e-9);
const b = CARTE.boite([3, 4, -1, 9, 7, 2]); ok('boite et touche', b.join() === '-1,2,7,9' && CARTE.touche(b, 6, 8, 20, 20) && !CARTE.touche(b, 8, 0, 20, 20));
// grille de culling : mêmes résultats qu'un balayage complet, chaque objet une seule fois
const g = CARTE.grille(100), O = []; for (let i = 0; i < 500; i++) { const x = A() * 3000, y = A() * 3000, w = A() * 250, h = A() * 250; O.push([x, y, x + w, y + h]); g.ajouter(i, x, y, x + w, y + h); }
let egal = true, doublon = false, vusMax = 0;
for (let k = 0; k < 50; k++) { const x0 = A() * 2800, y0 = A() * 2800, x1 = x0 + 50 + A() * 400, y1 = y0 + 50 + A() * 300, got = [];
  g.chercher(x0, y0, x1, y1, id => got.push(id)); if (new Set(got).size !== got.length) doublon = true; vusMax = Math.max(vusMax, got.length);
  const att = O.map((b, i) => CARTE.touche(b, x0, y0, x1, y1) ? i : -1).filter(i => i >= 0); if (!att.every(i => got.includes(i))) egal = false; }
ok('grille : tout objet qui touche la fenêtre est rendu, une seule fois, sans balayer les 500 objets', egal && !doublon && vusMax < 150, { egal, doublon, vusMax });
// plan : conversion (X = dx + x, Y = dy − z), canaux, couches
const PARK = { origin: [49, 2], water: [[[0, 0, 10, 0, 10, 10, 0, 10], { l: [0, 0, 100, 50] }]], bld: [[[0, 0, 4, 0, 4, 4]]], roads: [[0, 0, 20, 10]], paths: [[1, 1]], lawn: 'x' };
const pl = CARTE.planVers(PARK, 1000, 500), k = pl.elts.map(e => e.k).sort().join();
ok('planVers : couches rangées, canal à part, ligne d\'un seul point et donnée invalide écartées', k === 'bld,canal,roads,water', k);
const w = pl.elts.find(e => e.k === 'water'); ok('planVers : Y = dy − z, X = dx + x ; boîte exacte', w.p[0][0] === 1000 && w.p[0][1] === 500 && w.p[0][5] === 490 && w.b.join() === '1000,490,1010,500', w.b);
let trouve = 0; pl.grille.chercher(1050, 440, 1100, 460, id => { if (pl.elts[id].k === 'canal') trouve++; }); ok('planVers : la grille retrouve le canal par sa boîte', trouve === 1);
// domaine skiable (S2) : niveaux, conversion des pistes et remontées, grille de culling
ok('niveauDomaine : « domaine » sous 0,06 px/m, « secteur » de 0,06 à 0,5, « détail » dès 0,5', CARTE.niveauDomaine(.03) === 'domaine' && CARTE.niveauDomaine(.0599) === 'domaine' && CARTE.niveauDomaine(.06) === 'secteur' && CARTE.niveauDomaine(.4999) === 'secteur' && CARTE.niveauDomaine(.5) === 'detail' && CARTE.niveauDomaine(8) === 'detail');
ok('tolPow2 : puissance de 2 à 1 pixel près (1 m dès 1,2 px/m ; 64 m à 0,03 px/m)', CARTE.tolPow2(2) === 1 && CARTE.tolPow2(1.2) === 1 && CARTE.tolPow2(.03) === 64 && CARTE.tolPow2(.3) === 4);
const T = require('../engine/noyau/types-osm.js');
const DP = { origin: [45, 6], emprise: [{ id: 'w1', bbox: [-100, -100, 100, 100], l: [[-100, -100, 100, -100, 100, 100, -100, 100]] }],
  pistes: [{ id: 'w10', nom: 'Bleue', type: 'downhill', diff: 'easy', l: [[0, 0, 10, 10, 20, 10]] }, { id: 'w11', type: 'nordic', diff: 'novice', l: [[500, 500, 600, 500]] }, { id: 'w12', nom: 'Sans tracé', l: [] }, { id: 'w13', l: [[1, 1]] }, { id: 'w14', diff: 'bizarre', poly: 1, l: [[0, 0, 5, 0, 5, 5, 0, 0]] }],
  remontees: [{ id: 'w20', nom: 'Télésiège', cat: 'siege', l: [0, 0, 100, 0, 200, 50], g: [{ x: 0, z: 0 }, { x: 200, z: 50 }], py: [[100, 0, 1900]], long: 205 }, { id: 'w21', l: [1] }] };
const dm = CARTE.domaineVers(DP, 1000, 500, T.pisteStyle), pis = dm.elts.filter(e => e.k === 'piste'), rem = dm.elts.filter(e => e.k === 'rem');
ok('domaineVers : pistes sans tracé exploitable écartées (3 gardées), remontée sans tracé écartée, emprise reprise', pis.length === 3 && rem.length === 1 && dm.emprise.length === 1 && Object.keys(dm.rem).join() === 'w20', [pis.length, rem.length]);
ok('domaineVers : X = dx + x, Y = dy − z (piste, gares, pylônes, milieu de la remontée)', pis[0].p[0][0] === 1000 && pis[0].p[0][1] === 500 && pis[0].p[0][3] === 490 && rem[0].g[1].join() === '1200,450' && rem[0].py[0].join() === '1100,500' && rem[0].mid.join() === '1100,500' && pis[0].b.join() === '1000,490,1020,500', [pis[0].p[0], rem[0]]);
ok('domaineVers : style de chaque piste (bleue, discrète, gris neutre pour une difficulté inconnue) ; sans table de styles : gris', pis[0].st.cle === 'easy' && pis[1].st.discret && pis[2].st.cle === 'inconnue' && CARTE.domaineVers(DP, 0, 0).elts[0].st.cle === 'inconnue');
let tr = [], loin = []; dm.grille.chercher(1000, 490, 1030, 505, id => tr.push(dm.elts[id].id)); dm.grille.chercher(5000, 5000, 5100, 5100, id => loin.push(id));
ok('domaineVers : la grille retrouve par fenêtre (piste et remontée proches, rien au loin)', tr.sort().join() === 'w10,w14,w20' && loin.length === 0, tr);
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
