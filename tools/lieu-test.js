'use strict';
// Test ponctuel de la page du lieu (docs/ref/lieu-complet.md, étape 1) : node tools/lieu-test.js [--shot=fichier.png]
// Dépôt de jeu jetable simulé dans un dossier temporaire (aucune donnée de parc) : lieu.html et lieu.js copiés de tools/jeu/, un jeu.html minimal (squelette du banc d'essai + chargeur
// type / lieu / el comme celui d'un jeu), lieux/index.js (deux lieux), lieux/parc/test/lieu.js (bbox, origines) et deux attractions fabriquées par tools/banc/constructeur.js ; moteur = celui de CE dépôt.
// Étape 2 (état commun GL) : météo du moteur chargée dans la page, barre d'état, horloge du lieu qui avance sans attraction ouverte, heure et météo de la page adoptées par le jeu ouvert,
// dépense du jeu reportée dans GL.money, état commun gardé après la fermeture (heure qui avance, argent repris à la réouverture), sauvegarde du lieu séparée (…lieu-career) ; hors lieu,
// le moteur garde sa propre horloge.
// Vérifie : page sans erreur, 2 attractions (liste et carte), un clic ouvre UN cadre où le jeu démarre (window.G), message 'pret', Échap et bouton ferment (cadre détruit), ouverture d'une
// autre attraction, ancien cadre détruit, 5 ouvertures de suite sans cadre en trop ; le lieu sans lieu.js ni position s'affiche aussi. Playwright : trouvé seul (comme tools/banc/lib.js).
const fs = require('fs'), os = require('os'), path = require('path');
const { pw } = require('./banc/lib.js'), { ecrire } = require('./banc/constructeur.js'), { fabriquer, jeuHtml, varier } = require('./lieu-fictif.js');
const SHOT = (process.argv.find(a => a.startsWith('--shot=')) || '').slice(7);
const LIB = path.resolve(__dirname, '..'), JEU = path.join(LIB, 'tools', 'jeu'), sleep = ms => new Promise(r => setTimeout(r, ms));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lieu-')), out = [], errors = []; let fails = 0, browser;
const ok = (nom, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + nom + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };

function depot() { // le dépôt de jeu jetable
  for (const f of ['lieu.html', 'lieu.js', 'lieu-carte.js']) fs.copyFileSync(path.join(JEU, f), path.join(tmp, f));
  fs.writeFileSync(path.join(tmp, 'jeu.html'), jeuHtml());
  const d = path.join(tmp, 'lieux', 'parc', 'test'); fs.mkdirSync(d, { recursive: true });
  for (const el of ['a1', 'a2', 'b1']) { const f = ecrire(path.join(tmp, 'x-' + el), {}); fs.copyFileSync(f, path.join(el === 'b1' ? path.join(tmp, 'lieux', 'parc') : d, el + '.js')); }
  fs.mkdirSync(path.join(tmp, 'lieux', 'parc', 'autre'), { recursive: true }); fs.renameSync(path.join(tmp, 'lieux', 'parc', 'b1.js'), path.join(tmp, 'lieux', 'parc', 'autre', 'b1.js'));
  fs.writeFileSync(path.join(tmp, 'lieux', 'index.js'), `'use strict';
const TYPES=[{id:'parc',nom:'Parcs'}];
const LIEUX=[{type:'parc',id:'test',nom:'Parc d\\'essai',elements:[{id:'a1',nom:'Premier circuit'},{id:'a2',nom:'Second circuit'}]},
  {type:'parc',id:'autre',nom:'Autre lieu',elements:[{id:'b1',nom:'Circuit seul'}]}];
`);
  fs.writeFileSync(path.join(d, 'lieu.js'), `const LIEU={bbox:[2.5700,49.1300,2.5800,49.1380],origines:{a1:[49.1340,2.5730],a2:[49.1360,2.5775]}};\n`);
}

