// Micro-test : horloge calée sur les trains (partie.js, propriétaire 22/12 et 23/12) : 60 s de simulation = 1 min de jeu, frais de fonctionnement par heure, ancienne sauvegarde convertie, objectif par heure
// réglé ou calculé d'après le débit possible, bilan jugé sur le débit moyen.
require('./lib.js').essai('horloge', async ({ ouvrir, ok }) => {
  const page = await ouvrir({}, { width: 320, height: 240 });
  const r = await page.evaluate(() => { const o = {}; act('speed', 0); G.wx.next = 1e6; G.sandbox = false; const t0 = G.time, p0 = G.played, c0 = G.stats.costs;
    for (let i = 0; i < 2400; i++) step(.05); o.t = G.time - t0; o.p = G.played - p0; o.cout = G.stats.costs - c0; o.sal = ESTIME.SALAIRE / 30;
    const d = t2zSave.capture(); o.hl = d.hl; o.garde = d.g.played;
    SITE.goal = 0; o.possible = debitPossible(); o.calcule = objectif(); const n = lapsMes.length; for (let i = 0; i < 8; i++) lapsMes.push(599); o.lent = objectif(); lapsMes.length = n; SITE.goal = 700; o.regle = objectif();
    const jug = (dur, tot) => { G.deb = { t: 0, n: G.stats.riders, b: [], max: 0, tot, dur }; bilan(); const x = $('mBil').textContent; act('closeBil'); return x; };
    o.partiel = jug(300, 60); o.bon = jug(3600, 710); o.faible = jug(3600, 100); return o; });
  ok('120 s de simulation = 2 min de jeu', Math.abs(r.t - 2) < .01 && Math.abs(r.p - 2) < .01, r);
  ok('frais de fonctionnement : SALAIRE par heure', Math.abs(r.cout - r.sal) <= 1.01, r);
  ok('objectif : 60 % du débit possible, indépendant du joueur ; celui de l\'éditeur prime', r.possible > 0 && Math.abs(r.calcule - r.possible * .6) <= 5 && r.lent === r.calcule && r.regle === 700, r);
  ok('bilan : partiel avant 10 min, puis jugé sur le débit moyen', /encore partiel/.test(r.partiel) && /700 passagers par heure \(101 % atteint\)/.test(r.bon) && /14 % atteint/.test(r.faible) && r.bon.slice(-200) !== r.faible.slice(-200), r);
  // reprise : une partie d'avant (sans hl) est convertie, une partie récente est gardée telle quelle
  const rep = async vieux => { const v = await page.evaluate(v => { G.over = false; if (!G.open) act('open'); G.played = 60; const d = t2zSave.capture(); if (v) delete d.hl; return [t2zSave.KEY, JSON.stringify(d)]; }, vieux);
    await page.addInitScript(([k, d]) => localStorage.setItem(k, d), v); await page.reload(); await page.waitForFunction(() => window.G && window.t2zSave && typeof act === 'function'); return page.evaluate(() => G.played); };
  const v = await rep(true), n = await rep(false); ok('sauvegarde d\'avant l\'horloge calée : durée divisée par 30 ; sauvegarde récente gardée', Math.abs(v - 2) < .1 && Math.abs(n - 60) < .1, [v, n]);
  await page.close();
});
