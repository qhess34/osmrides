'use strict';
const vuBloc = async (pg, q) => { await pg.evaluate(q => window.ED.montre(q), q); return q; }; // bloc du panneau ouvert en fenêtre avant un clic (propriétaire 15/12)
/* Bloc « rechargement » de tools/editor-test.js (propriétaire 07/12 : « ne pas rafraîchir la page lors des modifications sur l'éditeur ») : node tools/editor-test.js --seulement=rechargement
   (un seul éditeur à la fois, port 8791 ; dépôt de jeu jetable conseillé : JEU=<copie>). Pour chaque modification (horaires du lieu, étiquette, cadrage, nom et couleur d'un train, zone de freinage,
   barrière, entrée de la file, paramètre de l'attraction, décor image) : le jeu affiché n'est PAS rechargé (marqueur window.__vivant gardé, compteur de chargements du cadre inchangé) et
   reflète le changement. Puis une modification qui exige une reconstruction (sous-type) : un seul chargement, ancien jeu affiché et réglable jusqu'à l'échange (bloc « echange »), caméra, zoom, sélection et heure de jeu gardés. */
module.exports = async function rechargement(T) {
  const { browser, ROOT, BASE, startServer, stopServer, gp, ed, drag, sleep } = T, fs = require('fs'), path = require('path'), os = require('os');
  const id = 'goudurix', out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
  if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.js'))) return 0;
  const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null, LIEU_F = path.join(ROOT, 'lieux', 'parc', 'asterix', 'lieu.js'), lieuHad = fs.existsSync(LIEU_F) ? fs.readFileSync(LIEU_F, 'utf8') : null;
  const DIR = path.join(ROOT, 'img', 'decors'), dirHad = fs.existsSync(DIR), nom = 'essai-chaud-' + process.pid + '.svg', tmp = path.join(os.tmpdir(), nom);
  fs.writeFileSync(tmp, '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><rect width="200" height="100" fill="#8f897d"/></svg>');
  try {
    await startServer();
    const p = await browser.newPage({ viewport: { width: 1200, height: 760 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    const rdn = () => p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
    await p.goto(BASE + '/editor/?site=parc/asterix/' + id); await rdn(); await sleep(300);
    await ed(p, `ED.E('window.__vivant=1')`); const n0 = await ed(p, `ED.chargements()`);
    const vivant = async () => (await ed(p, `ED.E('window.__vivant')`)) === 1 && (await ed(p, `ED.chargements()`)) === n0 && await ed(p, `ED.ready`);
    const change = (sel, v) => p.evaluate(([s, v]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('change')); }, [sel, v]);
    const esc = async () => { await p.keyboard.press('Escape'); await sleep(80); };
    const onglet = async t => { await esc(); await p.click('#bAttr'); await p.click(`#mSel [data-atab="${t}"]`); await sleep(150); }; // fenêtre « Attraction » (14/12)

    // horaires du lieu : écran « Jeu » (jeu gardé caché), ouverture changée, retour à l'attraction : jeu gardé, horaires appliqués
    await p.click('#bJeu'); await p.click('button[data-page="parc/asterix"] >> nth=0'); await p.click('[data-ltab="hor"]'); await p.waitForSelector('section.lieu[data-l="parc/asterix"] select[data-h="open"]');
    await change('section.lieu[data-l="parc/asterix"] select[data-h="open"]', '09:00'); await p.waitForFunction(() => /Enregistré/.test(document.getElementById('jeuBox').textContent), null, { timeout: 10000 });
    await p.click('[data-ltab="att"]'); await p.click(`.carte[data-l="parc/asterix"][data-e="${id}"] button[data-act="edit"]`); await rdn();
    ok(await vivant() && (await ed(p, `ED.E('T_OPEN')`)) === 540, 'rechargement : horaires du lieu (ouverture 9:00) : écran « Jeu » puis retour, jeu gardé, horloge du jeu à 9:00 sans recharger');

    // cadrage : rectangle de départ glissé (limites inchangées)
    await p.click(await vuBloc(p, '#bVueSel')); await sleep(250); const V0 = await ed(p, `ED.E('({x:VIEW.x,z:VIEW.z,w:VIEW.w,h:VIEW.h})')`), c0 = await ed(p, `ED.toScr(${V0.x - V0.w / 4},${V0.z + V0.h / 4})`);
    await drag(p, c0, [c0[0] + 40, c0[1]]); await sleep(150); const V1 = await ed(p, `ED.E('({x:VIEW.x,z:VIEW.z,c:CAMS.vue.x})')`);
    ok(await vivant() && V1.x > V0.x + 1 && V1.c === V1.x && (await ed(p, `ED.sel()&&ED.sel().t`)) === 'secCadrage', 'rechargement : cadrage de départ glissé, appliqué au jeu (VIEW, caméra « vue ») sans recharger, sélection gardée ' + JSON.stringify([V0, V1]));
    await p.click(await vuBloc(p, '#bVueSel')); await sleep(100);

    // train : nom et couleur
    await onglet('trains'); const col = await p.evaluate(() => [...document.querySelectorAll('#siteBox .trow[data-i="0"] [data-tf="col"] option')].map(o => o.value).find(v => v !== document.querySelector('#siteBox .trow[data-i="0"] [data-tf="col"]').value));
    await change('#siteBox .trow[data-i="0"] [data-tf="name"]', 'Essai chaud'); await change('#siteBox .trow[data-i="0"] [data-tf="col"]', col);
    ok(await vivant() && (await ed(p, `ED.E('[trains[0].name,trains[0].col]')`)).join() === 'Essai chaud,' + col, 'rechargement : nom et couleur du train 1 appliqués au train du jeu sans recharger');

    // zone de freinage : vitesse limite (fenêtre de la zone)
    const Z = (await ed(p, `ED.freins.info()`)).zones[0]; await ed(p, `ED.freins.show('${Z.id}')`); await sleep(200);
    await change('#mSel [data-fr="trim"]', 4.5);
    ok(await vivant() && (await ed(p, `ED.E('(ZONES.find(z=>z.id==="${Z.id}").trim||{}).v')`)) === 4.5 && await ed(p, `ED.modal()`) && (await ed(p, `ED.sel().id`)) === Z.id, `rechargement : ${Z.name} vitesse limite 4,5 m/s appliquée au moteur sans recharger, fenêtre gardée`);
    await esc();

    // barrière : ajoutée sur la file
    const g0 = (await ed(p, `ED.gates()`)).length, q = await ed(p, `ED.E('(()=>{const P=SEGS[0].P;return [(P[0][0]+P[1][0])/2,(P[0][1]+P[1][1])/2];})()')`);
    await ed(p, `(()=>{const c=ED.E('cam');c.g=null;c.follow=-1;c.key='';c.x=${q[0]};c.z=${q[1]};c.s=14;})()`); await sleep(200);
    await p.click('#bAddGate'); const qs = await ed(p, `ED.toScr(${q[0]},${q[1]})`); await p.mouse.click(qs[0], qs[1]); await sleep(200); await esc();
    ok(await vivant() && (await ed(p, `ED.gates()`)).length === g0 + 1 && (await ed(p, `ED.E('BARS.length')`)) === g0 + 1, 'rechargement : barrière ajoutée sur la file, active dans le jeu sans recharger');

    // entrée de la file : poignée glissée (seule façon de la régler, propriétaire 08/12)
    const Q0 = await ed(p, `ED.qe()`), L = +Math.min(Q0.max, Q0.calc.len + 1.5).toFixed(1), ta = Q0.ang * Math.PI / 180, tq = [Q0.o[0] + Math.cos(ta) * L, Q0.o[1] + Math.sin(ta) * L];
    await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${(Q0.o[0] + tq[0]) / 2};cam.z=${(Q0.o[1] + tq[1]) / 2};cam.s=16;0')`); await sleep(100);
    await drag(p, await ed(p, `ED.toScr(${Q0.end.join(',')})`), await ed(p, `ED.toScr(${tq.join(',')})`)); await sleep(300);
    const Q1 = await ed(p, `ED.qe()`);
    ok(await vivant() && Q1.game && Math.abs(Q1.want - L) < .2 && (await ed(p, `ED.E('QWP.length>0&&QS.mouthAt[0]===queueEntry().end[0]')`)), 'rechargement : entrée de la file réglée (' + L + ' m), recalculée et redessinée sans recharger ' + JSON.stringify([Q1.len, Q1.want]));

    // paramètre de l'attraction : roulement (physique)
    await onglet('phys'); await change('#siteBox [data-p="phys.roll"]', .11); await esc();
    ok(await vivant() && (await ed(p, `ED.E('PH.roll')`)) === .11, 'rechargement : paramètre de l\'attraction (roulement 0,11) appliqué au moteur sans recharger');

    // décor image : choisi, posé au clic
    await p.setInputFiles('#decFile', tmp); await p.waitForFunction(() => /Cliquer sur la carte/.test((document.getElementById('decMsg') || {}).textContent || ''), null, { timeout: 10000 });
    await p.mouse.click(qs[0] + 60, qs[1] + 40); await sleep(250); await esc();
    ok(await vivant() && (await ed(p, `ED.decors.list().length`)) === 1 && (await ed(p, `ED.E('GM.decors.length')`)) === 1, 'rechargement : décor image posé, dessiné par le jeu sans recharger');

    // reconstruction (sous-type) : un seul chargement discret, jeu toujours affiché, caméra, zoom, sélection, heure de jeu gardés
    await ed(p, `ED.freins.show('${Z.id}')`); await sleep(200); await esc();
    await ed(p, `(()=>{const c=ED.E('cam');c.x+=3;c.z-=2;c.s=11.5;ED.E('G.time=700');})()`); const cam0 = await ed(p, `ED.E('({x:cam.x,z:cam.z,s:cam.s})')`);
    const k0 = await ed(p, `ED.E('SITE.kind')`), k1 = k0 === 'steel' ? 'wood' : 'steel';
    await onglet('gen'); await change('#siteBox [data-p="kind"]', k1); const garde = await p.evaluate(() => ED.isReady() && !ED.ready); // l'ancien jeu reste affiché et réglable pendant que le nouveau se prépare
    await p.waitForFunction(n => window.ED.chargements() === n + 1 && window.ED.ready, n0, { timeout: 60000 }); await sleep(300);
    const cam1 = await ed(p, `ED.E('({x:cam.x,z:cam.z,s:cam.s})')`), st = await ed(p, `ED.E('({kind:SITE.kind,time:G.time,viv:window.__vivant})')`);
    ok(await ed(p, `(()=>{const C=Object.values(window.__t2zTexC||{});return C.length>0&&C.every(c=>c.ownerDocument===document);})()`), 'rechargement : textures du sol gardées par la page de l\'éditeur (créées par le cadre, le sol disparaissait après une reconstruction)');
    ok(st.kind === k1 && garde && await p.evaluate(() => document.querySelectorAll('#stage iframe').length === 1) && Math.abs(cam1.x - cam0.x) < .01 && Math.abs(cam1.z - cam0.z) < .01 && Math.abs(cam1.s - cam0.s) < .01
      && (await ed(p, `ED.sel()&&ED.sel().t+':'+ED.sel().tab`)) === 'attr:gen' && await ed(p, `ED.modal()`) && st.time === 700 && (await ed(p, `ED.dernier.reconstruire.join()`)) === 'site.kind',
      'rechargement : sous-type changé : reconstruction discrète (un chargement, ancien jeu affiché jusqu\'à l\'échange), caméra, zoom, sélection (fenêtre « Attraction » rouverte) et heure de jeu gardés ' + JSON.stringify([cam0, cam1, st]));
    await p.close();
  } finally {
    await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id));
    if (lieuHad != null) fs.writeFileSync(LIEU_F, lieuHad);
    for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR) : []) if (f.startsWith('essai-chaud-' + process.pid)) fs.unlinkSync(path.join(DIR, f));
    if (!dirHad && fs.existsSync(DIR) && !fs.readdirSync(DIR).length) { fs.rmdirSync(DIR); try { fs.rmdirSync(path.dirname(DIR)); } catch (e) { } } try { fs.unlinkSync(tmp); } catch (e) { }
  }
  ok(!errors.length, 'rechargement : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(id + ' (sans rechargement) :\n  ' + out.join('\n  '));
  return fail;
};
