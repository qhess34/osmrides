'use strict';
/* Bloc « hauteurs » de tools/editor-test.js, sur un parcours d'eau (propriétaire 29/12 : « le principe d'avoir un moteur c'est de mutualiser ») : même section que les montagnes russes
   (engine/voies/editeur-hauteurs.js). Repères des lifts et descentes nommés, gare gardée, un point monté de 1 m (jeu reconstruit, un bateau le franchit), envoi de « ele » proposé. Rien n'est enregistré. */
module.exports = async function hauteursEau(T) {
  const { browser, ROOT, BASE, lancer, ed, sleep } = T, fs = require('fs'), path = require('path'), D = path.join(ROOT, 'lieux', 'parc', 'asterix');
  const el = fs.existsSync(D) && fs.readdirSync(D).filter(f => /^[a-z0-9-]+\.js$/.test(f) && /['"]aquatique['"]/.test(fs.readFileSync(path.join(D, f), 'utf8'))).map(f => f.slice(0, -3))[0]; if (!el) return 0;
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; }; const si = lancer({});
  try {
    await si.pret; const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500);
    ok(await ed(p, `!document.getElementById('bBloc-secProfil').hidden && document.getElementById('bBloc-secRails')==null`), 'hauteurs (eau) : « Hauteurs du circuit » dans le panneau');
    await ed(p, `ED.montre('#bHaut')`); await p.click('#bHaut'); await sleep(400);
    const P = await ed(p, `ED.haut.pts()`), fix = await ed(p, `ED.prof.info().fix`), h = P.find(o => /^haut du lift 1/.test(o.n || ''));
    ok(P.length > 20 && h && P.some(o => /descente/.test(o.n || '')) && !P.some(o => /^[mdfr]\d+[ab]$/.test(o.n || '')), `hauteurs (eau) : ${P.length} points, lifts et descentes nommés`);
    ok(!P.some(o => fix.some(f => o.s >= f[0] && o.s <= f[1])), 'hauteurs (eau) : aucun point dans la gare');
    const b = P.find((o, i) => i > P.length / 2 && !o.n && !fix.some(f => o.s > f[0] - 25 && o.s < f[1] + 25));
    await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${b.x}+260/9;cam.z=${b.z};cam.s=9;0')`); await sleep(200); const q = await ed(p, `ED.toScr(${b.x},${b.z})`); await p.mouse.click(q[0], q[1]); await sleep(300);
    ok(JSON.stringify(await ed(p, `ED.haut.sel()`)) === JSON.stringify([b.s]), 'hauteurs (eau) : clic sur la carte = un point (il passe avant le canal et les bateaux)');
    const k = await ed(p, `ED.chargements()`); await p.click('#mSel [data-hs="1"]'); await p.waitForFunction(k => ED.chargements() > k && ED.isReady(), k, { timeout: 60000 }); await sleep(500);
    ok(Math.abs(await ed(p, `ED.E('PROF.h(${b.s})')`) - b.h - 1) < .05 && await ed(p, `ED.E('PROF.on')`), `hauteurs (eau) : +1 m appliqué au jeu (s = ${b.s} m)`);
    const mv = await ed(p, `ED.E('(()=>{const o=bateaux[0],s0=PROF.eff(${b.s});o.s=(s0-6+L)%L;o.v=EAU.current;for(let i=0;i<500;i++)step(.02);return aval((s0-6+L)%L,o.s);})()')`); ok(mv > 8 && mv < 60, `hauteurs (eau) : un bateau franchit le point monté (${mv.toFixed(1)} m en 10 s)`);
    const v = await ed(p, `fetch('/api/diff/parc/asterix/${el}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:ED.draft()})}).then(r=>r.json())`); ok(v && v.ok !== false && !(v.errors || []).length, 'hauteurs (eau) : profil accepté par le serveur');
    await ed(p, `ED.closeSel()`); await ed(p, 'ED.osmItems=null'); await p.click('#bOsm'); await p.waitForFunction(() => Array.isArray(ED.osmItems), null, { timeout: 10000 }); await p.selectOption('#oEleRef', 'saisie'); await p.fill('#oEleAlt', '80'); await p.click('#oEleOk'); await sleep(200);
    const I = await ed(p, `ED.osmItems.filter(x=>x.role==='node')`); ok(I.length > 1 && I.length < 15 && I[0].ref && I.every(x => x.key === 'ele'), `hauteurs (eau) : envoi vers OSM : ${I.length} nœud(s) « ele » proposés, référence sur la gare`);
    ok(!errors.length, 'hauteurs (eau) : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : '')); await p.close();
  } catch (e) { ok(false, 'hauteurs (eau) : ' + (e && e.message || e)); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  console.log(el + ' (hauteurs, parcours d\'eau) :\n  ' + out.join('\n  ')); return fail;
};
