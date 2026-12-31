'use strict';
// Apparence de la file et du quai (GAME.look) (lot 1 de tools/editor-test.js, appelé par base.js)
module.exports = async (C, { id, ok, errors }) => {
  const { startServer, browser, BASE, sleep, ed, fs, gp, S, stopServer, ROOT, MOT } = C;
  // ── apparence de la file et du quai (issue #45, D11) : GAME.look ──
  //    formulaire : texture et couleur de la file, texture du quai, matériau des garde-corps, couleur des portillons ; appliqué à chaud (cadre non rechargé),
  //    Origine, valeur invalide refusée par le serveur ; sauvegarde, relecture après redémarrage, effet dans jeu.html
  {
    await startServer();
    const pl = await browser.newPage({ viewport: { width: 1200, height: 760 } });
    pl.on('pageerror', e => errors.push('look: ' + String(e.message || e)));
    await pl.goto(BASE + '/editor/?site=' + id); await pl.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 }); await sleep(500);
    // fenêtres « Allée de file » et « Quai » (propriétaire 08/12 : réglages en fenêtre, listes bornées) ; ouvertes par leurs boutons du panneau (comme un clic sur la carte)
    const openF = async pg => { await pg.keyboard.press('Escape'); await pg.evaluate(() => ED.objet('file')); await sleep(150); },
      openQ = async pg => { await pg.keyboard.press('Escape'); await pg.evaluate(() => ED.objet('quai')); await sleep(150); };
    const nMod = async pg => { await openF(pg); const a = await ed(pg, `document.querySelectorAll('#mSel .fld.mod').length`); await openQ(pg);
      const b = await ed(pg, `document.querySelectorAll('#mSel .fld.mod').length`); await pg.keyboard.press('Escape'); return a + b; };
    await openF(pl); const nf = await ed(pl, `document.querySelectorAll('#mSel .fld [data-l]').length`); await openQ(pl);
      const nq = await ed(pl, `document.querySelectorAll('#mSel .fld [data-l]').length`);
    ok(nf === 4 && nq === 3 && await nMod(pl) === 0 &&
      await ed(pl, `ED.E('((OSML.queue&&OSML.queue.tex&&OSML.queue.tex!=="concrete")?LK.q!==TEX.stone:LK.q===TEX.stone)&&LK.pf===PLAT_COL&&LK.rail===RAILM[OSML.rail||"metal"]&&LK.gate===null')`),
      'apparence : fenêtres de la file (4 réglages) et du quai (3), sans réglage, rendu d\'origine (ou valeurs OSM, issue #46)');
    await ed(pl, `ED.E('window.__mk=1')`);
    const chg = async (sel, v) => { await pl.selectOption(sel, v); await sleep(250); };
    await openF(pl); await chg('#mSel select[data-l="ways.*.tex"]', 'deck');
      await chg('#mSel select[data-l="ways.*.col"]', '#7a5c40'); // « Tous » (issue #55) : écrit chaque chemin et look.queue
    ok(await ed(pl, `ED.E('GM.look.queue.tex==="deck"&&GM.look.queue.col==="#7a5c40"&&(!QWAYS.some(a=>a.q)||QWAYS.filter(a=>a.q).every(a=>GM.look.ways&&GM.look.ways[a.id]&&GM.look.ways[a.id].tex==="deck"))')`),
      'apparence : « Tous » (défaut) écrit chaque chemin et look.queue');
    await chg('#mSel select[data-l="rail"]', 'stone'); await openQ(pl); await chg('#mSel select[data-l="plat.tex"]', 'pavers');
      await chg('#mSel select[data-l="gate"]', '#3c5a78');
    const hot = await ed(pl, `ED.E('window.__mk===1&&LK.q!==TEX.stone&&typeof LK.pf==="object"&&!LK.prow&&LK.rail===RAILM.stone&&LK.gate==="#3c5a78"')`);
    ok(hot && await nMod(pl) === 5, 'apparence : platelage brun, pavés, pierre, portillons bleus appliqués à chaud (cadre non rechargé)');
    { // sol par chemin de file (issue #45, 23/11) : « Ce chemin » dans la fenêtre de l'allée, texture propre à ce way, Origine
      const wid = await ed(pl, `ED.E('(QWAYS.find(a=>a.q)||{}).id')`);
      if (wid) { await openF(pl); await pl.click('#mSel [data-lall="0"]'); await sleep(150); await chg(`#mSel select[data-l="ways.${wid}.tex"]`, 'pavers');
        ok(await ed(pl, `ED.E('GM.look.ways&&GM.look.ways["${wid}"].tex==="pavers"&&LK.qw["${wid}"]&&LK.qw["${wid}"]!==TEX.stone')`),
          'apparence : sol d\'un chemin de file (' + wid + ') appliqué à chaud');
        await pl.click(`#mSel button[data-lrev="ways.${wid}.tex"]`); await sleep(250);
        ok(await ed(pl, `ED.E('!(GM.look.ways&&GM.look.ways["${wid}"]&&GM.look.ways["${wid}"].tex==="pavers")')`), 'apparence : Origine retire le sol du chemin');
        await pl.click('#mSel [data-lall="1"]'); await sleep(150); await chg('#mSel select[data-l="ways.*.tex"]', 'pavers'); // « Tous »
        ok(await ed(pl, `ED.E('QWAYS.some(a=>a.q)&&QWAYS.filter(a=>a.q).every(a=>GM.look.ways&&GM.look.ways[a.id]&&GM.look.ways[a.id].tex==="pavers")')`),
          'apparence : « Tous » applique le sol à chaque chemin de file');
        await pl.click('#mSel button[data-lrev="ways.*.tex"]'); await sleep(250);
        ok(await ed(pl, `ED.E('!Object.values(GM.look.ways||{}).some(w=>w.tex)&&!(GM.look.queue&&GM.look.queue.tex)')`),
          'apparence : Origine de « Tous » remet chaque chemin et le sol des allées');
        await chg('#mSel select[data-l="ways.*.tex"]', 'deck'); await chg('#mSel select[data-l="ways.*.col"]', '#7a5c40'); } }
    await openQ(pl); await pl.click('#mSel [data-lrev="plat.tex"]'); await sleep(250);
    ok(await ed(pl, `!('plat' in ED.draft().look)`) && await ed(pl, `ED.E('LK.pf===PLAT_COL&&LK.prow')`), 'apparence : Origine (texture du quai) revient au béton lissé');
    await chg('#mSel select[data-l="plat.col"]', '#b8b2a6'); await pl.keyboard.press('Escape');
    const badL = await ed(pl, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{look:{rail:'gold',queue:{tex:'marble'},plat:{col:'gris'},x:1}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length===4)`);
    ok(badL === true, 'apparence : serveur refuse matériau, texture, couleur et clé inconnus');
    await pl.click('#bDiff'); await pl.waitForSelector('#diff .a', { timeout: 30000 });
    ok(/"look"/.test(await ed(pl, `document.getElementById('diff').textContent`)), 'apparence : diff lisible (clé look)');
    await pl.click('#bSave'); await pl.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
    const expL = await ed(pl, `ED.draft()`), txtL = fs.readFileSync(gp(id), 'utf8'), LL = S.parse(txtL).look;
    ok(txtL === S.text(expL) && LL.queue.tex === 'deck' && LL.queue.col === '#7a5c40' && LL.plat.col === '#b8b2a6' && !LL.plat.tex && LL.rail === 'stone' &&
      LL.gate === '#3c5a78', 'apparence : lieux/parc/asterix/' + id + '.game.js écrit avec "look"');
    await pl.close(); await stopServer(); await startServer();
    const p4 = await browser.newPage({ viewport: { width: 1200, height: 760 } });
    p4.on('pageerror', e => errors.push('look: ' + String(e.message || e)));
    await p4.goto(BASE + '/editor/?site=' + id); await p4.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 }); await sleep(300);
    ok(JSON.stringify(S.normalize(await p4.evaluate(`ED.draft()`))) === JSON.stringify(S.normalize(expL)) && !(await p4.evaluate('ED.dirty')) && await nMod(p4) === 5,
      'apparence : relecture identique après redémarrage, 5 champs réglés');
    await p4.close(); await stopServer();
    const jl = await browser.newPage({ viewport: { width: 1100, height: 760 } });
    jl.on('pageerror', e => errors.push('jeu look: ' + String(e.message || e)));
    await jl.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
    await jl.waitForFunction(() => typeof render === 'function' && typeof LK === 'object', null, { timeout: 30000 });
    const jL = await jl.evaluate(`(()=>{localStorage.clear();act('speed',0);G.wx.next=1e6;for(let i=0;i<200;i++)step(.05);cam.s=12;render(.05);render(.05);return LK.q!==TEX.stone&&LK.pf==='#b8b2a6'&&LK.prow&&LK.rail===RAILM.stone&&LK.gate==='#3c5a78';})()`);
    ok(jL === true, 'apparence : réglages appliqués dans jeu.html (file://)');
    await jl.close();
  }
};
