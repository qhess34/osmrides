#!/usr/bin/env node
'use strict';
/* Télécharge UNE FOIS les données OSM réelles figées de la recette (docs/ref/recette.md) : node tools/recette/telecharger.js [id…]
   Pour chaque attraction de tools/recette/attractions.js : relation type=site complète (/relation/<id>/full.json), puis la zone que l'éditeur télécharge
   pour « Ajouter une attraction » (ImportOSM.plan de la fiche déduite : tuiles /map.json) et les compléments (ImportOSM.needed). Tout est fusionné
   (ImportOSM.mergeElements) et écrit compressé dans tools/recette/fixtures/<id>.osm.json.gz, avec la date et les adresses dans <id>.source.json.
   Réseau : api.openstreetmap.org seulement (curl, proxy de l'environnement) ; réessaie sur 429 / 5xx. La recette elle-même ne touche jamais le réseau. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const I = require('../../editor/import-osm.js'), A = require('./attractions.js');
const API = 'https://api.openstreetmap.org', DIR = path.join(__dirname, 'fixtures'), UA = 'osmrides-recette/1.0';
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function get(u) {
  for (let k = 0; k < 6; k++) {
    const r = execFileSync('curl', ['-s', '-A', UA, '-w', '\n%{http_code}', API + u], { maxBuffer: 1 << 28 }).toString(), i = r.lastIndexOf('\n'), code = +r.slice(i + 1);
    if (code === 200) return JSON.parse(r.slice(0, i));
    if (code === 429 || code >= 500) { console.log('  ' + code + ' sur ' + u + ', nouvel essai dans ' + (5 << k) + ' s'); sleep(5000 << k); continue; }
    throw new Error('HTTP ' + code + ' sur ' + u);
  }
  throw new Error('trop d\'essais sur ' + u);
}
fs.mkdirSync(DIR, { recursive: true });
const ids = process.argv.slice(2);
for (const a of A.filter(a => !ids.length || ids.includes(a.id))) {
  const urls = ['/api/0.6/relation/' + a.rel + '/full.json'], lots = [get(urls[0]).elements];
  const D = I.deduceSpec(I.mergeElements(lots), { rel: a.rel }), P = I.plan(D.spec);
  for (const u of P.urls) { urls.push(u); lots.push(get(u).elements); sleep(1000); }
  for (const u of I.needed(I.mergeElements(lots), D.spec)) { urls.push(u); lots.push(get(u).elements); sleep(500); }
  const els = I.mergeElements(lots), f = path.join(DIR, a.id + '.osm.json.gz');
  fs.writeFileSync(f, zlib.gzipSync(JSON.stringify({ elements: els }), { level: 9 }));
  fs.writeFileSync(path.join(DIR, a.id + '.source.json'), JSON.stringify({ attraction: a.nom, relation: a.rel, date: new Date().toISOString().slice(0, 10), source: API, licence: 'ODbL, © contributeurs OpenStreetMap', zone: P.bbox, adresses: urls, objets: els.length }, null, 1) + '\n');
  if (a.ancien) { // état antérieur : relation et tronçons à leur version d'alors, le reste (nœuds, zone) d'aujourd'hui (tronçons : TOUS ceux de la relation changés depuis, sinon circuit ouvert)
    const R = get('/api/0.6/relation/' + a.rel + '/' + a.ancien.relation + '.json').elements, V = Object.entries(a.ancien.ways).flatMap(([w, v]) => get('/api/0.6/way/' + w + '/' + v + '.json').elements);
    const rep = new Set(R.concat(V).map(e => e.type + e.id)), old = els.filter(e => !rep.has(e.type + e.id)).concat(R, V);
    // nœuds supprimés d'OSM depuis : leur dernière version visible
    const N = new Set(old.filter(e => e.type === 'node').map(e => e.id));
    for (const n of new Set(V.flatMap(w => w.nodes))) if (!N.has(n)) old.push(get('/api/0.6/node/' + n + '/history.json').elements.filter(e => e.visible !== false && e.lat !== undefined).pop());
    fs.writeFileSync(path.join(DIR, a.id + '.ancien.osm.json.gz'), zlib.gzipSync(JSON.stringify({ elements: old, versions: a.ancien }), { level: 9 }));
  }
  console.log(a.id + ' : ' + els.length + ' objets, ' + (fs.statSync(f).size / 1024).toFixed(0) + ' Ko (' + urls.length + ' téléchargements)');
}
