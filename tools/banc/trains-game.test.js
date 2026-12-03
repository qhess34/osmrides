// Micro-test : noms et couleurs des trains dans GAME (GAME.site.trains, éditeur) : sans GAME, SITE inchangé ; avec GAME, GAME prioritaire ; SITE_BASE garde l'origine.
require('./lib.js').essai('trains-game', async ({ ouvrir, ok }) => {
  const lire = p => p.evaluate(() => ({ site: SITE.trains.map(t => [t.name, t.col, t.col2, t.wear]), jeu: trains.map(t => [t.name, t.col, t.col2]), base: SITE_BASE.trains.map(t => [t.name, t.col, t.col2, t.wear]) }));
  const a = await ouvrir({});
  const o = await lire(a); await a.close();
  ok('sans GAME : SITE inchangé (2 trains, noms et couleurs de SITE dans le jeu)', o.site.length === 2 && JSON.stringify(o.site.map(t => t.slice(0, 3))) === JSON.stringify(o.jeu) && o.site[0][1] === '#3a5a8a', o);
  const G = [{ name: 'Éclair', col: '#9a2d28', col2: '#d9dde2', wear: 12 }, { name: 'Foudre', col: '#2c4f8c', col2: '#cfd3da', wear: 40 }];
  const b = await ouvrir({ jeu: { version: 1, site: { trains: G } } });
  const g = await lire(b); await b.close();
  ok('avec GAME.site.trains : noms et couleurs de GAME dans SITE et dans les trains', JSON.stringify(g.site) === JSON.stringify(G.map(t => [t.name, t.col, t.col2, t.wear])) && JSON.stringify(g.jeu) === JSON.stringify(G.map(t => [t.name, t.col, t.col2])), g);
  ok('SITE_BASE garde les valeurs d\'origine', JSON.stringify(g.base) === JSON.stringify(o.site), g.base);
  const c = await ouvrir({ jeu: { version: 1, site: { trains: o.site.map(t => ({ name: t[0], col: t[1], col2: t[2], wear: t[3] })) } } });
  const m = await lire(c); await c.close();
  ok('GAME repris de SITE à l\'identique : aucun changement dans le jeu', JSON.stringify(m.site) === JSON.stringify(o.site) && JSON.stringify(m.jeu) === JSON.stringify(o.jeu), m);
});
