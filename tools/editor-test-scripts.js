'use strict';
/* Bloc « scripts » de tools/editor-test.js (propriétaire 24/12, docs/ref/scripts.md) : node tools/editor-test.js --seulement=scripts
   Dans une copie jetable du dépôt de jeu : capteur posé par un clic sur la voie, glissé le long de la voie, renommé ; script créé, blocs ajoutés (frein, attente, si), déplacés, retirés ;
   données valables, appliquées sans recharger le jeu ; état en direct ; annuler ; capteur utilisé non supprimable. */
module.exports = async function scripts(T) {
  const { browser, ROOT, BASE, lancer, ed, sleep } = T, fs = require('fs'), path = require('path'), os = require('os'), S = require('../editor/schema.js');
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
  const el = 'goudurix', D = path.join('lieux', 'parc', 'asterix'); if (!fs.existsSync(path.join(ROOT, D, el + '.data.js'))) return 0;
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'scripts-')); fs.mkdirSync(path.join(TMP, D), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'jeu.html'), path.join(TMP, 'jeu.html')); fs.copyFileSync(path.join(ROOT, 'lieux/index.js'), path.join(TMP, 'lieux/index.js'));
  for (const f of fs.readdirSync(path.join(ROOT, D))) if ((f.startsWith(el + '.') && f !== el + '.game.js') || f === 'lieu.js') fs.copyFileSync(path.join(ROOT, D, f), path.join(TMP, D, f));
  const si = lancer({ T2Z_ROOT: TMP });
  try {
    await si.pret; const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    const pret = () => p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await pret(); await sleep(500); const n0 = await ed(p, 'ED.chargements()');
    const def = async () => ((await ed(p, 'ED.draft().site')) || {}).scripts || {}, clic = async s => { await p.click(s); await sleep(200); };
    const choix = async (s, v) => { await p.selectOption(s, v); await sleep(200); };
    // la carte montre la voie à droite de la fenêtre ; pt(d) : point de la voie, d m après la fin du premier frein
    await p.evaluate(() => { ED.E('(()=>{const q=frameAt((BLK[0]+20)%L,mkF()).p;act("speed",0);cam.g=null;cam.follow=-1;cam.key="";cam.s=9;cam.x=q.x;cam.z=q.z;})()'); ED.bloc('secScripts'); }); await sleep(300);
    const pt = async d => { const q = await ed(p, `ED.E('(()=>{const q=frameAt((BLK[0]+20+${d})%L,mkF()).p;return [q.x,q.z];})()')`); return p.evaluate(q => ED.toScr(q[0], q[1]), q); };
    { const b = await p.locator('#mSel .box').boundingBox(), h = await p.locator('#mSel .hd').boundingBox(); await p.mouse.move(h.x + 60, h.y + 10); await p.mouse.down(); await p.mouse.move(80, 20, { steps: 5 }); await p.mouse.up(); await sleep(150); void b; } // fenêtre écartée à gauche
    await clic('#scCap'); let q = await pt(0); await p.mouse.click(q[0], q[1]); await sleep(400); let d = await def();
    ok(d.capteurs && d.capteurs.length === 1 && d.capteurs[0].id === 'c1' && !(await p.locator('#scriptsBox .err').count()), 'capteur posé par un clic sur la voie ' + JSON.stringify(d.capteurs));
    await clic('#scNeuf'); await choix('.scp [data-add=""]', 'frein'); await choix('.scp [data-add=""]', 'attends'); await choix('.scp [data-add=""]', 'si'); await choix('.scp [data-add="2.a."]', 'attends');
    await choix('.scp .scb[data-ch="0"] [data-k="e"]', 'un'); await clic('.scp .scb[data-ch="1"] > .scl [data-mv="-1"]'); d = await def();
    const L = d.liste && d.liste[0] || {}; ok(L.quand && L.quand.q === 'arrive' && L.quand.c === 'c1' && L.blocs.map(b => b.b).join() === 'attends,frein,si' && L.blocs[1].e === 'un' && L.blocs[2].alors.length === 1, 'script composé : ' + JSON.stringify(L));
    await choix('.scp [data-add=""]', 'moteur'); await choix('.scp .scb[data-ch="3"] [data-k="e"]', 'ar'); await p.fill('.scp .scb[data-ch="3"] [data-k="s"]', '1.5'); await p.press('.scp .scb[data-ch="3"] [data-k="s"]', 'Tab'); await sleep(200);
    { const b = (await def()).liste[0].blocs[3]; ok(JSON.stringify(b) === '{"b":"moteur","z":"B1","e":"ar","s":1.5}', 'bloc « faire reculer pendant 1,5 s » ' + JSON.stringify(b)); }
    { const v = S.validate(await ed(p, 'ED.draft()')); ok(!v.errors.length, 'données valables ' + v.errors.join(' | ')); }
    ok(await ed(p, 'ED.chargements()') === n0 && await ed(p, "ED.E('SITE.scripts.liste.length===1')"), 'appliqué à chaud, sans recharger le jeu');
    await clic('#scriptsBox [data-c] [data-sup]'); ok((await def()).capteurs.length === 1 && /sert dans un script/.test(await p.textContent('#scMsg')), 'capteur utilisé : pas supprimé, raison écrite');
    await clic('.scp .scb[data-ch="2"] > .scl [data-del]'); await clic('#scUndo'); ok((await def()).liste[0].blocs.length === 4, 'bloc retiré puis Annuler : rendu');
    await choix('.scp [data-q][data-k="q"]', 'depart'); await choix('.scp .scb[data-ch="1"] [data-k="e"]', 'serre'); await p.evaluate(() => ED.E('for(let i=0;i<5;i++)step(.05)')); await sleep(500);
    ok(await p.evaluate(() => document.querySelector('.scb.on') && document.querySelector('.scb.on').dataset.ch) === '0', 'bloc en cours encadré pendant que le jeu tourne');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    // simulation (propriétaire, 29/12) : train fictif glissé sur la carte, zones et actions en direct
    await clic('#siOn'); await p.evaluate(() => { const i = document.querySelector('#siS'); i.value = ED.E('BLK[0]+20'); ED.E('simPose(0,BLK[0]+22)'); }); await sleep(250);
    { const x0 = await ed(p, "ED.E('SIM.V[0].s')"), m = await pt(1), k = await pt(9); await p.mouse.move(m[0], m[1]); await p.mouse.down(); await p.mouse.move((m[0] + k[0]) / 2, (m[1] + k[1]) / 2, { steps: 4 }); await p.mouse.move(k[0], k[1], { steps: 4 }); await p.mouse.up(); await sleep(300);
      const x1 = await ed(p, "ED.E('SIM.V[0].s')"); ok(x1 - x0 > 4 && x1 - x0 < 10 && await p.isVisible('#simBox') && await p.locator('#siZ span').count() > 1, 'simulation : train glissé le long de la voie, zones affichées ' + JSON.stringify([x0, x1])); }
    // le script serre à 2 s de simulation : attendre (10 s au plus) au lieu de regarder à un instant qui dépend de la machine
    for (let q = 0; q < 100 && !(/activé/.test(await p.textContent('#siLog'))); q++) await sleep(100);
    ok(/activé/.test(await p.textContent('#siLog')) && await ed(p, "ED.E('simVue().Z.find(z=>z.id===\"B1\").e')") === 'serre', 'simulation : frein activé par le script, écrit et en rouge'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '-sim.png') });
    await clic('#siOff'); ok(await ed(p, "ED.E('SIM===null')") && !(await p.locator('#simBox').count()), 'simulation fermée');
    q = await pt(0); const r = await pt(5); await p.keyboard.press('Escape'); await sleep(150); const a0 = (await def()).capteurs[0]; await p.mouse.move(q[0], q[1]); await p.mouse.down(); await p.mouse.move((q[0] + r[0]) / 2, (q[1] + r[1]) / 2, { steps: 3 }); await p.mouse.move(r[0], r[1], { steps: 3 }); await p.mouse.up(); await sleep(300);
    const a1 = (await def()).capteurs[0]; ok(Math.abs(Math.hypot(a1.x - a0.x, a1.z - a0.z) - 5) < .6, 'capteur glissé de 5 m le long de la voie ' + JSON.stringify([a0, a1]));
    await p.mouse.click(r[0], r[1]); await sleep(300); await p.fill('#scNom', 'Sortie du frein'); await p.press('#scNom', 'Enter'); await sleep(200); ok((await def()).capteurs[0].name === 'Sortie du frein', 'clic sur le capteur : fenêtre, renommé');
    ok(!errors.length, 'aucune erreur de page ' + errors.slice(0, 3).join(' | ')); await p.close();
  } catch (e) { ok(false, 'scripts : ' + String(e && e.message || e).split('\n')[0]); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } fs.rmSync(TMP, { recursive: true, force: true }); }
  console.log(el + ' (scripts) :\n  ' + out.join('\n  '));
  return fail;
};
