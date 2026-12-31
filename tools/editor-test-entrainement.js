'use strict';
/* Bloc « entrainement » de tools/editor-test.js (propriétaire 11/12 : « choisir roues ou lift sur les zones de frein et la station ») : node tools/editor-test.js --seulement=entrainement
   (un seul éditeur à la fois, port 8791 ; Zeus du dépôt de jeu lu, rien n'est enregistré). Vérifie : fenêtre d'une zone de freinage (liste « Entraînement » : Aucun / Roues de traction /
   Lift à chaîne, curseurs de vitesse et d'accélération bornés), choix écrit dans GAME.site.zones.<z>.drive et appliqué à chaud (moteur, dessin), « Aucun » = false, « Origine » ;
   fenêtre de la gare : même liste, GAME.site.station.drive appliqué à chaud ; schéma valide. */
module.exports = async function entrainement(T) {
  const { browser, ROOT, BASE, lancer, ed, sleep } = T, fs = require('fs'), path = require('path'), S = require('../editor/schema.js');
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
  const el = 'zeus'; if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', el + '.js'))) return 0;
  const si = lancer({});
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500);
    const n0 = await ed(p, `ED.chargements()`), site = async () => (await ed(p, `ED.draft().site`)) || {}, F = await ed(p, 'ED.freins.info()'), z = F.zones[0];
    const btn = async v => { await p.click(`#selBox [data-fb="drive"][data-v="${v}"]`); await sleep(400); };
    const curseur = async (k, v) => { await p.evaluate(([k, v]) => { const r = document.querySelector(`#selBox [data-fr="${k}"]`); r.value = String(v); r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }, [k, v]); await sleep(400); };
    const eng = id => ed(p, `ED.E('(()=>{const Z=ZONES.find(o=>o.id==="${id}"),b=BZ.find(o=>o.id==="${id}");return {drv:Z.drv,drive:!!Z.drive,bd:b&&b.drv&&b.drv.type,ty:!!(b&&b.us||[]).some(u=>u.ty),st:STDRV};})()')`);
    // zone de freinage
    await ed(p, `ED.freins.show('${z.id}')`); await sleep(300);
    await btn('auto'); // part de « Non précisé », quel que soit le réglage de l'attraction dans le dépôt de jeu
    const opts = await p.evaluate(() => [...document.querySelectorAll('#selBox [data-fb="drive"]')].map(b => b.dataset.v + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join());
    ok(await ed(p, 'ED.modal()') && opts === 'auto*,none,tyre,chain' && await p.locator('#selBox [data-fr="dv"]').count() === 1 && await p.locator('#selBox [data-fr="da"]').count() === 1 && !(await p.$('#selBox input[type=number],#selBox input[type=text]')),
      `${z.name} : fenêtre : « Entraînement » Non précisé / Aucun / Roues de traction / Lift à chaîne, curseurs de vitesse et d'accélération, aucun champ à saisir (${opts})`);
    await btn('chain'); let e = await eng(z.id);
    ok((await site()).zones[z.id].drive === 'chain' && e.drv.type === 'chain' && e.drv.v === 3 && e.bd === 'chain' && !e.ty && await ed(p, `ED.chargements()`) === n0 && await ed(p, 'ED.modal()'),
      `${z.name} : « Lift à chaîne » écrit (drive 'chain'), 3 m/s par défaut (ESTIMÉ), chaîne dessinée à la place des roues, appliqué à chaud, fenêtre gardée`);
    ok(await p.getAttribute('#selBox [data-fr="dv"]', 'max') === '12' && await p.getAttribute('#selBox [data-fr="dv"]', 'min') === '1', `${z.name} : vitesse d'entraînement bornée (1 à 12 m/s, ESTIMÉ)`);
    await curseur('dv', 5); e = await eng(z.id);
    ok(JSON.stringify((await site()).zones[z.id].drive) === '{"type":"chain","v":5}' && e.drv.v === 5 && /5 m\/s/.test(await p.textContent('#selBox')), `${z.name} : curseur : chaîne à 5 m/s écrite ({type, v}), appliquée, affichée`);
    const v1 = S.validate(await ed(p, 'ED.draft()'), { blocs: F.zones.length }); ok(!v1.errors.length, `${z.name} : schéma valide (${JSON.stringify((await site()).zones)})` + (v1.errors.length ? ' ' + v1.errors.join(' | ') : ''));
    await btn('none'); e = await eng(z.id);
    ok((await site()).zones[z.id].drive === false && e.drv.type === 'none' && !e.drive && !(await p.locator('#selBox [data-fr="dv"]').count()) && await ed(p, `ED.chargements()`) === n0, `${z.name} : « Aucun (frein seul) » écrit (drive false), plus de curseur ni de moteurs, à chaud`);
    await p.click('#selBox #bFRev'); await sleep(400); e = await eng(z.id);
    ok(!(await site()).zones && e.drv.type === 'tyre' && e.drv.v === 0 && !e.ty, `${z.name} : « Origine » : aucun choix : comportement d'origine, plus aucune roue dessinée (rien d'inventé, 31/12)`);
    await p.keyboard.press('Escape'); await sleep(150);
    // gare
    await ed(p, `ED.freins.show('St')`); await sleep(300);
    ok((await p.textContent('#mSelT')) === 'Attraction' && await ed(p, `ED.sel().tab`) === 'gare' && await p.locator('#selBox [data-fb="drive"]').count() === 4 && await p.isVisible('#selBox [data-fr="stopBack"]'), 'gare : fenêtre « Attraction », onglet « Gare » (14/12) : liste « Entraînement » à côté de l\'arrêt avant la fin de la gare');
    await btn('tyre'); await curseur('dv', 3); e = await eng('St');
    ok(JSON.stringify((await site()).station) === '{"drive":{"type":"tyre","v":3}}' && e.st.type === 'tyre' && e.st.v === 3 && await ed(p, `ED.chargements()`) === n0 && (await p.textContent('#mSelT')) === 'Attraction',
      'gare : roues de traction à 3 m/s écrites (GAME.site.station.drive), appliquées à chaud (STDRV), fenêtre gardée');
    await btn('chain'); e = await eng('St');
    ok((await site()).station.drive === 'chain' && e.st.type === 'chain' && e.bd === 'chain', 'gare : chaîne choisie (vitesse remise au défaut), dessinée');
    const v2 = S.validate(await ed(p, 'ED.draft()'), { blocs: F.zones.length }); ok(!v2.errors.length, 'gare : schéma valide' + (v2.errors.length ? ' ' + v2.errors.join(' | ') : ''));
    await p.click('#selBox #bFRev'); await sleep(400); e = await eng('St');
    ok(!(await site()).station && e.st.v === 0, 'gare : « Origine » : entraînement d\'origine');
    ok(!errors.length, 'entraînement : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    await p.close();
  } catch (e) { ok(false, 'entraînement : ' + (e && e.message || e)); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  console.log(el + ' (entraînement des zones et de la gare) :\n  ' + out.join('\n  '));
  return fail;
};
