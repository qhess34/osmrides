'use strict';
// Écran « Jeu » : --seulement=jeu
module.exports = async (C) => {
  const { ONLY, SITES, ficheJeu, fs, path, ROOT, lancer, S, LIB, browser, sleep, BASE, ed, arreter } = C;
  let fail = 0;
  for (const id of (!ONLY || ONLY === 'jeu' ? ['zeus'] : []).filter(e => SITES.includes(e) && ficheJeu(e))) {
    const out = [], errors = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
    const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jeu-menu-')), LA = path.join(TMP, 'lieux', 'parc', 'asterix'),
      cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
    const CATF = path.join(TMP, 'lieux', 'index.js'); fs.mkdirSync(LA, { recursive: true });
    cp(path.join(ROOT, 'jeu.html'), path.join(TMP, 'jeu.html')); cp(ficheJeu(id), path.join(LA, id + '.fiche.json'));
    fs.writeFileSync(CATF, "'use strict';\nconst TYPES=[{id:'parc',nom:\"Parcs d'attractions\"}];\nconst LIEUX=[{type:'parc',id:'asterix',nom:'Lieu',elements:[{id:'" + id + "',nom:'Z'}]}];\nconst lieuDir=(t,l)=>'lieux/'+t+'/'+l+'/';\n"); // catalogue avec du code
    for (const x of ['.js', '.data.js']) cp(path.join(ROOT, 'lieux', 'parc', 'asterix', id + x), path.join(LA, id + x));
    fs.writeFileSync(path.join(LA, 'lieu.js'), "// écrit à la main\nconst LIEU={hours:{open:'10:00',close:'19:00'}};\n"); // littéral JS (pas JSON) : lu sans eval
    fs.writeFileSync(path.join(LA, 'autre.js'), "const SITE={id:'autre',title:'Autre essai'};\n");
      fs.writeFileSync(path.join(LA, 'autre.data.js'), '// essai\n'); // attraction jetable (jamais chargée)
    // faux OSM : trois attractions loin de tout (circuit de 120 x 40 m : gare, lift, frein ; bâtiment de gare, file entrance=main, sortie entrance=exit), et un parc (way 9500)
    //   r9001 « Grand Huit d'Essai » : sans type dans OSM ; r9002 « Vol d'Essai » : material=wood ; r9003 « Défectueux » : sans lift (bloquante), file sans oneway (à corriger)
    const lat0 = 10.5, lon0 = 20.5, kx = 111320 * Math.cos(lat0 * Math.PI / 180),
      ll = q => ({ lat: +(lat0 - q[1] / 111320).toFixed(7), lon: +(lon0 + q[0] / kx).toFixed(7) });
    { const ff = path.join(LA, id + '.fiche.json'), j = JSON.parse(fs.readFileSync(ff, 'utf8')); j.origin = [lat0, lon0]; fs.writeFileSync(ff, JSON.stringify(j)); } // attraction existante placée à côté des fausses : emprise du lieu
    const ATT = {}, attr = (rid, dx, name, o) => { const E = [], b = rid * 1000; let n = 0;
      const nd = (q, t) => { E.push(Object.assign({ type: 'node', id: b + (++n), version: 1 }, ll([q[0] + dx, q[1]]), t ? { tags: t } : {})); return b + n; };
      const way = (id, nodes, tags) => { E.push({ type: 'way', id: b + id, version: 1, nodes, tags }); return b + id; };
      const ring = []; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]);
        for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
      const ids = ring.map(q => nd(q)); ids.push(ids[0]);
        const cut = [0, 3, 12, 28, ids.length - 1], role = ['station', o.nolift ? null : 'lift_hill', null, 'brake_run'], W = [];
      for (let i = 0; i < 4; i++) W.push(way(10 + i, ids.slice(cut[i], cut[i + 1] + 1),
        Object.assign({ roller_coaster: 'track' }, role[i] ? { 'roller_coaster:track': role[i] } : {}, o.wood ? { material: 'wood' } : {})));
      const g = [[-5, -8], [30, -8], [30, 8], [-5, 8]].map(q => nd(q)); g.push(g[0]); W.push(way(20, g, { building: 'yes', height: '6' }));
      const q1 = nd([-30, -20]), q2 = nd([-10, -20], { entrance: 'main' });
        W.push(way(21, [q1, q2], Object.assign({ highway: 'footway' }, o.noOneway ? {} : { oneway: 'yes' })));
      const x1 = nd([40, -20], { entrance: 'exit' }), x2 = nd([60, -20]); W.push(way(22, [x1, x2], { highway: 'footway', oneway: 'yes' }));
      const R = { type: 'relation', id: rid, version: 1, members: W.map(w => ({ type: 'way', ref: w, role: '' })), tags: { type: 'site', name } }; E.push(R);
        ATT[rid] = { E, R, st: b + 10, w: W }; };
    attr(9001, 0, 'Grand Huit d\'Essai', {}); attr(9002, 400, 'Vol d\'Essai', { wood: true }); attr(9003, 800, 'Défectueux', { nolift: true, noOneway: true });
    ATT[9004] = { R: { type: 'relation', id: 9004, version: 1, members: [{ type: 'way', ref: 9001020, role: '' }], tags: { type: 'site', attraction: 'carousel', name: 'Manège d\'Essai' } } }; ATT[9004].E = [ATT[9004].R]; // type non pris en charge
    let panne = true; // premier appel de la zone du lieu : OSM en panne
    const nid = 3e12, pk = [[-300, -300], [300, -300], [300, 300], [-300, 300]].map((q, i) => Object.assign({ type: 'node', id: nid + i, version: 1 }, ll(q))),
      PARC = { type: 'way', id: 9500, version: 1, nodes: pk.map(e => e.id).concat([nid]), tags: { leisure: 'theme_park', name: 'Parc d\'Essai' } };
    const all = () => Object.values(ATT).flatMap(a => a.E);
    const LOGF = [], FPI = 18795, js = o => JSON.stringify(Object.assign({ version: '0.6' }, o)),
      fk = require('http').createServer((q, r) => { const u = new URL(q.url, 'http://x'); LOGF.push(u.pathname + u.search);
      if (panne && u.pathname === '/api/0.6/map.json') { panne = false; r.writeHead(503, { 'Access-Control-Allow-Origin': '*' }); return r.end(); }
      r.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }); let m;
      if (u.pathname === '/api/0.6/map.json') return r.end(js({ elements: all() }));
      if ((m = /^\/api\/0\.6\/relation\/(\d+)\/full\.json$/.exec(u.pathname)) && ATT[m[1]]) return r.end(js({ elements: ATT[m[1]].E }));
      if ((m = /^\/api\/0\.6\/relation\/(\d+)\.json$/.exec(u.pathname)) && ATT[m[1]]) return r.end(js({ elements: [ATT[m[1]].R] }));
      if (u.pathname === '/api/0.6/way/' + ATT[9001].st + '/relations.json') return r.end(js({ elements: [ATT[9001].R] }));
      if (u.pathname === '/api/0.6/way/9500/full.json') return r.end(js({ elements: pk.concat([PARC]) }));
      if (u.pathname === '/search') return r.end(JSON.stringify(/huit/i.test(u.searchParams.get('q')) ?
        [{ osm_type: 'way', osm_id: ATT[9001].st, display_name: 'Grand Huit d\'Essai' }] :
        /parc/i.test(u.searchParams.get('q')) ? [{ osm_type: 'way', osm_id: 9500, display_name: 'Parc d\'Essai' }] : []));
      r.end('{}'); });
    await new Promise(r => fk.listen(FPI, '127.0.0.1', r));
    const cf = path.join(TMP, 'osm.local.json'); fs.writeFileSync(cf, JSON.stringify({ api: 'http://127.0.0.1:' + FPI, nominatim: 'http://127.0.0.1:' + FPI }));
    const si = lancer({ T2Z_ROOT: TMP, OSM_CONFIG: cf });
    const lieuF = () => S.parseLieu(fs.readFileSync(path.join(LA, 'lieu.js'), 'utf8')), catF = () => S.parseCat(fs.readFileSync(CATF, 'utf8')),
      regF = () => catF().lieux.find(l => l.id === 'asterix').elements;
    const MOTJ = '&moteur=' + path.relative(TMP, path.join(LIB, 'engine')) + '/';
    try {
      await si.pret;
      const pj = await browser.newPage({ viewport: { width: 1200, height: 800 } });
      pj.on('pageerror', e => errors.push('jeu: ' + String(e.message || e)));
      const row = e => `#jeuBox .carte[data-e="${e}"]`, idle = () => sleep(400), txt = s => pj.textContent(s);
      await pj.goto(BASE + '/editor/'); await pj.waitForSelector(row(id), { timeout: 20000 });
      ok(await pj.isVisible('#jeuScr') && !(await pj.isVisible('#stage')) && /0\.\d+\.\d+|non lue/.test(await txt('#jeuBox')),
        'jeu : écran « Jeu » à l\'ouverture, version du moteur dans Détails');
      ok(/contient encore du programme/.test(await txt('#jeuBox')) && await txt(row(id) + ' [data-nom]') === 'Z' && /Dans le jeu/.test(await txt(row(id))) &&
        /Hors du jeu/.test(await txt(row('autre'))),
        'jeu : catalogue avec du code : registre lu (Z, « Dans le jeu »), avertissement en clair, « autre » « Hors du jeu »');
      ok(!/\.js\b|\bregistre\b|SITE|type=site/.test(await pj.evaluate(() => { const c = document.getElementById('jeuBox').cloneNode(true);
        c.querySelectorAll('details').forEach(d => d.remove()); return c.textContent; })), 'jeu : aucun nom de fichier ni mot technique hors des « Détails »');
      const cat0 = fs.readFileSync(CATF, 'utf8'); await pj.click(row('autre') + ' [data-act="add"]'); await idle();
      ok(fs.readFileSync(CATF, 'utf8') === cat0 && /ne peut pas être modifié ici/.test(await txt('section.lieu [data-msg]')),
        'jeu : catalogue avec du code jamais réécrit (refus expliqué en une phrase)');
      // horaires : choix (aucune valeur à saisir), écrits dans lieu.js (littéral JS d'origine lu sans perte)
      await pj.click('[data-page="parc/asterix"]'); await pj.click('[data-ltab="hor"]'); await pj.selectOption('section.lieu [data-h="close"]', '20:30'); await idle();
        await pj.click('[data-retour]'); await idle(); // page du lieu, onglet Horaires
      let L = lieuF(); ok(L.hours.open === '10:00' && L.hours.close === '20:30' && !('elements' in L), 'jeu : horaires choisis écrits dans lieu.js (rien d\'autre)');
      // catalogue de données seules ; registre de la version précédente (lieu.js elements) : repris, puis déplacé dans le catalogue à la première modification
      fs.writeFileSync(CATF, "const TYPES=[{id:'parc',nom:\"Parcs d'attractions\"}];\nconst LIEUX=[];\n");
      fs.writeFileSync(path.join(LA, 'lieu.js'),
        S.textLieu(L).replace('const LIEU = {',
        'const LIEU = {\n  "nom": "Lieu d\'essai", "elements": [{"id": "autre", "nom": "Autre"}, {"id": "' + id + '", "nom": "Z"}],'));
      await pj.reload(); await pj.waitForSelector(row(id), { timeout: 20000 });
      ok((await pj.$$eval('#jeuBox .carte.c-jeu', a => a.map(x => x.dataset.e))).join() === 'autre,' + id,
        'jeu : registre de lieu.js (version précédente) repris tel quel');
      await pj.click(row(id) + ' [data-act="up"]'); await idle(); L = lieuF();
      ok(regF().map(e => e.id).join() === id + ',autre' && catF().lieux[0].nom === 'Lieu d\'essai' && catF().code === '' && !('elements' in L) && !('nom' in L) &&
        L.hours.close === '20:30', 'jeu : « Plus haut » : registre écrit dans le catalogue (ordre changé, nom du lieu repris), retiré de lieu.js (horaires gardés)');
      // Retirer du jeu : fenêtre commune, Annuler ne change rien ; confirmer retire du menu, rien n'est effacé ; Remettre ; Supprimer définitivement (seconde action distincte)
      await pj.click(row('autre') + ' [data-act="del"]'); await sleep(150);
      ok(await ed(pj, `!document.getElementById('mSel').hidden`) && /rien n'est effacé/.test(await txt('#mSel')),
        'jeu : Retirer du jeu = confirmation expliquée dans la fenêtre commune');
      await pj.click('#mSel #askNon'); await idle(); ok(regF().length === 2, 'jeu : Annuler : menu inchangé');
      await pj.click(row('autre') + ' [data-act="del"]'); await sleep(150); await pj.click('#mSel #askOui'); await idle();
      ok(regF().map(e => e.id).join() === id && fs.existsSync(path.join(LA, 'autre.js')) && /Hors du jeu/.test(await txt(row('autre'))) &&
        await pj.$(row('autre') + ' [data-act="rm"]'), 'jeu : retirée du menu seulement (fichiers gardés, « Hors du jeu », « Supprimer définitivement » proposé)');
      await pj.click(row('autre') + ' [data-act="add"]'); await idle(); ok(regF().map(e => e.id).join() === id + ',autre', 'jeu : « Remettre dans le jeu »');
      await pj.click(row('autre') + ' [data-act="del"]'); await sleep(150); await pj.click('#mSel #askOui'); await idle();
      await pj.click(row('autre') + ' [data-act="rm"]'); await sleep(150);
      ok(/effacés de cet ordinateur/.test(await txt('#mSel')) && /autre\.data\.js/.test(await txt('#mSel')),
        'jeu : Supprimer définitivement = confirmation distincte, fichiers listés dans Détails');
      await pj.click('#mSel #askOui'); await idle();
      ok(!fs.existsSync(path.join(LA, 'autre.js')) && !fs.existsSync(path.join(LA, 'autre.data.js')) && !(await pj.$(row('autre'))),
        'jeu : fichiers supprimés après confirmation');
      const st = (u, b, m) => ed(pj, `fetch(${JSON.stringify(u)},{method:${JSON.stringify(m ||
        'POST')},headers:{'Content-Type':'application/json'},body:${JSON.stringify(JSON.stringify(b || {}))}}).then(r=>r.status)`);
      const C0 = catF(), bad = JSON.parse(JSON.stringify({ types: C0.types, lieux: C0.lieux })); bad.lieux[0].elements.push({ id: 'absent', nom: 'x' });
      ok(await st('/api/element/parc/asterix/' + id + '/supprimer', { confirme: id }) === 409 && await st('/api/catalogue', { cat: bad }, 'PUT') === 422 &&
        await st('/api/lieu/parc/asterix', { lieu: { elements: [] } }, 'PUT') === 422
        && await st('/api/element/parc/asterix/' + id + '/creer', { kind: 'steel' }) === 409 &&
          await st('/api/element/parc/asterix/rien/creer', { kind: 'steel' }) === 409 && await st('/api/element/parc/asterix/rien/creer', { kind: 'x' }) === 422
        && await st('/api/alertes/parc/asterix', { el: 'x', liste: [{ cle: 'a', grav: 'pire', quoi: '', faire: '' }] }, 'PUT') === 422,
        'jeu : serveur : fichiers d\'une attraction du jeu non supprimables ; registre sans <el>.js refusé ; configuration déjà là, sans données ou type inconnu refusée ; alerte invalide refusée');
      // Modifier puis retour « Jeu »
      await pj.click(row(id) + ' [data-act="edit"]'); await pj.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 });
      ok(/site=parc\/asterix\/zeus|site=parc%2Fasterix/.test(await ed(pj, 'location.search')) && !(await pj.isVisible('#jeuScr')) &&
        await ed(pj, `ED.E('T_CLOSE')`) === 1230,
        'jeu : Modifier ouvre l\'éditeur de l\'attraction ; le jeu se charge avec le catalogue de données seules (fermeture 20:30)');
      await pj.click('#bJeu'); await pj.waitForSelector(row(id));
        ok(await pj.isVisible('#jeuScr') && !(await pj.isVisible('#stage')), 'jeu : bouton « Jeu » : retour à l\'écran du jeu');
      // ── assistant : 1 Trouver (nom -> Nominatim -> tronçon -> attraction OSM), 2 Vérifier, 3 Ajouter au jeu ──
      await pj.click('[data-new="parc/asterix"]'); await pj.waitForSelector('[data-assist] #aQ');
      ok(/1 Trouver dans OSM/.test(await txt('[data-assist] ol.etapes li.cur')), 'assistant : étape 1 « Trouver dans OSM » affichée, étapes numérotées');
      // attractions OSM du lieu (editor/sites.js) : panne dite en clair puis Réessayer ; liste et carte liées ; clic = étape 2
      await pj.waitForSelector('[data-asites] [data-relire]', { timeout: 20000 });
      ok(/OSM ne répond pas/.test(await txt('[data-asites]')) && await pj.isVisible('#aQ'), 'assistant : OSM en panne : dit en clair, « Réessayer », recherche toujours possible');
      await pj.fill('#aQ', 'en cours'); await pj.click('[data-asites] [data-relire]'); await pj.waitForSelector('[data-site="9001"]', { timeout: 20000 });
      const et = i => pj.getAttribute(`[data-site="${i}"]`, 'data-etat'), ts = i => txt(`[data-site="${i}"]`);
      ok(await et(9001) === 'prete' && await et(9002) === 'prete' && /bois/.test(await ts(9002)) && await et(9003) === 'manque' && /lift_hill/.test(await ts(9003)) &&
        await et(9004) === 'non' && /non pris en charge \(attraction=carousel\)/.test(await ts(9004)) && !(await pj.$('[data-site="9004"] [data-rel]')) && await pj.inputValue('#aQ') === 'en cours',
        'assistant : attractions du lieu lues dans OSM : prêtes (type déduit), incomplète (correction dite), type non pris en charge ; texte de recherche gardé');
      const cs = await pj.locator('[data-scarte]').boundingBox(), im = () => ed(pj, `document.querySelector('[data-scarte]').toDataURL()`), sur = () => pj.$$eval('.site.sur', a => a.map(x => +x.dataset.site));
      await pj.mouse.move(cs.x + 2, cs.y + 2); const i0 = await im(); await pj.hover('[data-site="9002"] b'); const i1 = await im();
      ok(i0 !== i1 && (await sur()).join() === '9002', 'assistant : survol de la liste = attraction surlignée sur la carte');
      let vu = null; for (let x = 4; x < cs.width && !vu; x += 6) for (const f of [.45, .5, .55]) { await pj.mouse.move(cs.x + x, cs.y + cs.height * f); if ((await sur())[0] === 9002) { vu = [cs.x + x, cs.y + cs.height * f]; break; } }
      ok(vu, 'assistant : survol de la carte = ligne surlignée dans la liste');
      if (vu) await pj.mouse.click(vu[0], vu[1]); await pj.waitForSelector('#aAp', { timeout: 30000 });
      ok(/Vol d'Essai/.test(await txt('[data-assist]')) && /2 Vérifier/.test(await txt('[data-assist] ol.etapes li.cur')), 'assistant : clic sur la carte = attraction choisie, étape 2');
      await pj.waitForFunction(() => window.ED.ficheView, null, { timeout: 30000 }); await pj.evaluate(() => { window.ED.ficheView = null; });
      const nm = LOGF.filter(u => /map\.json/.test(u)).length; await pj.click('[data-a="fermer"]'); await pj.click('[data-new="parc/asterix"]'); await pj.waitForSelector('[data-site="9001"]');
      ok(LOGF.filter(u => /map\.json/.test(u)).length === nm, 'assistant : rouvert : liste gardée, OSM pas relu');
      await pj.fill('#aQ', 'grand huit'); await pj.click('[data-a="chercher"]'); await pj.waitForSelector('button.choix[data-rel="9001"]', { timeout: 10000 });
      ok(LOGF.some(u => /^\/search\?/.test(u)) && LOGF.includes('/api/0.6/way/' + ATT[9001].st + '/relations.json'),
        'assistant : recherche par nom : Nominatim puis attractions OSM du tronçon trouvé');
      await pj.click('button.choix[data-rel="9001"]'); await pj.waitForSelector('#aAp', { timeout: 30000 });
      await pj.waitForFunction(() => window.ED.ficheView && window.ED.ficheView.view && (window.ED.ficheView.view.token || window.ED.ficheView.view.error), null,
        { timeout: 30000 });
      const A1 = await ed(pj, 'ED.assistR'), t2 = await txt('[data-assist]');
      ok(/2 Vérifier/.test(await txt('[data-assist] ol.etapes li.cur')) && /Circuit trouvé : 4 tronçon/.test(t2) && /Gare trouvée/.test(t2) &&
        /File d'attente trouvée/.test(t2) && /Sortie trouvée/.test(t2) && /Lift trouvé/.test(t2) && A1.T.kind === null,
        'assistant : étape 2 : reconnu en phrases simples (circuit, gare, file, sortie, lift) ; type absent d\'OSM');
      ok(await pj.$$eval('[data-assist] button.type', b => b.length) === 4 && await pj.isDisabled('[data-a="suite"]') && /choisissez le type/.test(t2),
        'assistant : type à choisir parmi 4 dessins ; « Continuer » bloqué tant qu\'il manque');
      ok(A1.al.some(a => a.cle.startsWith('ele:') && a.grav === 'info') && !A1.al.some(a => a.grav === 'bloq') && /À corriger dans OSM/.test(t2) &&
        await pj.$('[data-assist] .alerte a[href^="https://www.openstreetmap.org/relation/9001"]'),
        'assistant : alertes OSM (hauteurs absentes : info), lien « ouvrir dans OSM »');
      const px = () => ed(pj, `(()=>{const g=document.getElementById('aAv').getContext('2d').getImageData(0,0,300,200).data;let n=0;for(let i=0;i<g.length;i+=4)if(g[i]>200&&g[i+1]>140&&g[i+1]<170&&g[i+2]<100)n++;return n;})()`);
      const h0 = await px(); await pj.click('[data-assist] .alerte [data-hl]'); await sleep(100); const h1 = await px();
      ok(h0 === 0 && h1 > 20, 'assistant : « Voir sur la carte » : objet de l\'alerte en surbrillance sur l\'aperçu (' + h1 + ' px)');
      await pj.click('[data-assist] button.type[data-akind="steel"]');
        await pj.waitForFunction(() => !document.querySelector('[data-a="suite"]').disabled, null, { timeout: 30000 });
      if (process.env.CAPTURE) { await pj.evaluate(() => { document.body.style.zoom = .62; scrollTo(0, 0); });
        await pj.locator('section.lieu').screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 72 });
        await pj.evaluate(() => { document.body.style.zoom = ''; }); } // capture : liste + assistant à l'étape 2
      await pj.click('[data-a="suite"]');
        ok(/3 Ajouter au jeu/.test(await txt('[data-assist] ol.etapes li.cur')) && await pj.$$eval('[data-assist] button.go', b => b.length) === 1,
        'assistant : étape 3 : un seul bouton principal « Ajouter au jeu »');
      await pj.click('[data-a="ajouter"]'); await pj.waitForFunction(() => window.ED.cree, null, { timeout: 30000 });
      const nw = 'grand-huit-d-essai', JS = path.join(LA, nw + '.js'); await pj.waitForSelector(row(nw));
      let en = regF().find(e => e.id === nw), sjs = fs.existsSync(JS) ? fs.readFileSync(JS, 'utf8') : '';
      ok(en && en.nom === 'Grand Huit d\'Essai' && en.rel === 9001 && regF()[regF().length - 1].id === nw && /Dans le jeu/.test(await txt(row(nw))) &&
        /est dans le jeu/.test(await txt('[data-assist]')),
        'assistant : ajoutée en dernier au menu, nom = nom OSM, carte « Dans le jeu »');
      ok(/const SITE=/.test(sjs) && /"kind": "steel"/.test(sjs) && /OSM\.paths\.queue/.test(sjs) && /OSM\.polys\.station/.test(sjs) && /ESTIMÉ/.test(sjs) &&
        fs.existsSync(path.join(LA, nw + '.fiche.json')) && !fs.existsSync(path.join(TMP, 'tools', 'specs', nw + '.json')) &&
        fs.existsSync(path.join(LA, nw + '.data.js')),
        'assistant : configuration ' + nw + '.js générée (type choisi, file et gare relues dans OSM, défauts signalés ESTIMÉ), fiche ' + nw + '.fiche.json (dossier du lieu, plus tools/specs/) et données écrites');
      const jl = await browser.newPage({ viewport: { width: 900, height: 600 } }), je = []; jl.on('pageerror', e => je.push(String(e.message || e)));
      await jl.goto('file://' + TMP + '/jeu.html?type=parc&lieu=asterix&el=' + nw + '&mode=sandbox' + MOTJ);
      let jok = false; try { await jl.waitForFunction(() => window.G && typeof act === 'function' && typeof render === 'function' && OSM.cps.length > 30, null,
        { timeout: 30000 }); await sleep(1500); jok = true; } catch (e) { }
      ok(jok && !je.length && await jl.evaluate(() => SITE.kind === 'steel' && trains.length === 1),
        'assistant : jeu.html?…&el=' + nw + ' se charge sans erreur de page (un train, type acier)' + (je.length ? ' : ' + je.slice(0, 2).join(' | ') : ''));
        await jl.close();
      const AF = () => JSON.parse(fs.readFileSync(path.join(LA, 'alertes.json'), 'utf8'));
      ok(AF()[nw] && AF()[nw].liste.some(a => a.cle.startsWith('ele:')) && /OSM : rien à corriger|info/.test(await txt(row(nw) + ' .al')),
        'jeu : alertes de l\'attraction mémorisées dans le lieu, résumé sur sa carte');
      // alertes d'une carte : Ignorer (motif choisi) écrit dans alertes.json, Ne plus ignorer
      await pj.click('[data-a="fermer"]'); await pj.click(row(nw) + ' [data-act="al"]'); await pj.waitForSelector(row(nw) + ' .alerte [data-ign]');
      await pj.click(row(nw) + ' .alerte [data-ign]'); await pj.click(row(nw) + ' .alerte [data-motif="Voulu ainsi"]'); await idle();
      const k1 = Object.keys(AF()[nw].ignorees || {})[0];
      ok(k1 && AF()[nw].ignorees[k1] === 'Voulu ainsi' && /Ignorée \(Voulu ainsi\)/.test(await txt(row(nw))),
        'jeu : carte : alerte ignorée avec son motif, mémorisée dans le lieu');
      await pj.click(row(nw) + ' .alerte [data-ret]'); await idle(); ok(!AF()[nw].ignorees, 'jeu : carte : « Ne plus ignorer »');
      await pj.click('[data-new="parc/asterix"]'); await pj.waitForSelector('[data-site="9001"]');
      ok(await et(9001) === 'pris' && /Déjà dans le jeu/.test(await ts(9001)) && !(await pj.$('[data-site="9001"] [data-rel]')), 'assistant : attraction ajoutée : « Déjà dans le jeu », plus proposée'); await pj.click('[data-a="fermer"]');
      // attraction défectueuse par identifiant : bloquante (pas de lift), Ignorer / Ne plus ignorer, Vérifier à nouveau après correction dans OSM
      await pj.click('[data-new="parc/asterix"]'); await pj.fill('#aQ', '9003'); await pj.click('[data-a="chercher"]');
        await pj.waitForSelector('#aAp', { timeout: 30000 });
      await pj.waitForFunction(() => window.ED.ficheView && /defectueux/.test(window.ED.ficheView.view.file || ''), null, { timeout: 30000 });
      const A3 = await ed(pj, 'ED.assistR'), bq = A3.al.find(a => a.grav === 'bloq');
      ok(bq && /lift/.test(bq.cle) && A3.al.some(a => a.cle.startsWith('oneway:') && a.grav === 'corr' && a.objet.type === 'way') &&
        /Bloquante/.test(await txt('[data-assist]')),
        'assistant : attraction défectueuse : « Bloquante » (aucun lift), « À corriger » (file sans sens unique, objet way)');
      await pj.click('[data-assist] button.type[data-akind="steel"]'); await sleep(300);
      ok(await pj.isDisabled('[data-a="suite"]') && /bloquante/.test(await txt('[data-assist]')),
        'assistant : « Continuer » bloqué par l\'alerte bloquante, raison affichée');
      const bsel = '[data-assist] .alerte[data-cle="' + bq.cle + '"]';
      await pj.click(bsel + ' [data-ign]'); await pj.click(bsel + ' [data-motif="À corriger plus tard"]');
        await pj.waitForFunction(() => !document.querySelector('[data-a="suite"]').disabled, null, { timeout: 30000 });
      ok(/Ignorée/.test(await txt(bsel)), 'assistant : bloquante ignorée explicitement : « Continuer » possible');
      await pj.click(bsel + ' [data-ret]'); await sleep(200); ok(await pj.isDisabled('[data-a="suite"]'), 'assistant : « Ne plus ignorer » : de nouveau bloqué');
      ATT[9003].E.find(e => e.type === 'way' && e.id === 9003011).tags['roller_coaster:track'] = 'lift_hill'; // corrigé dans OSM
      await ed(pj, 'ED.assistR=null'); await pj.click('[data-assist] [data-act="verif"]'); await pj.waitForFunction(() => window.ED.assistR, null, { timeout: 30000 });
      ok(!(await ed(pj, 'ED.assistR')).al.some(a => a.grav === 'bloq'), 'assistant : « Vérifier à nouveau » relit OSM : l\'alerte bloquante a disparu');
      await pj.click('[data-a="fermer"]');
      // « Terminer l'ajout » : données et fiche importées sans configuration (cas d'une importation d'avant cet écran), type lu dans OSM (material=wood)
      fs.copyFileSync(path.join(LA, nw + '.data.js'), path.join(LA, 'vol.data.js')); fs.mkdirSync(path.join(TMP, 'tools', 'specs'), { recursive: true });
        fs.writeFileSync(path.join(TMP, 'tools', 'specs', 'vol.json'),
        JSON.stringify(Object.assign(JSON.parse(fs.readFileSync(path.join(LA, nw + '.fiche.json'), 'utf8')), { site_rel: 9002, site_name: 'Vol d\'Essai' })));
      await pj.reload(); await pj.waitForSelector(row('vol'));
      ok(/À terminer/.test(await txt(row('vol'))) && await pj.$(row('vol') + ' [data-act="fin"]'),
        'jeu : attraction importée sans configuration : « À terminer », bouton « Terminer l\'ajout »');
      await pj.click(row('vol') + ' [data-act="fin"]'); await pj.waitForSelector(row('vol') + ' [data-tgo]:not([disabled])', { timeout: 20000 });
      ok(/Type lu dans OSM : Bois \(material=wood/.test(await txt(row('vol'))), 'jeu : Terminer l\'ajout : type lu dans OSM (material=wood des tronçons)');
      await pj.click(row('vol') + ' [data-tgo]'); await pj.waitForFunction(() => window.ED.termine, null, { timeout: 30000 });
        await pj.waitForSelector(row('vol') + '.c-jeu');
      en = regF().find(e => e.id === 'vol');
      ok(en && en.nom === 'Vol d\'Essai' && en.rel === 9002 && /"kind": "wood"/.test(fs.readFileSync(path.join(LA, 'vol.js'), 'utf8')) &&
        /Dans le jeu/.test(await txt(row('vol'))),
        'jeu : « Terminer l\'ajout » : configuration générée (bois), ajoutée au menu (fiche de l\'ancien emplacement tools/specs/vol.json migrée), « Dans le jeu »');
      ok(fs.readFileSync(path.join(LA, 'vol.fiche.json'), 'utf8') === fs.readFileSync(path.join(TMP, 'tools', 'specs', 'vol.json'), 'utf8'),
        'jeu : fiche tools/specs/vol.json migrée octet pour octet dans lieux/parc/asterix/vol.fiche.json');
      // attraction créée en bois : aucune passerelle de service (ni zone, ni tour, ni rail mobile), quel que soit SITE.catwalks (branche bois-sans-passerelle)
      const jw = await browser.newPage({ viewport: { width: 900, height: 600 } }), jwe = []; jw.on('pageerror', e => jwe.push(String(e.message || e)));
      await jw.goto('file://' + TMP + '/jeu.html?type=parc&lieu=asterix&el=vol&mode=sandbox' + MOTJ);
      let cw = null; try { await jw.waitForFunction(() => window.G && typeof CATW === 'object' && OSM.cps.length > 30, null, { timeout: 30000 });
        cw = await jw.evaluate(() => ({ bois: WOODY, n: CATW.walks.length + CATW.towers.length + CATW.yard.length })); } catch (e) { }
      ok(cw && cw.bois && cw.n === 0 && !jwe.length,
        'jeu : attraction créée en bois : aucune passerelle de service (' + JSON.stringify(cw) + (jwe.length ? ' ; ' + jwe[0] : '') + ')'); await jw.close();
      // nouveau lieu : parc lu dans OSM (way) : entrée du catalogue (nom, registre vide) et lieu.js (emprise)
      await pj.click('#nlDet summary'); await pj.fill('#nlRef', 'way/9500'); await pj.click('#nlFind');
        await pj.waitForFunction(() => document.getElementById('nlNom') && document.getElementById('nlNom').value === 'Parc d\'Essai', null, { timeout: 10000 });
      ok(await pj.inputValue('#nlId') === 'parc-d-essai' && /Emprise : 20\./.test(await txt('#nlBox')),
        'jeu : nouveau lieu : nom et emprise lus dans OSM (way du parc), identifiant proposé');
      await pj.click('#nlGo'); await pj.waitForSelector('[data-new="parc/parc-d-essai"]', { timeout: 10000 });
      const LP = S.parseLieu(fs.readFileSync(path.join(TMP, 'lieux', 'parc', 'parc-d-essai', 'lieu.js'), 'utf8')), CP = catF().lieux.find(l => l.id === 'parc-d-essai');
      ok(CP && CP.nom === 'Parc d\'Essai' && Array.isArray(CP.elements) && !CP.elements.length && LP.bbox.length === 4 && LP.bbox[0] < lon0 && LP.bbox[2] > lon0 &&
        !('nom' in LP), 'jeu : lieu ajouté au catalogue (nom, registre vide) et lieux/parc/parc-d-essai/lieu.js créé (emprise)');
      ok(await st('/api/lieu-nouveau', { type: 'parc', id: 'parc-d-essai', nom: 'x' }) === 409 &&
        await st('/api/lieu-nouveau', { type: 'zzz', id: 'b', nom: 'x' }) === 422, 'jeu : lieu existant ou type inconnu refusés');
      await pj.close();
      // écran de choix modèle (tools/jeu/choix.js) sur ce catalogue : deux lieux -> choisir un lieu, puis ses attractions dans l'ordre du registre
      cp(path.join(LIB, 'tools', 'jeu', 'choix.js'), path.join(TMP, 'choix.js'));
      fs.writeFileSync(path.join(TMP, 'choix-essai.html'),
        '<!doctype html><meta charset="utf-8"><h2 id="t"></h2><div id="b"></div><script src="lieux/index.js"></script><script src="choix.js"></script><script>window.CH=choixJeu({boite:document.getElementById("b"),titre:document.getElementById("t"),mode:()=>"sandbox"});CH.dessiner();</script>');
      const pc = await browser.newPage(); pc.on('pageerror', e => errors.push('choix: ' + String(e.message || e))); await pc.goto(BASE + '/choix-essai.html');
      const t1 = await pc.textContent('#t'), l1 = await pc.$$eval('#b a', a => a.map(x => x.textContent));
      await pc.click('#b a:first-child'); const tt2 = await pc.textContent('#t'), l2 = await pc.$$eval('#b a', a => a.map(x => x.getAttribute('href')));
      ok(t1 === 'Choisir un lieu' && l1.length === 2 && /Lieu d'essai/.test(l1[0]) && tt2 === 'Lieu d\'essai' &&
        l2.join() === [id, nw, 'vol'].map(e => 'jeu.html?type=parc&lieu=asterix&el=' + e + '&mode=sandbox').join()
        && await pc.evaluate(() => CH.retour() && document.getElementById('t').textContent === 'Choisir un lieu'),
          'jeu : écran de choix modèle : lieux du catalogue, puis attractions dans l\'ordre du registre, retour au choix du lieu');
      ok(await pc.evaluate(() => { while (LIEUX.length > 1) LIEUX.pop(); CH.dessiner(); const u = document.querySelectorAll('#b a').length === 1 && document.getElementById('t').textContent === 'Choisir un lieu'; return u && CH.choisir('parc', 'asterix') && !CH.choisir('parc', 'inconnu') && CH.lieu() === null; }),
        'jeu : écran de choix : un seul lieu = quand même listé ; lieu inconnu = liste des lieux');
      await pc.close();
    } finally { await arreter(si); fk.close(); fs.rmSync(TMP, { recursive: true, force: true }); }
    ok(!errors.length, 'jeu : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    console.log(id + ' (écran Jeu) :\n  ' + out.join('\n  '));
  }
  // ── décors images (GAME.decors, propriétaire 03/12) : fichier SVG simulé choisi, copié dans img/decors/ du dépôt de jeu, posé au clic, glissé, redimensionné (proportions),
  //    tourné, hauteur choisie (ombre), fichiers refusés, validation du serveur, sauvegarde ; jeu.html (file://) : image chargée par Image(), dessinée, ombre calculée. Tout est rendu à la fin.
  return fail;
};
