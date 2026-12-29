'use strict';
/* Frein de parcours d'eau commandé par un script à deux capteurs (docs/ref/scripts.md ; propriétaire, 29/12) : les capteurs décident seuls, le nombre de bateaux admis ne compte plus ; en Manuel, règle ordinaire. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-'));
  const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try {
    browser = await pw.chromium.launch(); const page = await browser.newPage({ viewport: { width: 1000, height: 700 } }); page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
    const essai = async (nom, capteur, departs) => { const site = ecrireEau(path.join(tmp, nom), { freins: true, water: { departs, boats: 6, station: 'arret', cantons: { 0: 1, 1: 9 }, boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } } });
      await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(site) + '&mode=sandbox'); await page.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined', null, { timeout: 15000 });
      return page.evaluate(capteur => { window.requestAnimationFrame = () => 0; act('closeHelp'); act('speed', 0); G.wx.next = 1e6; if (capteur) { const cap = (id, d) => { const f = mkF(); frameAt((FREINS[0].hp + d) % L, f); return { id, name: id, x: f.p.x, z: f.p.z, y: f.p.y }; }, b = e => [{ b: 'frein', z: 'F1', e }];
          SITE.scripts = { capteurs: [cap('a', .8), cap('b', capteur)], liste: [{ id: 's1', name: 'activer', quand: { q: 'arrive', c: 'a' }, blocs: b('serre') }, { id: 's2', name: 'désactiver', quand: { q: 'quitte', c: 'b' }, blocs: b('lache') }] }; }
        const devant = (k, o) => Math.min(999, ...bateaux.filter(q => q !== o).map(q => aval(FREINS[k].hp, q.s)).filter(x => x > .02 && x <= FREINS[k].long).map(x => x - EAU.len)); // m, du bout du frein à l'arrière du bateau de devant
        if (!G.auto) act('auto'); if (!G.open) act('open'); G.crowd = 60; const r = { long: FREINS.map(f => +f.long.toFixed(1)), min: FREINS.map(() => 999), n: FREINS.map(() => 0) }, av = [];
        for (let i = 0; i < 16000; i++) { bateaux.forEach((o, k) => av[k] = o.s); step(.05);
          bateaux.forEach((o, j) => FREINS.forEach((f, k) => { const a = aval(f.hp, av[j]), b = aval(f.hp, o.s); if ((a > L / 2 || a <= .02) && b > .02 && b < L / 2) { r.n[k]++; r.min[k] = Math.min(r.min[k], devant(k, o)); if (!k && dansCanton(0, o) >= 1) r.deux0 = (r.deux0 || 0) + 1; } })); }
        r.tours = Math.min(...bateaux.map(o => o.tours)); r.riders = G.stats.riders; act('tab', 'desk'); render(.05); r.txt = $('nFr0').textContent; if (capteur) { r.auto = scrFrein('F1'); act('auto'); step(.05); r.manuel = scrFrein('F1'); } return r; }, capteur); };
    const a = await essai('a'), d = Math.floor(Math.min(20, a.long[0] - 5)), c = await essai('c', d);
    const m = await essai('m', d, 'cantons'); ok('mode cantons choisi : les scripts sont arrêtés, un seul bateau admis', !m.auto && !m.deux0 && m.n[0] > 3 && !m.txt.includes('script'), m);
    const v = await essai('v', 0, 'scripts'); ok('mode scripts sans script : les freins laissent passer, jamais deux bateaux l\'un sur l\'autre', v.deux0 > 0 && v.min[0] > 0 && v.tours >= 1, v);
    ok('sans script : un seul bateau admis après le frein', !a.deux0 && a.n[0] > 3, a);
    ok('script à deux capteurs : départs réglés par les capteurs seuls, le nombre de bateaux admis (1) ne compte plus', c.auto && c.n[0] > 15 && c.min[0] >= d - .5 && c.deux0 > 0 && c.txt.includes('script') && c.tours >= 1, c); ok('Manuel : la règle ordinaire revient', c.manuel === false, c);
  } catch (e) { ok('exception', false, String(e.message).slice(0, 300)); }
  ok('aucune erreur de page', !errors.length, errors); if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})();
