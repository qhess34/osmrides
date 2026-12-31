'use strict';
const vuBloc = async (pg, q) => { await pg.evaluate(q => window.ED.montre(q), q); return q; }; // bloc du panneau ouvert en fenêtre avant un clic (propriétaire 15/12)
/* Bloc « cameras » de tools/editor-test.js (propriétaire 10/12 : caméras et limites de la carte en WYSIWYG) : node tools/editor-test.js --seulement=cameras (un seul éditeur à la fois, port 8791 ;
   le dépôt de jeu n'est pas modifié : rien n'est enregistré). Section « Vue, limites et caméras » :
   - Zeus (SITE.cams d'origine) : aucune écriture tant qu'on n'y touche pas ; caméra ajoutée (carte cadrée, nom choisi, « Enregistrer la caméra ici ») = toutes les caméras actuelles reprises
     dans GAME.site.cams ; marqueur glissé, poignée de zoom glissée, renommée (fenêtre), « Recadrer ici », « Aller à cette caméra », supprimée, caméra d'origine supprimée (null), « Origine des caméras » ;
     boutons de caméra du jeu (#cams) à chaud ; aucun rechargement ; limites : réduites (bridées à l'emprise, avertissement), déplacées, « Emprise de l'attraction », « Autour du circuit », « Origine » ;
   - attraction NOUVELLE créée comme par l'écran « Jeu » (editor/creation.js, OSM simulé, dépôt de jeu jetable) : limites par défaut = emprise + marge, caméras par défaut (gare, file, lift), limites
     refusant d'exclure le circuit, caméra ajoutée. CAPTURE=<fichier.png> : capture de la section (attraction créée). */
