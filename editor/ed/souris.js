'use strict';
/* Sélection, poignées et gestes de souris. */
// ── sélection et poignées ──
function hit(p, sansBord) { // sansBord : clic sans glisser, les bords à tirer ne comptent pas
  const s = E('cam').s, tol = Math.max(.35, 9 / s);
  if (sel && sel.t === 'gate') { const g = gates().find(x => x.key === sel.key);
    if (g && Math.hypot(p[0] - g.g.a[0], p[1] - g.g.a[1]) < tol) return { t: 'gate', key: g.key, m: 'a' };
    if (g && Math.hypot(p[0] - g.g.b[0], p[1] - g.g.b[1]) < tol) return { t: 'gate', key: g.key,
      m: 'rot' }; } // rond au bout du vantail ouvert : angle d'ouverture (propriétaire 08/12)
  if (sel && sel.t === 'room') { const r = rooms()[0], rp = r && (() => { try { return E('roomPos()'); } catch (e) { return null; } })();
    if (rp) for (const f of ['beacon', 'label']) if (rp[f]) { const q = roomPt(r, rp[f]);
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol * .8) return { t: 'room', m: f }; } }
  if (sel && sel.t === 'room') { const r = rooms()[0];
    if (r) { if (Math.hypot(p[0] - rotH(r)[0], p[1] - rotH(r)[1]) < tol) return { t: 'room', m: 'rot' };
    for (let i = 0; i < 4; i++) { const q = roomPt(r, [CORNERS[i][0] * r.w / 2, CORNERS[i][1] * r.d / 2]);
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol) return { t: 'room', m: 'c' + i }; } } }
  if (sel && sel.t === 'area') { const P = areaPts();
    for (let i = 0; i < P.length; i++) if (Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) < tol) return { t: 'area', m: 'v' + i };
    const M = mids(P); for (let i = 0; i < M.length; i++) if (Math.hypot(p[0] - M[i][0], p[1] - M[i][1]) < tol * .8) return { t: 'area', m: 'm' + i }; }
  if (!sansBord) { const b = bordHit(p); if (b) return b; } // bords du chemin choisi : largeur
  { const Q = qe(); if (Math.hypot(p[0] - Q.end[0], p[1] - Q.end[1]) < tol) return { t: 'qe', m: 'end' }; } // poignée au bout de l'entrée de la file
  { const V = viaEnd(); if (V && qf() && Math.hypot(p[0] - V.end[0], p[1] - V.end[1]) < tol) return { t: 'qf', m: 'end' }; } // losange de fin de file : avant le chemin qu'il termine
  const cache = E('nivVoieMasquee(' + p[0] + ',' + p[1] + ',' + tol + ')'); // voies toutes masquées sous le point (niveaux affichés) : aucune ne prend le clic
  for (const d of SECS.filter(d => d.mode && d.mode()).concat(SECS)) if (d.hit) { const h = d.hit(p, tol, X); if (h && !(/^(rails|mobiles)$/.test(h.t) && cache)) return h; } // poignées des sections des couches (travées…)
  let best = null, bd = tol;
  for (const g of gates()) { if (E('nivBar')(g.g)) continue; const d = Math.min(Math.hypot(p[0] - g.g.h[0], p[1] - g.g.h[1]) * .8, dSeg(p, g.g.h, g.g.a), dSeg(p, g.g.h, g.g.b));
    if (d < bd) { bd = d; best = { t: 'gate', key: g.key, m: 'move' }; } }
  if (best) return best;
  const r = rooms()[0]; if (r) { const l = toLocal(r, p); if (Math.abs(l[0]) <= r.w / 2 + .2 && Math.abs(l[1]) <= r.d / 2 + .2) return { t: 'room', m: 'move' }; }
  if (pipE(areaPts(), p[0], p[1])) return { t: 'area', m: 'move' };
  // chemin (tout highway d'OSM, propriétaire 17/12) : fenêtre « Chemin » ; de rang supérieur à la voie sous le clic (w.sur) il la recouvre, sinon il passe dessous (ordre vertical du dessin)
  const w = pickWay(p, tol * .5); if (w && w.sur) return { t: 'file', w: w.id };
  let hb = null; for (const d of SECS) if (d.hitBas) { hb = d.hitBas(p, tol, X); if (hb && cache && hb.m !== 'gp') hb = null;
    if (hb) break; } // objets étendus des couches, priorité la plus basse (lift, zones de freinage, gare, rail moving)
  if (hb && hb.m !== 'gp') return hb; // tronçons de voie (gare comprise) avant le quai
  if (w) return { t: 'file', w: w.id };
  if (!cache) for (const d of SECS) if (d.hitFond) { const f = d.hitFond(p, tol, X); if (f) return f; } // rail sans rôle (passerelle à y poser) : après tout autre objet, avant le quai et l'emprise de la gare
  if (quaiPolys().some(P => pipE(P, p[0], p[1]))) return { t: 'quai' }; // quai : fenêtre « Quai » (sol, portillons, zone d'attente), avant l'emprise de la gare
  return hb || null;
}
// sélection donnée par un objet touché (hit)
const selDe = h => h.t === 'gate' ? { t: 'gate', key: h.key } :
  secOf(h.t) ? Object.assign({}, h, { m: undefined }) :
  h.t === 'bord' ? sel : h.t === 'qe' || h.t === 'qf' ? { t: h.t } : h.t === 'file' ? { t: 'file', w: h.w, all: !!(sel && sel.t === 'file' && sel.all && sel.w === h.w) } :
  h.t === 'quai' ? { t: 'quai' } : h.t === 'area' ? { t: 'area', v: h.m[0] === 'v' ? +h.m.slice(1) : (sel && sel.t === 'area' ? sel.v : undefined) } : { t: 'room' };
