#!/usr/bin/env node
'use strict';
/* Fluidité de la carte dans l'éditeur (propriétaire 11/12 : « beaucoup de latence lors des mouvements de la carte ») : node tools/perf-carte.js [--site=zeus] [--port=8792]
   (NODE_PATH=$(npm root -g) pour Playwright ; dépôt de jeu : JEU=<dossier>, défaut ../osmrides_parks ; une copie jetable est conseillée, rien n'est enregistré).
   Éditeur ouvert sur l'attraction (parc/asterix/<site>), carte glissée (100 déplacements de la souris) puis zoomée à la molette (100 crans) ; temps entre deux images
   mesuré dans la page (requestAnimationFrame). Une ligne : images/s, ms par image, 95e centile, pour le glissement et pour la molette.
   Les chiffres dépendent de la machine (Chromium sans carte graphique ici : dessin logiciel) : comparer deux versions sur la même machine.
   Utilisé aussi par tools/editor-test-perf-carte.js (mesurer). */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const stats = (a, dur) => { const b = a.slice().sort((x, y) => x - y), m = b.reduce((s, x) => s + x, 0) / (b.length || 1);
  return { ims: +(a.length / dur * 1000).toFixed(1), ms: +m.toFixed(1), p95: +(b[Math.floor(b.length * .95)] || 0).toFixed(1) }; };

// page : éditeur prêt (ED.ready) ; rend {glisser, molette} = {ims, ms, p95}
async function mesurer(page) {
  const fr = page.frames().find(f => f !== page.mainFrame()), box = await page.locator('#fr').boundingBox();
  const camK = () => fr.evaluate(() => cam.x + ',' + cam.z + ',' + cam.s);
  let cx = 0, cy = 0; // départ du glissement : un point de la carte qui la déplace (pas une poignée de l'éditeur)
  for (const [fx, fy] of [[.5, .5], [.3, .3], [.7, .3], [.3, .7], [.7, .7], [.15, .5], [.85, .5], [.5, .15], [.5, .85]]) {
    const x = box.x + box.width * fx, y = box.y + box.height * fy, a = await camK();
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 20, y + 10, { steps: 4 }); await page.mouse.move(x + 40, y + 20, { steps: 4 }); await page.mouse.up();
    if (await camK() !== a) { cx = x; cy = y; break; }
  }
  if (!cx) throw new Error('perf-carte : aucun point de départ qui déplace la carte');
  await sleep(400);
  const out = {};
  for (const mode of ['glisser', 'molette']) {
    await page.evaluate(() => { window.__pc = []; window.__pcStop = false; let l = performance.now(); const go = t => { window.__pc.push(t - l); l = t; if (!window.__pcStop) requestAnimationFrame(go); }; requestAnimationFrame(go); });
    const t0 = Date.now();
    if (mode === 'glisser') {
      await page.mouse.move(cx, cy); await page.mouse.down();
      for (let k = 0; k < 100; k++) { const a = k / 100 * Math.PI * 4; await page.mouse.move(cx + Math.cos(a) * 150, cy + Math.sin(a) * 100); await sleep(16); }
      await page.mouse.up();
    } else {
      await page.mouse.move(cx, cy);
      for (let k = 0; k < 100; k++) { await page.mouse.wheel(0, k % 40 < 20 ? -60 : 60); await sleep(16); }
    }
    const dur = Date.now() - t0, fr_ = await page.evaluate(() => { window.__pcStop = true; return window.__pc.slice(1); });
    out[mode] = stats(fr_, dur); await sleep(400);
  }
  return out;
}
const ligne = (id, r) => `${id} : ` + ['glisser', 'molette'].map(m => `${m} ${r[m].ims} images/s, ${r[m].ms} ms/image, 95e centile ${r[m].p95} ms`).join(' ; ');
module.exports = { mesurer, ligne };

if (require.main === module) (async () => {
  const path = require('path'), { spawn } = require('child_process'), { chromium } = require('playwright');
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : ''; };
  const LIB = path.resolve(__dirname, '..'), ROOT = path.resolve(process.env.JEU || path.join(LIB, '..', 'osmrides_parks')), id = arg('site') || 'zeus', PORT = arg('port') || '8792';
  const srv = spawn(process.execPath, [path.join(LIB, 'editor/server.js')], { env: Object.assign({}, process.env, { PORT, T2Z_ROOT: ROOT }), stdio: ['ignore', 'pipe', 'inherit'] });
  let browser = null;
  try {
    await new Promise((ok, ko) => { let o = ''; const t = setTimeout(() => ko(new Error('serveur injoignable (port ' + PORT + ')')), 15000);
      srv.stdout.on('data', c => { o += c; if (/Éditeur OSMrides : http/.test(o)) { clearTimeout(t); ok(); } }); srv.once('exit', c => ko(new Error('serveur arrêté (code ' + c + ')'))); });
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
    await page.goto(`http://127.0.0.1:${PORT}/editor/?site=parc/asterix/${id}`);
    await page.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 90000 }); await sleep(1500);
    console.log(ligne(id, await mesurer(page)));
  } finally { if (browser) await browser.close(); srv.kill(); }
})().catch(e => { console.error(e.message || e); process.exit(1); });
