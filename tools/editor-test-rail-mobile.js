'use strict';
/* Bloc « rail-mobile » de tools/editor-test.js (osmrides#74, propriétaire 08/12 : Vol d'Icare, « je ne peux pas cliquer sur le rail moving ») :
   node tools/editor-test.js --seulement=rail-mobile (un seul éditeur à la fois, port 8791).
   Attraction NOUVELLE créée comme par l'écran « Jeu » (editor/creation.js) sur un OSM simulé (gare, lift_hill, parcours, brake_run, moving SANS voie de garage), dépôt de jeu jetable.
   Vérifie : le tronçon moving est un rail mobile réglable (railsMobilesEd, engine/voies/rails-mobiles.js) sans appareil de garage ; clic sur le rail = fenêtre « Rail mobile » ; glisser
   le rail = nouvelle position (GAME.site.movs, position décalée) ; nom modifié en place ; enregistrement (game.js écrit) ;
   la page de l'éditeur n'est jamais rechargée (positions appliquées à chaud, docs/ref/editeur/rechargement.md). */
module.exports = async function railMobile(T) {
  const { browser, ROOT, BASE, lancer, ed, drag, sleep, LIB } = T, fs = require('fs'), path = require('path'), os = require('os');
  const IMP = require(path.join(LIB, 'editor/import-osm.js')), CR = require(path.join(LIB, 'editor/creation.js')), S = require(path.join(LIB, 'editor/schema.js'));
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
  if (!fs.existsSync(path.join(ROOT, 'jeu.html'))) return 0;
  // ── OSM simulé (même circuit que le bloc « modales ») ──
  const lat0 = 10.5, lon0 = 20.5, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ll = q => ({ lat: +(lat0 - q[1] / 111320).toFixed(7), lon: +(lon0 + q[0] / kx).toFixed(7) });
  const E = []; let n = 0; const nd = (q, t) => { E.push(Object.assign({ type: 'node', id: 9e6 + (++n), version: 1 }, ll(q), t ? { tags: t } : {})); return 9e6 + n; };
  const way = (id, nodes, tags) => { E.push({ type: 'way', id, version: 1, nodes, tags }); return id; };
  const ring = []; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]); for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
  const ids = ring.map(q => nd(q)); ids.push(ids[0]);
  // circuit : gare, lift, parcours, freins, moving ; variante « avant » (propriétaire 15/12, Vol d'Icare réel : moving entre la gare et le lift) : gare, moving, lift, parcours, freins
  const g = [[-5, -8], [30, -8], [30, 8], [-5, 8]].map(q => nd(q)); g.push(g[0]);
  const q1 = nd([-40, -20]), q2 = nd([-10, -20], { entrance: 'main' }), x1 = nd([40, -20], { entrance: 'exit' }), x2 = nd([60, -20]);
  const circuit = (base, rel, cut, role) => { const W = [];
    for (let i = 0; i < role.length; i++) W.push(way(base + i, ids.slice(cut[i], cut[i + 1] + 1), Object.assign({ roller_coaster: 'track' }, role[i] ? { 'roller_coaster:track': role[i] } : {})));
    W.push(way(base + 30, g, { building: 'yes', height: '6' }), way(base + 31, [q1, q2], { highway: 'footway', oneway: 'yes' }), way(base + 32, [x1, x2], { highway: 'footway', oneway: 'yes' }));
    E.push({ type: 'relation', id: rel, version: 1, members: W.map(w => ({ type: 'way', ref: w, role: '' })), tags: { type: 'site', name: 'Vol d\'Essai' } }); };
  circuit(100, 9100, [0, 3, 12, 22, 28, ids.length - 1], ['station', 'lift_hill', null, 'brake_run', 'moving']);
  circuit(200, 9200, [0, 3, 4, 6, 7, 12, 26, ids.length - 1], ['station', null, 'moving', null, 'lift_hill', null, 'brake_run']);
  const els = IMP.mergeElements([E]), D = IMP.deduceSpec(els, { rel: 9100 }), spec = D.spec, data = IMP.text(IMP.merge(null, IMP.build(els, JSON.stringify(spec)), null));
  const D2 = IMP.deduceSpec(els, { rel: 9200 }), spec2 = D2.spec, data2 = IMP.text(IMP.merge(null, IMP.build(els, JSON.stringify(spec2)), null)), P2 = IMP.parseData(data2);
  const rep = k => P2.cps.findIndex(c => c[4] === k), RP = ['tr0', 'tr1', 'lift0'].map(rep); // repères dans OSM.cps (rang du point)
  ok(RP[0] > 0 && RP[1] > RP[0] && RP[2] > RP[1], 'import : moving entre la gare et le lift = repères tr0 → tr1 (avant : aucun, rail ni dessiné ni cliquable) ' + JSON.stringify(RP));
  const C2 = CR.configTexte({ el: 'vol-d-essai-2', nom: 'Vol d\'Essai', kind: 'steel', data: P2, spec: spec2, date: '2026-12-15' });
  ok(D.yard && D.yard.device === 'switch' && D.yard.mobile && Array.isArray(D.yard.lanes) && !D.yard.lanes.length && !spec.note_garage, 'import : moving du circuit sans voie de garage = rail mobile du circuit (deduceYard ' + JSON.stringify(D.yard) + ')');
  const el = 'vol-d-essai', C = CR.configTexte({ el, nom: 'Vol d\'Essai', kind: 'steel', data: IMP.parseData(data), spec, date: '2026-12-08' }), cfg = C.text;
  ok(/"lanes": \[\]/.test(cfg) && !/"a": 1/.test(cfg) && C.lu.some(t => /rail mobile du circuit/.test(t)), 'création : SITE.yard sans voie ni a / b inventés, rail mobile listé parmi ce qui est lu dans OSM');
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jeu-rail-mobile-')), LA = path.join(TMP, 'lieux', 'parc', 'asterix'); fs.mkdirSync(LA, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'jeu.html'), path.join(TMP, 'jeu.html'));
  fs.writeFileSync(path.join(TMP, 'lieux', 'index.js'), "const TYPES=[{id:'parc',nom:\"Parcs d'attractions\"}];\nconst LIEUX=[{type:'parc',id:'asterix',nom:'Lieu',elements:[{id:'" + el + "',nom:'Vol d\\'Essai'}]}];\n");
  fs.writeFileSync(path.join(LA, 'lieu.js'), "const LIEU={hours:{open:'10:00',close:'19:00'}};\n");
  fs.writeFileSync(path.join(LA, el + '.data.js'), data); fs.writeFileSync(path.join(LA, el + '.js'), cfg); fs.writeFileSync(path.join(LA, el + '.fiche.json'), JSON.stringify(spec));
  fs.writeFileSync(path.join(LA, 'vol-d-essai-2.data.js'), data2); fs.writeFileSync(path.join(LA, 'vol-d-essai-2.js'), C2.text); fs.writeFileSync(path.join(LA, 'vol-d-essai-2.fiche.json'), JSON.stringify(spec2));
  const si = lancer({ T2Z_ROOT: TMP });
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el);
    const rdn = async () => { for (;;) { await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(600); if (await p.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
    await rdn(); await p.evaluate(() => { window.__page = 1; }); const n0 = await ed(p, 'ED.chargements()');
    await ed(p, `ED.E('window.__vivant=1')`); const vivant = async () => (await ed(p, `ED.E('window.__vivant')`)) === 1 && (await ed(p, 'ED.chargements()')) === n0; // à chaud : jeu affiché jamais rechargé
    const esc = async () => { await p.keyboard.press('Escape'); await sleep(100); };
    const M = await ed(p, `ED.E('railsMobilesEd()')`), r = M && M[0], gar = await ed(p, `ED.E('railsEd()||appareilEd()')`);
    ok(M && M.length === 1 && !r.gar && r.pos.length === 1 && r.pos[0].conn === 'circuit' && r.pos[0].name === 'Circuit' && !gar, 'moteur : rail mobile du circuit réglable (engine/voies/rails-mobiles.js : un rail, position sur le circuit) ; aucun appareil de garage sans voie de garage ' + JSON.stringify(M && M.map(x => [x.id, x.a, x.b])));
    if (r) {
      const at = (d, f = .5) => { const k = Math.min(r.pts.length - 1, Math.floor((r.pts.length - 1) * f)), q = r.pts[k]; return ed(p, `ED.toScr(${q[0] + r.vx * d},${q[1] + r.vz * d})`); };
      const m0 = r.pts[Math.floor(r.pts.length / 2)];
      await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${m0[0]};cam.z=${m0[1]};cam.s=9;0')`); await sleep(200);
      const a = await at(0); await p.mouse.click(a[0], a[1]); await sleep(300);
      ok((await ed(p, 'ED.sel()&&ED.sel().t')) === 'mobiles' && await ed(p, 'ED.modal()') && /^Rail mobile/.test(await p.textContent('#mSelT')) && await p.isVisible('#mSel #bMvAdd') && !!(await p.$('#mSel [data-mvrow="0"]')) && !(await p.$('#mSel [data-p="yard.move.v"]')) && !(await p.$('#mSel input[type=number]')),
        'clic sur le rail moving = fenêtre « Rail mobile » (liste des positions, « Ajouter une position ») ; aucun réglage de garage, aucun chiffre à saisir');
      await esc();
      // glisser le rail de 3 m = nouvelle position (docs/ref/ux-positions-rail.md), écrite (GAME.site.movs), relue par le moteur (position décalée), fenêtre ouverte avec « Annuler »
      await drag(p, await at(0), await at(3)); await sleep(300); await rdn();
      const G1 = await ed(p, 'ED.draft().site.movs'), E1 = await ed(p, `ED.E('railsMobilesEd()[0].pos.map(q=>q.conn)')`), g1 = G1 && G1[r.id];
      ok(g1 && g1.pos.length === 2 && Math.abs(Math.abs(g1.pos[1].d) - 3) < .3 && JSON.stringify(E1) === '["circuit",null]' && await ed(p, 'ED.modal()') && await p.isVisible('#mSel #bMvUndo'), 'rail glissé de 3 m = position ajoutée (' + JSON.stringify(g1) + '), moteur : sur le circuit + décalée ; fenêtre avec « Annuler »');
      { // survol à la souris : ligne -> carte, carte -> ligne ; un seul champ « Nom » par position ; rien d'écrit
        const av = JSON.stringify(await ed(p, 'ED.draft()')), actif = () => ed(p, 'T2ZPositions.active()'), k = 'mobiles:' + r.id + ':1', surv = () => p.$eval('#mSel [data-mvrow="1"]', e => e.classList.contains('surv'));
        await p.hover('#mSel [data-mvrow="1"] .mvq'); await sleep(150); const a1 = await actif(), s1 = await surv();
        const q = await at(g1.pos[1].d); await p.mouse.move(q[0], q[1]); await sleep(150); const a2 = await actif(), s2 = await surv(); await p.mouse.move(5, 5); await sleep(150);
        ok(a1 === k && s1 && a2 === k && s2 && await actif() === null && JSON.stringify(await ed(p, 'ED.draft()')) === av && !(await p.$('#mSel datalist')) && g1.pos[1].name === 'Position 2',
          'survol d\'une position (ligne, puis carte) = surlignée des deux côtés, rien d\'écrit ; nom par défaut « Position 2 » ' + JSON.stringify([a1, s1, a2, s2])); }
      { const i = await p.$('#mSel [data-mvname="1"]'); await i.fill('Retiré'); await i.press('Enter'); } await rdn();
      ok((await ed(p, `ED.E('railsMobilesEd()[0].pos[1].name')`)) === 'Retiré', 'position renommée en place (« Retiré »)');
      ok(await vivant() && await ed(p, 'ED.modal()&&document.activeElement.dataset.mvname') === '1', 'position ajoutée puis renommée sans rechargement, fenêtre et curseur en place');
      { const nom = () => ed(p, `ED.draft().site.movs['${r.id}'].pos[1].name`), dep = () => ed(p, `ED.draft().site.movs['${r.id}'].start`); // nom tapé puis clic direct sur un bouton : les deux comptent
        await p.fill('#mSel [data-mvname="1"]', 'Dehors'); await p.click('#mSel [data-mvstart="1"]'); await sleep(200); const a1 = [await nom(), await dep()];
        await p.fill('#mSel [data-mvname="1"]', 'Retiré'); await p.click('#mSelX'); await sleep(200); const a2 = [await nom(), await ed(p, 'ED.modal()')];
        await ed(p, `ED.mobiles.start('${r.id}',0)`); await sleep(100);
        ok(a1.join() === 'Dehors,Dehors' && a2[0] === 'Retiré' && !a2[1] && await vivant(), 'nom tapé puis clic sur un bouton : nom et action pris, sans rechargement ' + JSON.stringify([a1, a2])); } await esc();
      // enregistrement : game.js écrit
      await p.click('#bDiff'); await p.waitForSelector('#diff .a', { timeout: 30000 }); await p.click('#bSave'); await p.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
      const gj = path.join(LA, el + '.game.js'), sv = fs.existsSync(gj) && S.parse(fs.readFileSync(gj, 'utf8'));
      ok(sv && sv.site && sv.site.movs && sv.site.movs[r.id] && sv.site.movs[r.id].pos.map(q => q.name).join() === 'Circuit,Retiré', 'enregistrement : game.js écrit (site.movs : ' + (sv && JSON.stringify(sv.site.movs)) + ')');
      ok(await p.evaluate(() => window.__page === 1), 'page de l\'éditeur jamais rechargée (jeu affiché : ' + ((await ed(p, 'ED.chargements()')) - n0) + ' reconstruction(s) discrète(s))');
    }
    await p.close();
    { // variante : moving entre la gare et le lift (Vol d'Icare) : rail mobile réglable et clic = fenêtre
      const p2 = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p2.on('pageerror', e => errors.push(String(e.message || e)));
      await p2.goto(BASE + '/editor/?site=parc/asterix/vol-d-essai-2'); await p2.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(800);
      const M2 = await ed(p2, `ED.E('railsMobilesEd()')`), r2 = M2 && M2[0];
      ok(r2 && !r2.gar, 'moving avant le lift : rail mobile du circuit réglable dans le moteur');
      if (r2) { const m = r2.pts[Math.floor(r2.pts.length / 2)];
        await ed(p2, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${m[0]};cam.z=${m[1]};cam.s=9;0')`); await sleep(200);
        const a = await ed(p2, `ED.toScr(${m[0]},${m[1]})`); await p2.mouse.click(a[0], a[1]); await sleep(300);
        ok((await ed(p2, 'ED.sel()&&ED.sel().t')) === 'mobiles' && await ed(p2, 'ED.modal()') && /^Rail mobile/.test(await p2.textContent('#mSelT')), 'moving avant le lift : clic sur le rail = fenêtre « Rail mobile »'); }
      await p2.close(); }
  } catch (e) { ok(false, 'rail-mobile : ' + String(e && e.message || e).split('\n')[0]); }
  finally { await (async () => { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } })(); fs.rmSync(TMP, { recursive: true, force: true }); }
  ok(!errors.length, 'rail-mobile : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(el + ' (rail mobile sans garage) :\n  ' + out.join('\n  '));
  return fail;
};
