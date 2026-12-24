'use strict';
/* Lifts des parcours d'eau (propriétaire 23/12 : « quand l'attraction est fermée les bateaux sont stockés sur les lifts, on doit donc pouvoir contrôler chaque lift manuellement ») :
   départ rangé et à l'arrêt, chaque lift commandé seul, bateaux serrés au pied d'un lift arrêté, rangement à la main, partie reprise. Mini-site fabriqué par eau.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], out = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-lifts-'));
  const ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  const pret = page => page.waitForFunction(() => window.G && window.t2zSave && typeof LIFTS !== 'undefined', null, { timeout: 15000 });
  const ouvrir = async opt => { const page = await browser.newPage({ viewport: { width: 800, height: 600 } }); page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
    await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), opt)) + '&mode=sandbox'); await pret(page);
    await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6;
      window.va = (s, f) => { let c = 0; for (let i = 0; i < s * 20; i++) { step(.05); if (f && f()) return -1; for (const o of bateaux) for (const p of bateaux) if (p !== o && aval(o.s, p.s) < EAU.len - .05) c++; } return c; }; window.surs = () => LIFTS.map((q, k) => surLift(k)); });
    return page; };
  try {
    browser = await pw.chromium.launch();
    const page = await ouvrir({ boats: 10 }), r = await page.evaluate(() => { const r = { n: bateaux.length, dep: surs(), cap: LIFTS.map((q, k) => capLift(k)) };
      const s0 = bateaux.map(o => o.s); r.chevauche = va(20); r.fixe = bateaux.every((o, i) => Math.abs(o.s - s0[i]) < .01); ui(); r.txt = $('bLift0').textContent + '/' + $('nLift0').textContent;
      act('liftEau', 0); r.chevauche += va(8); const s1 = bateaux.map(o => o.s); r.seul = [bateaux.filter((o, i) => i < r.dep[0] && Math.abs(o.s - s0[i]) > 1).length, bateaux.filter((o, i) => i >= r.dep[0] && Math.abs(s1[i] - s0[i]) > .01).length];
      act('liftEau', 1); act('tapisGare'); r.chevauche += va(600); r.tours = Math.min(...bateaux.map(o => o.tours));
      act('liftEau', 1); r.chevauche += va(120); r.pied = Math.max(...bateaux.filter(o => aval(o.s, LIFTS[1].s0) < 5).map(o => o.v)); // au pied du tapis, ou contre l'arrière du bateau engagé dessus quand le lift s'est arrêté (dépend de l'instant de l'arrêt)
        r.contact = Math.min(...bateaux.map(o => aval(o.s, LIFTS[1].s0)), ...bateaux.map(o => { if (aval(o.s, LIFTS[1].s0) > EAU.len + EAU.gap) return 9; return Math.min(...bateaux.filter(p => p !== o && dans(p.s, LIFTS[1].s0, LIFTS[1].s0 + EAU.len + EAU.gap)).map(p => aval(o.s, p.s) - EAU.len - EAU.gap)); }));
      return r; });
    ok('départ : tous les bateaux rangés sur les lifts', r.dep[0] + r.dep[1] === r.n && r.dep.every((n, k) => n <= r.cap[k]), r);
    ok('lifts à l\'arrêt : aucun bateau ne bouge', r.fixe && /^ARRÊT/.test(r.txt), r);
    ok('un lift en marche ne fait pas avancer l\'autre', r.seul[0] === r.dep[0] && r.seul[1] === 0, r);
    ok('les deux en marche : tous les bateaux bouclent', r.tours >= 1, r);
    ok('lift arrêté : le premier bateau bute à son pied', r.contact < .2 && r.pied < .1, r);
    // fermeture : le joueur range tout à la main 
    const g = await page.evaluate(() => { let c = 0; const haut = k => Math.min(...bateaux.filter(o => dans(o.s, LIFTS[k].s0 + .3, LIFTS[k].s1)).map(o => aval(o.s, LIFTS[k].s1)), 1e9);
      const regle = (k, m) => { if (G.lifts[k] !== m) act('liftEau', k); };
      regle(0, false); regle(1, true); c += va(300); // tous les bateaux se serrent au pied du lift 1, le lift 2 se vide
      const passes = () => bateaux.filter(o => dans(o.s, LIFTS[0].s1, LIFTS[1].s1 + 1)).length, reste = bateaux.length - capLift(0);
      const pied = k => bateaux.some(o => aval(o.s, LIFTS[k].s0) < .3 || dans(o.s, LIFTS[k].s0, LIFTS[k].s0 + EAU.len + EAU.gap - .3));
      for (let i = 0; i < 900 * 4; i++) { regle(0, pied(0) && (passes() < reste || haut(0) > .8)); regle(1, haut(1) > .8 && pied(1)); c += va(.25); } // le lift 1 en envoie `reste` au lift 2, puis se remplit
      LIFTS.forEach((q, k) => regle(k, false)); c += va(5); return { sur: surs(), c, v: Math.max(...bateaux.map(o => o.v)), n: bateaux.length, s: bateaux.map(o => +o.s.toFixed(1)), l: LIFTS.map(q => [q.s0, q.s1]), d: DROPS.map(d => [d.hp, d.fin]) }; });
    ok('rangement à la main : tous les bateaux sur les lifts, immobiles', g.sur[0] + g.sur[1] === g.n && g.v === 0, g);
    ok('jamais deux bateaux l\'un sur l\'autre', r.chevauche === 0 && g.c === 0, [r.chevauche, g.c]);
    const av = await page.evaluate(() => { act('liftEau', 1); va(1); t2zSave.save(); return JSON.stringify([G.lifts, bateaux.map(o => +o.s.toFixed(2))]); }); await page.reload(); await pret(page);
    const ap = await page.evaluate(() => JSON.stringify([G.lifts, bateaux.map(o => +o.s.toFixed(2))])); ok('partie reprise : lifts et bateaux retrouvés', av === ap, { av, ap });
    const h = await ouvrir({ boats: 28 }), t = await h.evaluate(() => { const s0 = bateaux.map(o => o.s), g = dansStation(), c = va(20), fixe = bateaux.slice(0, surs()[0] + surs()[1] + g).every((o, i) => Math.abs(o.s - s0[i]) < .01); act('liftEau', 0); act('liftEau', 1); act('tapisGare'); return { fixe, n: bateaux.length, sur: surs(), g, c: c + va(900), tours: Math.min(...bateaux.map(o => o.tours)) }; });
    ok('trop de bateaux pour les lifts : la gare, tapis arrêté, puis le pied des lifts ; ensuite tout tourne', t.g >= 3 && t.fixe && t.c === 0 && t.tours >= 1 && t.sur[0] + t.sur[1] < t.n, t);
    const b = await ouvrir({ shape: 'bouee' }); ok('bouées : départ réparti, lifts en marche', await b.evaluate(() => G.lifts.every(Boolean)));
    const q = await ouvrir({ water: { boat: { seats: 5, rows: [3, 2] } } }), p = await q.evaluate(() => { const x = [0, 1, 2, 3, 4].map(i => siegeLocal(i)[0]); return { x, sep: RANGS.sep, dedans: x.every(v => Math.abs(v) < EAU.len / 2 - .3) }; });
    ok('places par rangs : 2 derrière, séparation, 3 devant, serrés sans se chevaucher', p.dedans && p.sep.length === 1 && p.x[1] < p.sep[0] && p.x[2] > p.sep[0] && p.x.slice(1).every((v, i) => v - p.x[i] > .35 && v - p.x[i] < .75), p);
  } catch (e) { fails++; out.push('FAIL exception ' + String(e.message).split('\n')[0]); }
  if (browser) await browser.close();
  if (errors.length) { fails++; out.push('FAIL pageerror ' + errors.slice(0, 2).join(' | ')); }
  console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(fails ? 1 : 0);
})();
