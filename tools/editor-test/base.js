'use strict';
// Lot 1 : barrières, salle, zone d'attente, réglages, apparence, puis jeu.html ; --seulement=base
const PARTIES = ['barrieres', 'salle', 'zone', 'enregistrement', 'parametres', 'reglages', 'apparence'].reduce((o, n) => (o[n] = require('./' + n + '.js'), o), {});
module.exports = async C => {
  const { SITES, fs, gp, startServer } = C;
  let fail = 0;
  for (const id of SITES) {
    if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); // part d'une attraction sans game.js
    const out = [], errors = [];
    const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
    await startServer();
    const X = { id, out, errors, ok };
    Object.assign(X, await PARTIES.barrieres(C, X));
    for (const n of ['salle', 'zone', 'enregistrement', 'parametres', 'reglages', 'apparence']) await PARTIES[n](C, X);
    ok(!errors.length, 'aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    console.log(id + ':\n  ' + out.join('\n  '));
  }
  return fail;
};