(async () => {
  try {
    depot();
    const MOT = '&moteur=' + path.relative(tmp, path.join(LIB, 'engine')).split(path.sep).join('/') + '/'; // chemin relatif ../ (comme jeu.html des parcs), non encodé
    browser = await pw.chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1000, height: 650 } });
    page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error' && !/\.(data|game)\.js/.test((m.location() || {}).url || '')) errors.push('console : ' + m.text().slice(0, 160)); });
    await page.goto('file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=test' + MOT);
    await page.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 10000 });
    ok('titre = nom du lieu, 2 attractions dans la liste', await page.textContent('#titre') === "Parc d'essai" && (await page.$$('#liste button.el')).length === 2, [await page.textContent('#titre'), (await page.$$('#liste button.el')).length]);
    ok('états en lecture seule « Dans le jeu » et lien de retour', /Dans le jeu/.test(await page.textContent('#liste')) && await page.getAttribute('#retour', 'href') === 'index.html' && /Retour au choix du lieu/.test(await page.textContent('#retour')));
    ok('2 points sur la carte, positions de lieu.js (a2 à l\'est et au nord de a1)', await page.evaluate(() => { const p = PAGE_LIEU.points; return p.length === 2 && p.every(x => x.connu) && p[1].x > p[0].x && p[1].y > p[0].y; }));
    ok('aucun moteur chargé dans la page du lieu', await page.evaluate(() => typeof G === 'undefined' && typeof act === 'undefined' && typeof SITE === 'undefined'));
    ok('cadre fermé au départ', await page.evaluate(() => document.getElementById('cadre').hidden && !document.querySelector('#cadre iframe')));
    ok('météo du moteur de CE dépôt chargée dans la page (METEO), barre d\'état sobre', await page.evaluate(() => typeof METEO === 'object' && [...document.scripts].some(s => s.src === new URL(new URLSearchParams(location.search).get('moteur') + 'noyau/meteo.js', location.href).href))
      && /^Jour 1 · 10:0\d · (Beau temps|Pluie|Orage en approche|ORAGE) · 3 000 € · Satisfaction 75 %$/.test((await page.textContent('#etat')).replace(/\u202f|\u00a0/g, ' ')), await page.textContent('#etat'));
    let t1 = await page.evaluate(() => PAGE_LIEU.GL.time); await sleep(1200);
    ok('horloge du lieu : avance sans attraction ouverte (≈ 0,5 min de jeu par seconde)', await page.evaluate(t => PAGE_LIEU.GL.time - t, t1) > .4);
    if (SHOT) await page.screenshot({ path: SHOT });
    // clic sur le point de la carte (a2), à sa position écran
    const [cx, cy] = await page.evaluate(() => PAGE_LIEU.ecran('a2')); await page.mouse.move(cx, cy); await page.mouse.click(cx, cy);
    ok('clic sur le point de la carte ouvre l\'attraction', await page.evaluate(() => PAGE_LIEU.ouverte() === 'a2'));
    await page.waitForFunction(() => document.getElementById('cadre').dataset.pret === '1', null, { timeout: 15000 });
    ok('un seul cadre, message pret reçu, jeu chargé dans le cadre (window.G)', (await page.$$('#cadre iframe')).length === 1 && await page.evaluate(() => document.getElementById('cadre').dataset.el === 'a2'));
    let fr = page.frames().find(f => /el=a2/.test(f.url()));
    await fr.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 15000 });
    ok('adresse du cadre : jeu.html?type=parc&lieu=test&el=a2&mode=career&dans=lieu', /jeu\.html\?type=parc&lieu=test&el=a2&mode=career&moteur=.*&dans=lieu$/.test(fr.url()), fr.url());
    ok('bouton « Retour au lieu » dans le jeu, ancien lien « ← » masqué', await fr.evaluate(() => !!document.getElementById('bRetourLieu') && document.querySelector('header h1 a').style.display === 'none'));
    // état commun : heure et météo de la page adoptées, dépense reportée
    await page.evaluate(() => { const w = PAGE_LIEU.GL.wx; w.type = 'rain'; w.t = 1e6; }); await sleep(700);
    const ad = await page.evaluate(() => PAGE_LIEU.GL.time), fe = await fr.evaluate(() => ({ t: G.time, wx: G.wx.type, hote: HOTE, j: document.getElementById('log').textContent }));
    ok('le jeu adopte l\'heure et la météo de la page (pluie imposée par la page, journal du jeu)', fe.hote && Math.abs(fe.t - ad) < .3 && fe.wx === 'rain' && /Averse/.test(fe.j), { ad, fe: Object.assign(fe, { j: '' }) });
    const m0 = await page.evaluate(() => PAGE_LIEU.GL.money); await fr.evaluate(() => pay(100)); await sleep(800);
    const m1 = await page.evaluate(() => ({ m: PAGE_LIEU.GL.money, c: PAGE_LIEU.GL.stats.costs })), gm = await fr.evaluate(() => G.money);
    ok('dépense de 100 € dans le jeu reportée dans GL.money (et le bilan), jeu et page d\'accord', m1.m <= m0 - 100 && m1.m > m0 - 103 && m1.c >= 100 && Math.abs(gm - m1.m) < 2, { m0, m1, gm });
    ok('plein écran : le cadre couvre la page', await page.evaluate(() => { const r = document.querySelector('#cadre iframe').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; }));
    // fermeture par le bouton du jeu
    await fr.evaluate(() => { G.open = true; }); // partie commencée : sinon rien à enregistrer
    await fr.click('#bRetourLieu'); await page.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 });
    ok('bouton « Retour au lieu » : cadre détruit, carte visible', await page.evaluate(() => document.getElementById('cadre').hidden && PAGE_LIEU.ouverte() === ''));
    ok('la partie de l\'attraction est enregistrée à la fermeture, à part (clé …lieu-career, pas celle de la partie « un élément »)', await page.evaluate(() => Object.keys(localStorage).includes('t2z.save.parc.test.a2.lieu-career') && !Object.keys(localStorage).includes('t2z.save.parc.test.a2.career')));
    t1 = await page.evaluate(() => PAGE_LIEU.GL.time); await sleep(800);
    ok('cadre fermé : état commun gardé (argent), l\'heure continue d\'avancer dans la page', await page.evaluate(([t, m]) => PAGE_LIEU.GL.time > t + .25 && Math.abs(PAGE_LIEU.GL.money - m) < 2 && PAGE_LIEU.GL.wx.type === 'rain', [t1, m1.m]));
    // ouverture par la liste, puis d'une autre attraction sans fermer : l'ancien cadre est détruit
    await page.click('#liste [data-el="a1"]'); await page.waitForFunction(() => document.getElementById('cadre').dataset.pret === '1', null, { timeout: 15000 });
    const f1 = page.frames().find(f => /el=a1/.test(f.url())); await f1.waitForFunction(() => window.G, null, { timeout: 15000 });
    ok('ouverture par la liste : jeu chargé', true);
    await page.evaluate(() => { PAGE_LIEU.GL.money += 500; PAGE_LIEU.ouvrir('a2'); }); // argent du lieu changé pendant que a2 est fermée : a2 doit le reprendre
    await page.waitForFunction(() => document.getElementById('cadre').dataset.el === 'a2' && document.querySelectorAll('#cadre iframe').length === 1, null, { timeout: 5000 });
    ok('ouvrir une autre attraction détruit l\'ancien cadre (un seul iframe, a2)', (await page.$$('#cadre iframe')).length === 1 && f1.isDetached());
    fr = page.frames().find(f => /el=a2/.test(f.url())); await fr.waitForFunction(() => window.G, null, { timeout: 15000 }); await sleep(600);
    const re = await page.evaluate(() => PAGE_LIEU.GL), rg = await fr.evaluate(() => ({ m: G.money, t: G.time }));
    ok('réouverture : le jeu reprend l\'argent et l\'heure communs, pas ceux de sa sauvegarde', Math.abs(rg.m - re.money) < 2 && Math.abs(rg.t - re.time) < .3 && re.money > 3300, { rg, re: { m: re.money, t: re.time } });
    // Échap dans le jeu (focus dans le cadre) ferme
    await fr.evaluate(() => window.focus()); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 });
    ok('Échap dans le jeu : cadre détruit', await page.evaluate(() => PAGE_LIEU.ouverte() === ''));
    // Échap sur la page du lieu ferme aussi
    await page.evaluate(() => PAGE_LIEU.ouvrir('a1')); await page.waitForFunction(() => document.getElementById('cadre').dataset.pret === '1', null, { timeout: 15000 });
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.evaluate(() => window.focus());
    await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); await page.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 });
    ok('Échap sur la page du lieu : cadre détruit', await page.evaluate(() => PAGE_LIEU.ouverte() === ''));
    // 5 ouvertures de suite
    for (let i = 0; i < 5; i++) { await page.evaluate(i => PAGE_LIEU.ouvrir(i % 2 ? 'a1' : 'a2'), i); await page.waitForFunction(() => document.getElementById('cadre').dataset.pret === '1', null, { timeout: 15000 }); await page.evaluate(() => PAGE_LIEU.fermer()); }
    await page.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 });
    ok('5 ouvertures et fermetures : aucun cadre restant', (await page.$$('#cadre iframe')).length === 0 && page.frames().length === 1);
    ok('mode « Partie en cours » lu dans la sauvegarde', /Partie en cours/.test(await page.textContent('#liste [data-el="a2"]')));
    // étape 3 : régime estimé. Fiches lues dans les données, une attraction ouverte et l'autre estimée, états repris dans les deux sens
    await page.waitForFunction(() => ['a1', 'a2'].every(id => PAGE_LIEU.GL.el[id].p && PAGE_LIEU.GL.el[id].p.capacite > 0), null, { timeout: 15000 });
    ok('fiche de chaque attraction (places, intervalle) : lue dans ses données puis dans son profil mesuré', await page.evaluate(() => ['a1', 'a2'].every(id => { const p = PAGE_LIEU.GL.el[id].p; return p.capacite > 0 && p.intervalle > 0 && p.mesure; })), await page.evaluate(() => PAGE_LIEU.GL.el.a1.p));
    await page.evaluate(() => { const g = PAGE_LIEU.GL, a = g.el.a1.etat, b = g.el.a2.etat; b.ouvert = true; b.affluence = 2.5; b.pannes = {}; a.ouvert = true; a.file = 14; a.pannes = { liftBroken: true }; a.affluence = 1.5; });
    await sleep(500);
    ok('liste : état estimé en texte sobre (« En panne », « Ouverte », file, affluence)', await page.evaluate(() => /^En panne · file \d+ · affluence 150 %/.test(document.querySelector('#liste [data-el="a1"] .etat').textContent) && /^Ouverte · file \d+ · affluence 250 %/.test(document.querySelector('#liste [data-el="a2"] .etat').textContent)), await page.textContent('#liste'));
    await page.evaluate(() => PAGE_LIEU.ouvrir('a1')); await page.waitForFunction(() => document.getElementById('cadre').dataset.pret === '1', null, { timeout: 15000 });
    fr = page.frames().find(f => /el=a1/.test(f.url())); await fr.waitForFunction(() => window.G && typeof lieuProfil === 'function', null, { timeout: 15000 }); await sleep(400);
    const e1 = await page.evaluate(() => Object.assign({}, PAGE_LIEU.GL.el.a1.etat)), g1 = await fr.evaluate(() => { const p = lieuProfil(); return { file: p.file, abord: p.abord, open: G.open, lift: G.liftBroken, crowd: G.crowd }; });
    ok('ouvrir l\'attraction estimée : le jeu reprend sa file (même nombre), sa panne, son entrée ouverte, son affluence', g1.file === e1.file && g1.file >= 1 && g1.abord === 0 && g1.open && g1.lift && g1.crowd === 1.5, { e1: e1.file, g1 });
    const b0 = await page.evaluate(() => [PAGE_LIEU.GL.el.a2.etat.arrivees, PAGE_LIEU.GL.el.a1.etat.arrivees]); await sleep(1500);
    const b1 = await page.evaluate(() => [PAGE_LIEU.GL.el.a2.etat.arrivees, PAGE_LIEU.GL.el.a1.etat.arrivees, document.querySelector('#liste [data-el="a1"] .etat').textContent]);
    ok('pendant ce temps : l\'autre attraction vit en estimé (arrivées), l\'ouverte n\'est pas estimée par la page', b1[0] > b0[0] && b1[1] === b0[1] && /^Ouverte à l'écran/.test(b1[2]), { b0, b1 });
    await fr.evaluate(() => { for (let i = 0; i < 200; i++) step(.05); }); await sleep(1200); // le jeu tourne : file changée, profil envoyé
    await page.evaluate(() => PAGE_LIEU.fermer()); await page.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 });
    const fz = await page.evaluate(() => { const E = PAGE_LIEU.GL.el.a1; return { file: E.etat.file, pf: E.profil && E.profil.file, lift: E.etat.pannes.liftBroken, ouvert: E.etat.ouvert, p: E.p.mesure }; });
    ok('fermer : l\'attraction repasse en estimé avec l\'état réel du jeu (file, panne, entrée)', fz.pf != null && Math.abs(fz.file - fz.pf) <= 2 && fz.lift === true && fz.ouvert && fz.p, fz);
    // étape 4 : niveaux de dessin (lieu-carte.js) : zoom → niveau, rien n'est lu hors de la vue, glissement sans redessin de la couche figée, clic sur un tracé ouvre le cadre.
    // Page neuve, fenêtre étroite (420 x 500, comme un téléphone) : la vue d'ensemble y est au niveau « lieu » dès l'ouverture.
    const p6 = await browser.newPage({ viewport: { width: 420, height: 500 } }); p6.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p6.goto('file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=test' + MOT); await p6.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.stats.premier, null, { timeout: 10000 }); await sleep(600);
        ok('vue d\'ensemble : niveau « lieu », aucun tracé lu, aucun cadre de lecture', await p6.evaluate(() => PAGE_LIEU.niveau() === 'lieu' && PAGE_LIEU.traces().length === 0 && !document.querySelector('iframe[data-trace]')), await p6.evaluate(() => [PAGE_LIEU.niveau(), PAGE_LIEU.traces()]));
    const bx = await p6.locator('#carte').boundingBox();
    await p6.evaluate(() => PAGE_LIEU.vue({ sur: 'a1', s: 5 })); await p6.waitForFunction(() => PAGE_LIEU.traces().includes('a1'), null, { timeout: 10000 }); await sleep(600);
    ok('niveau « quartier » : seule l\'attraction dans la vue est lue (a1), pas a2 (330 m plus loin)', await p6.evaluate(() => PAGE_LIEU.niveau() === 'quartier' && PAGE_LIEU.traces().join() === 'a1' && !document.querySelector('iframe[data-trace="a2"]')), await p6.evaluate(() => PAGE_LIEU.traces()));
    const n0 = await p6.evaluate(() => PAGE_LIEU.stats.statique), s0 = await p6.evaluate(() => PAGE_LIEU.stats.surcouche), cx0 = await p6.evaluate(() => PAGE_LIEU.cam.x);
    await p6.mouse.move(bx.x + 200, bx.y + 150); await p6.mouse.down(); await p6.mouse.move(bx.x + 230, bx.y + 160, { steps: 6 }); await p6.mouse.up(); await sleep(200);
    ok('glissement de 30 px : la vue bouge, la couche figée n\'est pas redessinée (déplacée par transformation CSS)', await p6.evaluate(([n, x]) => PAGE_LIEU.cam.x < x - 1 && PAGE_LIEU.stats.statique === n && /translate/.test(document.querySelector('#carte canvas').style.transform), [n0, cx0]));
    await sleep(2000); ok('surcouche des états : au plus 4 redessins par seconde au repos', await p6.evaluate(s => PAGE_LIEU.stats.surcouche - s <= 9, s0), await p6.evaluate(s => PAGE_LIEU.stats.surcouche - s, s0));
    await p6.evaluate(() => PAGE_LIEU.vue({ sur: 'a2', s: 3 })); await p6.waitForFunction(() => PAGE_LIEU.traces().includes('a2'), null, { timeout: 10000 }); await sleep(600);
    ok('vue déplacée sur a2 : son tracé est lu à la demande, celui de a1 reste en mémoire', await p6.evaluate(() => PAGE_LIEU.traces().sort().join() === 'a1,a2'));
    const [ax, ay] = await p6.evaluate(() => PAGE_LIEU.ecran('a2')), box = await p6.locator('#carte').boundingBox(); let tr = null;
    for (let i = 0; i < 400 && !tr; i += .25) { const q = await p6.evaluate(i => PAGE_LIEU.ecranTrace('a2', i), i); if (!q) break; if (Math.hypot(q[0] - ax, q[1] - ay) > 30 && q[0] > box.x + 10 && q[0] < box.x + box.width - 50 && q[1] > box.y + 10 && q[1] < box.y + box.height - 10) tr = q; }
    ok('un point du tracé de a2, loin de son origine, est dans la vue', !!tr, tr);
    if (tr) { await p6.mouse.move(tr[0], tr[1]); await p6.mouse.click(tr[0], tr[1]);
      ok('niveau « quartier » : un clic sur le tracé (hors du symbole) ouvre l\'attraction dans le cadre', await p6.evaluate(() => PAGE_LIEU.ouverte() === 'a2'));
      await p6.waitForFunction(() => document.getElementById('cadre').dataset.pret === '1', null, { timeout: 15000 }); await p6.evaluate(() => PAGE_LIEU.fermer()); await p6.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 }); }
    await p6.evaluate(() => PAGE_LIEU.vue({ s: .12 })); await sleep(300); for (let i = 0; i < 8; i++) { await p6.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p6.mouse.wheel(0, -100); await sleep(30); } await sleep(500); // molette : × 1,17 par cran, 8 crans
    ok('molette : le zoom passe au niveau « quartier »', await p6.evaluate(() => PAGE_LIEU.niveau() === 'quartier' && PAGE_LIEU.cam.s > .35), await p6.evaluate(() => PAGE_LIEU.cam.s));
    // lieu fictif de 40 attractions : un coin de la carte ne lit que ses voisines
    const fic = fs.mkdtempSync(path.join(os.tmpdir(), 'lieu-fic-')), rf = fabriquer(fic, { n: 40, jouables: 0 }), p5 = await browser.newPage({ viewport: { width: 1000, height: 650 } }); p5.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p5.goto('file://' + path.join(fic, 'lieu.html') + '?type=parc&lieu=fictif' + MOT); await p5.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.stats.premier, null, { timeout: 15000 });
    await p5.evaluate(() => PAGE_LIEU.vue({ x: 300, y: 300, s: .6 })); await p5.waitForFunction(() => PAGE_LIEU.traces().length >= 1, null, { timeout: 15000 }); await sleep(2500);
    const lus = await p5.evaluate(() => PAGE_LIEU.traces().length); ok('lieu fictif, vue sur un coin (1,2 km sur 0,8 km) : moins de la moitié des 40 tracés lus', lus >= 1 && lus <= 16, lus);
    ok('lieu fictif : plan synthétique lu et dessiné, symbole par type (fiche lue pour les 40)', await p5.evaluate(() => PAGE_LIEU.plan()) && await p5.waitForFunction(() => Object.values(PAGE_LIEU.GL.el).every(e => e.kind), null, { timeout: 30000 }).then(() => true, () => false));
    await p5.close(); fs.rmSync(fic, { recursive: true, force: true });
    // hors lieu (sans dans=lieu) : le moteur garde sa propre horloge
    const p4 = await browser.newPage(); p4.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p4.goto('file://' + path.join(tmp, 'jeu.html') + '?type=parc&lieu=test&el=a1&mode=career' + MOT); await p4.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 15000 });
    const h0 = await p4.evaluate(() => { act('closeHelp'); act('speed', 1); return G.time; }); await sleep(1000);
    ok('hors lieu : horloge propre du moteur, pas de bouton « Retour au lieu »', await p4.evaluate(h => !HOTE && G.time > h + .2 && !document.getElementById('bRetourLieu'), h0));
    await p4.close();
    // autre lieu : sans lieu.js ni position
    const p2 = await browser.newPage({ viewport: { width: 400, height: 700 } }); p2.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p2.goto('file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=autre' + MOT); await p2.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 10000 });
    ok('autre lieu (sans lieu.js) : 1 attraction, position non renseignée, page étroite sans défilement horizontal', await p2.evaluate(() => PAGE_LIEU.points.length === 1 && !PAGE_LIEU.points[0].connu && /Position non renseignée/.test(document.getElementById('liste').textContent) && document.documentElement.scrollWidth <= innerWidth));
    const p3 = await browser.newPage(); p3.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p3.goto('file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=nexistepas' + MOT); await p3.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 10000 });
    ok('lieu inconnu : message, pas d\'erreur', /Lieu inconnu/.test(await p3.textContent('#carte')));
  } catch (e) { fails++; out.push('FAIL exception ' + String(e && e.message || e).split('\n')[0]); }
  if (errors.length) { fails++; out.push('FAIL erreurs de page ' + errors.slice(0, 3).join(' | ')); }
  if (browser) await browser.close();
  console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS');
  fs.rmSync(tmp, { recursive: true, force: true }); process.exit(fails ? 1 : 0);
})();
