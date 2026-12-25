// Micro-test : partie reprise avec des bateaux empilés (aquatique/bateaux.js espacer, atelier.js repriseAtelier, 24/12) : partie déjà enregistrée ainsi, longueur des bateaux changée, local déplacé
// pendant une remise au treuil. Les bateaux sont espacés à la reprise, sans perdre argent, heure ni statistiques ; une partie saine est reprise au même endroit. Mini-site de eau.js. MOTEUR=<engine/> : un autre moteur.
const path = require('path'), fs = require('fs'), os = require('os'), { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => { let fails = 0, browser; const errors = [], out = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rep-'));
  const ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  const AT = { x: .6, z: -15, angle: 90, w: 9, d: 4, places: 3 }, MO = process.env.MOTEUR ? '&moteur=' + encodeURIComponent(process.env.MOTEUR) : '';
  const init = () => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6;
    window.ecart = () => { let m = 1e9; for (const o of bateaux) if (!absent(o)) for (const q of bateaux) if (q !== o && !absent(q)) m = Math.min(m, aval(o.s, q.s)); return m - EAU.len; }; // jeu le plus petit (m) ; négatif : deux bateaux l'un sur l'autre
    window.pire = 1e9; window.va = (s, f) => { for (let i = 0; i < s * 20; i++) { step(.05); pire = Math.min(pire, ecart()); if (f && f()) return true; } return false; }; };
  try { browser = await pw.chromium.launch();
    const ouvrir = async (water, sauve) => { const p = await browser.newPage({ viewport: { width: 800, height: 600 } }); p.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
      if (sauve) await p.addInitScript(([k, d]) => localStorage.setItem(k, d), sauve);
      await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), { water: Object.assign({ range: false, boats: 14, atelier: AT }, water) })) + '&mode=career' + MO);
      await p.waitForFunction(() => window.G && window.t2zSave && typeof ATL !== 'undefined' && window.act, null, { timeout: 15000 }); await p.evaluate(init); return p; };
    const garde = p => p.evaluate(() => [t2zSave.KEY, JSON.stringify(t2zSave.capture())]), etat = p => p.evaluate(() => ({ e: ecart(), s: bateaux.map(o => +o.s.toFixed(3)), at: bateaux.map(o => o.at && o.at.e), m: Math.round(G.money), t: Math.round(G.time), r: G.stats.riders, i: G.stats.income, p: bateaux.map(o => o.seats.filter(Boolean).length) }));
    const memes = (a, b) => a.m === b.m && a.t === b.t && a.r === b.r && a.i === b.i && a.p.join() === b.p.join();
    const p = await ouvrir({}); await p.evaluate(() => { act('open'); va(400); }); const sain = await garde(p), a = await etat(p), b = await etat(await ouvrir({}, sain));
    ok('partie saine : bateaux repris au même endroit', a.e > 0 && a.r > 0 && b.s.join() === a.s.join() && memes(a, b), [a, b]);
    // partie déjà enregistrée empilée : deux bateaux à plus de moitié l'un sur l'autre, deux autres exactement au même endroit
    const d = JSON.parse(sain[1]), B = d.eau.b, tri = B.map((x, i) => i).sort((i, j) => B[i][0] - B[j][0]); B[tri[3]][0] = B[tri[4]][0] - 1.2; B[tri[8]][0] = B[tri[9]][0];
    const q = await ouvrir({}, [sain[0], JSON.stringify(d)]), c = await etat(q), n = c.s.filter((s, i) => Math.abs(s - B[i][0]) > .01).length;
    ok('partie déjà empilée : bateaux espacés à la reprise', c.e > 0, c.e); ok('argent, heure, statistiques et passagers gardés', memes(a, c), [a, c]); ok('seuls les bateaux gênants sont déplacés', n > 0 && n < 8, n);
    const c2 = await q.evaluate(() => { const t = bateaux.map(o => o.tours); va(400); return { pire, t: bateaux.every((o, i) => o.tours > t[i]), pieges: bateaux.filter(enDescente).length }; }); ok('puis tous tournent, jamais l\'un sur l\'autre', c2.pire > 0 && c2.t && c2.pieges <= 2, c2);
    // bateaux rallongés dans l'éditeur après la partie : ceux qui se touchaient se chevauchaient
    const s1 = await ouvrir({ boat: { len: 3.2 } }); await s1.evaluate(() => { act('tapisGare'); va(300); }); const s2 = await ouvrir({ boat: { len: 4.2 } }, await garde(s1)), l = await etat(s2); ok('longueur des bateaux changée : espacés à la reprise', l.e > 0 && memes(await etat(s1), l), l);
    // local déplacé dans le sens du courant pendant une remise : le bateau suivant passait la jonction et se trouvait sous celui qui redescend
    const r1 = await ouvrir({}); const r = await r1.evaluate(() => { va(300, () => bateaux.some(devantLocal)); const o = bateaux.find(devantLocal); act('tapisPartie', 'aval'); act('bateauSel', o.i); act('treuil', 'sortir'); va(60, () => absent(o)); act('tapisPartie', 'aval');
      va(300, () => o.at.e === 'stock' && o.at.rev <= 0); va(400, () => placeLibre() != null); act('tapisPartie', 'aval'); va(60, () => bateaux.some(b => !b.at && b.v < .01 && aval(b.s, ATL.coupe) < .1)); act('treuil', 'remettre'); return { e: o.at.e, pire, i: o.i, dz: ATL.t[1] }; });
    ok('un bateau est en cours de remise, un autre attend à la jonction', r.e === 'remise' && r.pire > 0, r);
    for (const dz of [2.5, -2.5]) { const s = await ouvrir({ atelier: Object.assign({}, AT, { z: AT.z + dz }) }, await garde(r1)); const v = await s.evaluate(i => { const e = ecart(), o = bateaux[i]; va(60); const r = { e, pire, at: o.at && o.at.e }; if (!G.convoyeur2) act('tapisPartie', 'aval'); va(200); r.fin = pire; r.marche = G.convoyeur2; return r; }, r.i);
      ok('local déplacé de ' + dz + ' m pendant une remise : jamais deux bateaux l\'un sur l\'autre', v.e > 0 && v.fin > 0 && v.marche, v); }
    // visiteurs en route vers leur place au quai : partie rouverte deux fois de suite, puis partie déjà abîmée (trajets sans place)
    const v1 = await ouvrir({}); await v1.evaluate(() => { act('open'); va(400); va(300, () => G.walkers.filter(k => k.kind === 'wait' && k.done).length >= 2); }); const route = await v1.evaluate(() => G.walkers.filter(k => k.kind === 'wait' && k.done).length);
    const g1 = await garde(v1), g2 = await garde(await ouvrir({}, g1)), casse = JSON.parse(g1[1]); casse.walkers.forEach(o => delete o.place);
    const places = p => p.evaluate(() => { act('tapisGare'); va(40); return G.plat.filter(r => r && !r.on).length + (G.plat.some(r => !r) ? 10 : 0); }); // montées suspendues : toutes les places se remplissent
    ok('des visiteurs étaient en route vers le quai', route >= 2, route); const n2 = await places(await ouvrir({}, g2)), n3 = await places(await ouvrir({}, [g1[0], JSON.stringify(casse)]));
    ok('partie rouverte deux fois : toutes les places du quai servent', n2 === 0, n2); ok('partie déjà abîmée : places réparées à la reprise', n3 === 0, n3);
    ok('aucune erreur de page', !errors.length, errors.slice(0, 3));
  } catch (e) { ok('reprise : ' + (e && e.message || e), false); } finally { if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(out.join('\n')); console.log(fails ? 'FAIL' : 'PASS'); process.exit(fails ? 1 : 0); })();
