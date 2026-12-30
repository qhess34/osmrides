// Micro-test (30/12) : partie qui ne peut plus être reprise (train garé sur une voie de garage retirée depuis) : effacée, une seule relance, partie neuve ; avant, la page se rechargeait sans fin (la partie illisible était ré-enregistrée au départ de la page).
require('./lib.js').essai('sauvegarde-illisible', async ({ ouvrir, ok }) => {
  const p = await ouvrir({ impasses: true, trains: 3 }); let n = 0; p.on('framenavigated', () => n++);
  const k = await p.evaluate(() => { const d = t2zSave.capture(); d.trains[1].st = 'garage'; d.trains[1].lane = 0; return [t2zSave.KEY, JSON.stringify(d)]; });
  await p.addInitScript(([a, b]) => { if (!sessionStorage.getItem('mis')) { sessionStorage.setItem('mis', 1); localStorage.setItem(a, b); } }, k);
  await p.reload({ timeout: 15000 }).catch(() => { }); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ g: window.G && G.played < 30, st: window.G && trains.map(t => t.st) })).catch(e => String(e));
  ok('partie illisible : une seule relance, partie neuve', n <= 3 && r.g && !r.st.includes('garage'), [n, r]); await p.close();
});
