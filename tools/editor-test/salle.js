'use strict';
// Salle de contrôle (lot 1 de tools/editor-test.js, appelé par base.js)
module.exports = async (C, { ok, page, p }) => {
  const { ed, sleep, drag } = C;
  // ── salle de contrôle ──
  // le jeu peut ne pas fournir de salle (SITE.booth retirée des parcs) : on la crée alors sur la carte, comme le fait le propriétaire
  const roomFromGame = !!(await page.$('#bSelRoom')) && !(await page.$('#bNewRoom'));
  if (!roomFromGame) { await ed(page, `ED.E('cam.x+=12;0')`); await page.click('#bNewRoom'); await sleep(100); await page.keyboard.press('Escape');
    await sleep(80); } // créée à 12 m des barrières posées au centre de la carte (sinon le glisser saisit la barrière)
  await page.click('#bSelRoom'); await sleep(150); await page.keyboard.press('Escape');
    await sleep(60); // accès rapide : salle choisie, fenêtre ouverte (fermée pour glisser la salle au centre)
  const r0 = await ed(page, `ED.rooms()[0]`), s1 = await ed(page, `ED.E('cam.s')`);
  p = await ed(page, `ED.toScr(${r0.x},${r0.z})`);
  await drag(page, p, [p[0] - 25, p[1] + 20]);
  let d = await ed(page, `ED.draft()`);
  ok(Array.isArray(d.controlRooms) && d.controlRooms.length === 1 && Math.abs(d.controlRooms[0].x - r0.x + 25 / s1) < .15,
    `salle ${roomFromGame ? 'reprise d\'OSM ou de SITE.booth' : 'créée sur la carte'} et déplacée (${d.controlRooms && d.controlRooms[0].x}, ${d.controlRooms &&
    d.controlRooms[0].z})`);
  ok(await page.isHidden('#secMig'), 'migration faite');
  await page.click('#bSelRoom'); await sleep(150); await page.click('#mSel #bDelRoom2'); await sleep(80); await page.keyboard.press('Escape');
    await sleep(60); // supprimer : fenêtre de la salle
  d = await ed(page, `ED.draft()`); ok(d.controlRooms.length === 0, 'salle supprimée');
  ok(await ed(page, `ED.E('beaconAt()===null&&boothLabelAt()===null')`), 'sans salle : ni gyrophare ni étiquette');
  await page.click('#bNewRoom'); await sleep(80);
  let r = await ed(page, `ED.rooms()[0]`);
  ok(r && r.w === 3.75, 'salle créée');
  p = await ed(page, `ED.toScr(${r.x},${r.z})`);
  const tgt = await ed(page, `ED.toScr(${r0.x + 1},${r0.z - .5})`);
  await page.click('#bSelRoom'); await sleep(100); await page.keyboard.press('Escape'); await sleep(60); p = await ed(page, `ED.toScr(${r.x},${r.z})`);
    const tg2 = await ed(page, `ED.toScr(${r0.x + 1},${r0.z - .5})`); void tgt;
  await drag(page, p, tg2);
  r = await ed(page, `ED.rooms()[0]`);
  const c = await ed(page, `(()=>{const r=ED.rooms()[0],t=r.angle*Math.PI/180,l=[r.w/2,r.d/2];return ED.toScr(r.x+l[0]*Math.cos(t)-l[1]*Math.sin(t),r.z+l[0]*Math.sin(t)+l[1]*Math.cos(t));})()`);
  await drag(page, c, [c[0] + 20, c[1] + 12]);
  const rw = await ed(page, `ED.rooms()[0]`);
  ok(rw.w > r.w + .5 && rw.d > r.d + .3, `salle redimensionnée (${r.w} x ${r.d} -> ${rw.w} x ${rw.d} m)`);
  const rh = await ed(page, `(()=>{const r=ED.rooms()[0],t=r.angle*Math.PI/180,l=[0,r.d/2+1.4];return ED.toScr(r.x+l[0]*Math.cos(t)-l[1]*Math.sin(t),r.z+l[0]*Math.sin(t)+l[1]*Math.cos(t));})()`);
  const rc = await ed(page, `ED.toScr(ED.rooms()[0].x,ED.rooms()[0].z)`);
  await drag(page, rh, [rc[0] + (rh[0] - rc[0]) * .2 + 60, rc[1] + (rh[1] - rc[1]) * .2]);
  const ra = await ed(page, `ED.rooms()[0]`);
  ok(Math.abs(ra.angle - rw.angle) > 20, `salle tournée (${rw.angle}° -> ${ra.angle}°)`);
};
