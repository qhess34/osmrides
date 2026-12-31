'use strict';
// Freins et gare sur la carte : --seulement=freins
module.exports = async (C) => {
  const { ONLY, fs, path, ROOT, gp, startServer, browser, BASE, sleep, ed, S, drag, stopServer } = C;
  let fail = 0;
  for (const id of (!ONLY || ONLY === 'freins' ? ['goudurix', 'oziris'] : []).filter(e => fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', e + '.js')))) {
    const out = [], errors = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
    const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null; if (had != null) fs.unlinkSync(gp(id));
    try {
      await startServer();
      const pn = await browser.newPage({ viewport: { width: 1200, height: 760 } });
      pn.on('pageerror', e => errors.push(String(e.message || e)));
      await pn.goto(BASE + '/editor/?site=' + id);
      const rdn = async () => { for (;;) { await pn.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
        await sleep(700); if (await pn.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
      await rdn();
      const F = await ed(pn, `ED.freins.info()`), nbk = await ed(pn, `ED.E('BLK.length')`), ZF = await ed(pn, `ED.E('ZF')`), ctx = { blocs: F.zones.length, blk: nbk };
      ok(F.zones.length >= 1 && F.zones.every((z, i) => z.name === 'Frein ' + (i + 1) && z.id === 'B' + (i + 1) && z.pts.length > 2) && F.gare.name === 'Gare' &&
        F.gare.pts.length > 2,
        `freins ${id} : zones ${F.zones.map(z => z.name).join(', ')} et gare dessinées sur la carte (aucune « finale »)`);
      ok(!/[Ff]rein final|avant gare/.test(await pn.textContent('body')),
        `freins ${id} : aucun texte « frein final »`);
      const at = async (P, f = .5) => { const q = P[Math.min(P.length - 1, Math.round((P.length - 1) * f))];
        await ed(pn, `(()=>{const c=ED.E('cam');c.g=null;c.follow=-1;c.key='';c.x=${q[0]};c.z=${q[1]};c.s=10;})()`); await sleep(250);
        return ed(pn, `ED.toScr(${q[0]},${q[1]})`); };
      const esc = async () => { await pn.keyboard.press('Escape'); await sleep(80); };
      const setR = async (k, v) => { await pn.evaluate(([k, v]) => { const el = document.querySelector('#mSel [data-fr="' + k + '"]'); el.value = v;
        el.dispatchEvent(new Event('change')); }, [k, v]); await rdn(); };
      for (const z of F.zones) { // clic sur chaque zone : fenêtre au nom de la zone, mêmes réglages partout
        const q = await at(z.pts); await pn.mouse.click(q[0], q[1]); await sleep(250);
        const sl = await ed(pn, `ED.sel()`),
          keys = await pn.evaluate(() => [...document.querySelectorAll('#mSel [data-fr],#mSel [data-fb]')].map(e => e.dataset.fr ||
          e.dataset.fb).filter((v, i, a) => a.indexOf(v) === i).join());
        ok(sl && sl.t === 'freins' && sl.id === z.id && await ed(pn, `ED.modal()`) && (await pn.textContent('#mSelT')) === z.name &&
          !(await pn.$('#mSel input[type=number],#mSel input[type=text]')) && /^trim,launch,stop,hold,drive(,dv,da)?,cw$/.test(keys),
          `freins ${id} : clic sur ${z.name} = fenêtre « ${z.name} », réglages ${keys}, aucun champ à saisir`); await esc(); }
      { const A = await ed(pn, `ED.area()`), c = A.reduce((o, p) => [o[0] + p[0] / A.length, o[1] + p[1] / A.length], [0, 0]);
        let sa = null; // priorité : la zone d'attente reste au-dessus de la gare
        for (const v of A) { const q = await at([[(c[0] + v[0]) / 2, (c[1] + v[1]) / 2]]); await pn.mouse.click(q[0], q[1]); await sleep(250);
          sa = await ed(pn, `ED.sel()`); await esc(); if (sa && sa.t !== 'depth') break; } // hors de la poignée des travées
        ok(sa && sa.t === 'area', `freins ${id} : clic dans la zone d'attente = zone d'attente (priorité sur la gare)` + (sa && sa.t === 'area' ? '' :
          ' ' + JSON.stringify(sa))); }
      // dernière zone (avant la gare ou le pont) : arrêt obligatoire NON, vitesse limite, passerelle ; appliqués par le moteur (ZRG) ; fenêtre gardée après le rechargement
      const zl = F.zones[F.zones.length - 1]; let q = await at(zl.pts, .4); await pn.mouse.click(q[0], q[1]); await sleep(250);
      ok(await pn.getAttribute('#mSel [data-fb="stop"][data-v="true"]', 'aria-pressed') === 'true',
        `freins ${id} : ${zl.name} : arrêt obligatoire par défaut (moteur d'avant), affiché`);
      await pn.click('#mSel [data-fb="stop"][data-v="false"]'); await rdn();
      ok((await ed(pn, `ED.draft().site.zones['${zl.id}'].stop`)) === false && (await ed(pn, `ED.E('${zl.id === ZF ? 'ZFR' : 'ZPR'}.stop')`)) === false &&
        await ed(pn, `ED.modal()`) && (await pn.textContent('#mSelT')) === zl.name && await pn.isDisabled('#mSel [data-fr="hold"]'),
        `freins ${id} : ${zl.name} sans arrêt obligatoire : écrit, appliqué, fenêtre rouverte, temps d'arrêt grisé`);
      await setR('trim', 4.5);
      ok((await ed(pn, `ED.draft().site.zones['${zl.id}'].trim.v`)) === 4.5 && (await ed(pn, `ED.E('${zl.id === ZF ? 'ZFR' : 'ZPR'}.tr')`)) === 4.5 &&
        /4,5 m\/s/.test(await pn.textContent('#mSel')), `freins ${id} : ${zl.name} vitesse limite 4,5 m/s (curseur) écrite et appliquée`);
      await pn.click('#mSel [data-fb="cw"][data-v="left"]'); await rdn();
      ok((await ed(pn, `ED.draft().site.catwalks.side['${zl.id}']`)) === 'left' && (await ed(pn, `ED.E('SITE.catwalks.side["${zl.id}"]')`)) === 'left',
        `freins ${id} : passerelle de ${zl.name} à gauche (catwalks.side)`);
      const v1 = S.validate(await ed(pn, `ED.draft()`), ctx);
      ok(!v1.errors.length, `freins ${id} : schéma valide (${JSON.stringify(await ed(pn, `ED.draft().site`))})`, v1.errors);
      const sv = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:ED.draft(),ctx:${JSON.stringify(ctx)}})}).then(r=>r.json()).then(j=>j.ok===true)`);
      const sx = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{zones:{B${F.zones.length + 1}:{stop:true}}}},ctx:${JSON.stringify(ctx)}})}).then(r=>r.json()).then(j=>j.ok===false)`);
      ok(sv && sx, `freins ${id} : serveur : accepté ; zone B${F.zones.length + 1} inexistante refusée`);
      await pn.click('#mSel #bFRev'); await rdn();
      ok(!(await ed(pn, `!!ED.draft().site`)) && (await ed(pn, `ED.E('${zl.id === ZF ? 'ZFR' : 'ZPR'}.stop')`)) === true,
        `freins ${id} : Origine de ${zl.name} : GAME.site retiré, arrêt obligatoire revenu`); await esc();
      if (nbk) { // zone suivie d'un canton : mêmes boutons, moteurs NON
        await ed(pn, `ED.freins.show('B1')`); await sleep(200); await pn.click('#mSel [data-fb="drive"][data-v="none"]'); await rdn();
        ok((await ed(pn, `ED.draft().site.zones.B1.drive`)) === false && (await ed(pn, `ED.E('BDRV[0]')`)) === false &&
          !(await ed(pn, `ED.E('ZONES.find(z=>z.id==="B1").drive')`)), `freins ${id} : Frein 1 sans moteurs (drive:false) appliqué`);
        await pn.click('#mSel #bFRev'); await rdn();
          ok(!(await ed(pn, `!!ED.draft().site`)) && (await ed(pn, `ED.E('BDRV[0]')`)) === true, `freins ${id} : Origine de Frein 1 (moteurs revenus)`); await esc(); }
      // gare : clic sur son tronçon d'arrêt, arrêt avant la fin de la gare (curseur), Origine ; boutons vers la zone d'attente et les travées
      q = await at(F.gare.pts, .5); await pn.mouse.click(q[0], q[1]); await sleep(250);
      ok((await ed(pn, `ED.sel()&&ED.sel().t+':'+ED.sel().tab`)) === 'attr:gare' && (await pn.textContent('#mSelT')) === 'Attraction' &&
        await pn.isVisible('#mSel [data-fr="stopBack"]') && !(await pn.$('#mSel input[type=number]')),
        `freins ${id} : clic sur la gare = fenêtre « Attraction », onglet « Gare » (${F.gare.osm ? 'quai lu dans OSM' : 'profondeurs du quai par curseurs'})`);
      await setR('stopBack', 1.5);
      ok((await ed(pn, `ED.draft().site.stopBack`)) === 1.5 && (await ed(pn, `ED.E('SITE.stopBack')`)) === 1.5 && (await pn.textContent('#mSelT')) === 'Attraction',
        `freins ${id} : gare : arrêt 1,5 m avant la fin (stopBack) écrit et appliqué`);
      await pn.click('#mSel #bFRev'); await rdn(); ok(!(await ed(pn, `!!ED.draft().site`)), `freins ${id} : Origine de la gare`);
      await pn.click('#mSel #bFArea'); await sleep(150);
        ok((await ed(pn, `ED.sel().t`)) === 'area' && await ed(pn, `ED.modal()`), `freins ${id} : gare → zone d'attente du quai`); await esc();
      { const q0 = await at(F.zones[0].pts, .5), c0 = await ed(pn, `[ED.E('cam').x,ED.E('cam').z]`); await drag(pn, q0, [q0[0] + 50, q0[1]]);
        await sleep(100); // glisser sur une zone : la carte se déplace
        const c1 = await ed(pn, `[ED.E('cam').x,ED.E('cam').z]`);
          ok(c1[0] < c0[0] - 3 && !(await ed(pn, `ED.modal()`)) && !(await ed(pn, `!!ED.draft().site`)),
          `freins ${id} : glisser sur une zone déplace la carte, n'écrit rien`); }
      { // rail nu, hors d'un chemin (qui prend le clic) : clic = fenêtre « Rail du circuit », passerelle posée à gauche (20 m), bout tiré à la souris, retirée (propriétaire 31/12)
        const s0 = await ed(pn, `(()=>{const F=ED.freins.info(),Z=F.zones.concat(F.lift||[],F.gare).map(z=>[z.a,z.b]),occ=s=>Z.some(z=>s>z[0]-25&&s<z[1]+25);const L=ED.E('L');for(let s=60;s<L-60;s+=2){const f=ED.E('(()=>{const f=TR[Math.round('+s+'/DS)%N];return [f.p.x,f.p.z,f.U.y,inTunS('+s+')];})()');if(occ(s)||f[2]<.9||f[3]||ED.E('!!cheminA('+f[0]+','+f[1]+',2)'))continue;const q=ED.toScr(f[0],f[1]);
          if(ED.E('TR').every((g,i)=>Math.abs(i*ED.E('DS')-s)<8||Math.hypot(g.p.x-f[0],g.p.z-f[1])>7))return [s,f[0],f[1]];}return null;})()`);
        q = await at([[s0[1], s0[2]]]); await pn.mouse.click(q[0], q[1]); await sleep(250);
        ok((await pn.textContent('#mSelT')) === 'Rail du circuit' && await pn.isVisible('#mSel [data-fb="cw"][data-v="left"]'), `freins ${id} : clic sur un rail nu (s = ${s0[0]} m) = fenêtre « Rail du circuit » ${await pn.textContent('#mSelT')} ${JSON.stringify(await ed(pn, 'ED.sel()'))}`);
        await pn.click('#mSel [data-fb="cw"][data-v="left"]'); await rdn();
        const cw = () => ed(pn, `((ED.draft().site||{}).catwalks||{}).rails||null`), lg = () => ed(pn, `(()=>{const r=ED.E('freinsEd().rails[0]');return r?r.b-r.a:0;})()`), n = () => ed(pn, `ED.E('CATW.walks.filter(w=>w.id==="T0").length')`);
        const a = await lg(), R = await cw(); ok(R && R.length === 1 && R[0].side === 'left' && Math.abs(a - 20) < .1 && (await n()) === 1 && (await pn.textContent('#mSelT')) === 'Passerelle 1', `freins ${id} : passerelle posée à gauche, ${a.toFixed(1)} m, dessinée ${JSON.stringify(R)} ${await n()} « ${await pn.textContent('#mSelT')} » ${await ed(pn, 'ED.modal()')}`);
        ok(!S.validate(await ed(pn, `ED.draft()`), ctx).errors.length, `freins ${id} : passerelle de rail : schéma valide`); await esc();
        const B = await ed(pn, `(()=>{const r=ED.E('freinsEd().rails[0]'),p=s=>ED.E('(()=>{const p=frameAt('+s+',mkF()).p;return [p.x,p.z];})()');return [p(r.b),p(r.b+8)].map(q=>ED.toScr(q[0],q[1]));})()`);
        await ed(pn, `ED.freins.show('T0')`); await sleep(200); await esc(); await at([[s0[1], s0[2]]]); await drag(pn, B[0], B[1]); await rdn();
        const b = await lg(); ok(Math.abs(b - 28) < 1.5, `freins ${id} : bout tiré de 8 m : ${b.toFixed(1)} m`);
        await ed(pn, `ED.freins.show('T0')`); await sleep(200); await pn.click('#mSel [data-fb="cw"][data-v="none"]'); await rdn();
        ok(!(await ed(pn, `!!ED.draft().site`)) && (await n()) === 0, `freins ${id} : « Aucune » retire la passerelle du rail`); }
      await pn.close();
    } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
    ok(!errors.length, 'freins : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    console.log(id + ' (freins et gare) :\n  ' + out.join('\n  '));
  }
  // ── éditeur sans rechargement (propriétaire 07/12) : --seulement=rechargement ; bloc dans tools/editor-test-rechargement.js
  return fail;
};
