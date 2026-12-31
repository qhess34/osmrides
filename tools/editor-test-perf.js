'use strict';
/* Bloc « perf » de tools/editor-test.js (propriétaire 10/12 : « dès que je modifie un frein, ça régénère les textures, c'est lourd ») : node tools/editor-test.js --seulement=perf
   (un seul éditeur à la fois, port 8791 ; dépôt de jeu jetable conseillé : JEU=<copie>). Moteurs d'une zone de freinage retirés puis remis (fenêtre de la zone) : appliqués à chaud
   (aucun chargement du cadre, aucune texture régénérée : TEX.__gen inchangé), pupitre et moteur à jour, en moins de 100 ms (ESTIMÉ). Puis une reconstruction (sous-type) :
   le nouveau jeu reprend toutes ses textures du cache de la page (TEX.__gen = 0). */
module.exports = async function perf(T) {
  const { browser, ROOT, BASE, startServer, stopServer, gp, ed, sleep } = T, fs = require('fs'), path = require('path');
  const id = 'goudurix', out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
  if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.js'))) return 0;
  const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null;
  try {
    await startServer();
    const p = await browser.newPage({ viewport: { width: 1200, height: 760 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    const rdn = () => p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
    await p.goto(BASE + '/editor/?site=parc/asterix/' + id); await rdn(); await sleep(300);
    const n0 = await ed(p, `ED.chargements()`), g0 = await ed(p, `ED.E('TEX.__gen')`), Z = (await ed(p, `ED.freins.info()`)).zones.find(z => /^B\d/.test(z.id));
    for (const v of [false, true]) {
      await ed(p, `ED.freins.show('${Z.id}')`); await sleep(200);
      const ms = await p.evaluate(v => { const t = performance.now(); document.querySelector(`#mSel [data-fb="drive"][data-v="${v ? 'tyre' : 'none'}"]`).click(); return performance.now() - t; }, v); await sleep(150);
      const st = await ed(p, `ED.E('(()=>{const Z=ZONES.find(z=>z.id==="${Z.id}");return {d:!!Z.drive,b:BDRV[${+Z.id.slice(1) - 1}],f:!!document.getElementById("z${Z.id}_f"),g:TEX.__gen};})()')`);
      ok((await ed(p, `ED.chargements()`)) === n0 && st.g === g0 && st.d === v && st.b === v && st.f && /* AVANCER reste : il desserre aussi les freins (31/12) */ ms < 100 && (await ed(p, `ED.dernier.chaud.join()`)) === 'site.zones',
        `perf : ${Z.name} moteurs ${v ? 'remis' : 'retirés'} à chaud en ${ms.toFixed(0)} ms (aucun chargement, textures non régénérées : ${st.g} motifs), pupitre et moteur à jour`);
      await p.keyboard.press('Escape'); await sleep(100);
    }
    const k0 = await ed(p, `ED.E('SITE.kind')`);
    await p.keyboard.press('Escape'); await p.click('#bAttr'); await p.click('#mSel [data-atab="gen"]'); await sleep(150); // fenêtre « Attraction », onglet « Général » (14/12)
    await p.evaluate(v => { const el = document.querySelector('#siteBox [data-p="kind"]'); el.value = v; el.dispatchEvent(new Event('change')); }, k0 === 'steel' ? 'wood' : 'steel');
    await p.waitForFunction(n => window.ED.chargements() === n + 1 && window.ED.ready, n0, { timeout: 60000 }); await sleep(300);
    ok((await ed(p, `ED.E('TEX.__gen')`)) === 0, 'perf : reconstruction (sous-type) : textures reprises du cache de la page, aucune régénérée');
    await p.close();
  } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
  ok(!errors.length, 'perf : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(id + ' (perf) :\n  ' + out.join('\n  '));
  return fail;
};
