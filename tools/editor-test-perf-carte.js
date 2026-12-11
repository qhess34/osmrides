'use strict';
/* Bloc « perf-carte » de tools/editor-test.js (propriétaire 11/12 : « beaucoup de latence lors des mouvements de la carte ») : node tools/editor-test.js --seulement=perf-carte
   (un seul éditeur à la fois, port 8791 ; dépôt de jeu jetable conseillé : JEU=<copie>). Goudurix (le plus chargé en arbres) : carte glissée puis zoomée à la molette
   (tools/perf-carte.js mesurer) ; 95e centile du temps entre deux images < 100 ms (seuil large, ESTIMÉ : Chromium sans carte graphique, dessin logiciel ; avant les couches
   figées, 50 à 67 ms) ; aucune erreur de page. Les chiffres sont affichés (comparaison avant / après sur la même machine). */
module.exports = async function perfCarte(T) {
  const { browser, ROOT, BASE, LIB, lancer, sleep } = T, fs = require('fs'), path = require('path'), { mesurer, ligne } = require('./perf-carte.js');
  const id = 'goudurix', out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
  if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.js'))) return 0;
  const srv = lancer({});
  try {
    await srv.pret;
    const p = await browser.newPage({ viewport: { width: 1200, height: 760 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    await p.goto(BASE + '/editor/?site=parc/asterix/' + id); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(1000);
    const r = await mesurer(p);
    ok(r.glisser.p95 < 100 && r.molette.p95 < 100, 'perf-carte : ' + ligne(id, r) + ' (95e centile < 100 ms)');
    await p.close();
  } finally { if (srv.exitCode === null) { const e = new Promise(r => srv.once('exit', r)); srv.kill('SIGTERM'); await e; } }
  ok(!errors.length, 'perf-carte : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(id + ' (perf-carte) :\n  ' + out.join('\n  '));
  return fail;
};
