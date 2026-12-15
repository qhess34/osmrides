// Micro-test : régime estimé de la page du lieu (noyau/estime.js, docs/ref/lieu-complet.md étape 3) : mêmes arrivées que le moteur de plein détail.
// Référence = copie de la formule de updateVisitors du moteur 0.20.0 (noyau/personnes.js). Comparées à l'identique (===) sur 20 000 jeux d'entrées tirés ; puis updateVisitors lui-même,
// Math.random remplacé par un générateur à graine, 5 000 pas aux heures, météos, satisfactions et affluences variées : même nombre d'arrivants à chaque pas que la formule de référence.
// Constantes partagées : SP (écart de file), WAGE (salaires), PAT_M (patience) égales à celles d'ESTIME.
require('./lib.js').essai('estime-identite', async ({ ouvrir, ok }) => {
  const page = await ouvrir({}, { mode: 'career' });
  const r = await page.evaluate(() => {
    const graine = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const ancien = (crowd, time, wx, sat, n, long, dt) => { const hourF = .6 + .8 * Math.sin(Math.PI * clamp((time - T_OPEN) / (T_CLOSE - T_OPEN - 60), 0, 1)), wxF = wx === 'storm' ? .25 : wx === 'rain' ? .6 : 1;
      return .42 * crowd * hourF * wxF * (.5 + sat / 100) * Math.max(.1, 1 - n * SP / long / Math.max(1, crowd * crowd)) * dt; };
    const R = graine(7), WX = ['clear', 'rain', 'warn', 'storm'], tire = () => ({ c: R() * 3, t: T_OPEN - 30 + R() * (T_CLOSE - T_OPEN + 60), w: WX[Math.floor(R() * 4)], s: R() * 100, n: Math.floor(R() * 120), L: 5 + R() * 80, dt: R() * .06 });
    let diff = 0; for (let i = 0; i < 20000; i++) { const x = tire(); if (ancien(x.c, x.t, x.w, x.s, x.n, x.L, x.dt) !== ESTIME.arrivees(x.c, x.t, T_OPEN, T_CLOSE, x.w, x.s, x.n, x.L, x.dt)) diff++; }
    // updateVisitors du moteur : file vide (aucun autre tirage), arrivants comptés
    const jq = joinQueue; let n = 0, att = 0, ecarts = 0; window.joinQueue = () => { n++; }; clearQueue(); G.walkers.length = 0; G.open = true;
    const ran = Math.random, Rm = graine(11), Rr = graine(11), X = graine(3);
    for (let i = 0; i < 5000; i++) { G.time = T_OPEN + X() * (T_CLOSE - T_OPEN); G.sat = X() * 100; G.crowd = X() * 2.5; G.wx.type = WX[Math.floor(X() * 4)]; const dt = .2;
      const rate = ancien(G.crowd, G.time, G.wx.type, G.sat, 0, QLEN, dt), e = Math.floor(rate) + (Rr() < rate % 1 ? 1 : 0); att += e; n = 0; Math.random = Rm; updateVisitors(dt); Math.random = ran; if (n !== e) ecarts++; }
    window.joinQueue = jq;
    return { diff, att, ecarts, sp: SP === ESTIME.PAS, wage: WAGE === ESTIME.SALAIRE, pat: JSON.stringify(PAT_M) === JSON.stringify(ESTIME.PAT_M) };
  });
  ok('ESTIME.arrivees = formule du moteur, à l\'identique, 20 000 entrées', r.diff === 0, r.diff);
  ok('updateVisitors : même nombre d\'arrivants à chaque pas que la formule de référence (5 000 pas)', r.ecarts === 0 && r.att > 50, r);
  ok('constantes communes : écart de file, salaire, patience', r.sp && r.wage && r.pat, r);
  await page.close();
});
