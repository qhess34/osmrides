#!/usr/bin/env node
'use strict';
/* Essai complet de la page du lieu sur TÉLÉPHONE ÉMULÉ (docs/ref/lieu-complet.md, étape 7) : un vrai téléphone n'est pas utilisé.
     NODE_PATH=$(npm root -g) node tools/lieu-telephone.js [--cible=fictif|asterix] [--parcs=<export de origin/main de osmrides_parks>] [--cpu=4] [--cycles=5] [--secondes=20]
   Chromium, 390 x 780, densité 2, tactile (événements tactiles du protocole : glisser et pincer), processeur ralenti (--cpu, défaut 4).
   --cible=fictif : lieu fictif de tools/lieu-fictif.js (40 attractions dont 3 jouables). --cible=asterix : le lieu des parcs (export de `git archive origin/main`, lu seulement, copié dans un dossier
   jetable avec les fichiers modèles de tools/jeu/ ; moteur de CE dépôt).
   Scénario : page du lieu (1re fois : partie neuve), glisser, pincer, rechargement avec reprise, ouvrir une attraction dans le cadre, jeu accéléré (--secondes de temps réel), nuit puis jour, orage,
   fermer le cadre, rechargement et reprise, puis N cycles ouvrir / fermer. Mesures : images/s et longues images (> 100 ms) par phase, mémoire (tas JavaScript de la page et du cadre après
   ramasse-miettes + estimation des canevas = largeur x hauteur x 4 octets), temps de premier affichage, fuite (tas après les cycles - tas avant). Une ligne par mesure. */
const fs = require('fs'), os = require('os'), path = require('path');
const { pw } = require('./banc/lib.js'), { fabriquer, varier } = require('./lieu-fictif.js');
const arg = (k, d) => { const a = process.argv.find(x => x === '--' + k || x.startsWith('--' + k + '=')); return a ? (a.includes('=') ? a.slice(k.length + 3) : '1') : d; };
const LIB = path.resolve(__dirname, '..'), JEU = path.join(LIB, 'tools', 'jeu'), sleep = ms => new Promise(r => setTimeout(r, ms));
const cible = arg('cible', 'fictif'), CPU = +arg('cpu', 4), CYCLES = +arg('cycles', 5), SEC = +arg('secondes', 20), Mo = v => v == null ? '?' : (v / 1048576).toFixed(1) + ' Mo';
const out = [], errs = [], dit = s => { out.push(s); console.log(s); };

function depot() { // dossier jetable : { d, lieu, ids (attractions), jouable (une attraction qui s'ouvre) }
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lieu-tel-'));
  if (cible === 'fictif') { const r = fabriquer(d, { n: 40 }); return { d, lieu: 'fictif', ids: r.ids, jouable: r.jouables[0], fictif: r }; }
  const src = path.resolve(arg('parcs', ''));
  if (!fs.existsSync(path.join(src, 'jeu.html'))) throw new Error('--parcs=<export de origin/main de osmrides_parks> manquant');
  const sk = ['docs', 'icons', '.claude', '.github'];
  fs.cpSync(src, d, { recursive: true, filter: s => !sk.includes(path.relative(src, s).split(path.sep)[0]) });
  for (const f of ['lieu.html', 'lieu.js', 'lieu-carte.js', 'lieu-sauve.js']) fs.copyFileSync(path.join(JEU, f), path.join(d, f));
  const ids = fs.readdirSync(path.join(d, 'lieux', 'parc', 'asterix')).filter(f => /\.game\.js$/.test(f)).map(f => f.replace('.game.js', '')).sort();
  return { d, lieu: 'asterix', ids, jouable: 'zeus' };
}
const tas = (p) => p.evaluate(async () => { if (window.gc) { gc(); await new Promise(r => setTimeout(r, 150)); gc(); } return performance.memory ? performance.memory.usedJSHeapSize : null; });
const canevasCadre = f => f.evaluate(() => [...document.querySelectorAll('canvas')].reduce((s, c) => s + c.width * c.height * 4, 0));
const canevasPage = p => p.evaluate(() => PAGE_LIEU.memoire().canevas);

