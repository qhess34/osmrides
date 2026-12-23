'use strict';
// Paramètres de l’attraction (GAME.site) (lot 1 de tools/editor-test.js, appelé par base.js)
module.exports = async (C, { id, ok, errors, out }) => {
  const { startServer, browser, BASE, sleep, ed, onglet, S, vuBloc, fs, gp, stopServer, ROOT, MOT } = C;
  // ── paramètres de l'attraction (lot 3, D9) : GAME.site ──
  //    formulaire : couleur d'un train, nombre de trains (retrait puis ajout), sous-type ; brouillon conservé au rechargement du jeu en cadre ; valeur hors bornes
  //    signalée et refusée par le serveur, Origine ; sauvegarde, relecture après redémarrage, effet dans jeu.html (SITE fusionné) ; clé hors liste refusée
  {
    await startServer();
    const ps = await browser.newPage({ viewport: { width: 1200, height: 760 } });
    ps.on('pageerror', e => errors.push('site: ' + String(e.message || e)));
    await ps.goto(BASE + '/editor/?site=' + id);
    // jeu en cadre rechargé et stable (un champ peut déclencher deux rechargements rapprochés) : prêt, puis toujours prêt 700 ms plus tard
    const rdy = async () => { for (;;) { await ps.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(700);
      if (await ps.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
    await rdy();
    const base = await ed(ps, `JSON.parse(ED.E('JSON.stringify(SITE_BASE)'))`), n0 = base.trains.length;
    const prior = await ed(ps, `JSON.stringify(ED.draft())`), hadSite = 'site' in JSON.parse(prior);
    await onglet(ps, 'gen'); ok(!hadSite && await ed(ps, `document.querySelectorAll('#siteBox .fld.mod').length`) === 0,
      'attraction : formulaire sans surcharge au départ (valeurs de SITE)');
    // brouillon non enregistré (profondeur des travées) : doit survivre au rechargement du cadre
    const dmax = await ed(ps, `ED.depth().max`), d0 = await ed(ps, `ED.depth().depth`), dnew = Math.round((d0 > 1 ? d0 - 0.2 : d0 + 0.2) * 100) / 100;
    await ed(ps, `ED.depthPose(${dnew})`); await sleep(100);
    // couleur du premier train (fenêtre « Attraction », onglet « Trains »)
    await onglet(ps, 'trains'); await ps.selectOption('.trow[data-i="0"] [data-tf="col"]', '#5a3f6b'); await rdy();
    ok(await ed(ps, `ED.E('SITE.trains[0].col')`) === '#5a3f6b' && await ed(ps, `ED.E('trains[0].col')`) === '#5a3f6b',
      'attraction : couleur du train 1 appliquée au jeu en cadre (SITE et train)');
    ok(await ed(ps, `ED.draft().site.trains.length`) === n0 && await ed(ps, `ED.draft().board.depth`) === dnew,
      'attraction : brouillon (travées) conservé au rechargement du jeu');
    ok(await ed(ps, `document.querySelectorAll('#siteBox .fld.mod').length`) === 1, 'attraction : champ modifié mis en évidence (liste des trains)');
    // nombre de trains : un de moins, puis un de plus (copie du dernier)
    await ps.click(`[data-tdel="${n0 - 1}"]`); await rdy();
    ok(await ed(ps, `ED.E('trains.length')`) === n0 - 1 && await ed(ps, `ED.draft().site.trains[0].col`) === '#5a3f6b', `attraction : ${n0 - 1} train(s) dans le jeu`);
    await ps.click('#bTAdd'); await rdy();
    const nAddT = await ed(ps, `ED.E('trains.length')`);
    ok(nAddT === n0 || (nAddT === n0 - 1 && (await ed(ps, `document.getElementById('bUndoSite')`)) === null), `attraction : train ajouté (${nAddT} trains)`);
    // trains : palette sobre (listes, pas de sélecteur libre), trains de SITE repris à l'identique à la première modification, bouton « Écrire dans le fichier », Origine
    ok(await ed(ps, `document.querySelectorAll('.trow input[type=color]').length`) === 0 &&
      await ed(ps, `document.querySelector('.trow [data-tf=col]').tagName`) === 'SELECT', 'trains : couleurs choisies dans une liste (palette), pas de sélecteur libre');
    ok(await ed(ps, `JSON.stringify(ED.draft().site.trains.slice(1,${n0 - 1}).map(t=>[t.name,t.col,t.col2,t.wear]))`) === JSON.stringify(base.trains.slice(1,
      n0 - 1).map(t => [t.name, t.col, t.col2, t.wear])), 'trains : trains non modifiés repris de SITE à l\'identique dans le brouillon');
    await ps.click('[data-rev="trains"]'); await rdy();
    ok(await ed(ps, `ED.draft().site === undefined || ED.draft().site.trains === undefined`) && await ed(ps, `document.getElementById('bTWrite').disabled`) === false,
      'trains : Origine retire la surcharge, bouton « Écrire dans le fichier » disponible');
    await ps.click('#bTWrite'); await rdy();
    ok(await ed(ps, `JSON.stringify(ED.draft().site.trains)`) === JSON.stringify(base.trains.map(t => Object.assign({ name: t.name, col: t.col, col2: t.col2,
      wear: t.wear }, t.lane != null ? { lane: t.lane } : {}))), 'trains : « Écrire dans le fichier » reprend SITE à l\'identique');
    await ps.selectOption('.trow[data-i="0"] [data-tf="col"]', '#5a3f6b'); await rdy();
    // hauteurs du circuit (GAME.profile, osmrides#53 lot 2) : origine affichée, profil de départ, point déplacé, ajouté, supprimé, segment droit, bornes, gare gardée, dropAfter, Origine
    { const PF = 'ED.prof', pj = s => ed(ps, s), L0 = await pj(`ED.E('PROF.L0')`), stMid = await pj(`ED.E('(TAG.st0+TAG.st1)/2')`),
      hSt0 = await pj(`ED.E('hAt((TAG.st0+TAG.st1)/2)')`);
      ok(!(await pj(`ED.prof.on()`)) && !(await pj(`ED.E('PROF.on')`)) && await pj(`!!document.getElementById('bHaut')`),
        'hauteurs : origine, aucun profil : jeu inchangé (« Régler les hauteurs » : bloc hauteurs)');
      ok(!(await pj(`'profile' in ED.draft()`)) && Math.abs((await pj(`ED.E('L')`)) - L0) < 1e-6, 'hauteurs : sans GAME.profile, longueur du circuit d\'origine');
      await pj(`ED.prof.init()`); await rdy();
      const P1 = await pj(`ED.draft().profile`), dev = await pj(`ED.E('Math.max(...PROF.s0.map((s,i)=>Math.abs(PROF.h(s)-PROF.h0[i])))')`);
      ok(Array.isArray(P1) && P1.length >= 2 && P1.length <= S.PROF.n[1] && await pj(`ED.E('PROF.on')`) && dev < 1,
        `hauteurs : profil de départ (${P1.length} points) fidèle à l'origine (écart max ${dev.toFixed(2)} m)`);
      ok(Math.abs((await pj(`ED.E('hAt((TAG.st0+TAG.st1)/2)')`)) - hSt0) < .01, 'hauteurs : gare gardée à sa hauteur');
      // sommet abaissé de 4 m (point le plus haut hors zones figées)
      const iTop = P1.reduce((b, q, i) => q[1] > P1[b][1] ? i : b, 0), hTop = P1[iTop][1], sTop = P1[iTop][0], Lb = await pj(`ED.E('L')`),
        hb = await pj(`ED.E('Math.max(...Array.from({length:Math.floor(L)},(_,i)=>hAt(i)))')`);
      ok(await pj(`ED.prof.set(${iTop},${sTop},${hTop - 4})`), 'hauteurs : point déplacé (saisie)'); await rdy();
      ok(Math.abs((await pj(`ED.draft().profile[${iTop}][1]`)) - (hTop - 4)) < .01 && Math.abs((await pj(`ED.E('PROF.h(${sTop})')`)) - (hTop - 4)) < .05,
        `hauteurs : point le plus haut abaissé de 4 m, appliqué au jeu (max ${hb.toFixed(1)} -> ${(await pj(`ED.E('Math.max(...Array.from({length:Math.floor(L)},(_,i)=>hAt(i)))')`)).toFixed(1)} m)`);
      ok(Math.abs((await pj(`ED.E('hAt((TAG.st0+TAG.st1)/2)')`)) - hSt0) < .01, 'hauteurs : gare toujours à sa hauteur');
      const lift1 = await pj(`ED.E('TAG.lift1')`),
        dd = await pj(`ED.E('(()=>{const a=TAG.lift1;for(let s=a;s<=a+150&&s<L-6;s+=.5)if(hAt(s)-hAt(s+5)>=1)return +(s-a).toFixed(1);return null;})()')`);
      ok(lift1 == null || dd === await pj(`ED.E('DEDUIT.dropAfter')`), `hauteurs : dropAfter déduit du profil effectif (${dd} m)`);
      // point ajouté (clic) sur la courbe, hors zones figées et des autres points
      const fixes = await pj(`ED.prof.info().fix`), Pcur = await pj(`ED.draft().profile`);
      let sAdd = null; for (let s = 5; s < L0 - 5; s += 3.7) if (!fixes.some(f => s >= f[0] - 1 && s <= f[1] + 1) && Pcur.every(q => Math.abs(q[0] - s) > 3)) {
        sAdd = Math.round(s * 10) / 10; break; }
      ok(sAdd != null && await pj(`ED.prof.add(${sAdd})`), 'hauteurs : point ajouté'); await rdy();
      ok(await pj(`ED.draft().profile.length`) === Pcur.length + 1 && await pj(`ED.draft().profile.some(q=>q[0]===${sAdd})`), `hauteurs : ${Pcur.length + 1} points`);
      const iA = await pj(`ED.draft().profile.findIndex(q=>q[0]===${sAdd})`);
      ok(await pj(`ED.prof.set(${iA},${sAdd},${(await pj(`ED.draft().profile[${iA}][1]`))},true)`), 'hauteurs : segment droit'); await rdy();
      ok(await pj(`ED.draft().profile[${iA}][2]`) === 'lin' && await pj(`ED.E('PROF.on')`), 'hauteurs : segment droit écrit (lin)');
      await pj(`ED.prof.del(${iA})`); await rdy();
      ok(await pj(`ED.draft().profile.length`) === Pcur.length && !(await pj(`ED.draft().profile.some(q=>q[0]===${sAdd})`)), 'hauteurs : point supprimé');
      // bornes : hauteur limitée à 80 m par l'éditeur, refusée par le serveur au-delà ; pente d'alerte
      ok(await pj(`ED.prof.set(${iTop},${sTop},500)`), 'hauteurs : valeur saisie hors bornes ramenée à la borne'); await rdy();
      ok(await pj(`ED.draft().profile[${iTop}][1]`) === 80, 'hauteurs : borne haute 80 m');
      const bP = await pj(`fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{profile:[[0,0],[10,200]]}})}).then(r=>r.json()).then(j=>j.ok===false&&/hauteur/.test(j.error||JSON.stringify(j)))`);
      ok(bP === true, 'hauteurs : serveur refuse une hauteur hors bornes');
      const vv = S.validate({ profile: [[0, 0], [10, 50], [20, 0]] }, { profileL: 1000 }), vo = S.validate({ profile: [[0, 0], [0.5, 1]] }, { profileL: 1000 }),
        vs = S.validate({ profile: [[0, 0], [10, 1]] }, { profileL: 5 });
      ok(JSON.stringify(vv).includes('pente') && JSON.stringify(vo).includes('au moins') && JSON.stringify(vs).includes('longueur'),
        'hauteurs : pente d\'alerte, écart minimal, longueur du circuit (validation)');
      const vf = S.validate({ profile: [[0, 0], [10, 1]] }, { profileL: 1000, faisa: { bloque: true, sOrig: 130, vMin: 0, vmin: 3 } });
        ok(JSON.stringify(vf).includes('infaisable'), 'hauteurs : circuit infaisable signalé (validation)');
      await ps.click(await vuBloc(ps, '#bProfRev')); await rdy();
      ok(!(await pj(`'profile' in ED.draft()`)) && !(await pj(`ED.E('PROF.on')`)) && Math.abs((await pj(`ED.E('L')`)) - L0) < 1e-6 &&
        Math.abs((await pj(`ED.E('hAt(${stMid})')`)) - hSt0) < 1e-6, 'hauteurs : Origine retire GAME.profile, jeu d\'origine'); }
    // couleurs de la voie (GAME.site.track / trough) : champ, application au jeu, Origine
    { const tk = await ed(ps, `ED.E('SITE.kind')`), key = tk === 'bob' ? 'trough.lo' : 'track.spine'; if (tk !== 'wood') await onglet(ps, 'look');
      const has = await ps.$(`#siteBox input[data-p="${key}"]`);
      if (has) { const v0 = await ed(ps, `ED.E('JSON.stringify(SITE.${key})')`); await ps.fill(`#siteBox input[data-p="${key}"]`, '#336699');
        await ps.dispatchEvent(`#siteBox input[data-p="${key}"]`, 'change'); await rdy();
        ok(await ed(ps, `JSON.stringify(ED.E('SITE.${key}'))`) !== v0 && /336699|51,102,153/.test(await ed(ps, `JSON.stringify(ED.E('SITE.${key}'))`)) &&
          !!(await ed(ps, `ED.draft().site.${key.split('.')[0]}`)), `voie : couleur ${key} réglée dans l'éditeur et appliquée au jeu`);
        await ps.click(`#siteBox [data-rev="${key}"]`); await rdy();
          ok(await ed(ps, `JSON.stringify(ED.E('SITE.${key}'))`) === v0 && !(await ed(ps, `'track' in (ED.draft().site||{})||'trough' in (ED.draft().site||{})`)),
          'voie : Origine rend la couleur d\'origine'); } }
    // sous-type
    const k1 = base.kind === 'steel' ? 'wood' : 'steel';
    await onglet(ps, 'gen'); await ps.selectOption('#siteBox select[data-p="kind"]', k1); await rdy();
    ok(await ed(ps, `ED.E('SITE.kind')`) === k1 && await ed(ps, `ED.draft().site.kind`) === k1 &&
      await ed(ps, `ED.E('BOB===(SITE.kind==="bob")&&STL===(SITE.kind==="steel")')`), `attraction : sous-type ${base.kind} -> ${k1} appliqué`);
    // valeur hors bornes (curseur borné : impossible dans la fenêtre ; brouillon forcé) : signalée par la validation, refusée par le serveur
    await onglet(ps, 'phys'); await ed(ps, `(()=>{const M=ED.E('GM');M.site=M.site||{};M.site.phys=Object.assign({},M.site.phys,{roll:5});ED.refresh();})()`);
      await sleep(200);
    ok(/phys\.roll/.test(await ed(ps, `document.getElementById('valBox').textContent`)), 'attraction : valeur hors bornes signalée (validation)');
    const bad = await ed(ps, `fetch('/api/game/parc/asterix/${id}',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:ED.draft()})}).then(r=>r.status)`);
    const bad2 = await ed(ps, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{kind:'wood',segs:[1]}}})}).then(r=>r.json()).then(j=>j.ok===false&&/segs/.test(j.errors.join()))`);
    const bad3 = await ed(ps, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{trains:[{name:'x',col:'rouge',col2:'#000000',wear:3}],car:{n:99}}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=2)`);
    ok(bad === 422 && bad2 === true && bad3 === true, `attraction : serveur refuse hors bornes (${bad}), clé hors liste, couleur invalide`);
    await ps.click('#siteBox [data-rev="phys.roll"]'); await rdy();
    ok(await ed(ps, `'phys' in (ED.draft().site||{})`) === false && await ed(ps, `ED.E('PH.roll')`) === (base.phys.roll),
      'attraction : Origine revient à la valeur d\'origine (surcharge retirée)');
    // valeur valable : traînée
    const dr1 = Math.round(base.phys.drag * 1.5 * 1e4) / 1e4; // curseur au pas de 0,0001
    await ps.evaluate(v => { const el = document.querySelector('#siteBox input[data-p="phys.drag"]'); el.value = v; el.dispatchEvent(new Event('change')); },
      String(dr1)); await rdy();
    ok(await ed(ps, `ED.E('PH.drag')`) === dr1, `attraction : physique modifiée (traînée ${dr1})`);
    await ps.click('#bDiff'); await ps.waitForSelector('#diff .a', { timeout: 30000 }).catch(async e => {
      throw new Error(errors.join(' ; ') + out.slice(-1).join(' // ') + await ed(ps, `' ready='+ED.ready+document.getElementById('mMsg').textContent`)); });
    ok(/"site"/.test(await ed(ps, `document.getElementById('diff').textContent`)), 'attraction : diff lisible (clé site)');
    await ps.click('#bSave'); await ps.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
    const expS = await ed(ps, `ED.draft()`), txt = fs.readFileSync(gp(id), 'utf8');
    ok(txt === S.text(expS) && S.parse(txt).site.trains[0].col === '#5a3f6b' && S.parse(txt).site.kind === k1,
      'attraction : lieux/parc/asterix/' + id + '.game.js écrit avec "site"');
    await ps.close(); await stopServer(); await startServer();
    const p3 = await browser.newPage({ viewport: { width: 1200, height: 760 } });
    p3.on('pageerror', e => errors.push('site: ' + String(e.message || e)));
    await p3.goto(BASE + '/editor/?site=' + id); await p3.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 });
    ok(JSON.stringify(S.normalize(await p3.evaluate(`ED.draft()`))) === JSON.stringify(S.normalize(expS)) && !(await p3.evaluate('ED.dirty')) &&
      (await onglet(p3, 'gen'), await p3.evaluate(`document.querySelectorAll('#siteBox .fld.mod').length`)) >= 1 &&
      (await onglet(p3, 'trains'), await p3.evaluate(`document.querySelectorAll('#siteBox .fld.mod').length`)) >= 1,
      'attraction : relecture identique après redémarrage, champs modifiés en évidence');
    await p3.close(); await stopServer();
    // jeu.html (file://) : SITE fusionné
    const jq = await browser.newPage({ viewport: { width: 1100, height: 760 } });
    jq.on('pageerror', e => errors.push('jeu site: ' + String(e.message || e)));
    await jq.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
    await jq.waitForFunction(() => typeof reBoard === 'function' && typeof render === 'function', null, { timeout: 30000 });
    const jg = await jq.evaluate(`(()=>{localStorage.clear();act('speed',0);G.wx.next=1e6;for(let i=0;i<400;i++)step(.05);render(.05);return {kind:SITE.kind,c:SITE.trains[0].col,n:SITE.trains.length,nt:trains.length,tc:trains[0].col,drag:PH.drag,car:SITE.car.len};})()`);
    ok(jg.kind === k1 && jg.c === '#5a3f6b' && jg.tc === '#5a3f6b' && jg.n === jg.nt && jg.drag === dr1 && jg.car === base.car.len,
      `attraction : SITE fusionné dans le jeu (kind ${jg.kind}, ${jg.n} trains, train 1 ${jg.c}, traînée ${jg.drag})`);
    await jq.close();
  }
};
