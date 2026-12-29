// Micro-test : zone d'attente éditée du quai des bateaux (aquatique/quai.js reBoard, entreZone, pasReserve ; propriétaire 29/12). Mini-site de eau.js.
const path = require('path'), fs = require('fs'), os = require('os'), { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => { let fails = 0, browser; const errors = [], out = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'att-'));
  const ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try { browser = await pw.chromium.launch();
    const essai = async (nom, water) => { const url = 'file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(path.join(tmp, nom), { water })) + '&mode=sandbox';
      const ouvrir = async sauve => { const p = await browser.newPage({ viewport: { width: 800, height: 600 } }); p.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
        if (sauve) await p.addInitScript(([k, d]) => localStorage.setItem(k, d), sauve);
        await p.goto(url); await p.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined' && window.act, null, { timeout: 15000 });
        await p.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; G.crowd = 60; window.requestAnimationFrame = () => 0;
          window.zone = () => { const a = QUAI.long, l = QUAI.allee; GM.boardAreas = [{ id: 'quai', pts: [[0, QUAI.gl + .15], [a, QUAI.gl + .15], [a, l + 6], [0, l + 6]].map(q => QUAI.at(q[0], q[1])) }]; reBoard(); }; }); return p; };
      const p = await ouvrir(), r = await p.evaluate(() => { const r = {}; act('open'); if (!G.open) act('open');
        r.depart = boardArea().length; r.quais = contoursQuai().length; for (let i = 0; i < 1200; i++) step(.05); r.avant = [BRES.length, G.platR.length];
        zone(); r.places = BRES.length; r.hors = BRES.filter(q => !pipA(BAREA, q[0], q[2]) || latP(q) < QUAI.allee).length;
        let max = 0, pres = 9;
        for (let i = 0; i < 16000; i++) { step(.05); max = Math.max(max, G.platR.filter(q => q && q.on).length);
          if (i % 4) continue; const D = [...G.plat.map((q, j) => q && q.on && placeQuai(j)), ...G.platR.map((q, j) => q && q.on && BRES[j])].filter(Boolean);
          for (const k of G.walkers) if (k.kind === 'wait' && k.i < k.pts.length && pipA(BAREA, k.x, k.z) && latP([k.x, 0, k.z]) > QUAI.allee + .3) for (const q of D) pres = Math.min(pres, Math.hypot(k.x - q[0], k.z - q[2])); }
        Object.assign(r, { max, pres, riders: G.stats.riders }); return r; });
      const g = await p.evaluate(() => { for (let i = 0; i < 6000 && !G.walkers.some(k => k.res != null && k.done); i++) step(.05); return { s: [t2zSave.KEY, JSON.stringify(t2zSave.capture())], n: G.platR.filter(Boolean).length }; });
      r.evac = await p.evaluate(() => { const n = G.platR.filter(Boolean).length; EXTENSIONS.find(e => e.nom === 'aquatique' && e.evacuer).evacuer(); const v = [n, G.platR.filter(Boolean).length]; delete GM.boardAreas; reBoard(); const a = G.stats.riders; for (let i = 0; i < 12000; i++) step(.05); return v.concat(BRES.length, G.stats.riders - a); });
      // reprise : le mini-site n'a pas de GAME.boardAreas, on le lui donne
      fs.appendFileSync(path.join(tmp, nom, 'site.js'), '\nwindow.GAME=Object.assign(window.GAME||{},{boardAreas:' + JSON.stringify(await (async () => { const q = await ouvrir(); const v = await q.evaluate(() => { zone(); return GM.boardAreas; }); await q.close(); return v; })()) + '});\n');
      const q = await ouvrir(g.s); r.reprise = await q.evaluate(() => { const n = G.platR.filter(Boolean).length; for (let i = 0; i < 4000; i++) step(.05); let coince = 0; const L = G.platR.filter(k => k && !k.on); for (let i = 0; i < 1200; i++) step(.05); coince = L.filter(k => G.platR.includes(k) && !k.on).length; return { n, b: BRES.length, coince }; }); r.garde = g.n; await p.close(); await q.close(); return r; };
    const [a, b] = await Promise.all([essai('a', { range: false }), essai('b', { station: 'arret', boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } })]);
    for (const [n, r] of [['gare en marche', a], ['portillons', b]]) {
      ok(n + ' : contour de départ et quais proposés à l\'éditeur, rien ne change sans polygone', r.depart === 4 && r.quais === 2 && r.avant[0] === 0 && r.avant[1] === 0, r);
      ok(n + ' : places de la zone dans le polygone, derrière l\'allée', r.places > 3 && r.hors === 0, r);
      ok(n + ' : la zone se remplit et l\'embarquement continue', r.max >= Math.min(4, r.places - 1) && r.riders > 20, r);
      ok(n + ' : jamais l\'un sur l\'autre', r.pres > .33, r.pres);
      ok(n + ' : partie reprise, zone gardée, personne de bloqué', r.reprise.n === r.garde && r.garde > 0 && r.reprise.b === r.places && r.reprise.coince === 0, r);
      ok(n + ' : évacuation de la zone, puis retour au calcul', r.evac[0] > 0 && r.evac[1] === 0 && r.evac[2] === 0 && r.evac[3] > 10, r.evac); }
    ok('aucune erreur de page', !errors.length, errors.slice(0, 3));
  } catch (e) { ok('attente : ' + (e && e.message || e), false); } finally { if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(out.join('\n')); console.log(fails ? 'FAIL' : 'PASS'); process.exit(fails ? 1 : 0); })();
