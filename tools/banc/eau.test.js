'use strict';
/* Couche aquatique (docs/ref/aquatique.md) : boucle, attente avant une descente occupée, jamais deux bateaux l'un sur l'autre ni deux dans une descente,
   vitesses (tapis, glissière, freinage par l'eau), gerbe, dessin des deux sortes de montée et des bouées. Mini-site fabriqué par eau.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], out = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  const ouvrir = async opt => { const f = ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), Object.assign({ water: { quai: false, range: false } }, opt)), page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
    await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(f) + '&mode=sandbox' + (process.env.MOTEUR ? '&moteur=' + encodeURIComponent(process.env.MOTEUR) : ''));
    await page.waitForFunction(() => window.G && typeof EAU !== 'undefined', null, { timeout: 15000 });
    await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; }); return page; };
  // simulation de `sec` secondes avec relevé des invariants
  const simule = sec => { const r = { chevauche: 0, deux: 0, attentes: 0, vLift: 0, vDrop: 0, gerbes: 0, tours: 0 };
    for (let i = 0; i < sec * 20; i++) { step(.05);
      for (const o of bateaux) { const c = secAt((o.s - EAU.len / 2 + L) % L);
        if (c && c.t === 'lift') r.vLift = Math.max(r.vLift, o.v); if (c && c.t === 'drop') r.vDrop = Math.max(r.vDrop, o.v); if (o.held >= 0 && o.v === 0) r.attentes++;
        for (const p of bateaux) if (p !== o && aval(o.s, p.s) < EAU.len - .05) r.chevauche++; }
      for (const d of DROPS) if (bateaux.filter(o => { const x = aval(d.hp, o.s); return x > .05 && x <= aval(d.hp, d.fin); }).length > 1) r.deux++;
      r.gerbes = Math.max(r.gerbes, GERBES.length); }
    r.tours = Math.min(...bateaux.map(o => o.tours)); return r; };
  try {
    browser = await pw.chromium.launch();
    const page = await ouvrir({ boats: 9 }), r = await page.evaluate(simule, 900);
    ok('tous les bateaux bouclent', r.tours >= 2, r);
    ok('jamais deux bateaux l\'un sur l\'autre', r.chevauche === 0, r);
    ok('jamais deux bateaux dans une descente et sa gerbe', r.deux === 0, r);
    ok('montée à la vitesse du tapis', r.vLift > 1.2 && r.vLift < 1.7, r);
    ok('la descente accélère le bateau', r.vDrop > 5, r);
    ok('gerbe à la réception', r.gerbes > 20, r);
    const h = await page.evaluate(() => { // bateau immobilisé dans la première gerbe : le suivant attend en haut, puis repart
      const d = DROPS[0], [a, b] = bateaux; bateaux.length = 2; a.s = (d.s1 + 4) % L; b.s = (d.hp - 6 + L) % L; b.v = 1.4; a.dwell = 1e9; a.served = b.served = true;
      for (let i = 0; i < 400; i++) step(.05); const retenu = { x: aval(b.s, d.hp), v: b.v, held: b.held };
      a.dwell = .01; for (let i = 0; i < 400; i++) step(.05); return { retenu, apres: aval(d.hp, b.s) }; });
    ok('descente occupée : le bateau attend en haut', h.retenu.held === 0 && h.retenu.v === 0 && h.retenu.x < .05, h);
    ok('descente libre : il repart', h.apres > 5 && h.apres < 200, h);
    await page.evaluate(() => { cam.s = 26; render(0); });
    const b = await ouvrir({ shape: 'bouee' }), rb = await b.evaluate(simule, 120);
    await b.evaluate(() => { cam.s = 26; render(0); });
    ok('bouées : mêmes règles', rb.chevauche === 0 && rb.deux === 0 && await b.evaluate(() => EAU.shape === 'bouee' && bateaux.some(o => o.ang !== 0)), rb);
    const caches = await b.evaluate(() => { let n = 0; for (let i = 0; i < 2000; i++) { step(.05); const it = []; for (const e of EXTENSIONS) if (e.nom === 'aquatique' && e.objets) e.objets(it, 0, () => true);
      for (const q of it) if (q.bateau) { const s = (q.bateau.s - EAU.len / 2 + L) % L; if (it.some(c => c.eau && s >= c.eau.s0 && s < c.eau.s1 && c.h >= q.h)) n++; } } return n; });
    ok('aucun bateau dessiné sous son canal', caches === 0, caches);
  } catch (e) { fails++; out.push('FAIL exception ' + String(e.message).split('\n')[0]); }
  if (browser) await browser.close();
  if (errors.length) { fails++; out.push('FAIL pageerror ' + errors.slice(0, 2).join(' | ')); }
  console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(fails ? 1 : 0);
})();
