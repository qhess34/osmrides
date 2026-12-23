// Micro-test : débit en direct (partie.js debit, debitMoyen ; propriétaire 23/12) : passagers par heure réelle des trains, fenêtre glissante de 10 min, affiché dans l'en-tête et au bilan, retombe à 0 après l'arrêt.
require('./lib.js').essai('debit', async ({ ouvrir, ok }) => {
  const page = await ouvrir({}, { width: 320, height: 240 });
  const r = await page.evaluate(() => { const o = {}, va = s => { for (let i = 0; i < s; i++) { if (o.pas && i % o.pas === 0) G.stats.riders += o.n; pasDebit(1); } };
    G.open = false; G.stats.riders = 0; G.deb = null; va(300); o.ferme = [debit(), debitMoyen(), G.deb.b.length];
    G.open = true; o.pas = 120; o.n = 20; va(1800); o.regime = debit(); o.moyen = debitMoyen(); o.max = G.deb.max; ui(); o.entete = $('hDebit').textContent; bilan(); o.bilan = $('bTable').textContent;
    const c = JSON.parse(JSON.stringify(G.deb)); G.deb = c; o.reprise = debit(); o.pas = 0; G.open = false; va(700); o.arret = debit(); o.moyen2 = debitMoyen(); G.stats.riders += 5000; pasDebit(1); o.saut = debit(); return o; });
  ok('attraction fermée : rien n\'est mesuré', r.ferme.join() === '0,0,0', r);
  ok('20 passagers toutes les 2 min : 600 par heure (à 20 % près)', Math.abs(r.regime - 600) <= 120 && Math.abs(r.moyen - 600) <= 30 && r.max >= r.regime && r.max < 900, r);
  ok('affiché dans l\'en-tête et au bilan', r.entete === r.regime + '/h' && r.bilan.includes(r.moyen + ' passagers par heure'), r);
  ok('gardé par la sauvegarde ; à l\'arrêt le débit retombe à 0, la moyenne reste', r.reprise === r.regime && r.arret === 0 && Math.abs(r.moyen2 - r.moyen) < 5, r);
  ok('partie rechargée avec un autre total : pas de saut de débit', r.saut === 0, r);
  await page.close();
});
