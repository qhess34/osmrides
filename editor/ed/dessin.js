'use strict';
/* Dessin de la couche d’édition. */
// ── dessin de la couche d'édition ──
function draw() {
  requestAnimationFrame(draw);
  vue = null;
  const r = ov.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (ov.width !== Math.round(r.width * dpr) || ov.height !== Math.round(r.height * dpr)) { ov.width = Math.round(r.width * dpr);
    ov.height = Math.round(r.height * dpr); }
  oc.setTransform(dpr, 0, 0, dpr, 0, 0); oc.clearRect(0, 0, r.width, r.height);
  if (!ready) return;
  let segs; try { segs = E('SEGS.map(s=>s.P)'); } catch (e) { return; }
  const P = (x, z) => toScr(x, z);
  if (sel && sel.t === 'quai') for (const Q of quaiPolys()) { const L = Q.map(q => P(q[0], q[1])); oc.strokeStyle = '#f2c14e'; oc.lineWidth = 2; oc.setLineDash([6, 4]);
    oc.beginPath(); L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.stroke(); oc.setLineDash([]); } // quai choisi
  if (sel && sel.t === 'file') for (const a of (sel.all ? fileWays() : qways().filter(x => x.id === sel.w))) {
    { oc.strokeStyle = 'rgba(242,193,78,.9)'; oc.lineWidth = 5; oc.lineCap = 'round'; oc.beginPath();
    a.p.forEach((q, i) => { const s2 = P(q[0], q[1]); i ? oc.lineTo(s2[0], s2[1]) : oc.moveTo(s2[0], s2[1]); }); oc.stroke();
    oc.lineCap = 'butt'; } } // chemin de file choisi (sol par chemin)
  bordDraw(P); // bords à tirer du chemin choisi (largeur)
  oc.setLineDash([5, 5]); oc.strokeStyle = 'rgba(255,255,255,.55)'; oc.lineWidth = 1.2; // axe des tronçons de file
  for (const L of segs) { oc.beginPath(); L.forEach((q, i) => { const a = P(q[0], q[1]); i ? oc.lineTo(a[0], a[1]) : oc.moveTo(a[0], a[1]); }); oc.stroke(); }
  oc.setLineDash([]);
  { const V = viaEnd(); if (V) { // fin de la file à raccorder (issue #24) : dernière portion du trajet vers le quai (vert d'eau épais), bords de l'allée (losanges creux), point d'extrémité (losange plein cerclé)
      const L = V.pts.map(q => P(q[0], q[1])); oc.strokeStyle = 'rgba(11,17,32,.7)'; oc.lineWidth = 6; oc.lineCap = 'round'; oc.beginPath();
        L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke();
      oc.strokeStyle = '#3ee0b0'; oc.lineWidth = 3; oc.stroke(); oc.lineCap = 'butt';
      const dia = (q, r, fill) => { oc.beginPath(); oc.moveTo(q[0], q[1] - r); oc.lineTo(q[0] + r, q[1]); oc.lineTo(q[0], q[1] + r); oc.lineTo(q[0] - r, q[1]);
        oc.closePath(); if (fill) { oc.fillStyle = fill; oc.fill(); } oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.stroke(); };
      const E2 = V.edges.map(q => P(q[0], q[1])); oc.strokeStyle = '#3ee0b0'; oc.lineWidth = 1.5; oc.setLineDash([3, 3]); oc.beginPath(); oc.moveTo(E2[0][0], E2[0][1]);
        oc.lineTo(E2[1][0], E2[1][1]); oc.stroke(); oc.setLineDash([]);
      for (const q of E2) { dia(q, 5); oc.strokeStyle = '#3ee0b0'; oc.lineWidth = 1.5; oc.beginPath(); oc.moveTo(q[0], q[1] - 3); oc.lineTo(q[0] + 3, q[1]);
        oc.lineTo(q[0], q[1] + 3); oc.lineTo(q[0] - 3, q[1]); oc.closePath(); oc.stroke(); }
      const v = drag && drag.t === 'qf' && GM().queueEnd, e0 = P(V.end[0], V.end[1]), en = v ? P(v.x, v.z) : e0; // fin glissée : aperçu, tirets depuis la fin actuelle
      if (v) { oc.strokeStyle = '#3ee0b0'; oc.lineWidth = 2; oc.setLineDash([5, 4]); oc.beginPath(); oc.moveTo(e0[0], e0[1]); oc.lineTo(en[0], en[1]); oc.stroke(); oc.setLineDash([]); }
      oc.strokeStyle = snapped && snapped.k === 'end' || sel && sel.t === 'qf' ? '#fff' : '#3ee0b0'; oc.lineWidth = 2; oc.beginPath();
        oc.arc(en[0], en[1], SNAP_PX, 0, 7); oc.stroke(); dia(en, 7, '#3ee0b0');
      oc.font = '600 11px system-ui'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 3; oc.fillStyle = '#3ee0b0'; oc.strokeText('fin de file', en[0] + 12, en[1] + 14);
        oc.fillText('fin de file', en[0] + 12, en[1] + 14); } }
  { const AP = areaPts().map(q => P(q[0], q[1])), on = sel && sel.t === 'area'; // zone d'attente : tirets = calculée, trait plein = éditée (GAME.boardAreas)
    oc.fillStyle = 'rgba(242,193,78,.13)'; oc.strokeStyle = '#f2c14e'; oc.lineWidth = on ? 2.5 : 1.5; oc.setLineDash(areaEd() ? [] : [6, 4]);
    oc.beginPath(); AP.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.fill(); oc.stroke(); oc.setLineDash([]);
    if (on) { oc.lineWidth = 1.5; for (const q of mids(AP)) { oc.fillStyle = 'rgba(242,193,78,.85)'; oc.beginPath(); oc.arc(q[0], q[1], 3.5, 0, 7); oc.fill();
      oc.strokeStyle = '#0b1120'; oc.stroke(); }
      AP.forEach((q, i) => { oc.fillStyle = sel.v === i ? '#f2c14e' : '#fff'; oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeStyle = '#0b1120';
        oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10); }); } }
  { const Q = qe(), G = GM().queueEntry, ed = qeEd(), v = drag && drag.t === 'qe' && G ? G : null,
    on = sel && sel.t === 'qe'; // entrée de la file : trait depuis le début du chemin OSM, poignée ronde au bout
    const o = P(Q.o[0], Q.o[1]), q = P(...(v ? qeEnd(Q, v) : Q.end)), L = v ? v.len : Q.len;
    if (!v && ed && Q.clamped) { const w = P(...qeEnd(Q, { len: Q.want, ang: Q.ang })); oc.strokeStyle = 'rgba(127,178,255,.55)'; oc.lineWidth = 1.2;
      oc.setLineDash([2, 4]); oc.beginPath(); oc.moveTo(q[0], q[1]); oc.lineTo(w[0], w[1]); oc.stroke();
      oc.setLineDash([]); } // longueur demandée au-delà de la surface praticable
    oc.strokeStyle = '#7fb2ff'; oc.lineWidth = on ? 3 : 2; oc.setLineDash(ed ? [] : [5, 4]); oc.beginPath(); oc.moveTo(o[0], o[1]); oc.lineTo(q[0], q[1]); oc.stroke();
      oc.setLineDash([]);
    oc.fillStyle = '#7fb2ff'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(o[0], o[1], 3.5, 0, 7); oc.fill(); oc.stroke();
    oc.fillStyle = on ? '#7fb2ff' : '#fff'; oc.beginPath(); oc.arc(q[0], q[1], 6.5, 0, 7); oc.fill(); oc.stroke();
    const t = 'entrée ' + L.toFixed(1).replace('.', ',') + ' m'; oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeText(t, q[0] + 10, q[1] + 14);
      oc.fillStyle = '#7fb2ff'; oc.fillText(t, q[0] + 10, q[1] + 14); }
  for (const d of SECS) if (d.draw) d.draw(P, oc, X); // poignées des sections des couches
  if (window.T2ZPositions) window.T2ZPositions.marque(); // ligne de la position survolée
  for (const g of gates()) {
    const col = g.g.open0 ? '#f0a23b' : '#5fd3e6', on = sel && sel.t === 'gate' && sel.key === g.key, h = P(g.g.h[0], g.g.h[1]), a = P(g.g.a[0], g.g.a[1]),
      b = P(g.g.b[0], g.g.b[1]);
    oc.strokeStyle = col; oc.lineWidth = on ? 3 : 2; oc.beginPath(); oc.moveTo(h[0], h[1]); oc.lineTo(a[0], a[1]); oc.stroke();
    oc.setLineDash([4, 3]); oc.lineWidth = on ? 2 : 1.3; oc.beginPath(); oc.moveTo(h[0], h[1]); oc.lineTo(b[0], b[1]); oc.stroke(); oc.setLineDash([]);
    oc.fillStyle = g.from ? '#8a94a6' : '#4cc38a'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(h[0], h[1], on ? 6 : 4.5, 0, 7); oc.fill();
      oc.stroke();
    if (on) { oc.strokeStyle = col; oc.fillStyle = '#fff'; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(b[0], b[1], 6, 0, 7); oc.fill();
      oc.stroke(); } // rond : angle du vantail ouvert
    if (on) for (const [q, t] of [[a, 'A']]) { oc.fillStyle = '#fff'; oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10);
      oc.fillStyle = '#fff'; oc.font = '600 11px system-ui'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 3; oc.strokeText(t, q[0] + 8, q[1] - 6);
      oc.fillText(t, q[0] + 8, q[1] - 6); oc.lineWidth = 1.5; }
  }
  if (snapped && snapped.k === 'bar') { const q = P(snapped.p[0], snapped.p[1]); oc.strokeStyle = '#fff'; oc.lineWidth = 2; oc.beginPath();
    oc.arc(q[0], q[1], SNAP_PX, 0, 7); oc.stroke(); } // barrière aimantée à un bord
  for (const rm of rooms()) {
    const on = sel && sel.t === 'room', C = CORNERS.map(c => P(...roomPt(rm, [c[0] * rm.w / 2, c[1] * rm.d / 2])));
    oc.strokeStyle = '#c99cff'; oc.lineWidth = on ? 2.5 : 1.5; oc.setLineDash(migrated() ? [] : [6, 4]); oc.beginPath();
      C.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.stroke(); oc.setLineDash([]);
    if (on) { let rp = null; try { rp = E('roomPos()'); } catch (e) { }
      if (rp && rp.beacon) { const q = P(...roomPt(rm, rp.beacon)); oc.fillStyle = '#ff8a3d'; oc.fillRect(q[0] - 3, q[1] - 3, 6, 6); }
      if (rp && rp.label) { const q = P(...roomPt(rm, rp.label)); oc.strokeStyle = '#ff8a3d'; oc.lineWidth = 2; oc.beginPath(); oc.moveTo(q[0] - 5, q[1]);
      oc.lineTo(q[0] + 5, q[1]); oc.moveTo(q[0], q[1] - 5); oc.lineTo(q[0], q[1] + 5); oc.stroke(); oc.strokeStyle = '#c99cff'; oc.lineWidth = 2.5; } }
    if (on) { const f = P(...roomPt(rm, [0, rm.d / 2])), rh = P(...rotH(rm)); oc.beginPath(); oc.moveTo(f[0], f[1]); oc.lineTo(rh[0], rh[1]); oc.stroke();
      oc.fillStyle = '#c99cff'; oc.beginPath(); oc.arc(rh[0], rh[1], 6, 0, 7); oc.fill(); oc.fillStyle = '#fff';
        for (const q of C) { oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeStyle = '#0b1120'; oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10); } }
  }
}
