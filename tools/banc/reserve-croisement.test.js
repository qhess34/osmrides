// Micro-test : « visiteurs jamais l'un sur l'autre » dans la zone d'attente du quai (docs/ref/quai.md). Réserve plus ou moins remplie
// (300 tirages fixes) : l'arrivant y gagne une place sans passer à moins d'une épaisseur (QPW) de personne, ou attend dans la file ; jamais tout droit au travers.
// Et l'ordre des places de réserve ne dépend pas de l'origine des coordonnées (translation : mêmes places dans le même ordre, malgré le bruit d'arrondi).
require('./lib.js').essai('reserve-croisement', async ({ ouvrir, ok }) => {
  const page = await ouvrir({});
  const r = await page.evaluate(() => {
    clearQueue(); G.walkers.length = 0; G.open = false;
    // gare tournée de 41°, zone élargie, biaise et profonde (rangs décalés d'une colonne à l'autre), entrée au milieu du fond
    const A = 41 * Math.PI / 180, c = Math.cos(A), n0 = Math.sin(A), rot = (x, z) => [x * c - z * n0, x * n0 + z * c], b0 = Object.assign({}, BAYS[0]);
    for (const b of BAYS) { const p = rot(b.x - b0.x, b.z - b0.z); b.x = b0.x + p[0]; b.z = b0.z + p[1]; [b.tx, b.tz] = rot(b.tx, b.tz); [b.rx, b.rz] = rot(b.rx, b.rz); }
    const lon = BAYS.map(b => (b.x - BAYS[0].x) * BAYS[0].tx + (b.z - BAYS[0].z) * BAYS[0].tz), l0 = Math.min(...lon) - 3, l1 = Math.max(...lon) + 3, pt = (lo, la) => { const p = atP(lo, la); return [p[0], p[2]]; };
    GM.boardAreas = [{ id: 'quai', pts: [pt(l0, 1), pt(l1, 1), pt(l1, 8), pt(l0, 6)] }]; SITE.board.via = [pt((l0 + l1) / 2, 6.6)]; reBoard();
    const L = SEG_OUT.list, E = BVIA.e, seg = (a, b, q) => { const dx = b[0] - a[0], dz = b[2] - a[2], u = clamp(((q[0] - a[0]) * dx + (q[2] - a[2]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1); return Math.hypot(a[0] + dx * u - q[0], a[2] + dz * u - q[2]); };
    let croise = 0, entre = 0, attend = 0, ex = null, g = 7; const n = BRES.length, alea = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648; // suite fixe
    for (let essai = 0; essai < 300; essai++) {
      const plein = .4 + .6 * alea();
      G.walkers.length = 0; G.plat = new Array(SEATS).fill(null).map(() => ({ ci: 0, w: 1, on: true, ph: 0 })); G.platR = BRES.map((q, k) => alea() < plein ? { ci: 0, w: 1, on: true, ph: 0, n: k + 1 } : null);
      const occ = BRES.filter((q, k) => G.platR[k]).concat(G.plat.map((r, i) => slotPos(i)));
      const fr = { x: E[0], z: E[1], ci: 0, w: 1, ph: 0, r: 0, e: SEG_OUT, mode: 'q' };
      L.unshift(fr); G.platT = 0; G.platRT = G.platAT = G.platCT = 1e9; updatePlatform(.01); const q = L.indexOf(fr); if (q >= 0) L.splice(q, 1);
      const w = G.walkers.find(k => k.kind === 'wait'); if (!w) { attend++; continue; } entre++;
      for (const o of occ) for (let i = 2; i < w.pts.length; i++) if (seg(w.pts[i - 1], w.pts[i], o) < QPW) { croise++; ex = ex || { essai, o: o.slice(0, 3), pts: w.pts }; }
    }
    const ordre = (dx, dz) => BRES.map(p => (p[0] - dx).toFixed(2) + ';' + (p[2] - dz).toFixed(2)).map(s => s.replace(/-0\.00/g, '0.00')), o0 = ordre(0, 0); let change = 0;
    for (const [dx, dz] of [[6.8, 3.75], [-13.37, 41.09], [101.3, -57.7]]) {
      const via = SITE.board.via, pts = GM.boardAreas[0].pts, T = q => [q[0] + dx, q[1] + dz].concat(q.slice(2));
      for (const b of BAYS) { b.x += dx; b.z += dz; } SITE.board.via = via.map(T); GM.boardAreas[0].pts = pts.map(T); reBoard();
      const o1 = ordre(dx, dz); if (o1.length !== o0.length || o1.some((s, i) => s !== o0[i])) change++;
      for (const b of BAYS) { b.x -= dx; b.z -= dz; } SITE.board.via = via; GM.boardAreas[0].pts = pts;
    }
    return { n, croise, entre, attend, ex, change };
  });
  ok('des arrivants entrent dans la réserve', r.n > 5 && r.entre > 0, r);
  ok('aucun arrivant ne marche au travers de ceux qui attendent', r.croise === 0, r);
  ok('même ordre des places de réserve après une translation', r.change === 0, r);
  await page.close();
});
