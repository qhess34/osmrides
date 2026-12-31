'use strict';
/* Caméra qui suit un véhicule, commune aux trains et aux bateaux (noyau/carte.js, propriétaire 29/12), et bateau en réparation cliquable au local (30/12). Vrais clics. */
const path = require('path'), fs = require('fs'), os = require('os'), { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
require('./lib.js').essai('camera-suivi', async ({ ouvrir, ok }) => {
  const t = await (await ouvrir({})).evaluate(() => { const r = {}; act('speed', 0); r.b = trains.every(t => document.querySelector('#cams [data-arg=suivi' + t.i + ']').textContent === 'Suivre T' + (t.i + 1)); document.querySelector('#cams [data-arg=suivi1]').click(); r.f = cam.follow;
    ui(); r.on = document.querySelector('#cams [data-arg=suivi1]').classList.contains('on'); suivre(1); r.fin = cam.follow; return r; });
  ok('trains : un bouton « Suivre » par train, suivi puis arrêt', t.b && t.f === 1 && t.on && t.fin === -1, t);
  { const p = await ouvrir({}), vise = i => p.evaluate(i => { act('speed', 0); cam.follow = -1; cam.g = null; cam.key = ''; const f = mkF(); carFrame(trains[i], 1, f); cam.x = f.p.x + 2; cam.z = f.p.z; cam.s = 20; render(.05); carFrame(trains[i], 1, f); const c = cv.getBoundingClientRect();
      return [c.left + cv.clientWidth / 2 + (f.p.x - cam.x) * cam.s, c.top + cv.clientHeight / 2 + (f.p.z - cam.z) * cam.s]; }, i), lit = () => p.evaluate(() => { ui(); return [cam.follow, trSel]; });
    const a = await vise(1); await p.mouse.click(...a); const u = await lit(); await p.evaluate(() => { cam.follow = -1; cam.key = ''; cam.g = null; trSel = -1; cam.x = 60; cam.z = 60; cam.s = 20; }); await p.mouse.click(...a); const v = await lit();
    ok('clic sur un train de la carte : choisi au pupitre et suivi ; clic à côté : rien', u.join() === '1,1' && v.join() === '-1,-1', [u, v]); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cam-')), browser = await pw.chromium.launch(), err = [];
  try { const eau = async water => { const p = await browser.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => err.push(String(e.message).slice(0, 200)));
      await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), { water: Object.assign({ range: false }, water) })) + '&mode=career');
      await p.waitForFunction(() => window.G && typeof bateaux !== 'undefined' && window.act, null, { timeout: 15000 }); await p.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6;
        window.va = n => { for (let i = 0; i < n * 20; i++) { step(.05); if (i % 5 === 0) render(.25); } }; window.loin = i => { const q = lieuBateau(bateaux[i]); return Math.hypot(cam.x - q.x, cam.z - q.z); }; }); return p; };
    const p = await eau({ boats: 4 }), r = await p.evaluate(() => { const r = {}; r.b = document.querySelectorAll('#cams [data-arg^=suivi]').length; document.querySelector('#cams [data-arg=suivi2]').click(); const x = cam.x, z = cam.z; va(20); r.d = loin(2); r.bouge = Math.hypot(cam.x - x, cam.z - z);
      ui(); r.txt = $('atTxt').textContent; document.querySelector('#cams [data-act=cam]:not([data-arg^=suivi])').click(); r.arret = cam.follow; $('atB1').click(); r.case1 = [cam.follow, G.atelier.sel]; $('atB1').click(); r.case2 = [cam.follow, G.atelier.sel]; return r; });
    ok('bateaux : un bouton par bateau, la caméra le suit sur l\'eau', r.b === 4 && r.d < 3 && r.bouge > 1 && /^Bateau 3 suivi/.test(r.txt) && r.arret === -1, r); ok('case du pupitre : sélectionné et suivi ; second clic : ni l\'un ni l\'autre', r.case1.join() === '1,1' && r.case2.join() === '-1,-1', r);
    const q = await eau({ boats: 14, atelier: { x: .6, z: -15, angle: 90, w: 9, d: 4, places: 3 } }), s = await q.evaluate(() => { const r = {}, B = $('bSuivant'); ui(); r.un = !!B && B.textContent === 'Suivre un bateau' && !document.querySelector('#cams [data-arg^=suivi]'); B.click(); ui(); r.a = [cam.follow, B.textContent, B.classList.contains('on')]; B.click(); r.b = cam.follow;
      const o = bateaux[5]; o.at = { e: 'stock', s: ATL.sc, d: finA(-1), t: 0, k: -1, rev: 60 }; act('tapisGare'); cam.follow = -1; cam.key = ''; cam.g = null; const l = lieuBateau(o); cam.x = l.x; cam.z = l.z; cam.s = 14; for (let i = 0; i < 40; i++) render(.05); const c = cv.getBoundingClientRect(); r.px = [c.left + VW / 2, c.top + VH / 2]; return r; });
    ok('plus de 8 bateaux : un seul bouton, qui passe au suivant', s.un && s.a[0] === 0 && /n° 1/.test(s.a[1]) && s.a[2] && s.b === 1, s);
    await q.mouse.click(s.px[0], s.px[1]); const u = await q.evaluate(() => { ui(); const r = { sel: G.atelier.sel, txt: $('atTxt').textContent, suit: cam.follow }; act('treuil', 'sortir'); r.at = bateaux[5].at.e; $('atB5').click(); va(4); r.f = [cam.follow, loin(5)]; return r; });
    ok('bateau en réparation : un clic sur la carte le sélectionne et montre le temps restant, sans déplacer la caméra', u.sel === 5 && /^Bateau 6 sélectionné : en réparation, encore \d+ s/.test(u.txt) && u.suit === -1 && u.at === 'stock', u); ok('sa case du pupitre : la caméra va au local', u.f[0] === 5 && u.f[1] < 1, u);
    ok('aucune erreur de page (bateaux)', !err.length, err.slice(0, 3));
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
});
