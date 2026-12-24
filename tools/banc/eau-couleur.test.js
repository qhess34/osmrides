// Micro-test : même eau dans une attraction aquatique et sur un plan d'eau (propriétaire 24/12, TEX.water) : couleur au milieu du canal comparée à celle d'un plan d'eau voisin. Bateaux et filets de courant écartés (médiane).
const path = require('path'), fs = require('fs'), os = require('os'), { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0; const ok = (n, c, info) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(info))); }, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-')), browser = await pw.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } }); page.on('pageerror', e => ok('aucune erreur de page', false, String(e.message)));
  await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(tmp, { eauArbres: true, water: { quai: false, range: false } })) + '&mode=sandbox' + (process.env.MOTEUR ? '&moteur=' + encodeURIComponent(process.env.MOTEUR) : ''));
  await page.waitForFunction(() => window.G && typeof EAU !== 'undefined', null, { timeout: 15000 });
  await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; });
  const r = await page.evaluate(() => { cam.g = null; cam.follow = -1; const med = (x, z) => { cam.x = x; cam.z = z; cam.s = 20; for (let i = 0; i < 5; i++) render(1 / 30); const n = Math.round(10 * DPR), d = ctx.getImageData(Math.round(cv.width / 2 - n / 2), Math.round(cv.height / 2 - n / 2), n, n).data;
      return [0, 1, 2].map(c => { const v = []; for (let k = c; k < d.length; k += 4) v.push(d[k]); return v.sort((a, b) => a - b)[v.length >> 1]; }); };
    const moy = L => [0, 1, 2].map(c => { const v = L.map(q => q[c]).sort((a, b) => a - b); return v[v.length >> 1]; }), F = [];
    for (let s = 1; s < L; s += L / 40) { const t = (secAt(s) || {}).t; if (t === 'lift' || t === 'drop' || t === 'station' || t === 'frein') continue; const f = frameAt(s, mkF()); F.push(med(f.p.x, f.p.z)); }
    const E = []; for (let i = 0; i < 30; i++) E.push(med(42 + (i % 6) * 7, 73 + Math.floor(i / 6) * 8)); return { canal: moy(F), eau: moy(E), n: F.length }; });
  ok('canal et plan d\'eau : même couleur (écart < 10 par composante)', r.n > 5 && r.canal.every((v, i) => Math.abs(v - r.eau[i]) < 10), r);
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL exception ' + e.message.split('\n')[0]); process.exit(1); });