// position de rail sous la souris (crochet `survol` d'une section : clé de la position ou null) : surlignée par engine/voies/editeur-positions.js
function survoler(h) { const d = h && secOf(h.t); if (window.T2ZPositions) window.T2ZPositions.survolCarte(d && d.survol ? d.survol(h, X) : null); }
function hook() {
  const cv = E('cv');
  const pos = e => toW(e.clientX, e.clientY);
  for (const [e, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) W.addEventListener(e, () => { appui = v; }, true); // geste en cours : rechargement.js occupe()
  W.addEventListener('pointerdown', e => {
    if (e.target !== cv || e.button > 0) return; vue = null; const p = pos(e);
    if (picking) { e.stopImmediatePropagation(); e.preventDefault(); const cb = picking; picking = null; cv.style.cursor = ''; cb([R2(p[0]), R2(p[1])]); return; }
    if (adding) { e.stopImmediatePropagation(); e.preventDefault(); addGate(p); return; }
    lastEv = e; const h = hit(p); if (!h) return; // lastEv : touches Maj / Alt lues par les sections (X.ev, hauteurs : ajout à la sélection, rectangle)
    e.stopImmediatePropagation(); e.preventDefault(); cv.setPointerCapture(e.pointerId);
    if (h.t === 'area' && /^m\d/.test(h.m)) { const A = areaOvr(), i = +h.m.slice(1), q = mids(A.pts)[i], sn = snap(q, e.altKey);
      A.pts.splice(i + 1, 0, sn ? sn.p : [R2(q[0]), R2(q[1])]); h.m = 'v' + (i + 1); snapped = sn; E('reBoard()'); } // milieu d'un bord : nouveau sommet (aimanté)
    const prev = sel; sel = selDe(h);
    if (h.t === 'room' && !migrated()) migrate(); // première modification de la salle : reprise de SITE.booth
    const r = h.t === 'room' ? GM().controlRooms[0] : null;
    drag = Object.assign({ p0: p, id: e.pointerId, moved: false, prev, r0: r && Object.assign({}, r) }, h);
    if (h.t === 'gate') { const o = (GM().barriers || {})[h.key]; drag.o0 = o ? JSON.parse(JSON.stringify(o)) : null; }
    if (h.t === 'area') drag.a0 = JSON.parse(W.JSON.stringify(areaPts()));
    panel();
  }, true);
  W.addEventListener('pointermove', e => {
    if (!drag) { if (e.target === cv && picking) { cv.style.cursor = 'crosshair'; e.stopImmediatePropagation(); return; }
      if (e.target === cv && adding) { cv.style.cursor = 'crosshair'; e.stopImmediatePropagation(); return; }
      const h = e.target === cv ? hit(pos(e)) : null; survoler(h);
      if (h) { cv.style.cursor = h.t === 'bord' ? 'ew-resize' : 'move'; e.stopImmediatePropagation(); } return; }
    e.stopImmediatePropagation(); e.preventDefault(); const p = pos(e), dx = p[0] - drag.p0[0], dz = p[1] - drag.p0[1];
    if (!drag.moved && Math.hypot(dx, dz) * E('cam').s < 3) return; drag.moved = true; survoler(null);
    if (drag.t === 'gate') {
      const g = gates().find(x => x.key === drag.key); if (!g) return;
      if (!drag.o0) drag.o0 = JSON.parse(JSON.stringify(ovrOf(g.g)));
      const o = ovrOf(g.g);
      if (drag.m === 'move') { const q = [drag.o0.x + dx, drag.o0.z + dz], sn = barSnap(q, e.altKey); snapped = sn; o.x = sn ? sn.p[0] : R2(q[0]);
        o.z = sn ? sn.p[1] : R2(q[1]); } // pivot aimanté au bord le plus proche
      else if (drag.m === 'rot') { snapped = null;
        o.oa = R1(deg(Math.atan2(p[1] - o.z, p[0] - o.x))); } // rond : direction du vantail ouvert (longueur et angle fermé gardés)
      else { const sn = barSnap(p, e.altKey, [o.x, o.z]), q = sn ? sn.p : p; snapped = sn; o.ang = R1(deg(Math.atan2(p[1] - o.z, p[0] - o.x)));
        o.len = R2(clamp(Math.hypot(q[0] - o.x, q[1] - o.z), .2, 20)); } // poignée A : orientation (celle du curseur, gardée) et longueur, bout aimanté au bord croisé
      E('reGates()');
    } else if (drag.t === 'file' || drag.t === 'quai') { if (!drag.pan) { drag.pan = drag.p0; E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = E('cam');
      c.x -= p[0] - drag.pan[0]; c.z -= p[1] - drag.pan[1]; return; // glisser depuis une allée ou le quai : déplacer la carte
    } else if (drag.t === 'qe') { const Q = qe();
      setQe(Math.hypot(p[0] - Q.o[0], p[1] - Q.o[1]), deg(Math.atan2(p[1] - Q.o[1], p[0] - Q.o[0]))); // aperçu ; appliqué au lâcher (rechargement)
    } else if (drag.t === 'bord') { bordTire(drag, p, e.altKey); // aperçu ; appliquée au lâcher
    } else if (drag.t === 'qf') { setQf(p); // fin de file : même aperçu
    } else if (secOf(drag.t)) { secOf(drag.t).drag(p, X, drag); // section d'une couche (travées…)
    } else if (drag.t === 'area') {
      const A = areaOvr();
      if (drag.m === 'move') A.pts = drag.a0.map(q => [R2(q[0] + dx), R2(q[1] + dz)]); else {
        const i = +drag.m.slice(1), q = [drag.a0[i][0] + dx, drag.a0[i][1] + dz], sn = snap(q, e.altKey); snapped = sn;
        A.pts[i] = sn ? sn.p : [R2(q[0]), R2(q[1])]; } // sommet aimanté à la fin de la file (Alt : libre)
      E('reBoard()');
    } else {
      const r = GM().controlRooms[0], r0 = drag.r0; if (!r) return;
      if (drag.m === 'move') { r.x = R2(r0.x + dx); r.z = R2(r0.z + dz); }
      else if (drag.m === 'beacon' || drag.m === 'label') { const l = toLocal(r, p);
        r[drag.m] = [R2(clamp(l[0], -60, 60)), R2(clamp(l[1], -60, 60))]; } // gyrophare, étiquette : repère de la salle
      else if (drag.m === 'rot') { r.angle = R1(((deg(Math.atan2(p[1] - r0.z, p[0] - r0.x)) - 90) % 360 + 540) % 360 - 180); }
      else { const [sx, sz] = CORNERS[+drag.m[1]], Q = roomPt(r0, [-sx * r0.w / 2, -sz * r0.d / 2]), t = rad(r0.angle), vx = p[0] - Q[0], vz = p[1] - Q[1];
        const lx = vx * Math.cos(t) + vz * Math.sin(t), lz = -vx * Math.sin(t) + vz * Math.cos(t), w = clamp(sx * lx, .5, 40), d = clamp(sz * lz, .5, 40);
        const c = roomPt({ x: Q[0], z: Q[1], angle: r0.angle }, [sx * w / 2, sz * d / 2]); Object.assign(r, { x: R2(c[0]), z: R2(c[1]), w: R2(w), d: R2(d) }); }
    }
    panelLite();
  }, true);
  cv.addEventListener('pointerleave', () => survoler(null));
  const up = e => { if (!drag) return; e.stopImmediatePropagation(); e.preventDefault(); let d = drag; drag = null; snapped = null;
    if (d.t === 'bord' && !d.moved) { const h = hit(d.p0, true); if (h) { sel = selDe(h); d = Object.assign({}, d, h); if (h.t === 'room' && !migrated()) migrate(); } } // clic sur un bord sans le tirer : l'objet dessous (chemin voisin court)
    if ((d.t === 'qe' || d.t === 'qf') && d.moved) { reSel = { t: d.t }; reloadPreview(); return; }
    if (d.t === 'bord' && d.moved) { bordC = null; if (d.w && d.w !== R1(d.w0)) largPose(d.id, d.w); else panel(); return; }
    const sc = secOf(d.t);
    if (d.moved) { if (sc && sc.end) sc.end(d, X); panel(); return; }
    if (sc && sc.tap && sc.tap(d, X, e, d.prev) === false) { panel(); return; } // clic simple (sans glisser) : fenêtre modale
    { const f = fr.getBoundingClientRect();
      mAvoid = { l: f.left + e.clientX - 40, t: f.top + e.clientY - 40, r: f.left + e.clientX + 40,
      b: f.top + e.clientY + 40 }; } // la fenêtre ne couvre pas l'objet cliqué
    panel(); openSel(); };
  W.addEventListener('pointerup', up, true); W.addEventListener('pointercancel', up, true);
}
