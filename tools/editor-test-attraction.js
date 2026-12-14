'use strict';
/* Bloc « attraction » de tools/editor-test.js (propriétaire 08/12 et 14/12 : « passer le max d'éléments du menu de droite de l'éditeur en modales déclenchées au clic sur la carte ») :
   node tools/editor-test.js --seulement=attraction (un seul éditeur à la fois, port 8791). Goudurix (acier, appareil de voie) : panneau allégé (plus d'« Exploitation », d'entrée de la file,
   de liste des barrières, de renvoi « Lift, gare et zones de freinage », de côté du quai ; ni météo, ni orage, ni éclair) ; clic sur la gare = fenêtre « Attraction » à onglets (onglet « Gare ») ;
   un réglage par onglet écrit GAME.site (objectif, nom et couleur d'un train, couleur de la voie, roulement : à chaud ; wagons et sous-type : reconstruction discrète, fenêtre rouverte
   sur le même onglet) ; aucune valeur numérique à saisir ; côté du quai dans la fenêtre du quai ; poste de maintenance glissé sur la carte puis sa fenêtre (Origine). */
module.exports = async function attraction(T) {
  const { browser, ROOT, BASE, startServer, stopServer, gp, ed, drag, sleep } = T, fs = require('fs'), path = require('path');
  const id = 'goudurix', out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
  if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.js'))) return 0;
  const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null; if (had != null) fs.unlinkSync(gp(id));
  try {
    await startServer();
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    const prets = () => p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
    await p.goto(BASE + '/editor/?site=parc/asterix/' + id); await prets(); await sleep(300);
    await ed(p, `ED.E('window.__vivant=1')`); const n0 = await ed(p, `ED.chargements()`);
    const vivant = async () => (await ed(p, `ED.E('window.__vivant')`)) === 1 && (await ed(p, `ED.chargements()`)) === n0;
    const site = () => ed(p, `ED.draft().site||{}`), titre = () => p.textContent('#mSelT'), esc = async () => { await p.keyboard.press('Escape'); await sleep(80); };
    const change = (s, v) => p.evaluate(([s, v]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); }, [s, v]);
    const onglet = async t => { await p.click(`#mSel [data-atab="${t}"]`); await sleep(150); };
    const reconstruit = async (k, f) => { await f(); await p.waitForFunction(k => window.ED.chargements() > k && window.ED.ready && window.ED.isReady(), k, { timeout: 60000 }); await sleep(400); };

    // 1) panneau allégé : « Attraction », accès rapide, ajouts, fichier
    const side = await ed(p, `(()=>{const S=document.getElementById('side'),q=s=>S.querySelectorAll(s).length,t=S.textContent;return {expl:q('#explBox input,#explBox select'),qe:q('#qeBox'),gl:q('#gList'),look:q('#secLook'),site:q('#siteBox,#side [data-p]'),num:q('input[type=number]'),
      renvoi:/Lift, gare et zones de freinage/.test(t),cote:/Côté du quai/.test(t),entree:/Entrée de la file/.test(t),meteo:/orage|éclair|foudre/i.test(t),
      h2:[...S.querySelectorAll('section:not([hidden]) > h2')].map(h=>h.textContent),aj:['bAddGate','bDecAdd','eAdd','bCamAdd'].every(i=>!!document.getElementById(i)),acc:['bLookFile','bLookQuai','bHaut','bVueSel'].every(i=>!!document.getElementById(i))&&q('#freinsBox [data-fsel]')>0};})()`);
    ok(!side.expl && !side.qe && !side.gl && !side.look && !side.site && !side.num && !side.renvoi && !side.cote && !side.entree && !side.meteo && side.aj && side.acc && side.h2.join() === 'Attraction,Accès rapide,Ajouter,Fichier',
      'panneau : « Attraction », « Accès rapide », « Ajouter », « Fichier » ; plus d\'« Exploitation », d\'entrée de la file, de liste des barrières, de renvoi ni de côté du quai ; aucune valeur à saisir ; ni orage ni éclair ' + JSON.stringify(side));

    // 2) clic sur la gare (tronçon d'arrêt) : fenêtre « Attraction », onglet « Gare »
    const F = await ed(p, `ED.freins.info()`), G = F.gare; let pt = null;
    for (let i = 1; i < 10 && !pt; i++) { const q = G.pts[Math.floor(G.pts.length * i / 10)], h = await ed(p, `ED.hit(${q[0]},${q[1]})`); if (h && h.t === 'freins' && h.id === 'St') pt = q; }
    ok(!!pt, 'gare : point cliquable sur le tronçon d\'arrêt');
    if (pt) { await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${pt[0]}+300/9;cam.z=${pt[1]};cam.s=9;0')`); await sleep(150); const q = await ed(p, `ED.toScr(${pt[0]},${pt[1]})`); await p.mouse.click(q[0], q[1]); await sleep(300); }
    const tabs = await ed(p, `ED.onglets()`), s0 = await ed(p, `ED.sel()`);
    ok(s0 && s0.t === 'attr' && s0.tab === 'gare' && await ed(p, `ED.modal()`) && (await titre()) === 'Attraction' && tabs.join() === 'gen,train,trains,look,phys,garage,gare'
      && await p.getAttribute('#mSel [data-atab="gare"]', 'aria-pressed') === 'true' && await p.isVisible('#mSel [data-fr="stopBack"]'), 'gare : clic = fenêtre « Attraction » à onglets (' + tabs.join(', ') + '), onglet « Gare » ouvert');
    // 3) un réglage par onglet
    await onglet('gen'); await change('#mSel [data-n="goal"]', 780); await sleep(300);
    ok((await site()).goal === 780 && await ed(p, `ED.E('SITE.goal')`) === 780 && await vivant() && (await ed(p, `ED.sel().tab`)) === 'gen' && await ed(p, `ED.modal()`), 'Général : objectif 780 (curseur) écrit et appliqué à chaud, fenêtre gardée');
    await onglet('trains'); const col = await p.evaluate(() => [...document.querySelectorAll('#siteBox .trow[data-i="0"] [data-tf="col"] option')].map(o => o.value).find(v => v !== document.querySelector('#siteBox .trow[data-i="0"] [data-tf="col"]').value));
    await change('#siteBox .trow[data-i="0"] [data-tf="name"]', 'Essai fenêtre'); await sleep(250); await change('#siteBox .trow[data-i="0"] [data-tf="col"]', col); await sleep(300);
    ok((await site()).trains[0].name === 'Essai fenêtre' && (await ed(p, `ED.E('[trains[0].name,trains[0].col]')`)).join() === 'Essai fenêtre,' + col && await vivant(), 'Trains : nom et couleur du train 1 écrits et appliqués à chaud');
    await onglet('look'); await change('#siteBox [data-p="track.spine"]', '#4d525a'); await sleep(300);
    ok((await site()).track && (await site()).track.spine === '#4d525a' && await ed(p, `ED.E('SITE.track.spine')`) === '#4d525a' && await vivant(), 'Apparence : couleur de la poutre écrite et appliquée à chaud');
    await onglet('phys'); await change('#siteBox [data-p="phys.roll"]', .12); await sleep(300);
    ok((await site()).phys.roll === .12 && await ed(p, `ED.E('PH.roll')`) === .12 && await vivant() && await p.getAttribute('#siteBox [data-p="phys.roll"]', 'type') === 'range', 'Physique : roulement 0,12 (curseur) écrit et appliqué à chaud');
    await onglet('garage'); ok(await p.isVisible('#siteBox [data-p="yard.move.v"]') && await p.getAttribute('#siteBox [data-p="yard.move.v"]', 'type') === 'range', 'Garage : appareil de voie (curseurs)');
    ok(!(await p.locator('#mSel input[type=number]').count()), 'aucune valeur numérique à saisir dans la fenêtre');
    await onglet('train'); const n1 = await ed(p, `ED.E('SITE.car.n')`), k1 = await ed(p, `ED.chargements()`);
    await reconstruit(k1, () => change('#siteBox [data-p="car.n"]', n1 - 1));
    ok((await site()).car.n === n1 - 1 && await ed(p, `ED.E('NCARS')`) === n1 - 1 && await ed(p, `ED.chargements()`) === n0 + 1 && await ed(p, `ED.modal()&&ED.sel().t==='attr'&&ED.sel().tab==='train'`), `Train : ${n1 - 1} wagons : reconstruction discrète (un chargement), fenêtre rouverte sur l'onglet « Train »`);
    await onglet('gen'); const k2 = await ed(p, `ED.chargements()`);
    await reconstruit(k2, () => change('#siteBox [data-p="kind"]', 'wood'));
    ok((await site()).kind === 'wood' && await ed(p, `ED.E('SITE.kind')`) === 'wood' && await ed(p, `ED.chargements()`) === n0 + 2 && !(await ed(p, `ED.onglets()`)).includes('look') && await ed(p, `ED.modal()&&ED.sel().tab==='gen'`), 'Général : sous-type bois : reconstruction discrète, onglet « Apparence » retiré (bois), fenêtre rouverte');
    // 4) bouton « Attraction » de l'en-tête : dernier onglet
    await esc(); await p.click('#bAttr'); await sleep(200);
    ok(await ed(p, `ED.modal()&&ED.sel().t==='attr'&&ED.sel().tab==='gen'`) && (await titre()) === 'Attraction', 'en-tête : bouton « Attraction » = même fenêtre (dernier onglet)'); await esc();
    // 5) côté du quai : fenêtre du quai
    await p.click('#bLookQuai'); await sleep(200);
    ok(await p.locator('#mSel select[data-p="loadSide"]').count() === 1 && !(await p.locator('#mSel input').count()), 'quai : « Côté du quai d\'embarquement » dans la fenêtre du quai (liste)'); await esc();
    // 6) poste de maintenance : poignée glissée (reconstruction : JOBSITE lu au chargement), fenêtre au clic, Origine
    let P0 = null; for (const q of await ed(p, `ED.postes()`)) if (!P0 && (await ed(p, `(ED.hit(${q.x},${q.z})||{}).t`)) === 'secExpl') P0 = q; ok(!!P0 && P0.jobs.length >= 1, 'postes de maintenance : poignées sur la carte (' + (await ed(p, `ED.postes().length`)) + ')');
    if (P0) { await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${P0.x}+300/14;cam.z=${P0.z};cam.s=14;0')`); await sleep(150);
      const a = await ed(p, `ED.toScr(${P0.x},${P0.z})`), k3 = await ed(p, `ED.chargements()`);
      await reconstruit(k3, () => drag(p, a, [a[0] + 28, a[1] + 14]));
      const J = (await site()).jobsites || {}, v = J[P0.jobs[0]];
      ok(v && Math.abs(v[0] - P0.x - 2) < .3 && Math.abs(v[1] - P0.z - 1) < .3 && P0.jobs.every(j => J[j] && J[j][0] === v[0]) && await ed(p, `ED.E('JOBSITE.${P0.jobs[0]}[0]')`) === v[0], `poste glissé (${P0.jobs.join(', ')} : ${v}), écrit pour tous ses travaux, appliqué après reconstruction`);
      const b = await ed(p, `ED.toScr(${v[0]},${v[1]})`); await p.mouse.click(b[0], b[1]); await sleep(250);
      ok(await ed(p, `ED.modal()`) && (await titre()) === 'Poste de maintenance' && await p.isEnabled('#mSel #jRev') && await p.isDisabled('#mSel #jDel'), 'poste : clic = fenêtre (travaux, déplacer, Origine ; « Supprimer » grisé pour un travail de l\'attraction)');
      const k4 = await ed(p, `ED.chargements()`); await reconstruit(k4, () => p.click('#mSel #jRev'));
      ok(!(await site()).jobsites, 'poste : « Origine » retire GAME.site.jobsites'); }
    await p.close();
  } catch (e) { ok(false, 'attraction : ' + String(e && e.message || e).split('\n')[0]); }
  finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
  ok(!errors.length, 'attraction : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(id + ' (fenêtre « Attraction », panneau allégé) :\n  ' + out.join('\n  '));
  return fail;
};
