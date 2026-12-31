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
});
