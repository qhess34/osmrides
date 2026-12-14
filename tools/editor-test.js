// Test de l'éditeur (lot 1) : node tools/editor-test.js [goudurix zeus] [--check] [--shot=f.jpg]
// (NODE_PATH=$(npm root -g) pour Playwright). Pour chaque attraction : serveur editor/server.js lancé ici, éditeur ouvert, une barrière déplacée, orientée
// et allongée à la souris, salle de contrôle reprise de SITE.booth, déplacée, redimensionnée, tournée, supprimée puis recréée, diff, sauvegarde ; serveur redémarré,
// relecture identique ; zone d'attente du quai (GAME.boardAreas, issue #22) : polygone calculé affiché, sommet déplacé, sommet ajouté (milieu d'un bord) puis supprimé, retour au calcul
// auto, sommet déplacé de nouveau (écrit) ; barrière calculée supprimée ({off:true}), barrière ajoutée à une fourche, supprimée puis rajoutée ('add:<tronçon>:1') ; puis jeu.html (file://) :
// barrières et salle appliquées (géométrie, dessin, clic sur la carte, barrière supprimée ignorée, barrière ajoutée liée à sa fourche), visiteurs qui passent,
// zone d'attente appliquée (visiteurs à leur place dans le polygone, deux par portillon, évacuation depuis le polygone) ; profondeur des travées (GAME.board, issue #27) :
// calcul affiché, poignée glissée, valeur saisie, bornes, retour au calcul, valeur écrite ; dans le jeu, avec et sans zone éditée : visiteurs dans les rangs ajoutés.
// apparence de la file et du quai (issue #45, GAME.look) : choix enregistré, relu, appliqué à chaud et dans le jeu.
// paramètres de l'attraction (lot 3, GAME.site) : couleur d'un train, nombre de trains, sous-type, physique, hors bornes refusé, sauvegarde, relecture, effet dans le jeu.
// --check : tools/check.js de l'attraction avec ce game.js (offpath, strollQ, bars). Les lieux/parc/asterix/<el>.game.js créés sont retirés à la fin (ceux qui existaient
// avant sont restaurés).
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const S = require('../editor/schema.js');
// LIB = ce dépôt (éditeur, moteur) ; ROOT = dépôt de jeu cloné à côté (JEU=…, défaut ../osmrides_parks), ouvert avec le moteur de LIB (?moteur=, docs/versions.md)
const LIB = path.resolve(__dirname, '..'), ROOT = path.resolve(process.env.JEU || path.join(LIB, '..', 'osmrides_parks')), PORT = 8791, BASE = 'http://127.0.0.1:' + PORT;
const MOT = '&moteur=' + path.relative(ROOT, path.join(LIB, 'engine')) + '/';
const args = process.argv.slice(2), SITES = args.filter(a => !a.startsWith('--')), CHECK = args.includes('--check');
const SHOT = (args.find(a => a.startsWith('--shot=')) || '').slice(7);
const ONLY = (args.find(a => a.startsWith('--seulement=')) || '').slice(12).replace(/^fiche$/, 'jeu'); // --seulement=<bloc> : decors, jeu (alias fiche), import, serveur, freins, etiquettes, rails, rechargement, modales, hauteurs, perf, perf-carte, lift, cameras, entrainement, tunnel, ele, tunnel-ele (les deux) : ce seul bloc (décors images, écran « Jeu », réimport OSM, robustesse du serveur, freins et gare, étiquettes)
if (!SITES.length) SITES.push('goudurix', 'zeus');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gp = id => path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.game.js');

