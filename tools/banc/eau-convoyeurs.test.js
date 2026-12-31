'use strict';
/* Convoyeurs enchaînés des parcours d'eau (propriétaire 31/12 : « lorsqu'un convoyeur est arrêté, en amont le suivant s'arrête aussi. Exemple avec menhir et ses deux tapis ou romus avec le lift et le plateau tournant ») :
   le convoyeur qui déverse sur un convoyeur arrêté s'arrête aussi et repart avec lui ; l'inverse non ; loin l'un de l'autre, ils restent indépendants. Mini-sites fabriqués par eau.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-convoyeurs-'));
  const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  const ouvrir = async opt => { const p = await browser.newPage(); p.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
    await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), opt)) + '&mode=sandbox'); await p.waitForFunction(() => window.G && window.t2zSave && typeof LIFTS !== 'undefined', null, { timeout: 15000 });
    await p.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; LIFTS.forEach((q, k) => { G.lifts[k] = true; }); G.convoyeur = G.convoyeur2 = true;
      window.va = s => { const a = tapis.slice(), g = tapisGare, g2 = tapisGare2; for (let i = 0; i < s * 20; i++) step(.05); ui(); return { lifts: tapis.map((x, k) => x !== a[k]), gare: tapisGare !== g, gare2: tapisGare2 !== g2 }; }; }); return p; };
  try {
    browser = await pw.chromium.launch();
    const a = await ouvrir({ plateau: true }), r = await a.evaluate(() => { const r = { m0: va(20) }; act('tapisGare'); r.stop = va(20); r.bouton = $('bLift0').textContent; r.note = $('nLift0').textContent; r.cmd = G.lifts[0];
      const surLift = bateaux.filter(o => secAt((o.s - EAU.len / 2 + L) % L) === LIFTS[0]).map(o => [o, o.s]); va(5); r.fixes = surLift.every(([o, s]) => o.s === s); act('tapisGare'); r.repart = va(5); act('liftEau', 0); r.liftSeul = va(5); r.b2 = $('bLift0').textContent; act('liftEau', 0); act('estop'); r.urgence = va(5); return r; });
    ok('plateau et lift en marche au départ', r.m0.lifts[0] && r.m0.gare, r.m0);
    ok('plateau arrêté : le lift qui y mène s\'arrête, ses bouées ne bougent plus', !r.stop.gare && !r.stop.lifts[0] && r.fixes, r);
    ok('pupitre : le lift attend le plateau, sa commande est gardée', r.bouton === 'ATTEND' && /attend le plateau/.test(r.note) && r.cmd, r);
    ok('plateau relancé : le lift repart seul', r.repart.gare && r.repart.lifts[0], r);
    ok('lift arrêté : le plateau, plus loin sur le parcours, continue', !r.liftSeul.lifts[0] && r.liftSeul.gare && r.b2 === 'ARRÊT', r);
    ok('arrêt d\'urgence : tout est arrêté', !r.urgence.lifts[0] && !r.urgence.gare, r.urgence);
    const b = await ouvrir({ water: { atelier: { x: .6, z: -15, angle: 90, w: 9, d: 4, places: 3 } } }), t = await b.evaluate(() => { const r = { m0: va(5) }; act('tapisPartie', 'aval'); r.aval = va(5); r.txt = [$('bTapA').textContent, $('bTapB').textContent, $('bTapisG').textContent]; act('tapisGare'); r.central = va(5);
      act('tapisPartie', 'amont'); r.amont = va(5); return r; });
    ok('tapis devant le local arrêté : le tapis amont s\'arrête, les lifts éloignés continuent', t.m0.gare && t.m0.gare2 && !t.aval.gare && !t.aval.gare2 && t.aval.lifts.every(Boolean), t);
    ok('pupitre : tapis amont en attente, tapis du local arrêté ; la commande centrale relance les deux', t.txt.join() === 'ATTEND,ARRÊT,ARRÊT' && t.central.gare && t.central.gare2, t);
    ok('tapis amont arrêté seul : celui du local continue', !t.amont.gare && t.amont.gare2, t);
    ok('aucune erreur dans la page', !errors.length, errors);
  } catch (e) { ok('exécution', false, String(e.message).slice(0, 300)); }
  finally { if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(fails ? 'FAIL' : 'PASS'); process.exit(fails ? 1 : 0);
})();
