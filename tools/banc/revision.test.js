// Micro-test : entretien des trains (montagnes-russes/exploitation.js, propriétaire 24/12) : usure par tour, train fatigué plus long à vérifier, révision au garage par une équipe à part, sauvegarde.
require('./lib.js').essai('revision', async ({ ouvrir, ok }) => {
  const page = await ouvrir({}, { width: 1000, height: 700 });
  const r = await page.evaluate(() => { const o = {}; act('speed', 0); G.wx.next = 1e6; G.sandbox = false; const va = s => { for (let i = 0; i < s * 20; i++) step(.05); };
    const t = trains[trains.length - 1]; o.n = trains.length; o.etats = [10, 60, 85].map(w => { t.wear = w; return etatTrain(t); }); t.wear = 100; o.fat = fatigue(t); t.wear = 40; o.fat0 = fatigue(t); t.wear = 60;
    { const st = t.st; t.st = 'run'; act('revise', String(t.i)); t.st = st; } o.refus = !!t.rev; t.st = 'garage'; t.mv = 0; const m = G.money; act('revise', String(t.i)); o.rev = t.rev; o.cout = m - G.money; ui(); act('trainSel', t.i); ui(); o.txt = $('trBWT').textContent;
    o.libre = !G.job; o.recule = yardBack(t); va(100); o.mi = [t.rev, t.wear]; const d = t2zSave.capture(); o.garde = JSON.stringify(d).includes('"rev":' + Math.round(t.rev)) || JSON.stringify(d).includes('"rev":'); va(60); o.fin = [t.rev, t.wear, G.stats.rev]; return o; });
  ok('états : bon état, à réviser, révision urgente', r.etats.join() === 'bon état,à réviser,révision urgente', r); ok('train fatigué : vérification plus longue', r.fat === 1 && r.fat0 === 0, r);
  ok('révision refusée hors du garage, payée au garage', !r.refus && r.rev === 150 && r.cout === 600, r); ok('équipe technique libre, train retenu pendant la révision', r.libre && !r.recule, r);
  ok('pupitre : état affiché', /en révision/.test(r.txt), r); ok('révision en cours puis finie', r.mi[0] > 45 && r.mi[0] < 55 && r.mi[1] === 60 && r.fin[0] === 0 && r.fin[1] === 0 && r.fin[2] === 1 && r.garde, r);
  await page.close();
});
