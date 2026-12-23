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
const ARRET = (process.argv.find(a => a.startsWith('--arret=')) || '').slice(8); // --arret=<texte> : s'arrête après le premier cas dont le nom contient ce texte (essais ciblés)
const LIB = path.resolve(__dirname, '..'), JEU = path.join(LIB, 'tools', 'jeu'), sleep = ms => new Promise(r => setTimeout(r, ms));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lieu-')), out = [], errors = []; let fails = 0, browser;
const ok = (nom, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + nom + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); if (ARRET && nom.includes(ARRET)) throw new Error('ARRET'); };

function depot() { // le dépôt de jeu jetable
  for (const f of ['lieu.html', 'lieu.js', 'lieu-carte.js', 'lieu-sauve.js']) fs.copyFileSync(path.join(JEU, f), path.join(tmp, f));
  fs.writeFileSync(path.join(tmp, 'jeu.html'), jeuHtml());
  const d = path.join(tmp, 'lieux', 'parc', 'test'); fs.mkdirSync(d, { recursive: true });
  for (const el of ['a1', 'a2', 'b1']) { const f = ecrire(path.join(tmp, 'x-' + el), {}); fs.copyFileSync(f, path.join(el === 'b1' ? path.join(tmp, 'lieux', 'parc') : d, el + '.js')); }
  fs.mkdirSync(path.join(tmp, 'lieux', 'parc', 'autre'), { recursive: true }); fs.renameSync(path.join(tmp, 'lieux', 'parc', 'b1.js'), path.join(tmp, 'lieux', 'parc', 'autre', 'b1.js'));
  fs.writeFileSync(path.join(tmp, 'lieux', 'index.js'), `'use strict';
const TYPES=[{id:'parc',nom:'Parcs'}];
const LIEUX=[{type:'parc',id:'test',nom:'Parc d\\'essai',elements:[{id:'a1',nom:'Premier circuit'},{id:'a2',nom:'Second circuit'}]},
  {type:'parc',id:'autre',nom:'Autre lieu',elements:[{id:'b1',nom:'Circuit seul'}]},
  {type:'parc',id:'chef',nom:'Parc du chef',elements:[{id:'a1',nom:'Premier circuit'},{id:'a2',nom:'Second circuit'}]},
  {type:'parc',id:'ski',nom:'Domaine d\\'essai',elements:[{id:'a1',nom:'Premier circuit'},{id:'a2',nom:'Second circuit'}]},
  {type:'parc',id:'nu',nom:'Lieu sans rôle',elements:[{id:'a1',nom:'Premier circuit'},{id:'a2',nom:'Second circuit'}]}];
`);
  for (const [l, role] of [['chef', 'parc'], ['ski', 'station'], ['nu', null]]) { // étape 6 : lieu avec rôle de parc, de station, et lieu sans rôle ni objectifs
    const dl = path.join(tmp, 'lieux', 'parc', l); fs.mkdirSync(dl, { recursive: true }); for (const el of ['a1', 'a2']) fs.copyFileSync(path.join(d, el + '.js'), path.join(dl, el + '.js'));
    const O = [{ pour: 'attraction', type: 'passagers', valeur: 300 }, { pour: 'lieu', type: 'passagers', valeur: 50 }, { pour: 'lieu', type: 'abandons', valeur: 0 }, { pour: 'lieu', type: 'satisfaction', valeur: 99 }, { pour: 'lieu', type: 'argent', valeur: 99999 }];
    fs.writeFileSync(path.join(dl, 'lieu.js'), role ? 'const LIEU=' + JSON.stringify({ bbox: [2.57, 49.13, 2.58, 49.138], origines: { a1: [49.134, 2.573], a2: [49.136, 2.5775] }, role, objectifs: role === 'parc' ? O : O.slice(0, 4).concat([{ pour: 'lieu', type: 'securite', valeur: 0 }]) }) + ';\n' : "const LIEU={bbox:[2.5700,49.1300,2.5800,49.1380],origines:{a1:[49.1340,2.5730],a2:[49.1360,2.5775]}};\n"); }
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
    // premier texte d'état affiché : « Dans le jeu » est remplacé par l'état réel dès que la fiche de l'attraction est lue, parfois avant la lecture du test (échec au hasard, 23/12)
    await page.addInitScript(() => { window.ETATS1 = []; new MutationObserver(M => { for (const m of M) for (const n of m.addedNodes) if (n.querySelectorAll) for (const e of n.matches('.etat') ? [n] : n.querySelectorAll('.etat')) window.ETATS1.push(e.textContent); }).observe(document, { childList: true, subtree: true }); });
    await page.goto('file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=test' + MOT);
    await page.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 10000 });
    ok('titre = nom du lieu, 2 attractions dans la liste', await page.textContent('#titre') === "Parc d'essai" && (await page.$$('#liste button.el')).length === 2, [await page.textContent('#titre'), (await page.$$('#liste button.el')).length]);
    ok('états en lecture seule « Dans le jeu » et lien de retour', await page.evaluate(() => ETATS1.length === 2 && ETATS1.every(t => /^Dans le jeu/.test(t)) && !document.querySelector('#liste input, #liste select')) && await page.getAttribute('#retour', 'href') === 'index.html' && /Retour au choix du lieu/.test(await page.textContent('#retour')), await page.evaluate(() => ETATS1));
    ok('2 points sur la carte, positions de lieu.js (a2 à l\'est et au nord de a1)', await page.evaluate(() => { const p = PAGE_LIEU.points; return p.length === 2 && p.every(x => x.connu) && p[1].x > p[0].x && p[1].y > p[0].y; }));
    ok('aucun moteur chargé dans la page du lieu', await page.evaluate(() => typeof G === 'undefined' && typeof act === 'undefined' && typeof SITE === 'undefined'));
    ok('cadre fermé au départ', await page.evaluate(() => document.getElementById('cadre').hidden && !document.querySelector('#cadre iframe')));
    ok('météo du moteur de CE dépôt chargée dans la page (METEO), barre d\'état sobre', await page.evaluate(() => typeof METEO === 'object' && [...document.scripts].some(s => s.src === new URL(new URLSearchParams(location.search).get('moteur') + 'noyau/meteo.js', location.href).href))
      && /^Jour 1 · 10:0\d · (Beau temps|Pluie|Orage en approche|ORAGE) · 3 000 € · Satisfaction 75 %$/.test((await page.textContent('#etat')).replace(/\u202f|\u00a0/g, ' ')), await page.textContent('#etat'));
    let t1 = await page.evaluate(() => PAGE_LIEU.GL.time); await sleep(1200);
    ok('horloge du lieu : avance sans attraction ouverte (comme les trains : 1 s par seconde)', await page.evaluate(t => (d => d > .012 && d < .1)(PAGE_LIEU.GL.time - t), t1));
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
    ok('cadre fermé : état commun gardé (argent), l\'heure continue d\'avancer dans la page', await page.evaluate(([t, m]) => PAGE_LIEU.GL.time > t + .008 && Math.abs(PAGE_LIEU.GL.money - m) < 2 && PAGE_LIEU.GL.wx.type === 'rain', [t1, m1.m]));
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
    // le jeu ouvert vit déjà quand on le lit (400 ms après l'état repris) : ses arrivées ajoutent 0 à 2 passagers à la file reprise ; la file de la page (GL, gelée dès l'ouverture) ne bouge plus. Jamais moins : rien ne part, la remontée est en panne.
    ok('ouvrir l\'attraction estimée : le jeu reprend sa file (même nombre), sa panne, son entrée ouverte, son affluence', g1.file >= e1.file && g1.file <= e1.file + 2 && g1.file >= 1 && g1.abord === 0 && g1.open && g1.lift && g1.crowd === 1.5, { e1: e1.file, g1 });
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
    await p6.goto('file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=test&reprise=non' + MOT); await p6.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.stats.premier, null, { timeout: 10000 }); await sleep(600);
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
    // étape 5 : sauvegarde du lieu (t2z.lieu.<type>.<lieu>.<mode>) et reprise. Les pages précédentes sont fermées (elles écrivent la même clé).
    await page.close(); await p6.close();
    const URL5 = 'file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=test' + MOT, CLE = 't2z.lieu.parc.test.career', att = (pg, id) => pg.waitForFunction(i => document.getElementById('cadre').dataset.pret === '1' && document.getElementById('cadre').dataset.el === i, id, { timeout: 15000 });
    const p7 = await browser.newPage({ viewport: { width: 1000, height: 650 } }); p7.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p7.goto(URL5 + '&reprise=non'); await p7.waitForFunction(() => window.PAGE_LIEU && ['a1', 'a2'].every(id => PAGE_LIEU.GL.el[id].p), null, { timeout: 15000 });
    ok('départ sans sauvegarde : pas de bandeau, stockage disponible, horloge en marche', await p7.evaluate(() => !document.querySelector('.reprise') && PAGE_LIEU.stockage() && !PAGE_LIEU.attend()));
    await p7.evaluate(() => { const g = PAGE_LIEU.GL, a = g.el.a1.etat, b = g.el.a2.etat; g.money += 777; g.sat = 61; b.ouvert = true; b.file = 9; b.pannes = { liftBroken: true }; b.affluence = 1.7; b.barrieres = { x: false }; a.ouvert = true; a.file = 14; a.affluence = 1.5; });
    await sleep(600);
    // aller-retour avec le cadre : ouvrir a1, jouer, fermer ; l'état réel est reversé dans GL (une seule source) puis écrit
    await p7.evaluate(() => PAGE_LIEU.ouvrir('a1')); await att(p7, 'a1'); let f7 = p7.frames().find(f => /el=a1/.test(f.url())); await f7.waitForFunction(() => window.G && typeof lieuProfil === 'function', null, { timeout: 15000 }); await sleep(500);
    await f7.evaluate(() => { for (let i = 0; i < 100; i++) step(.05); }); await sleep(1300);
    const pf = await f7.evaluate(() => lieuProfil());
    await p7.evaluate(() => PAGE_LIEU.fermer()); await p7.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 });
    const sv = await p7.evaluate(c => { const t = localStorage.getItem(c); return t && JSON.parse(t); }, CLE);
    ok('fermer le cadre écrit tout de suite la sauvegarde du lieu (clé t2z.lieu.parc.test.career, version 2), état réel de a1 repris (file, panne)', sv && sv.v === 2 && sv.el.a1.e.ouvert === true && Math.abs(sv.el.a1.e.file - pf.file) <= 3 && sv.el.a1.p.mesure === true && sv.ouverte === '', sv && [sv.el.a1.e.file, pf.file]);
    await p7.evaluate(() => { PAGE_LIEU.GL.speed = 0; }); await sleep(350); // horloge figée : la sauvegarde de la page rechargée doit être celle de cet instant
    const [x1, ph] = await p7.evaluate(() => [PAGE_LIEU.sauver() && localStorage.getItem(PAGE_LIEU.cle), PAGE_LIEU.photo()]);
    ok('sauver() écrit exactement l\'état de la page ; taille de la clé ' + Math.round(x1.length / 100) / 10 + ' Ko (deux attractions)', x1 === ph && x1.length < 20000);
    // rechargement : bandeau, rien n'avance, « Reprendre » relit le même état
    await p7.goto(URL5); await p7.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 15000 });
    const x2 = await p7.evaluate(c => localStorage.getItem(c), CLE), tm0 = await p7.evaluate(() => PAGE_LIEU.GL.time); await sleep(900);
    ok('sauvegarde trouvée : bandeau sobre « Reprendre / Nouvelle partie » ; la page attend (heure et argent immobiles)', await p7.evaluate(t => { const b = document.querySelector('.reprise'); return !!b && PAGE_LIEU.attend() && /Reprendre/.test(b.textContent) && /Nouvelle partie/.test(b.textContent) && /jour 1/.test(b.textContent) && PAGE_LIEU.GL.time === t && PAGE_LIEU.GL.money === 3000; }, tm0));
    ok('la sauvegarde n\'est pas écrasée pendant que le bandeau attend', await p7.evaluate(c => localStorage.getItem(c), CLE) === x2 && JSON.parse(x2).money > 3700);
    await p7.click('.reprise [data-choix="reprendre"]');
    const ch = await p7.evaluate(() => PAGE_LIEU.chargee()), n2 = JSON.parse(x2), nc = JSON.parse(ch);
    ok('Reprendre : heure, argent, satisfaction, météo, bilans et résumés des 2 attractions identiques à la sauvegarde (vitesse 0 = pause ramenée à 1)', nc.speed === 1 && (nc.speed = 0, JSON.stringify(nc) === JSON.stringify(n2)) && n2.el.a2.e.pannes.liftBroken === true && n2.el.a2.e.affluence === 1.7 && n2.sat === 61, [ch.length, x2.length]);
    ok('bandeau retiré, horloge repartie, fiches non relues (déjà sauvegardées)', await p7.evaluate(() => !document.querySelector('.reprise') && !PAGE_LIEU.attend()) && await p7.evaluate(() => PAGE_LIEU.GL.el.a1.p && PAGE_LIEU.GL.el.a1.p.mesure && PAGE_LIEU.GL.el.a2.p));
    await sleep(700); ok('après la reprise, le lieu vit de nouveau (heure qui avance, a2 en panne reste en panne)', await p7.evaluate(t => PAGE_LIEU.GL.time > t + .005 && PAGE_LIEU.GL.el.a2.etat.pannes.liftBroken === true && /^En panne/.test(document.querySelector('#liste [data-el="a2"] .etat').textContent), tm0));
    // page rechargée avec une attraction OUVERTE : son état est écrit (profil du cadre) et rouvert tel quel
    await p7.evaluate(() => { PAGE_LIEU.GL.speed = 1; const a = PAGE_LIEU.GL.el.a1.etat; a.file = 11; a.pannes = { liftBroken: true }; a.affluence = 1.3; PAGE_LIEU.ouvrir('a1'); }); await att(p7, 'a1');
    f7 = p7.frames().find(f => /el=a1/.test(f.url())); await f7.waitForFunction(() => window.G && typeof lieuProfil === 'function', null, { timeout: 15000 }); await sleep(500);
    await f7.evaluate(() => { G.open = true; act('closeHelp'); }); await sleep(1300);
    const pOuv = await f7.evaluate(() => lieuProfil()), sOuv = await p7.evaluate(() => JSON.parse(PAGE_LIEU.photo()));
    ok('attraction ouverte : ce qui s\'écrit est son état réel (file, panne, affluence du cadre), l\'attraction ouverte est notée, pas de copie à part', sOuv.ouverte === 'a1' && Math.abs(sOuv.el.a1.e.file - pOuv.file) <= 3 && sOuv.el.a1.e.pannes.liftBroken === true && sOuv.el.a1.e.affluence === 1.3, [sOuv.el.a1.e.file, pOuv.file]);
    await p7.evaluate(() => PAGE_LIEU.sauver()); await p7.goto(URL5); await p7.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.attend(), null, { timeout: 15000 });
    await p7.click('.reprise [data-choix="reprendre"]'); await att(p7, 'a1');
    f7 = p7.frames().find(f => /el=a1/.test(f.url())); await f7.waitForFunction(() => window.G && typeof lieuProfil === 'function', null, { timeout: 15000 }); await sleep(900);
    const rOuv = await f7.evaluate(() => { const p = lieuProfil(); return { file: p.file, lift: G.liftBroken, crowd: G.crowd, open: G.open }; });
    ok('recharger avec a1 ouverte puis Reprendre : a1 se rouvre, file, panne et affluence retrouvées (aucune perte à l\'aller-retour)', await p7.evaluate(() => PAGE_LIEU.ouverte() === 'a1') && Math.abs(rOuv.file - sOuv.el.a1.e.file) <= 3 && rOuv.lift && rOuv.crowd === 1.3 && rOuv.open, { rOuv, f: sOuv.el.a1.e.file });
    await p7.evaluate(() => PAGE_LIEU.fermer()); await p7.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 });
    ok('fermer après la reprise : l\'état du cadre repasse dans GL (panne gardée, affluence gardée)', await p7.evaluate(() => { const e = PAGE_LIEU.GL.el.a1.etat; return e.pannes.liftBroken === true && e.affluence === 1.3; }));
    // nouvelle partie : la clé du lieu et les parties des attractions dans le lieu sont effacées
    await p7.evaluate(() => PAGE_LIEU.sauver()); await p7.goto(URL5); await p7.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.attend(), null, { timeout: 15000 });
    const av = await p7.evaluate(() => Object.keys(localStorage).filter(k => /^t2z\.save\.parc\.test\..*\.lieu-career$/.test(k)).length);
    await p7.click('.reprise [data-choix="nouvelle"]');
    ok('Nouvelle partie : clé du lieu et parties …lieu-career des attractions effacées, argent 3 000 €, jour 1, partie « un élément » intacte', av >= 1 && await p7.evaluate(c => localStorage.getItem(c) === null && !Object.keys(localStorage).some(k => /\.lieu-career$/.test(k)) && PAGE_LIEU.GL.money === 3000 && PAGE_LIEU.GL.day === 1, CLE));
    // sauvegarde abîmée, d'une version inconnue ou d'un autre format : partie neuve, sans bandeau, sans erreur
    for (const [nom, txt] of [['JSON tronqué', '{"v":1,"time":7'], ['texte quelconque', 'abc'], ['version inconnue', '{"v":9,"time":700,"money":5000,"el":{}}'], ['sans argent', '{"v":1,"time":700,"el":{}}'], ['tableau', '[1,2]']]) {
      await p7.goto(URL5.replace('lieu=test', 'lieu=zz')); await p7.evaluate(([c, t]) => localStorage.setItem(c, t), [CLE, txt]); await p7.goto(URL5); await p7.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 15000 }); await sleep(250);
      ok('sauvegarde abîmée (' + nom + ') : ignorée, partie neuve, pas de bandeau', await p7.evaluate(() => !document.querySelector('.reprise') && !PAGE_LIEU.attend() && PAGE_LIEU.GL.money === 3000 && PAGE_LIEU.points.length === 2)); }
    // lieu modifié depuis la sauvegarde : a2 retirée, a9 ajoutée (sans données)
    await p7.evaluate(() => { PAGE_LIEU.GL.money += 123; const a = PAGE_LIEU.GL.el.a1.etat; a.file = 21; a.affluence = 1.9; a.pannes = { liftBroken: true }; PAGE_LIEU.sauver(); });
    const sa = await p7.evaluate(c => JSON.parse(localStorage.getItem(c)), CLE), idx = path.join(tmp, 'lieux', 'index.js'), idx0 = fs.readFileSync(idx, 'utf8');
    fs.writeFileSync(idx, idx0.replace("{id:'a2',nom:'Second circuit'}", "{id:'a9',nom:'Nouvelle attraction'}"));
    await p7.goto(URL5); await p7.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.attend(), null, { timeout: 15000 }); await p7.click('.reprise [data-choix="reprendre"]'); await sleep(600);
    ok('lieu modifié (a2 retirée, a9 ajoutée) : reprise sans erreur, état de a1 gardé, a9 neuve, a2 ignorée', await p7.evaluate(([m]) => { const g = PAGE_LIEU.GL; return Object.keys(g.el).join() === 'a1,a9' && g.money >= m && g.el.a1.etat.affluence === 1.9 && g.el.a1.etat.pannes.liftBroken === true && g.el.a9.etat.file === 0 && !g.el.a9.etat.ouvert; }, [sa.money]));
    ok('lieu modifié : la sauvegarde réécrite ne garde plus a2', await p7.evaluate(c => { PAGE_LIEU.sauver(); const o = JSON.parse(localStorage.getItem(c)); return !('a2' in o.el) && 'a1' in o.el; }, CLE));
    fs.writeFileSync(idx, idx0);
    await p7.close();
    // stockage indisponible : le lieu et le jeu dans le cadre se jouent sans sauvegarde, sans erreur
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 650 } }); await ctx.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('refusé', 'SecurityError'); } }); });
    const p8 = await ctx.newPage(); p8.on('pageerror', e => errors.push('stockage refusé : ' + String(e.message || e).slice(0, 200)));
    await p8.goto(URL5); await p8.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 15000 }); const h8 = await p8.evaluate(() => PAGE_LIEU.GL.time); await sleep(800);
    ok('stockage indisponible : pas de bandeau, horloge en marche, sauver() rend faux sans erreur', await p8.evaluate(h => !document.querySelector('.reprise') && !PAGE_LIEU.stockage() && PAGE_LIEU.GL.time > h && PAGE_LIEU.sauver() === false, h8));
    await p8.evaluate(() => PAGE_LIEU.ouvrir('a2')); await att(p8, 'a2'); await p8.evaluate(() => PAGE_LIEU.fermer()); await p8.waitForFunction(() => !document.querySelector('#cadre iframe'), null, { timeout: 5000 });
    ok('stockage indisponible : ouvrir et fermer une attraction fonctionne', await p8.evaluate(() => PAGE_LIEU.ouverte() === '' && PAGE_LIEU.GL.el.a2.profil !== undefined));
    await ctx.close();
    // hors lieu (sans dans=lieu) : le moteur garde sa propre horloge
    const p4 = await browser.newPage(); p4.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p4.goto('file://' + path.join(tmp, 'jeu.html') + '?type=parc&lieu=test&el=a1&mode=career' + MOT); await p4.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 15000 });
    const h0 = await p4.evaluate(() => { act('closeHelp'); act('speed', 1); return G.time; }); await sleep(1000);
    ok('hors lieu : horloge propre du moteur, pas de bouton « Retour au lieu »', await p4.evaluate(h => !HOTE && G.time > h + .01 && !document.getElementById('bRetourLieu'), h0));
    await p4.close();
    // autre lieu : sans lieu.js ni position
    const p2 = await browser.newPage({ viewport: { width: 400, height: 700 } }); p2.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p2.goto('file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=autre' + MOT); await p2.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 10000 });
    ok('autre lieu (sans lieu.js) : 1 attraction, position non renseignée, page étroite sans défilement horizontal', await p2.evaluate(() => PAGE_LIEU.points.length === 1 && !PAGE_LIEU.points[0].connu && /Position non renseignée/.test(document.getElementById('liste').textContent) && document.documentElement.scrollWidth <= innerWidth));
    const p3 = await browser.newPage(); p3.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
    await p3.goto('file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=nexistepas' + MOT); await p3.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 10000 });
    ok('lieu inconnu : message, pas d\'erreur', /Lieu inconnu/.test(await p3.textContent('#carte')));

    // ── étape 6 : rôle du joueur selon le type de lieu, actions du rôle, objectifs du lieu évalués sur GL et conservés (docs/ref/lieu-complet.md)
    const U6 = l => 'file://' + path.join(tmp, 'lieu.html') + '?type=parc&lieu=' + l + MOT, C6 = l => 't2z.lieu.parc.' + l + '.career';
    const pr6 = await browser.newPage({ viewport: { width: 1000, height: 700 } }); pr6.on('pageerror', e => errors.push('rôle : ' + String(e.message || e).slice(0, 200)));
    await pr6.goto(U6('chef')); await pr6.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 15000 });
    ok('parc : rôle « Chef de parc » affiché sobrement dans l\'en-tête', await pr6.textContent('header #role') === 'Chef de parc' && await pr6.evaluate(() => PAGE_LIEU.role() === 'Chef de parc'));
    const acts = async l => pr6.evaluate(id => [...document.querySelectorAll('.act[data-el="' + id + '"] button')].map(b => b.dataset.act), l);
    ok('actions du chef de parc : ouvrir, débit, maintenance, sécurité ; aucun réglage de remontée ; aucune valeur à saisir', (await acts('a1')).join() === 'ouvrir,debit-,debit+,maintenance,securite' && !(await pr6.$('.act input')) && !(await pr6.$('#objectifs input')), await acts('a1'));
    ok('objectifs du lieu : 3 affichés (l\'objectif d\'attraction et l\'argent hors du rôle ignorés ici : argent permis au parc), avec progression', await pr6.evaluate(() => PAGE_LIEU.objectifsLieu().join()) === 'passagers,abandons,satisfaction,argent'
      && (await pr6.$$('#objectifs .obj')).length === 4 && await pr6.evaluate(() => [...document.querySelectorAll('#objectifs .barre')].every(b => b.getAttribute('role') === 'progressbar' && b.getAttribute('aria-valuenow') !== null)), await pr6.evaluate(() => PAGE_LIEU.objectifsLieu()));
    // actions : ouvrir / fermer, débit, révision, sécurité agissent sur l'état estimé de l'attraction
    await pr6.click('.act[data-el="a1"] [data-act="ouvrir"]');
    ok('« Ouvrir » : l\'attraction passe en marche (état estimé), le bouton devient « Fermer »', await pr6.evaluate(() => PAGE_LIEU.GL.el.a1.etat.ouvert === true) && await pr6.textContent('.act[data-el="a1"] [data-act="ouvrir"]') === 'Fermer' && /Ouverte|En panne/.test(await pr6.textContent('#liste button.el[data-el="a1"] .etat')));
    await pr6.click('.act[data-el="a1"] [data-act="debit+"]'); await pr6.click('.act[data-el="a1"] [data-act="debit+"]');
    ok('« Débit + » : affluence par paliers (1 → 1,5 → 2), le bouton se bloque au maximum', await pr6.evaluate(() => PAGE_LIEU.GL.el.a1.etat.affluence === 2) && await pr6.isDisabled('.act[data-el="a1"] [data-act="debit+"]') && !(await pr6.isDisabled('.act[data-el="a1"] [data-act="debit-"]')));
    ok('« Réviser » inutile (grisé) tant que rien n\'est usé ni en panne', await pr6.isDisabled('.act[data-el="a1"] [data-act="maintenance"]'));
    await pr6.evaluate(() => { const e = PAGE_LIEU.GL.el.a2.etat; e.pannes = { liftBroken: true }; e.usures = { lift: 40 }; });
    await sleep(450); await pr6.click('.act[data-el="a2"] [data-act="maintenance"]');
    ok('« Réviser » : panne et usures remises à zéro, bouton grisé de nouveau', await pr6.evaluate(() => { const e = PAGE_LIEU.GL.el.a2.etat; return Object.values(e.pannes).every(v => !v) && Object.values(e.usures).every(v => !v); }) && await pr6.isDisabled('.act[data-el="a2"] [data-act="maintenance"]'));
    await pr6.click('.act[data-el="a1"] [data-act="securite"]');
    ok('« Fermer l\'accès » (sécurité) : file fermée, bouton « Rouvrir l\'accès » ; l\'attraction à l\'écran n\'a plus d\'actions', await pr6.evaluate(() => PAGE_LIEU.GL.el.a1.etat.fileOuverte === false) && /Rouvrir/.test(await pr6.textContent('.act[data-el="a1"] [data-act="securite"]')));
    ok('action hors rôle refusée (vitesse pour un chef de parc)', await pr6.evaluate(() => PAGE_LIEU.agir('a1', 'vitesse+') === false && !(PAGE_LIEU.GL.el.a1.etat.vitesse > 1)));
    // objectifs évalués : passagers (bilan du jour), satisfaction, abandons ; état conservé dans la sauvegarde puis après rechargement
    await pr6.evaluate(() => { const g = PAGE_LIEU.GL; g.statsJour.riders = 60; g.sat = 80; }); await sleep(600);
    const eo = () => pr6.evaluate(() => Object.fromEntries([...document.querySelectorAll('#objectifs .obj')].map(r => [r.dataset.obj, r.dataset.etat])));
    ok('objectif « passagers » (≥ 50) atteint à 60 passagers, « satisfaction » (≥ 99) en cours à 80 %, « abandons » (≤ 0) en cours', JSON.stringify(await eo()) === JSON.stringify({ passagers: 'atteint', abandons: 'cours', satisfaction: 'cours', argent: 'cours' }), await eo());
    await pr6.evaluate(() => { PAGE_LIEU.GL.statsJour.riders = 10; }); await sleep(450);
    ok('objectif atteint conservé même si le chiffre du jour retombe', (await eo()).passagers === 'atteint');
    await pr6.evaluate(() => { PAGE_LIEU.GL.speed = 0; }); await sleep(350); await pr6.evaluate(() => PAGE_LIEU.sauver());
    const sv6 = await pr6.evaluate(c => JSON.parse(localStorage.getItem(c)), C6('chef'));
    ok('sauvegarde de version 2 : objectifs du lieu écrits (état atteint, jour 1)', sv6.v === 2 && sv6.obj && sv6.obj.jour === 1 && sv6.obj.r.passagers.e === 'atteint' && sv6.obj.r.passagers.ok === 1, sv6.obj);
    await pr6.goto(U6('chef')); await pr6.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.attend(), null, { timeout: 15000 }); await pr6.click('.reprise [data-choix="reprendre"]'); await sleep(450);
    ok('rechargement : objectif toujours « atteint », état de l\'attraction gardé (ouverte, affluence 2, accès fermé)', (await eo()).passagers === 'atteint' && await pr6.evaluate(() => { const e = PAGE_LIEU.GL.el.a1.etat; return e.ouvert && e.affluence === 2 && e.fileOuverte === false; }), await eo());
    // fin de journée : les objectifs sont conclus, les jours atteints / manqués comptés
    await pr6.evaluate(() => { const g = PAGE_LIEU.GL; g.speed = 1; g.time = 1139.97; }); await pr6.waitForFunction(() => PAGE_LIEU.GL.day === 2, null, { timeout: 5000 }); await sleep(450);
    const j2 = await pr6.evaluate(() => PAGE_LIEU.GL.obj);
    ok('fin de journée : passagers atteint (1 jour), satisfaction manquée (1), abandons atteint (aucun parti), nouveau jour « en cours »', j2.jour === 2 && j2.r.passagers.ok === 1 && j2.r.satisfaction.ko === 1 && j2.r.abandons.ok === 1 && JSON.stringify(await eo()) === JSON.stringify({ passagers: 'cours', abandons: 'cours', satisfaction: 'cours', argent: 'cours' }), j2);
    ok('compteurs de jours affichés (« jours : 1 atteint(s), 0 manqué(s) »)', /jours : 1 atteint\(s\), 0 manqué\(s\)/.test(await pr6.textContent('#objectifs [data-obj="passagers"]')));
    await pr6.evaluate(() => { PAGE_LIEU.GL.speed = 0; }); await sleep(350); await pr6.evaluate(() => PAGE_LIEU.sauver());
    await pr6.goto(U6('chef')); await pr6.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.attend(), null, { timeout: 15000 }); await pr6.click('.reprise [data-choix="reprendre"]'); await sleep(450);
    ok('rechargement : compteurs de jours gardés (jour 2)', await pr6.evaluate(() => { const o = PAGE_LIEU.GL.obj; return o.jour === 2 && o.r.passagers.ok === 1 && o.r.satisfaction.ko === 1; }));
    // sauvegarde de l'étape 5 (version 1, sans objectifs) : lue sans erreur
    await pr6.goto(U6('chef')); await pr6.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.attend(), null, { timeout: 15000 }); // bandeau affiché : la page n'écrit rien, on peut abîmer la clé
    await pr6.evaluate(c => { const o = JSON.parse(localStorage.getItem(c)); o.v = 1; delete o.obj; localStorage.setItem(c, JSON.stringify(o)); }, C6('chef'));
    await pr6.goto(U6('chef')); await pr6.waitForFunction(() => window.PAGE_LIEU && PAGE_LIEU.attend(), null, { timeout: 15000 }); await pr6.click('.reprise [data-choix="reprendre"]'); await sleep(450);
    ok('sauvegarde de version 1 : reprise sans erreur, objectifs repartis à neuf', await pr6.evaluate(() => PAGE_LIEU.GL.day === 2 && PAGE_LIEU.GL.obj.jour === 2 && Object.values(PAGE_LIEU.GL.obj.r).every(c => c.ok === 0 && c.ko === 0)), await pr6.evaluate(() => [PAGE_LIEU.GL.day, PAGE_LIEU.GL.obj]));
    // domaine skiable : rôle « Chef de station », réglage de la vitesse des remontées, types d'objectifs du rôle
    await pr6.goto(U6('ski')); await pr6.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 15000 });
    ok('domaine skiable : rôle « Chef de station » (autre libellé, mêmes pages)', await pr6.textContent('header #role') === 'Chef de station');
    ok('actions du chef de station : ouvrir, vitesse des remontées, sécurité, débit, maintenance', (await acts('a1')).join() === 'ouvrir,vitesse-,vitesse+,securite,debit-,debit+,maintenance', await acts('a1'));
    ok('objectifs du chef de station : l\'argent n\'est pas un objectif de ce rôle, la sécurité si', await pr6.evaluate(() => PAGE_LIEU.objectifsLieu().join()) === 'passagers,abandons,satisfaction,securite');
    await pr6.click('.act[data-el="a1"] [data-act="vitesse+"]'); await sleep(300);
    ok('« Vitesse + » : remontée à 125 %, affichée dans la liste ; plus au maximum', await pr6.evaluate(() => PAGE_LIEU.GL.el.a1.etat.vitesse === 1.25) && /vitesse 125 %/.test(await pr6.textContent('#liste button.el[data-el="a1"] .etat')) && await pr6.isDisabled('.act[data-el="a1"] [data-act="vitesse+"]'));
    // sécurité : une panne en cours compte contre l'objectif « au plus 0 attraction en panne »
    await pr6.evaluate(() => { PAGE_LIEU.GL.el.a2.etat.pannes = { liftBroken: true }; }); await sleep(600);
    ok('objectif de sécurité manqué dès qu\'une attraction est en panne (conservé)', await pr6.evaluate(() => PAGE_LIEU.GL.obj.r.securite && PAGE_LIEU.GL.obj.r.securite.e) === 'echoue');
    await pr6.close();
    // lieu sans rôle ni objectifs : comportement d'avant (aucun rôle, panneau ni bouton d'action), sans erreur ; sans moteur de rôle (role.js absent) idem
    const pn6 = await browser.newPage({ viewport: { width: 1000, height: 700 } }); pn6.on('pageerror', e => errors.push('sans rôle : ' + String(e.message || e).slice(0, 200)));
    await pn6.goto(U6('test')); await pn6.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 15000 }); await sleep(700);
    ok('lieu sans rôle ni objectifs : ni rôle, ni objectifs, ni boutons d\'action ; les deux attractions et la barre d\'état comme avant', await pn6.evaluate(() => !document.getElementById('role') && !document.getElementById('objectifs') && !document.querySelector('.act') && PAGE_LIEU.role() === '' && PAGE_LIEU.objectifsLieu().length === 0 && PAGE_LIEU.points.length === 2) && /^Jour 1/.test(await pn6.textContent('#etat')));
    ok('lieu sans rôle : aucune action possible par programme non plus', await pn6.evaluate(() => PAGE_LIEU.agir('a1', 'ouvrir') === false));
    await pn6.close();
    const pm6 = await browser.newPage({ viewport: { width: 1000, height: 700 } }); pm6.on('pageerror', e => errors.push('sans role.js : ' + String(e.message || e).slice(0, 200)));
    await pm6.route('**/noyau/role.js', r => r.abort()); await pm6.goto(U6('chef')); await pm6.waitForFunction(() => window.PAGE_LIEU, null, { timeout: 15000 }); await sleep(500);
    ok('moteur sans role.js (version plus ancienne) : page normale, ni rôle ni objectifs, sans erreur', await pm6.evaluate(() => typeof ROLE === 'undefined' && !document.getElementById('role') && !document.getElementById('objectifs') && !document.querySelector('.act') && PAGE_LIEU.points.length === 2));
    await pm6.close();
  } catch (e) { if (!(ARRET && e && e.message === 'ARRET')) { fails++; out.push('FAIL exception ' + String(e && e.message || e).split('\n')[0]); } }
  if (errors.length) { fails++; out.push('FAIL erreurs de page ' + errors.slice(0, 3).join(' | ')); }
  if (browser) await browser.close();
  console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS');
  fs.rmSync(tmp, { recursive: true, force: true }); process.exit(fails ? 1 : 0);
})();
