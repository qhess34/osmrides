'use strict';
// Réglages de SITE (objectif, caméra, freins…) (lot 1 de tools/editor-test.js, appelé par base.js)
module.exports = async (C, { id, ok, errors }) => {
  const { startServer, browser, BASE, sleep, ed, onglet, vuBloc, drag, S, path, ROOT, fs, stopServer, MOT } = C;
  // ── réglages de SITE de 0.3.0 (osmrides#53, lot 1) : objectif, caméra, freins de bloc par zone, valeurs déduites, gyrophare, horaires du lieu ──
  //    écrits dans GAME.site / GAME.controlRooms / lieu.js, appliqués dans le jeu ; hors bornes refusé ; lieu.js retiré à la fin
  {
    await startServer();
    const pn = await browser.newPage({ viewport: { width: 1200, height: 760 } });
    pn.on('pageerror', e => errors.push('lot1: ' + String(e.message || e)));
    await pn.goto(BASE + '/editor/?site=' + id);
    const rdn = async () => { for (;;) { await pn.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(700);
      if (await pn.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
    await rdn();
    const nb = await ed(pn, `ED.E('BLK.length')`), ded = await ed(pn, `JSON.stringify(ED.E('DEDUIT'))`), ls0 = await ed(pn, `ED.E('LS')`);
    // objectif
    const g1 = 780; await onglet(pn, 'gen');
      await pn.evaluate(v => { const el = document.querySelector('#siteBox [data-n="goal"]'); el.value = v; el.dispatchEvent(new Event('change')); }, String(g1));
      await rdn(); await pn.keyboard.press('Escape'); // fenêtre « Attraction », onglet « Général » (curseur au pas de 10)
    ok(await ed(pn, `ED.draft().site.goal`) === g1 && await ed(pn, `ED.E('SITE.goal')`) === g1, `lot 1 : objectif ${g1} écrit dans GAME.site et appliqué`);
    // caméra : ajout (carte cadrée puis « Enregistrer la caméra ici » ; bloc complet : tools/editor-test-cameras.js)
    const nc = await ed(pn, `ED.E('Object.keys(CAMS).length')`); await pn.click(await vuBloc(pn, '#bVueSel')); await pn.click(await vuBloc(pn, '#bCamAdd'));
      await pn.click('#bCamSave'); await rdn();
    ok(await ed(pn, `ED.E('Object.keys(CAMS).length')`) === nc + 1 && await ed(pn, `Object.keys(ED.draft().site.cams).length`) === nc,
      'lot 1 : caméra ajoutée (carte cadrée, toutes les caméras de SITE reprises)');
    await pn.keyboard.press('Escape'); await pn.click(await vuBloc(pn, '#bCamRev')); await rdn(); await pn.click(await vuBloc(pn, '#bVueSel')); await sleep(100);
    // cadrage (osmrides#53, GAME.site.view) : rectangles sur la carte, déplacés et dimensionnés à la souris, emprise de l'attraction, Origine ; première modification = valeurs de SITE reprises
    {
      await vuBloc(pn, '#bVueRev'); // « Régler sur la carte » a fermé la fenêtre
      const V0 = JSON.parse(await ed(pn, `JSON.stringify(ED.E('VIEW'))`)), B0 = JSON.parse(await ed(pn, `JSON.stringify(ED.E('SITE_BASE.view||null'))`));
      ok(await pn.isVisible('#cadrageBox') && await pn.isDisabled('#bVueRev') && !(await ed(pn, `(ED.draft().site||{}).view`)),
        `cadrage ${id} : section affichée, origine (SITE.view), rien d'écrit`);
      await pn.click(await vuBloc(pn, '#bVueSel')); await sleep(200);
      ok(await ed(pn, `ED.sel()&&ED.sel().t==='secCadrage'`), `cadrage ${id} : « Régler sur la carte » sélectionne le cadrage (rectangles sur la carte)`);
      const s1 = await ed(pn, `ED.E('cam.s')`), c0 = await ed(pn, `JSON.stringify(ED.toScr(${V0.x},${V0.z}))`).then(JSON.parse);
      await drag(pn, c0, [c0[0] + 40, c0[1] + 30]); await rdn();
      const g1 = await ed(pn, `JSON.stringify(ED.draft().site.view)`).then(JSON.parse), V1 = JSON.parse(await ed(pn, `JSON.stringify(ED.E('VIEW'))`));
      ok(g1 && Math.abs(g1.x - (V0.x + 40 / s1)) < 1.5 && Math.abs(g1.z - (V0.z + 30 / s1)) < 1.5 && g1.w === V0.w && g1.h === V0.h &&
        JSON.stringify(g1.bounds) === JSON.stringify(V0.bounds) && V1.x === g1.x,
        `cadrage ${id} : glisser le rectangle déplace le cadrage (x, z), valeurs de SITE reprises (w, h, limites), appliqué`);
      ok(await ed(pn, `ED.sel()&&ED.sel().t==='secCadrage'`), `cadrage ${id} : sélection gardée après le rechargement`);
      const co = await ed(pn, `JSON.stringify(ED.toScr(${g1.x + g1.w / 2},${g1.z + g1.h / 2}))`).then(JSON.parse);
      await drag(pn, co, [co[0] + 60, co[1] + 45]); await rdn();
      const g2 = await ed(pn, `JSON.stringify(ED.draft().site.view)`).then(JSON.parse);
      ok(Math.abs(g2.w - (g1.w + 60 / s1)) < 1.5 && Math.abs(g2.h - (g1.h + 45 / s1)) < 1.5 && Math.abs((g2.x - g2.w / 2) - (g1.x - g1.w / 2)) < .5,
        `cadrage ${id} : glisser un coin dimensionne le cadrage (coin opposé fixe)`);
      await pn.click(await vuBloc(pn, '#bVueLim')); await sleep(200);
      const cb = await ed(pn, `JSON.stringify(ED.toScr(${g2.bounds[1]},${g2.bounds[3]}))`).then(JSON.parse);
      await drag(pn, cb, [cb[0] + 30, cb[1] + 30]); await rdn();
      const g3 = await ed(pn, `JSON.stringify(ED.draft().site.view)`).then(JSON.parse);
      ok(g3.bounds[1] > g2.bounds[1] + 10 && g3.bounds[3] > g2.bounds[3] + 10 && g3.bounds[0] === g2.bounds[0] && g3.w === g2.w,
        `cadrage ${id} : glisser un coin des limites les agrandit`);
      await pn.click(await vuBloc(pn, '#bVueEmp')); await rdn();
      const em = JSON.parse(await ed(pn, `JSON.stringify(ED.E('vueEmprise()'))`)), g4 = await ed(pn, `JSON.stringify(ED.draft().site.view)`).then(JSON.parse);
      ok(JSON.stringify(g4.bounds) === JSON.stringify(S.normalize({ site: { view: em } }).site.view.bounds) && g4.w === g3.w && g4.w > 60,
        `cadrage ${id} : « Emprise de l'attraction » écrit les limites calculées par le moteur (cadrage gardé)`);
      await pn.click(await vuBloc(pn, '#bVueRev')); await rdn();
      const V5 = JSON.parse(await ed(pn, `JSON.stringify(ED.E('VIEW'))`));
      ok(!(await ed(pn, `(ED.draft().site||{}).view`)) && JSON.stringify(V5) === JSON.stringify(V0), `cadrage ${id} : Origine retire GAME.site.view, SITE.view appliqué`);
      const bad = S.validate({ site: { view: { x: 0, z: 0, w: 5, h: 100, bounds: [-10, 10, -10, 10] } } }),
        bad2 = S.validate({ site: { view: { x: 50, z: 0, w: 100, h: 100, bounds: [-10, 10, -10, 10] } } }),
        good = S.validate({ site: { view: { x: 0, z: 0, w: 100, h: 100, bounds: [-100, 100, -100, 100] } } });
      ok(bad.errors.length && bad2.errors.length && !good.errors.length && S.validate({ site: { view: { x: 0 } } }).errors.length,
        'cadrage : schéma (taille hors bornes, centre hors limites, objet incomplet refusés)');
      if (!B0) ok(V0.w > 0, `cadrage ${id} : SITE.view absent, emprise calculée par le moteur`);
      await pn.keyboard.press('Escape');
    }
    // freins de bloc par zone : fenêtre de la zone (section « Freins et gare », #57 point 4 : curseurs et boutons, aucune saisie)
    if (nb) {
      const setR = async (k, v) => { await pn.evaluate(([k, v]) => { const el = document.querySelector('#mSel [data-fr="' + k + '"]'); el.value = v;
        el.dispatchEvent(new Event('change')); }, [k, v]); await rdn(); };
      await ed(pn, `ED.freins.show('B1')`); await sleep(200);
      await setR('launch', 9); await pn.click('#mSel [data-fb="stop"][data-v="true"]'); await rdn(); await setR('hold', 12);
      ok(await ed(pn, `(z=>z.launch===9&&z.hold===12&&z.stop===true)(ED.draft().site.zones.B1)`) &&
        await ed(pn, `ED.E('BLAUNCH[0]===9&&BSTOP[0]===true&&BHOLD[0]===12')`),
        'lot 1 : frein de bloc B1 (lancement, arrêt obligatoire, temps d\'arrêt) écrit et appliqué');
      await pn.click('#mSel [data-frev="hold"]'); await rdn(); await pn.keyboard.press('Escape');
      ok(await ed(pn, `ED.E('BHOLD[0]')`) === 0, 'lot 1 : Origine du temps d\'arrêt');
    }
    // passerelle de service par zone (lift et freins) : choix écrit dans GAME.site.catwalks.side, appliqué, Origine
    if (await ed(pn, `!!(ED.freins.info()||{}).lift&&ED.E('SITE.kind')!=='wood'`)) { // lift : fenêtre au clic (propriétaire 08/12), plus dans la section « Attraction »
      await ed(pn, `ED.freins.show('Lift')`); await sleep(200); await pn.click('#mSel [data-fb="cw"][data-v="both"]'); await rdn();
      const nw = await ed(pn, `ED.E("CATW.walks.filter(w=>w.id==='Lift').length")`);
      ok(await ed(pn, `ED.draft().site.catwalks.side.Lift`) === 'both' && await ed(pn, `ED.E('SITE.catwalks.side.Lift')`) === 'both' && (nw === 2 || nw === 0),
        `lot 1 : passerelle du lift « les deux » écrite et appliquée (${nw} passerelle(s) dessinée(s))`);
      await ed(pn, `ED.freins.show('Lift')`); await sleep(200); await pn.click('#mSel #bFRev'); await rdn(); await pn.keyboard.press('Escape');
      ok(await ed(pn, `ED.draft().site === undefined || ED.draft().site.catwalks === undefined`) && !(await pn.locator('#siteBox [data-cw]').count()),
        'lot 1 : Origine de la passerelle du lift (fenêtre du lift)');
    }
    // valeurs déduites : affichées, corrigeables
    const dv = JSON.parse(ded); ok(dv.loadSide === 1 || dv.loadSide === -1 || dv.loadSide === null, `lot 1 : valeurs déduites exposées (${ded}, côté ${ls0})`);
    await pn.evaluate(() => ED.objet('quai')); await sleep(200); await pn.selectOption('#mSel select[data-p="loadSide"]', String(-ls0)); await rdn(); // fenêtre du quai (14/12)
    ok(await ed(pn, `ED.E('LS')`) === -ls0 && await ed(pn, `ED.draft().site.loadSide`) === -ls0, 'lot 1 : côté du quai corrigé (priorité GAME)');
    await pn.click('#mSel [data-rev="loadSide"]'); await rdn(); await pn.keyboard.press('Escape');
    ok(await ed(pn, `ED.E('LS')`) === ls0, 'lot 1 : côté du quai revenu à la valeur d\'origine');
    // gyrophare : poignée glissée sur la carte (plus de champ chiffré)
    await pn.evaluate(() => ED.objet('room')); await sleep(200); await pn.keyboard.press('Escape');
      await sleep(60); // salle choisie, fenêtre fermée (poignées sur la carte)
    { const rp = await ed(pn, `ED.E('roomPos()')`), r = await ed(pn, `ED.rooms()[0]`);
      if (rp && rp.beacon && r) { const t = r.angle * Math.PI / 180,
        wpt = l => [r.x + l[0] * Math.cos(t) - l[1] * Math.sin(t), r.z + l[0] * Math.sin(t) + l[1] * Math.cos(t)];
        await ed(pn, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.x=${r.x};c.z=${r.z};c.s=40;})()`); await sleep(150);
        const a = await ed(pn, `ED.toScr(${wpt(rp.beacon).join(',')})`), b = await ed(pn, `ED.toScr(${wpt([rp.beacon[0] - .2, rp.beacon[1]]).join(',')})`);
        await drag(pn, a, b); await sleep(200);
        ok(Math.abs((await ed(pn, `ED.E('roomPos().beacon')`))[0] - (rp.beacon[0] - .2)) < .05 && Array.isArray(await ed(pn, `ED.draft().controlRooms[0].beacon`)) &&
          !(await pn.$('#mSel input[type=number]')), 'lot 1 : gyrophare glissé sur la carte (GAME.controlRooms[0].beacon)'); } }
    // refus hors bornes (serveur)
    const r422 = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{goal:5,zones:{B1:{launch:99,stop:'oui'}},plat:{load:99},stopBack:99}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=5)`);
    ok(r422 === true, 'lot 1 : valeurs hors bornes refusées par le serveur');
    // 0.7.0 : lap, dropAfter, text, strike (anciens GAME.site) tolérés en lecture, ignorés, non réécrits
    const rOld = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{goal:200,lap:1,dropAfter:9999,text:{storm:'x'},strike:{area:[3,1,3,1]}}}})}).then(r=>r.json()).then(j=>j.ok===true&&!/lap|dropAfter|strike|storm/.test(j.after)&&/"goal": 200/.test(j.after))`);
    ok(rOld === true, '0.7.0 : lap, dropAfter, text, strike anciens tolérés puis non réécrits');
    // horaires du lieu : écrits dans lieu.js, lus par le jeu ; borne
    ok(!(await pn.$('#lieuBox')) && !(await pn.$('#bImp')) && !(await pn.$('#bFiche')),
      'lot 1 : horaires, réimport et fiche d\'import hors de l\'éditeur de l\'attraction (écran « Jeu »)');
    await ed(pn, `fetch('/api/lieu/parc/asterix',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({lieu:{hours:{open:'09:00',close:'20:30'}}})}).then(r=>r.status)`);
    const lf = path.join(ROOT, 'lieux', 'parc', 'asterix', 'lieu.js');
    ok(fs.existsSync(lf) && S.parseLieu(fs.readFileSync(lf, 'utf8')).hours.close === '20:30', 'lot 1 : lieu.js écrit (09:00 à 20:30)');
    const bl = await ed(pn, `fetch('/api/lieu/parc/asterix',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({lieu:{hours:{open:'10:00',close:'11:00'}}})}).then(r=>r.status)`);
    ok(bl === 422, 'lot 1 : horaires de moins de 2 h refusés');
    await pn.close(); await stopServer();
    const jh = await browser.newPage({ viewport: { width: 1100, height: 760 } });
    jh.on('pageerror', e => errors.push('lot1 jeu: ' + String(e.message || e)));
    await jh.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
    await jh.waitForFunction(() => typeof render === 'function', null, { timeout: 30000 });
    const hh = await jh.evaluate(`(()=>{localStorage.clear();act('speed',0);for(let i=0;i<200;i++)step(.5);return {o:T_OPEN,c:T_CLOSE,t:G.time,goal:SITE.goal};})()`);
    ok(hh.o === 540 && hh.c === 1230 && hh.t >= 540 && hh.t < 1230, `lot 1 : horaires du lieu dans le jeu (${hh.o} à ${hh.c} min, heure ${Math.round(hh.t)})`);
    await jh.close(); fs.unlinkSync(lf);
    const jd = await browser.newPage({ viewport: { width: 1100, height: 760 } });
    await jd.addInitScript(() => { try { localStorage.clear(); } catch (e) { } }); // pas de partie reprise
    jd.on('pageerror', e => errors.push('lot1 jeu défaut: ' + String(e.message || e)));
    jd.on('console', m => { if (m.type() === 'error' && !/(\.game|\/lieu)\.js$/.test((m.location() || {}).url || '')) errors.push('lot1 console: ' + m.text()); });
    await jd.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
    await jd.waitForFunction(() => typeof render === 'function', null, { timeout: 30000 });
    ok(await jd.evaluate(`T_OPEN===600&&T_CLOSE===1140&&G.time>=600&&G.time<660`), 'lot 1 : sans lieu.js, horaires par défaut (10:00 à 19:00)');
    await jd.close();
  }
};
