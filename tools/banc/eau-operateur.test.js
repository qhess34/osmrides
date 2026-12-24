'use strict';
/* Parcours d'eau (propriétaire, 24/12, La Revanche des Pirates) : freins à roues de friction (water.brake 'roues'), couverture et portails d'un tunnel, gare à l'arrêt avec envoi par l'opérateur
   (water.station 'operateur') au lieu des portillons. Absents : rien ne change. Mini-site fabriqué par eau.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try {
    browser = await pw.chromium.launch();
    const essai = async (nom, water) => { const p = await browser.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
      const site = ecrireEau(path.join(tmp, nom), { freins: true, water: Object.assign({ boats: 6, boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } }, water) });
      await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(site) + '&mode=sandbox'); await p.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
      const r = await p.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; act('open'); G.crowd = 60; window.requestAnimationFrame = () => 0;
        const r = { titre: $('bGate').textContent, op: OPERATEURS.length }, compte = (nom, f) => { const v = CanvasRenderingContext2D.prototype[nom]; let n = 0; CanvasRenderingContext2D.prototype[nom] = function () { n++; return v.apply(this, arguments); }; f(); CanvasRenderingContext2D.prototype[nom] = v; return n; };
        r.roues = compte('roundRect', () => TRONCONS.filter(o => o.t === 'frein').forEach(dessinCanal)); r.vantaux = compte('stroke', () => dessinPortillons(QUAI.at, QUAI.gl)); r.portails = compte('createLinearGradient', () => TUNNELS.forEach(dessinTunnel));
        r.attendu = FREINS.reduce((n, f) => n + Math.floor((aval(f.s0, f.s1) - ROUE.d) / ROUE.pas) + 1, 0);
        for (let i = 0; i < 18000; i++) step(.05); r.riders = G.stats.riders; r.tourne = rouesFr.slice();
        act('estop'); const a = rouesFr.join(); for (let i = 0; i < 100; i++) step(.05); r.fixe = a === rouesFr.join(); act('estop'); render(.05); return r; });
      await p.close(); return r; };
    const a = await essai('a', { station: 'arret' }), b = await essai('b', { station: 'operateur', brake: 'roues' });
    ok('sans réglage : garnitures, aucune roue', a.roues === 0 && a.tourne.every(x => x === 0), a);
    ok('roues de friction : une rangée par ligne de frein', b.roues === b.attendu && b.roues > 10, b);
    ok('roues : elles tournent quand le frein laisse passer, fixes à l\'arrêt d\'urgence', b.tourne.every(x => x > 0) && b.fixe, b);
    ok('tunnel : couverture et ombre à ses deux entrées', a.portails === 2, a);
    ok('gare à portillons : vantaux dessinés, aucun opérateur d\'envoi', a.vantaux > 5 && a.op === 0 && a.titre === 'OUVRIR', a);
    ok('envoi par l\'opérateur : ni portillon ni séparation, un opérateur, bouton Envoyer', b.vantaux === 0 && b.op === 1 && b.titre === 'ENVOYER', b);
    ok('les deux gares transportent des voyageurs', a.riders >= 60 && b.riders >= 60, [a.riders, b.riders]);
    const S = require('../../editor/schema.js'), er = w => { const v = S.validate({ version: 1, site: { water: w } }); return (Array.isArray(v) ? v : v.errors).length; };
    ok('schéma : valeurs acceptées, inconnues refusées', !er({ station: 'operateur', brake: 'roues' }) && er({ station: 'x' }) === 1 && er({ brake: 'x' }) === 1);
  } catch (e) { ok('exception', false, String(e.message).slice(0, 300)); }
  ok('aucune erreur de page', !errors.length, errors); if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})();
