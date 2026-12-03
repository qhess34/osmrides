// Micro-test : passerelle de service d'un rail mobile (SITE.yard.catwalks), solidaire du rail : même décalage que lui (chariot devC(), rail du circuit escamotable raC()).
require('./lib.js').essai('passerelle-rail', async ({ ouvrir, ok }) => {
  const go = (page, p) => page.evaluate(p => { act('pos', p); for (let i = 0; i < 300; i++) step(.05); return { dev: G.dev.pos, ra: G.ra.pos, devC: devC(), raC: raC(), n: CATW.yard.length, ids: [...new Set(CATW.yard.map(g => g.yd))].sort().join(), sh: CATW.yard.map(g => railShift(g.yd)) }; }, p);
  const lire = page => page.evaluate(() => ({ n: CATW.yard.length, ids: [...new Set(CATW.yard.map(g => g.yd))].sort().join(), fixe: CATW.walks.length }));
  // pont droit à deux rails, passerelle des deux côtés sur le rail du chariot
  let page = await ouvrir({ pont: 'deux', passerellesRails: { garage: 'both' } });
  const a = await lire(page);
  ok('pont : « both » sur le rail du chariot : deux passerelles, aucune sur le rail du circuit', a.n === 2 && a.ids === 'garage' && a.fixe === 0, a);
  const p0 = await page.evaluate(() => ({ sh: railShift('garage'), dev: devC(), x: CATW.yard[0].Q[0].slice() }));
  const tgt = await page.evaluate(() => POS_ORDER.find(p => p !== G.dev.pos && posLane(p)));
  const b = await go(page, tgt);
  ok('la passerelle suit le chariot : décalage = celui du rail (devC − GAP)', Math.abs(b.devC - p0.dev) > .1 && Math.abs((b.sh[0] - p0.sh) - (b.devC - p0.dev)) < 1e-6, { p0, b });
  const dec = await page.evaluate(() => { const R = railsEd(), r = R.rails.find(r => r.id === 'garage'); return { d: r.d, sh: railShift('garage') }; });
  ok('décalage de la passerelle = celui du rail de railsEd()', Math.abs(dec.d + dec.sh) < .011, dec);
  await page.close();
  for (const [v, n] of [['left', 1], ['right', 1], ['none', 0], [undefined, 0]]) { page = await ouvrir({ pont: 'deux', passerellesRails: v ? { garage: v } : undefined }); const r = await lire(page);
    ok('pont : ' + (v || 'absent') + ' : ' + n + ' passerelle', r.n === n, r); await page.close(); }
  page = await ouvrir({ pont: 'deux', passerellesRails: { garage: 'left' } }); const l = await page.evaluate(() => CATW.yard[0].Q[0].slice()); await page.close();
  page = await ouvrir({ pont: 'deux', passerellesRails: { garage: 'right' } }); const rt = await page.evaluate(() => CATW.yard[0].Q[0].slice()); await page.close();
  ok('left et right : côtés opposés du rail', Math.abs(l[0] - rt[0]) + Math.abs(l[1] - rt[1]) > .8, { l, rt });
  // rail du circuit escamotable : suit raC()
  page = await ouvrir({ pont: 'deux', yard: { retract: { d: 3.4 } }, passerellesRails: { circuit: 'right' } });
  const c = await page.evaluate(() => { const o = { RA, n: CATW.yard.length, ids: [...new Set(CATW.yard.map(g => g.yd))].join(), s0: railShift('circuit'), r0: raC() }; act('ra', 1); for (let i = 0; i < 300; i++) step(.05); o.s1 = railShift('circuit'); o.r1 = raC(); o.dev = devC(); return o; });
  ok('rail du circuit escamotable : la passerelle suit raC()', c.RA && c.n > 0 && c.ids === 'circuit' && Math.abs(c.s1 - c.r1) < 1e-9 && Math.abs(c.s1 - c.s0) > 1, c);
  await page.close();
  // aiguillage à deux groupes : tronçon en S (et tronçon droit)
  page = await ouvrir({ railsS: true, passerellesRails: { garage: 'both', circuit: 'left' } });
  const d0 = await page.evaluate(() => ({ SWI, n: CATW.yard.length, ids: [...new Set(CATW.yard.map(g => g.yd))].sort().join(), s: railShift('garage') }));
  const d1 = await go(page, 2);
  const d2 = await page.evaluate(() => ({ dev: devC(), s: railShift('garage'), r: railsEd().rails.find(r => r.id === 'garage').d }));
  ok('aiguillage : passerelles sur le tronçon en S et le tronçon droit', d0.SWI && d0.ids === 'circuit,garage' && d0.n >= 3, d0);
  ok('tronçon en S : la passerelle suit le S (décalage = celui du rail)', Math.abs(d2.s - d0.s) > .5 && Math.abs(d2.s + d2.r) < .011, { d0, d1, d2 });
  await page.close();
  if (process.env.CAPTURE) for (const [i, p] of [[0, 'a'], [1, 'b']]) { const pc = await ouvrir({ pont: 'deux', passerellesRails: { garage: 'both' } }); if (i) await go(pc, await pc.evaluate(() => POS_ORDER.filter(q => posLane(q)).sort((a, b) => Math.abs(OFF[b]) - Math.abs(OFF[a]))[0]));
    await pc.evaluate(() => { cam.follow = -1; cam.g = null; cam.s = 24; cam.x = SW0.x + SW0.tx * (R1 - R0) / 2 - 3; cam.z = SW0.z - 1.6; render(1 / 30); }); await pc.locator('canvas').first().screenshot({ path: process.env.CAPTURE.replace(/(\.\w+)$/, '-' + p + '$1'), type: 'jpeg', quality: 55 }); await pc.close(); }
  // sans passerelle de rail : rien dessiné de plus
  page = await ouvrir({ pont: 'deux' }); const z = await lire(page); ok('absent : aucune passerelle de rail', z.n === 0, z); await page.close();
});
