'use strict';
/* Bloc « modales » de tools/editor-test.js (propriétaire 08/12, après la création de Vol d'Icare) : node tools/editor-test.js --seulement=modales (un seul éditeur à la fois, port 8791).
   Attraction NOUVELLE créée comme par l'écran « Jeu » (editor/creation.js) sur un OSM simulé, dans un dépôt de jeu jetable (aucun réseau, le dépôt de jeu n'est pas touché) :
   circuit gare, lift_hill, parcours, brake_run, moving (sans voie de garage), bâtiment de gare, file entrance=main, sortie entrance=exit. Vérifie :
   clic sur le lift (fenêtre, passerelle de service à chaud), rail moving réglable (railsEd ; fenêtre : bloc rail-mobile), barrière : rond de rotation (angle d'ouverture
   GAME.barriers.b<n>.oa, appliqué par le moteur), « Aligner sur le chemin », « Aligner sur la voie » ; clic sur une allée de file (fenêtre : sol de ce chemin, « Tous », garde-corps),
   clic sur le quai (fenêtre : sol, portillons, zone d'attente) ; panneau de droite allégé (aucun champ chiffré, plus de toit, plus de passerelle du lift) ; aucun rechargement du jeu. */
module.exports = async function modales(T) {
  const { browser, ROOT, BASE, lancer, ed, drag, sleep, LIB } = T, fs = require('fs'), path = require('path'), os = require('os');
  const IMP = require(path.join(LIB, 'editor/import-osm.js')), CR = require(path.join(LIB, 'editor/creation.js'));
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
  if (!fs.existsSync(path.join(ROOT, 'jeu.html'))) return 0;
  // ── OSM simulé (même repère que le bloc « jeu ») ──
  const lat0 = 10.5, lon0 = 20.5, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ll = q => ({ lat: +(lat0 - q[1] / 111320).toFixed(7), lon: +(lon0 + q[0] / kx).toFixed(7) });
  const E = []; let n = 0; const nd = (q, t) => { E.push(Object.assign({ type: 'node', id: 9e6 + (++n), version: 1 }, ll(q), t ? { tags: t } : {})); return 9e6 + n; };
  const way = (id, nodes, tags) => { E.push({ type: 'way', id, version: 1, nodes, tags }); return id; };
  const ring = []; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]); for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
  const ids = ring.map(q => nd(q)); ids.push(ids[0]);
  const cut = [0, 3, 12, 22, 28, ids.length - 1], role = ['station', 'lift_hill', null, 'brake_run', 'moving'], W = [];
  for (let i = 0; i < 5; i++) W.push(way(100 + i, ids.slice(cut[i], cut[i + 1] + 1), Object.assign({ roller_coaster: 'track' }, role[i] ? { 'roller_coaster:track': role[i] } : {})));
  const g = [[-5, -8], [30, -8], [30, 8], [-5, 8]].map(q => nd(q)); g.push(g[0]); W.push(way(120, g, { building: 'yes', height: '6' }));
  const q1 = nd([-40, -20]), q2 = nd([-10, -20], { entrance: 'main' }); W.push(way(121, [q1, q2], { highway: 'footway', oneway: 'yes' }));
  const x1 = nd([40, -20], { entrance: 'exit' }), x2 = nd([60, -20]); W.push(way(122, [x1, x2], { highway: 'footway', oneway: 'yes' }));
  way(123, [nd([80, -20]), nd([86, -20])], { highway: 'steps', surface: 'wood', width: '1.5' }); // escalier isolé (propriétaire 24/12)
  E.push({ type: 'relation', id: 9100, version: 1, members: W.map(w => ({ type: 'way', ref: w, role: '' })), tags: { type: 'site', name: 'Vol d\'Essai' } });
  const els = IMP.mergeElements([E]), spec = IMP.deduceSpec(els, { rel: 9100 }).spec, data = IMP.text(IMP.merge(null, IMP.build(els, JSON.stringify(spec)), null));
  const el = 'vol-d-essai', cfg = CR.configTexte({ el, nom: 'Vol d\'Essai', kind: 'steel', data: IMP.parseData(data), spec, date: '2026-12-08' }).text;
  // ── dépôt de jeu jetable ──
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jeu-modales-')), LA = path.join(TMP, 'lieux', 'parc', 'asterix'); fs.mkdirSync(LA, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'jeu.html'), path.join(TMP, 'jeu.html'));
  fs.writeFileSync(path.join(TMP, 'lieux', 'index.js'), "const TYPES=[{id:'parc',nom:\"Parcs d'attractions\"}];\nconst LIEUX=[{type:'parc',id:'asterix',nom:'Lieu',elements:[{id:'" + el + "',nom:'Vol d\\'Essai'}]}];\n");
  fs.writeFileSync(path.join(LA, 'lieu.js'), "const LIEU={hours:{open:'10:00',close:'19:00'}};\n");
  fs.writeFileSync(path.join(LA, el + '.data.js'), data); fs.writeFileSync(path.join(LA, el + '.js'), cfg); fs.writeFileSync(path.join(LA, el + '.fiche.json'), JSON.stringify(spec));
  const si = lancer({ T2Z_ROOT: TMP });
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500);
    await ed(p, `ED.E('window.__vivant=1')`); const n0 = await ed(p, `ED.chargements()`);
    const vivant = async () => (await ed(p, `ED.E('window.__vivant')`)) === 1 && (await ed(p, `ED.chargements()`)) === n0;
    const voir = (x, z, s) => ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${x}+260/${s || 9};cam.z=${z};cam.s=${s || 9};0')`); // point à gauche de la vue : la fenêtre (centrée) ne le couvre pas
    const clic = async (x, z) => { await voir(x, z); await sleep(120); const q = await ed(p, `ED.toScr(${x},${z})`); await p.mouse.click(q[0], q[1]); await sleep(250); return q; };
    const titre = () => p.textContent('#mSelT'), modal = () => ed(p, 'ED.modal()'), sel = () => ed(p, 'ED.sel()');
    const esc = async () => { await p.keyboard.press('Escape'); await sleep(100); };
    // 1) lift : tronçon lu dans OSM, cliquable ; fenêtre ; passerelle de service à chaud
    const F = await ed(p, 'ED.freins.info()'), Lf = F && F.lift;
    ok(!!Lf && Lf.pts.length > 10, 'lift : décrit par le moteur (freinsEd().lift, ' + (Lf ? Math.round(Lf.b - Lf.a) : 0) + ' m)');
    if (Lf) { const m = Lf.pts[Math.floor(Lf.pts.length / 2)]; await clic(m[0], m[1]); const s = await sel();
      ok(s && s.t === 'freins' && s.id === 'Lift' && await modal() && /Lift/.test(await titre()) && /chaîne/i.test(await p.textContent('#selBox')), 'lift : clic sur le lift = fenêtre « Lift » (chaîne, pupitre)');
      await p.click('#selBox [data-fb="cw"][data-v="both"]'); await sleep(400);
      ok(await ed(p, `(ED.draft().site||{}).catwalks&&ED.draft().site.catwalks.side.Lift==='both'`) && await vivant() && await modal(), 'lift : passerelle « Les deux » écrite (GAME.site.catwalks.side.Lift), appliquée à chaud, fenêtre gardée');
      await p.click('#selBox #bFRev'); await sleep(400); ok(await ed(p, `!ED.draft().site`), 'lift : « Origine » retire le réglage'); await esc(); }
    // 2) rail moving lu dans OSM, sans voie de garage : rail mobile du circuit réglable depuis osmrides#74 (fenêtre, positions : bloc « rail-mobile », tools/editor-test-rail-mobile.js)
    ok(await ed(p, `ED.E('railsMobilesEd().length===1&&!railsMobilesEd()[0].gar&&!railsEd()')`), 'rail mobile : tronçon moving sans voie de garage = rail mobile du circuit réglable (railsMobilesEd), aucun appareil de garage');
    // repères du moteur (l'import recentre les coordonnées) : chemin de file lu dans OSM, point au tiers et aux deux tiers
    const QW = await ed(p, `ED.E('QWAYS.filter(a=>a.q).map(a=>({id:a.id,p:a.p}))')`), w0 = QW[0], at = (P, f) => { let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); let r = L * f;
      for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (r <= d) return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * r / d, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * r / d]; r -= d; } return P[P.length - 1]; };
    ok(QW.length >= 1, 'file : chemins de file lus dans OSM (' + QW.length + ')');
    const dir = (k, h) => ed(p, `ED.E('(()=>{const L=${k === 'path' ? 'SEGS.map(e=>e.P)' : '[OSM.cps.map(c=>[c[0],c[2]])]'},h=[${h[0]},${h[1]}];let b=null,bd=1e9;for(const P of L)for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],vx=c[0]-a[0],vz=c[1]-a[1],l=vx*vx+vz*vz;if(l<1e-6)continue;const t=Math.max(0,Math.min(1,((h[0]-a[0])*vx+(h[1]-a[1])*vz)/l)),d=Math.hypot(a[0]+vx*t-h[0],a[1]+vz*t-h[1]);if(d<bd){bd=d;b=Math.atan2(vz,vx)*180/Math.PI;}}return b;})()')`);
    const sn = (a, b) => Math.abs(Math.sin((a - b) * Math.PI / 180));
    // 3) barrière : ajoutée sur l'allée de file, rond de rotation (angle d'ouverture), aligner sur le chemin, sur la voie
    if (w0) { const bq = at(w0.p, .7); await voir(bq[0], bq[1], 14); await sleep(150); await p.click('#bAddGate'); await sleep(100);
      const q = await ed(p, `ED.toScr(${bq[0]},${bq[1]})`); await p.mouse.click(q[0], q[1]); await sleep(300); }
    const G0 = (await ed(p, 'ED.gates()'))[0];
    ok(G0 && G0.key === 'b1', 'barrière : posée sur l\'allée de file (b1)');
    if (G0) {
      const h = G0.g.h, b = G0.g.b, L = G0.g.len, t0 = Math.atan2(b[1] - h[1], b[0] - h[0]), t1 = t0 + 35 * Math.PI / 180, to = [h[0] + Math.cos(t1) * L, h[1] + Math.sin(t1) * L];
      await clic(h[0], h[1]); ok(await modal() && (await sel()).t === 'gate' && /Angle/.test(await p.textContent('#selBox')) && /ouverte à/.test(await p.textContent('#selBox')), 'barrière : fenêtre : angle affiché (fermée, ouverte, ouverture)');
      await drag(p, await ed(p, `ED.toScr(${b[0]},${b[1]})`), await ed(p, `ED.toScr(${to[0]},${to[1]})`)); await sleep(200);
      const o = await ed(p, `ED.draft().barriers.b1`), G1 = (await ed(p, 'ED.gates()'))[0], tb = Math.atan2(G1.g.b[1] - G1.g.h[1], G1.g.b[0] - G1.g.h[0]) * 180 / Math.PI, want = t1 * 180 / Math.PI;
      ok(typeof o.oa === 'number' && sn(o.oa, want) < .05 && Math.cos((o.oa - want) * Math.PI / 180) > 0 && sn(tb, o.oa) < .005 && Math.abs(o.len - L) < .01, `barrière : rond glissé = angle d'ouverture oa ${o.oa}° (visé ${want.toFixed(1)}°), appliqué par le moteur, longueur gardée`);
      await clic(h[0], h[1]); await p.click('#selBox #gAlP'); await sleep(250);
      const o2 = await ed(p, `ED.draft().barriers.b1`), dp = await dir('path', h);
      ok(dp != null && sn(o2.ang, dp) > .999 && sn(o2.oa, dp) < .01, `barrière : « Aligner sur le chemin » : fermée en travers (${o2.ang}°), ouverte le long de l'allée (${o2.oa}° ; allée ${(+dp).toFixed(1)}°)`);
      await p.click('#selBox #gAlV'); await sleep(250);
      const o3 = await ed(p, `ED.draft().barriers.b1`), dv = await dir('track', h);
      ok(o3.oa === undefined && sn(o3.ang, dv) < .01, `barrière : « Aligner sur la voie » : fermée parallèle à la voie (${o3.ang}°, voie ${(+dv).toFixed(1)}°), ouverture à angle droit (oa retiré)`);
      ok(await vivant(), 'barrière : rotation et alignements appliqués à chaud (jeu non rechargé)'); await esc();
    }
    // 4) allée de file : fenêtre (sol de ce chemin, « Tous les chemins », garde-corps)
    if (w0) { const q = at(w0.p, .3); await clic(q[0], q[1]); const s = await sel();
      ok(s && s.t === 'file' && s.w === w0.id && await modal() && new RegExp('^Chemin ' + w0.id + '$').test(await titre()) && (await p.locator('#selBox input').count()) === 1 && (await p.locator(`#selBox input[data-larg="${w0.id}"]`).count()) === 1, 'file : clic sur l\'allée = fenêtre « Chemin ' + w0.id + ' » (seul champ à saisir : sa largeur, propriétaire 30/12)' + (s && s.t === 'file' ? '' : ' ' + JSON.stringify(s)));
      await p.selectOption(`#selBox select[data-l="ways.${w0.id}.tex"]`, 'pavers'); await sleep(250);
      ok(await ed(p, `ED.E('GM.look.ways["${w0.id}"].tex==="pavers"&&LK.qw["${w0.id}"]&&LK.qw["${w0.id}"]!==TEX.stone')`) && await modal(), 'file : sol de ce chemin (pavés) appliqué à chaud, fenêtre gardée');
      await p.click('#selBox [data-lall="1"]'); await sleep(150); await p.selectOption('#selBox select[data-l="ways.*.tex"]', 'deck'); await sleep(250);
      const col = await p.$eval('#selBox select[data-l="ways.*.col"] option:nth-child(3)', o => o.value); await p.selectOption('#selBox select[data-l="ways.*.col"]', col); await sleep(250);
      await p.selectOption('#selBox select[data-l="rail"]', 'wood'); await sleep(250);
      await p.selectOption('#selBox select[data-l="railCol"]', '#4f6b4a'); await sleep(250); ok(await ed(p, `ED.E('GM.look.railCol==="#4f6b4a"&&LK.rail.c==="#4f6b4a"')`), 'file : teinte des garde-corps réglable, à chaud'); await p.selectOption('#selBox select[data-l="railCol"]', ''); await sleep(250);
      ok(await ed(p, `ED.E('GM.look.queue.tex==="deck"&&GM.look.queue.col==="${col}"&&QWAYS.filter(a=>a.q).every(a=>GM.look.ways[a.id].tex==="deck")&&!QWAYS.some(a=>!a.q&&GM.look.ways&&GM.look.ways[a.id])&&GM.look.rail==="wood"&&LK.rail===RAILM.wood')`), 'file : « Tous les chemins » (platelage, teinte de la liste) et garde-corps en bois, à chaud');
      await esc(); }
    // 4 bis) escalier (propriétaire 24/12 : « je ne peux pas sélectionner un escalier et lui mettre une texture ») : clic, matière à chaud, origine OSM, écart renvoyable, écrit dans game.js
    const Es = (await ed(p, `ED.E('escOsm()')`))[0]; ok(Es && Es.id === 'w123' && Es.t.surface === 'wood', 'escalier : lu dans OSM (surface=wood)');
    if (Es) { const q = at(Es.p, .5); await clic(q[0], q[1]); const s = await sel(), k = '#selBox select[data-l="ways.w123.tex"]';
      ok(s && s.t === 'file' && s.w === 'w123' && await modal() && /^Escalier w123$/.test(await titre()) && /platelage bois \(OSM\)/.test(await p.textContent('#selBox')), 'escalier : clic = fenêtre « Escalier w123 », matière d\'OSM affichée');
      // matière et teinte (propriétaire 30/12 : « clarifier les couleurs des chemins vs textures ») : deux champs, teintes sans nom de matière et toutes différentes, ce qui est dessiné, teinte seule envoyée seule
      const sol = () => p.$eval('#selBox [data-sol]', e => e.textContent), kc = '#selBox select[data-l="ways.w123.col"]', lib = await p.$$eval(kc + ' option', o => o.map(e => e.textContent)), box = await p.textContent('#selBox');
      ok(/Matière/.test(box) && /Teinte/.test(box) && !/Texture|Couleur/.test(box) && lib[0] === 'celle de la matière' && new Set(lib).size === lib.length && !lib.some(t => /béton|asphalte|sable|pavé|bois|pierre|platelage|ardoise/i.test(t)), 'sol : champs « Matière » et « Teinte », ' + (lib.length - 1) + ' teintes sans nom de matière');
      ok(await sol() === 'Dessiné : platelage bois (OSM), teinte de la matière.', 'sol : ce qui est dessiné et son origine : ' + await sol());
      await p.selectOption(kc, '#3c5a78'); await sleep(250);
      const SD = require(path.join(LIB, 'editor/schema.js')), dt = SD.osmDiff(await ed(p, 'ED.draft()'), [], { stairs: await ed(p, `ED.E('escOsm()')`) }).filter(x => x.id === 'w123').map(x => x.key + '=' + x.to).join();
      ok(await sol() === 'Dessiné : platelage bois (OSM), teinte bleu sourd (modifiée).' && await ed(p, `ED.E('LK.qw.w123===floorTex("deck","#3c5a78",0,false)')`) && await p.$eval('#selBox .ech i', e => getComputedStyle(e).backgroundColor) === 'rgb(60, 90, 120)' && dt === 'colour=#3c5a78',
        'sol : teinte seule = matière d\'OSM gardée, échantillon, seul écart ' + dt);
      if (process.env.CAPTURE) await p.locator('#selBox').screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 70 });
      await p.click('#selBox [data-lrev="ways.w123.col"]'); await sleep(250);
      await p.selectOption(k, 'pavers'); await sleep(250);
      ok(await ed(p, `ED.E('GM.look.ways.w123.tex==="pavers"&&solEsc(STAIRS.find(o=>o.id==="w123"))===floorTex("pavers",FLOOR_DEF.pavers,0,false)')`) && await modal() && await vivant(), 'escalier : pavés appliqués à chaud, fenêtre gardée');
      const D = await ed(p, 'ED.draft()'), SC = require(path.join(LIB, 'editor/schema.js')), dif = SC.osmDiff(D, [], { stairs: await ed(p, `ED.E('escOsm()')`) }).filter(x => x.role === 'stair');
      ok(!SC.validate(D, {}).errors.length && SC.parse(SC.text(D)).look.ways.w123.tex === 'pavers' && dif.length === 1 && dif[0].from === 'wood' && dif[0].to === 'paving_stones', 'escalier : réglage validé par le schéma, écrit dans GAME, écart surface=paving_stones proposé');
      await esc(); await p.click('#bOsm'); await p.waitForSelector('#modalOsm.on'); await p.waitForFunction(() => document.getElementById('oList').children.length); ok(/escalier\s+w123/.test(await p.textContent('#oList')), 'escalier : présent dans « Envoyer vers OSM »'); await p.click('#oClose');
      await clic(q[0], q[1]); await p.click('#selBox [data-lrev="ways.w123.tex"]'); await sleep(250);
      ok(await ed(p, `ED.E('!(GM.look&&GM.look.ways&&GM.look.ways.w123)&&LK.qw.w123===floorTex("deck",FLOOR_DEF.deck,0,false)')`), 'escalier : « Origine » revient à la matière d\'OSM'); await esc(); }
    // 5) quai : fenêtre (sol, portillons, zone d'attente)
    const QP = await ed(p, 'ED.quais()'); let qpt = null;
    for (const P of QP) { const xs = P.map(q => q[0]), zs = P.map(q => q[1]); for (let i = 1; i < 12 && !qpt; i++) for (let j = 1; j < 12 && !qpt; j++) { const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * i / 12, z = Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * j / 12, h = await ed(p, `ED.hit(${x},${z})`); if (h && h.t === 'quai') qpt = [x, z]; } }
    ok(QP.length >= 1 && qpt, 'quai : polygones du quai (' + QP.length + '), point cliquable trouvé');
    if (qpt) { await clic(qpt[0], qpt[1]); const s = await sel();
      ok(s && s.t === 'quai' && await modal() && /^Quai/.test(await titre()) && (await p.locator('#selBox input').count()) === 0 && await p.locator('#selBox [data-l="gate"]').count() === 1, 'quai : clic sur le quai = fenêtre « Quai » (sol, portillons ; aucun champ à saisir)');
      await p.selectOption('#selBox select[data-l="plat.tex"]', 'sand'); await sleep(250);
      ok(await ed(p, `ED.E('GM.look.plat.tex==="sand"&&typeof LK.pf==="object"')`) && await modal(), 'quai : sol des quais (sable) appliqué à chaud');
      await p.click('#selBox #bQArea'); await sleep(200); ok((await sel()).t === 'area' && /Zone d'attente du quai/.test(await titre()), 'quai : « Zone d\'attente du quai » ouvre sa fenêtre'); await esc(); }
    // 6) panneau de droite allégé
    const side = await ed(p, `(()=>{const q=s=>document.querySelectorAll(s).length;return {lookIn:q('#lookBox input,#lookBox select'),qe:q('#qeLen,#qeAng,#qeBox'),area:q('#areaBox'),depth:q('#side #depth'),roof:q('[data-l="roof"]'),cw:q('#siteBox [data-cw]'),num:q('#lookBox input[type=number],#qeBox input[type=number]')};})()`);
    ok(!side.lookIn && !side.qe && !side.area && !side.depth && !side.roof && !side.cw && !(await p.$('#bLookFile,#bLookQuai,#bSelRoom,#bBloc-freins,#bBloc-rails,#secSite')) && /cliquez-le sur la carte/.test(await p.textContent('#secAcces')), 'panneau : aucun bouton pour ce qui se clique sur la carte (file, quai, salle, freins, rails, attraction) ; entrée de la file sans valeur à saisir ; plus de toit de la gare, de passerelle du lift ni de profondeur chiffrée ' + JSON.stringify(side));
    ok(await vivant(), 'aucune modification n\'a rechargé le jeu affiché (' + n0 + ' chargement)');
    await p.close();
  } catch (e) { ok(false, 'modales : ' + String(e && e.message || e).split('\n')[0]); }
  finally { await (async () => { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } })(); fs.rmSync(TMP, { recursive: true, force: true }); }
  ok(!errors.length, 'modales : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(el + ' (fenêtres modales : lift, rail mobile, barrière, file, escalier, quai) :\n  ' + out.join('\n  '));
  return fail;
};
