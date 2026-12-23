'use strict';
// Décors images (GAME.decors) : --seulement=decors
module.exports = async (C) => {
  const { ONLY, fs, path, ROOT, gp, startServer, browser, BASE, vuBloc, ed, sleep, drag, S, MOT, stopServer } = C;
  let fail = 0;
  for (const id of (!ONLY || ONLY === 'decors' ? ['zeus'] : []).filter(e => fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', e + '.js')))) {
    const out = [], errors = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
    const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null, DIR = path.join(ROOT, 'img', 'decors'), dirHad = fs.existsSync(DIR),
      nom = 'essai-decor-' + process.pid + '.svg';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><ellipse cx="100" cy="50" rx="96" ry="46" fill="#8f897d"/></svg>';
    const tmp = path.join(require('os').tmpdir(), nom); fs.writeFileSync(tmp, svg); if (had != null) fs.unlinkSync(gp(id));
    try {
      await startServer();
      const pd = await browser.newPage({ viewport: { width: 1200, height: 760 } });
      pd.on('pageerror', e => errors.push('decors: ' + String(e.message || e)));
      await pd.goto(BASE + '/editor/?site=parc/asterix/' + id); await pd.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 });
      ok(await pd.isVisible(await vuBloc(pd, '#secDecor #bDecAdd')) && /Aucune image/.test(await pd.textContent('#decorBox')),
        'decors : section « Décors images », aucune image au départ');
      await pd.setInputFiles('#decFile', tmp);
        await pd.waitForFunction(() => /Cliquer sur la carte/.test((document.getElementById('decMsg') || {}).textContent || ''), null, { timeout: 10000 });
      const src = 'img/decors/' + nom, fdst = path.join(DIR, nom);
      ok(fs.existsSync(fdst) && fs.readFileSync(fdst, 'utf8') === svg, 'decors : fichier copié tel quel dans ' + src + ' du dépôt de jeu');
      await ed(pd, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.x=-29;c.z=-.7;c.s=16;})()`); await sleep(200);
      const q0 = await ed(pd, `ED.toScr(-29,-.7)`); await pd.mouse.click(q0[0], q0[1]); await sleep(200);
      let L = await ed(pd, `ED.decors.list()`), d = L[0];
      ok(L.length === 1 && d.id === 'd1' && d.src === src && Math.abs(d.x + 29) < .1 && Math.abs(d.z + .7) < .1 && d.w === 6 && d.h === 3 && d.haut === 0 &&
        await ed(pd, `ED.modal()`), 'decors : posée au clic (d1, 6 x 3 m : proportions de l\'image), fenêtre ouverte ' + JSON.stringify(d));
      await pd.waitForFunction(() => window.ED.E('!!decorImg(GM.decors[0].src)'), null, { timeout: 10000 });
      { // fenêtre modale déplaçable (propriétaire 04/12) : centrée, glissée par sa barre de titre (souris, tactile), gardée dans la fenêtre, position gardée, double-clic = recentrer, carte derrière cliquable
        const R = () => pd.evaluate(() => { const r = document.querySelector('#mSel .box').getBoundingClientRect();
          return { x: r.left, y: r.top, w: r.width, h: r.height, W: innerWidth, H: innerHeight }; });
        const t = async () => { const r = await pd.locator('#mSelT').boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
        const r0 = await R(); ok(Math.abs(r0.x + r0.w / 2 - r0.W / 2) < 2 && Math.abs(r0.y + r0.h / 2 - r0.H / 2) < 2,
          'modale : ouverte au centre de la fenêtre du navigateur', r0);
        let q = await t(); await pd.mouse.move(q[0], q[1]); await pd.mouse.down(); await pd.mouse.move(q[0] - 300, q[1] + 120, { steps: 6 }); await pd.mouse.up();
          const r1 = await R();
        ok(Math.abs(r1.x - (r0.x - 300)) < 2 && Math.abs(r1.y - (r0.y + 120)) < 2, 'modale : glissée par sa barre de titre à la souris (-300, +120 px)', [r0, r1]);
        q = await t(); await pd.mouse.move(q[0], q[1]); await pd.mouse.down(); await pd.mouse.move(-900, -900, { steps: 4 }); await pd.mouse.up(); const r2 = await R();
        ok(r2.x >= 0 && r2.y >= 0 && r2.x < 2 && r2.y < 2, 'modale : glissée hors de l\'écran (haut gauche) : gardée dans la fenêtre', r2);
        q = await t(); await pd.mouse.move(q[0], q[1]); await pd.mouse.down(); await pd.mouse.move(3000, 3000, { steps: 4 }); await pd.mouse.up(); const r3 = await R();
        ok(r3.x + r3.w <= r3.W + .5 && r3.y + r3.h <= r3.H + .5 && r3.x + r3.w > r3.W - 2 && r3.y + r3.h > r3.H - 2,
          'modale : glissée hors de l\'écran (bas droite) : gardée dans la fenêtre', r3);
        const sous = await pd.evaluate(() => { const e = document.elementFromPoint(40, 300); return e ? e.id || e.tagName : ''; });
        ok(sous !== 'mSel' && await pd.evaluate(() => !!document.elementFromPoint(40, 300).closest('#fr, iframe') ||
          document.elementFromPoint(40, 300).tagName === 'IFRAME'), 'modale : la carte derrière n\'est pas bloquée (le clic atteint le jeu affiché) : ' + sous);
        await pd.keyboard.press('Escape'); await sleep(80); await pd.click(await vuBloc(pd, '#decList [data-dec="d1"]')); await sleep(150); const r4 = await R();
        ok(Math.abs(r4.x - r3.x) < 1 && Math.abs(r4.y - r3.y) < 1, 'modale : réouverte à sa dernière position', [r3, r4]);
        await pd.dblclick('#mSelT'); const r5 = await R();
          ok(Math.abs(r5.x + r5.w / 2 - r5.W / 2) < 2 && Math.abs(r5.y + r5.h / 2 - r5.H / 2) < 2, 'modale : double-clic sur la barre : recentrée', r5);
        await pd.evaluate(() => { const h = document.getElementById('mSelT'),
          f = (ty, x, y) => h.dispatchEvent(new PointerEvent(ty, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x,
          clientY: y })); const r = h.getBoundingClientRect(), x = r.left + 20, y = r.top + 8; f('pointerdown', x, y); f('pointermove', x + 90, y - 60);
          f('pointermove', x + 140, y - 90); f('pointerup', x + 140, y - 90); });
        const r6 = await R(); ok(Math.abs(r6.x - (r5.x + 140)) < 2 && Math.abs(r6.y - (r5.y - 90)) < 2,
          'modale : glissée au toucher (pointeur tactile) par la barre de titre', [r5, r6]);
        await pd.setViewportSize({ width: 520, height: 420 }); await sleep(150); const r7 = await R();
        ok(r7.x >= 0 && r7.y >= 0 && r7.x + r7.w <= r7.W + .5 && r7.y + r7.h <= r7.H + .5, 'modale : fenêtre du navigateur réduite : la modale reste entière dedans', r7);
        await pd.setViewportSize({ width: 1200, height: 760 }); await pd.dblclick('#mSelT'); await sleep(100); }
      await pd.selectOption('#mSel #decHaut', '8'); await sleep(300);
      ok((await ed(pd, `ED.draft().decors[0].haut`)) === 8 && await ed(pd, `ED.E('!!DECOR_SH.get(GM.decors[0])')`),
        'decors : hauteur choisie (8 m), ombre calculée par le jeu à chaud');
      await pd.keyboard.press('Escape'); await sleep(80);
      const sc = (x, z) => ed(pd, `ED.toScr(${x},${z})`);
      // image réellement dessinée par le jeu affiché (cadre non rechargé : marqueur de page) : centre, angle, largeur, et ordre par rapport aux toits (piliers de la statue) dessinés au même endroit
      await ed(pd, `ED.E('window.__vivant=1')`);
      const vu = () => ed(pd, `ED.E('(()=>{const d=GM.decors[0],im=decorImg(d.src),seq=[],f=ctx.fill,di=ctx.drawImage;let on=false,a0=appel,r={};const bl=new Map(LY.bld.map(b=>[b.p,b]));appel=(n,...a)=>{if(n==="objets")on=true;return a0(n,...a);};'
        + 'ctx.fill=function(...a){const b=bl.get(a[0]);if(on&&b&&b.bb[0]<d.x+4&&b.bb[1]>d.x-4&&b.bb[2]<d.z+4&&b.bb[3]>d.z-4)seq.push("t");return f.apply(this,a);};'
        + 'ctx.drawImage=function(i,...a){if(i===im&&!r.w){const T=this.getTransform();r={cx:(T.e/DPR-VW/2)/cam.s+cam.x,cz:(T.f/DPR-VH/2)/cam.s+cam.z,ang:Math.atan2(T.b,T.a)*180/Math.PI,w:a[2]};seq.push("d");}return di.call(this,i,...a);};'
        + 'try{render(1/30);}finally{appel=a0;ctx.fill=f;ctx.drawImage=di;}r.seq=seq.join("");r.vivant=window.__vivant;return r;})()')`);
      const apres = v => v.seq.includes('t') && v.seq.indexOf('d') > v.seq.lastIndexOf('t'),
        avant = v => v.seq.includes('t') && v.seq.indexOf('d') >= 0 && v.seq.indexOf('d') < v.seq.indexOf('t');
      { await pd.click(await vuBloc(pd, '#decList [data-dec="d1"]')); await sleep(200); await pd.selectOption('#mSel #decHaut', '0'); await sleep(150);
        const v0 = await vu();
        ok(avant(v0), 'decors : au sol, niveau 0, sous les toits (piliers de la statue) qu\'elle recouvre ' + JSON.stringify(v0));
        await pd.selectOption('#mSel #decRang', '1'); await sleep(150); const v1 = await vu();
        ok(apres(v1) && v1.vivant === 1 && await ed(pd, `window.ED.ready`),
          'decors : niveau 1 choisi dans la fenêtre : dessinée au-dessus des toits aussitôt, sans recharger le jeu affiché ' + JSON.stringify(v1));
        await pd.selectOption('#mSel #decRang', '0'); await sleep(150); ok(avant(await vu()), 'decors : retour au niveau 0 : de nouveau sous les toits, aussitôt');
        await pd.selectOption('#mSel #decHaut', '8'); await sleep(150);
          ok(apres(await vu()), 'decors : hauteur 8 m (niveau 0) : au-dessus des toits de 1,3 m, aussitôt (hauteur plus grande à rang égal)');
        const dm = await ed(pd, `ED.decors.list()[0]`); await pd.keyboard.press('Escape'); await sleep(60);
        ok(dm.rang === undefined && dm.haut === 8, 'decors : niveau 0 : clé rang absente'); }
      await drag(pd, await sc(-29, -.7), await sc(-24, -.7)); d = (await ed(pd, `ED.decors.list()`))[0];
      ok(Math.abs(d.x + 24) < .15 && Math.abs(d.z + .7) < .15 && !(await ed(pd, `ED.modal()`)), 'decors : glissée de 5 m (sans fenêtre) ' + d.x + ', ' + d.z);
      { const v = await vu(); ok(Math.abs(v.cx - d.x) < .01 && Math.abs(v.cz - d.z) < .01 && v.vivant === 1,
        'decors : position dessinée par le jeu affiché = position glissée, sans recharger ' + JSON.stringify(v)); }
      const c0 = await ed(pd, `ED.decors.corner('d1',0)`), c2 = await ed(pd, `ED.decors.corner('d1',2)`);
      await drag(pd, await sc(c0[0], c0[1]), await sc(c0[0] + (c0[0] - c2[0]), c0[1] + (c0[1] - c2[1]))); d = (await ed(pd, `ED.decors.list()`))[0];
      const c2b = await ed(pd, `ED.decors.corner('d1',2)`);
      ok(Math.abs(d.w - 12) < .3 && Math.abs(d.h / d.w - .5) < .01 && Math.hypot(c2b[0] - c2[0], c2b[1] - c2[1]) < .15,
        'decors : coin glissé : 12 x 6 m, proportions gardées, coin opposé fixe ' + d.w + ' x ' + d.h);
      { const v = await vu(); ok(Math.abs(v.w - d.w) < .01 && v.vivant === 1, 'decors : taille dessinée par le jeu affiché = taille glissée, sans recharger ' + v.w); }
      const rh = await ed(pd, `ED.decors.rot('d1')`); await drag(pd, await sc(rh[0], rh[1]), await sc(d.x + 8, d.z)); d = (await ed(pd, `ED.decors.list()`))[0];
      ok(Math.abs(d.angle - 90) < 2 && d.w > 11, 'decors : rond glissé à l\'est : tournée de ' + d.angle + '°');
      { const v = await vu(); ok(Math.abs(v.ang - d.angle) < .01 && v.vivant === 1,
        'decors : angle dessiné par le jeu affiché = angle glissé, sans recharger ' + v.ang); }
      await pd.setInputFiles('#decFile', tmp);
        await pd.waitForFunction(() => /Cliquer sur la carte/.test((document.getElementById('decMsg') || {}).textContent || ''), null, { timeout: 10000 });
      ok(fs.readdirSync(DIR).filter(f => f.startsWith('essai-decor-' + process.pid)).length === 1,
        'decors : même fichier choisi deux fois : un seul fichier dans img/decors/');
      await pd.click(await vuBloc(pd, '#bDecAdd')); await sleep(100);
      ok(!/Cliquer/.test(await pd.textContent('#bDecAdd')) && (await ed(pd, `ED.decors.list()`)).length === 1, 'decors : pose annulée par le bouton');
      const post = (name, data) => ed(pd,
        `fetch('/api/decors',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:${JSON.stringify(name)},data:${JSON.stringify(data)}})}).then(r=>r.status)`);
      const b64 = s => Buffer.from(s).toString('base64');
      ok(await post('x.svg', b64('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')) === 422 && await post('x.png', b64('pas un png')) === 422 &&
        await post('x.gif', b64('GIF89a')) === 422
        && await post('x.svg', b64('<svg xmlns="http://www.w3.org/2000/svg"><image href="https://exemple.org/a.png"/></svg>')) === 422 &&
          !fs.readdirSync(DIR).some(f => /^x\./.test(f)), 'decors : SVG avec script ou ressource externe, PNG illisible, GIF refusés (rien d\'écrit)');
      const diffOk = g => ed(pd, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:${JSON.stringify(g)}})}).then(r=>r.json()).then(r=>r.ok)`);
      const D0 = { id: 'a', src: 'img/decors/a.svg', x: 0, z: 0, w: 4, angle: 0, haut: 2 };
      ok(await diffOk({ decors: [D0] }) === true && await diffOk({ decors: [Object.assign({}, D0, { src: '../lieux/x.svg' })] }) === false &&
        await diffOk({ decors: [Object.assign({}, D0, { w: 0 })] }) === false
        && await diffOk({ decors: [D0, D0] }) === false && await diffOk({ decors: [Object.assign({}, D0, { rang: 9 })] }) === false &&
          await diffOk({ decors: [Object.assign({}, D0, { z9: 1 })] }) === false,
          'decors : serveur : format accepté ; chemin hors img/decors, taille nulle, id en double, rang hors bornes, clé inconnue refusés');
      await pd.click('#bDiff'); await pd.waitForSelector('#diff .a', { timeout: 10000 }); await pd.click('#bSave');
        await pd.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 10000 });
      const G = S.parse(fs.readFileSync(gp(id), 'utf8')).decors;
      ok(G && G.length === 1 && G[0].src === src && G[0].haut === 8 && Math.abs(G[0].angle - 90) < 2,
        'decors : enregistrés dans ' + id + '.game.js ' + JSON.stringify(G));
      await pd.click('#bCancel'); await sleep(80);
      await pd.click(await vuBloc(pd, '#decList [data-dec="d1"]')); await sleep(150); await pd.click('#mSel #bDecDel'); await sleep(100);
      ok(!(await ed(pd, `'decors' in ED.draft()`)) && !(await ed(pd, `ED.modal()`)), 'decors : image supprimée (liste vide retirée de GAME)');
      await pd.close();
      const jd = await browser.newPage({ viewport: { width: 900, height: 600 } }); jd.on('pageerror', e => errors.push('decors jeu: ' + String(e.message || e)));
      await jd.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
        await jd.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 30000 });
      await jd.waitForFunction(() => GM.decors && decorImg(GM.decors[0].src), null, { timeout: 10000 });
      const J = await jd.evaluate(`(()=>{act('speed',0);cam.g=null;cam.follow=-1;cam.x=GM.decors[0].x;cam.z=GM.decors[0].z;cam.s=14;G.wx.type='sun';wet=0;let n=0;const di=ctx.drawImage,im=decorImg(GM.decors[0].src);ctx.drawImage=function(a,...r){if(a===im)n++;return di.call(this,a,...r);};render(.05);ctx.drawImage=di;return {n,sh:!!DECOR_SH.get(GM.decors[0])};})()`);
      ok(J.n === 1 && J.sh, 'decors : jeu.html (file://) : image chargée par Image(), dessinée, ombre calculée ' + JSON.stringify(J));
      await jd.close();
    } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id));
      for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR) : []) if (f.startsWith('essai-decor-' + process.pid) || /^x\./.test(f)) fs.unlinkSync(path.join(DIR, f));
      if (!dirHad && fs.existsSync(DIR) && !fs.readdirSync(DIR).length) { fs.rmdirSync(DIR); try { fs.rmdirSync(path.dirname(DIR)); } catch (e) { } }
        try { fs.unlinkSync(tmp); } catch (e) { } }
    ok(!errors.length, 'decors : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    console.log(id + ' (décors images) :\n  ' + out.join('\n  '));
  }
  // ── freins et gare sur la carte (#57 point 4) : chaque zone de freinage (Frein 1…n, toutes identiques) et la gare cliquables (contour orange, priorité la plus basse) ;
  //    clic = fenêtre modale commune (curseurs bornés, boutons, Origine ; aucune saisie) ; GAME.site.zones / catwalks.side / stopBack écrits, validés, appliqués par le moteur
  return fail;
};
