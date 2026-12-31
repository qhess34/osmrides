'use strict';
// Profondeur des travées, zone d’attente du quai, entrée de la file (lot 1 de tools/editor-test.js, appelé par base.js)
module.exports = async (C, { ok, page }) => {
  const { ed, sleep, drag, SHOT, ouvreB, S } = C;
  // ── profondeur des travées d'attente (GAME.board, issue #27) : calcul affiché, poignée glissée, valeur saisie, bornes, retour au calcul, réglée de nouveau (écrite) ──
  const D0 = await ed(page, `ED.depth()`);
  ok(!D0.game && D0.depth === D0.calc && !(await page.$('#side #depth')),
    `travées : calcul, plus de champ chiffré dans le panneau (08/12) (${D0.calc} m, ${D0.rows} rang(s))`);
  const dH = d => [D0.u.o[0] + D0.u.r[0] * d, D0.u.o[1] + D0.u.r[1] * d];
  const DL = Math.min(1.5, Math.max(.25, D0.max - D0.depth)); // quai court (Goudurix, 3,9 m) : la borne haute dépend du quai (osmrides#53)
  await ed(page, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${dH(D0.depth)[0]};cam.z=${dH(D0.depth)[1]};cam.s=22;0')`); await sleep(100);
  await drag(page, await ed(page, `ED.toScr(${dH(D0.depth).join(',')})`), await ed(page, `ED.toScr(${dH(D0.depth + DL).join(',')})`));
  let D1 = await ed(page, `ED.depth()`);
  ok(D1.game && Math.abs(D1.depth - Math.min(D0.max, D0.depth + DL)) < .15 && (await ed(page, `ED.draft().board.depth`)) === D1.depth && D1.rows >= D0.rows &&
    await ed(page, `ED.sel().t==='depth'`), `travées : poignée glissée (${D0.depth} -> ${D1.depth} m, ${D1.rows} rangs)`);
  const setD = async v => { await ed(page, `ED.depthPose(${v})`); await sleep(80); return ed(page, `ED.depth()`); }; // poignée posée à v (comme la glisser)
  D1 = await setD(20); ok(D1.depth === D1.max && (await ed(page, `ED.draft().board.depth`)) === D1.max, `travées : borne haute (${D1.depth} m)`);
  D1 = await setD(.1); ok(D1.depth === D1.min && D1.rows === 1, `travées : borne basse, un rang (${D1.depth} m)`);
  await ed(page, `ED.openSel()`); await page.click('#mSel #bDepthAutoM'); await sleep(80); await page.keyboard.press('Escape'); await sleep(60);
    D1 = await ed(page, `ED.depth()`);
  ok(!(await ed(page, `'board' in ED.draft()`)) && D1.depth === D0.calc && !D1.game, 'travées : retour au calcul auto (clé retirée de GAME)');
  const DT = Math.round(Math.min(D0.max, D0.calc + 1.9) * 100) / 100; D1 = await setD(DT);
  ok(D1.depth === DT && D1.rows === Math.floor((DT - D1.min) / .6 + 1e-6) + 1 && await ed(page, `ED.E('GDEPTH===${DT}&&BWALK>=PGATE+GDEPTH+.5-.31')`),
    `travées : profondeur saisie ${DT} m, ${D1.rows} rangs (écrite)`);
  // ── zone d'attente du quai (GAME.boardAreas) ──
  await page.evaluate(() => ED.objet('quai')); await sleep(150); await page.click('#mSel #bQArea'); await sleep(150); await page.keyboard.press('Escape');
    await sleep(60); // fenêtre du quai, puis zone d'attente
  const A0 = await ed(page, `ED.area()`);
  ok(A0.length >= 3 && !(await ed(page, `ED.areaEd()`)) && await ed(page, `ED.sel().t==='area'`), `zone d'attente calculée affichée (${A0.length} sommets)`);
  const back = await ed(page, `(()=>{const P=ED.area();let i=0,m=-1e9;P.forEach((q,j)=>{const l=ED.E('latA('+q[0]+','+q[1]+')');if(l>m){m=l;i=j;}});const b=ED.E('BAYS[0]');return {i,rx:b.rx,rz:b.rz};})()`);
  const s2 = await ed(page, `ED.E('cam.s')`), mv = [back.rx * 1.5 * s2, back.rz * 1.5 * s2];
  const dragV = async () => { const q = (await ed(page, `ED.area()`))[back.i], v = await ed(page, `ED.toScr(${q[0]},${q[1]})`);
    await drag(page, v, [v[0] + mv[0], v[1] + mv[1]]); return q; };
  let q0 = await dragV(), A1 = await ed(page, `ED.draft().boardAreas&&ED.draft().boardAreas[0]`);
  ok(A1 && A1.pts.length === A0.length && Math.abs(A1.pts[back.i][0] - q0[0] - back.rx * 1.5) < .15 && Math.abs(A1.pts[back.i][1] - q0[1] - back.rz * 1.5) < .15,
    `sommet ${back.i + 1} déplacé à la souris (${A1 && A1.pts[back.i]})`);
  const mid = await ed(page, `(()=>{const P=ED.area(),i=${back.i},r=P[(i+1)%P.length];return ED.toScr((P[i][0]+r[0])/2,(P[i][1]+r[1])/2);})()`);
  await drag(page, mid, [mid[0] + mv[0] * .4, mid[1] + mv[1] * .4]);
  let A2 = await ed(page, `ED.draft().boardAreas[0]`);
  ok(A2.pts.length === A0.length + 1 && await ed(page, `ED.sel().v===${back.i + 1}`), `sommet ajouté au milieu d'un bord (${A2.pts.length} sommets)`);
  await ed(page, `ED.openSel()`); await page.click('#bDelVtx'); await sleep(80); A2 = await ed(page, `ED.draft().boardAreas[0]`);
  ok(A2.pts.length === A0.length, 'sommet supprimé (bouton Supprimer le sommet)');
  await page.click('#bAreaAuto'); await sleep(80); await page.keyboard.press('Escape'); await sleep(60);
  ok(!(await ed(page, `'boardAreas' in ED.draft()`)) && !(await ed(page, `ED.areaEd()`)) && JSON.stringify(await ed(page, `ED.area()`)) === JSON.stringify(A0),
    'retour au calcul auto (clé retirée de GAME)');
  q0 = await dragV(); A1 = await ed(page, `ED.draft().boardAreas[0]`);
  ok(await ed(page, `ED.E('BSLOTS.length===SEATS&&BSLOTS.every(s=>inA(s[0],s[2],.19))')`), 'éditeur : places d\'attente recalculées dans le polygone');
  // ── fin de file et aimant (issue #24) : repère de fin de file, sommet créé au milieu du bord le plus proche puis glissé près du point de fin de file (collé
  //    exactement), Alt maintenue (pas d'aimant), relâché de nouveau près du point (collé) ; ce polygone est écrit et vérifié dans le jeu (entrée sans saut)
  const V = await ed(page, `ED.viaEnd()`), via = await ed(page, `ED.E('(SITE.board.via||[]).slice(-1)[0]||null')`);
  ok(V && V.pts.length >= 2 && V.edges.length === 2 && (!via || Math.hypot(V.end[0] - via[0], V.end[1] - via[1]) < .01),
    `fin de file affichée (${V && V.end}, ${V && V.pts.length} points, allée ${V && V.w} m)`);
  const sPx = await ed(page, `ED.snapPx`);
  const em = await ed(page, `(()=>{const P=ED.area(),e=${JSON.stringify(V.end)};let i=0,m=1e9;P.forEach((q,j)=>{const r=P[(j+1)%P.length],d=Math.hypot((q[0]+r[0])/2-e[0],(q[1]+r[1])/2-e[1]);if(d<m){m=d;i=j;}});const r=P[(i+1)%P.length];return {i,s:ED.toScr((P[i][0]+r[0])/2,(P[i][1]+r[1])/2)};})()`);
  let es = await ed(page, `ED.toScr(${V.end[0]},${V.end[1]})`);
  await drag(page, em.s, [es[0] + 5, es[1] - 4]);
  let A3 = await ed(page, `ED.draft().boardAreas[0]`), vi = em.i + 1;
  ok(A3.pts.length === A1.pts.length + 1 && A3.pts[vi][0] === V.end[0] && A3.pts[vi][1] === V.end[1],
    `aimant : sommet créé collé au point de fin de file à 6 px (${A3.pts[vi]})`);
  es = await ed(page, `ED.toScr(${V.end[0]},${V.end[1]})`); const s3 = await ed(page, `ED.E('cam.s')`);
  await page.keyboard.down('Alt'); await drag(page, es, [es[0] + 6, es[1]]); await page.keyboard.up('Alt');
  A3 = await ed(page, `ED.draft().boardAreas[0]`);
  ok(Math.abs(A3.pts[vi][0] - V.end[0] - 6 / s3) < .03 && A3.pts[vi][1] === V.end[1], `Alt maintenue : sommet posé librement à 6 px (${A3.pts[vi]})`);
  es = await ed(page, `ED.toScr(${A3.pts[vi][0]},${A3.pts[vi][1]})`); const far = await ed(page, `ED.toScr(${V.end[0]},${V.end[1]})`);
  await drag(page, es, [far[0] + sPx + 6, far[1]]); A3 = await ed(page, `ED.draft().boardAreas[0]`);
  ok(!(A3.pts[vi][0] === V.end[0] && A3.pts[vi][1] === V.end[1]), `au-delà de ${sPx} px : pas d'aimant`);
  es = await ed(page, `ED.toScr(${A3.pts[vi][0]},${A3.pts[vi][1]})`);
  await drag(page, es, [far[0] - 3, far[1] + 7]); A3 = await ed(page, `ED.draft().boardAreas[0]`);
  ok(A3.pts[vi][0] === V.end[0] && A3.pts[vi][1] === V.end[1], `sommet glissé collé de nouveau au point de fin de file (${A3.pts[vi]})`);
  const eg = V.edges[0], egs = await ed(page, `ED.toScr(${eg[0]},${eg[1]})`), es2 = await ed(page, `ED.toScr(${V.end[0]},${V.end[1]})`);
  const egOk = Math.hypot(egs[0] - es2[0], egs[1] - es2[1]) > 2 * sPx + 4; // bord de l'allée assez loin du point de fin pour un test sans ambiguïté
  if (egOk) { await drag(page, es2, [egs[0] + 4, egs[1] + 4]); const A4 = await ed(page, `ED.draft().boardAreas[0]`);
    ok(A4.pts[vi][0] === eg[0] && A4.pts[vi][1] === eg[1], `aimant : bord de l'allée au bout de la file (${A4.pts[vi]})`);
    const eb = await ed(page, `ED.toScr(${eg[0]},${eg[1]})`); await drag(page, eb, [es2[0] + 2, es2[1] + 2]); }
  A3 = await ed(page, `ED.draft().boardAreas[0]`);
  ok(A3.pts[vi][0] === V.end[0] && A3.pts[vi][1] === V.end[1], 'polygone raccordé à la fin de file (écrit)');
  if (SHOT) { await ouvreB(page, 'b1'); await page.setViewportSize({ width: 800, height: 500 }); await sleep(600);
    await page.screenshot({ path: SHOT, type: 'jpeg', quality: 70 }); await page.setViewportSize({ width: 1200, height: 760 }); await sleep(300);
    await page.keyboard.press('Escape'); await sleep(60); }
  { const T = JSON.parse(await ed(page, `ED.E('JSON.stringify(trains.map(t=>{const f=mkF();carFrame(t,2,f);return [f.p.x,f.p.z];}))')`)); // trains cliquables, au garage compris (propriétaire 31/12) ; à quai : la gare, même fenêtre
    const h = []; for (const q of T) h.push(await ed(page, `(()=>{ED.E('cam.s=8;0');const h=ED.hit(${q.join(',')});return h&&h.t+':'+h.id;})()`)); ok(h.length && h.includes('freins:Train') && h.every(x => /^freins:(Train|St)$/.test(x)), `trains : clic sur chacun (${h})`); }
  // ── fin de la file (GAME.queueEnd, propriétaire 31/12) : le losange passe avant le chemin, se glisse, revient à l'origine ──
  { const rdy = async () => { await sleep(400); await page.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(300); };
    const a0 = await ed(page, `JSON.stringify(ED.draft().boardAreas)`), F0 = (await ed(page, `ED.viaEnd()`)).end, T = [F0[0] + 1.5, F0[1] + 1];
    const voir = async e => { await ed(page, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${e[0]};cam.z=${e[1]};cam.s=18;0')`); await sleep(100); return ed(page, `ED.toScr(${e.join(',')})`); };
    const c = await voir((await ed(page, `ED.qe()`)).end); await page.mouse.click(c[0], c[1]); await sleep(200); await page.keyboard.press('Escape'); await sleep(100); // autre chose choisi : la zone d'attente (sommet au même point) ne l'est plus
    const q = await voir(F0);
    ok(await ed(page, `(()=>{const h=ED.hit(${F0.join(',')});return !!h&&h.t==='qf';})()`), 'fin de file : le losange prend le clic, pas le chemin');
    await drag(page, q, await ed(page, `ED.toScr(${T.join(',')})`)); await rdy();
    const g = await ed(page, `ED.draft().queueEnd`), F1 = (await ed(page, `ED.viaEnd()`)).end;
    ok(g && Math.hypot(g.x - T[0], g.z - T[1]) < .15 && Math.hypot(F1[0] - g.x, F1[1] - g.z) < .02, `fin de file : losange glissé, file prolongée jusqu'à lui (${F0} → ${F1})`);
    await ed(page, `ED.openSel()`); await page.click('#mSel #bQfAutoM'); await rdy(); await page.keyboard.press('Escape');
    ok(!(await ed(page, `'queueEnd' in ED.draft()`)) && JSON.stringify((await ed(page, `ED.viaEnd()`)).end) === JSON.stringify(F0) && a0 === await ed(page, `JSON.stringify(ED.draft().boardAreas)`),
      'fin de file : retour à l\'origine, zone d\'attente gardée');
    ok(S.validate({ queueEnd: { x: 1 } }).errors.length === 1 && !S.validate({ queueEnd: { x: 1, z: 2 } }).errors.length, 'fin de file : validation'); }
  // ── entrée de la file (GAME.queueEntry, issue #39) : calcul affiché, poignée glissée (rechargement du cadre), champs, bornes, retour au calcul, réglée de nouveau (écrite) ──
  { const rdy = async () => { await sleep(400); await page.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
    await sleep(300); };
    const Q0 = await ed(page, `ED.qe()`);
    ok(!Q0.game && Q0.len === Q0.calc.len && !(await page.$('#qeBox, #qeLen, #qeAng')),
      `entrée : calcul, aucune valeur à saisir dans le panneau (propriétaire 08/12) (${Q0.calc.len} m à ${Q0.calc.ang}°)`);
    await ed(page, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${Q0.end[0]};cam.z=${Q0.end[1]};cam.s=18;0')`); await sleep(100);
    const t = (Q0.calc.ang + 25) * Math.PI / 180, L = Math.max(1.5, Q0.calc.len * .8), tg = [Q0.o[0] + Math.cos(t) * L, Q0.o[1] + Math.sin(t) * L];
    await drag(page, await ed(page, `ED.toScr(${Q0.end.join(',')})`), await ed(page, `ED.toScr(${tg.join(',')})`)); await rdy();
    let Q1 = await ed(page, `ED.qe()`), dq = await ed(page, `ED.draft().queueEntry`);
    ok(Q1.game && dq && Math.abs(dq.len - L) < .2 && Math.abs(((dq.ang - Q0.calc.ang - 25) % 360 + 540) % 360 - 180) < 2 &&
      await ed(page, `ED.sel()&&ED.sel().t==='qe'`), `entrée : poignée glissée (${dq && dq.len} m à ${dq && dq.ang}°, retenu ${Q1.len} m)`);
    ok(await ed(page, `ED.E('(QS.link.length?QS.link[0]:ENTRY0).every((v,i)=>Math.abs(v-queueEntry().end[i])<.01)&&SITE.approach.every(a=>{const q=a.pts[a.pts.length-1],e=queueEntry().end;return Math.hypot(q[0]-e[0],q[1]-e[1])<.01;})')`),
      'entrée : appliquée par le moteur (raccord et accès jusqu\'au bout)');
    const qTo = async (len, ang) => { const Qc = await ed(page, `ED.qe()`), a = ang * Math.PI / 180,
      tq = [Qc.o[0] + Math.cos(a) * len, Qc.o[1] + Math.sin(a) * len]; // glisser la poignée (seule façon de régler l'entrée, 08/12)
      await ed(page, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${(Qc.o[0] + tq[0]) / 2};cam.z=${(Qc.o[1] + tq[1]) / 2};cam.s=${len > 20 ? 9 : 18};0')`);
        await sleep(100);
      await drag(page, await ed(page, `ED.toScr(${Qc.end.join(',')})`), await ed(page, `ED.toScr(${tq.join(',')})`)); await rdy(); };
    await qTo(40, Q0.calc.ang);
    Q1 = await ed(page, `ED.qe()`); ok((await ed(page, `ED.draft().queueEntry.len`)) === 30 && Q1.len <= 30,
      `entrée : borne haute 30 m (retenu ${Q1.len} m${Q1.clamped ? ', ramené sur la surface praticable' : ''})`);
    ok(S.validate({ queueEntry: { len: 31, ang: 0 } }).errors.length === 1 && S.validate({ queueEntry: { len: 2, ang: 0, x: 1 } }).errors.length === 1 &&
      !S.validate({ queueEntry: { len: 2, ang: -90 } }).errors.length, 'entrée : validation (bornes, clé inconnue)');
    await ed(page, `ED.openSel()`); await page.click('#mSel #bQeAutoM'); await rdy(); await page.keyboard.press('Escape');
      Q1 = await ed(page, `ED.qe()`); // fenêtre de l'entrée (poignée choisie)
    ok(!(await ed(page, `'queueEntry' in ED.draft()`)) && !Q1.game && JSON.stringify(Q1.end) === JSON.stringify(Q0.end),
      'entrée : retour au calcul auto (clé retirée de GAME)');
    const LS = Math.round((Q0.calc.len + 1) * 10) / 10, AS = Math.round(Q0.calc.ang + 10);
    await qTo(LS, AS);
    dq = await ed(page, `ED.draft().queueEntry`);
      ok(dq && Math.abs(dq.len - LS) < .2 && Math.abs(((dq.ang - AS) % 360 + 540) % 360 - 180) < 2 && !!(await ed(page, `ED.draft().barriers.b1`)),
      `entrée : réglée en glissant (${dq && dq.len} m à ${dq && dq.ang}°, écrite) ; barrières gardées`); }
};
