'use strict';
/* Section de l'éditeur : rails mobiles du circuit (engine/voies/rails-mobiles.js ; propriétaire 17/12 : « un rail moving est un rail mobile où on règle ses positions, garage ou pas »).
   Chaque way roller_coaster:track=moving du circuit est cliquable sur la carte (étendue = le way OSM) : fenêtre « Rail mobile » avec ses positions (ajouter, renommer, redéplacer,
   supprimer), glisser le rail = le déplacer de côté (aimant sur le circuit), passerelle de service solidaire. Le garage (voie de maintenance) a sa propre fenêtre (editeur.js).
   Écrit GAME.site.movs = {<id du way>: {pos: [{name, d}], cw}} (d : décalage latéral en m ; |d| < tol = sur le circuit). X = outils de l'éditeur (editor/editor.js). */
(function () {
  let X = null, cache = null, cacheT = 0, ghost = null, drag0 = null, keep = null;
  const $ = id => document.getElementById(id), esc = s => X.esc(s), R2 = v => Math.round(v * 100) / 100;
  function RL() { const t = Date.now(); if (!cache || t - cacheT > 300) { try { cache = (X.E('typeof railsMobilesEd==="function"?railsMobilesEd():[]') || []).filter(r => !r.gar); } catch (e) { cache = []; } cacheT = t; } return cache; }
  const S0 = () => { const s = X.getSel(); return s && s.t === 'mobiles' ? s : null; };
  const railOf = id => RL().find(r => r.id === id);
  const cur = r => ghost && ghost.id === r.id ? ghost.d : r.d; // décalage montré (glisser en cours, sinon position actuelle du jeu)
  const shift = (r, d) => r.pts.map(q => [q[0] + r.vx * d, q[1] + r.vz * d]);
  const near = (P, p, w) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)); if (Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]) < w) return true; } return false; };
  // positions enregistrées (GAME.site.movs[id].pos), sinon celles du moteur (même comportement à la première modification)
  const posOf = r => { const g = X.GM().site && X.GM().site.movs && X.GM().site.movs[r.id]; return JSON.parse(JSON.stringify(g && Array.isArray(g.pos) ? g.pos : r.pos.map(q => ({ name: q.name, d: q.d })))); };
  const rec = r => !!(X.GM().site && X.GM().site.movs && X.GM().site.movs[r.id]);
  function write(r, f, sel) { keep = { sel: sel || Object.assign({}, S0()), open: X.modalOn() }; X.siteChange(o => { o.movs = o.movs || {}; const m = o.movs[r.id] = o.movs[r.id] || {}; f(m); if (!Object.keys(m).length) delete o.movs[r.id]; if (!Object.keys(o.movs).length) delete o.movs; }); cache = null; ghost = null; }
  const nomLibre = (P, i, d) => { const pris = new Set(P.filter((_, j) => j !== i).map(q => q.name)); return [Math.abs(d) < r0tol() ? 'Circuit' : null, 'Position ' + ((i < 0 ? P.length : i) + 1), 'Retiré', 'Hors service', 'Entretien', 'Attente'].filter(n => n && !pris.has(n)); };
  const r0tol = () => (RL()[0] || {}).tol || .3;
  const maxPos = () => (X.S.SL && X.S.SL.rails) ? X.S.SL.rails.n[1] : 12;
  function addPos(r) { const P = posOf(r), d = R2(cur(r)); if (P.length >= maxPos() || P.some(q => Math.abs(q.d - d) < r.tol)) return false; P.push({ name: nomLibre(P, -1, d)[0], d }); write(r, m => { m.pos = P; }, { t: 'mobiles', id: r.id, pos: P.length - 1 }); return true; }
  function savePos(r, i, d) { const P = posOf(r); if (!P[i]) return false; P[i].d = R2(d); write(r, m => { m.pos = P; }, { t: 'mobiles', id: r.id, pos: i }); return true; }
  function delPos(r, i) { const P = posOf(r); if (P.length <= 1 || !P[i] || (Math.abs(P[i].d) < r.tol && P.filter(q => Math.abs(q.d) < r.tol).length === 1)) return false; P.splice(i, 1); write(r, m => { m.pos = P; }, { t: 'mobiles', id: r.id }); return true; } // la position sur le circuit reste
  function namePos(r, i, nm) { nm = String(nm || '').trim().slice(0, 40).replace(/[<>"\\\u0000-\u001f]/g, ''); const P = posOf(r); if (!nm || !P[i] || P.some((q, j) => j !== i && q.name === nm)) return false; P[i].name = nm; write(r, m => { m.pos = P; }, { t: 'mobiles', id: r.id, pos: i }); return true; }
  const CWY = [['none', 'Aucune'], ['left', 'Gauche'], ['right', 'Droite'], ['both', 'Les deux']];
  function setCw(r, v) { write(r, m => { if (v === 'none') delete m.cw; else m.cw = v; }); }
  function revert(r) { write(r, m => { delete m.pos; delete m.cw; }, { t: 'mobiles', id: r.id }); }
  function modalHTML(r, s) {
    const P = posOf(r), i = s.pos != null && P[s.pos] ? s.pos : -1, fr1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
    const osm = `Way OSM ${esc(r.id)} (<code>roller_coaster:track=moving</code>), ${fr1(r.len)} m du circuit, de ${fr1(r.a)} à ${fr1(r.b)} m.`;
    if (i >= 0) { const q = P[i], N = nomLibre(P, i, q.d); if (!N.includes(q.name)) N.unshift(q.name); const surC = Math.abs(q.d) < r.tol;
      return `<div><b>Rail mobile : position « ${esc(q.name)} »</b></div><p class="note">${surC ? 'Sur le circuit : les trains passent.' : 'Décalée de ' + fr1(Math.abs(q.d)) + ' m : circuit coupé, les trains sont retenus avant le rail.'} Glisser le rail sur la carte puis « Enregistrer ici » pour la redéplacer.</p>
        <div class="note"><b>Nom</b></div><div class="row" role="group" aria-label="Nom de la position">${N.map(n => `<button data-mvnm="${esc(n)}" aria-pressed="${n === q.name}">${esc(n)}</button>`).join('')}</div>
        <div class="row"><label class="note">Autre nom <input id="mvName" type="text" maxlength="40" style="width:140px" value=""></label><button id="bMvName">Renommer</button></div>
        <div class="row"><button id="bMvSave" class="go">Enregistrer ici</button><button id="bMvDel" class="bad" ${P.length > 1 && !(surC && P.filter(x => Math.abs(x.d) < r.tol).length === 1) ? '' : 'disabled'}>Supprimer la position</button><button id="bMvBack">Retour au rail</button></div>`; }
    const d = cur(r), surC = Math.abs(d) < r.tol;
    return `<div><b>${esc(r.name)}</b> ${rec(r) ? '<span class="tag t-ovr">positions réglées</span>' : '<span class="tag t-est">positions d\'origine</span>'} <span class="tag t-osm">OSM</span></div>
      <p class="note">${osm} Rail mobile indépendant du garage : il se déplace de côté entre ses positions (pupitre) ; hors du circuit, les trains sont retenus avant lui. Glisser le rail sur la carte (aimant sur le circuit). Placement actuel : ${surC ? 'sur le circuit' : 'décalé de ' + fr1(Math.abs(d)) + ' m (circuit coupé)'}.</p>
      <div class="row"><button id="bMvAdd" class="go">Ajouter une position ici</button></div>
      <div class="note"><b>Positions</b> (cliquer pour modifier)</div><div class="row">${P.map((q, j) => `<button data-mvpos="${j}">${esc(q.name)} <span class="note">${Math.abs(q.d) < r.tol ? 'circuit' : fr1(q.d) + ' m'}</span></button>`).join('')}</div>
      ${X.E('SITE.kind') === 'wood' ? '' : `<div class="note"><b>Passerelle de service</b> sur ce rail : solidaire, elle bouge avec lui. Côtés vus dans le sens de marche.</div>
      <div class="row" role="group" aria-label="Passerelle de service du rail">${CWY.map(([v, n]) => `<button data-rcw="${v}" aria-pressed="${v === (r.cw || 'none')}">${n}</button>`).join('')}</div>`}
      <div class="row"><button id="bMvRev" ${rec(r) ? '' : 'disabled'} title="Revenir aux positions d'origine">Origine</button></div>`;
  }
  function modalBind(r, s) {
    const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
    for (const el of $('selBox').querySelectorAll('[data-rcw]')) el.onclick = () => setCw(r, el.dataset.rcw);
    on('bMvAdd', () => addPos(r)); on('bMvRev', () => revert(r));
    for (const el of $('selBox').querySelectorAll('[data-mvpos]')) el.onclick = () => { const i = +el.dataset.mvpos; ghost = { id: r.id, d: posOf(r)[i].d }; X.setSel({ t: 'mobiles', id: r.id, pos: i }); X.openSel(); };
    if (s.pos == null) return;
    for (const el of $('selBox').querySelectorAll('[data-mvnm]')) el.onclick = () => namePos(r, s.pos, el.dataset.mvnm);
    on('bMvName', () => namePos(r, s.pos, $('mvName').value)); on('bMvDel', () => delPos(r, s.pos));
    on('bMvSave', () => savePos(r, s.pos, cur(r))); on('bMvBack', () => { ghost = null; X.setSel({ t: 'mobiles', id: r.id }); X.openSel(); });
  }
  function tag(oc, q, t, col) { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(t, q[0] + 8, q[1] - 6); oc.fillStyle = col; oc.fillText(t, q[0] + 8, q[1] - 6); }
  function strip(oc, P, L, sty) { const s = X.E('cam').s, Q = L.map(q => P(q[0], q[1])); oc.lineCap = 'butt'; oc.setLineDash(sty.dash || []); oc.strokeStyle = sty.col; oc.lineWidth = Math.max(3, 1.1 * s) * (sty.w || 1); oc.globalAlpha = sty.a || 1;
    oc.beginPath(); Q.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1; oc.setLineDash([]); return Q; }
  T2ZEditeur.section({ id: 'mobiles',
    hit(p, tol, x) { X = x; const w = Math.max(tol, .8); for (const r of RL()) if (near(shift(r, cur(r)), p, w)) return { t: 'mobiles', id: r.id, m: r.id, p }; },
    drag(p, x) { X = x; const s = S0(), r = s && railOf(s.id); if (!r) return; if (!drag0) drag0 = { p0: p, d0: cur(r) };
      let d = drag0.d0 + (p[0] - drag0.p0[0]) * r.vx + (p[1] - drag0.p0[1]) * r.vz; if (Math.abs(d) < 11 / X.E('cam').s) d = 0; // aimant sur le circuit
      ghost = { id: r.id, d: R2(Math.max(-40, Math.min(40, d))) }; },
    end(d, x) { X = x; drag0 = null; const s = S0(), r = s && railOf(s.id); if (r && s.pos != null && ghost) savePos(r, s.pos, ghost.d); }, // position choisie : redéplacée au lâcher
    tap(d, x) { X = x; drag0 = null; const s = S0(); if (s && s.pos == null && ghost && ghost.id !== s.id) ghost = null; },
    draw(P, oc, x) { X = x; const s = S0(), sc = X.E('cam').s;
      for (const r of RL()) { const on = !!s && s.id === r.id, L = strip(oc, P, shift(r, cur(r)), { col: on ? '#f2c14e' : '#d08a3a', a: on ? .8 : .5, w: on ? 1 : .8 });
        if (sc > 2.2 || on) tag(oc, L[L.length - 1], r.name + (Math.abs(cur(r)) < r.tol ? '' : ' — hors du circuit'), on ? '#f2c14e' : '#e0a060');
        if (!on) continue;
        posOf(r).forEach((q, i) => { const c = s.pos === i, Q = strip(oc, P, shift(r, q.d), { col: c ? '#f2c14e' : '#c9ced8', dash: [5, 4], a: c ? .95 : .7, w: .35 }); tag(oc, Q[0], q.name, c ? '#f2c14e' : '#c9ced8'); }); } },
    selHTML(x) { X = x; const s = S0(), r = s && railOf(s.id); return r ? modalHTML(r, s) : ''; },
    selBind(x) { X = x; const s = S0(), r = s && railOf(s.id); if (r) modalBind(r, s); },
    panel(x) { X = x; cache = null; if (keep && !X.getSel()) { const k = keep; keep = null; if (k.sel && railOf(k.sel.id)) { X.setSel(k.sel); if (k.open) X.openSel(); } } keep = null; },
    ed(x) { X = x; return { mobiles: { info: () => RL(), pos: id => posOf(railOf(id)), sel: (id, i) => { X.setSel(Object.assign({ t: 'mobiles', id }, i != null ? { pos: i } : {})); X.openSel(); },
      ghost: (id, d) => { ghost = { id, d }; }, add: id => addPos(railOf(id)), save: (id, i, d) => savePos(railOf(id), i, d), del: (id, i) => delPos(railOf(id), i), name: (id, i, n) => namePos(railOf(id), i, n) } }; } });
})();
