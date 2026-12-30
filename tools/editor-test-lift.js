'use strict';
/* Bloc « lift » de tools/editor-test.js (propriétaire 10/12) : node tools/editor-test.js --seulement=lift (un seul éditeur à la fois, port 8791 ; Zeus du dépôt de jeu lu, rien n'est enregistré).
   Vérifie : fenêtre du lift (clic sur le lift) : type « Chaîne » / « Roues de traction » (GAME.site.lift.type, appliqué à chaud, sans rechargement), curseur de vitesse borné
   (GAME.site.lift.v), « Origine » ; section « Attraction » : places côte à côte par rangée (GAME.site.car.cols), lap bars par place, rangée, groupe à la suite ou wagon (car.restraintPer, car.group), aperçu du wagon, Origine. */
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
    // disposition des places (Attraction, propriétaire 18/12) : « Places côte à côte par rangée » (car.cols) et « Une lap bar pour » (car.restraintPer, car.group), aperçu du wagon
    const attend = async k => { await p.waitForFunction(k => ED.chargements() > k && ED.ready && ED.isReady(), k, { timeout: 60000 }); await sleep(500); };
    const choisir = async (pl, v) => { const k = await ed(p, `ED.chargements()`); await p.locator(`#siteBox select[data-pl="${pl}"]`).selectOption(v); await attend(k); await onglet('train'); }; // liste choisie dans la fenêtre (comme à la souris)
    const apercu = () => p.evaluate(() => { const s = document.querySelector('#siteBox #carApercu'); return s ? { places: s.querySelectorAll('rect[fill="#1f2126"]').length, barres: s.querySelectorAll('rect[fill="#c8a35c"]').length, bras: s.querySelectorAll('line').length } : null; });
    const opts = pl => p.evaluate(pl => Array.from(document.querySelectorAll(`#siteBox select[data-pl="${pl}"] option`)).map(o => o.value).join(), pl);
    await onglet('train');
    ok(await opts('cols') === '1,2' && await opts('bar') === 'seat,car' && await ed(p, `ED.E('RES_PER+":"+RES_N')`) === 'seat:2' && (await apercu() || {}).places === 2, 'places : listes « Places côte à côte par rangée » (1 ou 2) et « Une lap bar pour », aperçu de 2 places ; Zeus inchangé (lapbar par place, 2 par wagon)');
    { let k = await ed(p, `ED.chargements()`); await p.evaluate(() => { const s = document.querySelector('#siteBox [data-p="car.seats"]'); s.value = '4'; s.dispatchEvent(new Event('change')); }); await attend(k); await onglet('train'); }
    ok(await opts('cols') === '1,2,3,4', 'places : 4 places par wagon : 1 à 4 côte à côte proposés');
    await choisir('cols', '1');
    ok(await opts('bar') === 'seat,g2,car' && await ed(p, `ED.E('S_ROWS+":"+S_COLS+":"+S_INL')`) === '4:1:true', 'places : 1 côte à côte = 4 places en ligne ; lap bar pour : chaque place, chaque paire de places à la suite, tout le wagon (choix possibles seulement)');
    await choisir('bar', 'g2');
    const c = (await site()).car || {}, ap = await apercu() || {};
    ok(c.seats === 4 && c.cols === 1 && c.restraintPer === 'group' && c.group === 2 && c.rows === undefined && await ed(p, `ED.E('RES_PER+":"+RES_GRP+":"+RES_N+":"+RES_BARS.map(b=>b.seats.join("")).join("|")')`) === 'group:2:2:01|23', 'places : « chaque paire de places à la suite » écrit (cols 1, restraintPer group, group 2) : 2 lap bars par wagon, places 1-2 et 3-4', c);
    ok(ap.places === 4 && ap.barres === 2 && ap.bras === 4, 'places : aperçu du wagon : 4 places en ligne, 2 lap bars avec leurs bras', ap);
    const vu = await ed(p, `ED.E('(()=>{let n=0;const o=drawResGroup;window.drawResGroup=function(){n++;return o.apply(this,arguments);};const t=trains.find(q=>q.st==="station")||trains[0];const f=frameAt(t.s-CAR/2,mkF());cam.g=null;cam.follow=-1;cam.x=f.p.x;cam.z=f.p.z;cam.s=14;render(1/30);window.drawResGroup=o;return n;})()')`);
    ok(vu > 0 && vu % 2 === 0, 'places : dans le jeu, deux lap bars de paire par wagon dessiné (' + vu + ' barres)');
    const avert = () => p.evaluate(() => !!Array.from(document.querySelectorAll('#siteBox .note.warn')).find(e => /trop court/.test(e.textContent)));
    ok(await avert(), 'places : wagon de 1,25 m trop court pour 4 places en ligne : avertissement et longueur conseillée');
    { const k = await ed(p, `ED.chargements()`); await p.evaluate(() => { const s = document.querySelector('#siteBox [data-p="car.len"]'); s.value = '2.5'; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); }); await attend(k); await onglet('train'); }
    ok(!await avert() && (await site()).car.len === 2.5, 'places : wagon allongé à 2,5 m : plus d\'avertissement');
    if (process.env.CAPT) { await p.locator('#siteBox #carNote').scrollIntoViewIfNeeded(); await sleep(200); await p.locator('#mSel .box').screenshot({ path: process.env.CAPT + '-fenetre.png' }); } // capture facultative de la fenêtre (CAPT=<préfixe>)
    await choisir('cols', '2');
    ok((await site()).car.restraintPer === 'seat' && (await site()).car.group === undefined && await opts('bar') === 'seat,row,car', 'places : 2 côte à côte (2 rangées) : la paire en ligne devenue impossible est remplacée par une lap bar par place ; choix : place, rangée, wagon');
    await choisir('bar', 'row');
    ok(await ed(p, `ED.E('S_ROWS+":"+S_COLS+":"+RES_PER+":"+RES_N')`) === '2:2:row:2' && (await apercu() || {}).barres === 2, 'places : 2 rangées de 2 côte à côte, une lap bar par rangée (2 par wagon)');
    { let k = await ed(p, `ED.chargements()`); await p.click('#siteBox [data-plrev="bar"]'); await attend(k); await onglet('train');
      k = await ed(p, `ED.chargements()`); await p.click('#siteBox [data-plrev="cols"]'); await attend(k); await onglet('train');
      k = await ed(p, `ED.chargements()`); await p.evaluate(() => { document.querySelector('#siteBox [data-rev="car.seats"]').click(); }); await attend(k); await onglet('train');
      k = await ed(p, `ED.chargements()`); await p.evaluate(() => { document.querySelector('#siteBox [data-rev="car.len"]').click(); }); await attend(k); }
    ok(!(await site()).car && await ed(p, `ED.E('RES_PER+":"+RES_N')`) === 'seat:2', 'places : « Origine » (lap bars, disposition, places) : plus aucun réglage de wagon, Zeus d\'origine');
    { // ancien fichier : « l'une derrière l'autre » (inline) sans cols : lu comme avant (4 rangées d'une place, une lapbar par place pour le bois)
      await ed(p, `ED.E('(GM.site=GM.site||{},GM.site.car=Object.assign(GM.site.car||{},{inline:true}),0)')`);
      await onglet('train'); const k = await ed(p, `ED.chargements()`);
      await p.evaluate(() => { const s = document.querySelector('#siteBox [data-p="car.seats"]'); s.value = '4'; s.dispatchEvent(new Event('change')); }); await attend(k);
      ok(await ed(p, `ED.E('S_ROWS+":"+RES_N')`) === '4:4', 'places : ancien « l\'une derrière l\'autre » (inline) lu comme avant (4 rangées d\'une place, 4 lapbars)');
      let k2 = await ed(p, `ED.chargements()`); await onglet('train'); await p.click('#siteBox [data-plrev="cols"]'); await attend(k2);
      k2 = await ed(p, `ED.chargements()`); await onglet('train'); await p.evaluate(() => { document.querySelector('#siteBox [data-rev="car.seats"]').click(); }); await attend(k2);
      ok(!(await site()).car, 'places : « Origine » retire aussi l\'ancien réglage inline'); }
    // dimensions du train et de la voie acier (propriétaire 30/12) : longueur du wagon et écartement des rails, onglet « Train » ; Goudurix (acier), rien n'est enregistré
    if (fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', 'goudurix.js'))) {
      await p.goto(BASE + '/editor/?site=parc/asterix/goudurix'); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500);
      const regle = async (c, v) => { await onglet('train'); const k = await ed(p, `ED.chargements()`); await p.evaluate(([c, v]) => { const s = document.querySelector(`#siteBox [data-p="${c}"]`); s.value = v; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); }, [c, v]); await attend(k); };
      const d0 = await ed(p, `ED.E('STL_GAUGE+":"+CAR')`); await regle('track.gauge', '0.8'); await regle('car.len', '1.1');
      ok(d0.startsWith('1.24:') && (await site()).track.gauge === .8 && (await site()).car.len === 1.1 && await ed(p, `ED.E('STL_GAUGE+":"+CAR')`) === '0.8:1.1', 'train : écartement des rails et longueur du wagon réglés (GAME.site.track.gauge, car.len) et appliqués');
      for (const c of ['track.gauge', 'car.len']) { await onglet('train'); const k = await ed(p, `ED.chargements()`); await p.evaluate(c => document.querySelector(`#siteBox [data-rev="${c}"]`).click(), c); await attend(k); }
      ok(!(await site()).track && await ed(p, `ED.E('STL_GAUGE+":"+CAR')`) === d0, 'train : « Origine » rend les deux valeurs de départ'); }
    ok(!errors.length, 'lift : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    await p.close();
  } catch (e) { ok(false, 'lift : ' + (e && e.message || e)); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  console.log(el + ' (type et vitesse du lift, disposition des places) :\n  ' + out.join('\n  '));
  return fail;
};
