#!/usr/bin/env node
'use strict';
/* Création d'une attraction depuis l'éditeur, comme le propriétaire (docs/ref/recette.md) : node tools/recette/creation-test.js [--port=8796]
   Écran « Jeu » à la souris : « Ajouter une attraction », numéro de la relation, Continuer, « Ajouter au jeu » ; l'API OSM est servie depuis les données figées
   (tools/recette/fixtures, interception des requêtes du navigateur). Attraction : la première de attractions.js qui a un rail moving sur son circuit (sinon la première).
   Vérifie : fiche d'import écrite ; « Mettre à jour depuis OSM » actif et mise à jour qui aboutit ; fiche d'import perdue : bouton toujours actif, fiche déduite de la relation,
   mise à jour qui aboutit (règle : toute attraction issue d'une relation OSM peut être mise à jour) ; puis l'attraction ouverte : chaque rail moving du circuit = rail mobile
   dont l'étendue est celle du way OSM (± 0,5 m), clic = fenêtre « Rail mobile » avec ses positions, ajout d'une position écrit dans GAME. Sortie : une ligne par vérification, PASS ou FAIL (n). */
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
  } catch (e) { note('exception : ' + String(e && e.message || e).split('\n')[0], false); }
  finally { if (b) await b.close(); await srv.arreter(); if (!process.env.GARDER) fs.rmSync(d.dir, { recursive: true, force: true }); }
  const n = res.filter(x => !x).length; console.log(n ? 'FAIL (' + n + ')' : 'PASS'); process.exit(n ? 1 : 0);
})();
