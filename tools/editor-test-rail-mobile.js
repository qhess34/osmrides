'use strict';
/* Bloc « rail-mobile » de tools/editor-test.js (osmrides#74, propriétaire 08/12 : Vol d'Icare, « je ne peux pas cliquer sur le rail moving ») :
   node tools/editor-test.js --seulement=rail-mobile (un seul éditeur à la fois, port 8791).
   Attraction NOUVELLE créée comme par l'écran « Jeu » (editor/creation.js) sur un OSM simulé (gare, lift_hill, parcours, brake_run, moving SANS voie de garage), dépôt de jeu jetable.
   Vérifie : le tronçon moving est un rail mobile réglable (railsEd, plus railOSM) ; clic sur le rail = fenêtre « Rail mobile » commune (un seul rail : pas de groupe) ; glisser
   (sans rien écrire) ; « Ajouter une position ici » (non connectée pour le moteur : X1) ; nom proposé ; glisser aimanté sur le circuit ; enregistrement (game.js écrit) ;
   la page de l'éditeur n'est jamais rechargée (yard : reconstruction discrète du jeu affiché, docs/ref/editeur.md « Mise à jour sans rechargement »). */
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
    const esc = async () => { await p.keyboard.press('Escape'); await sleep(100); };
    const R = await ed(p, `ED.E('railsEd()')`), osm = await ed(p, `ED.E('railOSM()')`), r = R && R.rails[0];
    ok(R && R.mob && R.rails.length === 1 && r.id === 'circuit' && r.car && !R.lockable && osm === null && R.car.length === 1 && R.car[0].conn === 'circuit', 'moteur : rail mobile du circuit réglable (un rail, position d\'origine en face du circuit) ; plus de railOSM ' + JSON.stringify(R && R.car));
    if (r) {
      const F = R.frame, Wd = (u, v) => [F.x + F.tx * u + F.vx * v, F.z + F.tz * u + F.vz * v];
      const scr = (d, f = .5) => { const k = Math.min(r.pts.length - 2, Math.floor((r.pts.length - 1) * f)), a = r.pts[k], b = r.pts[k + 1], t = (r.pts.length - 1) * f - k; return ed(p, `ED.toScr(${Wd(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - d).join(',')})`); };
      const m0 = Wd(...r.pts[Math.floor(r.pts.length / 2)]);
      await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${m0[0]};cam.z=${m0[1]};cam.s=9;0')`); await sleep(200);
      const a = await scr(0); await p.mouse.click(a[0], a[1]); await sleep(300);
      ok((await ed(p, 'ED.sel()&&ED.sel().id')) === 'circuit' && await ed(p, 'ED.modal()') && /Rail mobile du circuit/.test(await p.textContent('#mSel')) && await p.isVisible('#mSel #bRAdd') && !(await p.$('#mSel #bRPick')) && !(await p.$('#mSel #bRLockOff')) && !(await p.$('#mSel [data-p="yard.move.v"]')),
        'clic sur le rail moving = fenêtre « Rail mobile » commune (positions, « Ajouter une position ici ») ; un seul rail : ni groupe ni verrouillage ; aucun réglage de garage');
      await esc();
      // glisser le rail de 3 m : rien d'écrit, placement non connecté
      const b = await scr(-3); await drag(p, await scr(0), b); await sleep(200);
      const gh = await ed(p, 'ED.rails.ghost()'), cn = await ed(p, 'ED.rails.conn()');
      ok(gh && Math.abs(gh.v - 3) < .3 && cn === null && !(await ed(p, '!!ED.draft().site')), 'rail glissé de 3 m (non connecté), rien d\'écrit ' + JSON.stringify(gh));
      // ajouter une position ici : écrite (un groupe d'un rail), relue par le moteur (position X1 non connectée)
      await ed(p, 'ED.openSel()'); await p.click('#mSel #bRAdd'); await rdn();
      const G1 = await ed(p, 'ED.draft().site.yard.rails'), E1 = await ed(p, `ED.E('({o:POS_ORDER,x:PX0,c:railsEd().car.map(q=>q.conn),X:POSX})')`);
      ok(G1 && G1.groups.length === 1 && JSON.stringify(G1.groups[0].rails) === '["circuit"]' && G1.groups[0].pos.length === 2 && Math.abs(G1.groups[0].pos[1].d.circuit + 3) < .3 && JSON.stringify(E1.o) === JSON.stringify([0, E1.x]) && E1.c[1] === null,
        'position ajoutée (' + JSON.stringify(G1 && G1.groups[0].pos[1]) + '), moteur : P + X1 non connectée');
      await p.click('#mSel [data-rnm="Retiré"]'); await rdn();
      ok((await ed(p, `ED.E('railsEd().car[1].name')`)) === 'Retiré', 'position nommée par un nom proposé (« Retiré »)'); await esc();
      // glisser aimanté : lâché à 0,4 m du circuit, il se colle exactement sur le circuit
      await ed(p, 'ED.rails.sel("circuit")'); await drag(p, await scr(0), await scr(.4)); await sleep(200);
      const g2 = await ed(p, 'ED.rails.ghost()');
      ok(g2 && Math.abs(g2.v) < 1e-6 && (await ed(p, 'ED.rails.conn()')) === 'circuit', 'glisser aimanté : rail collé sur l\'axe du circuit ' + JSON.stringify(g2));
      // enregistrement : game.js écrit
      await p.click('#bDiff'); await p.waitForSelector('#diff .a', { timeout: 30000 }); await p.click('#bSave'); await p.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
      const gj = path.join(LA, el + '.game.js'), sv = fs.existsSync(gj) && S.parse(fs.readFileSync(gj, 'utf8'));
      ok(sv && sv.site && sv.site.yard && sv.site.yard.rails && sv.site.yard.rails.groups[0].pos.map(q => q.name).join() === 'P,Retiré', 'enregistrement : game.js écrit (site.yard.rails : ' + (sv && JSON.stringify(sv.site.yard.rails)) + ')');
      ok(await p.evaluate(() => window.__page === 1), 'page de l\'éditeur jamais rechargée (jeu affiché : ' + ((await ed(p, 'ED.chargements()')) - n0) + ' reconstruction(s) discrète(s), yard)');
    }
    await p.close();
    { // variante : moving entre la gare et le lift (Vol d'Icare) : rail mobile réglable et clic = fenêtre
      const p2 = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p2.on('pageerror', e => errors.push(String(e.message || e)));
      await p2.goto(BASE + '/editor/?site=parc/asterix/vol-d-essai-2'); await p2.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(800);
      const R2 = await ed(p2, `ED.E('railsEd()')`), r2 = R2 && R2.rails[0];
      ok(R2 && R2.mob && r2 && r2.id === 'circuit', 'moving avant le lift : rail mobile du circuit réglable dans le moteur');
      if (r2) { const F = R2.frame, k = Math.floor(r2.pts.length / 2), m = [F.x + F.tx * r2.pts[k][0] + F.vx * r2.pts[k][1], F.z + F.tz * r2.pts[k][0] + F.vz * r2.pts[k][1]];
        await ed(p2, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${m[0]};cam.z=${m[1]};cam.s=9;0')`); await sleep(200);
        const a = await ed(p2, `ED.toScr(${m[0]},${m[1]})`); await p2.mouse.click(a[0], a[1]); await sleep(300);
        ok((await ed(p2, 'ED.sel()&&ED.sel().id')) === 'circuit' && await ed(p2, 'ED.modal()') && /Rail mobile du circuit/.test(await p2.textContent('#mSel')), 'moving avant le lift : clic sur le rail = fenêtre « Rail mobile »'); }
      await p2.close(); }
  } catch (e) { ok(false, 'rail-mobile : ' + String(e && e.message || e).split('\n')[0]); }
  finally { await (async () => { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } })(); fs.rmSync(TMP, { recursive: true, force: true }); }
  ok(!errors.length, 'rail-mobile : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(el + ' (rail mobile sans garage) :\n  ' + out.join('\n  '));
  return fail;
};
