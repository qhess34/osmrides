'use strict';
// Micro-test : rien d'inventé par défaut (propriétaire 31/12) : sans réglage, ni passerelle de service, ni roue d'entraînement (zones, gare, rails du garage) ; chacun apparaît quand il est réglé.
// Supports de la voie : dessinés par défaut, masqués par GAME.site.supports:false. La marche des trains ne dépend pas de ce qui est dessiné.
require('./lib.js').essai('rien-invente', async ({ ouvrir, ok }) => {
  const lire = async (site, o) => { const p = await ouvrir(Object.assign({ freins: true, montee: true, jeu: { version: 1, site } }, o));
    const r = await p.evaluate(() => { render(1 / 30);
      const u = f => BZ.filter(b => f(b.id)).flatMap(b => b.us || []);
      return { cw: CATW.walks.length, tw: CATW.towers.length, st: u(i => i === 'St').filter(q => !q.no).length, r: u(i => /^R/.test(i)).filter(q => !q.no).length, rTot: u(i => /^R/.test(i)).length, roues: u(i => /^B/.test(i)).filter(q => q.ty).length,
        mach: u(i => /^B/.test(i)).filter(q => !q.no).length, pil: SITE.supports, drv: ZONES.find(z => z.id === 'B1').drive }; });
    await p.close(); return r; };
  const a = await lire({}), b = await lire({ zones: { B1: { drive: true } }, station: { drive: { type: 'tyre' } }, yard: { equip: { circuit: true, garage: true } }, catwalks: { side: { Lift: 'left' } }, supports: false });
  ok('sans réglage : ni passerelle, ni tour, ni roue ; les mâchoires des freins (OSM) restent', a.cw === 0 && a.tw === 0 && a.st === 0 && a.r === 0 && a.roues === 0 && a.mach > 0, a);
  ok('réglés : passerelle, roues du frein et de la gare, supports masqués', b.cw === 1 && b.roues > 0 && b.st > 0 && b.pil === false, b);
  const P = { pont: 'deux' }, c = await lire({}, P), d = await lire({ yard: { equip: { circuit: true, garage: true } } }, P);
  ok('rails d\'un pont transbordeur : équipement dessiné seulement s\'il est réglé', c.rTot > 0 && c.r === 0 && d.r > 0, [c, d]);
  ok('moteurs de la zone : même marche avec ou sans roues dessinées', !!a.drv === !!b.drv, [a.drv, b.drv]);
});
