#!/usr/bin/env node
'use strict';
/* Création d'une attraction depuis l'éditeur, comme le propriétaire (docs/ref/recette.md) : node tools/recette/creation-test.js [--port=8796]
   Écran « Jeu » à la souris : « Ajouter une attraction », numéro de la relation, Continuer, « Ajouter au jeu » ; l'API OSM est servie depuis les données figées
   (tools/recette/fixtures, interception des requêtes du navigateur). Attraction : la première de attractions.js qui a un rail moving sur son circuit (sinon la première).
   Vérifie : fiche d'import écrite ; « Mettre à jour depuis OSM » actif et mise à jour qui aboutit ; fiche d'import perdue : bouton toujours actif, fiche déduite de la relation,
   mise à jour qui aboutit (règle : toute attraction issue d'une relation OSM peut être mise à jour) ; puis l'attraction ouverte : chaque rail moving du circuit = rail mobile
   dont l'étendue est celle du way OSM (± 0,5 m), clic = fenêtre « Rail mobile » (qui ne couvre pas le rail) avec ses positions ; à la souris (docs/ref/ux-positions-rail.md) : deux
   positions ajoutées en glissant le rail, renommée en place, position de départ, supprimer puis « Annuler » ; dans le jeu : rail au départ sur sa position, pupitre, retour au circuit. Sortie : une ligne par vérification, PASS ou FAIL (n). */
const fs = require('fs'), path = require('path');
const R = require('./lib.js'), sleep = R.sleep;
const argv = process.argv.slice(2), PORT = +((argv.find(a => a.startsWith('--port=')) || '').slice(7)) || 8796;
const res = []; const note = (nom, c, info) => { res.push(c); console.log((c ? 'ok    ' : 'FAIL  ') + nom + (!c && info !== undefined ? '  — ' + String(typeof info === 'string' ? info : JSON.stringify(info)).slice(0, 300) : '')); return c; };
const moving = (els, rel) => { const r = els.find(e => e.type === 'relation' && e.id === rel), W = new Map(els.filter(e => e.type === 'way').map(e => [e.id, e]));
  return (r.members || []).filter(m => m.type === 'way').map(m => W.get(m.ref)).filter(w => w && (w.tags || {}).roller_coaster === 'track' && w.tags['roller_coaster:track'] === 'moving'); };
