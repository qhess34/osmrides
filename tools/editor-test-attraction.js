'use strict';
/* Bloc « attraction » de tools/editor-test.js (propriétaire 08/12 et 14/12 : « passer le max d'éléments du menu de droite de l'éditeur en modales déclenchées au clic sur la carte ») :
   node tools/editor-test.js --seulement=attraction (un seul éditeur à la fois, port 8791). Goudurix (acier, appareil de voie) : panneau allégé (plus d'« Exploitation », d'entrée de la file,
   de liste des barrières, de renvoi « Lift, gare et zones de freinage », de côté du quai ; ni météo, ni orage, ni éclair) ; clic sur la gare = fenêtre « Attraction » à onglets (onglet « Gare ») ;
   un réglage par onglet écrit GAME.site (objectif, nom et couleur d'un train, couleur de la voie, roulement : à chaud ; wagons et sous-type : reconstruction discrète, fenêtre rouverte
   sur le même onglet) ; aucune valeur numérique à saisir ; côté du quai dans la fenêtre du quai ; poste de maintenance glissé sur la carte puis sa fenêtre (Origine). */
module.exports = async function attraction(T) {
  const { browser, ROOT, BASE, startServer, stopServer, gp, ed, drag, sleep } = T, fs = require('fs'), S = require('../editor/schema.js'), path = require('path');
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

    // 1) panneau allégé : réglages sans objet sur la carte, ajouts, fichier
    const side = await ed(p, `(()=>{const S=document.getElementById('side'),q=s=>S.querySelectorAll(s).length,t=S.textContent;return {expl:q('#explBox input,#explBox select'),qe:q('#qeBox'),gl:q('#gList'),look:q('#secLook'),site:q('#siteBox,#side [data-p]'),num:q('input[type=number]'),
      renvoi:/Lift, gare et zones de freinage/.test(t),cote:/Côté du quai/.test(t),entree:/Entrée de la file/.test(t),meteo:/orage|éclair|foudre/i.test(t),
      h2:[...S.querySelectorAll('section:not([hidden]) > h2')].map(h=>h.textContent),aj:['bAddGate','bDecAdd','bCamAdd'].every(i=>!!document.getElementById(i)),acc:['bHaut','bVueSel'].every(i=>!!document.getElementById(i))&&!q('#bLookFile,#bLookQuai,#bAttr2,[data-fsel],[data-rsel]')};})()`);
    ok(!side.expl && !side.qe && !side.gl && !side.look && !side.site && !side.num && !side.renvoi && !side.cote && !side.entree && !side.meteo && side.aj && side.acc && side.h2.join() === 'Réglages,Ajouter,Fichier',
      'panneau : « Réglages », « Ajouter », « Fichier », rien de ce qui se clique sur la carte ; plus d\'« Exploitation », d\'entrée de la file, de liste des barrières, de renvoi ni de côté du quai ; aucune valeur à saisir ; ni orage ni éclair ' + JSON.stringify(side));

    // 1 bis) propriétaire 15/12 : boutons qui ouvrent des fenêtres plutôt qu'un long défilement vertical
    { const sc = await ed(p, `(()=>{const S=document.getElementById('side');return {sh:S.scrollHeight,ch:S.clientHeight,b:[...S.querySelectorAll('#accBox > button,#ajBox > button')].map(b=>b.id)};})()`);
      ok(sc.sh <= sc.ch + 2 && sc.b.includes('bBloc-secCadrage') && sc.b.includes('bBloc-secScripts') && !sc.b.includes('bBloc-freins'), 'panneau : sans défilement (' + sc.sh + ' / ' + sc.ch + ' px), un bouton par bloc ' + JSON.stringify(sc.b));
      await p.click('#bBloc-secCadrage'); await sleep(200);
      ok(await ed(p, 'ED.modal()') && /Vue, limites et caméras/.test(await p.textContent('#mSelT')) && await p.isVisible('#mSel #bVueSel') && await p.isVisible('#mSel #bVueLim') && await p.isVisible('#mSel #bCamSel') && await p.isVisible('#mSel #bCamAdd'), 'bloc « Vue, limites et caméras » : ouvert dans la fenêtre commune');
      await p.click('#mSel #bVueSel'); await sleep(200);
      ok(await ed(p, `ED.sel().t==='secCadrage'`) && !(await ed(p, 'ED.modal()')), 'bloc : « Régler sur la carte » ferme la fenêtre (elle couvrait les rectangles à glisser) et garde la sélection');
      await p.click('#bBloc-secCadrage'); await sleep(200); ok(await p.isVisible('#mSel #bCamAdd'), 'bloc « Vue, limites et caméras » : rouvert avec ses boutons');
      await p.click('#bBloc-secScripts'); await sleep(200);
      ok(await p.isVisible('#mSel #scNeuf') && !(await p.isVisible('#bCamAdd')), 'bloc « Scripts et capteurs » : remplace le précédent dans la fenêtre');
      await p.keyboard.press('Escape'); await sleep(100); }

    // 2) clic sur la gare (tronçon d'arrêt) : fenêtre « Attraction », onglet « Gare »
    const F = await ed(p, `ED.freins.info()`), G = F.gare; let pt = null;
    for (let i = 1; i < 10 && !pt; i++) { const q = G.pts[Math.floor(G.pts.length * i / 10)], h = await ed(p, `ED.hit(${q[0]},${q[1]})`); if (h && h.t === 'freins' && h.id === 'St') pt = q; }
    ok(!!pt, 'gare : point cliquable sur le tronçon d\'arrêt');
    if (pt) { await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${pt[0]}+300/9;cam.z=${pt[1]};cam.s=9;0')`); await sleep(150); const q = await ed(p, `ED.toScr(${pt[0]},${pt[1]})`); await p.mouse.click(q[0], q[1]); await sleep(300); }
    const tabs = await ed(p, `ED.onglets()`), s0 = await ed(p, `ED.sel()`);
    ok(s0 && s0.t === 'attr' && s0.tab === 'gare' && await ed(p, `ED.modal()`) && (await titre()) === 'Attraction' && tabs.join() === 'gen,train,trains,look,phys,gare'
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
    ok(!(await p.locator('#mSel input[type=number]').count()), 'aucune valeur numérique à saisir dans la fenêtre');
    await onglet('train'); const n1 = await ed(p, `ED.E('SITE.car.n')`), k1 = await ed(p, `ED.chargements()`);
    await reconstruit(k1, () => change('#siteBox [data-p="car.n"]', n1 - 1));
    ok((await site()).car.n === n1 - 1 && await ed(p, `ED.E('NCARS')`) === n1 - 1 && await ed(p, `ED.chargements()`) === n0 + 1 && await ed(p, `ED.modal()&&ED.sel().t==='attr'&&ED.sel().tab==='train'`), `Train : ${n1 - 1} wagons : reconstruction discrète (un chargement), fenêtre rouverte sur l'onglet « Train »`);
    await onglet('gen'); const k2 = await ed(p, `ED.chargements()`);
    await reconstruit(k2, () => change('#siteBox [data-p="kind"]', 'wood'));
    ok((await site()).kind === 'wood' && await ed(p, `ED.E('SITE.kind')`) === 'wood' && await ed(p, `ED.chargements()`) === n0 + 2 && !(await ed(p, `ED.onglets()`)).includes('look') && await ed(p, `ED.modal()&&ED.sel().tab==='gen'`), 'Général : sous-type bois : reconstruction discrète, onglet « Apparence » retiré (bois), fenêtre rouverte');
    // type de wagon (propriétaire 23/12) : « à ailes » remplit le modèle, « Classique » ne change que l'allure
    { const C = async v => { await onglet('train'); const k = await ed(p, `ED.chargements()`); await reconstruit(k, () => change('#siteBox [data-wagon]', v)); return ed(p, `ED.E('[SITE.car.look,NCARS,CSEATS,S_INL].join()')`); };
      const a = await C('ailes'), v = S.validate(await ed(p, 'ED.draft()')); ok(a === 'ailes,2,4,true' && !v.errors.length && await p.inputValue('#siteBox [data-wagon]') === 'ailes', 'Train : type de wagon « à ailes » : 2 nacelles de 4 places en ligne, schéma valide (' + a + ' ' + v.errors.join(' | ') + ')');
      for (const l of ['coccinelle', 'bois']) { const w = await C(l), e = S.validate(await ed(p, 'ED.draft()')).errors, m = await ed(p, `ED.E('Math.max(1,Math.min(6,Math.floor((TAG.st1-TAG.st0-1)/1.5)))')`); ok(w === l + ',' + m + ',2,false' && !e.length, 'Train : type de wagon « ' + l + ' » : 2 places côte à côte, pas plus long que la gare (' + w + ')'); }
      await C('ailes'); const c = await C('classique'); ok(c === 'classique,2,4,true', 'Train : type de wagon « Classique » : allure seule (' + c + ')'); await onglet('gen'); }
    // 4) bouton « Attraction » de l'en-tête : dernier onglet
    await esc(); await p.click('#bAttr'); await sleep(200);
    ok(await ed(p, `ED.modal()&&ED.sel().t==='attr'&&ED.sel().tab==='gen'`) && (await titre()) === 'Attraction', 'en-tête : bouton « Attraction » = même fenêtre (dernier onglet)'); await esc();
    // 4 bis) clic sur un train hors d'une zone : onglet « Train » (propriétaire, 29/12)
    { const q = await p.evaluate(() => { ED.E('act("speed",0)'); const r = JSON.parse(ED.E('(()=>{const t=trains.find(o=>o.st!=="garage");for(let s=0;s<L;s+=2){t.s=s;const p=frameAt((s-VL/2+L)%L,mkF()).p;cam.g=null;cam.follow=-1;cam.key="";cam.s=14;cam.x=p.x;cam.z=p.z;const h=parent.ED.hit(p.x,p.z);if(h&&h.id==="Train")return JSON.stringify([p.x,p.z]);}return "null";})()')); return r; }); await sleep(200);
      if (q) { const c = await ed(p, `ED.toScr(${q[0]},${q[1]})`); await p.mouse.click(c[0], c[1]); await sleep(250); } ok(q && await ed(p, `ED.modal()&&ED.sel().t==='attr'&&ED.sel().tab==='train'`), 'clic sur un train : fenêtre « Attraction », onglet « Train » ' + JSON.stringify(q)); await esc(); }
    // 5) côté du quai : fenêtre du quai
    await p.evaluate(() => ED.objet('quai')); await sleep(200);
    ok(await p.locator('#mSel select[data-p="loadSide"]').count() === 1 && !(await p.locator('#mSel input').count()), 'quai : « Côté du quai d\'embarquement » dans la fenêtre du quai (liste)'); await esc();
    // 6) postes de maintenance (propriétaire 15/12) : plus de poignées ni de bloc dans l'attraction (doublon des postes du lieu) ; ancien réglage signalé et retiré dans « Général »
    ok(!(await p.$('#bBloc-secExpl')) && !(await p.$('#bJobAdd')) && !(await ed(p, `!!ED.postes`)), 'postes de maintenance : plus de bloc ni de poignées dans l\'attraction (page du lieu)');
    { await ed(p, `ED.E('(GM.site=GM.site||{},GM.site.jobsites={fix:[1,2]},0)')`); await esc(); await p.click('#bAttr'); await sleep(200); await onglet('gen');
      ok(/page du lieu/.test(await p.textContent('#mSel')) && await p.isVisible('#mSel #bJobLieu'), 'Général : phrase sur les postes (page du lieu) et ancien réglage signalé');
      await p.click('#mSel #bJobLieu'); await sleep(400); await p.waitForFunction(() => window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
      ok(!(await site()).jobsites, '« Utiliser les postes du lieu » retire GAME.site.jobsites'); await esc(); }
    // appareil de voie (propriétaire 15/12) : plus d'onglet « Garage » ; clic sur l'appareil (Goudurix : aiguillage rotatif, sans rail mobile réglable) = sa fenêtre et ses réglages
    { const A = await ed(p, `ED.E('appareilEd()')`); let qa = null;
      for (let i = 1; A && i < 10 && !qa; i++) { const q = A.pts[Math.floor(A.pts.length * i / 10)], h = await ed(p, `ED.hit(${q[0]},${q[1]})`); if (h && h.t === 'rails' && h.id === 'dev') qa = q; }
      ok(!!qa, 'appareil de voie : cliquable sur la carte (' + (A && A.nom) + ')');
      if (qa) { await esc(); await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${qa[0]}+300/9;cam.z=${qa[1]};cam.s=9;0')`); await sleep(150); const q = await ed(p, `ED.toScr(${qa[0]},${qa[1]})`); await p.mouse.click(q[0], q[1]); await sleep(300);
        ok(await ed(p, 'ED.modal()') && /Appareil de voie/.test(await titre()) && await p.isVisible('#mSel [data-p="yard.move.v"]') && await p.getAttribute('#mSel [data-p="yard.move.v"]', 'type') === 'range', 'appareil de voie : clic = sa fenêtre (vitesses, durée, noms : curseurs)');
        await change('#mSel [data-p="yard.move.v"]', 2); await sleep(300); await p.waitForFunction(() => window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(400);
        ok(((await site()).yard || {}).move && (await site()).yard.move.v === 2, 'appareil de voie : vitesse écrite (GAME.site.yard.move.v)'); }
      await esc(); }
    await p.close();
  } catch (e) { ok(false, 'attraction : ' + String(e && e.message || e).split('\n')[0]); }
  finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
  ok(!errors.length, 'attraction : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(id + ' (fenêtre « Attraction », panneau allégé) :\n  ' + out.join('\n  '));
  return fail;
};
