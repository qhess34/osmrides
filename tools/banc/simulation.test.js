'use strict';
/* Micro-test : simulation des scripts de l'éditeur (engine/noyau/scripts-simulation.js ; propriétaire, 29/12) : véhicule avancé à la main, frein activé puis désactivé, retenue, lift arrêté, second véhicule,
   capteur, partie intacte. Trains et bateaux. */
const fs = require('fs'), os = require('os'), path = require('path'), { ecrireEau } = require('./eau.js');
require('./lib.js').essai('simulation', async ({ ouvrir, ok, navigateur, erreurs }) => {
  const essai = ([F, LI]) => { act('speed', 0); G.auto = true; window.requestAnimationFrame = () => 0; for (let i = 0; i < 40; i++) step(.05);
    const R = {}, Z = scrTous('zones'), f = Z.find(z => z.id === F).plage, l = Z.find(z => z.id === LI).plage, q = frameAt((f[1] + 4) % L, mkF()).p, b = (z, e) => [{ b: 'frein', z, e }];
    SITE.scripts = { capteurs: [{ id: 'c1', name: 'Après', x: q.x, z: q.z, y: q.y }], liste: [
      { id: 's1', name: 'activer', quand: { q: 'arrive', c: 'c1' }, blocs: b(F, 'serre') }, { id: 's2', name: 'lift', quand: { q: 'entre', z: LI }, blocs: [{ b: 'lift', l: LI, e: 'arret' }, { b: 'attends', s: 2 }, { b: 'lift', l: LI, e: 'marche' }, { b: 'frein', z: F, e: 'lache' }] }] };
    for (let i = 0; i < 3; i++) step(.05); const partie = () => JSON.stringify([G.scr, G.zs, G.zl, G.auto, G.estop, scrTous('vehicules')]), avant = partie(), etat = id => simEtat(SIM.Z.find(z => z.id === id)), v = () => SIM.V[0];
    simOuvre(); R.nom = v().name; simPose(0, f[0] - 3); R.libre = etat(F) === ''; simAvance(0, simAval(v().s, f[1]) + 2); R.passe = !v().tenu && etat(F) === ''; simAvance(0, 3); R.active = etat(F) === 'serre' && SIM.log.some(o => /activé/.test(o.m) && o.k === 'rouge') && simVue().occ.c1;
    simAvance(0, SIM.long + 1); simAjoute(); simPose(1, f[0] - 1); simAvance(1, 500); R.retenu = v().s !== SIM.V[1].s && !!SIM.V[1].tenu && Math.abs(simAval(SIM.V[1].s, f[1])) < .3; R.tenu = SIM.V[1].tenu;
    simAvance(0, simAval(v().s, l[0]) + 3); R.lift = etat(LI) === 'serre' && !!v().tenu; const s0 = v().s; simAvance(0, 5); R.fixe = v().s === s0; for (let i = 0; i < 25; i++) simTemps(.1); R.repart = etat(LI) === '' && etat(F) === ''; simAvance(0, 5); R.avance = simAval(s0, v().s) > 4;
    SIM.V[1].va = true; for (let i = 0; i < 20; i++) simTemps(.1); R.seul = simAval(f[1], SIM.V[1].s) > 3 && simAval(f[1], SIM.V[1].s) < 20; R.vue = simVue().Z.every(z => z.pts.length > 1) && scriptsEd().zones.length === SIM.Z.length; R.partie = partie() === avant; simFerme(); R.ferme = SIM === null && SCRSIM === null && partie() === avant; return R; };
  const bon = (n, r) => { ok(n + ' : véhicule libre, puis frein activé par le capteur', r.libre && r.passe && r.active, r); ok(n + ' : le suivant est retenu au bout du frein', r.retenu, r); ok(n + ' : lift arrêté puis remis en marche, frein désactivé, tout repart', r.lift && r.fixe && r.repart && r.avance && r.seul, r); ok(n + ' : la partie n\'est pas touchée', r.vue && r.partie && r.ferme, r); };
  const p = await ouvrir({ freins: true, trains: 1 }), a = await p.evaluate(essai, ['B1', 'Lift']); bon('trains', a); ok('trains : nommé « Train 1 »', a.nom === 'Train 1', a.nom); await p.close();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-')), w = await navigateur().newPage(); w.on('pageerror', x => erreurs.push(String(x.message)));
  await w.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(tmp, { freins: true, water: { boats: 6, station: 'arret', boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } } })) + '&mode=sandbox'); await w.waitForFunction(() => window.G && window.t2zSave && typeof QUAI !== 'undefined');
  await w.evaluate(() => act('closeHelp')); const b = await w.evaluate(essai, ['F2', 'Lift2']); bon('bateaux', b); ok('bateaux : nommé « Bateau 1 »', b.nom === 'Bateau 1', b.nom); fs.rmSync(tmp, { recursive: true, force: true });
});
