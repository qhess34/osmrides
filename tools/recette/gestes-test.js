#!/usr/bin/env node
'use strict';
/* Gestes de carte sur les VRAIES données OSM figées (docs/ref/recette.md) : node tools/recette/gestes-test.js [--rapide] [--attractions=vol-d-icare] [--port=8794]
   Attraction créée comme l'écran « Jeu » de l'éditeur, puis jeu.html seul (file://, moteur de CE dépôt), simulation à l'arrêt (vitesse 0, météo figée) :
     - ordinateur (1280 x 800, souris) : glisser (60 déplacements), molette (40 crans) ;
     - téléphone émulé (390 x 780, densité 2, tactile, événements tactiles du protocole) : glisser d'un doigt, pincer à deux doigts.
   Pour chaque geste : images/s du navigateur pendant le geste (seuil SEUIL_IMS, défaut 30 en Chromium à dessin logiciel ; 8 sur téléphone émulé à densité 2 : 10 à 15 images/s mesurées le 17/12 en dessin logiciel, seuil de régression grossière ESTIMÉ, SEUIL_IMS_TEL), la vue a bougé,
   NETTETÉ : image de la carte après le geste = image d'un redessin frais (couches figées invalidées, FIGE_GEN), écart moyen par pixel < 2 / 255 ; aucune erreur de page ;
   mémoire : tas JavaScript après ramasse-miettes, 3 cycles de gestes, croissance < 8 Mo (fuite). Une ligne par vérification, puis PASS / FAIL (n). Journal : RECETTE_JSON=<fichier>. */
