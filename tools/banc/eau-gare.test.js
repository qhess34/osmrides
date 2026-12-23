'use strict';
/* Gare des parcours d'eau (docs/ref/aquatique.md) : file -> places derrière les portillons, embarquement portillons ouverts seulement, départ refusé
   portillons ouverts, débarquement et sortie, personne sur une autre place, évacuation, arrêt d'urgence. Mini-site fabriqué par eau.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], out = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try {
    browser = await pw.chromium.launch();
    for (const shape of ['buche', 'bouee']) {
      const page = await browser.newPage({ viewport: { width: 800, height: 600 } }); page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
      await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), shape === 'bouee' ? { shape } : {})) + '&mode=sandbox');
      await page.waitForFunction(() => window.G && typeof QUAI !== 'undefined', null, { timeout: 15000 });
      const r = await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; act('open'); const va = s => { for (let i = 0; i < s * 20; i++) step(.05); };
        const r = {}; va(120); r.places = G.plat.filter(x => x && x.on).length; r.n = EAU.seats; r.gate0 = G.gate;
        const b = aQuai(); r.aBord0 = bateaux.reduce((n, o) => n + o.seats.filter(Boolean).length, 0); r.quai = !!b;
        act('gates'); va(1.2); act('depart'); r.refuse = !b.go && b.arrete; va(6); r.aBord = b.seats.filter(s => s && s.on).length;
        act('gates'); va(4); r.parti = !b.arrete; // automatique : part portillons fermés
        // tournées à la main : un opérateur ouvre et ferme à chaque bateau
        for (let i = 0; i < 6000; i++) { const q = aQuai(); if (q && !q.debarque) { if (!G.gatesOpen && !q.seats.some(Boolean) && G.plat.every(x => x && x.on)) act('gates'); else if (G.gatesOpen && q.seats.filter(s => s && s.on).length === EAU.seats) act('gates'); } step(.05); }
        r.riders = G.stats.riders; r.disp = G.stats.disp;
        const P = G.plat.map((x, i) => x && x.on ? placeQuai(i) : null).filter(Boolean); r.proche = Math.min(9, ...P.flatMap((p, i) => P.slice(i + 1).map(q => Math.hypot(p[0] - q[0], p[2] - q[2]))));
        act('estop'); const s0 = bateaux.filter(o => (secAt(o.s - EAU.len / 2) || {}).t === 'lift'); va(8); r.stop = bateaux.every(o => (secAt((o.s - EAU.len / 2 + L) % L) || {}).t !== 'lift' || o.v === 0); act('estop');
        act('evac'); va(1); r.evac = G.plat.filter(Boolean).length; cam.s = 22; cam.x = QUAI.at(0, 0)[0]; cam.z = QUAI.at(0, 0)[1]; render(0); ui(); return r; });
      const t = shape + ' : ';
      ok(t + 'les places derrière les portillons se remplissent', r.places === r.n && r.gate0 === 0 && r.aBord0 === 0 && r.quai, r);
      ok(t + 'départ refusé portillons ouverts', r.refuse, r);
      ok(t + 'embarquement portillons ouverts, puis départ', r.aBord === r.n && r.parti, r);
      ok(t + 'les voyageurs font le tour, débarquent et sont comptés', r.riders >= r.n * 3 && r.disp >= 4, r);
      ok(t + 'jamais deux visiteurs sur la même place', r.proche > .5, r);
      ok(t + 'arrêt d\'urgence : montées arrêtées', r.stop, r);
      ok(t + 'évacuation : le quai se vide', r.evac === 0, r);
      // sauvegarde : rechargement en plein embarquement, on retrouve bateaux, voyageurs et places, et l'embarquement se termine
      const avant = await page.evaluate(() => { for (let i = 0; i < 4000 && !(aQuai() && !aQuai().debarque && !aQuai().seats.some(Boolean)); i++) step(.05); if (!G.open) act('open');
        for (let i = 0; i < 1200; i++) step(.05); act('gates'); for (let i = 0; i < 18; i++) step(.05); const e = t2zSave.capture(); t2zSave.save();
        return { b: JSON.stringify(e.eau.b.map(a => [a[0], a[11].map(s => s && s[0])])), monte: G.walkers.filter(k => k.kind === 'board').length }; });
      await page.reload(); await page.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
      const apres = await page.evaluate(() => { const b = JSON.stringify(t2zSave.capture().eau.b.map(a => [a[0], a[11].map(s => s && s[0])])); act('speed', 0); for (let i = 0; i < 200; i++) step(.05);
        const q = aQuai(); return { b, assis: q ? q.seats.filter(s => s && s.on).length : -1, aide: document.querySelector('#mHelp p').textContent }; });
      ok(t + 'partie reprise : mêmes bateaux et voyageurs', avant.b === apres.b, { avant, apres });
      ok(t + 'les visiteurs qui montaient finissent de s\'asseoir', avant.monte > 0 && apres.assis === r.n, { avant, apres });
      ok(t + 'aide propre à l\'eau', /bateau/.test(apres.aide) && !/trains/.test(apres.aide), apres.aide);
      await page.close();
    }
  } catch (e) { fails++; out.push('FAIL exception ' + String(e.message).split('\n')[0]); }
  if (browser) await browser.close();
  if (errors.length) { fails++; out.push('FAIL pageerror ' + errors.slice(0, 2).join(' | ')); }
  console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(fails ? 1 : 0);
})();
