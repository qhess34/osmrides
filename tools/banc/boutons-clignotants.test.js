'use strict';
/* Boutons du pupitre qui clignotent tant que leur action temporaire est en cours (propriétaire, 24/12), trains et bateaux : début, fin, arrêt d'urgence, pause, partie reprise, bouton grisé,
   même phase, mouvement réduit, état annoncé. Mécanisme : enCours(), engine/noyau/interface.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { essai } = require('./lib.js'), { ecrireEau } = require('./eau.js');
const aide = () => { window.mv = () => { ui(); return [...document.querySelectorAll('button.mv')].map(b => b.id || b.dataset.arg).sort().join(); };
  window.va = (s, f) => { for (let i = 0; i < s * 20; i++) { step(.05); if (f && f()) return true; } return !f; }; };
essai('boutons-clignotants', async ({ ouvrir, ok, navigateur, erreurs }) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clignote-'));
  const eau = async (nom, o, avant) => {
    const p = await navigateur().newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', e => erreurs.push(String(e.message).slice(0, 200)));
    if (avant) await p.addInitScript(([k, d]) => localStorage.setItem(k, d), avant);
    await p.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(nom.endsWith('.js') ? nom : ecrireEau(path.join(tmp, nom), o)) + '&mode=sandbox');
    await p.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined' && window.act, null, { timeout: 15000 });
    await p.evaluate(aide); await p.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; }); return p; };
  try {
    // montagnes russes : portillons, sécurités, départ, aiguillage, travaux
    const c = await ouvrir({ trains: 2, freins: true }); await c.evaluate(aide);
    const a = await c.evaluate(() => { const r = {}; r.repos = mv();
      act('gates'); va(.2); r.porte = mv(); va(1); r.porteFin = mv(); act('gates'); va(.2); r.ferme = mv(); va(1); r.fermeFin = mv();
      act('res'); r.res = mv(); va(6); r.resFin = mv(); act('res'); va(.5); r.verif = mv(); r.phase = trains.find(t => t.st === 'station').phase; r.verifFin = va(60, () => trains.find(t => t.st === 'station').phase === 'ready') && mv();
      act('auto'); act('auto'); return r; });
    ok('au repos, rien ne clignote', a.repos === '', a); ok('portillons : pendant l\'ouverture et la fermeture seulement', a.porte === 'bGate' && a.porteFin === '' && a.ferme === 'bGate' && a.fermeFin === '', a);
    ok('sécurités : ouverture, puis fermeture et vérification', a.res === 'bRes' && a.resFin === '' && a.phase === 'check' && a.verif === 'bRes' && !/bRes/.test(a.verifFin), a);
    const s = await ouvrir({ trains: 2, freins: true }, { mode: 'career' }); await s.addStyleTag({ content: 'button:disabled{opacity:.4}' }); await s.evaluate(aide);
    const b = await s.evaluate(() => { const r = {}, p = POS_ORDER.find(posLane), id = 'y' + posId(p); r.id = id; if (G.auto) act('auto');
      act('pos', p); va(1); r.bouge = mv(); const B = $(id); r.aria = [B.getAttribute('aria-busy'), B.getAttribute('aria-description')]; act('estop'); va(5); r.stop = mv(); r.k = G.dev.k; act('estop'); r.fin = va(10, () => !devMoving()) && mv(); r.ariaFin = B.hasAttribute('aria-busy');
      act('pos', 0); va(8); r.retour = mv(); G.liftBroken = true; act('depart'); va(1); r.depart = mv(); act('job', 'liftFix'); va(1); r.travaux = mv(); const j = document.querySelector('[data-act=job][data-arg=liftFix]'); r.gris = [j.disabled, getComputedStyle(j).opacity];
      r.ecart = va(25, () => !G.job && trains.every(t => t.st !== 'station')) && mv(); const g = trains.find(t => t.st === 'garage'); act('reviser', g.i); if (!(g.rev > 0)) reviser(g); r.rev0 = mv(); act('trainSel', g.i); r.rev = mv(); g.rev = .01; va(.1); r.revFin = mv(); r.gi = g.i; return r; });
    ok('aiguillage : la position visée clignote, encore pendant l\'arrêt d\'urgence, puis s\'arrête en place', b.bouge === b.id && b.stop === b.id && b.k < 1 && b.fin === '', b);
    ok('état annoncé pendant l\'action seulement', b.aria[0] === 'true' && !!b.aria[1] && !b.ariaFin, b);
    ok('départ ordonné, train retenu : DÉPART clignote ; il cesse au départ', b.depart === 'bGo' && b.ecart === '', b);
    ok('travaux : bouton grisé mais bien visible', /bLiftFix/.test(b.travaux) && b.gris[0] && b.gris[1] === '1', b); ok('révision d\'un train', b.rev0 === 'trB' + b.gi && b.rev.split(',').sort().join() === ['tR', 'trB' + b.gi].join() && b.revFin === '', b);
    // garage : « Envoyer le train », de la voie jusqu'à la gare
    const g = await (async p => { await p.evaluate(aide); return p.evaluate(() => { const r = {}; trains[0].st = 'garage'; trains[0].lane = 0; trains[0].g = LANES[0].stop; trains.length = 1; act('pos', 1); va(8); act('zone', 'L1:d'); let n = 0, k = 0; r.fin = va(90, () => { if (trains[0].mv) { k++; if (mv() === 'zL1_d') n++; } return trains[0].st === 'station'; }); r.n = n; r.k = k; r.apres = mv(); return r; }); })(await ouvrir({}));
    ok('train envoyé du garage : du premier au dernier mètre', g.fin && g.k > 10 && g.n === g.k && g.apres === '', g);
    // bateaux : treuil et réparation
    const AT = { water: { range: false, boats: 14, atelier: { x: .6, z: -15, angle: 90, w: 9, d: 4, places: 3 } } }, p = await eau('atelier', AT);
    const t = await p.evaluate(() => { const r = {}, o = bateaux[0]; r.repos = mv(); act('tapisGare'); if (tapisAval()) act('tapisPartie', 'aval');
      for (const q of bateaux) if (q !== o) q.s = (ATL.sc + L / 2 + q.i * 8) % L; o.s = (ATL.sc + EAU.len / 2) % L; o.v = 0; o.seats.fill(null); G.atelier.sel = 0; act('treuil', 'sortir'); r.sort = mv(); act('estop'); va(3); r.stop = mv(); act('estop'); va(2); r.sort2 = mv();
      r.save = [t2zSave.KEY, JSON.stringify(t2zSave.capture())]; r.pose = va(120, () => o.at.e === 'stock') && mv(); o.at.rev = .01; va(.2); r.revise = mv(); act('treuil', 'remettre'); r.remise = mv(); r.gris = getComputedStyle($('bAtR')).opacity; r.fin = va(120, () => !o.at) && mv(); return r; });
    ok('treuil : SORTIR clignote pendant la sortie, arrêt d\'urgence compris', t.repos === '' && [t.sort, t.stop, t.sort2].every(x => x === 'atB0,bAtS'), t);
    ok('réparation : la case du bateau, jusqu\'à la fin', t.pose === 'atB0' && t.revise === '', t); ok('treuil : RETOUR clignote pendant la remise, puis s\'éteint', t.remise === 'atB0,bAtR' && t.fin === '', t);
    const rep = await eau(path.join(tmp, 'atelier', 'site.js'), null, t.save); ok('partie reprise : le treuil clignote toujours', await rep.evaluate(() => mv()) === 'atB0,bAtS');
    // rendu, à vitesse 0 (pause) : une seconde, tous en phase ; mouvement réduit : allumé fixe
    const vu = () => rep.evaluate(async () => { const v = []; let phase = true; const t0 = performance.now(); while (performance.now() - t0 < 2100) { await new Promise(requestAnimationFrame); const f = ['bAtS', 'atB0'].map(i => getComputedStyle($(i)).filter); v.push(f[0]); if (f[0] !== f[1]) phase = false; } return { phase, etats: [...new Set(v)].length, bascules: v.filter((x, i) => i && x !== v[i - 1]).length }; });
    const r1 = await vu(); ok('voyant : allumé, éteint, une fois par seconde, tous en phase, même en pause', r1.phase && r1.etats === 2 && r1.bascules >= 3 && r1.bascules <= 5, r1);
    await rep.emulateMedia({ reducedMotion: 'reduce' }); const r2 = await vu(); ok('mouvement réduit : voyant fixe', r2.etats === 1 && r2.bascules === 0 && await rep.evaluate(() => getComputedStyle($('bAtS')).filter === 'brightness(1.55)'), r2);
    // gares et freins des bateaux
    const f = await eau('freins', { freins: true, water: { station: 'arret', range: false } });
    const q = await f.evaluate(() => { const r = {}; G.freins[0] = false; r.la = va(400, () => surFrein(0) > 0); act('lacherEau', 0); r.lache = mv(); r.fin = va(120, () => !G.lacher[0]) && !/bLa0/.test(mv()); G.portes = false; G.porteA = .5; r.porte = /bGate/.test(mv()); G.porteA = 0; r.porteFin = !/bGate/.test(mv()); return r; });
    ok('bateaux : LÂCHER jusqu\'au départ, portillons en mouvement', q.la && /bLa0/.test(q.lache) && q.fin && q.porte && q.porteFin, q);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