const fs = require('fs'), path = require('path'), R = require('./lib.js');
const argv = process.argv.slice(2), opt = k => (argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const PORT = +opt('port') || 8794, CHOIX = (opt('attractions') || 'vol-d-icare').split(','), SEUIL = +process.env.SEUIL_IMS || 30, SEUIL_TEL = +process.env.SEUIL_IMS_TEL || 8;
const res = [], sleep = R.sleep;
const note = (nom, c, info) => { res.push({ nom, etat: c ? 'ok' : 'FAIL', info }); console.log((c ? 'ok    ' : 'FAIL  ') + nom + (info !== undefined ? '  — ' + info : '')); return c; };
async function images(page, geste) {
  await page.evaluate(() => { window.__pc = []; window.__pcStop = false; let l = performance.now(); const go = t => { window.__pc.push(t - l); l = t; if (!window.__pcStop) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const t0 = Date.now(); await geste(); const dur = Date.now() - t0, a = await page.evaluate(() => { window.__pcStop = true; return window.__pc.slice(1); }), b = a.slice().sort((x, y) => x - y);
  return { ims: +(a.length / dur * 1000).toFixed(1), p95: Math.round(b[Math.floor(b.length * .95)] || 0) };
}
const cam = p => p.evaluate(() => { const c = eval('cam'); return { x: c.x, z: c.z, s: c.s }; });
async function nettete(p) { // écart moyen (0-255) entre l'image après le geste et un redessin frais
  await sleep(400); const box = await p.locator('#view').boundingBox(), clip = { x: box.x, y: box.y, width: Math.min(box.width, 800), height: Math.min(box.height, 600) };
  const a = await p.screenshot({ clip }); await p.evaluate(() => { eval('FIGE_GEN++'); }); await sleep(400); const b = await p.screenshot({ clip });
  return p.evaluate(async ([a, b]) => { const im = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const A = await im(a), B = await im(b); let s = 0; for (let i = 0; i < A.length; i += 4) s += (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3; return s / (A.length / 4); }, [a.toString('base64'), b.toString('base64')]);
}
const tas = async (cdp) => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576; };
(async () => {
  const T0 = Date.now(); let d, b;
  try {
    // une seule attraction : son état « ancien », au même endroit, serait dessiné par-dessus comme attraction voisine (depuis la 0.27.0)
    d = await R.depot(R.ATTR.filter(a => CHOIX.includes(a.id)).map(a => Object.assign({}, a, { ancien: null })), PORT); await d.srv.arreter(); // le jeu seul : plus besoin du serveur
    b = await R.pw.chromium.launch();
    const mo = path.relative(d.dir, path.join(R.LIB, 'engine')).split(path.sep).join('/') + '/';
    for (const c of d.crees.filter(c => !/-ancien$/.test(c.el))) {
      const url = 'file://' + path.join(d.dir, 'jeu.html') + '?type=' + R.LIEU[0] + '&lieu=' + R.LIEU[1] + '&el=' + c.el + '&mode=sandbox&moteur=' + mo;
      for (const tel of argv.includes('--rapide') ? [false] : [false, true]) { // --rapide : ordinateur seulement
        const ctx = await b.newContext(tel ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
        const p = await ctx.newPage(), errs = [], cdp = await ctx.newCDPSession(p), nom = c.el + (tel ? ' téléphone' : ' ordinateur'); p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
        await p.goto(url); await p.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 30000 });
        await p.evaluate(() => { try { act('closeHelp'); } catch (e) { } act('speed', 0); G.wx.next = 1e6; }); await sleep(800);
        const box = await p.locator('#view').boundingBox(), cx = box.x + Math.min(box.width, 800) / 2, cy = box.y + Math.min(box.height, 600) / 2, S = tel ? SEUIL_TEL : SEUIL;
        const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
        const gestes = tel ? {
          'glisser (un doigt)': async () => { await touch('touchStart', [[cx, cy]]); for (let k = 1; k <= 60; k++) { await touch('touchMove', [[cx + k * 2, cy + Math.sin(k / 8) * 40]]); await sleep(16); } await touch('touchEnd', []); },
          'pincer (deux doigts)': async () => { await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]); for (let k = 1; k <= 40; k++) { await touch('touchMove', [[cx - 30 - k * 2, cy], [cx + 30 + k * 2, cy]]); await sleep(16); } await touch('touchEnd', []); } }
          : { 'glisser (souris)': async () => { await p.mouse.move(cx, cy); await p.mouse.down(); for (let k = 1; k <= 60; k++) { await p.mouse.move(cx + k * 4, cy + Math.sin(k / 8) * 60); await sleep(16); } await p.mouse.up(); },
            'molette': async () => { await p.mouse.move(cx, cy); for (let k = 0; k < 30; k++) { await p.mouse.wheel(0, -60); await sleep(25); } } };
        const h0 = await tas(cdp);
        for (const [g, f] of Object.entries(gestes)) {
          const c0 = await cam(p), r = await images(p, f), c1 = await cam(p);
          note(`${nom} ${g} : la vue a bougé`, Math.hypot(c1.x - c0.x, c1.z - c0.z) > .5 || Math.abs(c1.s - c0.s) > 1e-3, JSON.stringify([c0, c1].map(q => [+q.x.toFixed(1), +q.z.toFixed(1), +q.s.toFixed(2)])));
          note(`${nom} ${g} : ≥ ${S} images/s`, r.ims >= S, r.ims + ' images/s, 95e centile ' + r.p95 + ' ms');
          const n = await nettete(p); note(`${nom} ${g} : net après le geste (comme un redessin frais)`, n < 2, 'écart moyen ' + n.toFixed(2) + ' / 255');
        }
        for (let k = 0; k < 3; k++) for (const f of Object.values(gestes)) await f();
        const h1 = await tas(cdp); note(`${nom} : pas de fuite mémoire (3 cycles de gestes)`, h1 - h0 < 8, 'tas ' + h0.toFixed(1) + ' → ' + h1.toFixed(1) + ' Mo');
        note(`${nom} : aucune erreur de page`, !errs.length, errs.slice(0, 2).join(' | ') || undefined);
        await ctx.close();
      }
    }
  } catch (e) { note('exception : ' + String(e && e.message || e).split('\n')[0], false); }
  finally { if (b) await b.close(); if (d) await d.arreter(); }
  const n = res.filter(r => r.etat === 'FAIL').length;
  if (process.env.RECETTE_JSON) fs.writeFileSync(process.env.RECETTE_JSON, JSON.stringify({ duree: (Date.now() - T0) / 1000, verifs: res }, null, 1));
  console.log(n ? 'FAIL (' + n + ')' : 'PASS'); process.exit(n ? 1 : 0);
})();
