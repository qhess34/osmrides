'use strict';
/* Éloignement en mètres après un frein (SITE.water.eloignements, docs/ref/aquatique.md ; propriétaire, 29/12) et par capteurs (script) : jamais de départ trop près du bateau de devant, le parcours continue, le pupitre l'affiche, schéma. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try {
    browser = await pw.chromium.launch(); const page = await browser.newPage({ viewport: { width: 1000, height: 700 } }); page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
    const essai = async (nom, eloignements, capteur) => { const site = ecrireEau(path.join(tmp, nom), { freins: true, water: Object.assign({ boats: 6, station: 'arret', cantons: { 0: 9, 1: 9 }, boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } }, eloignements && { eloignements }) });
      await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(site) + '&mode=sandbox'); await page.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
      return page.evaluate(capteur => { window.requestAnimationFrame = () => 0; act('closeHelp'); act('speed', 0); G.wx.next = 1e6; if (capteur) { const cap = (id, d) => { const f = mkF(); frameAt((FREINS[0].hp + d) % L, f); return { id, name: id, x: f.p.x, z: f.p.z, y: f.p.y }; }, b = e => [{ b: 'frein', z: 'F1', e }];
          SITE.water.cantons[0] = FREINS[0].adm = 1; SITE.scripts = { capteurs: [cap('a', .8), cap('b', capteur)], liste: [{ id: 's1', name: 'activer', quand: { q: 'arrive', c: 'a' }, blocs: b('serre') }, { id: 's2', name: 'désactiver', quand: { q: 'quitte', c: 'b' }, blocs: b('lache') }] }; }
        act('open'); G.crowd = 60; const r = { long: FREINS.map(f => +f.long.toFixed(1)), ecart: FREINS.map(f => f.ecart), min: FREINS.map(() => 999), n: FREINS.map(() => 0) }, av = [];
        for (let i = 0; i < 16000; i++) { bateaux.forEach((o, k) => av[k] = o.s); step(.05);
          bateaux.forEach((o, j) => FREINS.forEach((f, k) => { const a = aval(f.hp, av[j]), b = aval(f.hp, o.s); if ((a > L / 2 || a <= .02) && b > .02 && b < L / 2) { r.n[k]++; r.min[k] = Math.min(r.min[k], devantFrein(k, o)); if (i > 6000 && !k) (r.d = r.d || []).push(Math.round(devantFrein(k, o))); if (dansCanton(k, o) >= 1) r.deux = (r.deux || 0) + 1; } })); }
        r.tours = Math.min(...bateaux.map(o => o.tours)); r.riders = G.stats.riders; r.debit = cyclePossible(); act('tab', 'desk'); render(.05); r.txt = $('nFr0').textContent; if (capteur) { r.auto = scrFrein('F1'); act('auto'); step(.05); r.manuel = scrFrein('F1'); } return r; }, capteur); };
    const a = await essai('a'), d = Math.floor(Math.min(20, a.long[0] - 5)), b = await essai('b', { 0: d });
    ok('sans réglage : le nombre de bateaux admis règle seul', a.ecart.every(x => !x) && a.min[0] < d, [a, d]);
    ok('avec réglage : aucun départ à moins de l\'éloignement demandé', b.ecart[0] === d && b.n[0] > 6 && b.min[0] >= d - .15, [b, d]);
    ok('le parcours continue, voyageurs transportés', b.tours >= 1 && b.riders >= 40 && b.debit > 0, b); ok('pupitre : distance du bateau de devant et éloignement', b.txt.includes('/ ' + d + ' m'), b.txt);
    const c = await essai('c', null, d);
    ok('script à deux capteurs : départs réglés par les capteurs seuls, le nombre de bateaux admis (1) ne compte plus', c.auto && c.d.length > 3 && c.d.every(x => x >= d - 1) && c.d.some(x => x < c.long[0]) && c.txt.includes('script') && c.tours >= 1, c); ok('Manuel : la règle ordinaire revient', c.manuel === false, c);
    const S = require('../../editor/schema.js'), er = w => { const v = S.validate({ version: 1, site: { water: w } }); return (Array.isArray(v) ? v : v.errors).length; };
    ok('schéma : mètres acceptés, valeurs inconnues refusées', !er({ eloignements: { 0: 60, 2: 12.5 } }) && er({ eloignements: { 0: 0 } }) === 1 && er({ eloignements: { x: 5 } }) === 1 && er({ eloignements: 5 }) === 1);
  } catch (e) { ok('exception', false, String(e.message).slice(0, 300)); }
  ok('aucune erreur de page', !errors.length, errors); if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})();
