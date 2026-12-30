// Micro-test : passage entre plein détail et régime estimé sans créer ni perdre de visiteur (docs/ref/lieu-complet.md étape 3). 20 allers-retours :
// plein détail (le moteur tourne, entrée ouverte, forte affluence, un passager assis) → lieuProfil() → ESTIME.reprendre : file estimée = tous ceux qui attendent (file, accès, places d'attente),
// passagers assis comptés transportés ; régime estimé quelques minutes : arrivés = transportés + abandons + Δfile, exactement ; → ESTIME.versMoteur → lieuReprise : le moteur refait
// exactement cette file (personne aux places d'attente ni assis).
require('./lib.js').essai('estime-conservation', async ({ ouvrir, ok }) => {
  const page = await ouvrir({}, { mode: 'career' });
  const r = await page.evaluate(() => {
    const att = () => { const q = fournit('attenteLieu', { quai: 0, abord: 0 }); return { file: G.queue.length + q.quai, abord: q.abord }; };
    G.open = true; G.crowd = 2.5; G.wx.next = 1e6; const e = ESTIME.neuf(), p = ESTIME.fiche(SITE, OSM, null), GL = { time: G.time, day: 1, wx: { type: 'clear' }, sat: 75, sandbox: false, horaires: [T_OPEN, T_CLOSE] };
    const err = []; let tot = 0, abordVu = 0, maxFile = 0;
    for (let c = 0; c < 20; c++) {
      for (let i = 0; i < 400; i++) step(.05);
      // train en gare, sinon en ligne : une panne de lift (tirée au hasard, jamais réparée ici) peut l'y bloquer jusqu'à la fin
      const s = trains.find(t => t.st === 'station') || trains.find(t => t.st === 'run'); if (s && !s.seats[0]) { s.seats[0] = { ci: 1, w: 0, on: true }; }
      const a = att(), P = lieuProfil(), riders0 = e.passagers; const d = ESTIME.reprendre(e, p, P);
      if (e.file !== a.file || e.passagers - riders0 !== a.abord || d.bilan.riders !== a.abord) err.push(['detail->estime', c, a, e.file, e.passagers - riders0]);
      abordVu += a.abord; maxFile = Math.max(maxFile, a.file);
      const A0 = e.arrivees, T0 = e.passagers, Q0 = e.abandons, F0 = ESTIME.attente(e);
      for (let i = 0; i < 300; i++) { GL.time = G.time; ESTIME.pas(e, p, .5, GL); }
      if ((e.arrivees - A0) !== (e.passagers - T0) + (e.abandons - Q0) + (ESTIME.attente(e) - F0)) err.push(['estime', c]); tot += e.arrivees - A0;
      lieuReprise(ESTIME.versMoteur(e)); const b = att();
      if (b.file !== ESTIME.attente(e) || b.abord !== 0) err.push(['estime->detail', c, b, ESTIME.attente(e)]);
      e.file = ESTIME.attente(e); e.fileQ = e.route = 0; // le moteur a repris tout le monde
    }
    return { err: err.slice(0, 3), n: err.length, tot, abordVu, maxFile, pass: e.passagers };
  });
  ok('20 allers-retours : file et passagers conservés à chaque passage, aucun écart dans le régime estimé', r.n === 0, r);
  ok('essai significatif : visiteurs arrivés en estimé, passagers assis repris, file non vide', r.tot > 100 && r.abordVu >= 10 && r.maxFile > 10 && r.pass > 0, r);
  await page.close();
});
