#!/usr/bin/env node
'use strict';
/* Micro-test (étape 7) : la carte du lieu n'est PAS redessinée pendant qu'une attraction est ouverte (elle est cachée, le processeur est au jeu) et l'est de nouveau à la fermeture.
   NODE_PATH=$(npm root -g) node tools/lieu-cache-test.js */
const fs = require('fs'), os = require('os'), path = require('path');
const { pw } = require('./banc/lib.js'), { fabriquer, varier } = require('./lieu-fictif.js');
const LIB = path.resolve(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lieu-cache-')), r = fabriquer(d, { n: 6 }), MOT = '&moteur=' + path.relative(d, path.join(LIB, 'engine')).split(path.sep).join('/') + '/';
  const browser = await pw.chromium.launch(); let fails = 0; const ok = (n, c, i) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(i))); };
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 780 } }), errs = []; page.on('pageerror', e => errs.push(String(e.message).slice(0, 120)));
    await page.goto('file://' + path.join(d, 'lieu.html') + '?type=parc&lieu=fictif&reprise=non' + MOT);
    await page.waitForFunction(() => window.PAGE_LIEU && Object.values(PAGE_LIEU.GL.el).every(e => e.p), null, { timeout: 60000 }); await sleep(600);
    await page.evaluate(varier, r.ids); await sleep(600);
    const n = () => page.evaluate(() => PAGE_LIEU.stats.surcouche);
    const n0 = await n(); await sleep(700); ok('carte visible : la surcouche suit les changements d\'état', (await n()) >= n0);
    await page.evaluate(id => PAGE_LIEU.ouvrir(id), r.jouables[0]); await page.waitForFunction(() => document.getElementById('cadre').dataset.pret === '1', null, { timeout: 60000 });
    await sleep(500); const a = await n();
    await page.evaluate(() => { for (const id in PAGE_LIEU.GL.el) { const e = PAGE_LIEU.GL.el[id].etat; e.ouvert = !e.ouvert; e.file = (e.file || 0) + 7; } }); await sleep(1500);
    ok('attraction ouverte : aucun redessin de la carte cachée malgré les changements d\'état', (await n()) === a, [a, await n()]);
    await page.evaluate(() => PAGE_LIEU.fermer()); await page.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 10000 }); await sleep(1200);
    ok('cadre fermé : la carte est redessinée avec les états à jour', (await n()) > a, [a, await n()]);
    ok('aucune erreur de page', !errs.length, errs);
  } finally { await browser.close(); fs.rmSync(d, { recursive: true, force: true }); }
  console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e.message || e); process.exit(1); });
