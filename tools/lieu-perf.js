#!/usr/bin/env node
'use strict';
/* Fluidité de la carte de la page du lieu (docs/ref/lieu-complet.md, étape 4 : « 40 attractions fictives à ≥ 30 images/s, mémoire ≤ 100 Mo ») : node tools/lieu-perf.js [--n=40] [--tel] [--cpu=4] [--naif]
   (NODE_PATH=$(npm root -g) pour Playwright). Lieu fictif de tools/lieu-fictif.js (n attractions, plan synthétique), page tools/jeu/lieu.html servie par file://, moteur de CE dépôt (météo, régime estimé).
   Options : --tel = émulation d'un téléphone (390 x 780, densité 2) ; --cpu=4 = processeur ralenti × 4 (CDP) ; --naif = version « tout redessiné à chaque image » (lieu.html?naif=1, référence sans couche figée).
   Une ligne par scénario : images/s, ms par image, 95e centile, plus pire image ; puis temps de premier affichage, redessins des couches (nombre, ms moyenne) et mémoire (tas JavaScript après ramasse-miettes,
   canevas = largeur x hauteur x 4 octets, total). Scénarios : glissement au niveau « lieu » (vue d'ensemble), glissement au niveau « quartier » (tracés lus et affichés), zoom à la molette de la vue d'ensemble
   au niveau « quartier » et retour (100 crans). Images/s = images du navigateur (requestAnimationFrame) pendant le geste : Chromium sans carte graphique ici (dessin logiciel), chiffres à comparer sur une même machine. */
const fs = require('fs'), os = require('os'), path = require('path');
const { pw } = require('./banc/lib.js'), { fabriquer, varier } = require('./lieu-fictif.js');
const arg = (k, d) => { const a = process.argv.find(x => x === '--' + k || x.startsWith('--' + k + '=')); return a ? (a.includes('=') ? a.slice(k.length + 3) : '1') : d; };
const LIB = path.resolve(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
const stats = (a, dur) => { const b = a.slice().sort((x, y) => x - y), m = b.reduce((s, x) => s + x, 0) / (b.length || 1);
  return { ims: +(a.length / dur * 1000).toFixed(1), ms: +m.toFixed(1), p95: +(b[Math.floor(b.length * .95)] || 0).toFixed(1), max: +(b[b.length - 1] || 0).toFixed(1) }; };
const ligne = (nom, r) => nom.padEnd(34) + r.ims + ' images/s, ' + r.ms + ' ms/image, 95e centile ' + r.p95 + ' ms, pire image ' + r.max + ' ms';

async function mesurer(page, geste) { // images du navigateur pendant le geste
  await page.evaluate(() => { window.__pc = []; window.__pcStop = false; let l = performance.now(); const go = t => { window.__pc.push(t - l); l = t; if (!window.__pcStop) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const t0 = Date.now(); await geste(); const dur = Date.now() - t0;
  return stats(await page.evaluate(() => { window.__pcStop = true; return window.__pc.slice(1); }), dur);
}
async function glisser(page, box) { const cx = box.x + box.width / 2, cy = box.y + box.height / 2; await page.mouse.move(cx, cy); await page.mouse.down();
  for (let k = 0; k < 100; k++) { const a = k / 100 * Math.PI * 4; await page.mouse.move(cx + Math.cos(a) * 150 + k * 3, cy + Math.sin(a) * 100); await sleep(16); } await page.mouse.up(); }
async function molette(page, box) { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); for (let k = 0; k < 100; k++) { await page.mouse.wheel(0, k % 40 < 20 ? -60 : 60); await sleep(16); } }

(async () => {
  const N = +arg('n', 40), tel = !!arg('tel', ''), cpu = +arg('cpu', 1), naif = !!arg('naif', '');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lieu-perf-')), r = fabriquer(d, { n: N }), MOT = '&moteur=' + path.relative(d, path.join(LIB, 'engine')).split(path.sep).join('/') + '/';
  const browser = await pw.chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  try {
    const ctx = await browser.newContext(tel ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 650 } }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
    if (cpu > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await page.goto('file://' + path.join(d, 'lieu.html') + '?type=parc&lieu=fictif' + MOT + (naif ? '&naif=1' : ''));
    await page.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.stats.premier, null, { timeout: 60000 });
    const premier = await page.evaluate(() => PAGE_LIEU.stats.premier);
    await page.waitForFunction(n => Object.keys(PAGE_LIEU.GL.el).length === n && Object.values(PAGE_LIEU.GL.el).every(e => e.p), N, { timeout: 120000 }); // fiches du régime estimé lues
    await page.evaluate(varier, r.ids); await sleep(500);
    const box = await page.locator('#carte').boundingBox(), out = [];
    out.push(ligne('glissement, niveau « lieu »', await mesurer(page, () => glisser(page, box))));
    await page.evaluate(s => PAGE_LIEU.vue({ x: 1100, y: 1100, s }), tel ? .45 : .8); // centre de l'emprise du lieu fictif (2,2 km)
     await page.waitForFunction(n => PAGE_LIEU.niveau() === 'quartier' && PAGE_LIEU.traces().length >= 1, N, { timeout: 20000 }); await sleep(800);
    out.push(ligne('glissement, niveau « quartier »', await mesurer(page, () => glisser(page, box))));
    await page.evaluate(() => PAGE_LIEU.vue({ x: 1100, y: 1100, s: .24 })); await sleep(500);
    out.push(ligne('molette, « lieu » → « quartier » → …', await mesurer(page, () => molette(page, box))));
    const m = await page.evaluate(async () => { if (window.gc) { gc(); await new Promise(r => setTimeout(r, 200)); gc(); } const s = PAGE_LIEU.stats; return Object.assign({ tas: null, canevas: 0 }, PAGE_LIEU.memoire(), { st: s, n: PAGE_LIEU.traces().length }); });
    console.log('lieu fictif : ' + N + ' attractions' + (tel ? ', téléphone 390 x 780 (densité 2)' : ', fenêtre 1000 x 650') + (cpu > 1 ? ', processeur × ' + cpu : '') + (naif ? ', VERSION NAÏVE (tout redessiné à chaque image)' : ''));
    console.log(out.join('\n'));
    console.log('premier affichage : ' + premier + ' ms après le début du chargement ; tracés lus : ' + m.n + ' / ' + N);
    console.log('redessins : couche statique ' + m.st.statique + ' (' + (m.st.msStatique / (m.st.statique || 1)).toFixed(1) + ' ms en moyenne), surcouche ' + m.st.surcouche + ' (' + (m.st.msSurcouche / (m.st.surcouche || 1)).toFixed(1) + ' ms)');
    const Mo = v => (v / 1048576).toFixed(1) + ' Mo';
    console.log('mémoire : tas JavaScript ' + (m.tas == null ? 'inconnu' : Mo(m.tas)) + ' + canevas ' + Mo(m.canevas) + ' = ' + (m.tas == null ? '?' : Mo(m.tas + m.canevas)) + ' (limite 100 Mo)');
    if (errs.length) console.log('erreurs de page : ' + errs.slice(0, 3).join(' | '));
  } finally { await browser.close(); fs.rmSync(d, { recursive: true, force: true }); }
})().catch(e => { console.error(e.message || e); process.exit(1); });
