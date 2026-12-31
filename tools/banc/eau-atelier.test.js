// Micro-test : local de maintenance des bateaux (aquatique/atelier.js, propriétaire 24/12) : tapis de gare en deux parties d'après la position du local, bateau choisi au clic, treuil refusé
// tapis en marche, sortie, révision, remise dans une place libre, sécurité du tapis, usure et avarie, sauvegarde ; sans local, rien ne change. Mini-site de eau.js.
const path = require('path'), fs = require('fs'), os = require('os'), { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => { let fails = 0, browser; const errors = [], out = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atl-'));
  const ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  try { browser = await pw.chromium.launch();
    const ouvrir = async (atelier, mode) => { const p = await browser.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
      await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), { water: Object.assign({ range: false, boats: 14 }, atelier ? { atelier } : {}) })) + '&mode=' + (mode || 'career'));
      await p.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined' && typeof ATL !== 'undefined', null, { timeout: 15000 }); return p; };
    const AT = { x: .6, z: -15, angle: 90, w: 9, d: 4, places: 3 };
    const init = () => { ENTRETIEN.p = .35; act('closeHelp'); act('speed', 0); G.wx.next = 1e6; window.chev = 0; window.hasard = .99; const u = useBateau; useBateau = o => { const m = Math.random; Math.random = () => hasard; u(o); Math.random = m; };
      window.va = (s, f) => { for (let i = 0; i < s * 20; i++) { step(.05); if (f && f()) return true; if (i % 10) continue; for (const o of bateaux) if (!absent(o)) for (const q of bateaux) if (q !== o && !absent(q) && aval(o.s, q.s) < EAU.len - .05) chev++; } return false; }; };
    const p = await ouvrir(AT), z2 = await ouvrir(Object.assign({}, AT, { z: -17 })), sans = await ouvrir(null), sb = await ouvrir(AT, 'sandbox');
    const c1 = await p.evaluate(() => aval(STATION.s0, ATL.coupe)), c2 = await z2.evaluate(() => aval(STATION.s0, ATL.coupe));
    ok('la coupure des tapis suit la position du local', Math.abs(c1 - c2 - 2) < .3, [c1, c2]);
    await p.evaluate(init);
    const r = await p.evaluate(() => { const r = {}; act('tapisPartie', 'aval'); const v0 = bateaux.map(o => o.s); va(90); // tapis arrêté devant le local : l'amont s'arrête avec lui (convoyeurs enchaînés, propriétaire 31/12)
      const dev = bateaux.filter(surAval); r.arret = dev.length > 0 && dev.every(o => { const i = o.i; return Math.abs(o.s - v0[i]) < .01 || aval(v0[i], o.s) > 0; }); const s1 = dev.map(o => o.s); va(10); r.fixe = dev.every((o, i) => o.s === s1[i]);
      r.jonction = dev.length === bateaux.filter(surAval).length && !tapisAmont() && (A => A.length > 0 && A.every(o => o.v < .01))(bateaux.filter(o => !surAval(o) && dans(o.s, STATION.s0 + EAU.len, ATL.coupe))); act('tapisGare'); r.central1 = G.convoyeur && G.convoyeur2; act('tapisGare'); r.central0 = !G.convoyeur && !G.convoyeur2; act('tapisGare');
      const o = bateaux.filter(o => !surAval(o)).sort((a, b) => aval(a.s, ATL.coupe) - aval(b.s, ATL.coupe))[0]; const f = frameAt((o.s - EAU.len / 2 + L) % L, mkF()); appel('clicCarte', f.p.x, f.p.z); r.clic = G.atelier.sel === o.i; o.wear = 70;
      act('open'); va(500, () => devantLocal(o) && Math.abs(uMil(o) - ATL.uc) < .3); r.vide = o.seats.every(x => !x); act('treuil', 'sortir'); r.refusMarche = !o.at; act('tapisPartie', 'aval'); act('treuil', 'sortir'); r.pris = !!o.at;
      act('tapisPartie', 'aval'); r.verrou = !G.convoyeur2; act('tapisGare'); act('tapisGare'); r.verrou2 = !G.convoyeur2; if (!G.convoyeur) act('tapisPartie', 'amont'); r.libere = va(60, () => absent(o)); act('tapisPartie', 'aval'); r.repart = G.convoyeur2;
      r.range = va(120, () => o.at.e === 'stock'); const m = G.money; va(1); r.pose = [poseAtelier(o).x - ATL.x, poseAtelier(o).z - ATL.z].map(Math.abs); r.droit = Math.abs((poseAtelier(o).x - ATL.c0[0]) * ATL.t[0] + (poseAtelier(o).z - ATL.c0[1]) * ATL.t[1]); r.i = o.i; return r; });
    ok('tapis devant le local arrêté : ses bateaux ne bougent pas, ceux du tapis amont non plus', r.fixe && r.jonction, r); ok('commande centrale : les deux parties ensemble', r.central0 && r.central1, r);
    ok('clic sur la carte : bateau sélectionné, personne n\'y monte', r.clic && r.vide, r); ok('treuil refusé tapis en marche, accepté à l\'arrêt', r.refusMarche && r.pris, r);
    ok('tapis verrouillé tant que le bateau est au-dessus, puis libre', r.verrou && r.verrou2 && r.libere && r.repart, r); ok('bateau rangé dans le local, en ligne droite sous la poutre', r.range && r.droit < .01 && r.pose[0] < 2 && r.pose[1] < 4.5, r);
    // deux parties (propriétaire 24/12) : réparation prise, le bateau suivant attend au stockage, puis l'équipe échange les places, tapis en marche seulement
    const q = await sb.evaluate(() => { const o = {}, [a, b] = bateaux, pose = (x, k, rev) => { x.at = { e: 'stock', s: ATL.sc, d: finA(k), t: 0, k, rev }; }, va = s => { for (let i = 0; i < s * 20; i++) step(.05); }; act('speed', 0); G.wx.next = 1e6; act('tapisGare'); if (!G.convoyeur2) act('tapisGare');
      pose(a, -1, 5); o.dest = placeLocal(); pose(b, 0, ENTRETIEN.duree); o.ordre = finA(-1) < finA(0); va(3); o.attend = b.at.rev === ENTRETIEN.duree; act('tapisPartie', 'aval'); va(20); o.arret = a.at.k === -1 && a.at.rev <= 0; act('tapisPartie', 'aval'); va(60);
      o.echange = a.at.k >= 0 && a.at.e === 'stock' && b.at.k === -1 && b.at.e === 'stock' && b.at.rev < ENTRETIEN.duree; o.pret = prets()[0] === a; a.at = b.at = null; a.s = aval(0, a.s); return o; });
    ok('réparation et stockage : attente sur étagère, échange tapis en marche seulement', q.dest === 0 && q.ordre && q.attend && q.arret && q.echange && q.pret, q);
    const d = await p.evaluate(() => [t2zSave.KEY, JSON.stringify(t2zSave.capture())]);
    const p2 = await browser.newPage({ viewport: { width: 1000, height: 700 } }); p2.on('pageerror', e => errors.push(String(e.message).slice(0, 200))); await p2.addInitScript(([k, d]) => localStorage.setItem(k, d), d); await p2.goto(p.url());
    await p2.waitForFunction(() => window.G && window.t2zSave && typeof ATL !== 'undefined' && window.act); await p2.evaluate(init);
    const g = await p2.evaluate(i => { const o = bateaux[i], r = { garde: !!o.at && o.at.e === 'stock' && o.wear === 70 }; r.rev = va(120, () => o.at.rev <= 0); r.neuf = o.wear === 0 && !o.hs && G.stats.rev === 1;
      act('treuil', 'remettre'); r.refus = o.at.e === 'stock'; const place = va(400, () => placeLibre() != null); r.place = place; act('tapisPartie', 'aval'); act('treuil', 'remettre'); r.parti = o.at.e === 'remise'; act('tapisPartie', 'aval'); r.verrou = !G.convoyeur2;
      r.pose = va(120, () => !o.at); r.tapis = surAval(o) && devantLocal(o); act('tapisPartie', 'aval'); va(200); r.tourne = o.tours; r.chev = chev;
      hasard = 0; const q = bateaux.find(b => !b.at); q.wear = 90; const t = q.tours; va(900, () => q.tours > t); r.hs = q.hs; va(400); r.hsVide = q.seats.every(x => !x); return r; }, r.i);
    ok('partie reprise : bateau au local et usure gardés', g.garde, g); ok('révision : usure remise à zéro', g.rev && g.neuf, g); ok('remise refusée tapis en marche, puis dans une place libre, tapis verrouillé', g.refus && g.place && g.parti && g.verrou, g);
    ok('le bateau remis repart sans chevauchement', g.pose && g.tapis && g.chev === 0 && await p.evaluate(() => chev) === 0, g); ok('avarie : bateau hors service, il tourne à vide', g.hs && g.hsVide, g);
    for (const [q, n] of [[sans, 'sans local'], [sb, 'bac à sable']]) { await q.evaluate(init); const u = await q.evaluate(() => { act('open'); va(400); return { w: Math.max(...bateaux.map(o => o.wear)), hs: bateaux.some(o => o.hs), n: G.stats.riders, b: !!$('bAtS') && !!$('bTapA'), t: Math.max(...bateaux.map(o => o.tours)) }; });
      ok(n + ' : usure en carrière seulement, treuil au pupitre seulement avec un local, le service continue', (u.w > 0) === (n === 'sans local') && !u.hs && u.n > 0 && u.t > 0 && u.b === (n !== 'sans local'), u); }
    const px = await p.evaluate(() => { cam.g = null; cam.follow = -1; cam.key = ''; cam.x = ATL.x; cam.z = ATL.z; cam.s = 20; for (let i = 0; i < 40; i++) render(.05); const k = cv.width / VW, a = 3, b = 1.75, t = ATL.ang, X = ATL.x + Math.cos(t) * a - Math.sin(t) * b, Z = ATL.z + Math.sin(t) * a + Math.cos(t) * b; return [...ctx.getImageData((VW / 2 + (X - cam.x) * cam.s) * k, (VH / 2 + (Z - cam.z) * cam.s) * k, 1, 1).data].slice(0, 3); });
    ok('sol du local dessiné (béton gris)', Math.max(...px) - Math.min(...px) < 30 && px[0] > 60, px);
    ok('aucune erreur de page', !errors.length, errors.slice(0, 3));
  } catch (e) { ok('atelier : ' + (e && e.message || e), false); } finally { if (browser) await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(out.join('\n')); console.log(fails ? 'FAIL' : 'PASS'); process.exit(fails ? 1 : 0); })();
