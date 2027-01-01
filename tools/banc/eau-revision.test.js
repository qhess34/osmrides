'use strict';
// Micro-test : révision des bateaux sans local à treuil (aquatique/entretien.js, propriétaire 31/12) : en gare, entrée fermée et sans visiteurs, bateau à l'arrêt ; bateau hors service à vide ; sauvegarde.
const fs = require('fs'), os = require('os'), path = require('path'), { pageEau } = require('./eau.js');
require('./lib.js').essai('eau-revision', async ({ navigateur, ok, erreurs }) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rev-')), page = (o, mode, save) => pageEau(navigateur(), tmp, o, mode || 'career', erreurs, save);
  const PIR = { freins: true, water: { boats: 5, station: 'arret', boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } } };
  const [pir, plat] = await Promise.all([page(PIR), page({ plateau: true })]);
  // gare à l'arrêt : un bateau hors service part à vide ; fermeture : chacun est révisé à quai, à la suite
  const a = await pir.evaluate(() => { const r = {}; bateaux.forEach(o => { o.wear = 60; o.hs = false; }); act('open'); G.crowd = 3; const h = bateaux[1]; h.hs = true; let monte = false; va(900, () => { monte = monte || h.seats.some(Boolean); return h.tours > 2; }); r.tours = h.tours > 2; r.vide = !monte; r.autres = G.stats.riders > 0; r.ouvert = bateaux.every(o => !o.rev);
    act('open'); act('evac'); for (const o of bateaux) { o.wear = 60; o.tours = 0; } const c = G.stats.costs; r.ferme = va(1200, () => bateaux.some(o => o.rev > 0)); r.sans = horsExploitation(); const o = bateaux.find(o => o.rev > 0); r.quai = aQuai() === o; r.refus = /révision/.test(refusDepart()); const s = o.s; render(.05); ui(); r.txt = /Révision en cours en gare : 1 bateau/.test($('atTxt').textContent); 
    va(40); r.fixe = o.s === s; r.save = [t2zSave.KEY, JSON.stringify(t2zSave.capture())]; r.rev = o.rev; r.i = o.i; va(1500, () => bateaux.every(o => !aEntretenir(o))); r.tous = bateaux.every(o => o.wear < 25 && !o.hs) && G.stats.rev === 5; r.chev = chev; return r; });
  ok('bateau hors service : il tourne à vide, le service continue', a.tours && a.vide && a.autres && a.ouvert, Object.assign({}, a, { save: 0 })); ok('fermeture : révision du bateau à quai, départ refusé, bateau immobile, pupitre', a.ferme && a.sans && a.quai && a.refus && a.fixe && a.txt, Object.assign({}, a, { save: 0 }));
  ok('opérateurs en automatique : tous révisés l\'un après l\'autre', a.tous && a.chev === 0, Object.assign({}, a, { save: 0 }));
  const p2 = await page(PIR, 'career', a.save), g = await p2.evaluate(i => { const o = bateaux[i], r = { rev: o.rev, w: o.wear }; va(60); r.fin = !o.rev && o.wear === 0; return r; }, a.i); ok('partie reprise pendant la révision', Math.abs(g.rev - a.rev) < .2 && g.w > 50 && g.fin, [g, a.rev]);
  // plateau : rien tant qu'il tourne ; arrêté, toutes les bouées de la gare ensemble ; il ne repart qu'à la fin
  const b = await plat.evaluate(() => { const r = {}; bateaux.forEach(o => { o.wear = 60; }); va(120); r.marche = bateaux.every(o => !o.rev); act('tapisGare'); const S = bateaux.filter(o => dansGare(o) != null).length, c = G.stats.costs; va(5); const R = bateaux.filter(o => o.rev > 0); r.n = R.length > 0 && R.length === S; r.cout = Math.round((G.stats.costs - c) / 80) === R.length;
    act('tapisGare'); act('open'); const s = R[0].s; va(20); r.verrou = !gareMarche() && R[0].s === s; ui(); r.bouton = $('bTapisG').textContent === 'RÉVIS.'; const w = fournit('revisionEnCours'); r.equipe = Array.isArray(w) && isFinite(w[0]); va(75); r.repart = gareMarche() && R.every(o => o.wear === 0) && R[0].s !== s; return r; });
  ok('plateau : révision ensemble des bouées de la gare, à l\'arrêt seulement, puis il repart', Object.values(b).every(Boolean), b);
  fs.rmSync(tmp, { recursive: true, force: true });
});
