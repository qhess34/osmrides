'use strict';
/* Gare en marche des parcours d'eau (docs/ref/aquatique.md) : places au bord du quai, montée et descente sans arrêt des bateaux, ni portillon ni départ au
   pupitre, arrêt d'urgence, évacuation, sauvegarde, aide. Mini-site fabriqué par eau.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
const GRAINE = +process.env.GRAINE || 84; // tirage fixe, l'un des plus lents à remplir le quai (97 s : l'ancien contrôle à 90 s échouait) ; GRAINE=<n> : un autre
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
      { const q = await page.evaluate(() => ({ n: SUPPORTS.length, haut: [...Array(N).keys()].some(i => TR[i].p.y > 2 && (secAt(i * DS) || {}).t !== 'station'), bas: SUPPORTS.filter(o => o.h < SUP_H).length })); ok(shape + ' : supports sous le canal en hauteur, aucun au sol', (!q.haut || q.n > 0) && !q.bas, q); }
      const r = await page.evaluate(n => { let al = n * 7919; Math.random = () => (al = (al * 16807) % 2147483647) / 2147483647; act('closeHelp'); act('speed', 0); G.wx.next = 1e6; act('open'); const r = {};
        const va = s => { for (let i = 0; i < s * 20; i++) { step(.05); for (const o of bateaux) if (dansGare(o) > 3) { r.max = Math.max(r.max || 0, o.v); } } };
        r.n = EAU.seats; const places = () => G.plat.filter(x => x && x.on).length; for (r.t = 0; r.t < 180 && places() < r.n; r.t++) va(1); r.places = places(); // arrivées au hasard : quai plein en 27 à 105 s sur 400 tirages
        r.max = 0; va(420); r.riders = G.stats.riders; r.disp = G.stats.disp;
        r.pupitre = $('bRes').closest('.ctl').style.display === 'none' && $('bGo').textContent === 'MONTÉE';
        act('auto'); va(20); const av = G.stats.riders, d0 = G.stats.disp; va(400); r.sansOrdre = [G.stats.riders - av, G.stats.disp - d0]; const av2 = G.stats.riders;
        for (let i = 0; i < 12000; i++) { step(.05); if (i % 10 === 0) { if (aDescendre()) act('gates'); if (aMonter() && G.plat.some(x => x && x.on)) act('depart'); } } r.ordres = G.stats.riders - av2; act('auto');
        const P = G.plat.map((x, i) => x && x.on ? placeQuai(i) : null).filter(Boolean); r.proche = Math.min(9, ...P.flatMap((p, i) => P.slice(i + 1).map(q => Math.hypot(p[0] - q[0], p[2] - q[2]))));
        act('estop'); va(5); const s = bateaux.map(o => o.s); const u = bateaux.map(o => dansGare(o) != null); va(3); r.stop = bateaux.every((o, i) => !u[i] || Math.abs(o.s - s[i]) < .01); act('estop');
        return r; }, GRAINE);
      const t = shape + ' : ';
      ok(t + 'les places au bord du quai se remplissent', r.places === r.n, r);
      ok(t + 'montée et descente, les voyageurs font le tour', r.riders >= r.n * 3 && r.disp >= 4, r);
      ok(t + 'en gare les bateaux avancent au ralenti', r.max > .3 && r.max <= .75, r);
      ok(t + 'pupitre : boutons Descente et Montée', r.pupitre, r);
      ok(t + 'manuel sans ordre : personne ne descend ni ne monte', r.sansOrdre[0] === 0 && r.sansOrdre[1] === 0, r);
      ok(t + 'manuel avec ordres : les voyageurs descendent et montent', r.ordres >= r.n * 2, r);
      ok(t + 'jamais deux visiteurs sur la même place', r.proche > .5, r);
      ok(t + 'arrêt d\'urgence : le convoyeur de gare s\'arrête', r.stop, r);
      // propriétaire 23/12 : vitesses au pupitre, montée vers un bateau vide éloigné, débit en direct, marcheur qui passe sous une allée relevée
      { const v = await page.evaluate(() => { const o = {}, a = G.vGare; act('vitesseEau', 'g:-'); o.gare = +(a - G.vGare).toFixed(3); act('vitesseEau', 'g:+'); const l = G.vLifts[0]; if (l) { act('vitesseEau', '0:+'); o.lift = +(G.vLifts[0] - l).toFixed(3); for (let i = 0; i < 99; i++) act('vitesseEau', '0:+'); o.max = G.vLifts[0]; G.vLifts[0] = l; }
        o.debit = debit(); o.moyen = debitMoyen(); G.auto = false; let e = null; for (let i = 0; i < 20000 && e == null; i++) { step(.05); if (aDescendre()) act('gates'); if (i % 20 || G.plat.filter(x => x && x.on).length < EAU.seats) continue;
          const b = aMonter(), u = b && dansGare(b); if (b && Math.abs(u - QUAI.sM) > 2.6) { act('depart'); e = u - QUAI.sM; for (let k = 0; k < 600 && G.mont.length; k++) step(.05); o.assis = b.seats.filter(x => x && x.on).length; o.dedans = dansGare(b) != null; } }
        o.ecart = e; G.auto = true; const P = [[0, -5], [0, 5]], w = (x0, z0, x, z, x1, z1) => passeDessous(P, 1, trajetA({ x, z, i: 1, pts: [[x0, 0, z0], [x1, 0, z1]] })); o.dessous = [w(-9, 0, 0, 0, 9, 0), w(0, -4, 0, 0, 0, 4), w(-9, 0, 0, 0, 0, 0)]; return o; });
        ok(t + 'vitesse de la gare et des lifts réglable au pupitre, bornée', v.gare === .05 && (v.lift === undefined || v.lift === .1 && v.max === 4), v);
        ok(t + 'débit en direct et moyen mesurés', v.debit > 0 && v.moyen > 0, v);
        ok(t + 'montée ordonnée : visiteurs envoyés vers un bateau vide éloigné, assis avant la sortie', v.ecart === null ? shape === 'bouee' : v.assis === r.n && v.dedans, v);
        ok(t + 'marcheur sous une allée relevée : pas redessiné dessus ; sur l\'allée : si', v.dessous.join() === 'true,false,false', v); }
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
