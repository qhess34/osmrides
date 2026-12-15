'use strict';
// Micro-test (Node pur, sans navigateur) de la sérialisation de la sauvegarde du lieu (tools/jeu/lieu-sauve.js, docs/ref/lieu-complet.md étape 5) : node tools/lieu-sauve-test.js
// écrire / lire identiques, écriture idempotente, texte illisible ou de version inconnue, champs de mauvais type, attractions ajoutées ou retirées du lieu, fiche inutilisable, heure hors plage, taille pour 40 attractions.
const fs = require('fs'), path = require('path'), SAUVE = require('./jeu/lieu-sauve.js');
const ESTIME = new Function(fs.readFileSync(path.join(__dirname, '..', 'engine', 'noyau', 'estime.js'), 'utf8') + '; return ESTIME;')();
let fails = 0; const ok = (nom, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + nom + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const bilan0 = () => ({ riders: 0, quits: 0, income: 0, costs: 0, disp: 0, fines: 0, turned: 0 }), wx0 = () => ({ type: 'clear', t: 0, next: 300 });
const risque = i => ({ cle: 'lift' + i, panne: 'liftBroken', loi: i % 2 ? 'lin' : 'carre', seuil: 60.5, plage: 39.5, p: .12345678, parTour: .8, bloque: 100, satSeuil: 75, satFacteur: .4 });
const fiche = i => ({ capacite: 8 + i % 4, trajet: 61.234567 + i, placesQuai: 8, trains: 2, enLigne: 1 + i % 2, tour: 90.5 + i, intervalle: 45.25 + i / 3, prix: 5, longFile: 120 + i, risques: [risque(1), risque(2), risque(3), risque(4)], train: { parTour: .5, hs: 100, seuil: 70, plage: 30, p: .1, panne: 'lapbars', loi: 'lin' }, mesure: !!(i % 2) });
function etat(n) { const ids = [], el = {}; for (let i = 0; i < n; i++) { const id = 'f' + String(i + 1).padStart(2, '0'), e = ESTIME.neuf(); ids.push(id);
  Object.assign(e, { ouvert: i % 4 !== 0, file: (i * 7) % 61, fileQ: i % 5, route: i % 3, affluence: 1 + (i % 3) / 2, arrivees: 120 + i, passagers: 100 + i, abandons: 3 * i, departs: 15 + i, recettes: 500 + i * 7.123456789, recettesJour: 90.5 + i, jour: 2, prochain: 17.123456,
    usures: { lift1: 12.3456789 + i, lift2: 30.1, lift3: 8.5, lift4: 1 }, pannes: i % 10 === 3 ? { liftBroken: true } : {}, barrieres: { b1: true, b2: i % 2 === 0 }, trains: [{ i: 0, usure: 33.3333333 + i, hs: false, panne: '' }, { i: 1, usure: 10, hs: false, panne: i % 7 ? '' : 'lapbars' }] });
  el[id] = { e, p: fiche(i), k: ['steel', 'wood', 'inverted', 'bob'][i % 4] }; }
  return { ids, s: { time: 745.123456789, played: 400.5, day: 3, speed: 2, money: 4120.456789, sat: 71.3333, wx: { type: 'rain', t: 12.5, next: 55.55555 }, stats: Object.assign(bilan0(), { riders: 1500, income: 7500.5 }), statsJour: bilan0(), ouverte: ids[2], el } }; }
const lire = (t, ids, extra) => SAUVE.lire(t, Object.assign({ ids, horaires: [600, 1140], neufEl: ESTIME.neuf, bilan0, wx0, meteo: ['clear', 'warn', 'rain', 'storm'] }, extra));

const { ids, s } = etat(40), texte = SAUVE.ecrire(s), r = lire(texte, ids);
ok('écrire puis lire : l\'état revient (40 attractions, attraction ouverte, météo, bilans)', r && r.day === 3 && r.speed === 2 && r.ouverte === 'f03' && r.wx.type === 'rain' && r.stats.riders === 1500 && Object.keys(r.el).length === 40 && r.el.f05.p.capacite === s.el.f05.p.capacite && r.el.f06.k === 'wood');
const ret = SAUVE.ecrire({ time: r.time, played: r.played, day: r.day, speed: r.speed, money: r.money, sat: r.sat, wx: r.wx, stats: r.stats, statsJour: r.statsJour, ouverte: r.ouverte, el: Object.fromEntries(Object.entries(r.el).map(([k, v]) => [k, { e: v.e, p: v.p, k: v.k }])) });
ok('écrire(lire(texte)) rend exactement le même texte (rechargement identique)', ret === texte, [ret.length, texte.length]);
ok('nombres arrondis à 4 décimales, rien de non fini écrit', /"money":4120\.4568/.test(texte) && !/NaN|Infinity|null,"/.test(texte.replace(/"hs":false/g, '')) , texte.slice(0, 120));
const ko = Math.round(texte.length / 100) / 10; ok('taille de la sauvegarde pour 40 attractions : ' + ko + ' Ko (cible < 200 Ko ; fiches chargées de 4 lois de risque chacune)', texte.length < 200000);
// illisible
ok('texte absent, vide, tronqué, pas du JSON : null', [null, '', '{"v":1,"time":', 'abc', '[]', '12', 'null'].every(t => lire(t, ids) === null));
ok('version inconnue (0, 2, absente) : null', [0, 3, undefined].every(v => lire(JSON.stringify(Object.assign(JSON.parse(texte), { v })), ids) === null));
// étape 6 : objectifs du lieu (obj), version 1 de l'étape 5 toujours lue
const o2 = JSON.parse(SAUVE.ecrire(Object.assign({}, s, { obj: { jour: 3, r: { passagers: { e: 'atteint', ok: 2, ko: 1 } } } })));
ok('objectifs du lieu : écrits (version 2) puis relus', o2.v === 2 && o2.obj.r.passagers.ok === 2 && lire(JSON.stringify(o2), ids).obj.r.passagers.e === 'atteint');
ok('sauvegarde de version 1 (étape 5, sans objectifs) : lue sans erreur, obj absent', (() => { const v1 = Object.assign(JSON.parse(texte), { v: 1 }); delete v1.obj; const x = lire(JSON.stringify(v1), ids); return x && x.day === 3 && x.obj === null; })());
ok('sans objectifs : rien d\'écrit ; obj de mauvaise forme : ignoré', !('obj' in JSON.parse(texte)) && lire(JSON.stringify(Object.assign(JSON.parse(texte), { obj: 'x' })), ids).obj === null);
ok('sans argent lisible : null (sauvegarde inutilisable)', lire(JSON.stringify(Object.assign(JSON.parse(texte), { money: 'beaucoup' })), ids) === null);
// champs de mauvais type
const mal = JSON.parse(texte); mal.sat = 'x'; mal.day = -4; mal.speed = 0; mal.time = 'midi'; mal.wx = { type: 'neige', t: 'a' }; mal.stats = 5; mal.el.f01.e.file = 'beaucoup'; mal.el.f01.e.pannes = { x: { y: 1 } }; mal.el.f02.e = 'rien'; mal.el.f03.p = { capacite: 0 }; mal.el.f04.p = null; mal.ouverte = 'inconnue';
const rm = lire(JSON.stringify(mal), ids);
ok('champs de mauvais type : valeurs par défaut (satisfaction 75, jour 1, vitesse 1, ouverture 10:00, beau temps, bilan à zéro)', rm && rm.sat === 75 && rm.day === 1 && rm.speed === 1 && rm.time === 600 && rm.wx.type === 'clear' && rm.stats.riders === 0, rm && [rm.sat, rm.day, rm.speed, rm.time, rm.wx, rm.stats]);
ok('attraction à l\'état illisible : ignorée ; valeur de mauvais type : neuve ; panne mal formée écartée ; attraction ouverte inconnue : aucune', !rm.el.f02 && rm.el.f01.e.file === 0 && Object.keys(rm.el.f01.e.pannes).length === 0 && rm.ouverte === '');
ok('fiche inutilisable (sans places, ou absente) : écartée, la page la relira dans les données', rm.el.f03.p === null && rm.el.f04.p === null && rm.el.f05.p && rm.el.f05.p.intervalle > 0);
// lieu modifié
const ids2 = ids.filter(i => i !== 'f03' && i !== 'f10').concat(['n01', 'n02']), r2 = lire(texte, ids2);
ok('lieu modifié : attractions retirées ignorées (f03, f10 absentes, attraction ouverte f03 oubliée), nouvelles absentes de la lecture (la page les crée neuves)', r2 && !r2.el.f03 && !r2.el.f10 && !r2.el.n01 && Object.keys(r2.el).length === 38 && r2.ouverte === '');
ok('lieu modifié : attractions gardées identiques', JSON.stringify(r2.el.f05) === JSON.stringify(r.el.f05));
const r3 = lire(texte, ids, { horaires: [660, 1080] }); ok('horaires changés (heure 12:25 dans 11:00-18:00) : heure gardée ; hors plage (14:00 → 9:00-12:00) : retour à l\'ouverture', r3.time > 745 && r3.time < 745.2 && lire(texte, ids, { horaires: [540, 700] }).time === 540);
ok('météo inconnue du moteur de la page : beau temps', lire(texte, ids, { meteo: ['clear'] }).wx.type === 'clear');
ok('sans régime estimé (neufEl vide) : lecture sans plantage', !!lire(texte, ids, { neufEl: () => ({}) }));
const vide = SAUVE.ecrire({ time: 600, played: 0, day: 1, speed: 1, money: 3000, sat: 75, wx: wx0(), stats: bilan0(), statsJour: bilan0(), ouverte: '', el: {} }); ok('lieu sans attraction estimée : sauvegarde minuscule (' + vide.length + ' o) relue', vide.length < 400 && lire(vide, []).money === 3000);
console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
