'use strict';
const vuBloc = async (pg, q) => { await pg.evaluate(q => window.ED.montre(q), q); return q; }; // bloc du panneau ouvert en fenêtre avant un clic (propriétaire 15/12)
/* Bloc « hauteurs » de tools/editor-test.js (#57 point 5, propriétaire 08/12 : « je clique sur un point ou plusieurs du parcours et je peux régler la hauteur ; j'ai également une vue
   de profil (zoomable) ») : node tools/editor-test.js zeus --seulement=hauteurs (un seul éditeur à la fois, port 8791 ; dépôt de jeu lu, rien n'est enregistré).
   Vérifie : points d'édition sur la voie (réguliers et repères nommés), clic = un point, Maj+clic = ajouter, Alt+glisser = rectangle, « Tout / Aucun », pas de +1 m (GAME.profile
   et hauteur du jeu), Aplatir, Lisser, Origine, vue de profil (tirer un point change GAME.profile, zoom par bouton et molette), sélection partagée carte / profil, aucun rechargement
   de la page de l'éditeur (le jeu se reconstruit discrètement). CAPTURE_HAUT=<fichier.jpg> : petite capture de l'éditeur avec la vue de profil. */
module.exports = async function hauteurs(T) {
  const { browser, ROOT, BASE, lancer, ed, drag, sleep } = T, fs = require('fs'), path = require('path');
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
  const el = 'zeus'; if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', el + '.js'))) return 0;
  const si = lancer({});
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500);
    await ed(p, `window.__page=1`);
    const n = () => ed(p, `ED.chargements()`);
    const rdy = async n0 => { await p.waitForFunction(k => ED.chargements() > k && ED.ready && ED.isReady() && ED.modal(), n0, { timeout: 60000 }); await sleep(500); };
    const voir = (x, z, s) => ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${x}+260/${s || 9};cam.z=${z};cam.s=${s || 9};0')`); // point à gauche de la vue : la fenêtre (centrée) ne le couvre pas
    const clic = async (o, mod) => { await voir(o.x, o.z); await sleep(150); const q = await ed(p, `ED.toScr(${o.x},${o.z})`); if (mod) await p.keyboard.down(mod); await p.mouse.click(q[0], q[1]); if (mod) await p.keyboard.up(mod); await sleep(300); };
    const sel = () => ed(p, `ED.haut.sel()`), H = s => ed(p, `ED.E('+PROF.h(${s}).toFixed(2)')`), gP = s => ed(p, `(ED.draft().profile||[]).find(q=>Math.abs(q[0]-${s})<.05)`);
    // 1) mode « Régler les hauteurs » : points sur la voie, fenêtre avec la vue de profil
    await p.click(await vuBloc(p, '#bHaut')); await sleep(400);
    const P = await ed(p, `ED.haut.pts()`), pas = await ed(p, `T2ZSchema.PROF.pas`), fix = await ed(p, `ED.prof.info().fix`);
    ok(await ed(p, `ED.haut.mode()`) && await ed(p, `ED.modal()`) && await p.isVisible('#mSel #profCv'), 'hauteurs : « Régler les hauteurs » : points sur la voie, fenêtre avec la vue de profil');
    const gaps = []; for (let i = 1; i < P.length; i++) if (!fix.some(f => P[i - 1].s <= f[0] && P[i].s >= f[1])) gaps.push(P[i].s - P[i - 1].s);
    ok(P.length > 20 && Math.max(...gaps) <= pas + 3.01 && Math.min(...gaps) >= 2.99 && P.some(o => o.n === 'haut du lift'), `hauteurs : ${P.length} points d'édition (écart ${Math.min(...gaps).toFixed(1)} à ${Math.max(...gaps).toFixed(1)} m), repères nommés (${P.filter(o => o.n).map(o => o.n).join(', ')})`);
    ok(!P.some(o => fix.some(f => o.s >= f[0] && o.s <= f[1])), 'hauteurs : aucun point dans la gare ni les inversions (hauteurs gardées)');
    // 2) clic = un point ; Maj+clic = ajouter ; Alt+glisser = rectangle ; Tout / Aucun
    const iM = P.findIndex((o, i) => i > 3 && i < P.length - 4 && o.k === 'g' && P[i - 1].k === 'g' && P[i + 1].k === 'g' && o.h > 3 && !fix.some(f => o.s > f[0] - 30 && o.s < f[1] + 30));
    const a = P[iM - 1], b = P[iM], c = P[iM + 1];
    await clic(b); ok(JSON.stringify(await sel()) === JSON.stringify([b.s]) && await ed(p, `ED.modal()`) && /Point s = /.test(await p.textContent('#hVal')), `hauteurs : clic sur la carte = un point (s = ${b.s} m), valeur affichée`);
    await clic(c, 'Shift'); ok(JSON.stringify(await sel()) === JSON.stringify([b.s, c.s]) && /2 points/.test(await p.textContent('#hVal')), 'hauteurs : Maj+clic ajoute un point');
    { await voir(b.x, b.z, 4); await sleep(150); const Q = await Promise.all([a, b, c].map(o => ed(p, `ED.toScr(${o.x},${o.z})`))), x0 = Math.min(...Q.map(q => q[0])) - 6, x1 = Math.max(...Q.map(q => q[0])) + 6, y0 = Math.min(...Q.map(q => q[1])) - 6, y1 = Math.max(...Q.map(q => q[1])) + 6;
      await p.keyboard.down('Alt'); await drag(p, [x0, y0], [x1, y1]); await p.keyboard.up('Alt'); await sleep(300);
      const S = await sel(); ok([a.s, b.s, c.s].every(s => S.includes(s)) && await ed(p, `ED.modal()`), `hauteurs : Alt+glisser un rectangle choisit ${S.length} points`); }
    await p.click('#hAll'); await sleep(200); ok((await sel()).length === P.length, 'hauteurs : « Tout »');
    await p.click('#hNone'); await sleep(200); ok((await sel()).length === 0, 'hauteurs : « Aucun »');
    // 3) réglage par pas : +1 m sur un point ; GAME.profile écrit (format inchangé, schéma), jeu reconstruit, fenêtre et sélection gardées
    await clic(b); let k = await n(); await p.click('#mSel [data-hs="1"]'); await rdy(k);
    const q1 = await gP(b.s); ok(q1 && Math.abs(q1[1] - (b.h + 1)) < .02 && Math.abs((await H(b.s)) - (b.h + 1)) < .05 && JSON.stringify(await sel()) === JSON.stringify([b.s]), `hauteurs : +1 m : GAME.profile [${q1}] et hauteur du jeu ${await H(b.s)} m (était ${b.h}), sélection gardée`);
    const v = await ed(p, `fetch('/api/diff/parc/asterix/${el}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:ED.draft()})}).then(r=>r.json())`);
    ok(v && v.ok !== false, 'hauteurs : profil accepté par le schéma du serveur');
    // 4) Aplatir (moyenne), Lisser (droite entre les extrémités), Origine
    await clic(a); await clic(b, 'Shift'); await clic(c, 'Shift'); const hh = (await ed(p, `ED.haut.pts()`)).filter(o => [a.s, b.s, c.s].includes(o.s)).map(o => o.h); k = await n(); await p.click('#hFlat'); await rdy(k);
    const fl = await Promise.all([a, b, c].map(o => gP(o.s))), m = Math.round(hh.reduce((x, y) => x + y, 0) / 3 * 100) / 100;
    ok(fl.every(q => q && Math.abs(q[1] - m) < .02), `hauteurs : Aplatir : trois points à ${m.toFixed(2)} m`);
    await clic(b); k = await n(); await p.click('#mSel [data-hs="5"]'); await rdy(k);
    await clic(a); await clic(b, 'Shift'); await clic(c, 'Shift'); k = await n(); await p.click('#hSmooth'); await rdy(k);
    const sm = await gP(b.s); ok(sm && Math.abs(sm[1] - m) < .02, `hauteurs : Lisser : point du milieu ramené sur la droite (${sm && sm[1]} m)`);
    k = await n(); await p.click('#hOrig'); await rdy(k);
    const og = await Promise.all([a, b, c].map(o => gP(o.s))); ok(og.every((q, i) => q && Math.abs(q[1] - [a, b, c][i].o) < .02), 'hauteurs : Origine : hauteurs d\'origine des points choisis');
    // 5) vue de profil : zoom (boutons, molette), tirer un point, sélection partagée
    const v0 = await ed(p, `ED.haut.view()`); await p.click('#mSel [data-hz="zin"]'); await sleep(150); const v1 = await ed(p, `ED.haut.view()`);
    ok(Math.abs((v1.b - v1.a) - (v0.b - v0.a) / 2) < 1 && v1.a <= b.s && v1.b >= b.s, `hauteurs : zoom + : ${Math.round(v0.b - v0.a)} -> ${Math.round(v1.b - v1.a)} m visibles, sélection dans la vue`);
    const cvB = async () => { const r = await p.$eval('#profCv', e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }); return (s, h) => ed(p, `ED.haut.geo(${s},${h})`).then(g => [r[0] + g[0] * r[2], r[1] + g[1] * r[3]]); };
    { const at = await cvB(), q = await at(b.s, b.h); await p.mouse.move(q[0], q[1]); await p.mouse.wheel(0, -200); await sleep(200); const v2 = await ed(p, `ED.haut.view()`); ok(v2.b - v2.a < v1.b - v1.a - 1, `hauteurs : molette : ${Math.round(v2.b - v2.a)} m visibles`); }
    { const at = await cvB(), hb = await H(b.s), q = await at(b.s, hb); k = await n(); await drag(p, q, [q[0], q[1] - 40]); await rdy(k);
      const g = await gP(b.s); ok(g && g[1] > hb + .5 && Math.abs((await H(b.s)) - g[1]) < .05, `hauteurs : point tiré vers le haut dans le profil : ${hb} -> ${g && g[1]} m (GAME.profile et jeu)`); }
    { const at = await cvB(), qc = await at(c.s, await H(c.s)); await p.mouse.click(qc[0], qc[1]); await sleep(300);
      ok(JSON.stringify(await sel()) === JSON.stringify([c.s]) && await ed(p, `ED.sel()&&ED.sel().t==='haut'`), 'hauteurs : clic dans le profil : même point choisi sur la carte (sélection partagée)');
      await clic(a); const at2 = await cvB(), qa = await at2(a.s, await H(a.s)), px = await p.evaluate(([x, y]) => { const c = document.getElementById('profCv'), r = c.getBoundingClientRect(), d = c.getContext('2d').getImageData(Math.round((x - r.left) * c.width / r.width), Math.round((y - r.top) * c.height / r.height), 1, 1).data; return [d[0], d[1], d[2]]; }, qa);
      ok(JSON.stringify(await sel()) === JSON.stringify([a.s]) && px[0] > 200 && px[1] > 150 && px[2] < 120, `hauteurs : clic sur la carte : point mis en évidence dans le profil (couleur ${px})`); }
    // 6) aucun rechargement de la page de l'éditeur ; Tout d'origine
    k = await n(); await p.click('#mSel #hRev'); await rdy(k);
    ok(!(await ed(p, `'profile' in ED.draft()`)) && await ed(p, `window.__page`) === 1, 'hauteurs : « Tout d\'origine » retire GAME.profile ; page de l\'éditeur jamais rechargée (jeu reconstruit discrètement)');
    if (process.env.CAPTURE_HAUT) { await clic(b); await clic(c, 'Shift'); await voir(b.x, b.z, 3); await sleep(400); await p.screenshot({ path: process.env.CAPTURE_HAUT, type: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 1280, height: 800 } }); }
    ok(!errors.length, 'hauteurs : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    await p.close();
  } catch (e) { ok(false, 'hauteurs : ' + (e && e.message || e)); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  console.log(el + ' (hauteurs du circuit : points sur la carte, vue de profil) :\n  ' + out.join('\n  '));
  return fail;
};
