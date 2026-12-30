// Micro-test : entretien des trains (montagnes-russes/exploitation.js, propriétaire 24/12) : usure par tour, train fatigué plus long à vérifier, révision au garage par une équipe à part, sauvegarde.
require('./lib.js').essai('revision', async ({ ouvrir, ok }) => {
  const page = await ouvrir({}, { width: 1000, height: 700 });
  const r = await page.evaluate(() => { const o = {}; act('speed', 0); G.wx.next = 1e6; G.sandbox = false; const va = s => { for (let i = 0; i < s * 20; i++) step(.05); };
    const t = trains[trains.length - 1]; o.n = trains.length; o.etats = [10, 60, 85].map(w => { t.wear = w; return etatTrain(t); }); t.wear = 100; o.fat = fatigue(t); t.wear = 40; o.fat0 = fatigue(t); t.wear = 60;
    trains.forEach(q => { if (q !== t) { q.wear = 0; } }); t.wear = 30; t.st = 'garage'; t.mv = t.ld = 0; t.route = false; t.lane = 0; t.g = LANES[0].stop; va(.1); o.repos = !!t.rev; /* rangé depuis le début, peu usé */
    const m = G.money; t.route = true; t.mv = 1; const g = t.g; t.g -= 2; step(.05); o.roule = !!t.rev; va(20); o.cout = m - G.money; o.rev = t.rev; o.pose = Math.abs(t.g - g) < .1; ui(); act('trainSel', t.i); ui(); o.txt = $('trTxt').textContent; t.rev = 150;
    o.libre = !G.job; o.recule = yardBack(t); va(100); o.mi = [t.rev, t.wear]; const d = t2zSave.capture(); o.garde = JSON.stringify(d).includes('"rev":' + Math.round(t.rev)) || JSON.stringify(d).includes('"rev":'); va(60); o.fin = [t.rev, t.wear, G.stats.rev]; return o; });
  const f = await page.evaluate(() => { const o = {}, va = s => { for (let i = 0; i < s * 20; i++) step(.05); }, q = trains[0], t = trains[trains.length - 1]; t.wear = 55; t.route = false; t.rev = 0; va(.1); o.use = t.rev > 0; t.rev = 0; t.wear = 0; // au garage depuis le début mais à réviser
    q.st = 'station'; q.phase = 'fault'; q.fault = 'lapbars'; G.job = null; startJob('trackRev'); if (!G.job) G.job = { type: 'liftFix', rem: 2, dur: 2, label: '' }; G.job.rem = 2; va(1); o.attend = q.fault; va(1.5); o.job = G.job && G.job.type; va(9); o.fin = [q.fault, q.phase]; return o; });
  ok('au garage et à réviser : révisé d\'office', f.use, f); ok('défaut de lapbar : réarmé par l\'équipe technique, dès qu\'elle est libre', f.attend === 'lapbars' && f.job === 'rearm' && !f.fin[0] && f.fin[1] !== 'fault', f);
  ok('états : bon état, à réviser, révision urgente', r.etats.join() === 'bon état,à réviser,révision urgente', r); ok('train fatigué : vérification plus longue', r.fat === 1 && r.fat0 === 0, r);
  ok('train envoyé au garage : révisé d\'office une fois rangé, une seule fois payé ; train au repos peu usé : non', !r.repos && !r.roule && r.pose && r.rev > 120 && r.rev < 150 && Math.round(r.cout) >= 600 && r.cout < 640, r); ok('équipe technique libre, train retenu pendant la révision', r.libre && !r.recule, r);
  ok('pupitre : état affiché', /en révision/.test(r.txt), r); ok('révision en cours puis finie', r.mi[0] > 45 && r.mi[0] < 55 && r.mi[1] === 30 && r.fin[0] === 0 && r.fin[1] === 0 && r.fin[2] === 1 && r.garde, r);
  await page.close();
});
