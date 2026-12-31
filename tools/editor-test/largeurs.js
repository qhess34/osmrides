'use strict';
// Largeur des chemins et des escaliers (propriétaire 30/12, GAME.look.ways[id].w) : --seulement=largeurs
module.exports = async C => {
  const { ONLY, fs, path, ROOT, gp, startServer, browser, BASE, sleep, ed, S, stopServer } = C, id = 'zeus';
  if (ONLY && ONLY !== 'largeurs' || !fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.js'))) return 0;
  let fail = 0; const out = [], errors = [], ok = (c, m) => { out.push((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null; if (had != null) fs.unlinkSync(gp(id));
  try {
    await startServer();
    const p = await browser.newPage({ viewport: { width: 1200, height: 760 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    const pret = async () => { for (;;) { await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
      await sleep(700); if (await p.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
    const liste = () => ed(p, `ED.E('largeursEd()')`), un = async w => (await liste()).find(a => a.id === w), ways = () => ed(p, `(ED.draft().look||{}).ways||{}`);
    await p.goto(BASE + '/editor/?site=' + id); await pret();
    const L = await liste(), M = L.filter(a => a.src === 'moteur'), esc = M.find(a => a.esc), allee = await ed(p, `ED.E('(QWAYS.find(a=>!a.q&&largeurDe(a).src==="moteur")||{}).id')`);
    ok(M.length > 1 && allee && !Object.values(await ways()).some(w => w.w), `largeurs : ${L.length} chemins et escaliers, ${M.length} estimées par le moteur, rien d'écrit sans clic`);
    const ouvre = async w => { await p.keyboard.press('Escape'); const q = await ed(p, `ED.E('((QWAYS.concat(escOsm()).find(a=>a.id==="${w}")||{}).p||[])')`), m = q[q.length >> 1];
      await p.evaluate(([w, m]) => ED.objet({ t: 'file', w }, m[0], m[1]), [w, m]); await sleep(300); };
    const txt = () => p.textContent('#mSel'), saisir = async (w, v) => { await p.fill(`#mSel [data-larg="${w}"]`, v); await p.dispatchEvent(`#mSel [data-larg="${w}"]`, 'change'); await sleep(200); await pret(); };
    for (const w of [allee, esc && esc.id].filter(Boolean)) {
      const a0 = await un(w); await ouvre(w);
      ok(/estimée/.test(await txt()) && /origine : estimation du moteur/.test(await txt()) && await p.isDisabled(`[data-largo="${w}"]`), `largeurs ${w} : champ, étiquette « estimée » et origine affichés`);
      await saisir(w, '1.7'); const a1 = await un(w);
      ok(a1.src === 'editeur' && a1.w === 1.7 && (await ways())[w].w === 1.7, `largeurs ${w} : 1,7 m saisie, appliquée au jeu et rangée dans look.ways`);
      await ouvre(w); await p.click(`[data-largo="${w}"]`); await sleep(200); await pret(); const a2 = await un(w);
      ok(a2.src === 'moteur' && a2.w === a0.w && !(await ways())[w], `largeurs ${w} : Origine rend ${a0.w} m`);
    }
    for (const w of [allee, esc && esc.id].filter(Boolean)) { // bord tiré sur la carte (propriétaire 31/12) : l'axe reste, les deux bords s'écartent
      const a0 = await un(w); await ouvre(w); await p.keyboard.press('Escape');
      const g = await ed(p, `(()=>{const P=ED.E('QWAYS.concat(escOsm())').find(a=>a.id==="${w}").p,i=(P.length>>1)||1,a=P[i-1],b=P[i],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/l,(b[0]-a[0])/l];ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x='+m[0]+';cam.z='+m[1]+';cam.s=30;0');const h=${a0.dessin}/2+.05;return {c:ED.toScr(m[0]+n[0]*h,m[1]+n[1]*h),d:ED.toScr(m[0]+n[0]*(h+.3),m[1]+n[1]*(h+.3)),h:0};})()`);
      if (!await ed(p, `!!ED.sel()&&ED.sel().t==='file'`)) { ok(false, `largeurs ${w} : chemin encore choisi, fenêtre fermée`); continue; }
      await sleep(150); await C.drag(p, g.c, g.d); await sleep(300); await pret(); const a1 = await un(w);
      ok(Math.abs(a1.w - a0.dessin - .6) < .12 && a1.src === 'editeur' && await ed(p, `ED.sel()&&ED.sel().w`) === w, `largeurs ${w} : bord tiré de 0,3 m : ${a0.dessin} → ${a1.w} m, toujours choisi`);
      await ouvre(w); await p.click(`[data-largo="${w}"]`); await sleep(200); await pret(); }
    { // clic sans glisser dans la prise du bord du chemin choisi, sur un chemin voisin (Hourra w1580224121, 1 m de long) : le voisin s'ouvre
      const c = await p.evaluate(() => { closeSel(); const W = ED.E('QWAYS'), s0 = sel; ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.s=9;0'); let r = null;
        for (const a of W) { sel = { t: 'file', w: a.id }; bordC = null; for (const b of W) { if (r || a === b) continue; for (let i = 1; i < b.p.length; i++) for (const k of [.1, .3, .5, .7, .9]) { const q = [0, 1].map(j => b.p[i - 1][j] + (b.p[i][j] - b.p[i - 1][j]) * k);
          if (!r && bordHit(q) && (pickWay(q, .5) || {}).id === b.id) r = { a: a.id, b: b.id, q }; } } if (r) break; }
        if (r) { ED.E('cam').x = r.q[0]; ED.E('cam').z = r.q[1]; bordC = null; } else sel = s0; panel(); return r; });
      await sleep(200); if (c) { const q = await ed(p, `ED.toScr(${c.q})`); await p.mouse.click(q[0], q[1]); await sleep(250); }
      ok(c && await ed(p, `ED.modal()&&ED.sel().t==='file'&&ED.sel().w`) === c.b && !(await ways())[c.a], `largeurs : ${c ? c.a + ' choisi, clic sur son voisin ' + c.b + ' : fenêtre du voisin' : 'aucun voisin trouvé'}`); }
    await ouvre(allee); await saisir(allee, '99'); ok((await ways())[allee].w === S.LOOK.w[1], 'largeurs : saisie bornée à ' + S.LOOK.w[1] + ' m');
    await ouvre(allee); await p.click(`[data-largo="${allee}"]`); await sleep(200); await pret();
    // recopie des estimations, à la demande ; confirmation d'une seule ; retrait des autres
    await p.keyboard.press('Escape'); await p.click('#bLarg'); await sleep(200); await p.click('#bLargSt'); await sleep(200); await pret();
    const W = await ways(), n = Object.values(W).filter(w => w.est).length, E = await liste();
    ok(n === M.length && E.every(a => a.src !== 'moteur') && M.every(a => E.find(b => b.id === a.id).w === a.w), `largeurs : ${n} estimations enregistrées au clic, marquées estimées, mêmes valeurs`);
    await ouvre(allee); await p.click(`[data-largc="${allee}"]`); await sleep(200); await pret();
    ok((await un(allee)).src === 'editeur' && !(await ways())[allee].est, 'largeurs : « Confirmer » retire la marque estimée');
    const bad = await ed(p, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{look:{ways:{w1:{w:99}}}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length===1)`);
    ok(bad === true, 'largeurs : le serveur refuse une largeur hors bornes');
    await p.keyboard.press('Escape'); await p.click('#bLarg'); await sleep(200); await p.click('#bLargRe'); await sleep(200); await pret();
    const R = await ways(); ok(Object.values(R).filter(w => w.w).length === 1 && R[allee].w > 0, 'largeurs : « Retirer » ôte les estimées, garde la confirmée');
    await p.keyboard.press('Escape'); const s0 = await ed(p, 'ED.saved||0'); await p.click('#bDiff'); await p.waitForSelector('#diff .a', { timeout: 30000 }); await p.click('#bSave');
    await p.waitForFunction(v => window.ED.saved > v, s0, { timeout: 30000 });
    ok(S.parse(fs.readFileSync(gp(id), 'utf8')).look.ways[allee].w === R[allee].w, 'largeurs : enregistrée dans le game.js');
    await p.close();
  } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
  ok(!errors.length, 'largeurs : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 2).join(' | ') : ''));
  console.log(out.join('\n')); return fail;
};
