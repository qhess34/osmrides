// Micro-test : file sur plusieurs étages superposés, et file qui finit au bord du quai (Pégase Express, 30/12) : les visiteurs d'un étage ne bloquent pas ceux du dessous ; un visiteur
// d'un étage masqué disparaît seul ; le bout de file est ramené au couloir d'attente, jamais devant les portillons.
require('./lib.js').essai('file-superposee', async ({ ouvrir, ok }) => {
  let page = await ouvrir({ fileEtages: true });
  const r = await page.evaluate(() => {
    act('speed', 0); G.open = true; let col = 0, part = 0, faux = 0; const vus = new Set;
    for (let i = 0; i < 6000; i++) { step(.05); if (i % 20) continue; const Q = G.queue.filter(v => v.mode === 'q'); for (const v of Q) vus.add(v.lv | 0);
      { act('niveau', 1); const m = Q.filter(nivV), haut = v => nivFileA(v.e, v.e.len - v.r)[1] === 1; act('niveau', 1); faux += Q.filter(v => v.e && haut(v) !== m.includes(v)).length; if (m.length && m.length < Q.length) part++; } // tout au long de la partie : à un instant donné, tous peuvent être à l'étage
      for (let a = 0; a < Q.length; a++) for (let b = 0; b < a; b++) if ((Q[a].lv | 0) === (Q[b].lv | 0) && Math.hypot(Q[a].x - Q[b].x, Q[a].z - Q[b].z) < QPW) col++; }
    const Q = G.queue.filter(v => v.mode === 'q'), sur = Q.some(a => Q.some(b => (a.lv | 0) !== (b.lv | 0) && Math.hypot(a.x - b.x, a.z - b.z) < QPW));
    return { n: Q.length, col, vus: [...vus], sur, part, faux, esc: nivEsc(STAIRS[0]), bout: Q.some(v => v.x > -8) };
    return { n: Q.length, col, vus: [...vus], sur, m, esc: nivEsc(STAIRS[0]), bout: Q.some(v => v.x > -8) };
  });
  ok('deux étages numérotés, visiteurs superposés sans se gêner', r.vus.includes(1) && r.vus.includes(0) && r.col === 0 && r.bout, r);
  ok('escalier sans layer : niveau du chemin du bas', r.esc === 0, r);
  ok('niveau 1 masqué : ses visiteurs, eux seuls', r.part > 0 && r.faux === 0, r);
  await page.close();
  page = await ouvrir({ fileAuBord: true });
  const b = await page.evaluate(() => { const P = QS.parts[QS.parts.length - 1].pts, E = P[P.length - 1], a = BAYS[0]; return { lat: (E[0] - a.x) * a.rx + (E[1] - a.z) * a.rz, PGATE, BWALK }; });
  ok('bout de file derrière les portillons', b.lat > b.PGATE && Math.abs(b.lat - b.BWALK) < .2, b);
  await page.close();
});
