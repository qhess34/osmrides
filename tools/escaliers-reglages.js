#!/usr/bin/env node
'use strict';
/* Réglages équivalents aux passerelles et aux escaliers de service que le moteur dessinait de lui-même jusqu'à 0.32.0 (propriétaire 31/12 : rien n'est dessiné sans réglage).
     node tools/escaliers-reglages.js [--parcs=<dépôt de jeu>] [--lieu=<type>/<lieu>] [<attraction> …]      (défauts : ../osmrides_parks, parc/asterix, toutes les attractions du lieu)
   Lecture seule. Pour chaque attraction de montagnes russes : une ligne « <id> : … », puis le JSON à écrire dans GAME.site.catwalks : side (côté réel de chaque passerelle automatique)
   et stairs (escalier droit avec demi-tours, place en abscisse d'origine, côté). Une zone déjà réglée garde son réglage ; des escaliers déjà réglés sont ignorés et recalculés. */
const fs = require('fs'), path = require('path'), { pw } = require('./banc/lib.js');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const LIB = path.resolve(__dirname, '..'), JEU = path.resolve(arg('parcs', path.join(LIB, '..', 'osmrides_parks'))), [type, lieu] = arg('lieu', 'parc/asterix').split('/'), dir = path.join(JEU, 'lieux', type, lieu);
const noms = process.argv.slice(2).filter(a => !a.startsWith('--')), ELS = noms.length ? noms : fs.readdirSync(dir).filter(f => f.endsWith('.data.js') && fs.existsSync(path.join(dir, f.replace('.data.js', '.js')))).map(f => f.replace('.data.js', ''));
const MOTEUR = path.relative(JEU, path.join(LIB, 'engine')).split(path.sep).join('/') + '/';

function releve() { // dans la page du jeu
  if (typeof CATW === 'undefined') return { rien: 'pas des montagnes russes' };
  if (WOODY) return { rien: 'voie en bois : ni passerelle ni escalier' };
  const C = SITE.catwalks = SITE.catwalks || {}, choix = Object.assign({}, C.side), side = Object.assign({}, choix), stairs = {}, ids = ['Lift'].concat(ZONES.filter(z => /^B\d+$/.test(z.id)).map(z => z.id));
  delete C.stairs; if (SITE_BASE.catwalks !== false) { C.side = Object.assign({}, choix); for (const id of ids) if (C.side[id] == null) C.side[id] = 'auto'; } // ancien moteur : zone sans choix = automatique, sauf SITE.catwalks:false
  Object.assign(CATW, catwCalc());
  for (const id of ids) { const w = CATW.walks.find(q => q.ids.includes(id)); if (!w) continue;
    if (choix[id] == null) side[id] = w.id === id ? (w.sd > 0 ? 'right' : 'left') : 'auto'; // 'auto' : frein collé au sommet du lift, même passerelle
    if (w.id !== id || w.lift && !w.pied) continue; // un escalier par passerelle ; lift : seulement si son pied restait en hauteur
    const q = CATW.proposer(id, []); if (q) stairs[id] = [{ s: q.s, type: 'straight', side: q.side }]; }
  return { catwalks: Object.assign({ side }, Object.keys(stairs).length ? { stairs } : {}), n: Object.keys(stairs).length };
}
(async () => {
  const b = await pw.chromium.launch(); let code = 0;
  for (const el of ELS) {
    const p = await b.newPage(); await p.goto(`file://${JEU}/jeu.html?type=${type}&lieu=${lieu}&el=${el}&mode=sandbox&moteur=${MOTEUR}`);
    try { await p.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 30000 }); const r = await p.evaluate(releve);
      console.log(r.rien ? `${el} : ${r.rien}` : Object.keys(r.catwalks.side).length ? `${el} : ${r.n} escalier(s)\n${JSON.stringify({ catwalks: r.catwalks })}` : `${el} : aucune passerelle`); }
    catch (e) { code = 1; console.log(`FAIL ${el} : ${String(e.message || e).split('\n')[0]}`); }
    await p.close();
  }
  await b.close(); process.exit(code);
})();
