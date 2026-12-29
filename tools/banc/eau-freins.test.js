'use strict';
/* Gare à l'arrêt et lignes de frein des parcours d'eau (docs/ref/aquatique.md ; propriétaire, 24/12, La Revanche des Pirates) : portillons, départ refusé portillons ouverts, plusieurs bateaux par ligne de frein,
   cantons jamais dépassés, attente avant chaque descente, frein serré et lâcher au pupitre, arrêt d'urgence, sauvegarde, places de front, tunnel. Mini-site fabriqué par eau.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try {
    browser = await pw.chromium.launch(); const page = await browser.newPage({ viewport: { width: 1000, height: 700 } }); page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
    const site = ecrireEau(path.join(tmp, 's'), { freins: true, water: { boats: 6, station: 'arret', boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } } });
    const pret = () => page.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
    await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(site) + '&mode=sandbox'); await pret();
    const r = await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; act('open'); G.crowd = 60; const r = { cap: FREINS.map(f => f.cap), adm: FREINS.map(f => f.adm), serres: 0, canton: 0, choc: 0, porte: 0, descente: 0 };
      const avant = bateaux.map(o => o.s); r.places = new Set(Array.from({ length: 12 }, (_, i) => siegeLocal(i).map(v => v.toFixed(2)).join())).size; r.rangs = new Set(Array.from({ length: 12 }, (_, i) => siegeLocal(i)[0].toFixed(2))).size;
      window.va = s => { for (let i = 0; i < s * 20; i++) { bateaux.forEach((o, k) => avant[k] = o.s); step(.05); FREINS.forEach((f, k) => { r.serres = Math.max(r.serres, surFrein(k)); if (dansCanton(k) > f.adm) r.canton++; });
        bateaux.forEach((o, k) => { for (const b of bateaux) if (b !== o && aval(o.s, b.s) < EAU.len - .05) r.choc++;
          if (o.s !== avant[k] && aval(avant[k], ARRET) < .02 && (G.portes || G.porteA > .05)) r.porte++; // parti portillons ouverts
          for (const d of DROPS) if ((aval(avant[k], d.hp) < .5 || aval(avant[k], d.hp) > L - .02) && aval(o.s, d.hp) > L / 2 && aval(o.s, d.hp) < L - .02 && bateaux.some(b => b !== o && aval(d.hp, b.s) < aval(d.hp, d.fin) - .5 && aval(d.hp, b.s) > .1)) r.descente++; }); } };
      va(900); r.riders = G.stats.riders; r.disp = G.stats.disp; r.tours = Math.min(...bateaux.map(o => o.tours)); r.debit = hooksDebit(); return r; function hooksDebit() { return EAU.seats * 3600 / cyclePossible(); } });
    const ent = await page.evaluate(() => { const w = SITE.water, l = [typeGare(), ...FREINS.map((f, k) => typeFrein(k))]; w.stationBelt = 'tapis'; w.brakes = { 0: 'garnitures' }; const c = [typeGare(), typeFrein(0), typeFrein(1)]; delete w.stationBelt; delete w.brakes; return { l, c }; });
    ok('grandes barques (river_rafting) : roues de friction en gare et sur les freins, réglage du jeu prioritaire', ent.l.length === 3 && ent.l.every(t => t === 'roues') && ent.c.join() === 'tapis,garnitures,roues', ent);
    ok('12 places en 3 rangées de 4 de front', r.places === 12 && r.rangs === 3, r); ok('plusieurs bateaux sur une même ligne de frein, jamais plus que sa place', r.serres >= 2 && r.serres <= Math.max(...r.cap), r);
    ok('cantons : jamais plus de bateaux que le nombre admis', r.canton === 0, r); ok('un bateau attend avant chaque descente tant que celui de devant n\'est pas assez loin', r.descente === 0, r);
    ok('aucun chevauchement', r.choc === 0, r); ok('aucun départ portillons ouverts', r.porte === 0, r); ok('automatique : les voyageurs font le tour, tous les bateaux bouclent', r.riders >= 60 && r.disp >= 6 && r.tours >= 1 && r.debit > 100, r);
    const m = await page.evaluate(() => { const r = {}; act('auto'); for (let i = 0; i < 400 && refusPortillons(); i++) va(1); r.pret = refusPortillons(); const o = aQuai(), s = o.s; va(30); r.seul = o.s === s && !G.portes; act('gates'); r.ouv = G.portes; va(1); act('depart'); r.refus = !o.served;
      va(12); r.monte = o.seats.filter(Boolean).length; act('gates'); va(1); r.ferme = !G.portes; for (let i = 0; i < 300 && refusDepart(); i++) va(1); act('depart'); va(6); r.parti = aval(s, o.s) > 1; act('auto'); return r; });
    ok('manuel : rien sans ordre, portillons, départ refusé portillons ouverts, puis départ', !m.pret && m.seul && m.ouv && m.refus && m.monte > 0 && m.ferme && m.parti, m);
    const f = await page.evaluate(() => { const r = {}; act('freinEau', 0); va(120); const n = dansCanton(0); r.vide = n; r.tient = surFrein(0); const s = bateaux.map(o => o.s); va(10); act('lacherEau', 0); va(8); r.un = dansCanton(0) - n; va(20); r.toujours = dansCanton(0) - n <= 1 && !G.lacher[0]; act('freinEau', 0);
      act('estop'); va(5); const t = FREINS.map((f, k) => freinLache(k)); r.urgence = t.every(x => !x); act('depart'); act('estop'); va(200); r.reprend = G.stats.disp; va(200); r.reprend = G.stats.disp > r.reprend; r.pupitre = [...document.querySelectorAll('[data-act=freinEau]')].length; return r; });
    ok('frein serré : retient ; lâcher : un seul bateau', f.vide === 0 && f.tient >= 1 && f.un === 1 && f.toujours, f); ok('arrêt d\'urgence : tous les freins serrés, puis reprise ; un frein par bouton au pupitre', f.urgence && f.reprend && f.pupitre === 2, f);
    const snap = () => page.evaluate(() => JSON.stringify([G.freins, G.portes, bateaux.map(o => [+o.s.toFixed(2), o.seats.filter(Boolean).length, !!o.served, !!o.descendu])]));
    await page.evaluate(() => { act('freinEau', 1); va(3); t2zSave.save(); }); const a = await snap(); await page.reload(); await pret(); const b = await snap(); ok('sauvegarde : bateaux, passagers, freins et portillons repris', a === b, [a, b]);
    const t = await page.evaluate(() => { render(.05); const v = TUNNELS.length; act('evac'); step(.05); return { v, evac: G.plat.every(x => !x) }; }); ok('tunnel OSM couvert, évacuation du quai', t.v === 1 && t.evac, t);
  } catch (e) { ok('exception', false, String(e.message).slice(0, 300)); }
  ok('aucune erreur de page', !errors.length, errors); if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})();
