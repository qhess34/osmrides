// Micro-test : largeur du sable d'une allée (osmrides, propriétaire 1/12) : width OSM + 0,4 m (ESTIMÉ) quand OSM la donne, sinon FOOT_W (3,2 m).
require('./lib.js').essai('allees', async ({ ouvrir, ok }) => {
  const page = await ouvrir({ allees: true });
  const g = await page.evaluate(() => { render(1 / 30); return { w: footGroups().map(([w]) => w).sort((a, b) => a - b), n: LY.foot.length, f: FOOT_W }; });
  ok('allée avec width 1 : sable 1,4 m, plus étroit que 3,2', g.w.includes(1.4) && g.w[0] < g.f, g);
  ok('allée sans width : sable FOOT_W inchangé', g.w.includes(g.f) && g.f === 3.2, g);
  ok('deux groupes de largeur seulement', g.w.length === 2, g);
  await page.close();
  // tracé fait de plusieurs ways (sortie de Romus et Rapidus, propriétaire 31/12) : chaque way d'après ses tags, passerelle comprise ; seul le bout sans way est ajouté en sable
  const f = (id, p, t, br) => Object.assign({ k: 'highway=footway', n: null, c: 0, p, id, v: 1, t: Object.assign({ highway: 'footway', surface: 'asphalt' }, t) }, br ? { br: 1 } : {});
  const p2 = await ouvrir({ trace: [[60, 60], [60, 70], [60, 80], [60, 90]], objets: [f('w950', [[60, 60], [60, 70]]), f('w951', [[60, 70], [60, 80]], { bridge: 'yes', layer: '1' }, 1)] });
  const d = await p2.evaluate(() => LY.foot.map((q, i) => [q.id || '', q.sf || '', LY.footP[i]]).filter(q => q[2][0][0] === 60).map(q => [q[0], q[1], q[2][0][1], q[2][q[2].length - 1][1]].join())); await p2.close();
  ok('tracé de plusieurs ways : rien en double, rien au sol sous la passerelle', d.sort().join(' ') === ',,80,90 w950,asphalt,60,70', d);
  // tôle et caillebotis galvanisé (propriétaire, 31/12) : lus dans OSM (surface=metal, metal_grid), sur un chemin et sur une passerelle, réglables et renvoyés vers OSM
  const p3 = await ouvrir({ objets: [f('w960', [[60, 60], [60, 70]], { surface: 'metal' }), f('w961', [[64, 60], [64, 70]], { surface: 'metal_grid' }), f('w962', [[68, 60], [68, 70]], { surface: 'metal_grid', bridge: 'yes' }, 1), f('w963', [[72, 60], [72, 70]], { bridge: 'yes', surface: undefined }, 1), f('w964', [[76, 60], [76, 70]], { surface: 'asphalt', bridge: 'yes' }, 1), f('w965', [[80, 60], [80, 70]], { surface: 'gravel', bridge: 'yes' }, 1)] });
  const m = await p3.evaluate(() => { render(1 / 30); const g = floorTex('galva', FLOOR_DEF.galva, 0, false), t = floorTex('metal', FLOOR_DEF.metal, 0, false), b = id => solPasserelle(BRIDGES.find(q => q.id === id));
    const r = [solEtat('w960').m, solEtat('w961').m, LK.qw.w960 === t, LK.qw.w961 === g, b('w962') === g, b('w963') === TEX.stone, b('w964') === floorTex('asphalt', FLOOR_DEF.asphalt, 0, false), b('w965') === '#a39b8a', solEtat('w964').m === 'asphalt']; GM.look = { ways: { w960: { tex: 'galva' }, w963: { tex: 'metal' } } }; look(); return r.concat(LK.qw.w960 === g, b('w963') === t); }); await p3.close();
  ok('tôle et caillebotis galvanisé : OSM puis réglage, chemin et passerelle', m.join() === 'metal,galva' + ',true'.repeat(9), m);
  const S = require('../../engine/noyau/surfaces.js'); ok('renvoi vers OSM : metal, metal_grid', S.SURF_ENVOI.metal === 'metal' && S.SURF_ENVOI.galva === 'metal_grid');
});
