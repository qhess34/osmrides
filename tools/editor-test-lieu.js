'use strict';
/* Bloc « lieu » de tools/editor-test.js (osmrides#74, #57 point 1 : page dédiée du lieu) : node tools/editor-test.js --seulement=lieu (un seul éditeur à la fois, port 8791).
   Dépôt de jeu JETABLE (copie de jeu.html, zeus et goudurix du dépôt de jeu, fiches d'import, catalogue de données, lieu.js avec emprise) : le vrai dépôt n'est pas touché.
   Écran « Jeu » : clic sur le nom du lieu = sa page (onglets) ; horaire changé ; « Reprendre dans le lieu » (le jeu ne change pas) ; poste posé au clic, glissé, renommé (nom proposé puis libre),
   supprimé ; Origine ; objectif commun ; le jeu de deux attractions lit les postes et l'objectif du lieu ; une attraction qui a son propre objectif (GAME.site.goal) garde le sien.
   CAPTURE=<fichier.jpg> : petite capture de la page du lieu (onglet « Postes de maintenance »). */
module.exports = async function lieu(T) {
  const { browser, ROOT, LIB, BASE, lancer, ed, sleep } = T, fs = require('fs'), path = require('path'), S = require(path.join(LIB, 'editor/schema.js'));
  const out = [], errors = []; let fail = 0; const ok = (c, m, info) => { out.push((c ? '' : 'FAIL ') + m + (!c && info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); if (!c) fail++; };
  const SRC = path.join(ROOT, 'lieux', 'parc', 'asterix'), ELS = ['zeus', 'goudurix'];
  const fiche = e => [path.join(SRC, e + '.fiche.json'), path.join(ROOT, 'tools', 'specs', e + '.json')].find(f => fs.existsSync(f)); // ancien emplacement tant que le dépôt de jeu n'est pas migré
  if (!ELS.every(e => fs.existsSync(path.join(SRC, e + '.js')) && fiche(e))) return 0;
  const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jeu-lieu-')), LA = path.join(TMP, 'lieux', 'parc', 'asterix'), cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
  cp(path.join(ROOT, 'jeu.html'), path.join(TMP, 'jeu.html'));
  for (const e of ELS) { for (const x of ['.js', '.data.js']) cp(path.join(SRC, e + x), path.join(LA, e + x)); cp(fiche(e), path.join(LA, e + '.fiche.json')); }
  fs.writeFileSync(path.join(TMP, 'lieux', 'index.js'), S.textCat({ types: [{ id: 'parc', nom: 'Parcs d\'attractions' }], lieux: [{ type: 'parc', id: 'asterix', nom: 'Lieu d\'essai', elements: ELS.map(e => ({ id: e, nom: e.toUpperCase() })) }] }));
  fs.writeFileSync(path.join(LA, 'goudurix.game.js'), S.text({ site: { goal: 550 } })); // attraction avec son propre objectif (réglé dans l'éditeur)
  const ORI = Object.fromEntries(ELS.map(e => [e, JSON.parse(fs.readFileSync(path.join(LA, e + '.fiche.json'), 'utf8')).origin]));
  const la = ELS.map(e => ORI[e][0]), lo = ELS.map(e => ORI[e][1]);
  fs.writeFileSync(path.join(LA, 'lieu.js'), S.textLieu({ bbox: [Math.min(...lo) - .004, Math.min(...la) - .0025, Math.max(...lo) + .004, Math.max(...la) + .0025], hours: { open: '10:00', close: '19:00' } }));
  const lieuF = () => S.parseLieu(fs.readFileSync(path.join(LA, 'lieu.js'), 'utf8'));
  const loc = (e, pos) => { const o = ORI[e], kx = 111320 * Math.cos(o[0] * Math.PI / 180); return [(pos[0] - o[1]) * kx, -(pos[1] - o[0]) * 111320]; }; // poste du lieu dans le repère de l'attraction
  const MOTJ = '&moteur=' + path.relative(TMP, path.join(LIB, 'engine')) + '/', si = lancer({ T2Z_ROOT: TMP });
  const jeu = async e => { const p = await browser.newPage({ viewport: { width: 900, height: 650 } }); p.on('pageerror', x => errors.push(e + ': ' + String(x.message || x)));
    await p.goto('file://' + TMP + '/jeu.html?type=parc&lieu=asterix&el=' + e + '&mode=sandbox' + MOTJ); await p.waitForFunction(() => window.G && typeof act === 'function' && typeof SITE_LIEU === 'object', null, { timeout: 30000 });
    const r = await p.evaluate(() => ({ goal: SITE.goal, J: SITE.jobsites, B: SITE_BASE.jobsites, gB: SITE_BASE.goal })); await p.close(); return r; };
  try {
    await si.pret;
    const pj = await browser.newPage({ viewport: { width: 1100, height: 900 } }); pj.on('pageerror', e => errors.push('éditeur: ' + String(e.message || e)));
    const idle = () => sleep(450), pg = () => ed(pj, 'ED.jeu.page()'), onglet = async t => { await pj.click(`[data-ltab="${t}"]`); await sleep(150); };
    await pj.goto(BASE + '/editor/'); await pj.waitForSelector('[data-page="parc/asterix"]', { timeout: 20000 });
    ok(!(await pj.$('[data-h]')) && /Page du lieu/.test(await pj.textContent('section.lieu')), 'liste des lieux : horaires plus sur l\'écran « Jeu », résumé et bouton « Page du lieu »');
    // 1) clic sur le nom du lieu : sa page, à onglets, attractions listées
    await pj.click('h2 [data-page="parc/asterix"]'); await sleep(200);
    const tabs = await pj.$$eval('[data-ltab]', a => a.map(b => b.textContent));
    ok((await pg()).page === 'parc/asterix' && tabs.join() === 'Attractions,Horaires,Postes de maintenance,Objectifs communs' && (await pj.$$('section.lpage .carte')).length === 2 && !(await pj.$('#nlDet')),
      'page du lieu ouverte au clic sur son nom : onglets ' + tabs.join(', ') + ', ses deux attractions');
    // 2) horaires : choix écrit dans lieu.js
    await onglet('hor'); await pj.selectOption('section.lpage [data-h="close"]', '20:00'); await idle();
    ok(lieuF().hours.close === '20:00' && (await pg()).tab === 'hor' && /Enregistré/.test(await pj.textContent('section.lpage')), 'horaire changé sur la page du lieu, écrit dans lieu.js, page gardée');
    // 3) postes : « Reprendre dans le lieu » (mêmes places : le jeu ne change pas)
    await onglet('postes');
    ok(await pj.isVisible('[data-pcarte]') && !(await pj.$('input[type=number]')) && await pj.isEnabled('[data-prep]') && !(await pj.isEnabled('[data-prev]')), 'onglet « Postes de maintenance » : carte de situation, aucune valeur à saisir, « Reprendre dans le lieu » proposé');
    await pj.click('[data-prep]'); await idle();
    let L = lieuF(); const nRep = (L.postes || []).length, J0 = {};
    for (const e of ELS) J0[e] = await jeu(e);
    const meme = e => Object.keys(J0[e].B).every(j => Math.hypot(J0[e].J[j][0] - J0[e].B[j][0], J0[e].J[j][1] - J0[e].B[j][1]) < .05);
    ok(nRep >= 4 && L.origines && ELS.every(e => L.origines[e]) && ELS.every(meme) && !(await pj.isEnabled('[data-prep]')), `« Reprendre dans le lieu » : ${nRep} postes repris (origines des attractions écrites), le jeu des deux attractions garde ses postes à la même place`);
    if (process.env.CAPTURE) { const s = await pj.$('section.lpage'); await s.screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 60 }); }
    // Origine : tous les postes du lieu retirés (confirmation)
    await pj.click('[data-prev]'); await pj.click('#askOui'); await idle(); L = lieuF();
    ok(!L.postes && !L.origines, 'Origine : postes du lieu retirés (et origines)');
    // 4) poste posé au clic (nom proposé), glissé, renommé (proposé puis libre)
    const C = await ed(pj, 'ED.jeu.cadre("parc/asterix")'), box = await pj.$eval('[data-pcarte]', c => { const r = c.getBoundingClientRect(); return [r.left, r.top, r.width / c.width]; });
    const scr = q => [box[0] + q[0] * box[2], box[1] + q[1] * box[2]], ecran = pos => pj.evaluate(([p]) => window.ED.jeu.cadre('parc/asterix').ecran(p), [pos]);
    const z = ORI.zeus, a0 = scr(await ecran([z[1], z[0]])), a = [a0[0] + 30, a0[1] - 20];
    await pj.click('[data-ppose]'); await sleep(100); await pj.mouse.click(a[0], a[1]); await idle(); L = lieuF();
    ok(C && L.postes && L.postes.length === 1 && L.postes[0].nom === 'Atelier' && (await pg()).pSel === 0 && await pj.isVisible('[data-pfen]'), 'poste posé au clic sur la carte (nom proposé « Atelier »), sa fenêtre ouverte', L.postes);
    const p1 = L.postes[0].pos, b = [a[0] - 60, a[1] + 40];
    await pj.mouse.move(a[0], a[1]); await pj.mouse.down(); for (let k = 1; k <= 6; k++) await pj.mouse.move(a[0] + (b[0] - a[0]) * k / 6, a[1] + (b[1] - a[1]) * k / 6); await pj.mouse.up(); await idle(); L = lieuF();
    ok(L.postes.length === 1 && L.postes[0].pos[0] < p1[0] && L.postes[0].pos[1] < p1[1], 'poste glissé sur la carte (vers le sud-ouest), écrit au lâcher', [p1, L.postes[0].pos]);
    await pj.selectOption('[data-pnom]', 'Local technique'); await idle();
    ok(lieuF().postes[0].nom === 'Local technique', 'nom choisi dans la liste proposée');
    await pj.selectOption('[data-pnom]', ''); await pj.fill('[data-plibre]', 'Hangar nord'); await pj.press('[data-plibre]', 'Enter'); await idle(); L = lieuF();
    ok(L.postes[0].nom === 'Hangar nord', 'nom libre');
    // 5) objectif commun : curseur, écrit dans lieu.js
    await onglet('obj');
    await pj.evaluate(() => { const r = document.querySelector('[data-obj]'); r.value = 800; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }); await idle(); L = lieuF();
    ok(JSON.stringify(L.objectifs) === JSON.stringify([{ pour: 'attraction', type: 'passagers', valeur: 800 }]) && await pj.isEnabled('[data-orev]'), 'objectif commun réglé au curseur (800), écrit dans lieu.js avec son type');
    // 5 bis) étape 6 : type de lieu (rôle) et objectifs du lieu, en WYSIWYG (listes et curseurs, aucune valeur à saisir)
    const chp = () => pj.$$eval('section.lpage input', a => a.filter(i => i.type !== 'range').length), curs = (t, v) => pj.evaluate(([t, v]) => { const r = document.querySelector('[data-lobj="' + t + '"]'); r.value = v; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }, [t, v]);
    ok(await chp() === 0 && await pj.isVisible('[data-role]') && /Non précisé/.test(await pj.textContent('[data-role]')) && /comporte comme avant/.test(await pj.textContent('section.lpage')), 'objectifs du lieu : aucun champ à saisir (listes et curseurs), type de lieu « Non précisé » au départ');
    await pj.selectOption('[data-role]', 'parc'); await idle(); L = lieuF();
    ok(L.role === 'parc' && /Chef de parc/.test(await pj.textContent('section.lpage')) && !/Chef de station/.test(await pj.textContent('section.lpage')), 'type de lieu « Parc d\'attractions » choisi : rôle « Chef de parc » annoncé, écrit dans lieu.js');
    ok(await pj.$$eval('[data-ladd] option', a => a.map(o => o.value).join()) === 'passagers,debit,abandons,satisfaction,securite,argent', 'liste des types d\'objectifs du parc proposée (choix, pas de saisie libre)');
    await pj.click('[data-laddgo]'); await idle(); L = lieuF();
    ok(JSON.stringify(L.objectifs) === JSON.stringify([{ pour: 'attraction', type: 'passagers', valeur: 800 }, { pour: 'lieu', type: 'passagers', valeur: 500 }]), 'objectif du lieu ajouté (passagers, cible de départ 500) sans toucher à l\'objectif commun des attractions (800)', L.objectifs);
    ok(!(await pj.$$eval('[data-ladd] option', a => a.map(o => o.value))).includes('passagers') && await chp() === 0, 'le type déjà choisi n\'est plus proposé ; toujours aucun champ à saisir');
    await curs('passagers', 1200); await idle(); L = lieuF();
    ok(L.objectifs.find(q => q.pour === 'lieu' && q.type === 'passagers').valeur === 1200 && /1\s?200/.test(await pj.textContent('[data-lov="passagers"]')), 'cible réglée au curseur (1 200), écrite dans lieu.js');
    await pj.selectOption('[data-ladd]', 'argent'); await pj.click('[data-laddgo]'); await idle();
    await pj.selectOption('[data-role]', 'station'); await idle(); L = lieuF();
    ok(L.role === 'parc' && /Refusé/.test(await pj.textContent('section.lpage')) && /Chef de parc/.test(await pj.textContent('section.lpage')), 'type de lieu refusé tant qu\'un objectif n\'est pas permis par son rôle (argent hors du chef de station) : rien d\'écrit', L.role);
    await pj.click('[data-ldel="argent"]'); await idle(); await pj.selectOption('[data-role]', 'station'); await idle(); L = lieuF();
    ok(L.role === 'station' && /Chef de station/.test(await pj.textContent('section.lpage')) && /vitesse des remontées/.test(await pj.textContent('section.lpage')) && L.objectifs.length === 2 && !(await pj.$$eval('[data-ladd] option', a => a.map(o => o.value))).includes('argent'), 'domaine skiable : « Chef de station » (règle aussi la vitesse des remontées), types du rôle seulement', L);
    await pj.selectOption('[data-role]', 'parc'); await idle(); await pj.selectOption('[data-ladd]', 'securite'); await pj.click('[data-laddgo]'); await idle(); L = lieuF();
    ok(L.objectifs.some(q => q.pour === 'lieu' && q.type === 'securite' && q.valeur === 0), 'objectif de sécurité (au plus 0 panne en même temps) ajouté, cible 0 au curseur');
    // Origine de l'objectif commun des attractions : ne retire pas les objectifs du lieu
    await pj.click('[data-orev]'); await idle(); L = lieuF();
    ok(!L.objectifs.some(q => q.pour === 'attraction') && L.objectifs.filter(q => q.pour === 'lieu').length === 2, 'Origine de l\'objectif commun des attractions : les objectifs du lieu sont gardés');
    await pj.evaluate(() => { const r = document.querySelector('[data-obj]'); r.value = 800; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }); await idle();
    const mr = Object.assign({}, S.validateLieu({ role: 'parc', objectifs: [{ pour: 'lieu', type: 'vol', valeur: 3 }] }));
    ok(mr.errors.length === 1 && /type/.test(mr.errors[0]) && S.validateLieu({ role: 'station', objectifs: [{ pour: 'lieu', type: 'argent', valeur: 500 }] }).errors.length === 1 && S.validateLieu({ objectifs: [{ pour: 'lieu', type: 'debit', valeur: 5 }] }).errors.length === 1, 'validation : type inconnu, type hors du rôle et cible hors bornes refusés');
    // 6) le jeu de deux attractions lit les postes et l'objectif du lieu ; l'attraction qui a son objectif le garde
    const Jz = await jeu('zeus'), Jg = await jeu('goudurix'), qz = loc('zeus', L.postes[0].pos), qg = loc('goudurix', L.postes[0].pos), tous = (r, q) => Object.values(r.J).every(v => Math.hypot(v[0] - q[0], v[1] - q[1]) < .05);
    ok(tous(Jz, qz) && tous(Jg, qg) && Math.hypot(qz[0] - qg[0], qz[1] - qg[1]) > 10, 'le jeu des deux attractions place tous ses travaux au poste du lieu (chacune dans son repère)', [Jz.J, qz, Jg.J, qg]);
    ok(Jz.goal === 800 && Jz.gB !== 800, 'objectif commun appliqué à l\'attraction sans objectif propre (' + Jz.gB + ' -> ' + Jz.goal + ')');
    ok(Jg.goal === 550, 'attraction avec son propre objectif : garde le sien (550)', Jg.goal);
    // objectifs du lieu retirés (curseur et boutons), type de lieu remis à « Non précisé » : lieu.js revient à sans rôle
    await onglet('obj');
    for (const t of ['passagers', 'securite']) { await pj.click('[data-ldel="' + t + '"]'); await idle(); }
    await pj.selectOption('[data-role]', ''); await idle(); L = lieuF();
    ok(!L.role && JSON.stringify(L.objectifs) === JSON.stringify([{ pour: 'attraction', type: 'passagers', valeur: 800 }]), 'objectifs du lieu retirés, type de lieu retiré : lieu.js sans rôle, objectif commun gardé', L);
    // 7) suppression du poste ; Origine de l'objectif
    await onglet('postes'); await pj.click('[data-psel="0"]'); await sleep(150); await pj.click('[data-pdel]'); await idle(); L = lieuF();
    ok(!L.postes && !L.origines, 'poste supprimé (lieu sans poste : chaque attraction revient à ses propres postes)');
    await onglet('obj'); await pj.click('[data-orev]'); await idle(); L = lieuF();
    ok(!L.objectifs && L.hours.close === '20:00', 'Origine de l\'objectif commun : retiré, horaires gardés');
    const txt = await pj.evaluate(() => { const c = document.querySelector('section.lpage').cloneNode(true); c.querySelectorAll('details').forEach(d => d.remove()); return c.textContent; });
    ok(!/\.js\b|SITE|jobsites|goal\b|lieu\.js/.test(txt), 'aucun nom de fichier ni mot technique sur la page du lieu');
    await pj.click('[data-retour]'); await sleep(150);
    ok(!(await pg()).page && await pj.isVisible('#nlDet'), '« Tous les lieux » : retour à la liste');
    await pj.close();
  } catch (e) { ok(false, 'lieu : exception ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' ')); }
  finally { si.kill(); await new Promise(r => si.exitCode !== null ? r() : si.once('exit', r)); fs.rmSync(TMP, { recursive: true, force: true }); }
  if (errors.length) ok(false, 'lieu : erreurs de page ' + errors.slice(0, 3).join(' | '));
  console.log(out.join('\n')); return fail;
};
