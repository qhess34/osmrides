#!/usr/bin/env node
'use strict';
// Import OSM en ligne de commande (docs/ref/import-osm.md) : même calcul que l'éditeur (editor/import-osm.js), sans réseau.
//   node tools/import-osm.js <extrait.osm|.json>[,<autre>…] <fiche.json> <sortie.data.js> [--actuel=<fichier.data.js>] [--cats=circuit,batiments,…] [--sans-nouveaux] [--log]
//   node tools/import-osm.js --domaine <extrait.osm|.json>[,<autre>…] <dossier du lieu> [--origine=lat,lon] [--tolerance=2] [--max=<octets>] [--nom=<texte>]   domaine skiable (docs/ref/domaine-skiable.md, S1) :
//      écrit <dossier>/plan.data.js (const PARK : remontées, pistes, emprise, décor) et <dossier>/domaine.fiche.json (fiche d'import : bilan, écarts, catalogue proposé) ; relit la fiche existante (origine, tolérance, nom)
//   node tools/import-osm.js <extrait.osm|.json>[,<autre>…] <sortie.data.js> --site[=<id relation>] [--reponses=<fiche partielle.json>] [--ecrire-fiche=<fiche.json>] [...mêmes options]
// --site : fiche déduite de la relation type=site de l'extrait (extrait de /relation/<id>/full.json + zone) ; --reponses : clés confirmées par l'utilisateur (profile, tags, keep…), prioritaires ;
// --ecrire-fiche : écrit la fiche finale (déduite + réponses), à garder dans lieux/<type>/<lieu>/<el>.fiche.json (ancien emplacement : tools/specs/<el>.json, encore lu par l'éditeur).
// --actuel : fichier actuel (réimport sélectif : ce qui n'est pas choisi en est repris tel quel ; aperçu des écarts) ; --cats : catégories (défaut : toutes) ;
// --sans-nouveaux : sans f.t ni OSM.levels (comparaison avec un fichier de tools/make_site.py) ; --log : journal du calcul.
const fs = require('fs'), I = require('../editor/import-osm.js');
const a = process.argv.slice(2), pos = a.filter(x => !x.startsWith('--')), opt = k => (a.find(x => x.startsWith('--' + k + '=')) || '').slice(k.length + 3);
if (a.includes('--domaine')) { // domaine skiable : un extrait, un dossier de lieu
  if (pos.length < 2) { console.error('usage : node tools/import-osm.js --domaine <extrait.osm|.json>[,…] <dossier du lieu> [--origine=lat,lon] [--tolerance=2] [--max=octets] [--nom=texte]'); process.exit(2); }
  const path = require('path'), dossier = pos[1], ff = path.join(dossier, 'domaine.fiche.json'); let fi = {}; try { fi = JSON.parse(fs.readFileSync(ff, 'utf8')); } catch (e) { /* première fois */ }
  const o = { origine: fi.origine, osm_bbox: fi.osm_bbox, nom: fi.nom, tolerance: fi.tolerance_demandee, max_octets: fi.max_octets }; if (opt('origine')) o.origine = opt('origine').split(',').map(Number); if (opt('tolerance')) o.tolerance = +opt('tolerance'); if (opt('max')) o.max_octets = +opt('max'); if (opt('nom')) o.nom = opt('nom');
  const R = I.domaine(I.mergeElements(pos[0].split(',').map(f => fs.readFileSync(f, 'utf8'))), o); fs.mkdirSync(dossier, { recursive: true });
  R.fiche.tolerance_demandee = o.tolerance; fs.writeFileSync(path.join(dossier, 'plan.data.js'), R.texte); fs.writeFileSync(ff, JSON.stringify(R.fiche, null, 1) + '\n');
  for (const l of R.log) console.log(l); for (const e of R.fiche.ecarts) console.log('ECART', e);
  console.log('écrit', path.join(dossier, 'plan.data.js'), R.fiche.taille_octets + ' octets, tolérance ' + R.fiche.tolerance + ' m', JSON.stringify(R.decompte), '; fiche', ff); process.exit(0);
}
const site = a.find(x => x === '--site' || x.startsWith('--site=')), need = site ? 2 : 3;
if (pos.length < need) { console.error('usage : node tools/import-osm.js <extrait.osm|.json>[,…] <fiche.json> <sortie.data.js> [--actuel=f] [--cats=…] [--sans-nouveaux] [--log]\n        ou : node tools/import-osm.js <extrait.osm|.json>[,…] <sortie.data.js> --site[=<relation>] [--reponses=f] [--ecrire-fiche=f]'); process.exit(2); }
const els = I.mergeElements(pos[0].split(',').map(f => fs.readFileSync(f, 'utf8')));
let fiche = site ? null : fs.readFileSync(pos[1], 'utf8');
if (site) {
  let D; try { D = I.deduceSpec(els, { rel: site.includes('=') ? site.split('=')[1] : undefined }); } catch (e) { console.error('fiche non déduite :', e.message); process.exit(1); }
  for (const n of D.notes) console.log('déduit :', n); for (const t of D.todo) console.log('à confirmer :', t);
  if (D.yard) console.log('appareil du garage (indication pour SITE.yard) :', JSON.stringify(Object.assign({}, D.yard, { ways: undefined })));
  for (const w of D.warnings || []) console.log('ATTENTION fiche :', w);
  const pick = Object.fromEntries((opt('choix') ? opt('choix').split(',') : []).map(x => [x.slice(0, x.lastIndexOf(':')), +x.slice(x.lastIndexOf(':') + 1)])); // --choix=<id question>:<n° du choix, 1 = défaut>
  let base = D.spec; for (const q of D.questions || []) { const n = (pick[q.id] || 1) - 1; console.log('question [' + q.id + '] ' + q.text + ' ' + q.choices.map((c, i) => (i + 1) + ') ' + c.label).join(' ; ') + ' -> choix ' + (n + 1)); if (n > 0) base = I.withAnswers(base, q.choices[n].answers); }
  const sp = I.withAnswers(base, opt('reponses') ? JSON.parse(fs.readFileSync(opt('reponses'), 'utf8')) : null); fiche = JSON.stringify(sp);
  if (opt('ecrire-fiche')) { fs.writeFileSync(opt('ecrire-fiche'), JSON.stringify(sp, null, 1) + '\n'); console.log('fiche écrite', opt('ecrire-fiche')); }
}
const out = site ? pos[1] : pos[2], B = I.build(els, fiche, { sansNouveaux: a.includes('--sans-nouveaux') });
const cur = opt('actuel') ? fs.readFileSync(opt('actuel'), 'utf8') : null, cats = opt('cats') ? opt('cats').split(',') : null;
const res = I.merge(cur, B, cats), t = I.text(res);
if (a.includes('--log')) console.log(B.log.join('\n'));
for (const w of B.warnings) console.log('ATTENTION', w);
if (cur) for (const [c, s] of Object.entries(I.summary(cur, res))) if (s.changes.length) console.log(s.label + ' : ' + s.changes.length + ' écart(s)\n  ' + s.changes.slice(0, 30).join('\n  ') + (s.changes.length > 30 ? '\n  …' : ''));
fs.writeFileSync(out, t); console.log('écrit', out, JSON.stringify(I.counts(res)));
