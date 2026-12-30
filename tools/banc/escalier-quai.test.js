// Micro-test : escalier de sortie posé sur le quai (Pégase Express, propriétaire 30/12 : « l'escalier de sortie et la plateforme sont pas beaux ») : d'un niveau OSM supérieur à celui du quai, il est gardé en
// entier, sans déborder sur le bord du quai ; sans niveau, il reste arrêté au bord du quai (règle du 16/11).
require('./lib.js').essai('escalier-quai', async ({ ouvrir, ok }) => {
  for (const n of [1, null]) {
    const page = await ouvrir({ escalierQuai: n });
    const r = await page.evaluate(() => { const o = STAIRS.find(q => q.id === 'w197'); if (!o) return null; const b = BAYS[0];
      return { l: Math.hypot(o.p[1][0] - o.p[0][0], o.p[1][1] - o.p[0][1]), w: o.w, bord: Math.min(...o.p.map(q => Math.abs((q[0] - b.x) * b.rx + (q[1] - b.z) * b.rz))) - o.w / 2 - PEDGE }; });
    if (n) ok('niveau au-dessus du quai : escalier entier (4 m)', r && Math.abs(r.l - 4) < .01, r), ok('largeur arrêtée avant le bord du quai', r && r.bord > .25, r);
    else ok('sans niveau : partie sur le quai retirée', !r || r.l < 3.9, r);
    await page.close();
  }
});
