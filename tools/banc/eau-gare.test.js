'use strict';
/* Gare en marche des parcours d'eau (docs/ref/aquatique.md) : places au bord du quai, montée et descente sans arrêt des bateaux, ni portillon ni départ au
   pupitre, arrêt d'urgence, évacuation, sauvegarde, aide. Mini-site fabriqué par eau.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], out = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try {
    browser = await pw.chromium.launch();
    for (const shape of ['buche', 'bouee']) {
      const page = await browser.newPage({ viewport: { width: 800, height: 600 } }); page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
      const pret = () => page.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
      await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), Object.assign({ water: { range: false } }, shape === 'bouee' ? { shape } : {}))) + '&mode=sandbox');
      await pret();
      { const c = await page.evaluate(() => { const i = Math.floor(N * .6), q = TR[i].p, car = (x, z) => [[x - 3, z - 3], [x + 3, z - 3], [x + 3, z + 3], [x - 3, z + 3], [x - 3, z - 3]]; const bas = [...Array(N).keys()].find(i => nivEau(i * DS) <= 0), b = TR[bas].p;
        return { sur: vrai('couvreVoie', car(b.x, b.z)), loin: vrai('couvreVoie', car(9e3, 9e3)) }; }); ok(shape + ' : bâtiment au-dessus du parcours reconnu (toit effacé au zoom), pas un bâtiment éloigné', c.sur === true && !c.loin, c); }
      const r = await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; act('open'); const r = {};
        const va = s => { for (let i = 0; i < s * 20; i++) { step(.05); for (const o of bateaux) if (dansGare(o) > 3) { r.max = Math.max(r.max || 0, o.v); } } };
        va(90); r.places = G.plat.filter(x => x && x.on).length; r.n = EAU.seats; r.max = 0; va(420); r.riders = G.stats.riders; r.disp = G.stats.disp;
        r.pupitre = $('bRes').closest('.ctl').style.display === 'none' && $('bGo').textContent === 'MONTÉE';
        act('auto'); va(20); const av = G.stats.riders, d0 = G.stats.disp; va(400); r.sansOrdre = [G.stats.riders - av, G.stats.disp - d0]; const av2 = G.stats.riders;
        for (let i = 0; i < 12000; i++) { step(.05); if (i % 10 === 0) { if (aDescendre()) act('gates'); if (aMonter() && G.plat.some(x => x && x.on)) act('depart'); } } r.ordres = G.stats.riders - av2; act('auto');
        const P = G.plat.map((x, i) => x && x.on ? placeQuai(i) : null).filter(Boolean); r.proche = Math.min(9, ...P.flatMap((p, i) => P.slice(i + 1).map(q => Math.hypot(p[0] - q[0], p[2] - q[2]))));
        act('estop'); va(5); const s = bateaux.map(o => o.s); const u = bateaux.map(o => dansGare(o) != null); va(3); r.stop = bateaux.every((o, i) => !u[i] || Math.abs(o.s - s[i]) < .01); act('estop');
        return r; });
      const t = shape + ' : ';
      ok(t + 'les places au bord du quai se remplissent', r.places === r.n, r);
      ok(t + 'montée et descente, les voyageurs font le tour', r.riders >= r.n * 3 && r.disp >= 4, r);
      ok(t + 'en gare les bateaux avancent au ralenti', r.max > .3 && r.max <= .75, r);
      ok(t + 'pupitre : boutons Descente et Montée', r.pupitre, r);
      ok(t + 'manuel sans ordre : personne ne descend ni ne monte', r.sansOrdre[0] === 0 && r.sansOrdre[1] === 0, r);
      ok(t + 'manuel avec ordres : les voyageurs descendent et montent', r.ordres >= r.n * 2, r);
      ok(t + 'jamais deux visiteurs sur la même place', r.proche > .5, r);
      ok(t + 'arrêt d\'urgence : le convoyeur de gare s\'arrête', r.stop, r);
      // rechargement pendant une montée : bateaux et voyageurs retrouvés, la montée se termine
      const avant = await page.evaluate(() => { for (let i = 0; i < 8000 && !G.mont.length; i++) step(.05); t2zSave.save();
        return { mont: G.mont.length, bat: G.mont[0] && G.mont[0].bat, b: JSON.stringify(t2zSave.capture().eau.b.map(a => [a[0], a[10].map(x => x && x[0])])) }; });
      await page.reload(); await pret();
      const apres = await page.evaluate(k => { const b = JSON.stringify(t2zSave.capture().eau.b.map(a => [a[0], a[10].map(x => x && x[0])])); act('speed', 0); for (let i = 0; i < 80; i++) step(.05);
        return { b, mont: G.mont.length, assis: bateaux[k].seats.filter(s => s && s.on).length, aide: document.querySelector('#mHelp p').textContent }; }, avant.bat);
      ok(t + 'partie reprise : mêmes bateaux et voyageurs', avant.b === apres.b, { avant, apres });
      ok(t + 'la montée interrompue se termine', avant.mont > 0 && apres.mont === 0 && apres.assis >= avant.mont, { avant, apres });
      ok(t + 'aide propre à l\'eau', /bateau/.test(apres.aide) && !/trains|portillon/.test(apres.aide), apres.aide);
      const ev = await page.evaluate(() => { if (!G.open) act('open'); for (let i = 0; i < 1200; i++) step(.05); act('evac'); for (let i = 0; i < 20; i++) step(.05); cam.s = 22; render(0); ui(); return G.plat.filter(Boolean).length; });
      ok(t + 'évacuation : le quai se vide', ev === 0, ev);
      await page.close();
    }
  } catch (e) { fails++; out.push('FAIL exception ' + String(e.message).split('\n')[0]); }
  if (browser) await browser.close();
  if (errors.length) { fails++; out.push('FAIL pageerror ' + errors.slice(0, 2).join(' | ')); }
  console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(fails ? 1 : 0);
})();