(async () => {
  const a = R.ATTR.find(x => { const e = R.fixture(x); return moving(e, x.rel).length; }) || R.ATTR[0], els = R.fixture(a);
  const d = R.depotVide(), srv = R.lancerEditeur(d.dir, PORT), base = 'http://127.0.0.1:' + PORT; let b;
  try {
    await srv.pret; b = await R.pw.chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 } }), errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
    await p.route(/\/api\/0\.6\//, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: '0.6', elements: els }) })); // API OSM : données figées
    const jeu = async () => { await p.goto(base + '/editor/'); await sleep(1200); if (await p.$('#bJeu')) await p.click('#bJeu'); await p.waitForSelector('[data-new]', { timeout: 30000 }); };
    await jeu(); await p.click('[data-new]'); await p.fill('#aQ', String(a.rel)); await p.click('[data-a="chercher"]');
    await p.waitForSelector('[data-a="suite"]', { timeout: 60000 });
    if (!(await p.$('[data-akind][aria-pressed="true"]'))) await p.click('[data-akind="' + a.kind + '"]');
    await p.waitForSelector('[data-a="suite"]:not([disabled])', { timeout: 60000 }); await p.click('[data-a="suite"]'); await p.click('[data-a="ajouter"]');
    await p.waitForSelector('[data-a="modifier"]', { timeout: 60000 });
    const el = await p.evaluate(() => window.ED.cree && window.ED.cree.id || null) || (fs.readdirSync(d.L).find(f => /\.fiche\.json$/.test(f)) || '').replace('.fiche.json', '');
    const fiche = path.join(d.L, el + '.fiche.json');
    note(`${a.id} créée à la souris : fiche d'import écrite (${el}.fiche.json)`, fs.existsSync(fiche));
    const maj = async quoi => { await jeu(); const bt = await p.$('.carte[data-e="' + el + '"] [data-act="imp"]');
      if (!note(`${quoi} : « Mettre à jour depuis OSM » actif`, !!bt && !(await bt.evaluate(x => x.disabled)), bt ? await bt.evaluate(x => x.title) : 'bouton absent')) return;
      await p.click('.carte[data-e="' + el + '"] [data-act="imp"]'); await p.waitForSelector('#iGet:not([disabled])', { timeout: 60000 }); await p.click('#iGet');
      await p.waitForFunction(() => window.ED.importView, null, { timeout: 60000 }); const v = await p.evaluate(() => window.ED.importView);
      note(`${quoi} : mise à jour depuis OSM aboutie (aperçu ${v.error ? 'refusé' : v.same ? 'sans changement' : 'avec changements'})`, !v.error, v.error);
      await p.evaluate(() => { window.ED.importView = null; }); await p.click('#iClose'); };
    await maj(`${a.id} après création`);
    fs.rmSync(fiche, { force: true }); await maj(`${a.id} sans fiche d'import`);
    note(`${a.id} sans fiche d'import : fiche déduite de la relation et écrite`, fs.existsSync(fiche));
    note(`${a.id} : écran « Jeu » sans erreur de page`, !errs.length, errs.slice(0, 2).join(' | '));
    // l'attraction créée, ouverte dans l'éditeur (« Modifier ») : chaque rail moving du circuit (propriétaire 17/12)
    await p.goto(base + '/editor/?site=' + R.LIEU.join('/') + '/' + el); await R.editeurPret(p);
    const spec = JSON.parse(fs.readFileSync(fiche, 'utf8')), pr = R.projection(spec), N = new Map(els.filter(e => e.type === 'node').map(e => [e.id, e])), tw = new Set(spec.track_ways || []);
    const M = await p.evaluate(() => window.ED.E('railsMobilesEd()')), ED = s => p.evaluate(s);
    for (const w of moving(els, a.rel).filter(w => tw.has(w.id))) {
      const P = w.nodes.map(i => pr(N.get(i))), m = M.find(r => r.id === 'w' + w.id), nom = `${a.id} rail moving w${w.id}`;
      const ea = m && Math.hypot(m.pts[0][0] - P[0][0], m.pts[0][1] - P[0][1]), eb = m && Math.hypot(m.pts[m.pts.length - 1][0] - P[P.length - 1][0], m.pts[m.pts.length - 1][1] - P[P.length - 1][1]);
      if (!note(`${nom} : étendue du rail mobile = way OSM (± 0,5 m)`, !!m && !m.gar && ea <= .5 && eb <= .5, m ? { debut: +ea.toFixed(2), fin: +eb.toFixed(2), longueur: m.len } : 'absent des rails mobiles du moteur')) continue;
      const q = m.pts[Math.floor(m.pts.length / 2)], vue = async (x, z) => { await ED(`window.ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${x};cam.z=${z};cam.s=20;0')`); await sleep(500); return ED(`window.ED.toScr(${x},${z})`); };
      let sc = await vue(q[0], q[1]); await p.keyboard.press('Escape'); await p.mouse.click(sc[0], sc[1]); await sleep(400);
      const titre = await ED(`window.ED.modal()?document.querySelector('#mSelT').textContent:''`);
      note(`${nom} : clic = fenêtre « Rail mobile » avec ses positions`, /^Rail mobile/.test(titre) && !!(await p.$('#mSel [data-mvrow]')) && !!(await p.$('#mSel #bMvAdd')), titre || 'rien');
      { const bx = await p.$('#mSel .box'), bb = bx && await bx.boundingBox(), rs = await ED(`window.ED.toScr(${q[0]},${q[1]})`);
        note(`${nom} : la fenêtre ne couvre pas le rail`, !!bb && !(rs[0] > bb.x && rs[0] < bb.x + bb.width && rs[1] > bb.y && rs[1] < bb.y + bb.height), { fenetre: bb, rail: rs }); }
      // positions à la souris (docs/ref/ux-positions-rail.md) : glisser le rail = nouvelle position (deux fois), renommer en place, position de départ, supprimer puis annuler
      const movs = async () => (JSON.parse(await ED(`JSON.stringify((window.ED.draft().site||{}).movs||null)`)) || {})['w' + w.id];
      const glisse = async dd => { await p.keyboard.press('Escape'); sc = await vue(q[0], q[1]); const s2 = await ED(`window.ED.toScr(${q[0] + m.vx * dd},${q[1] + m.vz * dd})`);
        await p.mouse.move(sc[0], sc[1]); await p.mouse.down(); for (let k = 1; k <= 8; k++) { await p.mouse.move(sc[0] + (s2[0] - sc[0]) * k / 8, sc[1] + (s2[1] - sc[1]) * k / 8); await sleep(30); } await p.mouse.up(); await sleep(500); await R.editeurPret(p); await sleep(300); };
      await glisse(3); let g = await movs();
      note(`${nom} : rail glissé de 3 m = position ajoutée (GAME site.movs), fenêtre ouverte avec « Annuler »`, !!g && g.pos.length === 2 && Math.abs(Math.abs(g.pos[1].d) - 3) < .4 && !!(await p.$('#mSel #bMvUndo')), g);
      await glisse(-2.5); g = await movs();
      note(`${nom} : seconde position ajoutée de l'autre côté`, !!g && g.pos.length === 3 && g.pos[2].d * g.pos[1].d < 0 && Math.abs(Math.abs(g.pos[2].d) - 2.5) < .4, g);
      { const i = await p.$('#mSel [data-mvname="1"]'); await i.fill('Entretien'); await i.press('Enter'); await sleep(500); await R.editeurPret(p); await sleep(300); }
      await p.click('#mSel [data-mvstart="1"]'); await sleep(500); await R.editeurPret(p); await sleep(300); g = await movs();
      note(`${nom} : position renommée en place et choisie comme départ`, !!g && g.pos[1].name === 'Entretien' && g.start === 'Entretien', g);
      { const d = () => ED(`window.ED.E('railsMobilesEd()[0].d')`), d0 = await d(); await p.click('#mSel [data-mvtry="2"]'); await sleep(2500); const d1 = await d();
        note(`${nom} : « Essayer » : le rail se déplace dans le jeu de l'éditeur`, Math.abs(d1 - d0) > .2, { avant: d0, apres: d1, message: await ED(`(document.querySelector('#mSel .warn')||{}).textContent||''`) }); }
      { await p.hover('#mSel [data-mvrow="2"] .mvq'); await sleep(300); if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE }); }
      await p.click('#mSel [data-mvdel="2"]'); await sleep(500); await R.editeurPret(p); await sleep(300); const g1 = await movs();
      await p.click('#mSel #bMvUndo'); await sleep(500); await R.editeurPret(p); await sleep(300); g = await movs();
      note(`${nom} : position supprimée sans confirmation, puis « Annuler » la remet`, !!g1 && g1.pos.length === 2 && !!g && g.pos.length === 3 && g.start === 'Entretien', { apres: g1, annule: g });
      await p.click('#mSel [data-mvdel="2"]'); await sleep(500); await R.editeurPret(p); await sleep(300); // deux positions gardées : circuit + « Entretien » (départ)
      const pos = await movs(), g2 = await ED(`JSON.stringify(window.ED.draft().site.movs)`);
      note(`${nom} : réglage final écrit dans GAME (circuit + « Entretien », départ)`, !!pos && pos.pos.length === 2 && pos.start === 'Entretien' && Math.abs(Math.abs(pos.pos[1].d) - 3) < .4, g2);
      if (!pos) continue;
      // enregistrement, puis le jeu seul : rail commandé sur la nouvelle position -> circuit coupé, train retenu avant le rail ; retour -> il passe
      await p.keyboard.press('Escape'); await p.click('#bDiff'); await p.waitForSelector('#diff .a', { timeout: 30000 }); await p.click('#bSave'); await p.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
      const j = await b.newPage(), mo = path.relative(d.dir, path.join(R.LIB, 'engine')).split(path.sep).join('/') + '/';
      await j.goto('file://' + path.join(d.dir, 'jeu.html') + '?type=' + R.LIEU[0] + '&lieu=' + R.LIEU[1] + '&el=' + el + '&mode=sandbox&moteur=' + mo);
      await j.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 30000 });
      const r = await j.evaluate(id => { const i = MVR.findIndex(x => x.id === id), r = MVR[i]; if (!r) return null; trains.forEach(t => { t.st = 'station'; t.s = 0; t.v = 0; }); for (let k = 0; k < 20; k++) step(.05);
        const lab = r.pos.map((_, p) => { const b = document.getElementById('mv' + r.i + '_' + p); return b ? b.textContent + (b.classList.contains('lit') ? '*' : '') : '?'; });
        const t = trains[0], hors = { d: +mvD(r).toFixed(2), off: mvOff(r), hold: r.hold, retenu: devHoldIn(r.hold), br: r.hold === 'St' ? blockReason(t) : '', pupitre: lab };
        act('mv', r.i + ':0'); for (let k = 0; k < 400; k++) step(.05); return { hors, retour: { off: mvOff(r), retenu: devHoldIn(r.hold) } }; }, 'w' + w.id);
      note(`${nom} : jeu seul, rail au départ sur « Entretien » (pupitre ${r && r.hors.pupitre.join(' ')}) : circuit coupé, train retenu ${r && r.hors.hold}`, !!r && Math.abs(Math.abs(r.hors.d) - 3) < .6 && r.hors.off && r.hors.retenu && (r.hors.hold !== 'St' || /rail mobile/.test(r.hors.br)) && r.hors.pupitre.join() === 'Cir,Ent*', r);
      note(`${nom} : jeu seul, rail commandé sur le circuit au pupitre : le train passe`, !!r && !r.retour.off && !r.retour.retenu, r && r.retour); await j.close();
    }
  } catch (e) { note('exception : ' + String(e && e.message || e).split('\n')[0], false); if (process.env.DEBUG && b) for (const pg of b.contexts()[0].pages()) console.log(await pg.evaluate(() => [document.getElementById('valBox') && document.getElementById('valBox').innerText, JSON.stringify(window.ED && window.ED.draft && window.ED.draft().site)].join(' | ')).catch(x => x.message)); }
  finally { if (b) await b.close(); await srv.arreter(); if (!process.env.GARDER) fs.rmSync(d.dir, { recursive: true, force: true }); }
  const n = res.filter(x => !x).length; console.log(n ? 'FAIL (' + n + ')' : 'PASS'); process.exit(n ? 1 : 0);
})();
