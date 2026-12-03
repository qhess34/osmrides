// Micro-test : galerie (tunnel de voie layer>0, OSM.tunnels 'roof') seulement hors bâtiment et hors rocher (propriétaire 03/12) :
// sous un bâtiment OSM la couverture est le bâtiment (under 'bld', rien dessiné en plus) ; hors bâtiment la galerie 'roof' est dessinée.
require('./lib.js').essai('tunnel-bat', async ({ ouvrir, ok }) => {
  const lire = async opt => { const page = await ouvrir(Object.assign({ tunnelVoie: [[40, 50, 'roof']] }, opt));
    const r = await page.evaluate(() => { render(1 / 30); return TUN.map(t => t.under); }); await page.close(); return r; };
  const dehors = await lire({}), dessous = await lire({ batTunnel: true });
  ok('hors bâtiment : galerie roof dessinée', dehors.length >= 1 && dehors.includes('roof'), dehors);
  ok('sous un bâtiment OSM : pas de galerie (couverture = le bâtiment)', dessous.length >= 1 && !dessous.includes('roof') && dessous.includes('bld'), dessous);
});
