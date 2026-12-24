'use strict';
/* Bloc « bateaux » de tools/editor-test.js (propriétaire 23/12 : refaire un parcours de bûches dans l'éditeur, sans code) : node tools/editor-test.js --seulement=bateaux
   Une attraction aquatique du jeu est recréée à neuf (configuration générée, aucun réglage) dans un dossier temporaire, puis réglée dans le panneau « Bateaux » : nombre,
   type de bateau (menhir, bouée), places par rangs, vitesse d'un lift. Rien n'est écrit dans le dépôt de jeu. */
module.exports = async function bateaux(T) {
  const { browser, ROOT, BASE, lancer, ed, sleep } = T, fs = require('fs'), path = require('path'), os = require('os'), S = require('../editor/schema.js'), IMP = require('../editor/import-osm.js'), CR = require('../editor/creation.js');
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
  const el = 'menhir-express', D = path.join('lieux', 'parc', 'asterix'), src = path.join(ROOT, D); if (!fs.existsSync(path.join(src, el + '.data.js'))) return 0;
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bateaux-')); fs.mkdirSync(path.join(TMP, D), { recursive: true });
  for (const f of ['jeu.html', 'lieux/index.js', path.join(D, el + '.data.js'), path.join(D, el + '.fiche.json')]) fs.copyFileSync(path.join(ROOT, f), path.join(TMP, f));
  const spec = JSON.parse(fs.readFileSync(path.join(src, el + '.fiche.json'), 'utf8'));
  fs.writeFileSync(path.join(TMP, D, el + '.js'), CR.configTexte({ el, nom: spec.site_name, kind: 'buche', data: IMP.parseData(fs.readFileSync(path.join(src, el + '.data.js'), 'utf8')), spec, date: '2000-01-01' }).text);
  const si = lancer({ T2Z_ROOT: TMP });
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    const pret = () => p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await pret(); await sleep(500);
    const regle = async (sel, v) => { await p.waitForSelector(sel, { state: 'attached' }); await p.evaluate(([s, v]) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('change')); }, [sel, String(v)]); await sleep(300); await pret(); await sleep(300); };
    ok(await ed(p, "ED.E('EAU.seats===4&&!RANGS&&!EAU.look')"), 'création : 4 places réparties, barque en bois');
    await regle('[data-eau="boats"]', 30); await regle('#eauType', 'menhir'); await regle('#eauV0', 1.2);
    const w = ((await ed(p, 'ED.draft().site')) || {}).water;
    ok(JSON.stringify(w && [w.boats, w.boat, w.beltSpeeds]) === '[30,{"shape":"buche","look":"menhir","len":4,"width":1.3,"seats":5,"rows":[3,2]},{"0":1.2}]', 'réglages écrits : ' + JSON.stringify(w));
    const e = await ed(p, "ED.E('({n:bateaux.length,seats:EAU.seats,len:EAU.len,look:EAU.look,sep:RANGS&&RANGS.sep.length,v:VL0[0]})')");
    ok(JSON.stringify(e) === '{"n":30,"seats":5,"len":4,"look":"menhir","sep":1,"v":1.2}', 'appliqués dans le jeu : ' + JSON.stringify(e));
    const v = S.validate(await ed(p, 'ED.draft()')); ok(!v.errors.length, 'schéma valide ' + v.errors.join(' | '));
    ok(await p.evaluate(() => document.getElementById('eauType').value + document.getElementById('eauRangs').value) === 'menhir3+2', 'panneau : choix affichés');
    // local de maintenance (propriétaire 24/12) : ajouté, calé sur le bâtiment OSM voisin, glissé sur la carte, coupure du tapis qui suit, supprimé
    const clic = async id => { await p.evaluate(i => document.getElementById(i).click(), id); await sleep(300); await pret(); await sleep(300); }, atl = () => ed(p, "((ED.draft().site||{}).water||{}).atelier");
    await clic('atAdd'); const a0 = await atl(), k0 = await ed(p, "ED.E('ATL&&aval(STATION.s0,ATL.coupe)')"); ok(a0 && k0 > 0, 'local ajouté le long de la gare, tapis coupé en deux : ' + JSON.stringify([a0, k0]));
    await regle('[data-at="places"]', 8); ok(await ed(p, "ED.E('ATL.places===8')"), 'places sur les étagères');
    { const q = await ed(p, "ED.E('(()=>{const r=cv.getBoundingClientRect();cam.g=null;cam.follow=-1;cam.key=\"\";cam.x=ATL.x;cam.z=ATL.z;cam.s=16;return [r.left+VW/2,r.top+VH/2];})()')"), b = await p.locator('iframe').first().boundingBox(); await sleep(200);
      const x = b.x + q[0], y = b.y + q[1]; await p.mouse.move(x + 6, y + 10); await p.mouse.down(); await p.mouse.move(x + 26, y + 11, { steps: 4 }); await p.mouse.move(x + 38, y + 10, { steps: 4 }); await p.mouse.up(); await sleep(400); await pret(); await sleep(300);
      const a1 = await atl(), k1 = await ed(p, "ED.E('ATL&&aval(STATION.s0,ATL.coupe)')"); ok(a1 && Math.abs(a1.x - a0.x - 2) < .5 && Math.abs(k1 - k0) > .8, 'local glissé de 2 m : la coupure suit ' + JSON.stringify([a1, k1])); }
    { const v = S.validate(await ed(p, 'ED.draft()')); ok(!v.errors.length, 'schéma valide avec le local ' + v.errors.join(' | ')); }
    await clic('atSup'); ok(!(await atl()) && await ed(p, "ED.E('!ATL')"), 'local supprimé');
    await regle('#eauRangs', ''); ok(await ed(p, "ED.E('!RANGS')"), 'places de nouveau réparties');
    await regle('#eauType', 'tronc'); ok(await ed(p, "ED.E('EAU.shape===\"buche\"&&EAU.look===\"tronc\"&&EAU.seats===4&&EAU.len===3.6')"), 'type tronc d\'arbre : 4 places, dimensions du tronc');
    await regle('#eauType', 'large'); await regle('#eauGare', 'arret'); ok(await ed(p, "ED.E('EAU.cols===4&&EAU.seats===20&&EAU.arret&&!ATL&&$(\"bGate\").textContent===\"OUVRIR\"')"), 'type grande barque, gare à portillons : 20 places, 4 de front, pupitre'); ok(!S.validate(await ed(p, 'ED.draft()')).errors.length, 'schéma valide'); await regle('#eauGare', 'operateur'); ok(await ed(p, "ED.E('EAU.arret&&EAU.envoi&&$(\"bGate\").textContent===\"ENVOYER\"')") && !S.validate(await ed(p, 'ED.draft()')).errors.length, 'gare à l\'arrêt, envoi par l\'opérateur'); await regle('#eauTG', 'roues'); await regle('#eauM0', 'roues'); ok(await ed(p, "ED.E('typeGare()===\"roues\"&&LIFTS[0].belt===\"roues\"')") && !S.validate(await ed(p, 'ED.draft()')).errors.length, 'gare et lift à roues de friction'); await regle('#eauTG', 'canal'); ok(await ed(p, "ED.E('typeGare()===\"canal\"')"), 'gare de nouveau en canal'); await regle('#eauM0', 'tapis'); await regle('#eauGare', 'marche');
    await regle('#eauType', 'bouee'); ok(await ed(p, "ED.E('EAU.shape===\"bouee\"&&EAU.seats===9&&EAU.width===2.4')"), 'type bouée : 9 places, dimensions de la bouée');
    ok(!errors.length, 'aucune erreur de page ' + errors.slice(0, 3).join(' | ')); await p.close();
  } catch (e) { ok(false, 'bateaux : ' + (e && e.message || e)); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } fs.rmSync(TMP, { recursive: true, force: true }); }
  console.log(el + ' (bateaux) :\n  ' + out.join('\n  '));
  return fail;
};
