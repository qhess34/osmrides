'use strict';
/* Bloc « lift » de tools/editor-test.js (propriétaire 10/12) : node tools/editor-test.js --seulement=lift (un seul éditeur à la fois, port 8791 ; Zeus du dépôt de jeu lu, rien n'est enregistré).
   Vérifie : fenêtre du lift (clic sur le lift) : type « Chaîne » / « Roues de traction » (GAME.site.lift.type, appliqué à chaud, sans rechargement), curseur de vitesse borné
   (GAME.site.lift.v), « Origine » ; section « Attraction » : disposition des places en liste (GAME.site.car.rows : 2 rangées => une lapbar par rangée, jeu reconstruit), Origine. */
module.exports = async function lift(T) {
  const { browser, ROOT, BASE, lancer, ed, sleep } = T, fs = require('fs'), path = require('path');
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
  const el = 'zeus'; if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', el + '.js'))) return 0;
  const si = lancer({});
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500);
    const n0 = await ed(p, `ED.chargements()`), site = () => ed(p, `ED.draft().site||{}`);
    const voir = (x, z, s) => ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${x}+260/${s || 9};cam.z=${z};cam.s=${s || 9};0')`);
    const F = await ed(p, 'ED.freins.info()'), Lf = F && F.lift;
    ok(!!Lf && Lf.type === 'chain' && Lf.v === 5.5, 'lift : chaîne à 5,5 m/s par défaut (aucun tag OSM de type de lift)');
    if (Lf) { const m = Lf.pts[Math.floor(Lf.pts.length / 2)]; await voir(m[0], m[1]); await sleep(150); const q = await ed(p, `ED.toScr(${m[0]},${m[1]})`); await p.mouse.click(q[0], q[1]); await sleep(300);
      ok(await ed(p, 'ED.modal()') && await p.locator('#selBox [data-fb="lt"]').count() === 2 && await p.locator('#selBox [data-fr="lv"]').count() === 1, 'lift : fenêtre : « Chaîne » / « Roues de traction » et curseur de vitesse');
      await p.click('#selBox [data-fb="lt"][data-v="tyre"]'); await sleep(400);
      ok((await site()).lift && (await site()).lift.type === 'tyre' && await ed(p, `ED.E('LIFT.type+":"+LIFT_V')`) === 'tyre:8' && await ed(p, `ED.chargements()`) === n0 && await ed(p, 'ED.modal()'), 'lift : « Roues de traction » écrit (GAME.site.lift.type), 8 m/s, appliqué à chaud, fenêtre gardée');
      await p.evaluate(() => { const r = document.querySelector('#selBox [data-fr="lv"]'); r.value = '10'; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }); await sleep(400);
      ok((await site()).lift.v === 10 && await ed(p, `ED.E('LIFT_V')`) === 10 && await ed(p, `ED.chargements()`) === n0, 'lift : curseur de vitesse : 10 m/s écrits et appliqués à chaud');
      const mx = await p.getAttribute('#selBox [data-fr="lv"]', 'max'); ok(mx === '12', 'lift : curseur borné (12 m/s au plus, ESTIMÉ)');
      await p.click('#selBox #bFRev'); await sleep(400); ok(!(await site()).lift && await ed(p, `ED.E('LIFT.type+":"+LIFT_V')`) === 'chain:5.5', 'lift : « Origine » : chaîne à 5,5 m/s'); await p.keyboard.press('Escape'); }
    // un bloc précédent (rechargement) laisse le type de voie changé dans le jeu : « une lapbar par rangée » suppose le type d'origine de Zeus (bois, lapbar) et non des harnais
    const onglet = async t => { await p.keyboard.press('Escape'); await p.click('#bAttr'); await p.click(`#mSel [data-atab="${t}"]`); await sleep(150); }; // fenêtre « Attraction » (14/12)
    if (await ed(p, `ED.E('RES_KIND')`) !== 'lapbar') { const k = await ed(p, `ED.chargements()`); await onglet('gen'); await p.evaluate(() => { const e = document.querySelector('#siteBox [data-p="kind"]'); e.value = 'wood'; e.dispatchEvent(new Event('change')); }); await p.waitForFunction(k => ED.chargements() > k && ED.ready && ED.isReady(), k, { timeout: 60000 }); await sleep(500); }
    // disposition des places (Attraction) : liste, 2 rangées => une lapbar par rangée (reconstruction discrète)
    await onglet('train'); const opts = await p.evaluate(() => Array.from(document.querySelectorAll('#siteBox [data-p="car.rows"] option')).map(o => o.value));
    ok(opts.join() === '1,2' && await ed(p, `ED.E('RES_PER+":"+RES_N')`) === 'seat:2', 'places : liste « Disposition des places » (1 ou 2 rangées pour 2 places) ; Zeus inchangé (lapbar par place, 2 par wagon)');
    const n1 = await ed(p, `ED.chargements()`);
    await p.evaluate(() => { const s = document.querySelector('#siteBox [data-p="car.rows"]'); s.value = '2'; s.dispatchEvent(new Event('change')); });
    await p.waitForFunction(k => ED.chargements() > k && ED.ready && ED.isReady(), n1, { timeout: 60000 }); await sleep(500);
    ok((await site()).car && (await site()).car.rows === 2 && await ed(p, `ED.E('S_ROWS+":"+RES_PER+":"+RES_N')`) === '2:row:2', 'places : 2 rangées écrites (GAME.site.car.rows), une lapbar par rangée, jeu reconstruit');
    const n2 = await ed(p, `ED.chargements()`);
    await p.evaluate(() => document.querySelector('#siteBox [data-rev="car.rows"]').click());
    await p.waitForFunction(k => ED.chargements() > k && ED.ready && ED.isReady(), n2, { timeout: 60000 }); await sleep(500);
    ok(!(await site()).car && await ed(p, `ED.E('RES_PER')`) === 'seat', 'places : « Origine » retire le réglage');
    { // propriétaire 15/12 : « wagon de 4 places, assis l'un derrière l'autre activé : toujours 4 lapbars » ; la liste « Disposition des places » est la seule commande
      const attend = async k => { await p.waitForFunction(k => ED.chargements() > k && ED.ready && ED.isReady(), k, { timeout: 60000 }); await sleep(500); };
      await ed(p, `ED.E('(GM.site=GM.site||{},GM.site.car=Object.assign(GM.site.car||{},{inline:true}),0)')`); // ancien réglage « l'une derrière l'autre » déjà écrit
      await onglet('train'); let k = await ed(p, `ED.chargements()`);
      await p.evaluate(() => { const s = document.querySelector('#siteBox [data-p="car.seats"]'); s.value = '4'; s.dispatchEvent(new Event('change')); }); await attend(k);
      ok(await ed(p, `ED.E('S_ROWS+":"+RES_N')`) === '4:4', 'places : 4 places l\'une derrière l\'autre = 4 rangées d\'une place, 4 lapbars (défaut reproduit)');
      await onglet('train');
      ok(await p.evaluate(() => !document.querySelector('#siteBox [data-p="car.inline"]') && !document.querySelector('#siteBox [data-p="car.abreast"]')), 'places : plus de case « l\'une derrière l\'autre » ni de « côte à côte » (une seule commande)');
      k = await ed(p, `ED.chargements()`);
      await p.evaluate(() => { const s = document.querySelector('#siteBox [data-p="car.rows"]'); s.value = '2'; s.dispatchEvent(new Event('change')); }); await attend(k);
      const c = (await site()).car || {};
      ok(c.rows === 2 && c.seats === 4 && c.inline === undefined && await ed(p, `ED.E('S_ROWS+":"+S_COLS+":"+RES_PER+":"+RES_N')`) === '2:2:row:2', 'places : 2 rangées de 2 places = 2 lapbars, ancien « l\'une derrière l\'autre » retiré', c);
      k = await ed(p, `ED.chargements()`); await onglet('train'); await p.evaluate(() => { document.querySelector('#siteBox [data-rev="car.rows"]').click(); }); await attend(k);
      k = await ed(p, `ED.chargements()`); await onglet('train'); await p.evaluate(() => { document.querySelector('#siteBox [data-rev="car.seats"]').click(); }); await attend(k);
      ok(!(await site()).car, 'places : Origine (rangées, places) : plus aucun réglage de wagon');
    }
    ok(!errors.length, 'lift : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    await p.close();
  } catch (e) { ok(false, 'lift : ' + (e && e.message || e)); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  console.log(el + ' (type et vitesse du lift, disposition des places) :\n  ' + out.join('\n  '));
  return fail;
};
