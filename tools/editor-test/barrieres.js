'use strict';
// Barrières posées à la main (lot 1 de tools/editor-test.js, appelé par base.js)
module.exports = async (C, { id, ok, errors }) => {
  const { BASE, ed, ouvreB, sleep, drag, browser } = C;
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  page.on('pageerror', e => errors.push(String(e.message || e)));
  page.on('console', m => { if (m.type() === 'error' && !/\.game\.js$|404/.test(((m.location() || {}).url || '') + m.text())) errors.push('console: ' + m.text()); });
  await page.goto(BASE + '/editor/?site=' + id);
  await page.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 30000 });
  // migration proposée seulement si le jeu fournit une salle (OSM.ctl ou SITE.booth) : sinon rien à reprendre
  ok((await page.isVisible('#secMig')) === !!(await ed(page, `ED.E('!!B0||!!defRoom()')`)), 'migration proposée (si le jeu fournit une salle)');
  // ── barrières (issue #37) : posées à la main, indépendantes, GAME.barriers 'b<n>' = {x, z, ang, len, open?, sw?} ──
  ok((await ed(page, `ED.gates().length`)) === 0 && !(await page.$('#gList')), 'sans game.js : aucune barrière (plus de calcul)');
  // anciennes clés (surcharge, suppression, ajout) : converties par le moteur, réécrites au format b<n> à la première modification
  const lg = await ed(page, `(()=>{const S=ED.E('SEG_IN'),q=S.P[1],r=S.P[0];ED.E('GM').barriers={entry:{x:r[0],z:r[1],a:{ang:10,len:1.5},b:{ang:100,len:1.5}},'fork:x:fork0':{off:true},'add:x:1':{x:q[0],z:q[1],a:{ang:0,len:2},b:{ang:-90,len:2}}};ED.E('reGates()');
    ED.refresh();return ED.gates().map(g=>[g.key,g.from,g.open]);})()`);
  ok(JSON.stringify(lg) === JSON.stringify([['b1', 'add:x:1', false], ['b2', 'entry', true]]),
    'anciennes clés converties en barrières indépendantes ' + JSON.stringify(lg));
  await ouvreB(page, 'b2'); await page.click('#bDelGate'); await sleep(100);
  ok(JSON.stringify(await ed(page, `Object.keys(ED.draft().barriers)`)) === '["b1"]',
    'première modification : fichier réécrit au format b<n> (ancienne entrée supprimée)');
  await ouvreB(page, 'b1'); await page.click('#bDelGate'); await sleep(100);
  ok(!(await ed(page, `!!ED.draft().barriers`)) && (await ed(page, `ED.gates().length`)) === 0, 'barrière supprimée (clé retirée de GAME)');
  // ajouter : bouton puis clic sur l'allée (milieu du premier tronçon de la file)
  const addOn = async (P) => { await page.click('#bAddGate'); await sleep(60);
    await ed(page, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.x=${P[0]};c.z=${P[1]};c.s=18;})()`); await sleep(150);
    const q = await ed(page, `ED.toScr(${P[0]},${P[1]})`); await page.mouse.click(q[0], q[1]); await sleep(150); };
  const M1 = await ed(page, `(()=>{const S=ED.E('SEG_IN'),d=Math.min(S.len*.5,12);let i=1;while(i<S.P.length-1&&S.C[i]<d)i++;const a=S.P[i-1],b=S.P[i],k=(d-S.C[i-1])/(S.C[i]-S.C[i-1]);return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];})()`);
  await addOn(M1);
  let b1 = await ed(page, `ED.draft().barriers&&ED.draft().barriers.b1`);
  ok(b1 && b1.len >= .2 && !b1.open && await ed(page, `ED.E('SEG_IN.bx.some(x=>x.b.key==="b1")')`),
    `barrière ajoutée en travers de l'allée (b1, pivot ${b1 && b1.x}, ${b1 && b1.z}, ${b1 && b1.len} m, fermée)`);
  // déplacer (glisser le pivot), tourner et allonger (poignée A)
  const s0 = await ed(page, `ED.E('cam.s')`);
  let p = await ed(page, `ED.toScr(${b1.x},${b1.z})`);
  await page.keyboard.down('Alt'); await drag(page, p, [p[0] + 30, p[1] + 18]); await page.keyboard.up('Alt'); // Alt : sans aimant
  let o = await ed(page, `ED.draft().barriers.b1`);
  ok(Math.abs(o.x - b1.x - 30 / s0) < .15 && Math.abs(o.z - b1.z - 18 / s0) < .15, `barrière b1 déplacée (${o.x}, ${o.z})`);
  const A = await ed(page, `(()=>{const g=ED.gates().find(g=>g.key==='b1').g;return {a:g.a,h:g.h};})()`);
  p = await ed(page, `ED.toScr(${A.a[0]},${A.a[1]})`); const hS = await ed(page, `ED.toScr(${A.h[0]},${A.h[1]})`);
  // x1,8 : l'allée de Zeus est large de 1 m dans les relevés récents (2,2 m avant) ; le décalage fixe de 8 px annulait l'allongement de 1,3
  await page.keyboard.down('Alt'); await drag(page, p, [hS[0] + (p[0] - hS[0]) * 1.8 + 8, hS[1] + (p[1] - hS[1]) * 1.8 - 8]); await page.keyboard.up('Alt');
  const o2 = await ed(page, `ED.draft().barriers.b1`);
  ok(Math.abs(o2.len - o.len) > .1 && o2.ang !== o.ang, `barrière b1 tournée et allongée (${o.ang}° ${o.len} m -> ${o2.ang}° ${o2.len} m)`);
  // remise en travers de l'allée (champs du panneau) : le test du jeu ci-dessous en dépend
  await ed(page, `(()=>{const s=ED.E('barPlace(${M1[0]},${M1[1]})'),o=ED.E('GM').barriers.b1;Object.assign(o,{x:s.x,z:s.z,ang:s.ang,len:s.len});ED.E('reGates()');})()`);
  // aimant des barrières (propriétaire, 20/11) : pivot écarté de 6 px du bord puis relâché → collé au bord ; bout du vantail amené à 6 px du bord opposé → collé en face
  { await ouvreB(page, 'b1'); ok(await ed(page, `ED.modal()`) && await page.isVisible('#mSel #bDelGate'),
    'barrière cliquée sur la carte : fenêtre modale ouverte (actions)'); await page.keyboard.press('Escape'); await sleep(60);
    await ed(page, `(()=>{const o=ED.E('GM').barriers.b1,c=ED.E('cam');c.x=o.x;c.z=o.z;c.s=22;})()`); await sleep(120);
    const g0 = await ed(page, `ED.draft().barriers.b1`), n = [-Math.cos(g0.ang * Math.PI / 180), -Math.sin(g0.ang * Math.PI / 180)]; // vers l'extérieur de l'allée
    const ps = await ed(page, `ED.toScr(${g0.x},${g0.z})`); await drag(page, ps, [ps[0] + n[0] * 6, ps[1] + n[1] * 6]);
    const g1 = await ed(page, `ED.draft().barriers.b1`), e1 = await ed(page, `ED.E('edgeSnap(${g1.x},${g1.z},.02)')`);
    ok(e1 && e1.d < .02, `aimant : pivot glissé à 6 px du bord, collé au bord (${g1.x}, ${g1.z})`);
    const A1 = await ed(page, `(()=>{const g=ED.gates().find(g=>g.key==='b1').g;return g.a;})()`), op = e1.o, pa = await ed(page, `ED.toScr(${A1[0]},${A1[1]})`),
      po = await ed(page, `ED.toScr(${op[0]},${op[1]})`);
    // barrière à 60° de l'allée : bout amené à 5 px du bord opposé → angle du curseur gardé, longueur ajustée, bout sur le bord opposé (jamais de perpendiculaire imposée)
    const nn = [(op[0] - g1.x) / e1.w, (op[1] - g1.z) / e1.w], tt = [-nn[1], nn[0]],
      u60 = [nn[0] * Math.sin(Math.PI / 3) + tt[0] * Math.cos(Math.PI / 3), nn[1] * Math.sin(Math.PI / 3) + tt[1] * Math.cos(Math.PI / 3)];
    const L60 = await ed(page, `ED.E('(()=>{let bL=null,bd=1;for(let L=${e1.w * .8};L<8;L+=.005){const s=edgeSnap(${g1.x}+${u60[0]}*L,${g1.z}+${u60[1]}*L,.5);if(s&&s.d<bd){bd=s.d;bL=L;}if(bL&&s&&s.d>bd+.2)break;}return bL;})()')`),
      tgt = [g1.x + u60[0] * L60, g1.z + u60[1] * L60], cs = await ed(page, `ED.E('cam.s')`), dropW = [tgt[0] + u60[0] * 5 / cs, tgt[1] + u60[1] * 5 / cs];
    await drag(page, pa, await ed(page, `ED.toScr(${dropW[0]},${dropW[1]})`));
      const g2 = await ed(page, `ED.draft().barriers.b1`), t2 = g2.ang * Math.PI / 180, end = [g2.x + Math.cos(t2) * g2.len, g2.z + Math.sin(t2) * g2.len];
    const aCur = Math.atan2(dropW[1] - g1.z, dropW[0] - g1.x) * 180 / Math.PI, eS = await ed(page, `ED.E('edgeSnap(${end[0]},${end[1]},.5)')`);
    ok(Math.abs(((g2.ang - aCur) % 360 + 540) % 360 - 180) < .3 && eS && eS.d < .03 && Math.hypot(end[0] - tgt[0], end[1] - tgt[1]) < .06 && Math.abs(g2.len - L60) < .05,
      `aimant : barrière à 60° de l'allée, angle gardé (${g2.ang}° / curseur ${aCur.toFixed(1)}°), bout collé au bord opposé (${g2.len} m, croisement à ${L60.toFixed(2)}, à ${eS &&
        eS.d} m du bord, ${Math.hypot(end[0] - tgt[0], end[1] - tgt[1]).toFixed(2)} m de la cible ; allée ${e1.w} m)`);
    await drag(page, await ed(page, `ED.toScr(${end[0]},${end[1]})`), [po[0] + 3, po[1] - 2]);
      const g4 = await ed(page, `ED.draft().barriers.b1`), t4 = g4.ang * Math.PI / 180, e4 = [g4.x + Math.cos(t4) * g4.len, g4.z + Math.sin(t4) * g4.len];
    ok(Math.hypot(e4[0] - op[0], e4[1] - op[1]) < .3 && (await ed(page, `ED.E('edgeSnap(${e4[0]},${e4[1]},.5)')`)).d < .03,
      `aimant : en travers aussi possible (bout sur le bord opposé, ${g4.ang}°)`);
    await page.keyboard.down('Alt'); const ps2 = await ed(page, `ED.toScr(${g2.x},${g2.z})`); await drag(page, ps2, [ps2[0] + n[0] * 6, ps2[1] + n[1] * 6]);
      await page.keyboard.up('Alt');
    const g3 = await ed(page, `ED.draft().barriers.b1`), e3 = await ed(page, `ED.E('edgeSnap(${g3.x},${g3.z},1)')`);
      ok(e3 && e3.d > .1, `Alt maintenue : pivot posé librement (${e3 && e3.d} m du bord)`); }
  await ed(page, `(()=>{const s=ED.E('barPlace(${M1[0]},${M1[1]})'),o=ED.E('GM').barriers.b1;Object.assign(o,{x:s.x,z:s.z,ang:s.ang,len:s.len});ED.E('reGates()');})()`);
  // état initial : ouverte au début de la partie (case du panneau)
  await ouvreB(page, 'b1'); await page.check('#gOpen'); await sleep(80); await page.keyboard.press('Escape'); await sleep(60);
  ok((await ed(page, `ED.draft().barriers.b1.open`)) === true, 'b1 ouverte au début de la partie (open: true)');
  // deuxième barrière (raccourci de la première fourche, sinon fin de la file), puis supprimée et rajoutée
  const M2 = await ed(page, `(()=>{const L=ED.E('LOOPS'),S=L.length?L[0].short:ED.E('SEG_OUT'),P=S.P;return [(P[0][0]+P[1][0])/2,(P[0][1]+P[1][1])/2];})()`);
  await addOn(M2); ok(!!(await ed(page, `ED.draft().barriers.b2`)), 'deuxième barrière ajoutée (b2)');
  ok(!(await ed(page, `ED.modal()`)), 'barrière posée : pas de fenêtre (prête à glisser)');
  { const g = await ed(page, `ED.draft().barriers.b2`), q = await ed(page, `ED.toScr(${g.x},${g.z})`); await page.mouse.click(q[0], q[1]);
    await sleep(150); } // clic simple sur la barrière : fenêtre modale
  ok(await ed(page, `ED.modal()&&ED.sel().key==='b2'`) && !(await page.$('#mSel input[type=number]')), 'clic sur la barrière : fenêtre modale, sans valeur à saisir');
  await page.click('#bDelGate'); await sleep(80); ok(!(await ed(page, `!!ED.draft().barriers.b2`)) && !(await ed(page, `ED.modal()`)), 'b2 supprimée (fenêtre fermée)');
  await addOn(M2); const b2 = await ed(page, `ED.draft().barriers.b2`); ok(!!b2, 'b2 rajoutée (même clé)');
  return { page, p };
};
