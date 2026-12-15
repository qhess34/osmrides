'use strict';
// Micro-test PUR de engine/noyau/role.js (docs/ref/lieu-complet.md, étape 6) : node tools/role-test.js
// Rôle selon le type de lieu, objectifs utilisables, mesures, évaluation (atteint / manqué conservé), jours successifs, lecture tolérante.
const ROLE = require('../engine/noyau/role.js');
let fails = 0; const ok = (nom, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + nom + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
ok('chef de parc pour un parc, chef de station pour un domaine skiable', ROLE.role({ role: 'parc' }).nom === 'Chef de parc' && ROLE.role({ role: 'station' }).nom === 'Chef de station');
ok('sans rôle défini (ou rôle inconnu, ou pas de lieu) : aucun rôle', [{}, { role: 'pirate' }, { role: '__proto__' }, null, undefined, { role: 3 }].every(L => ROLE.role(L) === null));
ok('actions du rôle : parc sans réglages, station avec réglages (vitesse des remontées)', !ROLE.role({ role: 'parc' }).actions.includes('reglages') && ROLE.role({ role: 'station' }).actions.includes('reglages')
  && ['ouvrir', 'debit', 'maintenance', 'securite'].every(a => ROLE.role({ role: 'parc' }).actions.includes(a)) && ['ouvrir', 'securite', 'debit', 'maintenance'].every(a => ROLE.role({ role: 'station' }).actions.includes(a)));
ok('toute action et tout type d\'objectif d\'un rôle sont définis dans les tables', Object.values(ROLE.LIEUX).every(l => l.actions.every(a => ROLE.ACTIONS[a]) && l.objectifs.every(t => ROLE.OBJECTIFS[t])));
const L = { role: 'parc', objectifs: [{ pour: 'attraction', type: 'passagers', valeur: 400 }, { pour: 'lieu', type: 'passagers', valeur: 500 }, { pour: 'lieu', type: 'passagers', valeur: 900 }, { pour: 'lieu', type: 'inconnu', valeur: 5 },
  { pour: 'lieu', type: 'satisfaction', valeur: 7 }, { pour: 'lieu', type: 'satisfaction', valeur: 80.5 }, { pour: 'lieu', type: 'securite', valeur: 0 }, { pour: 'lieu', type: 'argent', valeur: 5000 }] };
const D = ROLE.objectifs(L);
ok('objectifs du lieu : seulement pour « lieu », type connu, entier dans les bornes, sans doublon', D.map(d => d.type + ':' + d.valeur).join() === 'passagers:500,securite:0,argent:5000', D.map(d => d.type));
ok('type hors du rôle ignoré (domaine skiable : pas d\'argent)', ROLE.objectifs({ role: 'station', objectifs: [{ pour: 'lieu', type: 'argent', valeur: 5000 }, { pour: 'lieu', type: 'debit', valeur: 60 }] }).map(d => d.type).join() === 'debit');
ok('sans rôle : tout type connu est lu ; objectifs absents ou mal formés : liste vide', ROLE.objectifs({ objectifs: [{ pour: 'lieu', type: 'argent', valeur: 5000 }] }).length === 1 && [{}, { objectifs: 5 }, null, { objectifs: [null, 3, {}] }].every(x => ROLE.objectifs(x).length === 0));
const m = { passagers: 480, abandons: 12, satisfaction: 71, argent: 3200, heures: 4, pannes: 1 };
ok('mesures : passagers, abandons, satisfaction, argent, débit = passagers / heures, sécurité = pannes', ROLE.mesure('passagers', m) === 480 && ROLE.mesure('abandons', m) === 12 && ROLE.mesure('satisfaction', m) === 71 && ROLE.mesure('argent', m) === 3200 && ROLE.mesure('debit', m) === 120 && ROLE.mesure('securite', m) === 1);
ok('débit non mesuré avant 1 h d\'ouverture ; argent non mesuré en bac à sable ; type inconnu', ROLE.mesure('debit', { passagers: 50, heures: .5 }) === null && ROLE.mesure('argent', Object.assign({ bacASable: true }, m)) === null && ROLE.mesure('x', m) === null);
// évaluation
ok('« au moins » : atteint dès la cible, conservé même si la mesure retombe, manqué seulement à la fin de journée', ROLE.etat('min', 499, 500, '', false) === '' && ROLE.etat('min', 500, 500, '', false) === 'atteint'
  && ROLE.etat('min', 10, 500, 'atteint', true) === 'atteint' && ROLE.etat('min', 499, 500, '', true) === 'echoue' && ROLE.etat('min', null, 500, '', true) === 'echoue');
ok('« au plus » : manqué dès le dépassement (conservé), atteint à la fin de journée sinon', ROLE.etat('max', 100, 100, '', false) === '' && ROLE.etat('max', 101, 100, '', false) === 'echoue' && ROLE.etat('max', 0, 100, 'echoue', true) === 'echoue'
  && ROLE.etat('max', 100, 100, '', true) === 'atteint' && ROLE.etat('max', null, 100, '', true) === 'atteint');
ok('progression : « au moins » = valeur / cible (bornée), « au plus » = marge restante', ROLE.progression('min', 250, 500) === .5 && ROLE.progression('min', 900, 500) === 1 && ROLE.progression('max', 25, 100) === .75 && ROLE.progression('max', 130, 100) === 0 && ROLE.progression('max', 0, 0) === 1 && ROLE.progression('max', 1, 0) === 0);
// jours successifs et compteurs
const R = ROLE.neuf(), defs = ROLE.objectifs({ role: 'parc', objectifs: [{ pour: 'lieu', type: 'passagers', valeur: 500 }, { pour: 'lieu', type: 'abandons', valeur: 20 }] });
ROLE.avancer(R, defs, { passagers: 300, abandons: 5, heures: 3 }, 1, false);
ok('en cours : rien d\'acquis', R.r.passagers.e === '' && R.r.abandons.e === '' && R.r.passagers.ok === 0);
ROLE.avancer(R, defs, { passagers: 520, abandons: 25, heures: 5 }, 1, false);
ok('passagers atteint, abandons manqué, comptés une seule fois (appel répété)', R.r.passagers.e === 'atteint' && R.r.abandons.e === 'echoue' && (ROLE.avancer(R, defs, { passagers: 530, abandons: 3, heures: 6 }, 1, false), R.r.passagers.ok === 1 && R.r.abandons.ko === 1 && R.r.abandons.e === 'echoue'));
ROLE.avancer(R, defs, { passagers: 100, abandons: 0, heures: 0 }, 2, false);
ok('jour suivant : états remis à « en cours », compteurs gardés', R.jour === 2 && R.r.passagers.e === '' && R.r.passagers.ok === 1 && R.r.abandons.ko === 1);
ROLE.avancer(R, defs, { passagers: 100, abandons: 3, heures: 9 }, 2, true);
ok('fin de journée : passagers manqué, abandons atteint', R.r.passagers.e === 'echoue' && R.r.passagers.ko === 1 && R.r.abandons.e === 'atteint' && R.r.abandons.ok === 1);
// lecture tolérante
const lu = ROLE.lire(JSON.parse(JSON.stringify(R)));
ok('lecture d\'un état conservé : identique', JSON.stringify(lu) === JSON.stringify(R));
ok('lecture de n\'importe quoi : état neuf, sans erreur', [null, undefined, 5, 'x', [], { jour: 'a', r: 3 }, { r: { passagers: 5, inconnu: { e: 'atteint' } } }].every(v => { const x = ROLE.lire(v); return x.jour === 1 && Object.keys(x.r).length === 0; }));
ok('lecture : valeurs de mauvais type ramenées à zéro / en cours', (() => { const x = ROLE.lire({ jour: 4, r: { passagers: { e: 'peut-être', ok: -2, ko: 'a' } } }); return x.jour === 4 && x.r.passagers.e === '' && x.r.passagers.ok === 0 && x.r.passagers.ko === 0; })());
console.log(fails ? 'FAIL ' + fails : 'PASS'); process.exit(fails ? 1 : 0);
