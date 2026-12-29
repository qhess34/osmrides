'use strict';
/* Parcours d'eau sans local de maintenance (propriétaire, 29/12, La Revanche des Pirates : « bateaux clickables et listés comme c'est le cas sur menhir express ») : une case par bateau au pupitre, sélection par la case
   et par un vrai clic sur le bateau dans la vue, contour dessiné, état et passagers vrais, embarquement inchangé, partie reprise (ancienne sauvegarde comprise), doigt. Ni usure ni treuil. Mini-site de eau.js. */
const path = require('path'), fs = require('fs'), os = require('os'), { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sel-'));
  const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try {
    browser = await pw.chromium.launch();
    const pret = p => p.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined' && document.getElementById('atB'), null, { timeout: 15000 });
    const ouvrir = async (nom, o, ctx, save) => { const p = await browser.newPage(Object.assign({ viewport: { width: 1000, height: 700 } }, ctx)); p.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
      if (save) await p.addInitScript(([k, d]) => localStorage.setItem(k, d), save);
      await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(path.join(tmp, nom), o)) + '&mode=sandbox'); await pret(p);
      await p.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; window.requestAnimationFrame = () => 0; window.va = s => { for (let i = 0; i < s * 20; i++) step(.05); }; }); return p; };
    const PIR = { freins: true, water: { boats: 6, station: 'arret', boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } } };
    const p = await ouvrir('pirates', PIR);
    const a = await p.evaluate(() => { appel('ui'); const e = bateaux.map(etatBateau); return { atl: !!ATL, n: document.querySelectorAll('#atB button').length, b: bateaux.length, treuil: !!$('bAtS'), quai: e.filter(q => q.t === 'à quai').length, frein: e.some(q => /au frein|sur le frein/.test(q.t)), usure: /usure|révis/.test($('atB').innerHTML + $('atTxt').textContent + $('mHelp').textContent) }; });
    ok('sans local : une case par bateau, ni treuil ni usure', !a.atl && a.n === a.b && a.n > 1 && !a.treuil && !a.usure, a); ok('états lus : un bateau à quai, d\'autres aux freins', a.quai === 1 && a.frein, a);
    // vrai clic sur le bateau dans la vue
    const pt = await p.evaluate(() => { const o = bateaux[1], f = frameAt((o.s - EAU.len / 2 + L) % L, mkF()); cam.g = null; cam.follow = -1; cam.key = ''; cam.x = f.p.x; cam.z = f.p.z; cam.s = 20; for (let i = 0; i < 20; i++) render(.05);
      const r = cv.getBoundingClientRect(); return [r.x + cv.clientWidth / 2 + (f.p.x - cam.x) * cam.s, r.y + cv.clientHeight / 2 + (f.p.z - cam.z) * cam.s]; });
    const contours = () => p.evaluate(() => { const e = CanvasRenderingContext2D.prototype.ellipse; let n = 0; CanvasRenderingContext2D.prototype.ellipse = function (x, y, rx, ry, ...r) { if (Math.abs(rx - EAU.len / 2 - .15) < 1e-6 && this.strokeStyle === '#e9dfb8') n++; return e.call(this, x, y, rx, ry, ...r); }; bateaux.forEach(o => coque(o)); CanvasRenderingContext2D.prototype.ellipse = e; return n; });
    const c0 = await contours(); await p.mouse.click(pt[0], pt[1]);
    const b = await p.evaluate(() => { appel('ui'); return { sel: G.atelier.sel, bord: $('atB1').style.borderColor, autre: $('atB0').style.borderColor, txt: $('atTxt').textContent }; }), c1 = await contours();
    ok('clic sur le bateau dans la vue : sélectionné, case entourée, état affiché', b.sel === 1 && b.bord !== b.autre && /^Bateau 2 sélectionné : .+passager/.test(b.txt), b); ok('contour du seul bateau sélectionné', c0 === 0 && c1 === 1, [c0, c1]);
    await p.mouse.click(pt[0], pt[1]); ok('second clic : sélection retirée', await p.evaluate(() => G.atelier.sel) === -1);
    await p.evaluate(() => $('atB2').click()); ok('clic sur la case : bateau sélectionné', await p.evaluate(() => G.atelier.sel) === 2);
    // embarquement : le bateau sélectionné charge comme les autres
    const m = await p.evaluate(() => { act('open'); G.crowd = 60; let max = 0, juste = true; const o = bateaux[2]; for (let i = 0; i < 90 && !max; i++) { va(10); max = o.seats.filter(s => s && s.on).length; } appel('ui'); juste = !max || $('atTxt').textContent.includes(max + ' passager'); return { max, juste, sel: G.atelier.sel }; });
    ok('embarquement dans le bateau sélectionné, passagers affichés', m.max > 0 && m.juste && m.sel === 2, m);
    const s = await p.evaluate(() => { const d = t2zSave.capture(), v = JSON.parse(JSON.stringify(d)); delete v.g.atelier; return [t2zSave.KEY, JSON.stringify(d), JSON.stringify(v), G.stats.riders]; });
    for (const [nom, d, sel] of [['partie reprise : sélection gardée', s[1], 2], ['ancienne partie, sans sélection : relue', s[2], -1]]) { const q = await ouvrir('pirates', PIR, {}, [s[0], d]); const r = await q.evaluate(() => { appel('ui'); return [G.atelier.sel, G.stats.riders]; }); ok(nom, r[0] === sel && r[1] === s[3], r); await q.close(); }
    // gare en marche sans local (bouées) : la sélection n'empêche pas la montée non plus
    const g = await ouvrir('bouees', { shape: 'bouee', boats: 1 }), h = await g.evaluate(() => { act('bateauSel', 0); act('open'); G.crowd = 60; let max = 0; for (let i = 0; i < 90 && !max; i++) { va(10); max = bateaux[0].seats.filter(Boolean).length; } return [max, G.atelier.sel]; });
    ok('gare en marche : montée dans la bouée sélectionnée', h[0] > 0 && h[1] === 0, h);
    const t = await ouvrir('pirates', PIR, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), d = await t.evaluate(() => [matchMedia('(pointer:coarse)').matches, $('atB').style.gridTemplateColumns, $('atB0').style.minHeight]);
    ok('au doigt : cases de 44 px', d[0] && d[1].includes('44px') && d[2] === '44px', d);
  } catch (e) { ok('exception', false, String(e.message).slice(0, 300)); }
  ok('aucune erreur de page', !errors.length, errors); if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})();
