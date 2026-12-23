'use strict';
// Robustesse du serveur (écriture impossible) : --seulement=serveur
module.exports = async (C) => {
  const { fs, path, ROOT, LIB, BASE, lancer, sleep, arreter, ONLY } = C;
  let fail = 0;
  if (!ONLY || ONLY === 'serveur') {
    const out = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
    const R = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jeu-ro-')), D = path.join(R, 'lieux', 'parc', 'asterix'),
      root = process.getuid && process.getuid() === 0,
      ouvert = m => { for (const d of [R, path.join(R, 'lieux'), path.join(R, 'lieux', 'parc'), D]) fs.chmodSync(d, m); };
    fs.mkdirSync(D, { recursive: true }); fs.copyFileSync(path.join(ROOT, 'lieux', 'parc', 'asterix', 'zeus.js'), path.join(D, 'zeus.js')); ouvert(0o555);
    const IMP = require(path.join(LIB, 'editor/import-osm.js')), lat = 49.13136, lon = 2.573495, kx = 111320 * Math.cos(lat * Math.PI / 180), E = []; let nid = 2e12;
    const nd = q => { E.push({ type: 'node', id: ++nid, version: 1, lat: +(lat - q[1] / 111320).toFixed(7), lon: +(lon + q[0] / kx).toFixed(7) }); return nid; };
    const ring = [[-60, -40], [60, -40], [60, 40], [-60, 40]].map(nd), W = [9101, 9102, 9103, 9104];
    W.forEach((w, k) => E.push({ type: 'way', id: w, version: 1, nodes: [ring[k], ring[(k + 1) % 4]],
      tags: Object.assign({ roller_coaster: 'track' }, k === 0 ? { 'roller_coaster:track': 'station' } : {}) }));
    E.push({ type: 'relation', id: 9001, version: 1, members: W.map(w => ({ type: 'way', ref: w, role: '' })), tags: { type: 'site', name: 'Essai' } });
    const spec = IMP.deduceSpec(IMP.mergeElements([E]), { rel: 9001 }).spec, U = BASE + '/api/import/parc/asterix/zeus/';
    const post = async (a, b) => { const r = await fetch(U + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
      return { code: r.status, j: await r.json() }; };
    const si = lancer({ T2Z_ROOT: R }, 'pipe', root ? { uid: 65534, gid: 65534 } : {}); let log = '', slog = ''; si.stderr.on('data', c => log += c);
      si.stdout.on('data', c => slog += c);
    try {
      await si.pret;
      await sleep(300); ok(/ATTENTION : le dossier lieux\/parc\/asterix n'est pas écrivable par l'éditeur/.test(log),
        'serveur : avertissement au démarrage dans la console (« ' + log.split('\n')[0].slice(0, 90) + '… »)');
      const jv = await (await fetch(BASE + '/api/jeu')).json();
      ok(Array.isArray(jv.avertissements) &&
        jv.avertissements.some(w => w.dossier === 'lieux/parc/asterix' &&
        /chown -R .* lieux\/parc\/asterix` puis `docker compose up -d --force-recreate`/.test(w.message)),
        'serveur : GET /api/jeu donne l\'avertissement (bandeau de l\'écran « Jeu »)');
      const a = await post('fiche-apercu', { spec, elements: E }); ok(a.code === 200 && a.j.token, 'serveur : aperçu de la fiche calculé');
      const w1 = await post('fiche-ecrire', { token: a.j.token });
      ok(w1.code === 500 && /^Écriture impossible : lieux\/parc\/asterix\/zeus\.fiche\.json : le dossier lieux\/parc\/asterix n'est pas écrivable par l'éditeur \(Docker : vérifier le montage dans compose\.yaml et le propriétaire du dossier : `sudo chown -R \$\(id -u\):\$\(id -g\) lieux\/parc\/asterix` puis `docker compose up -d --force-recreate`\)$/.test(w1.j.error),
        'serveur : écriture impossible = HTTP 500 et marche à suivre (« ' + (w1.j.error || w1.code) + ' »)');
      const a2 = await post('fiche-apercu', { spec, elements: E }); ok(a2.code === 200 && a2.j.token, 'serveur : toujours vivant après l\'échec (aperçu refait)');
      const bad = await post('fiche-apercu', { spec: { track_ways: [] }, elements: [] });
        ok(bad.code === 422, 'serveur : fiche incomplète refusée (422), serveur vivant');
      const pj = await fetch(U + 'fiche-ecrire', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{pas du json' });
        ok(pj.status === 400, 'serveur : corps invalide refusé (400)');
      ouvert(0o777); const w2 = await post('fiche-ecrire', { token: a2.j.token });
      ok(w2.code === 200 && w2.j.written === 'lieux/parc/asterix/zeus.fiche.json' &&
        JSON.parse(fs.readFileSync(path.join(D, 'zeus.fiche.json'), 'utf8')).start_way === spec.start_way,
        'serveur : dossier rétabli, fiche écrite dans lieux/parc/asterix/zeus.fiche.json');
      const jv2 = await (await fetch(BASE + '/api/jeu')).json();
        ok(!jv2.avertissements.some(w => w.dossier === 'lieux/parc/asterix') && jv2.lieux[0].els[0].spec &&
        jv2.lieux[0].els[0].specs[0] === 'lieux/parc/asterix/zeus.fiche.json', 'serveur : avertissement levé, fiche reconnue par l\'écran « Jeu »');
      // fiche à l'ancien emplacement tools/specs/<el>.json : ignorée si la fiche du lieu existe ; sinon lue une fois, recopiée octet pour octet dans le lieu, puis ignorée
      const SP = path.join(R, 'tools', 'specs'), vieux = JSON.stringify(Object.assign({}, spec, { start_way: 1 })) + '\n'; fs.mkdirSync(SP, { recursive: true });
        fs.writeFileSync(path.join(SP, 'zeus.json'), vieux);
      fs.writeFileSync(path.join(SP, 'vieux.json'), vieux); fs.writeFileSync(path.join(D, 'vieux.js'), "const SITE={id:'vieux',title:'Vieux'};\n");
      const jv3 = await (await fetch(BASE + '/api/jeu')).json(), e3 = el => jv3.lieux[0].els.find(e => e.id === el),
        fz = JSON.parse(fs.readFileSync(path.join(D, 'zeus.fiche.json'), 'utf8'));
      ok(e3('zeus').specs.join() === 'lieux/parc/asterix/zeus.fiche.json' && fz.start_way === spec.start_way,
        'serveur : fiche du lieu présente, ancienne fiche tools/specs/zeus.json ignorée');
      ok(e3('vieux').specs.join() === 'lieux/parc/asterix/vieux.fiche.json' && fs.readFileSync(path.join(D, 'vieux.fiche.json'), 'utf8') === vieux &&
        /migré tools\/specs\/vieux\.json -> lieux\/parc\/asterix\/vieux\.fiche\.json/.test(slog),
        'serveur : fiche tools/specs/vieux.json migrée octet pour octet dans lieux/parc/asterix/vieux.fiche.json');
      fs.writeFileSync(path.join(SP, 'vieux.json'), JSON.stringify(Object.assign({}, spec, { start_way: 2 }))); await fetch(BASE + '/api/jeu');
      ok(fs.readFileSync(path.join(D, 'vieux.fiche.json'), 'utf8') === vieux && (await (await fetch(U.replace('/zeus/', '/vieux/') + 'fiche-contexte')).json()).exists,
        'serveur : après migration, l\'ancienne fiche n\'est plus lue');
      ok(si.exitCode === null && !/Error: EEXIST/.test(log), 'serveur : processus jamais arrêté');
    } finally { await arreter(si); ouvert(0o777); fs.rmSync(R, { recursive: true, force: true }); }
    console.log('serveur (écriture impossible) :\n  ' + out.join('\n  '));
  }
  // ── écran « Jeu » (docs/ref/editeur-general.md) : dépôt de jeu SIMULÉ dans un dossier temporaire (copie de jeu.html, lieux/index.js et d'une attraction de JEU) et FAUX serveurs OSM
  //    et Nominatim locaux (aucun réseau) : catalogue avec du code (lu, jamais écrit), puis données seules ; registre (migration depuis lieu.js, ordre), cartes d'attraction (état en clair),
  //    Retirer du jeu / Remettre / Supprimer définitivement (confirmations distinctes), horaires, Modifier / Jeu ; assistant « Ajouter une attraction » (1 Trouver par nom, 2 Vérifier :
  //    aperçu, reconnu, type à choisir, alertes ; 3 Ajouter au jeu) : configuration <el>.js générée, au menu, jouable dans jeu.html ; attraction défectueuse par identifiant (alerte
  //    bloquante, Ignorer / Ne plus ignorer, Vérifier à nouveau) ; « Terminer l'ajout » d'une attraction importée sans configuration (type lu dans OSM) ; alertes d'une carte mémorisées ;
  //    nouveau lieu ; écran de choix modèle (tools/jeu/choix.js) ; --seulement=jeu. CAPTURE=<fichier.png> : capture de l'écran à l'étape 2.
  return fail;
};