module.exports = async function cameras(T) {
  const { browser, ROOT, BASE, LIB, lancer, ed, drag, sleep } = T, fs = require('fs'), path = require('path'), os = require('os');
  const IMP = require(path.join(LIB, 'editor/import-osm.js')), CR = require(path.join(LIB, 'editor/creation.js'));
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
  const J = async (p, s) => JSON.parse(await ed(p, `JSON.stringify(${s})`));
  const BT = p => J(p, `ED.E("[...document.querySelectorAll('#cams button[data-act=cam]')].map(b=>b.textContent)")`); // boutons de caméra du jeu (dans le cadre du jeu)
  const near = (a, b, t) => Math.abs(a - b) <= t;
  const ouvrir = async (p, id) => { await p.goto(BASE + '/editor/?site=parc/asterix/' + id); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(600); };
  const settle = async p => { for (;;) { await sleep(500); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(300); if (await ed(p, 'ED.ready && ED.isReady()')) return; } };
  const voir = (p, x, z, s) => ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${x};cam.z=${z};cam.s=${s};0')`);
  const esc = async p => { await p.keyboard.press('Escape'); await sleep(120); };

  // ── 1) Zeus : caméras d'origine, ajout, déplacement, zoom, nom, recadrage, suppression ──
  const zeus = path.join(ROOT, 'lieux', 'parc', 'asterix', 'zeus.js');
  if (fs.existsSync(zeus)) {
    const si = lancer({});
    try {
      await si.pret;
      const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push('zeus: ' + String(e.message || e)));
      await ouvrir(p, 'zeus'); await ed(p, `window.__vivant=1`); const n0 = await ed(p, 'ED.chargements()');
      const vivant = async () => (await ed(p, 'window.__vivant')) === 1;
      const base = await J(p, `ED.E('SITE_BASE.cams||{}')`), ids0 = Object.keys(base), G = () => J(p, `(ED.draft().site||{}).cams||null`), CA = () => J(p, `ED.E('Object.fromEntries(Object.entries(CAMS).filter(([k])=>k!=="vue"))')`);
      ok(/Vue, limites et caméras/.test(await p.textContent('#bBloc-secCadrage')) && ids0.length >= 3 && (await p.locator('#cadrageBox [data-cam]').count()) === ids0.length && (await G()) === null,
        `zeus : section « Vue, limites et caméras », ${ids0.length} caméras de SITE.cams listées, rien d'écrit (GAME.site.cams absent)`);
      ok(!(await p.locator('#explBox [data-cam]').count()), 'zeus : plus de champs chiffrés de caméra dans « Exploitation »');
      // ajouter : on cadre la carte, puis on enregistre
      await p.click(await vuBloc(p, '#bVueSel')); await sleep(200); await p.click(await vuBloc(p, '#bCamAdd')); await sleep(200);
      ok(await p.isVisible('#bCamSave') && await p.isVisible('#bCamNom') && (await p.locator('#camNoms option').count()) >= 6, 'caméra : « Ajouter une caméra » propose le nom (liste Gare, File, Lift…) et « Enregistrer la caméra ici »');
      const E0 = await J(p, `ED.E('empriseBrute()')`), cx = (E0[0] + E0[1]) / 2 + 17, cz = (E0[2] + E0[3]) / 2 - 11;
      await voir(p, cx, cz, 7); await sleep(150); await p.fill('#bCamNom', 'Freins'); await p.click('#bCamSave'); await sleep(500);
      let g = await G(), nk = g && Object.keys(g).find(k => !ids0.includes(k));
      ok(g && nk && g[nk].label === 'Freins' && near(g[nk].x, cx, .02) && near(g[nk].z, cz, .02) && g[nk].s === 7 && ids0.every(k => g[k] && g[k].label === base[k].label && g[k].x === base[k].x && g[k].s === base[k].s),
        'caméra : enregistrée au cadrage de la carte (x, z, zoom), nom « Freins » ; première modification = caméras de SITE reprises à l\'identique');
      const bt = await BT(p);
      ok(bt.includes('Freins') && ids0.every(k => bt.includes(base[k].label)) && (await ed(p, `ED.E('CAMS.${nk}.x')`)) === g[nk].x, 'caméra : boutons de caméra du jeu (pupitre) refaits à chaud');
      ok(await ed(p, 'ED.modal()') && /Caméra « Freins »/.test(await p.textContent('#mSelT')) && await p.isVisible('#cGo') && await p.isVisible('#cHere') && await p.isVisible('#cDel'), 'caméra : fenêtre modale commune (Aller à cette caméra, Recadrer ici, nom, Supprimer, Origine)');
      // glisser le marqueur
      await esc(p); await voir(p, cx, cz, 7); await sleep(150);
      let q = await ed(p, `ED.toScr(${cx},${cz})`); await drag(p, q, [q[0] + 70, q[1] + 49]); await sleep(400);
      let g2 = await G(); ok(g2 && near(g2[nk].x, cx + 10, .6) && near(g2[nk].z, cz + 7, .6) && g2[nk].s === 7, `caméra : glisser le marqueur la déplace (x ${g2 && g2[nk].x}, z ${g2 && g2[nk].z}), zoom gardé`);
      // glisser la poignée du cadre : zoom
      { const c = g2[nk], [vw, vh] = await J(p, `[ED.E('VW'),ED.E('VH')]`), hw = vw / c.s / 2, hh = vh / c.s / 2; await voir(p, c.x, c.z, 3.5); await sleep(150);
        const h = await ed(p, `ED.toScr(${c.x + hw},${c.z + hh})`); await drag(p, h, [h[0] - 60, h[1] - 40]); await sleep(400);
        const g3 = await G(); ok(g3 && g3[nk].s > 7.5 && near(g3[nk].x, c.x, .02), `caméra : glisser la poignée du cadre change le zoom (${g3 && g3[nk].s}), position gardée`); }
      // renommer par la fenêtre
      { const c = (await G())[nk]; await voir(p, c.x, c.z, 7); await sleep(150); q = await ed(p, `ED.toScr(${c.x},${c.z})`); await p.mouse.click(q[0], q[1]); await sleep(300);
        ok(await ed(p, 'ED.modal()') && /Caméra « Freins »/.test(await p.textContent('#mSelT')), 'caméra : clic sur le marqueur = fenêtre de la caméra');
        await p.fill('#cNom', 'Pied de la descente'); await p.dispatchEvent('#cNom', 'change'); await sleep(400);
        const bt2 = await BT(p);
        ok((await G())[nk].label === 'Pied de la descente' && bt2.includes('Pied de la descente') && !bt2.includes('Freins'), 'caméra : renommée (nom libre), bouton du jeu à jour'); }
      // recadrer ici, aller à la caméra
      { await voir(p, cx - 40, cz + 25, 9); await p.click('#cHere'); await sleep(400); const c = (await G())[nk];
        ok(near(c.x, cx - 40, .02) && near(c.z, cz + 25, .02) && c.s === 9, 'caméra : « Recadrer ici » reprend la vue de la carte');
        await voir(p, cx + 120, cz + 120, 3); await p.click('#cGo'); await sleep(2500); const cm = await J(p, `ED.E('({x:cam.x,z:cam.z,s:cam.s})')`);
        ok(near(cm.x, c.x, 1.5) && near(cm.z, c.z, 1.5) && near(cm.s, 9, .5), `caméra : « Aller à cette caméra » cadre la carte (${Math.round(cm.x)} ; ${Math.round(cm.z)}, zoom ${cm.s.toFixed(1)})`); }
      // supprimer la nouvelle puis une caméra d'origine (null), puis Origine des caméras
      await p.click('#cDel'); await sleep(400); g = await G(); ok((!g || !(nk in g)) && !(await ed(p, 'ED.modal()')) && !(nk in await CA()), 'caméra : supprimée (retirée de GAME.site.cams et du jeu)');
      await p.click(await vuBloc(p, `#cadrageBox [data-cam="${ids0[0]}"]`)); await sleep(300); await p.click('#cDel'); await sleep(400); g = await G();
      ok(g && g[ids0[0]] === null && !(ids0[0] in await CA()) && Object.keys(await CA()).length === ids0.length - 1 && !(await BT(p)).includes(base[ids0[0]].label),
        'caméra : une caméra d\'origine supprimée s\'écrit null et disparaît du jeu');
      ok(!S_valid(T, g) , 'caméra : GAME.site.cams (avec null) accepté par le schéma');
      await p.click(await vuBloc(p, '#bCamRev')); await sleep(400); ok((await G()) === null && Object.keys(await CA()).length === ids0.length, 'caméra : « Origine des caméras » retire GAME.site.cams, caméras de SITE.cams rendues');
      ok(await ed(p, 'ED.chargements()') === n0 && await vivant(), 'caméras : tout à chaud, aucun rechargement ni reconstruction du jeu');
      // ── limites ──
      await esc(p); await p.click(await vuBloc(p, '#bVueLim')).catch(() => { }); await sleep(100);
      const V0 = await J(p, 'ED.E("VIEW")'), e = await J(p, `ED.E('empriseBrute()')`).then(a => [Math.floor(a[0]), Math.ceil(a[1]), Math.floor(a[2]), Math.ceil(a[3])]);
      if (!(await ed(p, `ED.sel()&&ED.sel().t==='secCadrage'`))) { await p.click(await vuBloc(p, '#bVueLim')); await sleep(200); }
      ok(V0.bounds[0] <= e[0] && V0.bounds[1] >= e[1] && V0.bounds[2] <= e[2] && V0.bounds[3] >= e[3], 'limites : celles de Zeus contiennent le circuit, la gare et la file');
      // réduire : coin bas-droit tiré jusqu'au centre de l'emprise => ramené à l'emprise, avertissement, appliqué à chaud
      { const c = await ed(p, `ED.toScr(${V0.bounds[1]},${V0.bounds[3]})`), t = await ed(p, `ED.toScr(${(e[0] + e[1]) / 2},${(e[2] + e[3]) / 2})`);
        const sc = await ed(p, `ED.E('cam.s')`); if (c[0] < 0 || c[1] < 0 || c[0] > 1280 || c[1] > 800) throw new Error('coin des limites hors écran');
        await drag(p, c, t); await sleep(600); const gv = await J(p, `ED.draft().site.view`), VV = await J(p, 'ED.E("VIEW")');
        ok(gv.bounds[1] === e[1] && gv.bounds[3] === e[3] && gv.bounds[0] === V0.bounds[0] && JSON.stringify(VV.bounds) === JSON.stringify(gv.bounds) && sc > 0, `limites : coin tiré vers l'intérieur : ramené à l'emprise du circuit, de la gare et de la file (x1 ${gv.bounds[1]}, z1 ${gv.bounds[3]}), appliqué`);
        ok(/ne peuvent pas exclure le circuit/.test(await p.textContent('#vueWarn')), 'limites : avertissement affiché (ne peuvent pas exclure le circuit, la gare ni la file)');
        ok(await ed(p, 'ED.chargements()') === n0 && await vivant(), 'limites : réduites à chaud, aucun rechargement'); }
      // la carte est bridée aussitôt : limites élargies (emprise + marge) puis resserrées (autour du circuit), carte posée au bord des anciennes limites
      await p.click(await vuBloc(p, '#bVueEmp')); await settle(p); const em = await J(p, `ED.E('vueEmprise()')`), gem = await J(p, `ED.draft().site.view`);
      ok(JSON.stringify(gem.bounds) === JSON.stringify(em.bounds.map(v => Math.round(v * 100) / 100)) || JSON.stringify(gem.bounds) === JSON.stringify(em.bounds), `« Emprise de l'attraction » : limites = emprise OSM + marge du moteur (${gem.bounds.join(', ')})`);
      await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=VIEW.bounds[1];0')`); const nA = await ed(p, 'ED.chargements()'); await p.click(await vuBloc(p, '#bVueCir')); await settle(p);
      { const c = await J(p, `ED.E('({x:cam.x,z:cam.z,b:VIEW.bounds})')`); ok(c.x <= c.b[1] + .01 && c.x >= c.b[0] - .01 && c.z <= c.b[3] + .01 && c.z >= c.b[2] - .01 && await ed(p, 'ED.chargements()') === nA, 'limites : resserrées à chaud, la carte déjà affichée est bridée aussitôt'); }
      const cir = await J(p, `ED.draft().site.view`), VC = await J(p, 'ED.E("VIEW")');
      ok(JSON.stringify(cir.bounds) === JSON.stringify(VC.bounds) && cir.bounds[0] <= e[0] && cir.bounds[1] >= e[1] && cir.bounds[2] <= e[2] && cir.bounds[3] >= e[3] && cir.bounds[1] < gem.bounds[1], `« Autour du circuit » : limites serrées (${cir.bounds.join(', ')}), sans exclure gare ni file`);
      // déplacer les limites par la poignée du haut (déplacement permis dans la marge de l'emprise)
      { if (!(await ed(p, `ED.sel()&&ED.sel().t==='secCadrage'`))) { await p.click(await vuBloc(p, '#bVueLim')); await sleep(200); }
        const b = (await J(p, `ED.draft().site.view`)).bounds; await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${(b[0] + b[1]) / 2};cam.z=${(b[2] + b[3]) / 2};cam.s=Math.min(VW/${b[1] - b[0]},VH/${b[3] - b[2]})*.8;0')`); await sleep(150);
        const h0 = await ed(p, `ED.toScr(${(b[0] + b[1]) / 2},${b[2]})`); await drag(p, h0, [h0[0] + 25, h0[1] - 18]); await settle(p);
        const gb = (await J(p, `ED.draft().site.view`)).bounds, dx = gb[0] - b[0], dz = gb[2] - b[2];
        ok(dx > 1 && dz < -1 && near(gb[1] - gb[0], b[1] - b[0], .02) && near(gb[3] - gb[2], b[3] - b[2], .02) && gb[0] <= e[0] && gb[1] >= e[1] && gb[2] <= e[2] && gb[3] >= e[3], `limites : la poignée du haut déplace le rectangle (${Math.round(dx)} ; ${Math.round(dz)} m), même taille, circuit toujours dedans`); }
      await esc(p); // la fenêtre couvrait le bord
      { const b = (await J(p, `ED.draft().site.view`)).bounds, q0 = await ed(p, `ED.toScr(${b[1]},${b[2] + (b[3] - b[2]) * .3})`); await drag(p, q0, [q0[0] + 30, q0[1] + 40]); await settle(p); // un bord tiré : lui seul bouge
        const gb = (await J(p, `ED.draft().site.view`)).bounds; ok(gb[1] > b[1] + 1 && gb[0] === b[0] && gb[2] === b[2] && gb[3] === b[3], `limites : bord est tiré à la souris (${b[1]} vers ${gb[1]}), les trois autres inchangés`); }
      await p.click(await vuBloc(p, '#bVueRev')); await settle(p); ok(!(await J(p, `(ED.draft().site||{}).view||null`)) && JSON.stringify((await J(p, 'ED.E("VIEW")')).bounds) === JSON.stringify((await J(p, 'ED.E("SITE_BASE.view||vueEmprise()")')).bounds), 'limites : « Origine » retire GAME.site.view, limites d\'origine rendues (SITE.view, sinon emprise du moteur)');
      ok(await vivant(), 'limites : page de l\'éditeur jamais rechargée');
      ok(!errors.length, 'zeus : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      await p.close();
    } catch (er) { ok(false, 'cameras zeus : ' + (er && er.stack || er)); }
    finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  }

  // ── 2) attraction créée comme par l'écran « Jeu » : limites et caméras par défaut ──
  if (fs.existsSync(path.join(ROOT, 'jeu.html'))) {
    const lat0 = 10.5, lon0 = 20.5, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ll = q => ({ lat: +(lat0 - q[1] / 111320).toFixed(7), lon: +(lon0 + q[0] / kx).toFixed(7) });
    const El = []; let n = 0; const nd = (q, t) => { El.push(Object.assign({ type: 'node', id: 9e6 + (++n), version: 1 }, ll(q), t ? { tags: t } : {})); return 9e6 + n; };
    const way = (id, nodes, tags) => { El.push({ type: 'way', id, version: 1, nodes, tags }); return id; };
    const ring = []; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]); for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
    const ids = ring.map(q => nd(q)); ids.push(ids[0]);
    const cut = [0, 3, 12, 22, 28, ids.length - 1], role = ['station', 'lift_hill', null, 'brake_run', 'moving'], W = [];
    for (let i = 0; i < 5; i++) W.push(way(100 + i, ids.slice(cut[i], cut[i + 1] + 1), Object.assign({ roller_coaster: 'track' }, role[i] ? { 'roller_coaster:track': role[i] } : {})));
    const gg = [[-5, -8], [30, -8], [30, 8], [-5, 8]].map(q => nd(q)); gg.push(gg[0]); W.push(way(120, gg, { building: 'yes', height: '6' }));
    const q1 = nd([-40, -20]), q2 = nd([-10, -20], { entrance: 'main' }); W.push(way(121, [q1, q2], { highway: 'footway', oneway: 'yes' }));
    const x1 = nd([40, -20], { entrance: 'exit' }), x2 = nd([60, -20]); W.push(way(122, [x1, x2], { highway: 'footway', oneway: 'yes' }));
    El.push({ type: 'relation', id: 9100, version: 1, members: W.map(w => ({ type: 'way', ref: w, role: '' })), tags: { type: 'site', name: 'Vol d\'Essai' } });
    const els = IMP.mergeElements([El]), spec = IMP.deduceSpec(els, { rel: 9100 }).spec, data = IMP.text(IMP.merge(null, IMP.build(els, JSON.stringify(spec)), null));
    const el = 'vol-d-essai', cfg = CR.configTexte({ el, nom: 'Vol d\'Essai', kind: 'steel', data: IMP.parseData(data), spec, date: '2026-12-10' }).text;
    const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jeu-cameras-')), LA = path.join(TMP, 'lieux', 'parc', 'asterix'); fs.mkdirSync(LA, { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'jeu.html'), path.join(TMP, 'jeu.html'));
    fs.writeFileSync(path.join(TMP, 'lieux', 'index.js'), "const TYPES=[{id:'parc',nom:\"Parcs d'attractions\"}];\nconst LIEUX=[{type:'parc',id:'asterix',nom:'Lieu',elements:[{id:'" + el + "',nom:'Vol d\\'Essai'}]}];\n");
    fs.writeFileSync(path.join(LA, 'lieu.js'), "const LIEU={hours:{open:'10:00',close:'19:00'}};\n");
    fs.writeFileSync(path.join(LA, el + '.data.js'), data); fs.writeFileSync(path.join(LA, el + '.js'), cfg); fs.writeFileSync(path.join(LA, el + '.fiche.json'), JSON.stringify(spec));
    const si = lancer({ T2Z_ROOT: TMP });
    try {
      await si.pret;
      const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push('créée: ' + String(e.message || e)));
      await ouvrir(p, el); await ed(p, 'window.__vivant=1'); const n0 = await ed(p, 'ED.chargements()'), G = () => J(p, `(ED.draft().site||{})`);
      const V = await J(p, 'ED.E("VIEW")'), em = await J(p, `ED.E('vueEmprise()')`), e = await J(p, `ED.E('empriseBrute()')`), C = await J(p, `ED.E('SITE.cams')`), cs = Object.keys(C);
      ok(Math.abs(V.bounds[0] - (e[0] - 60)) < 1 && Math.abs(V.bounds[1] - (e[1] + 60)) < 1 && Math.abs(V.bounds[2] - (e[2] - 60)) < 1 && Math.abs(V.bounds[3] - (e[3] + 60)) < 1, `créée : limites par défaut = emprise de l'attraction + 60 m (x ${V.bounds[0]} à ${V.bounds[1]}, z ${V.bounds[2]} à ${V.bounds[3]}), ESTIMÉ`);
      ok(Math.abs(e[1] - e[0] - 160) < 1 && Math.abs(e[3] - e[2] - 60) < 1 && V.bounds[0] <= e[0] && V.bounds[2] <= e[2], 'créée : l\'emprise comprend la file, la gare et la sortie, pas seulement le circuit');
      ok(['gare', 'file', 'lift'].every(k => cs.includes(k)) && cs.every(k => C[k].x >= V.bounds[0] && C[k].x <= V.bounds[1] && C[k].z >= V.bounds[2] && C[k].z <= V.bounds[3] && C[k].s >= 2 && C[k].s <= 60), `créée : caméras par défaut lues sur le circuit (${cs.join(', ')}), dans les limites`);
      ok((await p.locator('#cadrageBox [data-cam]').count()) === cs.length && (await BT(p)).length >= cs.length + 1, 'créée : caméras listées dans la section et boutons du jeu');
      // clic sur une caméra (marqueur) : fenêtre
      await p.click(await vuBloc(p, '#bCamSel')); await sleep(200);
      { const c = C.lift || C[cs[0]]; await voir(p, c.x, c.z, 6); await sleep(150); const q = await ed(p, `ED.toScr(${c.x},${c.z})`); await p.mouse.click(q[0], q[1]); await sleep(300);
        ok(await ed(p, 'ED.modal()') && /Caméra/.test(await p.textContent('#mSelT')), 'créée : clic sur le marqueur d\'une caméra = fenêtre de la caméra'); await esc(p); }
      // limite qui voudrait exclure le circuit : refusée
      { await p.click(await vuBloc(p, '#bVueLim')).catch(() => { }); if (!(await ed(p, `ED.sel()&&ED.sel().t==='secCadrage'`))) await p.click(await vuBloc(p, '#bVueLim'));
        await sleep(200); await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";0')`); await sleep(100);
        const b = (await J(p, 'ED.E("VIEW")')).bounds, c0 = await ed(p, `ED.toScr(${b[0]},${b[2]})`), t = await ed(p, `ED.toScr(${(e[0] + e[1]) / 2},${(e[2] + e[3]) / 2})`);
        await drag(p, c0, t); await settle(p); const gv = (await G()).view, VV = await J(p, 'ED.E("VIEW")');
        ok(gv && gv.bounds[0] === Math.floor(e[0]) && gv.bounds[2] === Math.floor(e[2]) && VV.bounds[0] <= e[0] && VV.bounds[2] <= e[2] && /ne peuvent pas exclure/.test(await p.textContent('#vueWarn')), `créée : limite tirée sur le circuit : refusée, ramenée à l'emprise (x0 ${gv && gv.bounds[0]}, z0 ${gv && gv.bounds[2]}) et avertissement`); }
      // agrandir une limite : appliqué (reconstruction discrète, page gardée)
      { const b = (await J(p, 'ED.E("VIEW")')).bounds; await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";0')`); const c1 = await ed(p, `ED.toScr(${b[1]},${b[3]})`);
        if (c1[0] > 0 && c1[0] < 1240 && c1[1] > 0 && c1[1] < 780) { await drag(p, c1, [c1[0] + 30, c1[1] + 20]); await settle(p); const gb = (await G()).view.bounds, VV = await J(p, 'ED.E("VIEW")');
          ok(gb[1] > b[1] + 1 && gb[3] > b[3] + 1 && JSON.stringify(VV.bounds) === JSON.stringify(gb), `créée : limite agrandie (${gb[1]}, ${gb[3]}) et appliquée`); } }
      // nouvelle caméra
      await p.click(await vuBloc(p, '#bCamAdd')); await sleep(200); await voir(p, 50, 10, 8); await p.fill('#bCamNom', 'Garage'); await p.click('#bCamSave'); await sleep(500);
      { const g = (await G()).cams; ok(g && g.garage && g.garage.label === 'Garage' && g.garage.x === 50 && g.garage.s === 8 && g.gare && g.file && g.lift, 'créée : caméra « Garage » ajoutée (identifiant garage), caméras par défaut reprises dans GAME.site.cams'); }
      ok(await ed(p, 'window.__vivant') === 1, 'créée : page de l\'éditeur jamais rechargée');
      if (process.env.CAPTURE) { await esc(p); await p.click(await vuBloc(p, '#bVueLim')).catch(() => { }); if (!(await ed(p, `ED.sel()&&ED.sel().t==='secCadrage'`))) await p.click(await vuBloc(p, '#bVueLim')); await sleep(300);
        const bb = (await J(p, 'ED.E("VIEW")')).bounds; await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${(bb[0] + bb[1]) / 2};cam.z=${(bb[2] + bb[3]) / 2};cam.s=3.2;0')`); await sleep(500);
        await p.locator('#secCadrage').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.CAPTURE, type: process.env.CAPTURE.endsWith('.jpg') ? 'jpeg' : 'png', quality: process.env.CAPTURE.endsWith('.jpg') ? 70 : undefined }); }
      ok(!errors.length, 'créée : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      await p.close();
    } catch (er) { ok(false, 'cameras créée : ' + (er && er.stack || er)); }
    finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { } }
  }
  console.log('(caméras et limites de la carte) :\n  ' + out.join('\n  '));
  return fail;
};
// schéma : GAME.site.cams accepté (null = caméra d'origine retirée) ; vrai s'il y a des erreurs
function S_valid(T, cams) { const S = require('../editor/schema.js'); return S.validate({ site: { cams } }).errors.length > 0; }