async function images(page, geste) { // images du navigateur pendant un geste
  await page.evaluate(() => { window.__pc = []; window.__pcStop = false; let l = performance.now(); const go = t => { window.__pc.push(t - l); l = t; if (!window.__pcStop) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const t0 = Date.now(); await geste(); const dur = Date.now() - t0;
  const a = (await page.evaluate(() => { window.__pcStop = true; return window.__pc.slice(1); })), b = a.slice().sort((x, y) => x - y);
  return { ims: +(a.length / dur * 1000).toFixed(1), p95: +(b[Math.floor(b.length * .95)] || 0).toFixed(0), max: +(b[b.length - 1] || 0).toFixed(0), longues: a.filter(x => x > 100).length, n: a.length };
}
const ligne = (nom, r) => dit(nom.padEnd(40) + r.ims + ' images/s, 95e centile ' + r.p95 + ' ms, pire ' + r.max + ' ms, images > 100 ms : ' + r.longues + ' / ' + r.n);

(async () => {
  const D = depot(), MOT = '&moteur=' + path.relative(D.d, path.join(LIB, 'engine')).split(path.sep).join('/') + '/';
  const URL = 'file://' + path.join(D.d, 'lieu.html') + '?type=parc&lieu=' + D.lieu + MOT;
  const browser = await pw.chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
    page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error' && !/\.(data|game)\.js/.test((m.location() || {}).url || '')) errs.push('console : ' + m.text().slice(0, 100) + ' ' + String((m.location() || {}).url || '').split('/').slice(-3).join('/')); });
    const cdp = await ctx.newCDPSession(page); if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    if (!arg('sansobs', '')) await page.addInitScript(() => { window.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] }); } catch (e) { } });
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
    const attendre = (f, a, ms) => page.waitForFunction(f, a, { timeout: ms || 60000 });
    const charger = async (q) => { await page.goto(URL + (q || '')); await attendre(() => window.PAGE_LIEU && PAGE_LIEU.stats.premier); };
    const cadre = () => page.frames().find(f => /dans=lieu/.test(f.url()));
    dit('ESSAI SUR TÉLÉPHONE ÉMULÉ (pas un vrai téléphone) : Chromium 390 x 780, densité 2, tactile, processeur × ' + CPU + ' ; cible : ' + (cible === 'fictif' ? 'lieu fictif, ' + D.ids.length + ' attractions' : 'Parc Astérix (' + D.ids.join(', ') + ')'));

    // 1. première ouverture : partie neuve
    await page.evaluate(() => { try { localStorage.clear(); } catch (e) { } });
    await charger('&reprise=non'); const premier = await page.evaluate(() => PAGE_LIEU.stats.premier);
    dit('premier affichage : ' + premier + ' ms après le début du chargement');
    if (cible === 'fictif') { await attendre(n => Object.values(PAGE_LIEU.GL.el).every(e => e.p), 0, 120000); await page.evaluate(varier, D.fictif.ids); }
    else await attendre(() => Object.values(PAGE_LIEU.GL.el).every(e => e.p), 0, 120000).catch(() => dit('(fiches du régime estimé non toutes lues en 60 s)'));
    await sleep(800);
    const box = await page.locator('#carte').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    // 2. glisser puis pincer (événements tactiles)
    const c0 = await page.evaluate(() => ({ x: PAGE_LIEU.cam.x, y: PAGE_LIEU.cam.y, s: PAGE_LIEU.cam.s }));
    ligne('glisser (un doigt, niveau lieu)', await images(page, async () => { await touch('touchStart', [[cx, cy]]); for (let k = 1; k <= 60; k++) { await touch('touchMove', [[cx + k * 2.5, cy + Math.sin(k / 8) * 60]]); await sleep(16); } await touch('touchEnd', []); }));
    const c1 = await page.evaluate(() => ({ x: PAGE_LIEU.cam.x, y: PAGE_LIEU.cam.y, s: PAGE_LIEU.cam.s }));
    dit('  la vue a bougé : ' + (Math.hypot(c1.x - c0.x, c1.y - c0.y) > 1 ? 'oui' : 'NON'));
    ligne('pincer (deux doigts, écarter)', await images(page, async () => { await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]); for (let k = 1; k <= 50; k++) { await touch('touchMove', [[cx - 30 - k * 2, cy], [cx + 30 + k * 2, cy]]); await sleep(16); } await touch('touchEnd', []); }));
    const c2 = await page.evaluate(() => PAGE_LIEU.cam.s); dit('  échelle : ' + c1.s.toFixed(3) + ' -> ' + c2.toFixed(3) + ' px/m (niveau ' + await page.evaluate(() => PAGE_LIEU.niveau()) + ')');
    ligne('glisser au niveau quartier', await images(page, async () => { await touch('touchStart', [[cx, cy]]); for (let k = 1; k <= 60; k++) { await touch('touchMove', [[cx - k * 2.5, cy + k]]); await sleep(16); } await touch('touchEnd', []); }));
    ligne('pincer (rapprocher)', await images(page, async () => { await touch('touchStart', [[cx - 90, cy], [cx + 90, cy]]); for (let k = 1; k <= 50; k++) { await touch('touchMove', [[cx - 90 + k * 2, cy], [cx + 90 - k * 2, cy]]); await sleep(16); } await touch('touchEnd', []); }));
    await page.evaluate(() => PAGE_LIEU.sauver()); const tasPage0 = await tas(page);
    dit('mémoire page du lieu : tas ' + Mo(tasPage0) + ' + canevas ' + Mo(await canevasPage(page)));

    // 3. rechargement avec bandeau : reprendre
    await page.goto(URL); await attendre(() => window.PAGE_LIEU); await sleep(500);
    const bandeau = await page.evaluate(() => PAGE_LIEU.attend());
    dit('rechargement : bandeau « Partie enregistrée » ' + (bandeau ? 'affiché' : 'ABSENT'));
    if (bandeau) { const b = page.locator('button', { hasText: 'Reprendre' }).first(); await b.tap(); await sleep(400); }
    dit('  reprise : ' + await page.evaluate(() => 'jour ' + PAGE_LIEU.GL.day + ', heure ' + PAGE_LIEU.GL.time.toFixed(1) + ' min depuis minuit' + ', argent ' + Math.round(PAGE_LIEU.GL.money)));
    // 4. ouvrir une attraction : toucher
    await page.evaluate(id => PAGE_LIEU.vue({ sur: id, s: .5 }), D.jouable); await sleep(700);
    const [px, py] = await page.evaluate(id => PAGE_LIEU.ecran(id), D.jouable);
    const t0 = Date.now(); await page.touchscreen.tap(px, py);
    await attendre(() => document.getElementById('cadre').dataset.pret === '1', 0, 90000);
    const dOuv = Date.now() - t0; let fr = cadre(); await fr.waitForFunction(() => window.G, null, { timeout: 30000 });
    dit('ouverture de « ' + D.jouable + ' » au toucher : jeu prêt dans le cadre en ' + dOuv + ' ms');
    // 5. jouer, vitesse accélérée
    await fr.evaluate(() => { try { act('closeHelp'); } catch (e) { } if (!G.open) act('open'); act('speed', 8); });
    const g0 = await fr.evaluate(() => G.time), r0 = await page.evaluate(() => PAGE_LIEU.GL.stats.riders || 0);
    const jeu = await images(page, async () => { await sleep(SEC * 1000); });
    ligne('jeu accéléré (vitesse × 8, ' + SEC + ' s réelles)', jeu);
    const g1 = await fr.evaluate(() => G.time); dit('  temps de jeu écoulé : ' + ((g1 - g0)).toFixed(1) + ' min de jeu (≈ ' + (((g1 - g0) * 60 * 1)).toFixed(0) + ' s) ; visiteurs en file : ' + await fr.evaluate(() => G.queue.length) + ' ; trains : ' + await fr.evaluate(() => (window.trains || []).length));
    const lt = await fr.evaluate(() => window.__lt || []); dit('  longues tâches (> 50 ms) dans le cadre : ' + lt.length + ', plus longue ' + Math.max(0, ...lt) + ' ms');
    // « nuit » et « jour » : le moteur n'a pas de rendu de nuit ; la fin de journée (fermeture du parc, jour suivant, retour à l'ouverture) en tient lieu
    const hh = await page.evaluate(() => PAGE_LIEU.GL.horaires || null), fin = hh ? hh[1] : 1140, ouv = hh ? hh[0] : 600, jour0 = await page.evaluate(() => PAGE_LIEU.GL.day);
    await page.evaluate(t => { PAGE_LIEU.GL.time = t - .02; }, fin); await sleep(2500);
    const apres = await page.evaluate(() => ({ d: PAGE_LIEU.GL.day, t: PAGE_LIEU.GL.time })), tcadre = await fr.evaluate(() => G.time);
    dit('fin de journée : jour ' + jour0 + ' -> ' + apres.d + ', heure de la page ' + apres.t.toFixed(1) + ' min (ouverture ' + ouv + '), heure du cadre ' + (+tcadre).toFixed(1) + ' : ' + (apres.d === jour0 + 1 && Math.abs(tcadre - apres.t) < 8 ? 'cadre aligné' : 'ÉCART'));
    ligne('jeu à vitesse 1 (6 s)', await (async () => { await fr.evaluate(() => act('speed', 1)); return images(page, async () => { await sleep(6000); }); })());
    await page.evaluate(() => { const w = PAGE_LIEU.GL.wx; w.type = 'storm'; w.t = 60; w.next = 1e6; }); const orage = await images(page, async () => { await sleep(6000); });
    ligne('orage (6 s)', orage); dit('  météo du cadre : ' + await fr.evaluate(() => G.wx && G.wx.type));
    const tasCadre = await fr.evaluate(async () => { if (window.gc) { gc(); await new Promise(r => setTimeout(r, 150)); gc(); } return performance.memory ? performance.memory.usedJSHeapSize : null; });
    const canC = await canevasCadre(fr); dit('mémoire pendant le jeu : tas (partagé page + cadre, même processus) ' + Mo(tasCadre) + ' ; canevas du cadre ' + Mo(canC) + ' + page ' + Mo(await canevasPage(page)) + ' = ' + Mo((tasCadre || 0) + canC + await canevasPage(page)) + ' (limite 100 Mo)');
    // 6. fermer, recharger, reprise
    await fr.click('#bRetourLieu').catch(async () => { await page.evaluate(() => PAGE_LIEU.fermer()); });
    await attendre(() => !document.querySelector('#cadre iframe'), 0, 10000);
    const ap = await page.evaluate(() => ({ t: PAGE_LIEU.GL.time, m: Math.round(PAGE_LIEU.GL.money), d: PAGE_LIEU.GL.day })); await page.evaluate(() => PAGE_LIEU.sauver());
    if (!arg('sansreload', '')) { await page.goto(URL); await attendre(() => window.PAGE_LIEU); await sleep(500); }
    if (await page.evaluate(() => PAGE_LIEU.attend())) await page.locator('button', { hasText: 'Reprendre' }).first().tap(); await sleep(500);
    const ar = await page.evaluate(() => ({ t: PAGE_LIEU.GL.time, m: Math.round(PAGE_LIEU.GL.money), d: PAGE_LIEU.GL.day }));
    dit('rechargement après fermeture : jour ' + ar.d + ' (avant ' + ap.d + '), argent ' + ar.m + ' (avant ' + ap.m + '), heure +' + (ar.t - ap.t).toFixed(2) + ' h : ' + (ar.d === ap.d && Math.abs(ar.m - ap.m) < 100 && ar.t - ap.t < 5 ? 'reprise fidèle (écarts = temps écoulé pendant le rechargement)' : 'ÉCART'));
    // 7. cycles ouvrir / fermer, fuite
    await page.evaluate(id => PAGE_LIEU.vue({ sur: id, s: .5 }), D.jouable); await sleep(500);
    const base = await tas(page); const pts = [];
    for (let k = 0; k < CYCLES; k++) {
      const [x, y] = await page.evaluate(id => PAGE_LIEU.ecran(id), D.jouable); await page.touchscreen.tap(x, y);
      await attendre(() => document.getElementById('cadre').dataset.pret === '1', 0, 90000); await sleep(2500); /* pas de waitForFunction dans le cadre : Playwright y laisse des objets qui gonflent le tas de 0,4 Mo par cycle (faux positif mesuré) */
      await page.evaluate(() => PAGE_LIEU.fermer()); await attendre(() => !document.querySelector('#cadre iframe'), 0, 10000); await sleep(300);
      pts.push(await tas(page)); if (arg('diag', '')) dit('  diag : noeuds ' + await page.evaluate(() => document.getElementsByTagName('*').length) + ', GL ' + await page.evaluate(() => JSON.stringify(PAGE_LIEU.GL).length) + ', sauvegarde ' + await page.evaluate(() => PAGE_LIEU.photo().length));
    }
    dit('cycles ouvrir / fermer : tas de la page ' + Mo(base) + ' avant, puis ' + pts.map(Mo).join(', ') + ' ; différence ' + ((pts[pts.length - 1] - base) / 1048576).toFixed(1) + ' Mo (limite visée ± 5 Mo)');
    if (arg('gc', '')) { for (let k = 0; k < 6; k++) { await sleep(1500); dit('  après ramasse-miettes répétés : ' + Mo(await tas(page))); } }
    dit('cadres restants : ' + await page.evaluate(() => document.querySelectorAll('#cadre iframe').length) + ' ; longues tâches de la page (> 50 ms) : ' + (await page.evaluate(() => window.__lt)).length);
    dit(errs.length ? 'ERREURS : ' + errs.slice(0, 4).join(' | ') : 'aucune erreur de page ni de console');
  } finally { await browser.close(); fs.rmSync(D.d, { recursive: true, force: true }); }
})().catch(e => { console.error(e.message || e); process.exit(1); });