let srv = null;
// Serveur de l'éditeur lancé par le test : prêt seulement quand CE processus écoute (ligne « Éditeur OSMrides : http:// » sur sa sortie) ; port 8791 déjà pris (autre test lancé
// en même temps, serveur d'un bloc précédent pas encore arrêté) = échec immédiat et clair, jamais un test qui parle au serveur d'un autre puis le perd en cours de route (dépassement de délai).
function lancer(env, stderr = 'inherit', opts = {}) {
  const p = spawn(process.execPath, [path.join(LIB, 'editor/server.js')], Object.assign({ env: Object.assign({}, process.env, { PORT: String(PORT), T2Z_ROOT: ROOT }, env), stdio: ['ignore', 'pipe', stderr] }, opts));
  p.pret = new Promise((ok, ko) => { let out = ''; const t = setTimeout(() => ko(new Error('serveur injoignable (port ' + PORT + ')')), 15000);
    p.stdout.on('data', c => { out += c; if (/Éditeur OSMrides : http:\/\//.test(out)) { clearTimeout(t); ok(); } });
    p.once('exit', c => { clearTimeout(t); ko(new Error('serveur arrêté au démarrage (code ' + c + ') : port ' + PORT + ' déjà utilisé ? un seul tools/editor-test.js à la fois')); }); });
  p.pret.catch(() => { });
  return p;
}
async function arreter(p) { if (!p || p.exitCode !== null || p.signalCode) return; const e = new Promise(r => p.once('exit', r)); p.kill('SIGTERM'); await e; }
async function startServer() { srv = lancer({}); await srv.pret; }
async function stopServer() { if (!srv) return; await arreter(srv); srv = null; }

async function drag(page, from, to) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  for (let k = 1; k <= 6; k++) await page.mouse.move(from[0] + (to[0] - from[0]) * k / 6, from[1] + (to[1] - from[1]) * k / 6);
  await page.mouse.up(); await sleep(60);
}
const ed = (page, s) => page.evaluate(s);
// fenêtre d'une barrière : clic sur son vantail (60 % de la poignée A), carte centrée dessus (la liste des barrières du panneau a été retirée le 14/12)
async function ouvreB(page, k) { await page.keyboard.press('Escape'); const g = await ed(page, `ED.gates().find(g=>g.key==='${k}').g`), q = [g.h[0] + (g.a[0] - g.h[0]) * .6, g.h[1] + (g.a[1] - g.h[1]) * .6];
  await ed(page, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.x=${q[0]}+300/22;c.z=${q[1]};c.s=22;})()`); await sleep(120); const s = await ed(page, `ED.toScr(${q[0]},${q[1]})`); await page.mouse.click(s[0], s[1]); await sleep(150); }
// fenêtre « Attraction » (propriétaire 14/12) ouverte sur un onglet : bouton de l'en-tête, puis l'onglet
async function onglet(page, t) { await page.keyboard.press('Escape'); await page.click('#bAttr'); await page.click(`#mSel [data-atab="${t}"]`); await sleep(150); }
// Rails mobiles sur la carte (osmrides#64, #69) : un seul mécanisme (groupes de rails verrouillés, positions communes) ; clic = fenêtre modale ; glisser aimanté ;
// position ajoutée, cliquée sur la carte, renommée (nom proposé), redéplacée (glisser), supprimée ; deux rails choisis sur la carte puis verrouillés ; Origine
async function RAILS_UI(id, pn, rdn, ok, R) {
  const st = () => ed(pn, `JSON.stringify(ED.E('({OFF,PO:POS_ORDER,RA,RET,X:POSX.length})'))`), s0 = await st();
  const F = R.frame, W = (u, v) => [F.x + F.tx * u + F.vx * v, F.z + F.tz * u + F.vz * v];
  const scr = (r, d, f = .5) => { const k = Math.min(r.pts.length - 2, Math.floor((r.pts.length - 1) * f)), a = r.pts[k], b = r.pts[k + 1], t = (r.pts.length - 1) * f - k, m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return ed(pn, `ED.toScr(${W(m[0], m[1] - d).join(',')})`); };
  const esc = async () => { await pn.keyboard.press('Escape'); await sleep(80); };
  const m = R.rails.find(r => r.id === R.master), d0 = m.d;
  await pn.click(`#railsBox [data-rsel="${R.master}"]`); await sleep(300); // bouton du rail : carte centrée dessus, fenêtre ouverte
  ok(await ed(pn, `ED.modal()`) && await pn.isVisible('#mSel #bRAdd'), `rails ${id} : rail choisi dans le panneau, fenêtre modale (actions)`); await esc();
  { // passerelle de service d'un rail mobile (GAME.site.yard.catwalks) : écrite, relue par le moteur (CATW.yard), retour à aucune
    await ed(pn, `ED.rails.sel('${R.master}')`); await ed(pn, `ED.openSel()`);
    if (await ed(pn, `ED.E('SITE.kind')`) === 'wood') { // voie en bois : jamais de passerelle de service (bois-sans-passerelle) ; choix « sans objet », rien de dessiné
      ok(!(await pn.$('#mSel [data-rcw]')) && /sans objet/.test(await pn.textContent('#mSel')) && await ed(pn, `ED.E('CATW.yard.length')`) === 0, `rails ${id} : voie en bois : passerelle du rail « sans objet », aucune dessinée`); await esc();
    } else {
    ok(await pn.isVisible('#mSel [data-rcw="both"]') && (await pn.$$('#mSel [data-rcw]')).length === 4 && await pn.getAttribute('#mSel [data-rcw="none"]', 'aria-pressed') === 'true', `rails ${id} : choix de passerelle du rail (Aucune / Gauche / Droite / Les deux), aucune au départ`);
    await pn.click('#mSel [data-rcw="both"]'); await rdn();
    const cw1 = await ed(pn, `ED.draft().site.yard.catwalks`), n1 = await ed(pn, `ED.E('CATW.yard.length')`);
    ok(cw1 && cw1[R.master] === 'both' && n1 > 0 && await ed(pn, `ED.modal()`) && await pn.getAttribute('#mSel [data-rcw="both"]', 'aria-pressed') === 'true', `rails ${id} : passerelle « Les deux » écrite dans yard.catwalks, relue par le moteur, dessinée`, [cw1, n1]);
    await pn.click('#mSel [data-rcw="left"]'); await rdn();
    ok((await ed(pn, `ED.draft().site.yard.catwalks`))[R.master] === 'left' && await ed(pn, `ED.E('CATW.yard.length')`) > 0, `rails ${id} : passerelle à gauche`);
    await pn.click('#mSel [data-rcw="none"]'); await rdn();
    ok(!(await ed(pn, `(ED.draft().site||{}).yard&&ED.draft().site.yard.catwalks`)) && await ed(pn, `ED.E('CATW.yard.length')`) === 0, `rails ${id} : retour à aucune (clé retirée, plus rien de dessiné)`); await esc();
    }
  }
  const c0 = R.rails[0], ac = await scr(c0, c0.d);
  await pn.mouse.click(ac[0], ac[1]); await sleep(250);
  const G0 = await ed(pn, `ED.rails.groups()`), g0 = G0.find(g => g.rails.includes(c0.id));
  ok((await ed(pn, `ED.sel()&&ED.sel().id`)) === c0.id && await ed(pn, `ED.modal()`) && /Positions/.test(await pn.textContent('#mSel')) && !(await pn.$('#mSel input[type=number]')), `rails ${id} : clic sur la carte = ${c0.name} choisi, fenêtre modale avec ses positions, aucune valeur à saisir`);
  ok(g0.pos.every(q => g0.rails.every(r => typeof q.d[r] === 'number')), `rails ${id} : positions liées à chaque rail du bloc (${g0.rails.join(' + ')})`);
  await esc();
  // glisser vers l'axe de la position suivante (voie ou circuit), lâché à 0,4 m près : aimanté exactement
  const a = await scr(m, d0), tgt = m.axes.find(x => Math.abs(x.d - d0) > 1) || m.axes[0], b = await scr(m, tgt.d + .4);
  await drag(pn, a, b); await sleep(200);
  const gh = await ed(pn, `ED.rails.ghost()`), cn = await ed(pn, `ED.rails.conn()`);
  ok(gh && cn === tgt.label && !(await ed(pn, `ED.modal()`)), `rails ${id} : rail glissé et aimanté en face de « ${tgt.label} » (${cn}), sans fenêtre`);
  ok(!(await ed(pn, `!!ED.draft().site`)), 'rails : glisser seul n\'écrit rien');
  // position sans voie en face : ajoutée (fenêtre « Ajouter une position ici »), tag « non connecté »
  { const dX = Math.max(...m.axes.map(x => x.d)) + 4; await ed(pn, `ED.rails.setGhost(${m.car ? -dX - m.vo : dX})`); }
  ok((await ed(pn, `ED.rails.conn()`)) === null, 'rails : placement hors des voies = non connecté');
  await ed(pn, `ED.openSel()`); await pn.click('#mSel #bRAdd'); await rdn();
  const s1 = JSON.parse(await st()), D1 = await ed(pn, `ED.draft().site.yard.rails`), G1 = D1.groups.find(g => g.rails.includes(R.master)), n = G1.pos.length - 1;
  ok(s1.X === 1 && G1.pos.length === G0.find(g => g.rails.includes(R.master)).pos.length + 1 && G1.rails.every(r => typeof G1.pos[n].d[r] === 'number') && (await ed(pn, `ED.sel()&&ED.sel().pos`)) === n && await ed(pn, `ED.modal()`),
    `rails ${id} : position ajoutée pour tout le bloc (${G1.pos[n].name} : ${JSON.stringify(G1.pos[n].d)}), sans voie en face pour le moteur (X1), fenêtre de la position`);
  // nom proposé (aucune saisie)
  await pn.click('#mSel [data-rnm="Hors service"]'); await rdn();
  ok((await ed(pn, `ED.E('railsEd().car.find(q=>q.id==="X1").name')`)) === 'Hors service', 'rails : position renommée par un nom proposé (« Hors service »)');
  await esc();
  // clic sur la position dessinée : fenêtre de la position ; glisser la position = la redéplacer (aimant), enregistrée au lâcher
  { const P = await ed(pn, `ED.E('railsEd()')`), q = P.car.find(x => x.id === 'X1'), r = P.rails.find(x => x.id === R.master), dq = m.car ? -(q.c + r.vo) : q.c;
    await ed(pn, `ED.rails.sel('${R.master}')`); // clic sur un endroit de la position (tirets) qui n'est pas couvert par un rail
    for (const f of [.5, .25, .75, .1, .9, 0, 1]) { const pq = await scr(r, dq, f); await pn.mouse.click(pq[0], pq[1]); await sleep(250); if ((await ed(pn, `ED.sel()&&ED.sel().pos`)) === n) break; await esc(); await ed(pn, `ED.rails.sel('${R.master}')`); }
    ok((await ed(pn, `ED.sel()&&ED.sel().pos`)) === n && /Hors service/.test(await pn.textContent('#mSelT')), 'rails : clic sur la position sur la carte = fenêtre de la position');
    await esc(); const ax = m.axes[m.axes.length - 1], pt = await scr(r, ax.d + .3); await drag(pn, await scr(r, dq), pt); await rdn();
    const G2 = (await ed(pn, `ED.draft().site.yard.rails`)).groups.find(g => g.rails.includes(R.master));
    ok(Math.abs(G2.pos[n].d[R.master] - ax.d) < .01 && G2.pos[n].name === 'Hors service', `rails ${id} : position redéplacée en glissant, aimantée en face de « ${ax.label} »`); }
  await ed(pn, `ED.rails.sel('${R.master}')`); await ed(pn, `ED.openSel()`); await pn.click(`#mSel [data-rpos="${n}"]`); await sleep(150);
  await pn.click('#mSel #bRDel'); await rdn();
  ok(await st() === s0, 'rails : position supprimée (fenêtre) = comportement d\'origine (positions reprises du moteur à l\'identique)');
  if (R.lockable) { // pont à deux rails ou aiguillage coulissant : deux rails choisis sur la carte puis verrouillés ensemble (un bloc), puis déverrouillés
    const ra0 = await ed(pn, `ED.E('RM')`), R2 = await ed(pn, `ED.E('railsEd()')`), A = R2.rails[0], B = R2.rails[1];
    if (ra0) {
      const Gi = await ed(pn, `ED.rails.groups()`);
      ok(Gi.length === 2 && Gi.every(g => g.rails.length === 1 && g.pos.length >= 2), `rails ${id} : rails indépendants = deux groupes d'un rail, chacun ses positions (${Gi.map(g => g.rails[0] + ' : ' + g.pos.map(q => q.name).join('/')).join(' ; ')})`);
      await esc(); let p = await scr(A, A.d); await pn.mouse.click(p[0], p[1]); await sleep(200); await pn.click('#mSel #bRPick'); await sleep(150);
      ok(await ed(pn, `ED.rails.pick()&&!ED.modal()`), 'rails : « Ajouter un rail au groupe (sur la carte) »');
      p = await scr(B, B.d); await pn.mouse.click(p[0], p[1]); await sleep(250);
      ok(JSON.stringify(await ed(pn, `ED.sel().ids`)) === JSON.stringify([A.id, B.id]) && await pn.isVisible('#mSel #bRLockOn'), 'rails : deux rails choisis sur la carte (sélection multiple), « Verrouiller ces rails ensemble »');
      await pn.click('#mSel #bRLockOn'); await rdn();
      const D = await ed(pn, `ED.draft().site.yard.rails`);
      ok(!(await ed(pn, `ED.E('RM')`)) && D.groups.length === 1 && D.groups[0].rails.length === 2 && D.groups[0].pos.every(q => typeof q.d.circuit === 'number' && typeof q.d.garage === 'number'), `rails ${id} : verrouillés (un seul chariot), positions liées aux deux rails (${D.groups[0].pos.map(q => q.name).join(', ')})`);
      await ed(pn, `ED.rails.sel('${A.id}')`); await ed(pn, `ED.openSel()`); await pn.click('#mSel #bRLockOff'); await rdn();
      ok(!!(await ed(pn, `ED.E('RM')`)) && (await ed(pn, `ED.draft().site.yard.rails`)).groups.length === 2 && JSON.stringify(JSON.parse(await st()).OFF) === JSON.stringify(JSON.parse(s0).OFF), `rails ${id} : groupe défait (rails indépendants, rail du circuit escamotable, mêmes positions du chariot)`);
    } else {
      await ed(pn, `ED.rails.lock(false)`); await rdn(); ok(!!(await ed(pn, `ED.E('RM')`)), `rails ${id} : déverrouillés`);
      await ed(pn, `ED.rails.lock(true)`); await rdn(); ok(!(await ed(pn, `ED.E('RM')`)), `rails ${id} : verrouillés de nouveau`);
    }
  } else ok(R.rails.length === 1 || g0.rails.length === R.rails.length, `rails ${id} : ${R.rails.length > 1 ? 'rails toujours verrouillés ensemble (appareil)' : 'rail unique'}`);
  { // groupe de 3 rails (aucun appareil du moteur n'en a : logique de l'éditeur et format) : former le groupe, positions communes, défaire
    const R3 = { tol: .3, rails: [{ id: 'circuit', vo: 0, axes: [{ d: 0, label: 'circuit' }] }, { id: 'garage', vo: -3, axes: [{ d: 0, label: 'circuit' }, { d: 6, label: 'voie 1' }] }, { id: 'aux', vo: -6, axes: [{ d: 9, label: 'voie 2' }] }] };
    const D3 = [{ rails: ['circuit'], pos: [{ name: 'A', d: { circuit: 0 } }] }, { rails: ['garage'], pos: [{ name: 'G', d: { garage: 0 } }, { name: 'V1', d: { garage: 6 } }] }, { rails: ['aux'], pos: [{ name: 'V2', d: { aux: 9 } }] }];
    const M = await ed(pn, `ED.rails._merge(${JSON.stringify(R3)},${JSON.stringify(D3)},['circuit','garage','aux'])`);
    const g3 = M && M.length === 1 && M[0], v3 = g3 && S.validate({ site: { yard: { rails: { groups: M } } } });
    ok(g3 && g3.rails.join() === 'circuit,garage,aux' && g3.pos.every(q => Math.abs(q.d.garage - q.d.circuit - 3) < .01 && Math.abs(q.d.aux - q.d.circuit - 6) < .01) && g3.pos.length === 3 && v3 && !(v3.errors || []).length, `rails : groupe de 3 formé, positions communes aux 3 rails (${g3 && g3.pos.map(q => q.name).join(', ')}), format valide`);
    const Sp = await ed(pn, `ED.rails._split(${JSON.stringify(R3)},${JSON.stringify(M)},'aux')`);
    ok(Sp && Sp.length === 3 && Sp.every(g => g.rails.length === 1 && g.pos.length >= 1), `rails : groupe de 3 défait en 3 rails indépendants (${Sp && Sp.map(g => g.rails[0] + ' ' + g.pos.length).join(', ')})`); }
  await ed(pn, `ED.rails.revert()`); await rdn();
  ok(await st() === s0 && !(await ed(pn, `!!(ED.draft().site&&ED.draft().site.yard)`)), 'rails : Origine = GAME.site.yard retiré, comportement d\'origine');
}

(async () => {
  const backup = {}; for (const id of SITES) if (fs.existsSync(gp(id))) backup[id] = fs.readFileSync(gp(id), 'utf8');
  const LIEU_F = path.join(ROOT, 'lieux', 'parc', 'asterix', 'lieu.js'), lieuBak = fs.existsSync(LIEU_F) ? fs.readFileSync(LIEU_F, 'utf8') : null; // lieu.js du dépôt de jeu, rendu tel quel à la fin
  const browser = await chromium.launch(); let fail = 0;
  try {
    for (const id of ONLY ? [] : SITES) {
      if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); // part d'une attraction sans game.js
      const out = [], errors = [];
      const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
      await startServer();
      const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
      page.on('pageerror', e => errors.push(String(e.message || e)));
      page.on('console', m => { if (m.type() === 'error' && !/\.game\.js$|404/.test(((m.location() || {}).url || '') + m.text())) errors.push('console: ' + m.text()); });
      await page.goto(BASE + '/editor/?site=' + id);
      await page.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 30000 });
      // migration proposée seulement si le jeu fournit une salle (OSM.ctl ou SITE.booth) : sinon rien à reprendre
      ok((await page.isVisible('#secMig')) === !!(await ed(page, `ED.E('!!B0||!!defRoom()')`)), 'migration proposée (si le jeu fournit une salle)');
      // ── barrières (issue #37) : posées à la main, indépendantes, GAME.barriers 'b<n>' = {x, z, ang, len, open?, sw?} ──
      ok((await ed(page, `ED.gates().length`)) === 0 && !(await page.$('#gList')), 'sans game.js : aucune barrière (plus de calcul)');
      // anciennes clés (surcharge, suppression, ajout) : converties par le moteur, réécrites au format b<n> à la première modification
      const lg = await ed(page, `(()=>{const S=ED.E('SEG_IN'),q=S.P[1],r=S.P[0];ED.E('GM').barriers={entry:{x:r[0],z:r[1],a:{ang:10,len:1.5},b:{ang:100,len:1.5}},'fork:x:fork0':{off:true},'add:x:1':{x:q[0],z:q[1],a:{ang:0,len:2},b:{ang:-90,len:2}}};ED.E('reGates()');
        ED.refresh();return ED.gates().map(g=>[g.key,g.from,g.open]);})()`);
      ok(JSON.stringify(lg) === JSON.stringify([['b1', 'add:x:1', false], ['b2', 'entry', true]]), 'anciennes clés converties en barrières indépendantes ' + JSON.stringify(lg));
      await ouvreB(page, 'b2'); await page.click('#bDelGate'); await sleep(100);
      ok(JSON.stringify(await ed(page, `Object.keys(ED.draft().barriers)`)) === '["b1"]', 'première modification : fichier réécrit au format b<n> (ancienne entrée supprimée)');
      await ouvreB(page, 'b1'); await page.click('#bDelGate'); await sleep(100);
      ok(!(await ed(page, `!!ED.draft().barriers`)) && (await ed(page, `ED.gates().length`)) === 0, 'barrière supprimée (clé retirée de GAME)');
      // ajouter : bouton puis clic sur l'allée (milieu du premier tronçon de la file)
      const addOn = async (P) => { await page.click('#bAddGate'); await sleep(60); await ed(page, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.x=${P[0]};c.z=${P[1]};c.s=18;})()`); await sleep(150);
        const q = await ed(page, `ED.toScr(${P[0]},${P[1]})`); await page.mouse.click(q[0], q[1]); await sleep(150); };
      const M1 = await ed(page, `(()=>{const S=ED.E('SEG_IN'),d=Math.min(S.len*.5,12);let i=1;while(i<S.P.length-1&&S.C[i]<d)i++;const a=S.P[i-1],b=S.P[i],k=(d-S.C[i-1])/(S.C[i]-S.C[i-1]);return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];})()`);
      await addOn(M1);
      let b1 = await ed(page, `ED.draft().barriers&&ED.draft().barriers.b1`);
      ok(b1 && b1.len >= .2 && !b1.open && await ed(page, `ED.E('SEG_IN.bx.some(x=>x.b.key==="b1")')`), `barrière ajoutée en travers de l'allée (b1, pivot ${b1 && b1.x}, ${b1 && b1.z}, ${b1 && b1.len} m, fermée)`);
      // déplacer (glisser le pivot), tourner et allonger (poignée A)
      const s0 = await ed(page, `ED.E('cam.s')`);
      let p = await ed(page, `ED.toScr(${b1.x},${b1.z})`);
      await page.keyboard.down('Alt'); await drag(page, p, [p[0] + 30, p[1] + 18]); await page.keyboard.up('Alt'); // Alt : sans aimant
      let o = await ed(page, `ED.draft().barriers.b1`);
      ok(Math.abs(o.x - b1.x - 30 / s0) < .15 && Math.abs(o.z - b1.z - 18 / s0) < .15, `barrière b1 déplacée (${o.x}, ${o.z})`);
      const A = await ed(page, `(()=>{const g=ED.gates().find(g=>g.key==='b1').g;return {a:g.a,h:g.h};})()`);
      p = await ed(page, `ED.toScr(${A.a[0]},${A.a[1]})`); const hS = await ed(page, `ED.toScr(${A.h[0]},${A.h[1]})`);
      // x1,8 : l'allée de Zeus est large de 1 m dans les relevés récents (2,2 m avant) ; le décalage fixe de 8 px annulait l'allongement de 1,3
      await page.keyboard.down('Alt'); await drag(page, p, [hS[0] + (p[0] - hS[0]) * 1.8 + 8, hS[1] + (p[1] - hS[1]) * 1.8 - 8]); await page.keyboard.up('Alt');
      const o2 = await ed(page, `ED.draft().barriers.b1`);
      ok(Math.abs(o2.len - o.len) > .1 && o2.ang !== o.ang, `barrière b1 tournée et allongée (${o.ang}° ${o.len} m -> ${o2.ang}° ${o2.len} m)`);
      // remise en travers de l'allée (champs du panneau) : le test du jeu ci-dessous en dépend
      await ed(page, `(()=>{const s=ED.E('barPlace(${M1[0]},${M1[1]})'),o=ED.E('GM').barriers.b1;Object.assign(o,{x:s.x,z:s.z,ang:s.ang,len:s.len});ED.E('reGates()');})()`);
      // aimant des barrières (propriétaire, 20/11) : pivot écarté de 6 px du bord puis relâché → collé au bord ; bout du vantail amené à 6 px du bord opposé → collé en face
      { await ouvreB(page, 'b1'); ok(await ed(page, `ED.modal()`) && await page.isVisible('#mSel #bDelGate'), 'barrière cliquée sur la carte : fenêtre modale ouverte (actions)'); await page.keyboard.press('Escape'); await sleep(60); await ed(page, `(()=>{const o=ED.E('GM').barriers.b1,c=ED.E('cam');c.x=o.x;c.z=o.z;c.s=22;})()`); await sleep(120);
        const g0 = await ed(page, `ED.draft().barriers.b1`), n = [-Math.cos(g0.ang * Math.PI / 180), -Math.sin(g0.ang * Math.PI / 180)]; // vers l'extérieur de l'allée
        const ps = await ed(page, `ED.toScr(${g0.x},${g0.z})`); await drag(page, ps, [ps[0] + n[0] * 6, ps[1] + n[1] * 6]);
        const g1 = await ed(page, `ED.draft().barriers.b1`), e1 = await ed(page, `ED.E('edgeSnap(${g1.x},${g1.z},.02)')`);
        ok(e1 && e1.d < .02, `aimant : pivot glissé à 6 px du bord, collé au bord (${g1.x}, ${g1.z})`);
        const A1 = await ed(page, `(()=>{const g=ED.gates().find(g=>g.key==='b1').g;return g.a;})()`), op = e1.o, pa = await ed(page, `ED.toScr(${A1[0]},${A1[1]})`), po = await ed(page, `ED.toScr(${op[0]},${op[1]})`);
        // barrière à 60° de l'allée : bout amené à 5 px du bord opposé → angle du curseur gardé, longueur ajustée, bout sur le bord opposé (jamais de perpendiculaire imposée)
        const nn = [(op[0] - g1.x) / e1.w, (op[1] - g1.z) / e1.w], tt = [-nn[1], nn[0]], u60 = [nn[0] * Math.sin(Math.PI / 3) + tt[0] * Math.cos(Math.PI / 3), nn[1] * Math.sin(Math.PI / 3) + tt[1] * Math.cos(Math.PI / 3)];
        const L60 = await ed(page, `ED.E('(()=>{let bL=null,bd=1;for(let L=${e1.w * .8};L<8;L+=.005){const s=edgeSnap(${g1.x}+${u60[0]}*L,${g1.z}+${u60[1]}*L,.5);if(s&&s.d<bd){bd=s.d;bL=L;}if(bL&&s&&s.d>bd+.2)break;}return bL;})()')`), tgt = [g1.x + u60[0] * L60, g1.z + u60[1] * L60], cs = await ed(page, `ED.E('cam.s')`), dropW = [tgt[0] + u60[0] * 5 / cs, tgt[1] + u60[1] * 5 / cs];
        await drag(page, pa, await ed(page, `ED.toScr(${dropW[0]},${dropW[1]})`)); const g2 = await ed(page, `ED.draft().barriers.b1`), t2 = g2.ang * Math.PI / 180, end = [g2.x + Math.cos(t2) * g2.len, g2.z + Math.sin(t2) * g2.len];
        const aCur = Math.atan2(dropW[1] - g1.z, dropW[0] - g1.x) * 180 / Math.PI, eS = await ed(page, `ED.E('edgeSnap(${end[0]},${end[1]},.5)')`);
        ok(Math.abs(((g2.ang - aCur) % 360 + 540) % 360 - 180) < .3 && eS && eS.d < .03 && Math.hypot(end[0] - tgt[0], end[1] - tgt[1]) < .06 && Math.abs(g2.len - L60) < .05,
          `aimant : barrière à 60° de l'allée, angle gardé (${g2.ang}° / curseur ${aCur.toFixed(1)}°), bout collé au bord opposé (${g2.len} m, croisement à ${L60.toFixed(2)}, à ${eS && eS.d} m du bord, ${Math.hypot(end[0] - tgt[0], end[1] - tgt[1]).toFixed(2)} m de la cible ; allée ${e1.w} m)`);
        await drag(page, await ed(page, `ED.toScr(${end[0]},${end[1]})`), [po[0] + 3, po[1] - 2]); const g4 = await ed(page, `ED.draft().barriers.b1`), t4 = g4.ang * Math.PI / 180, e4 = [g4.x + Math.cos(t4) * g4.len, g4.z + Math.sin(t4) * g4.len];
        ok(Math.hypot(e4[0] - op[0], e4[1] - op[1]) < .3 && (await ed(page, `ED.E('edgeSnap(${e4[0]},${e4[1]},.5)')`)).d < .03, `aimant : en travers aussi possible (bout sur le bord opposé, ${g4.ang}°)`);
        await page.keyboard.down('Alt'); const ps2 = await ed(page, `ED.toScr(${g2.x},${g2.z})`); await drag(page, ps2, [ps2[0] + n[0] * 6, ps2[1] + n[1] * 6]); await page.keyboard.up('Alt');
        const g3 = await ed(page, `ED.draft().barriers.b1`), e3 = await ed(page, `ED.E('edgeSnap(${g3.x},${g3.z},1)')`); ok(e3 && e3.d > .1, `Alt maintenue : pivot posé librement (${e3 && e3.d} m du bord)`); }
      await ed(page, `(()=>{const s=ED.E('barPlace(${M1[0]},${M1[1]})'),o=ED.E('GM').barriers.b1;Object.assign(o,{x:s.x,z:s.z,ang:s.ang,len:s.len});ED.E('reGates()');})()`);
      // état initial : ouverte au début de la partie (case du panneau)
      await ouvreB(page, 'b1'); await page.check('#gOpen'); await sleep(80); await page.keyboard.press('Escape'); await sleep(60);
      ok((await ed(page, `ED.draft().barriers.b1.open`)) === true, 'b1 ouverte au début de la partie (open: true)');
      // deuxième barrière (raccourci de la première fourche, sinon fin de la file), puis supprimée et rajoutée
      const M2 = await ed(page, `(()=>{const L=ED.E('LOOPS'),S=L.length?L[0].short:ED.E('SEG_OUT'),P=S.P;return [(P[0][0]+P[1][0])/2,(P[0][1]+P[1][1])/2];})()`);
      await addOn(M2); ok(!!(await ed(page, `ED.draft().barriers.b2`)), 'deuxième barrière ajoutée (b2)');
      ok(!(await ed(page, `ED.modal()`)), 'barrière posée : pas de fenêtre (prête à glisser)');
      { const g = await ed(page, `ED.draft().barriers.b2`), q = await ed(page, `ED.toScr(${g.x},${g.z})`); await page.mouse.click(q[0], q[1]); await sleep(150); } // clic simple sur la barrière : fenêtre modale
      ok(await ed(page, `ED.modal()&&ED.sel().key==='b2'`) && !(await page.$('#mSel input[type=number]')), 'clic sur la barrière : fenêtre modale, sans valeur à saisir');
      await page.click('#bDelGate'); await sleep(80); ok(!(await ed(page, `!!ED.draft().barriers.b2`)) && !(await ed(page, `ED.modal()`)), 'b2 supprimée (fenêtre fermée)');
      await addOn(M2); const b2 = await ed(page, `ED.draft().barriers.b2`); ok(!!b2, 'b2 rajoutée (même clé)');
      // ── salle de contrôle ──
      // le jeu peut ne pas fournir de salle (SITE.booth retirée des parcs) : on la crée alors sur la carte, comme le fait le propriétaire
      const roomFromGame = !!(await page.$('#bSelRoom')) && !(await page.$('#bNewRoom'));
      if (!roomFromGame) { await ed(page, `ED.E('cam.x+=12;0')`); await page.click('#bNewRoom'); await sleep(100); await page.keyboard.press('Escape'); await sleep(80); } // créée à 12 m des barrières posées au centre de la carte (sinon le glisser saisit la barrière)
      await page.click('#bSelRoom'); await sleep(150); await page.keyboard.press('Escape'); await sleep(60); // accès rapide : salle choisie, fenêtre ouverte (fermée pour glisser la salle au centre)
      const r0 = await ed(page, `ED.rooms()[0]`), s1 = await ed(page, `ED.E('cam.s')`);
      p = await ed(page, `ED.toScr(${r0.x},${r0.z})`);
      await drag(page, p, [p[0] - 25, p[1] + 20]);
      let d = await ed(page, `ED.draft()`);
      ok(Array.isArray(d.controlRooms) && d.controlRooms.length === 1 && Math.abs(d.controlRooms[0].x - r0.x + 25 / s1) < .15, `salle ${roomFromGame ? 'reprise d\'OSM ou de SITE.booth' : 'créée sur la carte'} et déplacée (${d.controlRooms && d.controlRooms[0].x}, ${d.controlRooms && d.controlRooms[0].z})`);
      ok(await page.isHidden('#secMig'), 'migration faite');
      await page.click('#bSelRoom'); await sleep(150); await page.click('#mSel #bDelRoom2'); await sleep(80); await page.keyboard.press('Escape'); await sleep(60); // supprimer : fenêtre de la salle
      d = await ed(page, `ED.draft()`); ok(d.controlRooms.length === 0, 'salle supprimée');
      ok(await ed(page, `ED.E('beaconAt()===null&&boothLabelAt()===null')`), 'sans salle : ni gyrophare ni étiquette');
      await page.click('#bNewRoom'); await sleep(80);
      let r = await ed(page, `ED.rooms()[0]`);
      ok(r && r.w === 3.75, 'salle créée');
      p = await ed(page, `ED.toScr(${r.x},${r.z})`);
      const tgt = await ed(page, `ED.toScr(${r0.x + 1},${r0.z - .5})`);
      await page.click('#bSelRoom'); await sleep(100); await page.keyboard.press('Escape'); await sleep(60); p = await ed(page, `ED.toScr(${r.x},${r.z})`); const tg2 = await ed(page, `ED.toScr(${r0.x + 1},${r0.z - .5})`); void tgt;
      await drag(page, p, tg2);
      r = await ed(page, `ED.rooms()[0]`);
      const c = await ed(page, `(()=>{const r=ED.rooms()[0],t=r.angle*Math.PI/180,l=[r.w/2,r.d/2];return ED.toScr(r.x+l[0]*Math.cos(t)-l[1]*Math.sin(t),r.z+l[0]*Math.sin(t)+l[1]*Math.cos(t));})()`);
      await drag(page, c, [c[0] + 20, c[1] + 12]);
      const rw = await ed(page, `ED.rooms()[0]`);
      ok(rw.w > r.w + .5 && rw.d > r.d + .3, `salle redimensionnée (${r.w} x ${r.d} -> ${rw.w} x ${rw.d} m)`);
      const rh = await ed(page, `(()=>{const r=ED.rooms()[0],t=r.angle*Math.PI/180,l=[0,r.d/2+1.4];return ED.toScr(r.x+l[0]*Math.cos(t)-l[1]*Math.sin(t),r.z+l[0]*Math.sin(t)+l[1]*Math.cos(t));})()`);
      const rc = await ed(page, `ED.toScr(ED.rooms()[0].x,ED.rooms()[0].z)`);
      await drag(page, rh, [rc[0] + (rh[0] - rc[0]) * .2 + 60, rc[1] + (rh[1] - rc[1]) * .2]);
      const ra = await ed(page, `ED.rooms()[0]`);
      ok(Math.abs(ra.angle - rw.angle) > 20, `salle tournée (${rw.angle}° -> ${ra.angle}°)`);
      // ── profondeur des travées d'attente (GAME.board, issue #27) : calcul affiché, poignée glissée, valeur saisie, bornes, retour au calcul, réglée de nouveau (écrite) ──
      const D0 = await ed(page, `ED.depth()`);
      ok(!D0.game && D0.depth === D0.calc && !(await page.$('#side #depth')), `travées : calcul, plus de champ chiffré dans le panneau (08/12) (${D0.calc} m, ${D0.rows} rang(s))`);
      const dH = d => [D0.u.o[0] + D0.u.r[0] * d, D0.u.o[1] + D0.u.r[1] * d];
      const DL = Math.min(1.5, Math.max(.25, D0.max - D0.depth)); // quai court (Goudurix, 3,9 m) : la borne haute dépend du quai (osmrides#53)
      await ed(page, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${dH(D0.depth)[0]};cam.z=${dH(D0.depth)[1]};cam.s=22;0')`); await sleep(100);
      await drag(page, await ed(page, `ED.toScr(${dH(D0.depth).join(',')})`), await ed(page, `ED.toScr(${dH(D0.depth + DL).join(',')})`));
      let D1 = await ed(page, `ED.depth()`);
      ok(D1.game && Math.abs(D1.depth - Math.min(D0.max, D0.depth + DL)) < .15 && (await ed(page, `ED.draft().board.depth`)) === D1.depth && D1.rows >= D0.rows && await ed(page, `ED.sel().t==='depth'`), `travées : poignée glissée (${D0.depth} -> ${D1.depth} m, ${D1.rows} rangs)`);
      const setD = async v => { await ed(page, `ED.depthPose(${v})`); await sleep(80); return ed(page, `ED.depth()`); }; // poignée posée à v (comme la glisser)
      D1 = await setD(20); ok(D1.depth === D1.max && (await ed(page, `ED.draft().board.depth`)) === D1.max, `travées : borne haute (${D1.depth} m)`);
      D1 = await setD(.1); ok(D1.depth === D1.min && D1.rows === 1, `travées : borne basse, un rang (${D1.depth} m)`);
      await ed(page, `ED.openSel()`); await page.click('#mSel #bDepthAutoM'); await sleep(80); await page.keyboard.press('Escape'); await sleep(60); D1 = await ed(page, `ED.depth()`);
      ok(!(await ed(page, `'board' in ED.draft()`)) && D1.depth === D0.calc && !D1.game, 'travées : retour au calcul auto (clé retirée de GAME)');
      const DT = Math.round(Math.min(D0.max, D0.calc + 1.9) * 100) / 100; D1 = await setD(DT);
      ok(D1.depth === DT && D1.rows === Math.floor((DT - D1.min) / .6 + 1e-6) + 1 && await ed(page, `ED.E('GDEPTH===${DT}&&BWALK>=PGATE+GDEPTH+.5-.31')`), `travées : profondeur saisie ${DT} m, ${D1.rows} rangs (écrite)`);
      // ── zone d'attente du quai (GAME.boardAreas) ──
      await page.click('#bLookQuai'); await sleep(150); await page.click('#mSel #bQArea'); await sleep(150); await page.keyboard.press('Escape'); await sleep(60); // fenêtre du quai, puis zone d'attente
      const A0 = await ed(page, `ED.area()`);
      ok(A0.length >= 3 && !(await ed(page, `ED.areaEd()`)) && await ed(page, `ED.sel().t==='area'`), `zone d'attente calculée affichée (${A0.length} sommets)`);
      const back = await ed(page, `(()=>{const P=ED.area();let i=0,m=-1e9;P.forEach((q,j)=>{const l=ED.E('latA('+q[0]+','+q[1]+')');if(l>m){m=l;i=j;}});const b=ED.E('BAYS[0]');return {i,rx:b.rx,rz:b.rz};})()`);
      const s2 = await ed(page, `ED.E('cam.s')`), mv = [back.rx * 1.5 * s2, back.rz * 1.5 * s2];
      const dragV = async () => { const q = (await ed(page, `ED.area()`))[back.i], v = await ed(page, `ED.toScr(${q[0]},${q[1]})`); await drag(page, v, [v[0] + mv[0], v[1] + mv[1]]); return q; };
      let q0 = await dragV(), A1 = await ed(page, `ED.draft().boardAreas&&ED.draft().boardAreas[0]`);
      ok(A1 && A1.pts.length === A0.length && Math.abs(A1.pts[back.i][0] - q0[0] - back.rx * 1.5) < .15 && Math.abs(A1.pts[back.i][1] - q0[1] - back.rz * 1.5) < .15, `sommet ${back.i + 1} déplacé à la souris (${A1 && A1.pts[back.i]})`);
      const mid = await ed(page, `(()=>{const P=ED.area(),i=${back.i},r=P[(i+1)%P.length];return ED.toScr((P[i][0]+r[0])/2,(P[i][1]+r[1])/2);})()`);
      await drag(page, mid, [mid[0] + mv[0] * .4, mid[1] + mv[1] * .4]);
      let A2 = await ed(page, `ED.draft().boardAreas[0]`);
      ok(A2.pts.length === A0.length + 1 && await ed(page, `ED.sel().v===${back.i + 1}`), `sommet ajouté au milieu d'un bord (${A2.pts.length} sommets)`);
      await ed(page, `ED.openSel()`); await page.click('#bDelVtx'); await sleep(80); A2 = await ed(page, `ED.draft().boardAreas[0]`);
      ok(A2.pts.length === A0.length, 'sommet supprimé (bouton Supprimer le sommet)');
      await page.click('#bAreaAuto'); await sleep(80); await page.keyboard.press('Escape'); await sleep(60);
      ok(!(await ed(page, `'boardAreas' in ED.draft()`)) && !(await ed(page, `ED.areaEd()`)) && JSON.stringify(await ed(page, `ED.area()`)) === JSON.stringify(A0), 'retour au calcul auto (clé retirée de GAME)');
      q0 = await dragV(); A1 = await ed(page, `ED.draft().boardAreas[0]`);
      ok(await ed(page, `ED.E('BSLOTS.length===SEATS&&BSLOTS.every(s=>inA(s[0],s[2],.19))')`), 'éditeur : places d\'attente recalculées dans le polygone');
      // ── fin de file et aimant (issue #24) : repère de fin de file, sommet créé au milieu du bord le plus proche puis glissé près du point de fin de file (collé
      //    exactement), Alt maintenue (pas d'aimant), relâché de nouveau près du point (collé) ; ce polygone est écrit et vérifié dans le jeu (entrée sans saut)
      const V = await ed(page, `ED.viaEnd()`), via = await ed(page, `ED.E('(SITE.board.via||[]).slice(-1)[0]||null')`);
      ok(V && V.pts.length >= 2 && V.edges.length === 2 && (!via || Math.hypot(V.end[0] - via[0], V.end[1] - via[1]) < .01), `fin de file affichée (${V && V.end}, ${V && V.pts.length} points, allée ${V && V.w} m)`);
      const sPx = await ed(page, `ED.snapPx`);
      const em = await ed(page, `(()=>{const P=ED.area(),e=${JSON.stringify(V.end)};let i=0,m=1e9;P.forEach((q,j)=>{const r=P[(j+1)%P.length],d=Math.hypot((q[0]+r[0])/2-e[0],(q[1]+r[1])/2-e[1]);if(d<m){m=d;i=j;}});const r=P[(i+1)%P.length];return {i,s:ED.toScr((P[i][0]+r[0])/2,(P[i][1]+r[1])/2)};})()`);
      let es = await ed(page, `ED.toScr(${V.end[0]},${V.end[1]})`);
      await drag(page, em.s, [es[0] + 5, es[1] - 4]);
      let A3 = await ed(page, `ED.draft().boardAreas[0]`), vi = em.i + 1;
      ok(A3.pts.length === A1.pts.length + 1 && A3.pts[vi][0] === V.end[0] && A3.pts[vi][1] === V.end[1], `aimant : sommet créé collé au point de fin de file à 6 px (${A3.pts[vi]})`);
      es = await ed(page, `ED.toScr(${V.end[0]},${V.end[1]})`); const s3 = await ed(page, `ED.E('cam.s')`);
      await page.keyboard.down('Alt'); await drag(page, es, [es[0] + 6, es[1]]); await page.keyboard.up('Alt');
      A3 = await ed(page, `ED.draft().boardAreas[0]`);
      ok(Math.abs(A3.pts[vi][0] - V.end[0] - 6 / s3) < .03 && A3.pts[vi][1] === V.end[1], `Alt maintenue : sommet posé librement à 6 px (${A3.pts[vi]})`);
      es = await ed(page, `ED.toScr(${A3.pts[vi][0]},${A3.pts[vi][1]})`); const far = await ed(page, `ED.toScr(${V.end[0]},${V.end[1]})`);
      await drag(page, es, [far[0] + sPx + 6, far[1]]); A3 = await ed(page, `ED.draft().boardAreas[0]`);
      ok(!(A3.pts[vi][0] === V.end[0] && A3.pts[vi][1] === V.end[1]), `au-delà de ${sPx} px : pas d'aimant`);
      es = await ed(page, `ED.toScr(${A3.pts[vi][0]},${A3.pts[vi][1]})`);
      await drag(page, es, [far[0] - 3, far[1] + 7]); A3 = await ed(page, `ED.draft().boardAreas[0]`);
      ok(A3.pts[vi][0] === V.end[0] && A3.pts[vi][1] === V.end[1], `sommet glissé collé de nouveau au point de fin de file (${A3.pts[vi]})`);
      const eg = V.edges[0], egs = await ed(page, `ED.toScr(${eg[0]},${eg[1]})`), es2 = await ed(page, `ED.toScr(${V.end[0]},${V.end[1]})`);
      const egOk = Math.hypot(egs[0] - es2[0], egs[1] - es2[1]) > 2 * sPx + 4; // bord de l'allée assez loin du point de fin pour un test sans ambiguïté
      if (egOk) { await drag(page, es2, [egs[0] + 4, egs[1] + 4]); const A4 = await ed(page, `ED.draft().boardAreas[0]`);
        ok(A4.pts[vi][0] === eg[0] && A4.pts[vi][1] === eg[1], `aimant : bord de l'allée au bout de la file (${A4.pts[vi]})`);
        const eb = await ed(page, `ED.toScr(${eg[0]},${eg[1]})`); await drag(page, eb, [es2[0] + 2, es2[1] + 2]); }
      A3 = await ed(page, `ED.draft().boardAreas[0]`);
      ok(A3.pts[vi][0] === V.end[0] && A3.pts[vi][1] === V.end[1], 'polygone raccordé à la fin de file (écrit)');
      if (SHOT) { await ouvreB(page, 'b1'); await page.setViewportSize({ width: 800, height: 500 }); await sleep(600); await page.screenshot({ path: SHOT, type: 'jpeg', quality: 70 }); await page.setViewportSize({ width: 1200, height: 760 }); await sleep(300); await page.keyboard.press('Escape'); await sleep(60); }
      // ── entrée de la file (GAME.queueEntry, issue #39) : calcul affiché, poignée glissée (rechargement du cadre), champs, bornes, retour au calcul, réglée de nouveau (écrite) ──
      { const rdy = async () => { await sleep(400); await page.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(300); };
        const Q0 = await ed(page, `ED.qe()`);
        ok(!Q0.game && Q0.len === Q0.calc.len && !(await page.$('#qeBox, #qeLen, #qeAng')), `entrée : calcul, aucune valeur à saisir dans le panneau (propriétaire 08/12) (${Q0.calc.len} m à ${Q0.calc.ang}°)`);
        await ed(page, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${Q0.end[0]};cam.z=${Q0.end[1]};cam.s=18;0')`); await sleep(100);
        const t = (Q0.calc.ang + 25) * Math.PI / 180, L = Math.max(1.5, Q0.calc.len * .8), tg = [Q0.o[0] + Math.cos(t) * L, Q0.o[1] + Math.sin(t) * L];
        await drag(page, await ed(page, `ED.toScr(${Q0.end.join(',')})`), await ed(page, `ED.toScr(${tg.join(',')})`)); await rdy();
        let Q1 = await ed(page, `ED.qe()`), dq = await ed(page, `ED.draft().queueEntry`);
        ok(Q1.game && dq && Math.abs(dq.len - L) < .2 && Math.abs(((dq.ang - Q0.calc.ang - 25) % 360 + 540) % 360 - 180) < 2 && await ed(page, `ED.sel()&&ED.sel().t==='qe'`), `entrée : poignée glissée (${dq && dq.len} m à ${dq && dq.ang}°, retenu ${Q1.len} m)`);
        ok(await ed(page, `ED.E('(QS.link.length?QS.link[0]:ENTRY0).every((v,i)=>Math.abs(v-queueEntry().end[i])<.01)&&SITE.approach.every(a=>{const q=a.pts[a.pts.length-1],e=queueEntry().end;return Math.hypot(q[0]-e[0],q[1]-e[1])<.01;})')`), 'entrée : appliquée par le moteur (raccord et accès jusqu\'au bout)');
        const qTo = async (len, ang) => { const Qc = await ed(page, `ED.qe()`), a = ang * Math.PI / 180, tq = [Qc.o[0] + Math.cos(a) * len, Qc.o[1] + Math.sin(a) * len]; // glisser la poignée (seule façon de régler l'entrée, 08/12)
          await ed(page, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${(Qc.o[0] + tq[0]) / 2};cam.z=${(Qc.o[1] + tq[1]) / 2};cam.s=${len > 20 ? 9 : 18};0')`); await sleep(100);
          await drag(page, await ed(page, `ED.toScr(${Qc.end.join(',')})`), await ed(page, `ED.toScr(${tq.join(',')})`)); await rdy(); };
        await qTo(40, Q0.calc.ang);
        Q1 = await ed(page, `ED.qe()`); ok((await ed(page, `ED.draft().queueEntry.len`)) === 30 && Q1.len <= 30, `entrée : borne haute 30 m (retenu ${Q1.len} m${Q1.clamped ? ', ramené sur la surface praticable' : ''})`);
        ok(S.validate({ queueEntry: { len: 31, ang: 0 } }).errors.length === 1 && S.validate({ queueEntry: { len: 2, ang: 0, x: 1 } }).errors.length === 1 && !S.validate({ queueEntry: { len: 2, ang: -90 } }).errors.length, 'entrée : validation (bornes, clé inconnue)');
        await ed(page, `ED.openSel()`); await page.click('#mSel #bQeAutoM'); await rdy(); await page.keyboard.press('Escape'); Q1 = await ed(page, `ED.qe()`); // fenêtre de l'entrée (poignée choisie)
        ok(!(await ed(page, `'queueEntry' in ED.draft()`)) && !Q1.game && JSON.stringify(Q1.end) === JSON.stringify(Q0.end), 'entrée : retour au calcul auto (clé retirée de GAME)');
        const LS = Math.round((Q0.calc.len + 1) * 10) / 10, AS = Math.round(Q0.calc.ang + 10);
        await qTo(LS, AS);
        dq = await ed(page, `ED.draft().queueEntry`); ok(dq && Math.abs(dq.len - LS) < .2 && Math.abs(((dq.ang - AS) % 360 + 540) % 360 - 180) < 2 && !!(await ed(page, `ED.draft().barriers.b1`)), `entrée : réglée en glissant (${dq && dq.len} m à ${dq && dq.ang}°, écrite) ; barrières gardées`); }
      // ── diff puis sauvegarde ──
      await page.click('#bDiff'); await page.waitForSelector('#diff .a', { timeout: 5000 });
      const nAdd = await page.$$eval('#diff .a', e => e.length);
      ok(nAdd > 5 && !(await page.isDisabled('#bSave')), `diff affiché (${nAdd} lignes ajoutées)`);
      await page.click('#bSave'); await page.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 5000 });
      const exp = await ed(page, `ED.draft()`);
      ok(fs.existsSync(gp(id)) && fs.readFileSync(gp(id), 'utf8') === S.text(exp), 'lieux/parc/asterix/' + id + '.game.js écrit (JSON strict, normalisé)');
      ok(!(await ed(page, `ED.dirty`)), 'plus de modification en attente');
      await page.close();
      // ── redémarrage du serveur, relecture ──
      await stopServer(); await startServer();
      const p2 = await browser.newPage({ viewport: { width: 1200, height: 760 } });
      p2.on('pageerror', e => errors.push(String(e.message || e)));
      await p2.goto(BASE + '/editor/?site=' + id); await p2.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 30000 });
      const rd = await p2.evaluate(`ED.draft()`);
      ok(JSON.stringify(S.normalize(rd)) === JSON.stringify(S.normalize(exp)) && !(await p2.evaluate('ED.dirty')), 'relecture identique après redémarrage du serveur');
      ok(await p2.isHidden('#secMig'), 'pas de migration reproposée');
      await p2.close(); await stopServer();
      // ── jeu.html (file://) ──
      const jp = await browser.newPage({ viewport: { width: 1100, height: 760 } });
      jp.on('pageerror', e => errors.push('jeu: ' + String(e.message || e)));
      await jp.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
      await jp.waitForFunction(() => typeof gateList === 'function' && typeof render === 'function', null, { timeout: 30000 });
      await jp.evaluate(() => { localStorage.clear(); act('speed', 0); G.wx.next = 1e6; });
      const ov = exp.barriers.b1;
      const gj = await jp.evaluate(`(()=>{const g=gateList().find(x=>x.key==='b1');return g&&{h:g.g.h,a:g.g.a,open:g.g.open};})()`);
      const ea = [ov.x + Math.cos(ov.ang * Math.PI / 180) * ov.len, ov.z + Math.sin(ov.ang * Math.PI / 180) * ov.len];
      ok(gj && gj.open === true && Math.abs(gj.h[0] - ov.x) < 1e-6 && Math.abs(gj.h[1] - ov.z) < 1e-6 && Math.hypot(gj.a[0] - ea[0], gj.a[1] - ea[1]) < 1e-6, 'jeu : barrière b1 appliquée (pivot, position fermée, ouverte au départ)');
      ok(await jp.evaluate(`gateList().length===2&&!BARS[1].open`), 'jeu : b2 présente, fermée au départ');
      { const qj = await jp.evaluate(`queueEntry()`); ok(qj.game && qj.ang === exp.queueEntry.ang && qj.want === exp.queueEntry.len, `jeu : entrée de la file appliquée (${qj.len} m à ${qj.ang}°${qj.clamped ? ', ramenée sur la surface praticable' : ''})`); }
      const rj = await jp.evaluate(`ctlRooms()`), re = exp.controlRooms[0];
      ok(rj.length === 1 && ['x', 'z', 'angle', 'w', 'd'].every(k => rj[0][k] === re[k]), 'jeu : salle de contrôle appliquée');
      // dessin : couleur du local au centre de la salle (toits retirés, caméra sur la salle)
      const px = await jp.evaluate(`(()=>{const r=ctlRooms()[0];act('roof');cam.g=null;cam.follow=-1;cam.key='';cam.x=r.x;cam.z=r.z;cam.s=30;for(let i=0;i<60;i++)render(.05);
        const t=r.angle*Math.PI/180,lx=-r.w*.3,lz=-r.d*.3,X=(r.x+lx*Math.cos(t)-lz*Math.sin(t)-cam.x)*cam.s+VW/2,Z=(r.z+lx*Math.sin(t)+lz*Math.cos(t)-cam.z)*cam.s+VH/2;
        const d=ctx.getImageData(Math.round(X*DPR),Math.round(Z*DPR),1,1).data;return [d[0],d[1],d[2]];})()`);
      ok(Math.abs(px[0] - 0x3a) < 14 && Math.abs(px[1] - 0x43) < 14 && Math.abs(px[2] - 0x4f) < 14, `jeu : salle dessinée à sa nouvelle place (pixel ${px})`);
      // clic sur la carte : à mi-longueur du vantail ouvert de b1 = fermeture de b1 seule ; visiteurs arrêtés devant ; nouveau clic = ouverture
      const clk = async () => { const c = await jp.evaluate(`(()=>{const g=BARS[0];cam.g=null;cam.follow=-1;cam.key='';cam.x=g.h[0];cam.z=g.h[1];cam.s=24;render(.05);const e=g.t>.5?g.a:g.b,x=g.h[0]+(e[0]-g.h[0])*.6,z=g.h[1]+(e[1]-g.h[1])*.6,rc=cv.getBoundingClientRect();
        return {x:rc.left+(x-cam.x)*cam.s+VW/2,y:rc.top+(z-cam.z)*cam.s+VH/2};})()`); await jp.mouse.click(c.x, c.y); await sleep(100); };
      await clk(); ok(await jp.evaluate(`!BARS[0].open&&!BARS[1].open`), 'jeu : clic sur la carte = b1 fermée, b2 inchangée');
      const blk = await jp.evaluate(`(()=>{if(!G.open)act('open');G.crowd=3;for(let i=0;i<3000;i++)step(.05);const x=SEG_IN.bx.find(x=>x.b===BARS[0]);return {d:x&&x.d,past:G.queue.filter(v=>v.mode==='q'&&(v.e!==SEG_IN||SEG_IN.len-v.r>x.d)).length,wait:G.queue.filter(v=>v.mode==='q'&&v.e===SEG_IN).length};})()`);
      ok(blk.d != null && blk.past === 0 && blk.wait > 0, `jeu : b1 fermée, visiteurs arrêtés devant (${blk.wait}), aucun au-delà`);
      await clk(); ok(await jp.evaluate(`BARS[0].open`), 'jeu : nouveau clic = b1 ouverte');
      // logique : visiteurs qui entrent dans la file et la parcourent (barrière d'entrée ouverte, fourches ouvertes)
      const vis = await jp.evaluate(`(()=>{if(!G.open)act('open');for(let i=0;i<4000;i++){step(.05);}return {q:G.queue.filter(v=>v.mode==='q'&&(v.e!==SEG_IN||SEG_IN.len-v.r>SEG_IN.bx[0].d)).length};})()`);
      ok(vis.q > 0, `jeu : visiteurs au-delà de b1 rouverte (${vis.q})`);
      await jp.close();
      if (CHECK) {
        const r = (() => { try { return execFileSync(process.execPath, [path.join(ROOT, 'tools/check.js'), id], { encoding: 'utf8', env: process.env }); } catch (e) { return String(e.stdout || '') + 'FAIL'; } })();
        const last = r.trim().split('\n'), line = last.find(l => /offpath=/.test(l)) || '', gm = (r.match(/bars: [^|\n]*/) || [''])[0];
        ok(/\nPASS\s*$/.test('\n' + r.trim().split('\n').pop() + '\n') || /^PASS$/m.test(r), `check.js ${id} avec game.js : ${r.trim().split('\n').pop()} ${line.split(' (')[0]} ${line.match(/strollQ=\d+/) || ''} ${gm}`);
      }
      // zone d'attente appliquée : polygone, visiteurs à leur place dans le polygone, deux par portillon, évacuation depuis le polygone
      const jp2 = await browser.newPage({ viewport: { width: 1100, height: 760 } });
      jp2.on('pageerror', e => errors.push('jeu: ' + String(e.message || e)));
      await jp2.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
      await jp2.waitForFunction(() => typeof reBoard === 'function' && typeof render === 'function', null, { timeout: 30000 });
      const za = await jp2.evaluate(`(()=>{localStorage.clear();act('speed',0);G.wx.next=1e6;if(!G.open)act('open');for(const l of LOOPS)l.on=true;buildQueue();
        let n=0,out=0,wout=0;for(let i=0;i<6000;i++){step(.05);if(i%25)continue;G.plat.forEach((r,j)=>{if(r&&r.on){n++;const s=slotPos(j);if(!pipA(BAREA,s[0],s[2]))out++;}});
          for(const k of G.walkers)if(k.kind==='wait'&&k.i>BVIA.pre.length+1&&!pipA(BAREA,k.x,k.z))wout++;}
        const per=GUNITS.map((_,u)=>G.plat.filter((r,j)=>r&&r.on&&seatUnit(j).u===u).length),on=G.plat.filter(r=>r&&r.on).length+G.platR.filter(r=>r&&r.on).length;
        const travOn=G.platR.filter((r,j)=>r&&r.on&&BRES[j].t).length,travMax=Math.max(0,...BRES.filter((p,j)=>p.t&&G.platR[j]&&G.platR[j].on).map(p=>latA(p[0],p[2])-PGATE));
        const res=G.platR.filter(r=>r&&r.on).length,resOut=BRES.filter(p=>!inA(p[0],p[2],.19)).length,V=boardViaEnd(),eJump=BVIA.e?Math.hypot(BVIA.e[0]-V.end[0],BVIA.e[1]-V.end[1]):-1;
        const wIn=G.walkers.filter(k=>k.kind==='wait'&&pipA(BAREA,k.x,k.z)).length;act('evac');const ev=G.walkers.filter(k=>k.kind==='evac'&&k.pe>0&&pipA(BAREA,k.pts[0][0],k.pts[0][2])).length;
        return {pts:BAREA,n,out,wout,per,on:on+wIn,ev,cap:GPR>1?S_COLS:CSEATS,left:G.plat.filter(r=>r).length+G.platR.filter(r=>r).length,res,nres:BRES.length,resOut,eJump,gd:GDEPTH,trav:BRES.filter(p=>p.t).length,travOn,travMax};})()`);
      ok(JSON.stringify(za.pts) === JSON.stringify(exp.boardAreas[0].pts), 'jeu : zone d\'attente appliquée (polygone de game.js)');
      ok(za.n > 0 && za.out === 0 && za.wout === 0, `jeu : visiteurs dans le polygone (${za.n} relevés à leur place, ${za.out} hors du polygone ; en marche : ${za.wout} hors)`);
      ok(za.per.every(c => c <= za.cap) && za.on > 0, `jeu : visiteurs par portillon ${za.per.join(' ')} (au plus ${za.cap})`);
      ok(za.ev === za.on && za.left === 0, `jeu : évacuation depuis le polygone (${za.ev} / ${za.on})`);
      ok(za.nres > 0 && za.res > 0 && za.resOut === 0, `jeu : la zone d'attente se remplit (réserve : ${za.res} visiteurs sur ${za.nres} places, toutes dans le polygone)`);
      ok(za.eJump >= 0 && za.eJump < .45, `jeu : entrée dans le polygone au point de fin de file (écart ${za.eJump.toFixed(2)} m)`);
      ok(za.gd === exp.board.depth && za.trav > 0 && za.travOn > 0 && za.travMax <= exp.board.depth - .4 + .01, `jeu : travées de ${za.gd} m, visiteurs dans les rangs ajoutés (${za.travOn} sur ${za.trav} places, ${za.travMax.toFixed(2)} m des portillons au plus)`);
      await jp2.close();
      // travées réglées sans zone éditée (GAME.boardAreas retiré dans la page) : rangs supplémentaires remplis, visiteurs à la profondeur choisie, évacuation
      const jp3 = await browser.newPage({ viewport: { width: 1100, height: 760 } });
      jp3.on('pageerror', e => errors.push('jeu: ' + String(e.message || e)));
      await jp3.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
      await jp3.waitForFunction(() => typeof reBoard === 'function' && typeof render === 'function', null, { timeout: 30000 });
      const zc = await jp3.evaluate(`(()=>{localStorage.clear();act('speed',0);G.wx.next=1e6;delete GM.boardAreas;reBoard();if(!G.open)act('open');for(const l of LOOPS)l.on=true;buildQueue();
        let mx=0,n=0,bad=0;for(let i=0;i<6000;i++){step(.05);if(i%25)continue;G.platR.forEach((r,j)=>{if(r&&r.on){n++;const l=latA(BRES[j][0],BRES[j][2])-PGATE;mx=Math.max(mx,l);if(!BRES[j].t||l>GDEPTH-.39)bad++;}});}
        const on=G.platR.filter(r=>r&&r.on).length;act('evac');for(let i=0;i<800;i++)step(.05);
        return {gd:GDEPTH,rows:GROWS,nres:BRES.length,n,mx,bad,on,left:G.plat.filter(r=>r).length+G.platR.filter(r=>r).length+G.walkers.filter(k=>k.kind==='wait').length};})()`);
      ok(zc.gd === exp.board.depth && zc.nres > 0 && zc.n > 0 && zc.bad === 0 && zc.left === 0, `jeu sans zone éditée : ${zc.rows} rangs, réserve dans les travées (${zc.n} relevés, ${zc.mx.toFixed(2)} m au plus, ${zc.bad} hors travée), évacuation (${zc.left} restant)`);
      await jp3.close();
      // ── paramètres de l'attraction (lot 3, D9) : GAME.site ──
      //    formulaire : couleur d'un train, nombre de trains (retrait puis ajout), sous-type ; brouillon conservé au rechargement du jeu en cadre ; valeur hors bornes
      //    signalée et refusée par le serveur, Origine ; sauvegarde, relecture après redémarrage, effet dans jeu.html (SITE fusionné) ; clé hors liste refusée
      {
        await startServer();
        const ps = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        ps.on('pageerror', e => errors.push('site: ' + String(e.message || e)));
        await ps.goto(BASE + '/editor/?site=' + id);
        // jeu en cadre rechargé et stable (un champ peut déclencher deux rechargements rapprochés) : prêt, puis toujours prêt 700 ms plus tard
        const rdy = async () => { for (;;) { await ps.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(700); if (await ps.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
        await rdy();
        const base = await ed(ps, `JSON.parse(ED.E('JSON.stringify(SITE_BASE)'))`), n0 = base.trains.length;
        const prior = await ed(ps, `JSON.stringify(ED.draft())`), hadSite = 'site' in JSON.parse(prior);
        await onglet(ps, 'gen'); ok(!hadSite && await ed(ps, `document.querySelectorAll('#siteBox .fld.mod').length`) === 0, 'attraction : formulaire sans surcharge au départ (valeurs de SITE)');
        // brouillon non enregistré (profondeur des travées) : doit survivre au rechargement du cadre
        const dmax = await ed(ps, `ED.depth().max`), d0 = await ed(ps, `ED.depth().depth`), dnew = Math.round((d0 > 1 ? d0 - 0.2 : d0 + 0.2) * 100) / 100;
        await ed(ps, `ED.depthPose(${dnew})`); await sleep(100);
        // couleur du premier train (fenêtre « Attraction », onglet « Trains »)
        await onglet(ps, 'trains'); await ps.selectOption('.trow[data-i="0"] [data-tf="col"]', '#5a3f6b'); await rdy();
        ok(await ed(ps, `ED.E('SITE.trains[0].col')`) === '#5a3f6b' && await ed(ps, `ED.E('trains[0].col')`) === '#5a3f6b', 'attraction : couleur du train 1 appliquée au jeu en cadre (SITE et train)');
        ok(await ed(ps, `ED.draft().site.trains.length`) === n0 && await ed(ps, `ED.draft().board.depth`) === dnew, 'attraction : brouillon (travées) conservé au rechargement du jeu');
        ok(await ed(ps, `document.querySelectorAll('#siteBox .fld.mod').length`) === 1, 'attraction : champ modifié mis en évidence (liste des trains)');
        // nombre de trains : un de moins, puis un de plus (copie du dernier)
        await ps.click(`[data-tdel="${n0 - 1}"]`); await rdy();
        ok(await ed(ps, `ED.E('trains.length')`) === n0 - 1 && await ed(ps, `ED.draft().site.trains[0].col`) === '#5a3f6b', `attraction : ${n0 - 1} train(s) dans le jeu`);
        await ps.click('#bTAdd'); await rdy();
        const nAddT = await ed(ps, `ED.E('trains.length')`);
        ok(nAddT === n0 || (nAddT === n0 - 1 && (await ed(ps, `document.getElementById('bUndoSite')`)) === null), `attraction : train ajouté (${nAddT} trains)`);
        // trains : palette sobre (listes, pas de sélecteur libre), trains de SITE repris à l'identique à la première modification, bouton « Écrire dans le fichier », Origine
        ok(await ed(ps, `document.querySelectorAll('.trow input[type=color]').length`) === 0 && await ed(ps, `document.querySelector('.trow [data-tf=col]').tagName`) === 'SELECT', 'trains : couleurs choisies dans une liste (palette), pas de sélecteur libre');
        ok(await ed(ps, `JSON.stringify(ED.draft().site.trains.slice(1,${n0 - 1}).map(t=>[t.name,t.col,t.col2,t.wear]))`) === JSON.stringify(base.trains.slice(1, n0 - 1).map(t => [t.name, t.col, t.col2, t.wear])), 'trains : trains non modifiés repris de SITE à l\'identique dans le brouillon');
        await ps.click('[data-rev="trains"]'); await rdy();
        ok(await ed(ps, `ED.draft().site === undefined || ED.draft().site.trains === undefined`) && await ed(ps, `document.getElementById('bTWrite').disabled`) === false, 'trains : Origine retire la surcharge, bouton « Écrire dans le fichier » disponible');
        await ps.click('#bTWrite'); await rdy();
        ok(await ed(ps, `JSON.stringify(ED.draft().site.trains)`) === JSON.stringify(base.trains.map(t => Object.assign({ name: t.name, col: t.col, col2: t.col2, wear: t.wear }, t.lane != null ? { lane: t.lane } : {}))), 'trains : « Écrire dans le fichier » reprend SITE à l\'identique');
        await ps.selectOption('.trow[data-i="0"] [data-tf="col"]', '#5a3f6b'); await rdy();
        // hauteurs du circuit (GAME.profile, osmrides#53 lot 2) : origine affichée, profil de départ, point déplacé, ajouté, supprimé, segment droit, bornes, gare gardée, dropAfter, Origine
        { const PF = 'ED.prof', pj = s => ed(ps, s), L0 = await pj(`ED.E('PROF.L0')`), stMid = await pj(`ED.E('(TAG.st0+TAG.st1)/2')`), hSt0 = await pj(`ED.E('hAt((TAG.st0+TAG.st1)/2)')`);
          ok(!(await pj(`ED.prof.on()`)) && !(await pj(`ED.E('PROF.on')`)) && await pj(`!!document.getElementById('bHaut')`), 'hauteurs : origine, aucun profil : jeu inchangé (« Régler les hauteurs » : bloc hauteurs)');
          ok(!(await pj(`'profile' in ED.draft()`)) && Math.abs((await pj(`ED.E('L')`)) - L0) < 1e-6, 'hauteurs : sans GAME.profile, longueur du circuit d\'origine');
          await pj(`ED.prof.init()`); await rdy();
          const P1 = await pj(`ED.draft().profile`), dev = await pj(`ED.E('Math.max(...PROF.s0.map((s,i)=>Math.abs(PROF.h(s)-PROF.h0[i])))')`);
          ok(Array.isArray(P1) && P1.length >= 2 && P1.length <= S.PROF.n[1] && await pj(`ED.E('PROF.on')`) && dev < 1, `hauteurs : profil de départ (${P1.length} points) fidèle à l'origine (écart max ${dev.toFixed(2)} m)`);
          ok(Math.abs((await pj(`ED.E('hAt((TAG.st0+TAG.st1)/2)')`)) - hSt0) < .01, 'hauteurs : gare gardée à sa hauteur');
          // sommet abaissé de 4 m (point le plus haut hors zones figées)
          const iTop = P1.reduce((b, q, i) => q[1] > P1[b][1] ? i : b, 0), hTop = P1[iTop][1], sTop = P1[iTop][0], Lb = await pj(`ED.E('L')`), hb = await pj(`ED.E('Math.max(...Array.from({length:Math.floor(L)},(_,i)=>hAt(i)))')`);
          ok(await pj(`ED.prof.set(${iTop},${sTop},${hTop - 4})`), 'hauteurs : point déplacé (saisie)'); await rdy();
          ok(Math.abs((await pj(`ED.draft().profile[${iTop}][1]`)) - (hTop - 4)) < .01 && Math.abs((await pj(`ED.E('PROF.h(${sTop})')`)) - (hTop - 4)) < .05, `hauteurs : point le plus haut abaissé de 4 m, appliqué au jeu (max ${hb.toFixed(1)} -> ${(await pj(`ED.E('Math.max(...Array.from({length:Math.floor(L)},(_,i)=>hAt(i)))')`)).toFixed(1)} m)`);
          ok(Math.abs((await pj(`ED.E('hAt((TAG.st0+TAG.st1)/2)')`)) - hSt0) < .01, 'hauteurs : gare toujours à sa hauteur');
          const lift1 = await pj(`ED.E('TAG.lift1')`), dd = await pj(`ED.E('(()=>{const a=TAG.lift1;for(let s=a;s<=a+150&&s<L-6;s+=.5)if(hAt(s)-hAt(s+5)>=1)return +(s-a).toFixed(1);return null;})()')`);
          ok(lift1 == null || dd === await pj(`ED.E('DEDUIT.dropAfter')`), `hauteurs : dropAfter déduit du profil effectif (${dd} m)`);
          // point ajouté (clic) sur la courbe, hors zones figées et des autres points
          const fixes = await pj(`ED.prof.info().fix`), Pcur = await pj(`ED.draft().profile`);
          let sAdd = null; for (let s = 5; s < L0 - 5; s += 3.7) if (!fixes.some(f => s >= f[0] - 1 && s <= f[1] + 1) && Pcur.every(q => Math.abs(q[0] - s) > 3)) { sAdd = Math.round(s * 10) / 10; break; }
          ok(sAdd != null && await pj(`ED.prof.add(${sAdd})`), 'hauteurs : point ajouté'); await rdy();
          ok(await pj(`ED.draft().profile.length`) === Pcur.length + 1 && await pj(`ED.draft().profile.some(q=>q[0]===${sAdd})`), `hauteurs : ${Pcur.length + 1} points`);
          const iA = await pj(`ED.draft().profile.findIndex(q=>q[0]===${sAdd})`);
          ok(await pj(`ED.prof.set(${iA},${sAdd},${(await pj(`ED.draft().profile[${iA}][1]`))},true)`), 'hauteurs : segment droit'); await rdy();
          ok(await pj(`ED.draft().profile[${iA}][2]`) === 'lin' && await pj(`ED.E('PROF.on')`), 'hauteurs : segment droit écrit (lin)');
          await pj(`ED.prof.del(${iA})`); await rdy();
          ok(await pj(`ED.draft().profile.length`) === Pcur.length && !(await pj(`ED.draft().profile.some(q=>q[0]===${sAdd})`)), 'hauteurs : point supprimé');
          // bornes : hauteur limitée à 80 m par l'éditeur, refusée par le serveur au-delà ; pente d'alerte
          ok(await pj(`ED.prof.set(${iTop},${sTop},500)`), 'hauteurs : valeur saisie hors bornes ramenée à la borne'); await rdy();
          ok(await pj(`ED.draft().profile[${iTop}][1]`) === 80, 'hauteurs : borne haute 80 m');
          const bP = await pj(`fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{profile:[[0,0],[10,200]]}})}).then(r=>r.json()).then(j=>j.ok===false&&/hauteur/.test(j.error||JSON.stringify(j)))`);
          ok(bP === true, 'hauteurs : serveur refuse une hauteur hors bornes');
          const vv = S.validate({ profile: [[0, 0], [10, 50], [20, 0]] }, { profileL: 1000 }), vo = S.validate({ profile: [[0, 0], [0.5, 1]] }, { profileL: 1000 }), vs = S.validate({ profile: [[0, 0], [10, 1]] }, { profileL: 5 });
          ok(JSON.stringify(vv).includes('pente') && JSON.stringify(vo).includes('au moins') && JSON.stringify(vs).includes('longueur'), 'hauteurs : pente d\'alerte, écart minimal, longueur du circuit (validation)');
          const vf = S.validate({ profile: [[0, 0], [10, 1]] }, { profileL: 1000, faisa: { bloque: true, sOrig: 130, vMin: 0, vmin: 3 } }); ok(JSON.stringify(vf).includes('infaisable'), 'hauteurs : circuit infaisable signalé (validation)');
          await ps.click('#bProfRev'); await rdy();
          ok(!(await pj(`'profile' in ED.draft()`)) && !(await pj(`ED.E('PROF.on')`)) && Math.abs((await pj(`ED.E('L')`)) - L0) < 1e-6 && Math.abs((await pj(`ED.E('hAt(${stMid})')`)) - hSt0) < 1e-6, 'hauteurs : Origine retire GAME.profile, jeu d\'origine'); }
        // couleurs de la voie (GAME.site.track / trough) : champ, application au jeu, Origine
        { const tk = await ed(ps, `ED.E('SITE.kind')`), key = tk === 'bob' ? 'trough.lo' : 'track.spine'; if (tk !== 'wood') await onglet(ps, 'look'); const has = await ps.$(`#siteBox input[data-p="${key}"]`);
          if (has) { const v0 = await ed(ps, `ED.E('JSON.stringify(SITE.${key})')`); await ps.fill(`#siteBox input[data-p="${key}"]`, '#336699'); await ps.dispatchEvent(`#siteBox input[data-p="${key}"]`, 'change'); await rdy();
            ok(await ed(ps, `JSON.stringify(ED.E('SITE.${key}'))`) !== v0 && /336699|51,102,153/.test(await ed(ps, `JSON.stringify(ED.E('SITE.${key}'))`)) && !!(await ed(ps, `ED.draft().site.${key.split('.')[0]}`)), `voie : couleur ${key} réglée dans l'éditeur et appliquée au jeu`);
            await ps.click(`#siteBox [data-rev="${key}"]`); await rdy(); ok(await ed(ps, `JSON.stringify(ED.E('SITE.${key}'))`) === v0 && !(await ed(ps, `'track' in (ED.draft().site||{})||'trough' in (ED.draft().site||{})`)), 'voie : Origine rend la couleur d\'origine'); } }
        // sous-type
        const k1 = base.kind === 'steel' ? 'wood' : 'steel';
        await onglet(ps, 'gen'); await ps.selectOption('#siteBox select[data-p="kind"]', k1); await rdy();
        ok(await ed(ps, `ED.E('SITE.kind')`) === k1 && await ed(ps, `ED.draft().site.kind`) === k1 && await ed(ps, `ED.E('BOB===(SITE.kind==="bob")&&STL===(SITE.kind==="steel")')`), `attraction : sous-type ${base.kind} -> ${k1} appliqué`);
        // valeur hors bornes (curseur borné : impossible dans la fenêtre ; brouillon forcé) : signalée par la validation, refusée par le serveur
        await onglet(ps, 'phys'); await ed(ps, `(()=>{const M=ED.E('GM');M.site=M.site||{};M.site.phys=Object.assign({},M.site.phys,{roll:5});ED.refresh();})()`); await sleep(200);
        ok(/phys\.roll/.test(await ed(ps, `document.getElementById('valBox').textContent`)), 'attraction : valeur hors bornes signalée (validation)');
        const bad = await ed(ps, `fetch('/api/game/parc/asterix/${id}',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:ED.draft()})}).then(r=>r.status)`);
        const bad2 = await ed(ps, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{kind:'wood',segs:[1]}}})}).then(r=>r.json()).then(j=>j.ok===false&&/segs/.test(j.errors.join()))`);
        const bad3 = await ed(ps, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{trains:[{name:'x',col:'rouge',col2:'#000000',wear:3}],car:{n:99}}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=2)`);
        ok(bad === 422 && bad2 === true && bad3 === true, `attraction : serveur refuse hors bornes (${bad}), clé hors liste, couleur invalide`);
        await ps.click('#siteBox [data-rev="phys.roll"]'); await rdy();
        ok(await ed(ps, `'phys' in (ED.draft().site||{})`) === false && await ed(ps, `ED.E('PH.roll')`) === (base.phys.roll), 'attraction : Origine revient à la valeur d\'origine (surcharge retirée)');
        // valeur valable : traînée
        const dr1 = Math.round(base.phys.drag * 1.5 * 1e4) / 1e4; // curseur au pas de 0,0001
        await ps.evaluate(v => { const el = document.querySelector('#siteBox input[data-p="phys.drag"]'); el.value = v; el.dispatchEvent(new Event('change')); }, String(dr1)); await rdy();
        ok(await ed(ps, `ED.E('PH.drag')`) === dr1, `attraction : physique modifiée (traînée ${dr1})`);
        await ps.click('#bDiff'); await ps.waitForSelector('#diff .a', { timeout: 30000 }).catch(async e => { throw new Error(errors.join(' ; ') + out.slice(-1).join(' // ') + await ed(ps, `' ready='+ED.ready+document.getElementById('mMsg').textContent`)); });
        ok(/"site"/.test(await ed(ps, `document.getElementById('diff').textContent`)), 'attraction : diff lisible (clé site)');
        await ps.click('#bSave'); await ps.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
        const expS = await ed(ps, `ED.draft()`), txt = fs.readFileSync(gp(id), 'utf8');
        ok(txt === S.text(expS) && S.parse(txt).site.trains[0].col === '#5a3f6b' && S.parse(txt).site.kind === k1, 'attraction : lieux/parc/asterix/' + id + '.game.js écrit avec "site"');
        await ps.close(); await stopServer(); await startServer();
        const p3 = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        p3.on('pageerror', e => errors.push('site: ' + String(e.message || e)));
        await p3.goto(BASE + '/editor/?site=' + id); await p3.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 });
        ok(JSON.stringify(S.normalize(await p3.evaluate(`ED.draft()`))) === JSON.stringify(S.normalize(expS)) && !(await p3.evaluate('ED.dirty')) && (await onglet(p3, 'gen'), await p3.evaluate(`document.querySelectorAll('#siteBox .fld.mod').length`)) >= 1 && (await onglet(p3, 'trains'), await p3.evaluate(`document.querySelectorAll('#siteBox .fld.mod').length`)) >= 1, 'attraction : relecture identique après redémarrage, champs modifiés en évidence');
        await p3.close(); await stopServer();
        // jeu.html (file://) : SITE fusionné
        const jq = await browser.newPage({ viewport: { width: 1100, height: 760 } });
        jq.on('pageerror', e => errors.push('jeu site: ' + String(e.message || e)));
        await jq.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
        await jq.waitForFunction(() => typeof reBoard === 'function' && typeof render === 'function', null, { timeout: 30000 });
        const jg = await jq.evaluate(`(()=>{localStorage.clear();act('speed',0);G.wx.next=1e6;for(let i=0;i<400;i++)step(.05);render(.05);return {kind:SITE.kind,c:SITE.trains[0].col,n:SITE.trains.length,nt:trains.length,tc:trains[0].col,drag:PH.drag,car:SITE.car.len};})()`);
        ok(jg.kind === k1 && jg.c === '#5a3f6b' && jg.tc === '#5a3f6b' && jg.n === jg.nt && jg.drag === dr1 && jg.car === base.car.len, `attraction : SITE fusionné dans le jeu (kind ${jg.kind}, ${jg.n} trains, train 1 ${jg.c}, traînée ${jg.drag})`);
        await jq.close();
      }
      // ── réglages de SITE de 0.3.0 (osmrides#53, lot 1) : objectif, caméra, freins de bloc par zone, valeurs déduites, gyrophare, horaires du lieu ──
      //    écrits dans GAME.site / GAME.controlRooms / lieu.js, appliqués dans le jeu ; hors bornes refusé ; lieu.js retiré à la fin
      {
        await startServer();
        const pn = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        pn.on('pageerror', e => errors.push('lot1: ' + String(e.message || e)));
        await pn.goto(BASE + '/editor/?site=' + id);
        const rdn = async () => { for (;;) { await pn.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(700); if (await pn.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
        await rdn();
        const nb = await ed(pn, `ED.E('BLK.length')`), ded = await ed(pn, `JSON.stringify(ED.E('DEDUIT'))`), ls0 = await ed(pn, `ED.E('LS')`);
        // objectif
        const g1 = 780; await onglet(pn, 'gen'); await pn.evaluate(v => { const el = document.querySelector('#siteBox [data-n="goal"]'); el.value = v; el.dispatchEvent(new Event('change')); }, String(g1)); await rdn(); await pn.keyboard.press('Escape'); // fenêtre « Attraction », onglet « Général » (curseur au pas de 10)
        ok(await ed(pn, `ED.draft().site.goal`) === g1 && await ed(pn, `ED.E('SITE.goal')`) === g1, `lot 1 : objectif ${g1} écrit dans GAME.site et appliqué`);
        // caméra : ajout (carte cadrée puis « Enregistrer la caméra ici » ; bloc complet : tools/editor-test-cameras.js)
        const nc = await ed(pn, `ED.E('Object.keys(CAMS).length')`); await pn.click('#bVueSel'); await pn.click('#bCamAdd'); await pn.click('#bCamSave'); await rdn();
        ok(await ed(pn, `ED.E('Object.keys(CAMS).length')`) === nc + 1 && await ed(pn, `Object.keys(ED.draft().site.cams).length`) === nc, 'lot 1 : caméra ajoutée (carte cadrée, toutes les caméras de SITE reprises)');
        await pn.keyboard.press('Escape'); await pn.click('#bCamRev'); await rdn(); await pn.click('#bVueSel'); await sleep(100);
        // cadrage (osmrides#53, GAME.site.view) : rectangles sur la carte, déplacés et dimensionnés à la souris, emprise de l'attraction, Origine ; première modification = valeurs de SITE reprises
        {
          const V0 = JSON.parse(await ed(pn, `JSON.stringify(ED.E('VIEW'))`)), B0 = JSON.parse(await ed(pn, `JSON.stringify(ED.E('SITE_BASE.view||null'))`));
          ok(await pn.isVisible('#cadrageBox') && await pn.isDisabled('#bVueRev') && !(await ed(pn, `(ED.draft().site||{}).view`)), `cadrage ${id} : section affichée, origine (SITE.view), rien d'écrit`);
          await pn.click('#bVueSel'); await sleep(200);
          ok(await ed(pn, `ED.sel()&&ED.sel().t==='secCadrage'`), `cadrage ${id} : « Régler sur la carte » sélectionne le cadrage (rectangles sur la carte)`);
          const s1 = await ed(pn, `ED.E('cam.s')`), c0 = await ed(pn, `JSON.stringify(ED.toScr(${V0.x},${V0.z}))`).then(JSON.parse);
          await drag(pn, c0, [c0[0] + 40, c0[1] + 30]); await rdn();
          const g1 = await ed(pn, `JSON.stringify(ED.draft().site.view)`).then(JSON.parse), V1 = JSON.parse(await ed(pn, `JSON.stringify(ED.E('VIEW'))`));
          ok(g1 && Math.abs(g1.x - (V0.x + 40 / s1)) < 1.5 && Math.abs(g1.z - (V0.z + 30 / s1)) < 1.5 && g1.w === V0.w && g1.h === V0.h && JSON.stringify(g1.bounds) === JSON.stringify(V0.bounds) && V1.x === g1.x,
            `cadrage ${id} : glisser le rectangle déplace le cadrage (x, z), valeurs de SITE reprises (w, h, limites), appliqué`);
          ok(await ed(pn, `ED.sel()&&ED.sel().t==='secCadrage'`), `cadrage ${id} : sélection gardée après le rechargement`);
          const co = await ed(pn, `JSON.stringify(ED.toScr(${g1.x + g1.w / 2},${g1.z + g1.h / 2}))`).then(JSON.parse);
          await drag(pn, co, [co[0] + 60, co[1] + 45]); await rdn();
          const g2 = await ed(pn, `JSON.stringify(ED.draft().site.view)`).then(JSON.parse);
          ok(Math.abs(g2.w - (g1.w + 60 / s1)) < 1.5 && Math.abs(g2.h - (g1.h + 45 / s1)) < 1.5 && Math.abs((g2.x - g2.w / 2) - (g1.x - g1.w / 2)) < .5, `cadrage ${id} : glisser un coin dimensionne le cadrage (coin opposé fixe)`);
          const cb = await ed(pn, `JSON.stringify(ED.toScr(${g2.bounds[1]},${g2.bounds[3]}))`).then(JSON.parse);
          await drag(pn, cb, [cb[0] + 30, cb[1] + 30]); await rdn();
          const g3 = await ed(pn, `JSON.stringify(ED.draft().site.view)`).then(JSON.parse);
          ok(g3.bounds[1] > g2.bounds[1] + 10 && g3.bounds[3] > g2.bounds[3] + 10 && g3.bounds[0] === g2.bounds[0] && g3.w === g2.w, `cadrage ${id} : glisser un coin des limites les agrandit`);
          await pn.click('#bVueEmp'); await rdn();
          const em = JSON.parse(await ed(pn, `JSON.stringify(ED.E('vueEmprise()'))`)), g4 = await ed(pn, `JSON.stringify(ED.draft().site.view)`).then(JSON.parse);
          ok(JSON.stringify(g4.bounds) === JSON.stringify(S.normalize({ site: { view: em } }).site.view.bounds) && g4.w === g3.w && g4.w > 60, `cadrage ${id} : « Emprise de l'attraction » écrit les limites calculées par le moteur (cadrage gardé)`);
          await pn.click('#bVueRev'); await rdn();
          const V5 = JSON.parse(await ed(pn, `JSON.stringify(ED.E('VIEW'))`));
          ok(!(await ed(pn, `(ED.draft().site||{}).view`)) && JSON.stringify(V5) === JSON.stringify(V0), `cadrage ${id} : Origine retire GAME.site.view, SITE.view appliqué`);
          const bad = S.validate({ site: { view: { x: 0, z: 0, w: 5, h: 100, bounds: [-10, 10, -10, 10] } } }), bad2 = S.validate({ site: { view: { x: 50, z: 0, w: 100, h: 100, bounds: [-10, 10, -10, 10] } } }), good = S.validate({ site: { view: { x: 0, z: 0, w: 100, h: 100, bounds: [-100, 100, -100, 100] } } });
          ok(bad.errors.length && bad2.errors.length && !good.errors.length && S.validate({ site: { view: { x: 0 } } }).errors.length, 'cadrage : schéma (taille hors bornes, centre hors limites, objet incomplet refusés)');
          if (!B0) ok(V0.w > 0, `cadrage ${id} : SITE.view absent, emprise calculée par le moteur`);
          await pn.keyboard.press('Escape');
        }
        // freins de bloc par zone : fenêtre de la zone (section « Freins et gare », #57 point 4 : curseurs et boutons, aucune saisie)
        if (nb) {
          const setR = async (k, v) => { await pn.evaluate(([k, v]) => { const el = document.querySelector('#mSel [data-fr="' + k + '"]'); el.value = v; el.dispatchEvent(new Event('change')); }, [k, v]); await rdn(); };
          await ed(pn, `ED.freins.show('B1')`); await sleep(200);
          await setR('launch', 9); await pn.click('#mSel [data-fb="stop"][data-v="true"]'); await rdn(); await setR('hold', 12);
          ok(await ed(pn, `(z=>z.launch===9&&z.hold===12&&z.stop===true)(ED.draft().site.zones.B1)`) && await ed(pn, `ED.E('BLAUNCH[0]===9&&BSTOP[0]===true&&BHOLD[0]===12')`), 'lot 1 : frein de bloc B1 (lancement, arrêt obligatoire, temps d\'arrêt) écrit et appliqué');
          await pn.click('#mSel [data-frev="hold"]'); await rdn(); await pn.keyboard.press('Escape');
          ok(await ed(pn, `ED.E('BHOLD[0]')`) === 0, 'lot 1 : Origine du temps d\'arrêt');
        }
        // passerelle de service par zone (lift et freins) : choix écrit dans GAME.site.catwalks.side, appliqué, Origine
        if (await ed(pn, `!!(ED.freins.info()||{}).lift&&ED.E('SITE.kind')!=='wood'`)) { // lift : fenêtre au clic (propriétaire 08/12), plus dans la section « Attraction »
          await ed(pn, `ED.freins.show('Lift')`); await sleep(200); await pn.click('#mSel [data-fb="cw"][data-v="both"]'); await rdn();
          const nw = await ed(pn, `ED.E("CATW.walks.filter(w=>w.id==='Lift').length")`);
          ok(await ed(pn, `ED.draft().site.catwalks.side.Lift`) === 'both' && await ed(pn, `ED.E('SITE.catwalks.side.Lift')`) === 'both' && (nw === 2 || nw === 0), `lot 1 : passerelle du lift « les deux » écrite et appliquée (${nw} passerelle(s) dessinée(s))`);
          await ed(pn, `ED.freins.show('Lift')`); await sleep(200); await pn.click('#mSel #bFRev'); await rdn(); await pn.keyboard.press('Escape');
          ok(await ed(pn, `ED.draft().site === undefined || ED.draft().site.catwalks === undefined`) && !(await pn.locator('#siteBox [data-cw]').count()), 'lot 1 : Origine de la passerelle du lift (fenêtre du lift)');
        }
        // valeurs déduites : affichées, corrigeables
        const dv = JSON.parse(ded); ok(dv.loadSide === 1 || dv.loadSide === -1 || dv.loadSide === null, `lot 1 : valeurs déduites exposées (${ded}, côté ${ls0})`);
        await pn.click('#bLookQuai'); await sleep(200); await pn.selectOption('#mSel select[data-p="loadSide"]', String(-ls0)); await rdn(); // fenêtre du quai (14/12)
        ok(await ed(pn, `ED.E('LS')`) === -ls0 && await ed(pn, `ED.draft().site.loadSide`) === -ls0, 'lot 1 : côté du quai corrigé (priorité GAME)');
        await pn.click('#mSel [data-rev="loadSide"]'); await rdn(); await pn.keyboard.press('Escape');
        ok(await ed(pn, `ED.E('LS')`) === ls0, 'lot 1 : côté du quai revenu à la valeur d\'origine');
        // gyrophare : poignée glissée sur la carte (plus de champ chiffré)
        await pn.click('#bSelRoom').catch(() => { }); await sleep(200); await pn.keyboard.press('Escape'); await sleep(60); // salle choisie, fenêtre fermée (poignées sur la carte)
        { const rp = await ed(pn, `ED.E('roomPos()')`), r = await ed(pn, `ED.rooms()[0]`);
          if (rp && rp.beacon && r) { const t = r.angle * Math.PI / 180, wpt = l => [r.x + l[0] * Math.cos(t) - l[1] * Math.sin(t), r.z + l[0] * Math.sin(t) + l[1] * Math.cos(t)];
            await ed(pn, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.x=${r.x};c.z=${r.z};c.s=40;})()`); await sleep(150);
            const a = await ed(pn, `ED.toScr(${wpt(rp.beacon).join(',')})`), b = await ed(pn, `ED.toScr(${wpt([rp.beacon[0] - .2, rp.beacon[1]]).join(',')})`);
            await drag(pn, a, b); await sleep(200);
            ok(Math.abs((await ed(pn, `ED.E('roomPos().beacon')`))[0] - (rp.beacon[0] - .2)) < .05 && Array.isArray(await ed(pn, `ED.draft().controlRooms[0].beacon`)) && !(await pn.$('#mSel input[type=number]')), 'lot 1 : gyrophare glissé sur la carte (GAME.controlRooms[0].beacon)'); } }
        // refus hors bornes (serveur)
        const r422 = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{goal:5,zones:{B1:{launch:99,stop:'oui'}},plat:{load:99},stopBack:99}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=5)`);
        ok(r422 === true, 'lot 1 : valeurs hors bornes refusées par le serveur');
        // 0.7.0 : lap, dropAfter, text, strike (anciens GAME.site) tolérés en lecture, ignorés, non réécrits
        const rOld = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{goal:200,lap:1,dropAfter:9999,text:{storm:'x'},strike:{area:[3,1,3,1]}}}})}).then(r=>r.json()).then(j=>j.ok===true&&!/lap|dropAfter|strike|storm/.test(j.after)&&/"goal": 200/.test(j.after))`);
        ok(rOld === true, '0.7.0 : lap, dropAfter, text, strike anciens tolérés puis non réécrits');
        // horaires du lieu : écrits dans lieu.js, lus par le jeu ; borne
        ok(!(await pn.$('#lieuBox')) && !(await pn.$('#bImp')) && !(await pn.$('#bFiche')), 'lot 1 : horaires, réimport et fiche d\'import hors de l\'éditeur de l\'attraction (écran « Jeu »)');
        await ed(pn, `fetch('/api/lieu/parc/asterix',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({lieu:{hours:{open:'09:00',close:'20:30'}}})}).then(r=>r.status)`);
        const lf = path.join(ROOT, 'lieux', 'parc', 'asterix', 'lieu.js');
        ok(fs.existsSync(lf) && S.parseLieu(fs.readFileSync(lf, 'utf8')).hours.close === '20:30', 'lot 1 : lieu.js écrit (09:00 à 20:30)');
        const bl = await ed(pn, `fetch('/api/lieu/parc/asterix',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({lieu:{hours:{open:'10:00',close:'11:00'}}})}).then(r=>r.status)`);
        ok(bl === 422, 'lot 1 : horaires de moins de 2 h refusés');
        await pn.close(); await stopServer();
        const jh = await browser.newPage({ viewport: { width: 1100, height: 760 } });
        jh.on('pageerror', e => errors.push('lot1 jeu: ' + String(e.message || e)));
        await jh.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
        await jh.waitForFunction(() => typeof render === 'function', null, { timeout: 30000 });
        const hh = await jh.evaluate(`(()=>{localStorage.clear();act('speed',0);for(let i=0;i<200;i++)step(.5);return {o:T_OPEN,c:T_CLOSE,t:G.time,goal:SITE.goal};})()`);
        ok(hh.o === 540 && hh.c === 1230 && hh.t >= 540 && hh.t < 1230, `lot 1 : horaires du lieu dans le jeu (${hh.o} à ${hh.c} min, heure ${Math.round(hh.t)})`);
        await jh.close(); fs.unlinkSync(lf);
        const jd = await browser.newPage({ viewport: { width: 1100, height: 760 } });
        await jd.addInitScript(() => { try { localStorage.clear(); } catch (e) { } }); // pas de partie reprise
        jd.on('pageerror', e => errors.push('lot1 jeu défaut: ' + String(e.message || e)));
        jd.on('console', m => { if (m.type() === 'error' && !/(\.game|\/lieu)\.js$/.test((m.location() || {}).url || '')) errors.push('lot1 console: ' + m.text()); });
        await jd.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
        await jd.waitForFunction(() => typeof render === 'function', null, { timeout: 30000 });
        ok(await jd.evaluate(`T_OPEN===600&&T_CLOSE===1140&&G.time>=600&&G.time<660`), 'lot 1 : sans lieu.js, horaires par défaut (10:00 à 19:00)');
        await jd.close();
      }
      // ── apparence de la file et du quai (issue #45, D11) : GAME.look ──
      //    formulaire : texture et couleur de la file, texture du quai, matériau des garde-corps, couleur des portillons ; appliqué à chaud (cadre non rechargé),
      //    Origine, valeur invalide refusée par le serveur ; sauvegarde, relecture après redémarrage, effet dans jeu.html
      {
        await startServer();
        const pl = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        pl.on('pageerror', e => errors.push('look: ' + String(e.message || e)));
        await pl.goto(BASE + '/editor/?site=' + id); await pl.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 }); await sleep(500);
        // fenêtres « Allée de file » et « Quai » (propriétaire 08/12 : réglages en fenêtre, listes bornées) ; ouvertes par leurs boutons du panneau (comme un clic sur la carte)
        const openF = async pg => { await pg.keyboard.press('Escape'); await pg.click('#bLookFile'); await sleep(150); }, openQ = async pg => { await pg.keyboard.press('Escape'); await pg.click('#bLookQuai'); await sleep(150); };
        const nMod = async pg => { await openF(pg); const a = await ed(pg, `document.querySelectorAll('#mSel .fld.mod').length`); await openQ(pg); const b = await ed(pg, `document.querySelectorAll('#mSel .fld.mod').length`); await pg.keyboard.press('Escape'); return a + b; };
        await openF(pl); const nf = await ed(pl, `document.querySelectorAll('#mSel .fld [data-l]').length`); await openQ(pl); const nq = await ed(pl, `document.querySelectorAll('#mSel .fld [data-l]').length`);
        ok(nf === 3 && nq === 3 && await nMod(pl) === 0 && await ed(pl, `ED.E('((OSML.queue&&OSML.queue.tex&&OSML.queue.tex!=="concrete")?LK.q!==TEX.stone:LK.q===TEX.stone)&&LK.pf===PLAT_COL&&LK.rail===RAILM[OSML.rail||"metal"]&&LK.gate===null')`), 'apparence : fenêtres de la file (3 réglages) et du quai (3), sans réglage, rendu d\'origine (ou valeurs OSM, issue #46)');
        await ed(pl, `ED.E('window.__mk=1')`);
        const chg = async (sel, v) => { await pl.selectOption(sel, v); await sleep(250); };
        await openF(pl); await chg('#mSel select[data-l="ways.*.tex"]', 'deck'); await chg('#mSel select[data-l="ways.*.col"]', '#7a5c40'); // « Tous » (issue #55) : écrit chaque chemin et look.queue
        ok(await ed(pl, `ED.E('GM.look.queue.tex==="deck"&&GM.look.queue.col==="#7a5c40"&&(QWAYS.length===0||QWAYS.every(a=>GM.look.ways&&GM.look.ways[a.id]&&GM.look.ways[a.id].tex==="deck"))')`), 'apparence : « Tous » (défaut) écrit chaque chemin et look.queue');
        await chg('#mSel select[data-l="rail"]', 'stone'); await openQ(pl); await chg('#mSel select[data-l="plat.tex"]', 'pavers'); await chg('#mSel select[data-l="gate"]', '#3c5a78');
        const hot = await ed(pl, `ED.E('window.__mk===1&&LK.q!==TEX.stone&&typeof LK.pf==="object"&&!LK.prow&&LK.rail===RAILM.stone&&LK.gate==="#3c5a78"')`);
        ok(hot && await nMod(pl) === 5, 'apparence : platelage brun, pavés, pierre, portillons bleus appliqués à chaud (cadre non rechargé)');
        { // sol par chemin de file (issue #45, 23/11) : « Ce chemin » dans la fenêtre de l'allée, texture propre à ce way, Origine
          const wid = await ed(pl, `ED.E('QWAYS[0]&&QWAYS[0].id')`);
          if (wid) { await openF(pl); await pl.click('#mSel [data-lall="0"]'); await sleep(150); await chg(`#mSel select[data-l="ways.${wid}.tex"]`, 'pavers');
            ok(await ed(pl, `ED.E('GM.look.ways&&GM.look.ways["${wid}"].tex==="pavers"&&LK.qw["${wid}"]&&LK.qw["${wid}"]!==TEX.stone')`), 'apparence : sol d\'un chemin de file (' + wid + ') appliqué à chaud');
            await pl.click(`#mSel button[data-lrev="ways.${wid}.tex"]`); await sleep(250);
            ok(await ed(pl, `ED.E('!(GM.look.ways&&GM.look.ways["${wid}"]&&GM.look.ways["${wid}"].tex==="pavers")')`), 'apparence : Origine retire le sol du chemin');
            await pl.click('#mSel [data-lall="1"]'); await sleep(150); await chg('#mSel select[data-l="ways.*.tex"]', 'pavers'); // « Tous »
            ok(await ed(pl, `ED.E('QWAYS.length>0&&QWAYS.every(a=>GM.look.ways&&GM.look.ways[a.id]&&GM.look.ways[a.id].tex==="pavers")')`), 'apparence : « Tous » applique le sol à chaque chemin de file');
            await pl.click('#mSel button[data-lrev="ways.*.tex"]'); await sleep(250);
            ok(await ed(pl, `ED.E('!Object.values(GM.look.ways||{}).some(w=>w.tex)&&!(GM.look.queue&&GM.look.queue.tex)')`), 'apparence : Origine de « Tous » remet chaque chemin et le sol des allées');
            await chg('#mSel select[data-l="ways.*.tex"]', 'deck'); await chg('#mSel select[data-l="ways.*.col"]', '#7a5c40'); } }
        await openQ(pl); await pl.click('#mSel [data-lrev="plat.tex"]'); await sleep(250);
        ok(await ed(pl, `!('plat' in ED.draft().look)`) && await ed(pl, `ED.E('LK.pf===PLAT_COL&&LK.prow')`), 'apparence : Origine (texture du quai) revient au béton lissé');
        await chg('#mSel select[data-l="plat.col"]', '#b8b2a6'); await pl.keyboard.press('Escape');
        const badL = await ed(pl, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{look:{rail:'gold',queue:{tex:'marble'},plat:{col:'gris'},x:1}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length===4)`);
        ok(badL === true, 'apparence : serveur refuse matériau, texture, couleur et clé inconnus');
        await pl.click('#bDiff'); await pl.waitForSelector('#diff .a', { timeout: 30000 });
        ok(/"look"/.test(await ed(pl, `document.getElementById('diff').textContent`)), 'apparence : diff lisible (clé look)');
        await pl.click('#bSave'); await pl.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
        const expL = await ed(pl, `ED.draft()`), txtL = fs.readFileSync(gp(id), 'utf8'), LL = S.parse(txtL).look;
        ok(txtL === S.text(expL) && LL.queue.tex === 'deck' && LL.queue.col === '#7a5c40' && LL.plat.col === '#b8b2a6' && !LL.plat.tex && LL.rail === 'stone' && LL.gate === '#3c5a78', 'apparence : lieux/parc/asterix/' + id + '.game.js écrit avec "look"');
        await pl.close(); await stopServer(); await startServer();
        const p4 = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        p4.on('pageerror', e => errors.push('look: ' + String(e.message || e)));
        await p4.goto(BASE + '/editor/?site=' + id); await p4.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 }); await sleep(300);
        ok(JSON.stringify(S.normalize(await p4.evaluate(`ED.draft()`))) === JSON.stringify(S.normalize(expL)) && !(await p4.evaluate('ED.dirty')) && await nMod(p4) === 5, 'apparence : relecture identique après redémarrage, 5 champs réglés');
        await p4.close(); await stopServer();
        const jl = await browser.newPage({ viewport: { width: 1100, height: 760 } });
        jl.on('pageerror', e => errors.push('jeu look: ' + String(e.message || e)));
        await jl.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
        await jl.waitForFunction(() => typeof render === 'function' && typeof LK === 'object', null, { timeout: 30000 });
        const jL = await jl.evaluate(`(()=>{localStorage.clear();act('speed',0);G.wx.next=1e6;for(let i=0;i<200;i++)step(.05);cam.s=12;render(.05);render(.05);return LK.q!==TEX.stone&&LK.pf==='#b8b2a6'&&LK.prow&&LK.rail===RAILM.stone&&LK.gate==='#3c5a78';})()`);
        ok(jL === true, 'apparence : réglages appliqués dans jeu.html (file://)');
        await jl.close();
      }
      ok(!errors.length, 'aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      console.log(id + ':\n  ' + out.join('\n  '));
    }
    // ── étiquettes de la carte (engine/noyau/etiquettes.js, GAME.labels) : noms OSM masqués par défaut ; clic sur l'étiquette = fenêtre modale (texte, afficher / masquer, Origine),
    //    glisser = replacer ; enregistré dans GAME.labels, relu et appliqué dans le jeu (file://) ; schéma : clé et champs refusés
    for (const id of !ONLY || ONLY === 'etiquettes' ? SITES : []) {
      const out = [], errors = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
      const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null; if (had != null) fs.unlinkSync(gp(id));
      try {
        await startServer();
        const pn = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        pn.on('pageerror', e => errors.push('étiquettes: ' + String(e.message || e)));
        await pn.goto(BASE + '/editor/?site=' + id);
        await pn.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(700);
        const L0 = await ed(pn, `ED.etiq.list()`), osm = L0.filter(e => e.src === 'osm');
        ok(L0.length > 0 && osm.every(e => e.hide) && L0.every(e => !e.mod) && /^osm:[wrn]\d+$/.test((osm[0] || { k: 'osm:w1' }).k), `étiquettes ${id} : ${osm.length} nom(s) OSM masqués par défaut, ${L0.length - osm.length} d'origine (SITE.labels), aucune réglée`);
        // étiquette la plus isolée (distance à la plus proche des autres) : un clic sur une étiquette recouverte par une autre ouvrait la fenêtre de l'autre, d'où « labels[k] » indéfini plus bas
        const iso = e => Math.min(...L0.filter(o => o !== e).map(o => Math.hypot(o.x - e.x, (o.z - e.z) * 3)), 1e9);
        const e0 = (osm.length ? osm : L0).reduce((b, e) => iso(e) > iso(b) ? e : b), k = e0.k;
        // vue libre (cam.key vide) : sinon tout redimensionnement du cadre (refit) ramène la vue d'ensemble, échelle comprise, et le clic ou le glisser tombe à côté (échec intermittent)
        await ed(pn, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.s=4;c.x=${e0.x};c.z=${e0.z};})()`); await sleep(300);
        const at = async () => { const q = await ed(pn, `ED.toScr(${(await ed(pn, `ED.etiq.list().find(e=>e.k==='${k}')`)).x},${(await ed(pn, `ED.etiq.list().find(e=>e.k==='${k}')`)).z})`); return [q[0], q[1] - 4]; };
        let q = await at(); await pn.mouse.click(q[0], q[1]); await sleep(200); // clic sur l'étiquette : fenêtre modale
        ok(await ed(pn, `ED.sel()&&ED.sel().k`) === k && await ed(pn, `ED.modal()`) && await pn.isVisible('#mSel #eHide') && !(await pn.$('#mSel input[type=number]')) && (await pn.textContent('#mSel #eHide')) === (e0.hide ? 'Afficher' : 'Masquer'), `étiquettes ${id} : clic sur l'étiquette « ${e0.t} » = fenêtre modale (texte libre, afficher / masquer, aucune valeur chiffrée)`);
        await pn.click('#mSel #eHide'); await sleep(150);
        ok(await ed(pn, `ED.draft().labels&&ED.draft().labels['${k}']&&ED.draft().labels['${k}'].hide`) === !e0.hide, `étiquettes ${id} : afficher / masquer écrit dans GAME.labels`);
        await pn.fill('#mSel #eText', 'Nom édité'); await pn.dispatchEvent('#mSel #eText', 'change'); await sleep(150);
        ok(await ed(pn, `((ED.draft().labels||{})['${k}']||{}).t`) === 'Nom édité' && (await ed(pn, `ED.etiq.list().find(e=>e.k==='${k}').t`)) === 'Nom édité', `étiquettes ${id} : texte libre appliqué à chaud`);
        await pn.keyboard.press('Escape'); await sleep(100);
        q = await at(); await drag(pn, q, [q[0] + 40, q[1] + 30]); // glisser = replacer
        const ml = await ed(pn, `ED.draft().labels['${k}']`), dx = ml && ml.x - e0.x, dz = ml && ml.z - e0.z;
        ok(ml && Math.abs(dx - 10) < 1.5 && Math.abs(dz - 7.5) < 1.5 && !(await ed(pn, `ED.modal()`)), `étiquettes ${id} : étiquette glissée de (${dx && dx.toFixed(1)}, ${dz && dz.toFixed(1)}) m sur la carte (échelle 4), sans fenêtre`);
        await pn.click('#bDiff'); await pn.waitForSelector('#diff .a', { timeout: 30000 }); await pn.click('#bSave'); await pn.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
        const sv = S.parse(fs.readFileSync(gp(id), 'utf8'));
        ok(sv.labels && sv.labels[k] && sv.labels[k].t === 'Nom édité' && typeof sv.labels[k].x === 'number' && sv.labels[k].hide === !e0.hide, `étiquettes ${id} : game.js écrit (labels.${k})`);
        const bad = await ed(pn, `Promise.all([{'zz':{t:'x'}},{c1:{t:'x'}},{'osm:w1':{t:'<b>'}},{'osm:w1':{x:1}},{'osm:w1':{hide:'oui'}},{'osm:w1':{q:1}}].map(l=>fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{labels:l}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=1))).then(a=>a.every(Boolean))`);
        ok(bad === true, 'étiquettes : clé inconnue, étiquette propre sans position, texte HTML, x sans z, hide non booléen, champ inconnu refusés');
        await pn.close(); await stopServer();
        const jg = await browser.newPage({ viewport: { width: 1100, height: 760 } });
        jg.on('pageerror', e => errors.push('étiquettes jeu: ' + String(e.message || e)));
        await jg.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
        await jg.waitForFunction(() => typeof etiquettes === 'function', null, { timeout: 30000 });
        const ge = await jg.evaluate(`(()=>{const e=etiquettes().find(q=>q.k==='${k}');return e&&{t:e.t,hide:e.hide,mod:e.mod,x:e.x};})()`);
        ok(ge && ge.t === 'Nom édité' && ge.hide === !e0.hide && ge.mod && Math.abs(ge.x - sv.labels[k].x) < .01, `étiquettes ${id} : game.js relu et appliqué dans le jeu (file://)`);
        await jg.close();
        await startServer();
        const pr = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        pr.on('pageerror', e => errors.push('étiquettes retour: ' + String(e.message || e)));
        await pr.goto(BASE + '/editor/?site=' + id);
        await pr.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(700);
        await pr.click(`#etiqBox [data-etiq="${k}"]`); await sleep(200); await pr.click('#mSel #eRev'); await sleep(150);
        ok(!(await ed(pr, `ED.draft().labels`)) && (await ed(pr, `ED.etiq.list().find(e=>e.k==='${k}').mod`)) === false, `étiquettes ${id} : « Origine » retire la clé de GAME.labels`);
        await pr.close();
      } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else try { fs.unlinkSync(gp(id)); } catch (e) { } }
      ok(!errors.length, 'étiquettes : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      console.log(id + ' (étiquettes) :\n  ' + out.join('\n  '));
    }
    // ── rails mobiles (osmrides#64) : GAME.site.yard.rails, positions réglées sur la carte ; champs chiffrés du pont (0.6.0) retirés, tolérés à la lecture ──
    for (const id of !ONLY || ONLY === 'rails' ? ['oziris', 'hourra', 'zeus'] : []) {
      const out = [], errors = [];
      const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
      if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.js'))) continue;
      const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null; if (had != null) fs.unlinkSync(gp(id));
      try {
        await startServer();
        const pn = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        pn.on('pageerror', e => errors.push('rails: ' + String(e.message || e)));
        await pn.goto(BASE + '/editor/?site=' + id);
        const rdn = async () => { for (;;) { await pn.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(700); if (await pn.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
        await rdn();
        ok(!(await pn.$('#siteBox input[data-p^="yard.laneD"]')) && !(await pn.$('#siteBox input[data-p="yard.post"]')) && !(await pn.$('#siteBox input[data-p="yard.laneGap"]')) && !(await pn.$('#siteBox input[data-p="yard.retract.d"]')), `rails ${id} : plus aucun champ chiffré du pont dans la section « Attraction »`);
        const R = await ed(pn, `ED.E('railsEd()')`);
        ok(R && R.rails.length >= 1 && R.car.length >= 2 && !R.rec, `rails ${id} : ${R.rails.map(r => r.name).join(', ')} ; positions ${R.car.map(q => q.name + (q.conn ? '' : ' (non connectée)')).join(', ')}`);
        if (typeof RAILS_UI === 'function') await RAILS_UI(id, pn, rdn, ok, R);
        // bornes (serveur) : rail inconnu, double pos/lock, distance hors bornes, nom vide ou en double, clé refusée ; champs de 0.6.0 tolérés (avertissement), non réécrits
        const bad = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{yard:{rails:{x:{pos:[]},garage:{pos:[{name:'a',d:99},{name:'a',d:0,z:1},{name:'',d:1}],lock:'circuit'},circuit:{lock:'circuit'}}}}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=3)`);
        ok(bad === true, 'rails : rail inconnu, verrouillage invalide, valeurs hors bornes refusés par le serveur');
        const good = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{yard:{post:1,laneD:{'1':2},retract:{d:3},rails:{circuit:{pos:[{name:'P',d:0},{name:'Hors voie',d:-6.123}]},garage:{lock:'circuit'}}}}}})}).then(r=>r.json()).then(j=>j.ok!==false)`);
        ok(good === true, 'rails : format valide accepté, anciens champs du pont tolérés');
        const grp = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{yard:{rails:{groups:[{rails:['circuit','garage'],pos:[{name:'P',d:{circuit:0,garage:3.2}},{name:'Hors voie',d:{circuit:-6,garage:-2.8}}]}]}}}}})}).then(r=>r.json()).then(j=>j.ok!==false)`);
        const grpBad = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{yard:{rails:{groups:[{rails:['circuit','garage'],pos:[{name:'P',d:{circuit:0,garage:3.2}},{name:'Q',d:{circuit:-6,garage:0}}]},{rails:['garage'],pos:[{name:'G',d:{garage:0}}]}]}}}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=2)`);
        ok(grp === true && grpBad === true, 'rails : format à groupes accepté (deux rails, positions communes) ; bloc déformé et rail dans deux groupes refusés');
        const n = S.normalize({ site: { yard: { post: 1, laneGap: 2, rails: { garage: { lock: 'circuit' }, circuit: { pos: [{ name: 'P', d: 0 }, { name: 'X', d: -6.123 }] } } } } }).site.yard;
        ok(!('post' in n) && !('laneGap' in n) && n.rails.circuit.pos[1].d === -6.12 && Object.keys(n.rails).join() === 'circuit,garage', 'rails : arrondi au centimètre, champs de 0.6.0 non réécrits');
        await pn.close();
      } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); }
      ok(!errors.length, 'rails : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      console.log(id + ' (rails) :\n  ' + out.join('\n  '));
    }
    // ── réimport depuis OSM (osmrides#54, #57 point 7 ; docs/ref/import-osm.md) : FAUX serveur OSM local (CORS), aucun réseau ; le navigateur télécharge, aperçu par catégorie,
    //    « Bâtiments » seuls cochés : la gare rehaussée dans le faux OSM est réécrite, le circuit et le reste du décor restent au caractère près ; le jeu se recharge ; fichier rendu à la fin
    for (const id of ['zeus'].filter(e => (!ONLY || ONLY === 'import') && SITES.includes(e) && fs.existsSync(path.join(ROOT, 'tools', 'specs', e + '.json')))) {
      const out = [], errors = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
      const I = require('../editor/import-osm.js'), dp = path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.data.js'), had = fs.readFileSync(dp, 'utf8'), O = I.parseData(had), spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'specs', id + '.json'), 'utf8'));
      const [lat0, lon0] = spec.origin, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ll = q => ({ lat: +(lat0 - (+q[1]) / 111320).toFixed(7), lon: +(lon0 + (+q[0]) / kx).toFixed(7) });
      // faux extrait : la gare (polygone actuel, version + 1, hauteur 9 m) et le circuit de la fiche réduit à un anneau (sans rapport avec le vrai tracé)
      const E = []; let nid = 1e12; const nd = (q, tags) => { E.push(Object.assign({ type: 'node', id: ++nid, version: 1 }, ll(q), tags ? { tags } : {})); return nid; };
      const sid = spec.polys.station, sv = +O.src.polys.station[0][1], gp_ = O.polys.station.map(q => nd(q)); gp_[gp_.length - 1] = gp_[0];
      E.push({ type: 'way', id: sid, version: sv + 1, nodes: gp_, tags: { building: 'yes', height: '9' } });
      const tw = spec.track_ways, ring = tw.map((w, k) => nd([Math.cos(2 * Math.PI * k / tw.length) * 40, Math.sin(2 * Math.PI * k / tw.length) * 40]));
      tw.forEach((w, k) => E.push({ type: 'way', id: w, version: 1, nodes: [ring[k], ring[(k + 1) % tw.length]], tags: Object.assign({ roller_coaster: 'track' }, w === spec.start_way ? { 'roller_coaster:track': 'station' } : {}) }));
      const LOGF = [], FPI = 18793, fk = require('http').createServer((q, r) => { const u = new URL(q.url, 'http://x'); LOGF.push(u.pathname); const h = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
        if (u.pathname === '/api/0.6/map.json') { r.writeHead(200, h); return r.end(JSON.stringify({ version: '0.6', elements: E })); } r.writeHead(404, h); r.end('{}'); });
      await new Promise(r => fk.listen(FPI, '127.0.0.1', r));
      const cf = path.join(require('os').tmpdir(), 'import-osm-test-' + process.pid + '.json'); fs.writeFileSync(cf, JSON.stringify({ api: 'http://127.0.0.1:' + FPI }));
      const si = lancer({ OSM_CONFIG: cf });
      try {
        await si.pret;
        const pi = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        pi.on('pageerror', e => errors.push('import: ' + String(e.message || e)));
        await pi.goto(BASE + '/editor/'); await pi.waitForSelector(`#jeuBox .carte[data-e="${id}"]`, { timeout: 20000 }); // écran « Jeu » : réimport par attraction
        await pi.click(`#jeuBox .carte[data-e="${id}"] [data-act="imp"]`); await pi.waitForSelector('#iCats input', { timeout: 10000 });
        ok(await ed(pi, `document.querySelectorAll('#iCats input:checked').length`) === 7 && /127\.0\.0\.1:18793/.test(await ed(pi, `document.getElementById('iMsg').textContent`)), 'import : fenêtre ouverte, 7 catégories cochées, serveur OSM de la configuration');
        await pi.click('#iGet'); await pi.waitForFunction(() => window.ED.importView, null, { timeout: 60000 });
        const v1 = await ed(pi, 'ED.importView');
        ok(LOGF.some(u => u === '/api/0.6/map.json') && LOGF.some(u => /\/way\/\d+\/full\.json$/.test(u)) && fs.readFileSync(dp, 'utf8') === had, 'import : zone téléchargée par le navigateur, tronçons absents demandés en entier, fichier non écrit');
        ok(!v1.same && v1.summary.circuit.changes.length > 0 && v1.summary.batiments.changes.length > 0, 'import : aperçu tout coché (circuit ' + v1.summary.circuit.changes.length + ', bâtiments ' + v1.summary.batiments.changes.length + ' écart(s))');
        for (const c of ['circuit', 'chemins', 'eau', 'structures', 'decor', 'tags']) await pi.uncheck(`#iCats input[value="${c}"]`);
        await pi.waitForFunction(() => window.ED.importView && window.ED.importView.summary && !window.ED.importView.summary.circuit.changes.length && !document.getElementById('iWrite').disabled, null, { timeout: 30000 });
        const v2 = await ed(pi, 'ED.importView');
        ok(v2.summary.batiments.changes.some(c => new RegExp('w' + sid + ' .*version ' + sv + ' → ' + (sv + 1)).test(c)) && !v2.summary.chemins.changes.length && !v2.summary.decor.changes.length, 'import : « Bâtiments » seul : la gare (w' + sid + ') listée, aucun autre écart');
        ok(/<details>/.test(await ed(pi, `document.getElementById('iList').innerHTML`)), 'import : écarts lisibles par catégorie');
        await pi.click('#iWrite'); await pi.waitForFunction(() => window.ED.importCheck, null, { timeout: 60000 });
        const N = I.parseData(fs.readFileSync(dp, 'utf8')), D = I.dumps, chk = await ed(pi, 'ED.importCheck');
        const nb = a => (a || []).filter(f => !/^building/.test(f.k)), gare = N.feats.find(f => f.id === 'w' + sid);
        ok(D(N.cps) === D(O.cps) && D(N.paths) === D(O.paths) && D(N.attrs) === D(O.attrs) && D(nb(N.feats)) === D(nb(O.feats)) && D(N.src.track) === D(O.src.track), 'import : circuit, chemins, attributs et décor hors bâtiments gardés au caractère près');
        ok(gare && D(gare.v) === String(sv + 1) && D(gare.bh) === '9.0', 'import : gare réécrite depuis OSM (version ' + (sv + 1) + ', hauteur 9 m)');
        ok(chk && chk.ok && chk.cps === O.cps.length, 'import : le jeu se recharge avec le fichier écrit (' + (chk && chk.cps) + ' points de voie, ' + (chk && chk.feats) + ' objets)');
        await pi.close();
      } finally { await arreter(si); fk.close(); fs.writeFileSync(dp, had); try { fs.unlinkSync(cf); } catch (e) { } }
      ok(fs.readFileSync(dp, 'utf8') === had, 'import : ' + id + '.data.js rendu à l\'identique');
      ok(!errors.length, 'import : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      console.log(id + ' (import OSM) :\n  ' + out.join('\n  '));
    }
    // ── robustesse du serveur (propriétaire 04/12 : « ERR_CONNECTION_RESET » puis « REFUSED » à l'écriture de la fiche, dépôt monté en lecture seule dans Docker) : une écriture impossible
    //    (dossier du lieu non écrivable : en root chmod ne bloque rien, le serveur est alors lancé sous l'utilisateur nobody) répond 500 avec un message qui dit quoi faire, le serveur reste vivant,
    //    avertit au démarrage et par GET /api/jeu (bandeau) ; puis, le dossier rétabli, la fiche est écrite dans lieux/<type>/<lieu>/<el>.fiche.json (07/12).
    //    Dépôt de jeu jetable (copie de zeus.js seulement) : le vrai dépôt n'est pas touché.
    if (!ONLY || ONLY === 'serveur') {
      const out = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
      const R = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jeu-ro-')), D = path.join(R, 'lieux', 'parc', 'asterix'), root = process.getuid && process.getuid() === 0, ouvert = m => { for (const d of [R, path.join(R, 'lieux'), path.join(R, 'lieux', 'parc'), D]) fs.chmodSync(d, m); };
      fs.mkdirSync(D, { recursive: true }); fs.copyFileSync(path.join(ROOT, 'lieux', 'parc', 'asterix', 'zeus.js'), path.join(D, 'zeus.js')); ouvert(0o555);
      const IMP = require(path.join(LIB, 'editor/import-osm.js')), lat = 49.13136, lon = 2.573495, kx = 111320 * Math.cos(lat * Math.PI / 180), E = []; let nid = 2e12;
      const nd = q => { E.push({ type: 'node', id: ++nid, version: 1, lat: +(lat - q[1] / 111320).toFixed(7), lon: +(lon + q[0] / kx).toFixed(7) }); return nid; };
      const ring = [[-60, -40], [60, -40], [60, 40], [-60, 40]].map(nd), W = [9101, 9102, 9103, 9104];
      W.forEach((w, k) => E.push({ type: 'way', id: w, version: 1, nodes: [ring[k], ring[(k + 1) % 4]], tags: Object.assign({ roller_coaster: 'track' }, k === 0 ? { 'roller_coaster:track': 'station' } : {}) }));
      E.push({ type: 'relation', id: 9001, version: 1, members: W.map(w => ({ type: 'way', ref: w, role: '' })), tags: { type: 'site', name: 'Essai' } });
      const spec = IMP.deduceSpec(IMP.mergeElements([E]), { rel: 9001 }).spec, U = BASE + '/api/import/parc/asterix/zeus/';
      const post = async (a, b) => { const r = await fetch(U + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); return { code: r.status, j: await r.json() }; };
      const si = lancer({ T2Z_ROOT: R }, 'pipe', root ? { uid: 65534, gid: 65534 } : {}); let log = ''; si.stderr.on('data', c => log += c);
      try {
        await si.pret;
        await sleep(300); ok(/ATTENTION : le dossier lieux\/parc\/asterix n'est pas écrivable par l'éditeur/.test(log), 'serveur : avertissement au démarrage dans la console (« ' + log.split('\n')[0].slice(0, 90) + '… »)');
        const jv = await (await fetch(BASE + '/api/jeu')).json();
        ok(Array.isArray(jv.avertissements) && jv.avertissements.some(w => w.dossier === 'lieux/parc/asterix' && /chown -R .* lieux\/parc\/asterix` puis `docker compose up -d --force-recreate`/.test(w.message)), 'serveur : GET /api/jeu donne l\'avertissement (bandeau de l\'écran « Jeu »)');
        const a = await post('fiche-apercu', { spec, elements: E }); ok(a.code === 200 && a.j.token, 'serveur : aperçu de la fiche calculé');
        const w1 = await post('fiche-ecrire', { token: a.j.token });
        ok(w1.code === 500 && /^Écriture impossible : lieux\/parc\/asterix\/zeus\.fiche\.json : le dossier lieux\/parc\/asterix n'est pas écrivable par l'éditeur \(Docker : vérifier le montage dans compose\.yaml et le propriétaire du dossier : `sudo chown -R \$\(id -u\):\$\(id -g\) lieux\/parc\/asterix` puis `docker compose up -d --force-recreate`\)$/.test(w1.j.error), 'serveur : écriture impossible = HTTP 500 et marche à suivre (« ' + (w1.j.error || w1.code) + ' »)');
        const a2 = await post('fiche-apercu', { spec, elements: E }); ok(a2.code === 200 && a2.j.token, 'serveur : toujours vivant après l\'échec (aperçu refait)');
        const bad = await post('fiche-apercu', { spec: { track_ways: [] }, elements: [] }); ok(bad.code === 422, 'serveur : fiche incomplète refusée (422), serveur vivant');
        const pj = await fetch(U + 'fiche-ecrire', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{pas du json' }); ok(pj.status === 400, 'serveur : corps invalide refusé (400)');
        ouvert(0o777); const w2 = await post('fiche-ecrire', { token: a2.j.token });
        ok(w2.code === 200 && w2.j.written === 'lieux/parc/asterix/zeus.fiche.json' && JSON.parse(fs.readFileSync(path.join(D, 'zeus.fiche.json'), 'utf8')).start_way === spec.start_way, 'serveur : dossier rétabli, fiche écrite dans lieux/parc/asterix/zeus.fiche.json');
        const jv2 = await (await fetch(BASE + '/api/jeu')).json(); ok(!jv2.avertissements.some(w => w.dossier === 'lieux/parc/asterix') && jv2.lieux[0].els[0].spec && jv2.lieux[0].els[0].specs[0] === 'lieux/parc/asterix/zeus.fiche.json', 'serveur : avertissement levé, fiche reconnue par l\'écran « Jeu »');
        fs.mkdirSync(path.join(R, 'tools', 'specs'), { recursive: true }); fs.writeFileSync(path.join(R, 'tools', 'specs', 'zeus.json'), JSON.stringify(Object.assign({}, spec, { start_way: 1 })));
        const jv3 = await (await fetch(BASE + '/api/jeu')).json(); ok(jv3.lieux[0].els[0].specs.length === 2 && (await post('fiche-apercu', { spec, elements: E })).code === 200, 'serveur : l\'ancienne fiche tools/specs/<el>.json est encore reconnue (la nouvelle prime)');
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
    for (const id of (!ONLY || ONLY === 'jeu' ? ['zeus'] : []).filter(e => SITES.includes(e) && fs.existsSync(path.join(ROOT, 'tools', 'specs', e + '.json')))) {
      const out = [], errors = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
      const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'jeu-menu-')), LA = path.join(TMP, 'lieux', 'parc', 'asterix'), cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
      const CATF = path.join(TMP, 'lieux', 'index.js'); fs.mkdirSync(LA, { recursive: true });
      cp(path.join(ROOT, 'jeu.html'), path.join(TMP, 'jeu.html')); cp(path.join(ROOT, 'tools', 'specs', id + '.json'), path.join(TMP, 'tools', 'specs', id + '.json'));
      fs.writeFileSync(CATF, "'use strict';\nconst TYPES=[{id:'parc',nom:\"Parcs d'attractions\"}];\nconst LIEUX=[{type:'parc',id:'asterix',nom:'Lieu',elements:[{id:'" + id + "',nom:'Z'}]}];\nconst lieuDir=(t,l)=>'lieux/'+t+'/'+l+'/';\n"); // catalogue avec du code
      for (const x of ['.js', '.data.js']) cp(path.join(ROOT, 'lieux', 'parc', 'asterix', id + x), path.join(LA, id + x));
      fs.writeFileSync(path.join(LA, 'lieu.js'), "// écrit à la main\nconst LIEU={hours:{open:'10:00',close:'19:00'}};\n"); // littéral JS (pas JSON) : lu sans eval
      fs.writeFileSync(path.join(LA, 'autre.js'), "const SITE={id:'autre',title:'Autre essai'};\n"); fs.writeFileSync(path.join(LA, 'autre.data.js'), '// essai\n'); // attraction jetable (jamais chargée)
      // faux OSM : trois attractions loin de tout (circuit de 120 x 40 m : gare, lift, frein ; bâtiment de gare, file entrance=main, sortie entrance=exit), et un parc (way 9500)
      //   r9001 « Grand Huit d'Essai » : sans type dans OSM ; r9002 « Vol d'Essai » : material=wood ; r9003 « Défectueux » : sans lift (bloquante), file sans oneway (à corriger)
      const lat0 = 10.5, lon0 = 20.5, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ll = q => ({ lat: +(lat0 - q[1] / 111320).toFixed(7), lon: +(lon0 + q[0] / kx).toFixed(7) });
      const ATT = {}, attr = (rid, dx, name, o) => { const E = [], b = rid * 1000; let n = 0; const nd = (q, t) => { E.push(Object.assign({ type: 'node', id: b + (++n), version: 1 }, ll([q[0] + dx, q[1]]), t ? { tags: t } : {})); return b + n; };
        const way = (id, nodes, tags) => { E.push({ type: 'way', id: b + id, version: 1, nodes, tags }); return b + id; };
        const ring = []; for (let x = 0; x < 120; x += 10) ring.push([x, 0]); for (let z = 0; z < 40; z += 10) ring.push([120, z]); for (let x = 120; x > 0; x -= 10) ring.push([x, 40]); for (let z = 40; z > 0; z -= 10) ring.push([0, z]);
        const ids = ring.map(q => nd(q)); ids.push(ids[0]); const cut = [0, 3, 12, 28, ids.length - 1], role = ['station', o.nolift ? null : 'lift_hill', null, 'brake_run'], W = [];
        for (let i = 0; i < 4; i++) W.push(way(10 + i, ids.slice(cut[i], cut[i + 1] + 1), Object.assign({ roller_coaster: 'track' }, role[i] ? { 'roller_coaster:track': role[i] } : {}, o.wood ? { material: 'wood' } : {})));
        const g = [[-5, -8], [30, -8], [30, 8], [-5, 8]].map(q => nd(q)); g.push(g[0]); W.push(way(20, g, { building: 'yes', height: '6' }));
        const q1 = nd([-30, -20]), q2 = nd([-10, -20], { entrance: 'main' }); W.push(way(21, [q1, q2], Object.assign({ highway: 'footway' }, o.noOneway ? {} : { oneway: 'yes' })));
        const x1 = nd([40, -20], { entrance: 'exit' }), x2 = nd([60, -20]); W.push(way(22, [x1, x2], { highway: 'footway', oneway: 'yes' }));
        const R = { type: 'relation', id: rid, version: 1, members: W.map(w => ({ type: 'way', ref: w, role: '' })), tags: { type: 'site', name } }; E.push(R); ATT[rid] = { E, R, st: b + 10, w: W }; };
      attr(9001, 0, 'Grand Huit d\'Essai', {}); attr(9002, 400, 'Vol d\'Essai', { wood: true }); attr(9003, 800, 'Défectueux', { nolift: true, noOneway: true });
      const nid = 3e12, pk = [[-300, -300], [300, -300], [300, 300], [-300, 300]].map((q, i) => Object.assign({ type: 'node', id: nid + i, version: 1 }, ll(q))), PARC = { type: 'way', id: 9500, version: 1, nodes: pk.map(e => e.id).concat([nid]), tags: { leisure: 'theme_park', name: 'Parc d\'Essai' } };
      const all = () => Object.values(ATT).flatMap(a => a.E);
      const LOGF = [], FPI = 18795, js = o => JSON.stringify(Object.assign({ version: '0.6' }, o)), fk = require('http').createServer((q, r) => { const u = new URL(q.url, 'http://x'); LOGF.push(u.pathname + u.search); r.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }); let m;
        if (u.pathname === '/api/0.6/map.json') return r.end(js({ elements: all() }));
        if ((m = /^\/api\/0\.6\/relation\/(\d+)\/full\.json$/.exec(u.pathname)) && ATT[m[1]]) return r.end(js({ elements: ATT[m[1]].E }));
        if ((m = /^\/api\/0\.6\/relation\/(\d+)\.json$/.exec(u.pathname)) && ATT[m[1]]) return r.end(js({ elements: [ATT[m[1]].R] }));
        if (u.pathname === '/api/0.6/way/' + ATT[9001].st + '/relations.json') return r.end(js({ elements: [ATT[9001].R] }));
        if (u.pathname === '/api/0.6/way/9500/full.json') return r.end(js({ elements: pk.concat([PARC]) }));
        if (u.pathname === '/search') return r.end(JSON.stringify(/huit/i.test(u.searchParams.get('q')) ? [{ osm_type: 'way', osm_id: ATT[9001].st, display_name: 'Grand Huit d\'Essai' }] : /parc/i.test(u.searchParams.get('q')) ? [{ osm_type: 'way', osm_id: 9500, display_name: 'Parc d\'Essai' }] : []));
        r.end('{}'); });
      await new Promise(r => fk.listen(FPI, '127.0.0.1', r));
      const cf = path.join(TMP, 'osm.local.json'); fs.writeFileSync(cf, JSON.stringify({ api: 'http://127.0.0.1:' + FPI, nominatim: 'http://127.0.0.1:' + FPI }));
      const si = lancer({ T2Z_ROOT: TMP, OSM_CONFIG: cf });
      const lieuF = () => S.parseLieu(fs.readFileSync(path.join(LA, 'lieu.js'), 'utf8')), catF = () => S.parseCat(fs.readFileSync(CATF, 'utf8')), regF = () => catF().lieux.find(l => l.id === 'asterix').elements;
      const MOTJ = '&moteur=' + path.relative(TMP, path.join(LIB, 'engine')) + '/';
      try {
        await si.pret;
        const pj = await browser.newPage({ viewport: { width: 1200, height: 800 } });
        pj.on('pageerror', e => errors.push('jeu: ' + String(e.message || e)));
        const row = e => `#jeuBox .carte[data-e="${e}"]`, idle = () => sleep(400), txt = s => pj.textContent(s);
        await pj.goto(BASE + '/editor/'); await pj.waitForSelector(row(id), { timeout: 20000 });
        ok(await pj.isVisible('#jeuScr') && !(await pj.isVisible('#stage')) && /0\.\d+\.\d+|non lue/.test(await txt('#jeuBox')), 'jeu : écran « Jeu » à l\'ouverture, version du moteur dans Détails');
        ok(/contient encore du programme/.test(await txt('#jeuBox')) && await txt(row(id) + ' [data-nom]') === 'Z' && /Dans le jeu/.test(await txt(row(id))) && /Hors du jeu/.test(await txt(row('autre'))), 'jeu : catalogue avec du code : registre lu (Z, « Dans le jeu »), avertissement en clair, « autre » « Hors du jeu »');
        ok(!/\.js\b|\bregistre\b|SITE|type=site/.test(await pj.evaluate(() => { const c = document.getElementById('jeuBox').cloneNode(true); c.querySelectorAll('details').forEach(d => d.remove()); return c.textContent; })), 'jeu : aucun nom de fichier ni mot technique hors des « Détails »');
        const cat0 = fs.readFileSync(CATF, 'utf8'); await pj.click(row('autre') + ' [data-act="add"]'); await idle();
        ok(fs.readFileSync(CATF, 'utf8') === cat0 && /ne peut pas être modifié ici/.test(await txt('section.lieu [data-msg]')), 'jeu : catalogue avec du code jamais réécrit (refus expliqué en une phrase)');
        // horaires : choix (aucune valeur à saisir), écrits dans lieu.js (littéral JS d'origine lu sans perte)
        await pj.click('[data-page="parc/asterix"]'); await pj.click('[data-ltab="hor"]'); await pj.selectOption('section.lieu [data-h="close"]', '20:30'); await idle(); await pj.click('[data-retour]'); await idle(); // page du lieu, onglet Horaires
        let L = lieuF(); ok(L.hours.open === '10:00' && L.hours.close === '20:30' && !('elements' in L), 'jeu : horaires choisis écrits dans lieu.js (rien d\'autre)');
        // catalogue de données seules ; registre de la version précédente (lieu.js elements) : repris, puis déplacé dans le catalogue à la première modification
        fs.writeFileSync(CATF, "const TYPES=[{id:'parc',nom:\"Parcs d'attractions\"}];\nconst LIEUX=[];\n");
        fs.writeFileSync(path.join(LA, 'lieu.js'), S.textLieu(L).replace('const LIEU = {', 'const LIEU = {\n  "nom": "Lieu d\'essai", "elements": [{"id": "autre", "nom": "Autre"}, {"id": "' + id + '", "nom": "Z"}],'));
        await pj.reload(); await pj.waitForSelector(row(id), { timeout: 20000 });
        ok((await pj.$$eval('#jeuBox .carte.c-jeu', a => a.map(x => x.dataset.e))).join() === 'autre,' + id, 'jeu : registre de lieu.js (version précédente) repris tel quel');
        await pj.click(row(id) + ' [data-act="up"]'); await idle(); L = lieuF();
        ok(regF().map(e => e.id).join() === id + ',autre' && catF().lieux[0].nom === 'Lieu d\'essai' && catF().code === '' && !('elements' in L) && !('nom' in L) && L.hours.close === '20:30', 'jeu : « Plus haut » : registre écrit dans le catalogue (ordre changé, nom du lieu repris), retiré de lieu.js (horaires gardés)');
        // Retirer du jeu : fenêtre commune, Annuler ne change rien ; confirmer retire du menu, rien n'est effacé ; Remettre ; Supprimer définitivement (seconde action distincte)
        await pj.click(row('autre') + ' [data-act="del"]'); await sleep(150);
        ok(await ed(pj, `!document.getElementById('mSel').hidden`) && /rien n'est effacé/.test(await txt('#mSel')), 'jeu : Retirer du jeu = confirmation expliquée dans la fenêtre commune');
        await pj.click('#mSel #askNon'); await idle(); ok(regF().length === 2, 'jeu : Annuler : menu inchangé');
        await pj.click(row('autre') + ' [data-act="del"]'); await sleep(150); await pj.click('#mSel #askOui'); await idle();
        ok(regF().map(e => e.id).join() === id && fs.existsSync(path.join(LA, 'autre.js')) && /Hors du jeu/.test(await txt(row('autre'))) && await pj.$(row('autre') + ' [data-act="rm"]'), 'jeu : retirée du menu seulement (fichiers gardés, « Hors du jeu », « Supprimer définitivement » proposé)');
        await pj.click(row('autre') + ' [data-act="add"]'); await idle(); ok(regF().map(e => e.id).join() === id + ',autre', 'jeu : « Remettre dans le jeu »');
        await pj.click(row('autre') + ' [data-act="del"]'); await sleep(150); await pj.click('#mSel #askOui'); await idle();
        await pj.click(row('autre') + ' [data-act="rm"]'); await sleep(150);
        ok(/effacés de cet ordinateur/.test(await txt('#mSel')) && /autre\.data\.js/.test(await txt('#mSel')), 'jeu : Supprimer définitivement = confirmation distincte, fichiers listés dans Détails');
        await pj.click('#mSel #askOui'); await idle();
        ok(!fs.existsSync(path.join(LA, 'autre.js')) && !fs.existsSync(path.join(LA, 'autre.data.js')) && !(await pj.$(row('autre'))), 'jeu : fichiers supprimés après confirmation');
        const st = (u, b, m) => ed(pj, `fetch(${JSON.stringify(u)},{method:${JSON.stringify(m || 'POST')},headers:{'Content-Type':'application/json'},body:${JSON.stringify(JSON.stringify(b || {}))}}).then(r=>r.status)`);
        const C0 = catF(), bad = JSON.parse(JSON.stringify({ types: C0.types, lieux: C0.lieux })); bad.lieux[0].elements.push({ id: 'absent', nom: 'x' });
        ok(await st('/api/element/parc/asterix/' + id + '/supprimer', { confirme: id }) === 409 && await st('/api/catalogue', { cat: bad }, 'PUT') === 422 && await st('/api/lieu/parc/asterix', { lieu: { elements: [] } }, 'PUT') === 422
          && await st('/api/element/parc/asterix/' + id + '/creer', { kind: 'steel' }) === 409 && await st('/api/element/parc/asterix/rien/creer', { kind: 'steel' }) === 409 && await st('/api/element/parc/asterix/rien/creer', { kind: 'x' }) === 422
          && await st('/api/alertes/parc/asterix', { el: 'x', liste: [{ cle: 'a', grav: 'pire', quoi: '', faire: '' }] }, 'PUT') === 422,
          'jeu : serveur : fichiers d\'une attraction du jeu non supprimables ; registre sans <el>.js refusé ; configuration déjà là, sans données ou type inconnu refusée ; alerte invalide refusée');
        // Modifier puis retour « Jeu »
        await pj.click(row(id) + ' [data-act="edit"]'); await pj.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 });
        ok(/site=parc\/asterix\/zeus|site=parc%2Fasterix/.test(await ed(pj, 'location.search')) && !(await pj.isVisible('#jeuScr')) && await ed(pj, `ED.E('T_CLOSE')`) === 1230, 'jeu : Modifier ouvre l\'éditeur de l\'attraction ; le jeu se charge avec le catalogue de données seules (fermeture 20:30)');
        await pj.click('#bJeu'); await pj.waitForSelector(row(id)); ok(await pj.isVisible('#jeuScr') && !(await pj.isVisible('#stage')), 'jeu : bouton « Jeu » : retour à l\'écran du jeu');
        // ── assistant : 1 Trouver (nom -> Nominatim -> tronçon -> attraction OSM), 2 Vérifier, 3 Ajouter au jeu ──
        await pj.click('[data-new="parc/asterix"]'); await pj.waitForSelector('[data-assist] #aQ');
        ok(/1 Trouver dans OSM/.test(await txt('[data-assist] ol.etapes li.cur')), 'assistant : étape 1 « Trouver dans OSM » affichée, étapes numérotées');
        await pj.fill('#aQ', 'grand huit'); await pj.click('[data-a="chercher"]'); await pj.waitForSelector('[data-rel="9001"]', { timeout: 10000 });
        ok(LOGF.some(u => /^\/search\?/.test(u)) && LOGF.includes('/api/0.6/way/' + ATT[9001].st + '/relations.json'), 'assistant : recherche par nom : Nominatim puis attractions OSM du tronçon trouvé');
        await pj.click('[data-rel="9001"]'); await pj.waitForSelector('#aAp', { timeout: 30000 });
        await pj.waitForFunction(() => window.ED.ficheView && window.ED.ficheView.view && (window.ED.ficheView.view.token || window.ED.ficheView.view.error), null, { timeout: 30000 });
        const A1 = await ed(pj, 'ED.assistR'), t2 = await txt('[data-assist]');
        ok(/2 Vérifier/.test(await txt('[data-assist] ol.etapes li.cur')) && /Circuit trouvé : 4 tronçon/.test(t2) && /Gare trouvée/.test(t2) && /File d'attente trouvée/.test(t2) && /Sortie trouvée/.test(t2) && /Lift trouvé/.test(t2) && A1.T.kind === null,
          'assistant : étape 2 : reconnu en phrases simples (circuit, gare, file, sortie, lift) ; type absent d\'OSM');
        ok(await pj.$$eval('[data-assist] button.type', b => b.length) === 4 && await pj.isDisabled('[data-a="suite"]') && /choisissez le type/.test(t2), 'assistant : type à choisir parmi 4 dessins ; « Continuer » bloqué tant qu\'il manque');
        ok(A1.al.some(a => a.cle.startsWith('ele:') && a.grav === 'info') && !A1.al.some(a => a.grav === 'bloq') && /À corriger dans OSM/.test(t2) && await pj.$('[data-assist] .alerte a[href^="https://www.openstreetmap.org/relation/9001"]'), 'assistant : alertes OSM (hauteurs absentes : info), lien « ouvrir dans OSM »');
        const px = () => ed(pj, `(()=>{const g=document.getElementById('aAv').getContext('2d').getImageData(0,0,300,200).data;let n=0;for(let i=0;i<g.length;i+=4)if(g[i]>200&&g[i+1]>140&&g[i+1]<170&&g[i+2]<100)n++;return n;})()`);
        const h0 = await px(); await pj.click('[data-assist] .alerte [data-hl]'); await sleep(100); const h1 = await px();
        ok(h0 === 0 && h1 > 20, 'assistant : « Voir sur la carte » : objet de l\'alerte en surbrillance sur l\'aperçu (' + h1 + ' px)');
        await pj.click('[data-assist] button.type[data-akind="steel"]'); await pj.waitForFunction(() => !document.querySelector('[data-a="suite"]').disabled, null, { timeout: 30000 });
        if (process.env.CAPTURE) { await pj.evaluate(() => { document.body.style.zoom = .62; scrollTo(0, 0); }); await pj.locator('section.lieu').screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 72 }); await pj.evaluate(() => { document.body.style.zoom = ''; }); } // capture : liste + assistant à l'étape 2
        await pj.click('[data-a="suite"]'); ok(/3 Ajouter au jeu/.test(await txt('[data-assist] ol.etapes li.cur')) && await pj.$$eval('[data-assist] button.go', b => b.length) === 1, 'assistant : étape 3 : un seul bouton principal « Ajouter au jeu »');
        await pj.click('[data-a="ajouter"]'); await pj.waitForFunction(() => window.ED.cree, null, { timeout: 30000 });
        const nw = 'grand-huit-d-essai', JS = path.join(LA, nw + '.js'); await pj.waitForSelector(row(nw));
        let en = regF().find(e => e.id === nw), sjs = fs.existsSync(JS) ? fs.readFileSync(JS, 'utf8') : '';
        ok(en && en.nom === 'Grand Huit d\'Essai' && en.rel === 9001 && regF()[regF().length - 1].id === nw && /Dans le jeu/.test(await txt(row(nw))) && /est dans le jeu/.test(await txt('[data-assist]')),
          'assistant : ajoutée en dernier au menu, nom = nom OSM, carte « Dans le jeu »');
        ok(/const SITE=/.test(sjs) && /"kind": "steel"/.test(sjs) && /OSM\.paths\.queue/.test(sjs) && /OSM\.polys\.station/.test(sjs) && /ESTIMÉ/.test(sjs) && fs.existsSync(path.join(LA, nw + '.fiche.json')) && !fs.existsSync(path.join(TMP, 'tools', 'specs', nw + '.json')) && fs.existsSync(path.join(LA, nw + '.data.js')),
          'assistant : configuration ' + nw + '.js générée (type choisi, file et gare relues dans OSM, défauts signalés ESTIMÉ), fiche ' + nw + '.fiche.json (dossier du lieu, plus tools/specs/) et données écrites');
        const jl = await browser.newPage({ viewport: { width: 900, height: 600 } }), je = []; jl.on('pageerror', e => je.push(String(e.message || e)));
        await jl.goto('file://' + TMP + '/jeu.html?type=parc&lieu=asterix&el=' + nw + '&mode=sandbox' + MOTJ);
        let jok = false; try { await jl.waitForFunction(() => window.G && typeof act === 'function' && typeof render === 'function' && OSM.cps.length > 30, null, { timeout: 30000 }); await sleep(1500); jok = true; } catch (e) { }
        ok(jok && !je.length && await jl.evaluate(() => SITE.kind === 'steel' && trains.length === 1), 'assistant : jeu.html?…&el=' + nw + ' se charge sans erreur de page (un train, type acier)' + (je.length ? ' : ' + je.slice(0, 2).join(' | ') : '')); await jl.close();
        const AF = () => JSON.parse(fs.readFileSync(path.join(LA, 'alertes.json'), 'utf8'));
        ok(AF()[nw] && AF()[nw].liste.some(a => a.cle.startsWith('ele:')) && /OSM : rien à corriger|info/.test(await txt(row(nw) + ' .al')), 'jeu : alertes de l\'attraction mémorisées dans le lieu, résumé sur sa carte');
        // alertes d'une carte : Ignorer (motif choisi) écrit dans alertes.json, Ne plus ignorer
        await pj.click('[data-a="fermer"]'); await pj.click(row(nw) + ' [data-act="al"]'); await pj.waitForSelector(row(nw) + ' .alerte [data-ign]');
        await pj.click(row(nw) + ' .alerte [data-ign]'); await pj.click(row(nw) + ' .alerte [data-motif="Voulu ainsi"]'); await idle();
        const k1 = Object.keys(AF()[nw].ignorees || {})[0];
        ok(k1 && AF()[nw].ignorees[k1] === 'Voulu ainsi' && /Ignorée \(Voulu ainsi\)/.test(await txt(row(nw))), 'jeu : carte : alerte ignorée avec son motif, mémorisée dans le lieu');
        await pj.click(row(nw) + ' .alerte [data-ret]'); await idle(); ok(!AF()[nw].ignorees, 'jeu : carte : « Ne plus ignorer »');
        // attraction défectueuse par identifiant : bloquante (pas de lift), Ignorer / Ne plus ignorer, Vérifier à nouveau après correction dans OSM
        await pj.click('[data-new="parc/asterix"]'); await pj.fill('#aQ', '9003'); await pj.click('[data-a="chercher"]'); await pj.waitForSelector('#aAp', { timeout: 30000 });
        await pj.waitForFunction(() => window.ED.ficheView && /defectueux/.test(window.ED.ficheView.view.file || ''), null, { timeout: 30000 });
        const A3 = await ed(pj, 'ED.assistR'), bq = A3.al.find(a => a.grav === 'bloq');
        ok(bq && /lift/.test(bq.cle) && A3.al.some(a => a.cle.startsWith('oneway:') && a.grav === 'corr' && a.objet.type === 'way') && /Bloquante/.test(await txt('[data-assist]')), 'assistant : attraction défectueuse : « Bloquante » (aucun lift), « À corriger » (file sans sens unique, objet way)');
        await pj.click('[data-assist] button.type[data-akind="steel"]'); await sleep(300);
        ok(await pj.isDisabled('[data-a="suite"]') && /bloquante/.test(await txt('[data-assist]')), 'assistant : « Continuer » bloqué par l\'alerte bloquante, raison affichée');
        const bsel = '[data-assist] .alerte[data-cle="' + bq.cle + '"]';
        await pj.click(bsel + ' [data-ign]'); await pj.click(bsel + ' [data-motif="À corriger plus tard"]'); await pj.waitForFunction(() => !document.querySelector('[data-a="suite"]').disabled, null, { timeout: 30000 });
        ok(/Ignorée/.test(await txt(bsel)), 'assistant : bloquante ignorée explicitement : « Continuer » possible');
        await pj.click(bsel + ' [data-ret]'); await sleep(200); ok(await pj.isDisabled('[data-a="suite"]'), 'assistant : « Ne plus ignorer » : de nouveau bloqué');
        ATT[9003].E.find(e => e.type === 'way' && e.id === 9003011).tags['roller_coaster:track'] = 'lift_hill'; // corrigé dans OSM
        await ed(pj, 'ED.assistR=null'); await pj.click('[data-assist] [data-act="verif"]'); await pj.waitForFunction(() => window.ED.assistR, null, { timeout: 30000 });
        ok(!(await ed(pj, 'ED.assistR')).al.some(a => a.grav === 'bloq'), 'assistant : « Vérifier à nouveau » relit OSM : l\'alerte bloquante a disparu');
        await pj.click('[data-a="fermer"]');
        // « Terminer l'ajout » : données et fiche importées sans configuration (cas d'une importation d'avant cet écran), type lu dans OSM (material=wood)
        fs.copyFileSync(path.join(LA, nw + '.data.js'), path.join(LA, 'vol.data.js')); fs.mkdirSync(path.join(TMP, 'tools', 'specs'), { recursive: true }); fs.writeFileSync(path.join(TMP, 'tools', 'specs', 'vol.json'), JSON.stringify(Object.assign(JSON.parse(fs.readFileSync(path.join(LA, nw + '.fiche.json'), 'utf8')), { site_rel: 9002, site_name: 'Vol d\'Essai' })));
        await pj.reload(); await pj.waitForSelector(row('vol'));
        ok(/À terminer/.test(await txt(row('vol'))) && await pj.$(row('vol') + ' [data-act="fin"]'), 'jeu : attraction importée sans configuration : « À terminer », bouton « Terminer l\'ajout »');
        await pj.click(row('vol') + ' [data-act="fin"]'); await pj.waitForSelector(row('vol') + ' [data-tgo]:not([disabled])', { timeout: 20000 });
        ok(/Type lu dans OSM : Bois \(material=wood/.test(await txt(row('vol'))), 'jeu : Terminer l\'ajout : type lu dans OSM (material=wood des tronçons)');
        await pj.click(row('vol') + ' [data-tgo]'); await pj.waitForFunction(() => window.ED.termine, null, { timeout: 30000 }); await pj.waitForSelector(row('vol') + '.c-jeu');
        en = regF().find(e => e.id === 'vol');
        ok(en && en.nom === 'Vol d\'Essai' && en.rel === 9002 && /"kind": "wood"/.test(fs.readFileSync(path.join(LA, 'vol.js'), 'utf8')) && /Dans le jeu/.test(await txt(row('vol'))), 'jeu : « Terminer l\'ajout » : configuration générée (bois), ajoutée au menu (fiche lue à l\'ancien emplacement tools/specs/vol.json), « Dans le jeu »');
        // attraction créée en bois : aucune passerelle de service (ni zone, ni tour, ni rail mobile), quel que soit SITE.catwalks (branche bois-sans-passerelle)
        const jw = await browser.newPage({ viewport: { width: 900, height: 600 } }), jwe = []; jw.on('pageerror', e => jwe.push(String(e.message || e)));
        await jw.goto('file://' + TMP + '/jeu.html?type=parc&lieu=asterix&el=vol&mode=sandbox' + MOTJ);
        let cw = null; try { await jw.waitForFunction(() => window.G && typeof CATW === 'object' && OSM.cps.length > 30, null, { timeout: 30000 }); cw = await jw.evaluate(() => ({ bois: WOODY, n: CATW.walks.length + CATW.towers.length + CATW.yard.length })); } catch (e) { }
        ok(cw && cw.bois && cw.n === 0 && !jwe.length, 'jeu : attraction créée en bois : aucune passerelle de service (' + JSON.stringify(cw) + (jwe.length ? ' ; ' + jwe[0] : '') + ')'); await jw.close();
        // nouveau lieu : parc lu dans OSM (way) : entrée du catalogue (nom, registre vide) et lieu.js (emprise)
        await pj.click('#nlDet summary'); await pj.fill('#nlRef', 'way/9500'); await pj.click('#nlFind'); await pj.waitForFunction(() => document.getElementById('nlNom') && document.getElementById('nlNom').value === 'Parc d\'Essai', null, { timeout: 10000 });
        ok(await pj.inputValue('#nlId') === 'parc-d-essai' && /Emprise : 20\./.test(await txt('#nlBox')), 'jeu : nouveau lieu : nom et emprise lus dans OSM (way du parc), identifiant proposé');
        await pj.click('#nlGo'); await pj.waitForSelector('[data-new="parc/parc-d-essai"]', { timeout: 10000 });
        const LP = S.parseLieu(fs.readFileSync(path.join(TMP, 'lieux', 'parc', 'parc-d-essai', 'lieu.js'), 'utf8')), CP = catF().lieux.find(l => l.id === 'parc-d-essai');
        ok(CP && CP.nom === 'Parc d\'Essai' && Array.isArray(CP.elements) && !CP.elements.length && LP.bbox.length === 4 && LP.bbox[0] < lon0 && LP.bbox[2] > lon0 && !('nom' in LP), 'jeu : lieu ajouté au catalogue (nom, registre vide) et lieux/parc/parc-d-essai/lieu.js créé (emprise)');
        ok(await st('/api/lieu-nouveau', { type: 'parc', id: 'parc-d-essai', nom: 'x' }) === 409 && await st('/api/lieu-nouveau', { type: 'zzz', id: 'b', nom: 'x' }) === 422, 'jeu : lieu existant ou type inconnu refusés');
        await pj.close();
        // écran de choix modèle (tools/jeu/choix.js) sur ce catalogue : deux lieux -> choisir un lieu, puis ses attractions dans l'ordre du registre
        cp(path.join(LIB, 'tools', 'jeu', 'choix.js'), path.join(TMP, 'choix.js'));
        fs.writeFileSync(path.join(TMP, 'choix-essai.html'), '<!doctype html><meta charset="utf-8"><h2 id="t"></h2><div id="b"></div><script src="lieux/index.js"></script><script src="choix.js"></script><script>window.CH=choixJeu({boite:document.getElementById("b"),titre:document.getElementById("t"),mode:()=>"sandbox"});CH.dessiner();</script>');
        const pc = await browser.newPage(); pc.on('pageerror', e => errors.push('choix: ' + String(e.message || e))); await pc.goto(BASE + '/choix-essai.html');
        const t1 = await pc.textContent('#t'), l1 = await pc.$$eval('#b a', a => a.map(x => x.textContent));
        await pc.click('#b a:first-child'); const tt2 = await pc.textContent('#t'), l2 = await pc.$$eval('#b a', a => a.map(x => x.getAttribute('href')));
        ok(t1 === 'Choisir un lieu' && l1.length === 2 && /Lieu d'essai/.test(l1[0]) && tt2 === 'Choisir une attraction' && l2.join() === [id, nw, 'vol'].map(e => 'jeu.html?type=parc&lieu=asterix&el=' + e + '&mode=sandbox').join()
          && await pc.evaluate(() => CH.retour() && document.getElementById('t').textContent === 'Choisir un lieu'), 'jeu : écran de choix modèle : lieux du catalogue, puis attractions dans l\'ordre du registre, retour au choix du lieu');
        await pc.close();
      } finally { await arreter(si); fk.close(); fs.rmSync(TMP, { recursive: true, force: true }); }
      ok(!errors.length, 'jeu : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      console.log(id + ' (écran Jeu) :\n  ' + out.join('\n  '));
    }
    // ── décors images (GAME.decors, propriétaire 03/12) : fichier SVG simulé choisi, copié dans img/decors/ du dépôt de jeu, posé au clic, glissé, redimensionné (proportions),
    //    tourné, hauteur choisie (ombre), fichiers refusés, validation du serveur, sauvegarde ; jeu.html (file://) : image chargée par Image(), dessinée, ombre calculée. Tout est rendu à la fin.
    for (const id of (!ONLY || ONLY === 'decors' ? ['zeus'] : []).filter(e => fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', e + '.js')))) {
      const out = [], errors = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
      const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null, DIR = path.join(ROOT, 'img', 'decors'), dirHad = fs.existsSync(DIR), nom = 'essai-decor-' + process.pid + '.svg';
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><ellipse cx="100" cy="50" rx="96" ry="46" fill="#8f897d"/></svg>';
      const tmp = path.join(require('os').tmpdir(), nom); fs.writeFileSync(tmp, svg); if (had != null) fs.unlinkSync(gp(id));
      try {
        await startServer();
        const pd = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        pd.on('pageerror', e => errors.push('decors: ' + String(e.message || e)));
        await pd.goto(BASE + '/editor/?site=parc/asterix/' + id); await pd.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 40000 });
        ok(await pd.isVisible('#secDecor #bDecAdd') && /Aucune image/.test(await pd.textContent('#decorBox')), 'decors : section « Décors images », aucune image au départ');
        await pd.setInputFiles('#decFile', tmp); await pd.waitForFunction(() => /Cliquer sur la carte/.test((document.getElementById('decMsg') || {}).textContent || ''), null, { timeout: 10000 });
        const src = 'img/decors/' + nom, fdst = path.join(DIR, nom);
        ok(fs.existsSync(fdst) && fs.readFileSync(fdst, 'utf8') === svg, 'decors : fichier copié tel quel dans ' + src + ' du dépôt de jeu');
        await ed(pd, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.x=-29;c.z=-.7;c.s=16;})()`); await sleep(200);
        const q0 = await ed(pd, `ED.toScr(-29,-.7)`); await pd.mouse.click(q0[0], q0[1]); await sleep(200);
        let L = await ed(pd, `ED.decors.list()`), d = L[0];
        ok(L.length === 1 && d.id === 'd1' && d.src === src && Math.abs(d.x + 29) < .1 && Math.abs(d.z + .7) < .1 && d.w === 6 && d.h === 3 && d.haut === 0 && await ed(pd, `ED.modal()`), 'decors : posée au clic (d1, 6 x 3 m : proportions de l\'image), fenêtre ouverte ' + JSON.stringify(d));
        await pd.waitForFunction(() => window.ED.E('!!decorImg(GM.decors[0].src)'), null, { timeout: 10000 });
        { // fenêtre modale déplaçable (propriétaire 04/12) : centrée, glissée par sa barre de titre (souris, tactile), gardée dans la fenêtre, position gardée, double-clic = recentrer, carte derrière cliquable
          const R = () => pd.evaluate(() => { const r = document.querySelector('#mSel .box').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, W: innerWidth, H: innerHeight }; });
          const t = async () => { const r = await pd.locator('#mSelT').boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
          const r0 = await R(); ok(Math.abs(r0.x + r0.w / 2 - r0.W / 2) < 2 && Math.abs(r0.y + r0.h / 2 - r0.H / 2) < 2, 'modale : ouverte au centre de la fenêtre du navigateur', r0);
          let q = await t(); await pd.mouse.move(q[0], q[1]); await pd.mouse.down(); await pd.mouse.move(q[0] - 300, q[1] + 120, { steps: 6 }); await pd.mouse.up(); const r1 = await R();
          ok(Math.abs(r1.x - (r0.x - 300)) < 2 && Math.abs(r1.y - (r0.y + 120)) < 2, 'modale : glissée par sa barre de titre à la souris (-300, +120 px)', [r0, r1]);
          q = await t(); await pd.mouse.move(q[0], q[1]); await pd.mouse.down(); await pd.mouse.move(-900, -900, { steps: 4 }); await pd.mouse.up(); const r2 = await R();
          ok(r2.x >= 0 && r2.y >= 0 && r2.x < 2 && r2.y < 2, 'modale : glissée hors de l\'écran (haut gauche) : gardée dans la fenêtre', r2);
          q = await t(); await pd.mouse.move(q[0], q[1]); await pd.mouse.down(); await pd.mouse.move(3000, 3000, { steps: 4 }); await pd.mouse.up(); const r3 = await R();
          ok(r3.x + r3.w <= r3.W + .5 && r3.y + r3.h <= r3.H + .5 && r3.x + r3.w > r3.W - 2 && r3.y + r3.h > r3.H - 2, 'modale : glissée hors de l\'écran (bas droite) : gardée dans la fenêtre', r3);
          const sous = await pd.evaluate(() => { const e = document.elementFromPoint(40, 300); return e ? e.id || e.tagName : ''; });
          ok(sous !== 'mSel' && await pd.evaluate(() => !!document.elementFromPoint(40, 300).closest('#fr, iframe') || document.elementFromPoint(40, 300).tagName === 'IFRAME'), 'modale : la carte derrière n\'est pas bloquée (le clic atteint le jeu affiché) : ' + sous);
          await pd.keyboard.press('Escape'); await sleep(80); await pd.click('#decList [data-dec="d1"]'); await sleep(150); const r4 = await R();
          ok(Math.abs(r4.x - r3.x) < 1 && Math.abs(r4.y - r3.y) < 1, 'modale : réouverte à sa dernière position', [r3, r4]);
          await pd.dblclick('#mSelT'); const r5 = await R(); ok(Math.abs(r5.x + r5.w / 2 - r5.W / 2) < 2 && Math.abs(r5.y + r5.h / 2 - r5.H / 2) < 2, 'modale : double-clic sur la barre : recentrée', r5);
          await pd.evaluate(() => { const h = document.getElementById('mSelT'), f = (ty, x, y) => h.dispatchEvent(new PointerEvent(ty, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y })); const r = h.getBoundingClientRect(), x = r.left + 20, y = r.top + 8; f('pointerdown', x, y); f('pointermove', x + 90, y - 60); f('pointermove', x + 140, y - 90); f('pointerup', x + 140, y - 90); });
          const r6 = await R(); ok(Math.abs(r6.x - (r5.x + 140)) < 2 && Math.abs(r6.y - (r5.y - 90)) < 2, 'modale : glissée au toucher (pointeur tactile) par la barre de titre', [r5, r6]);
          await pd.setViewportSize({ width: 520, height: 420 }); await sleep(150); const r7 = await R();
          ok(r7.x >= 0 && r7.y >= 0 && r7.x + r7.w <= r7.W + .5 && r7.y + r7.h <= r7.H + .5, 'modale : fenêtre du navigateur réduite : la modale reste entière dedans', r7);
          await pd.setViewportSize({ width: 1200, height: 760 }); await pd.dblclick('#mSelT'); await sleep(100); }
        await pd.selectOption('#mSel #decHaut', '8'); await sleep(300);
        ok((await ed(pd, `ED.draft().decors[0].haut`)) === 8 && await ed(pd, `ED.E('!!DECOR_SH.get(GM.decors[0])')`), 'decors : hauteur choisie (8 m), ombre calculée par le jeu à chaud');
        await pd.keyboard.press('Escape'); await sleep(80);
        const sc = (x, z) => ed(pd, `ED.toScr(${x},${z})`);
        // image réellement dessinée par le jeu affiché (cadre non rechargé : marqueur de page) : centre, angle, largeur, et ordre par rapport aux toits (piliers de la statue) dessinés au même endroit
        await ed(pd, `ED.E('window.__vivant=1')`);
        const vu = () => ed(pd, `ED.E('(()=>{const d=GM.decors[0],im=decorImg(d.src),seq=[],f=ctx.fill,di=ctx.drawImage;let on=false,a0=appel,r={};const bl=new Map(LY.bld.map(b=>[b.p,b]));appel=(n,...a)=>{if(n==="objets")on=true;return a0(n,...a);};'
          + 'ctx.fill=function(...a){const b=bl.get(a[0]);if(on&&b&&b.bb[0]<d.x+4&&b.bb[1]>d.x-4&&b.bb[2]<d.z+4&&b.bb[3]>d.z-4)seq.push("t");return f.apply(this,a);};'
          + 'ctx.drawImage=function(i,...a){if(i===im&&!r.w){const T=this.getTransform();r={cx:(T.e/DPR-VW/2)/cam.s+cam.x,cz:(T.f/DPR-VH/2)/cam.s+cam.z,ang:Math.atan2(T.b,T.a)*180/Math.PI,w:a[2]};seq.push("d");}return di.call(this,i,...a);};'
          + 'try{render(1/30);}finally{appel=a0;ctx.fill=f;ctx.drawImage=di;}r.seq=seq.join("");r.vivant=window.__vivant;return r;})()')`);
        const apres = v => v.seq.includes('t') && v.seq.indexOf('d') > v.seq.lastIndexOf('t'), avant = v => v.seq.includes('t') && v.seq.indexOf('d') >= 0 && v.seq.indexOf('d') < v.seq.indexOf('t');
        { await pd.click('#decList [data-dec="d1"]'); await sleep(200); await pd.selectOption('#mSel #decHaut', '0'); await sleep(150); const v0 = await vu();
          ok(avant(v0), 'decors : au sol, niveau 0, sous les toits (piliers de la statue) qu\'elle recouvre ' + JSON.stringify(v0));
          await pd.selectOption('#mSel #decRang', '1'); await sleep(150); const v1 = await vu();
          ok(apres(v1) && v1.vivant === 1 && await ed(pd, `window.ED.ready`), 'decors : niveau 1 choisi dans la fenêtre : dessinée au-dessus des toits aussitôt, sans recharger le jeu affiché ' + JSON.stringify(v1));
          await pd.selectOption('#mSel #decRang', '0'); await sleep(150); ok(avant(await vu()), 'decors : retour au niveau 0 : de nouveau sous les toits, aussitôt');
          await pd.selectOption('#mSel #decHaut', '8'); await sleep(150); ok(apres(await vu()), 'decors : hauteur 8 m (niveau 0) : au-dessus des toits de 1,3 m, aussitôt (hauteur plus grande à rang égal)');
          const dm = await ed(pd, `ED.decors.list()[0]`); await pd.keyboard.press('Escape'); await sleep(60);
          ok(dm.rang === undefined && dm.haut === 8, 'decors : niveau 0 : clé rang absente'); }
        await drag(pd, await sc(-29, -.7), await sc(-24, -.7)); d = (await ed(pd, `ED.decors.list()`))[0];
        ok(Math.abs(d.x + 24) < .15 && Math.abs(d.z + .7) < .15 && !(await ed(pd, `ED.modal()`)), 'decors : glissée de 5 m (sans fenêtre) ' + d.x + ', ' + d.z);
        { const v = await vu(); ok(Math.abs(v.cx - d.x) < .01 && Math.abs(v.cz - d.z) < .01 && v.vivant === 1, 'decors : position dessinée par le jeu affiché = position glissée, sans recharger ' + JSON.stringify(v)); }
        const c0 = await ed(pd, `ED.decors.corner('d1',0)`), c2 = await ed(pd, `ED.decors.corner('d1',2)`);
        await drag(pd, await sc(c0[0], c0[1]), await sc(c0[0] + (c0[0] - c2[0]), c0[1] + (c0[1] - c2[1]))); d = (await ed(pd, `ED.decors.list()`))[0];
        const c2b = await ed(pd, `ED.decors.corner('d1',2)`);
        ok(Math.abs(d.w - 12) < .3 && Math.abs(d.h / d.w - .5) < .01 && Math.hypot(c2b[0] - c2[0], c2b[1] - c2[1]) < .15, 'decors : coin glissé : 12 x 6 m, proportions gardées, coin opposé fixe ' + d.w + ' x ' + d.h);
        { const v = await vu(); ok(Math.abs(v.w - d.w) < .01 && v.vivant === 1, 'decors : taille dessinée par le jeu affiché = taille glissée, sans recharger ' + v.w); }
        const rh = await ed(pd, `ED.decors.rot('d1')`); await drag(pd, await sc(rh[0], rh[1]), await sc(d.x + 8, d.z)); d = (await ed(pd, `ED.decors.list()`))[0];
        ok(Math.abs(d.angle - 90) < 2 && d.w > 11, 'decors : rond glissé à l\'est : tournée de ' + d.angle + '°');
        { const v = await vu(); ok(Math.abs(v.ang - d.angle) < .01 && v.vivant === 1, 'decors : angle dessiné par le jeu affiché = angle glissé, sans recharger ' + v.ang); }
        await pd.setInputFiles('#decFile', tmp); await pd.waitForFunction(() => /Cliquer sur la carte/.test((document.getElementById('decMsg') || {}).textContent || ''), null, { timeout: 10000 });
        ok(fs.readdirSync(DIR).filter(f => f.startsWith('essai-decor-' + process.pid)).length === 1, 'decors : même fichier choisi deux fois : un seul fichier dans img/decors/');
        await pd.click('#bDecAdd'); await sleep(100);
        ok(!/Cliquer/.test(await pd.textContent('#bDecAdd')) && (await ed(pd, `ED.decors.list()`)).length === 1, 'decors : pose annulée par le bouton');
        const post = (name, data) => ed(pd, `fetch('/api/decors',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:${JSON.stringify(name)},data:${JSON.stringify(data)}})}).then(r=>r.status)`);
        const b64 = s => Buffer.from(s).toString('base64');
        ok(await post('x.svg', b64('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')) === 422 && await post('x.png', b64('pas un png')) === 422 && await post('x.gif', b64('GIF89a')) === 422
          && await post('x.svg', b64('<svg xmlns="http://www.w3.org/2000/svg"><image href="https://exemple.org/a.png"/></svg>')) === 422 && !fs.readdirSync(DIR).some(f => /^x\./.test(f)), 'decors : SVG avec script ou ressource externe, PNG illisible, GIF refusés (rien d\'écrit)');
        const diffOk = g => ed(pd, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:${JSON.stringify(g)}})}).then(r=>r.json()).then(r=>r.ok)`);
        const D0 = { id: 'a', src: 'img/decors/a.svg', x: 0, z: 0, w: 4, angle: 0, haut: 2 };
        ok(await diffOk({ decors: [D0] }) === true && await diffOk({ decors: [Object.assign({}, D0, { src: '../lieux/x.svg' })] }) === false && await diffOk({ decors: [Object.assign({}, D0, { w: 0 })] }) === false
          && await diffOk({ decors: [D0, D0] }) === false && await diffOk({ decors: [Object.assign({}, D0, { rang: 9 })] }) === false && await diffOk({ decors: [Object.assign({}, D0, { z9: 1 })] }) === false, 'decors : serveur : format accepté ; chemin hors img/decors, taille nulle, id en double, rang hors bornes, clé inconnue refusés');
        await pd.click('#bDiff'); await pd.waitForSelector('#diff .a', { timeout: 10000 }); await pd.click('#bSave'); await pd.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 10000 });
        const G = S.parse(fs.readFileSync(gp(id), 'utf8')).decors;
        ok(G && G.length === 1 && G[0].src === src && G[0].haut === 8 && Math.abs(G[0].angle - 90) < 2, 'decors : enregistrés dans ' + id + '.game.js ' + JSON.stringify(G));
        await pd.click('#bCancel'); await sleep(80);
        await pd.click('#decList [data-dec="d1"]'); await sleep(150); await pd.click('#mSel #bDecDel'); await sleep(100);
        ok(!(await ed(pd, `'decors' in ED.draft()`)) && !(await ed(pd, `ED.modal()`)), 'decors : image supprimée (liste vide retirée de GAME)');
        await pd.close();
        const jd = await browser.newPage({ viewport: { width: 900, height: 600 } }); jd.on('pageerror', e => errors.push('decors jeu: ' + String(e.message || e)));
        await jd.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT); await jd.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 30000 });
        await jd.waitForFunction(() => GM.decors && decorImg(GM.decors[0].src), null, { timeout: 10000 });
        const J = await jd.evaluate(`(()=>{act('speed',0);cam.g=null;cam.follow=-1;cam.x=GM.decors[0].x;cam.z=GM.decors[0].z;cam.s=14;G.wx.type='sun';wet=0;let n=0;const di=ctx.drawImage,im=decorImg(GM.decors[0].src);ctx.drawImage=function(a,...r){if(a===im)n++;return di.call(this,a,...r);};render(.05);ctx.drawImage=di;return {n,sh:!!DECOR_SH.get(GM.decors[0])};})()`);
        ok(J.n === 1 && J.sh, 'decors : jeu.html (file://) : image chargée par Image(), dessinée, ombre calculée ' + JSON.stringify(J));
        await jd.close();
      } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id));
        for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR) : []) if (f.startsWith('essai-decor-' + process.pid) || /^x\./.test(f)) fs.unlinkSync(path.join(DIR, f));
        if (!dirHad && fs.existsSync(DIR) && !fs.readdirSync(DIR).length) { fs.rmdirSync(DIR); try { fs.rmdirSync(path.dirname(DIR)); } catch (e) { } } try { fs.unlinkSync(tmp); } catch (e) { } }
      ok(!errors.length, 'decors : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      console.log(id + ' (décors images) :\n  ' + out.join('\n  '));
    }
    // ── freins et gare sur la carte (#57 point 4) : chaque zone de freinage (Frein 1…n, toutes identiques) et la gare cliquables (contour orange, priorité la plus basse) ;
    //    clic = fenêtre modale commune (curseurs bornés, boutons, Origine ; aucune saisie) ; GAME.site.zones / catwalks.side / stopBack écrits, validés, appliqués par le moteur
    for (const id of (!ONLY || ONLY === 'freins' ? ['goudurix', 'oziris'] : []).filter(e => fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', e + '.js')))) {
      const out = [], errors = [], ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
      const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null; if (had != null) fs.unlinkSync(gp(id));
      try {
        await startServer();
        const pn = await browser.newPage({ viewport: { width: 1200, height: 760 } });
        pn.on('pageerror', e => errors.push(String(e.message || e)));
        await pn.goto(BASE + '/editor/?site=' + id);
        const rdn = async () => { for (;;) { await pn.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(700); if (await pn.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
        await rdn();
        const F = await ed(pn, `ED.freins.info()`), nbk = await ed(pn, `ED.E('BLK.length')`), ZF = await ed(pn, `ED.E('ZF')`), ctx = { blocs: F.zones.length, blk: nbk };
        ok(F.zones.length >= 1 && F.zones.every((z, i) => z.name === 'Frein ' + (i + 1) && z.id === 'B' + (i + 1) && z.pts.length > 2) && F.gare.name === 'Gare' && F.gare.pts.length > 2,
          `freins ${id} : zones ${F.zones.map(z => z.name).join(', ')} et gare dessinées sur la carte (aucune « finale »)`);
        ok(await pn.locator('#freinsBox [data-fsel]').count() === F.zones.length + 1 + (F.lift ? 1 : 0) && !/[Ff]rein final|avant gare/.test(await pn.textContent('body')), `freins ${id} : un bouton par zone, le lift et la gare dans la section, aucun texte « frein final »`);
        const at = async (P, f = .5) => { const q = P[Math.min(P.length - 1, Math.round((P.length - 1) * f))]; await ed(pn, `(()=>{const c=ED.E('cam');c.g=null;c.follow=-1;c.key='';c.x=${q[0]};c.z=${q[1]};c.s=10;})()`); await sleep(250); return ed(pn, `ED.toScr(${q[0]},${q[1]})`); };
        const esc = async () => { await pn.keyboard.press('Escape'); await sleep(80); };
        const setR = async (k, v) => { await pn.evaluate(([k, v]) => { const el = document.querySelector('#mSel [data-fr="' + k + '"]'); el.value = v; el.dispatchEvent(new Event('change')); }, [k, v]); await rdn(); };
        for (const z of F.zones) { // clic sur chaque zone : fenêtre au nom de la zone, mêmes réglages partout
          const q = await at(z.pts); await pn.mouse.click(q[0], q[1]); await sleep(250);
          const sl = await ed(pn, `ED.sel()`), keys = await pn.evaluate(() => [...document.querySelectorAll('#mSel [data-fr],#mSel [data-fb]')].map(e => e.dataset.fr || e.dataset.fb).filter((v, i, a) => a.indexOf(v) === i).join());
          ok(sl && sl.t === 'freins' && sl.id === z.id && await ed(pn, `ED.modal()`) && (await pn.textContent('#mSelT')) === z.name && !(await pn.$('#mSel input[type=number],#mSel input[type=text]')) && /^trim,launch,stop,hold,drive(,dv,da)?,cw$/.test(keys),
            `freins ${id} : clic sur ${z.name} = fenêtre « ${z.name} », réglages ${keys}, aucun champ à saisir`); await esc(); }
        { const A = await ed(pn, `ED.area()`), c = A.reduce((o, p) => [o[0] + p[0] / A.length, o[1] + p[1] / A.length], [0, 0]); let sa = null; // priorité : la zone d'attente reste au-dessus de la gare
          for (const v of A) { const q = await at([[(c[0] + v[0]) / 2, (c[1] + v[1]) / 2]]); await pn.mouse.click(q[0], q[1]); await sleep(250); sa = await ed(pn, `ED.sel()`); await esc(); if (sa && sa.t !== 'depth') break; } // hors de la poignée des travées
          ok(sa && sa.t === 'area', `freins ${id} : clic dans la zone d'attente = zone d'attente (priorité sur la gare)` + (sa && sa.t === 'area' ? '' : ' ' + JSON.stringify(sa))); }
        // dernière zone (avant la gare ou le pont) : arrêt obligatoire NON, vitesse limite, passerelle ; appliqués par le moteur (ZRG) ; fenêtre gardée après le rechargement
        const zl = F.zones[F.zones.length - 1]; let q = await at(zl.pts, .4); await pn.mouse.click(q[0], q[1]); await sleep(250);
        ok(await pn.getAttribute('#mSel [data-fb="stop"][data-v="true"]', 'aria-pressed') === 'true', `freins ${id} : ${zl.name} : arrêt obligatoire par défaut (moteur d'avant), affiché`);
        await pn.click('#mSel [data-fb="stop"][data-v="false"]'); await rdn();
        ok((await ed(pn, `ED.draft().site.zones['${zl.id}'].stop`)) === false && (await ed(pn, `ED.E('${zl.id === ZF ? 'ZFR' : 'ZPR'}.stop')`)) === false && await ed(pn, `ED.modal()`) && (await pn.textContent('#mSelT')) === zl.name && await pn.isDisabled('#mSel [data-fr="hold"]'),
          `freins ${id} : ${zl.name} sans arrêt obligatoire : écrit, appliqué, fenêtre rouverte, temps d'arrêt grisé`);
        await setR('trim', 4.5);
        ok((await ed(pn, `ED.draft().site.zones['${zl.id}'].trim.v`)) === 4.5 && (await ed(pn, `ED.E('${zl.id === ZF ? 'ZFR' : 'ZPR'}.tr')`)) === 4.5 && /4,5 m\/s/.test(await pn.textContent('#mSel')), `freins ${id} : ${zl.name} vitesse limite 4,5 m/s (curseur) écrite et appliquée`);
        await pn.click('#mSel [data-fb="cw"][data-v="left"]'); await rdn();
        ok((await ed(pn, `ED.draft().site.catwalks.side['${zl.id}']`)) === 'left' && (await ed(pn, `ED.E('SITE.catwalks.side["${zl.id}"]')`)) === 'left', `freins ${id} : passerelle de ${zl.name} à gauche (catwalks.side)`);
        const v1 = S.validate(await ed(pn, `ED.draft()`), ctx);
        ok(!v1.errors.length, `freins ${id} : schéma valide (${JSON.stringify(await ed(pn, `ED.draft().site`))})`, v1.errors);
        const sv = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:ED.draft(),ctx:${JSON.stringify(ctx)}})}).then(r=>r.json()).then(j=>j.ok===true)`);
        const sx = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{zones:{B${F.zones.length + 1}:{stop:true}}}},ctx:${JSON.stringify(ctx)}})}).then(r=>r.json()).then(j=>j.ok===false)`);
        ok(sv && sx, `freins ${id} : serveur : accepté ; zone B${F.zones.length + 1} inexistante refusée`);
        await pn.click('#mSel #bFRev'); await rdn();
        ok(!(await ed(pn, `!!ED.draft().site`)) && (await ed(pn, `ED.E('${zl.id === ZF ? 'ZFR' : 'ZPR'}.stop')`)) === true, `freins ${id} : Origine de ${zl.name} : GAME.site retiré, arrêt obligatoire revenu`); await esc();
        if (nbk) { // zone suivie d'un canton : mêmes boutons, moteurs NON
          await ed(pn, `ED.freins.show('B1')`); await sleep(200); await pn.click('#mSel [data-fb="drive"][data-v="none"]'); await rdn();
          ok((await ed(pn, `ED.draft().site.zones.B1.drive`)) === false && (await ed(pn, `ED.E('BDRV[0]')`)) === false && !(await ed(pn, `ED.E('ZONES.find(z=>z.id==="B1").drive')`)), `freins ${id} : Frein 1 sans moteurs (drive:false) appliqué`);
          await pn.click('#mSel #bFRev'); await rdn(); ok(!(await ed(pn, `!!ED.draft().site`)) && (await ed(pn, `ED.E('BDRV[0]')`)) === true, `freins ${id} : Origine de Frein 1 (moteurs revenus)`); await esc(); }
        // gare : clic sur son tronçon d'arrêt, arrêt avant la fin de la gare (curseur), Origine ; boutons vers la zone d'attente et les travées
        q = await at(F.gare.pts, .5); await pn.mouse.click(q[0], q[1]); await sleep(250);
        ok((await ed(pn, `ED.sel()&&ED.sel().t+':'+ED.sel().tab`)) === 'attr:gare' && (await pn.textContent('#mSelT')) === 'Attraction' && await pn.isVisible('#mSel [data-fr="stopBack"]') && !(await pn.$('#mSel input[type=number]')), `freins ${id} : clic sur la gare = fenêtre « Attraction », onglet « Gare » (${F.gare.osm ? 'quai lu dans OSM' : 'profondeurs du quai par curseurs'})`);
        await setR('stopBack', 1.5);
        ok((await ed(pn, `ED.draft().site.stopBack`)) === 1.5 && (await ed(pn, `ED.E('SITE.stopBack')`)) === 1.5 && (await pn.textContent('#mSelT')) === 'Attraction', `freins ${id} : gare : arrêt 1,5 m avant la fin (stopBack) écrit et appliqué`);
        await pn.click('#mSel #bFRev'); await rdn(); ok(!(await ed(pn, `!!ED.draft().site`)), `freins ${id} : Origine de la gare`);
        await pn.click('#mSel #bFArea'); await sleep(150); ok((await ed(pn, `ED.sel().t`)) === 'area' && await ed(pn, `ED.modal()`), `freins ${id} : gare → zone d'attente du quai`); await esc();
        { const q0 = await at(F.zones[0].pts, .5), c0 = await ed(pn, `[ED.E('cam').x,ED.E('cam').z]`); await drag(pn, q0, [q0[0] + 50, q0[1]]); await sleep(100); // glisser sur une zone : la carte se déplace
          const c1 = await ed(pn, `[ED.E('cam').x,ED.E('cam').z]`); ok(c1[0] < c0[0] - 3 && !(await ed(pn, `ED.modal()`)) && !(await ed(pn, `!!ED.draft().site`)), `freins ${id} : glisser sur une zone déplace la carte, n'écrit rien`); }
        await pn.close();
      } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
      ok(!errors.length, 'freins : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
      console.log(id + ' (freins et gare) :\n  ' + out.join('\n  '));
    }
    // ── éditeur sans rechargement (propriétaire 07/12) : --seulement=rechargement ; bloc dans tools/editor-test-rechargement.js
    if (!ONLY || ONLY === 'rechargement') fail += await require('./editor-test-rechargement.js')({ browser, ROOT, BASE, startServer, stopServer, gp, ed, drag, sleep });
    // ── fenêtre « Attraction » à onglets et panneau allégé (propriétaire 14/12) : --seulement=attraction ; bloc dans tools/editor-test-attraction.js
    if (!ONLY || ONLY === 'attraction') fail += await require('./editor-test-attraction.js')({ browser, ROOT, BASE, startServer, stopServer, gp, ed, drag, sleep });
    // ── page du lieu : horaires, postes de maintenance et objectif commun (osmrides#74, #57 point 1) : --seulement=lieu ; bloc dans tools/editor-test-lieu.js (dépôt de jeu jetable)
    if (!ONLY || ONLY === 'lieu') fail += await require('./editor-test-lieu.js')({ browser, ROOT, LIB, BASE, lancer, ed, sleep });
    // ── fenêtres modales (propriétaire 08/12 : lift, rail mobile, angle des barrières, file et quai en fenêtres) : --seulement=modales ; bloc dans tools/editor-test-modales.js
    if (!ONLY || ONLY === 'modales') fail += await require('./editor-test-modales.js')({ browser, ROOT, BASE, LIB, lancer, ed, drag, sleep });
    // ── rail mobile du circuit sans garage (osmrides#74, propriétaire 08/12) : --seulement=rail-mobile ; bloc dans tools/editor-test-rail-mobile.js
    if (!ONLY || ONLY === 'rail-mobile') fail += await require('./editor-test-rail-mobile.js')({ browser, ROOT, BASE, LIB, lancer, ed, drag, sleep });
    // ── hauteurs du circuit (propriétaire 08/12, #57 point 5 : points sur la carte, vue de profil zoomable) : --seulement=hauteurs ; bloc dans tools/editor-test-hauteurs.js
    if (!ONLY || ONLY === 'hauteurs') fail += await require('./editor-test-hauteurs.js')({ browser, ROOT, BASE, lancer, ed, drag, sleep });
    // ── frein modifié sans régénérer les textures (propriétaire 10/12) : --seulement=perf ; bloc dans tools/editor-test-perf.js
    if (!ONLY || ONLY === 'perf') fail += await require('./editor-test-perf.js')({ browser, ROOT, BASE, startServer, stopServer, gp, ed, sleep });
    // ── caméras et limites de la carte en WYSIWYG (propriétaire 10/12) : --seulement=cameras ; bloc dans tools/editor-test-cameras.js
    if (!ONLY || ONLY === 'cameras') fail += await require('./editor-test-cameras.js')({ browser, ROOT, BASE, LIB, lancer, ed, drag, sleep });
    // ── type et vitesse du lift, disposition des places (propriétaire 10/12) : --seulement=lift ; bloc dans tools/editor-test-lift.js
    if (!ONLY || ONLY === 'lift') fail += await require('./editor-test-lift.js')({ browser, ROOT, BASE, lancer, ed, sleep });
    // ── fluidité de la carte (propriétaire 11/12 : latence au glisser et au zoom) : --seulement=perf-carte ; bloc dans tools/editor-test-perf-carte.js
    if (!ONLY || ONLY === 'perf-carte') fail += await require('./editor-test-perf-carte.js')({ browser, ROOT, BASE, LIB, lancer, sleep });
    // ── entraînement des zones de freinage et de la gare (propriétaire 11/12) : --seulement=entrainement ; bloc dans tools/editor-test-entrainement.js
    if (!ONLY || ONLY === 'entrainement') fail += await require('./editor-test-entrainement.js')({ browser, ROOT, BASE, lancer, ed, sleep });
    // ── matière des tunnels et renvoi de ele vers OSM (#74, propriétaire 11/12) : --seulement=tunnel, ele ou tunnel-ele ; blocs dans tools/editor-test-tunnel.js et tools/editor-test-ele.js
    if (!ONLY || ONLY === 'tunnel' || ONLY === 'tunnel-ele') fail += await require('./editor-test-tunnel.js')({ browser, ROOT, BASE, lancer, ed, sleep });
    if (!ONLY || ONLY === 'ele' || ONLY === 'tunnel-ele') fail += await require('./editor-test-ele.js')({ browser, ROOT, BASE, lancer, ed, sleep });
  } finally {
    await browser.close(); await stopServer();
    if (lieuBak != null) fs.writeFileSync(LIEU_F, lieuBak); else try { fs.unlinkSync(LIEU_F); } catch (e) { } // lieu.js d'origine rendu (ou celui du test retiré)
    for (const id of SITES) { if (backup[id] != null) fs.writeFileSync(gp(id), backup[id]); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
  }
  console.log(fail ? 'FAIL (' + fail + ')' : 'PASS');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); try { srv && srv.kill(); } catch (_) { } process.exit(1); });
