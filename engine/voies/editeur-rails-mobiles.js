'use strict';
/* Section de l'éditeur : rails mobiles du circuit (engine/voies/rails-mobiles.js ; propriétaire 17/12 : « un rail moving est un rail mobile où on règle ses positions, garage ou pas »).
   Interaction (docs/ref/ux-positions-rail.md) : tout se fait sur la carte, aucun chiffre à saisir.
   - Clic sur le rail = fenêtre « Rail mobile » (posée à côté du rail, jamais dessus) : liste des positions, une ligne chacune (nom modifiable en place, « Départ », « Essayer »,
     « Supprimer »), survol d'une ligne = la position surlignée sur la carte.
   - Rail choisi : chaque position est dessinée en « fantôme » (rail décalé en tirets, nommé) ; l'axe de coulissement en pointillés montre le sens du déplacement.
   - Glisser le rail = AJOUTER une position là où on le lâche (aperçu en direct, aimant sur le circuit et sur les autres positions) ; lâché sur une position existante : elle est choisie.
   - Glisser un fantôme = DÉPLACER cette position (la position sur le circuit, si c'est la seule, reste en place).
   - Toute modification s'annule : « Annuler » dans la fenêtre (ou Ctrl+Z), aucune boîte de confirmation.
   Écrit GAME.site.movs = {<id du way>: {pos: [{name, d}], cw, start}} (d : décalage latéral en m ; |d| < tol = sur le circuit ; start : nom de la position de départ, absent = celle
   du circuit). X = outils de l'éditeur (editor/editor.js). */
(function () {
  let X = null, lastP = null, cache = null, cacheT = 0, ghost = null, drag0 = null, keep = null, hov = null, armed = null, undo = null, msg = null;
  const $ = id => document.getElementById(id), esc = s => X.esc(s), R2 = v => Math.round(v * 100) / 100;
  function RL() { const t = Date.now(); if (!cache || t - cacheT > 300) { try { cache = (X.E('typeof railsMobilesEd==="function"?railsMobilesEd():[]') || []).filter(r => !r.gar); } catch (e) { cache = []; } cacheT = t; } return cache; }
  const S0 = () => { const s = X.getSel(); return s && s.t === 'mobiles' ? s : null; };
  const railOf = id => RL().find(r => r.id === id);
  const cur = r => ghost && ghost.id === r.id && ghost.i == null ? ghost.d : r.d; // rail montré : glisser en cours (nouvelle position), sinon sa place dans le jeu
  const shift = (r, d) => r.pts.map(q => [q[0] + r.vx * d, q[1] + r.vz * d]);
  const near = (P, p, w) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)); if (Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]) < w) return true; } return false; };
  const fr1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
  // réglage enregistré (GAME.site.movs[id]) ; positions enregistrées, sinon celles du moteur (même comportement à la première modification)
  const cfg = r => { const m = X.GM().site && X.GM().site.movs; return m && m[r.id] || null; };
  const posOf = r => { const g = cfg(r); return JSON.parse(JSON.stringify(g && Array.isArray(g.pos) ? g.pos : r.pos.map(q => ({ name: q.name, d: q.d })))); };
  const onC = (r, d) => Math.abs(d) < r.tol;
  const restOf = (r, P) => { const g = cfg(r), i = g && typeof g.start === 'string' ? P.findIndex(q => q.name === g.start) : -1; return i >= 0 ? i : Math.max(0, P.findIndex(q => onC(r, q.d))); };
  const fixe = (r, P, i) => onC(r, P[i].d) && P.filter(q => onC(r, q.d)).length === 1; // la seule position sur le circuit : ni supprimée ni déplacée
  const cote = (r, d) => onC(r, d) ? 'sur le circuit : les trains passent' : 'décalée ' + (d > 0 ? 'à gauche' : 'à droite') + ' (' + fr1(Math.abs(d)) + ' m) : circuit coupé';
  const maxPos = () => (X.S.SL && X.S.SL.rails) ? X.S.SL.rails.n[1] : 12;
  const noms = (r, P, i, d) => { const pris = new Set(P.filter((_, j) => j !== i).map(q => q.name)); return ['Circuit', 'Position ' + ((i < 0 ? P.length : i) + 1), 'Retiré', 'Hors service', 'Entretien', 'Attente'].filter(n => (n !== 'Circuit' || onC(r, d)) && !pris.has(n)); };
  // écriture : garde l'état d'avant pour « Annuler » (texte = ce qui vient d'être fait), sélection rendue après le rechargement du jeu
  function write(r, f, sel, fait, open) { const g = cfg(r); undo = fait ? { id: r.id, prev: g ? JSON.parse(JSON.stringify(g)) : null, txt: fait } : undo; msg = null;
    keep = { sel: sel || Object.assign({}, S0()), open: open || X.modalOn() };
    X.siteChange(o => { o.movs = o.movs || {}; const m = o.movs[r.id] = o.movs[r.id] || {}; f(m); if (!Object.keys(m).length) delete o.movs[r.id]; if (!Object.keys(o.movs).length) delete o.movs; }); cache = null; ghost = null; }
  function annuler() { const u = undo, r = u && railOf(u.id); if (!r) return false; undo = null; write(r, m => { for (const k of Object.keys(m)) delete m[k]; if (u.prev) Object.assign(m, u.prev); }, { t: 'mobiles', id: r.id }); return true; }
  const dire = (r, txt) => { msg = { id: r.id, txt }; if (X.modalOn()) X.panelLite(); };
  function addAt(r, d) { const P = posOf(r); d = R2(d); const j = P.findIndex(q => Math.abs(q.d - d) < r.tol);
    if (j >= 0) { X.setSel({ t: 'mobiles', id: r.id, pos: j }); dire(r, 'Lâché sur « ' + P[j].name + ' » : aucune position ajoutée.'); return false; }
    if (P.length >= maxPos()) { dire(r, maxPos() + ' positions au plus : en supprimer une d\'abord.'); return false; }
    const nm = noms(r, P, -1, d)[0] || 'Position ' + (P.length + 1); P.push({ name: nm, d });
    write(r, m => { m.pos = P; }, { t: 'mobiles', id: r.id, pos: P.length - 1 }, '« ' + nm + ' » ajoutée.', true); return true; }
  function movePos(r, i, d) { const P = posOf(r); d = R2(d); if (!P[i]) return false;
    if (fixe(r, P, i) && !onC(r, d)) { dire(r, '« ' + P[i].name + ' » est la seule position sur le circuit : elle reste en place. Glisser le rail lui-même pour ajouter une position.'); return false; }
    const j = P.findIndex((q, k) => k !== i && Math.abs(q.d - d) < r.tol); if (j >= 0) { dire(r, 'Trop près de « ' + P[j].name + ' » : position laissée en place.'); return false; }
    if (Math.abs(P[i].d - d) < .01) return false; P[i].d = d; write(r, m => { m.pos = P; }, { t: 'mobiles', id: r.id, pos: i }, '« ' + P[i].name + ' » déplacée.'); return true; }
  function delPos(r, i) { const P = posOf(r); if (P.length <= 1 || !P[i] || fixe(r, P, i)) return false; const g = cfg(r), nm = P[i].name; P.splice(i, 1);
    write(r, m => { m.pos = P; if (m.start === nm) delete m.start; }, { t: 'mobiles', id: r.id }, '« ' + nm + ' » supprimée.'); return true; }
  function namePos(r, i, nm) { nm = String(nm || '').trim().slice(0, 40).replace(/[<>"\\\u0000-\u001f]/g, ''); const P = posOf(r); if (!nm || !P[i] || P[i].name === nm) return false;
    if (P.some((q, j) => j !== i && q.name === nm)) { dire(r, '« ' + nm + ' » est déjà le nom d\'une autre position.'); return false; }
    const old = P[i].name; P[i].name = nm; write(r, m => { m.pos = P; if (m.start === old) m.start = nm; }, { t: 'mobiles', id: r.id, pos: i }, '« ' + old + ' » renommée « ' + nm + ' ».'); return true; }
  function setStart(r, i) { const P = posOf(r); if (!P[i] || restOf(r, P) === i) return false; const def = Math.max(0, P.findIndex(q => onC(r, q.d))) === i;
    write(r, m => { m.pos = P; if (def) delete m.start; else m.start = P[i].name; }, { t: 'mobiles', id: r.id, pos: i }, 'Départ sur « ' + P[i].name + ' ».'); return true; }
  // la simulation de l'éditeur est figée (seul le dessin tourne) : « Essayer » avance lui-même la mécanique des rails mobiles jusqu'à l'arrivée
  function anime(id) { let last = null; const f = t => { const dt = last == null ? 0 : Math.min(.1, (t - last) / 1000); last = t;
      const more = X.E(`(()=>{const r=MVR.find(x=>x.id===${JSON.stringify(id)});if(!r||G.speed)return false;const s=mvSt(r);if(s.pos===s.to)return false;avanceRailsMobiles(${dt});return s.pos!==s.to})()`);
      cache = null; if (more) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  // « Essayer » : commande la position dans le jeu de l'éditeur (vraie mécanique : verrou, durée) ; refus lu dans le journal du jeu
  function essayer(r, i) { const P = posOf(r); if (!P[i]) return; const k = r.pos.findIndex(q => q.name === P[i].name && Math.abs(q.d - P[i].d) < .01); if (k < 0) return;
    const why = X.E(`(()=>{const ok=mvPos(MVR.findIndex(x=>x.id===${JSON.stringify(r.id)}),${k});const d=document.getElementById('log')&&document.getElementById('log').firstElementChild;return ok?'':(d?d.textContent.replace(d.firstElementChild?d.firstElementChild.textContent:'',''):'refusé')})()`);
    msg = why ? { id: r.id, txt: 'Le jeu refuse : ' + why } : { id: r.id, txt: 'Le rail part vers « ' + P[i].name + ' » (regarder la carte).' }; cache = null; X.panelLite(); if (!why) anime(r.id); }
  const CWY = [['none', 'Aucune'], ['left', 'Gauche'], ['right', 'Droite'], ['both', 'Les deux']];
  function setCw(r, v) { write(r, m => { if (v === 'none') delete m.cw; else m.cw = v; }, null, 'Passerelle modifiée.'); }
  function revert(r) { write(r, m => { delete m.pos; delete m.cw; delete m.start; }, { t: 'mobiles', id: r.id }, 'Positions d\'origine remises.'); }
  function modalHTML(r, s) {
    const P = posOf(r), z = restOf(r, P), sp = s.pos != null && P[s.pos] ? s.pos : -1;
    const ligne = (q, j) => { const f = fixe(r, P, j);
      return `<div class="mvrow${j === sp ? ' on' : ''}" data-mvrow="${j}"><input data-mvname="${j}" type="text" maxlength="40" value="${esc(q.name)}" list="mvNoms${j}" aria-label="Nom de la position ${j + 1}">
        <datalist id="mvNoms${j}">${noms(r, P, j, q.d).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        <button data-mvstart="${j}" aria-pressed="${j === z}" title="Position du rail au début de la partie">Départ</button>
        <button data-mvtry="${j}" title="Envoyer le rail sur cette position dans le jeu de l'éditeur">Essayer</button>
        <button data-mvdel="${j}" class="bad" ${f ? 'disabled title="Seule position sur le circuit : elle reste"' : ''}>Supprimer</button><span class="note mvq">${cote(r, q.d)}</span></div>`; };
    return `<div><b>${esc(r.name)}</b></div>
      <p class="note">Rail mobile lu dans OSM (${fr1(r.len)} m). Il glisse de côté entre ses positions, commandées au pupitre ; hors du circuit, les trains sont retenus avant lui.</p>
      ${undo && undo.id === r.id ? `<div class="row"><span class="note">${esc(undo.txt)}</span><button id="bMvUndo">Annuler</button></div>` : ''}
      ${msg && msg.id === r.id ? `<p class="note warn">${esc(msg.txt)}</p>` : ''}
      <div class="note"><b>Positions</b> : glisser le rail sur la carte en ajoute une ; glisser une position (tirets) la déplace.</div>
      ${P.map(ligne).join('')}
      <div class="row"><button id="bMvAdd" class="go" ${P.length >= maxPos() ? 'disabled' : ''}>Ajouter une position</button></div>
      ${X.E('SITE.kind') === 'wood' ? '' : `<div class="note"><b>Passerelle de service</b> sur ce rail : solidaire, elle bouge avec lui. Côtés vus dans le sens de marche.</div>
      <div class="row" role="group" aria-label="Passerelle de service du rail">${CWY.map(([v, n]) => `<button data-rcw="${v}" aria-pressed="${v === (r.cw || 'none')}">${n}</button>`).join('')}</div>`}
      <div class="row"><button id="bMvRev" ${cfg(r) ? '' : 'disabled'} title="Ne garder que la position sur le circuit">Positions d'origine</button></div>`;
  }
  function modalBind(r) {
    const B = $('selBox'), on = (id, f) => { const el = $(id); if (el) el.onclick = f; }, all = (q, f) => { for (const el of B.querySelectorAll(q)) f(el); };
    all('[data-rcw]', el => { el.onclick = () => setCw(r, el.dataset.rcw); });
    on('bMvAdd', () => { armed = r.id; msg = null; X.closeSel(); X.panel(); }); on('bMvRev', () => revert(r)); on('bMvUndo', annuler);
    all('[data-mvstart]', el => { el.onclick = () => setStart(r, +el.dataset.mvstart); });
    all('[data-mvtry]', el => { el.onclick = () => essayer(r, +el.dataset.mvtry); });
    all('[data-mvdel]', el => { el.onclick = () => delPos(r, +el.dataset.mvdel); });
    all('[data-mvname]', el => { const go = () => namePos(r, +el.dataset.mvname, el.value); el.onchange = go; el.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; });
    all('[data-mvrow]', el => { el.onpointerenter = () => { hov = { id: r.id, i: +el.dataset.mvrow }; }; el.onpointerleave = () => { hov = null; }; });
    const P = posOf(r), D = P.map(q => q.d).concat([cur(r)]); X.evite(shift(r, Math.min(...D)).concat(shift(r, Math.max(...D)))); // la fenêtre ne couvre ni le rail ni ses positions
  }
  function tag(oc, q, t, col) { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(t, q[0] + 8, q[1] - 6); oc.fillStyle = col; oc.fillText(t, q[0] + 8, q[1] - 6); }
  function strip(oc, P, L, sty) { const s = X.E('cam').s, Q = L.map(q => P(q[0], q[1])); oc.lineCap = 'butt'; oc.setLineDash(sty.dash || []); oc.strokeStyle = sty.col; oc.lineWidth = Math.max(sty.min || 3, 1.1 * s) * (sty.w || 1); oc.globalAlpha = sty.a || 1;
    oc.beginPath(); Q.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1; oc.setLineDash([]); return Q; }
  const mid = r => r.pts[Math.floor(r.pts.length / 2)];
  // nom d'une position du rail choisi : du côté opposé à la fenêtre, pour qu'elle ne le cache pas (L : tracé à l'écran ; dy : ligne en dessous)
  function nomme(oc, L, t, col, dy) { const b = X.modalOn() && $('mSel').querySelector('.box').getBoundingClientRect(), a = L[0], z = L[L.length - 1], g = a[0] < z[0] ? a : z, d = a[0] < z[0] ? z : a;
    const gauche = b && b.left + b.width / 2 > $('fr').getBoundingClientRect().left + d[0]; oc.font = '600 11px system-ui'; const q = gauche ? [g[0] - 16 - oc.measureText(t).width, g[1] + 10] : [d[0], d[1] + 10]; tag(oc, [q[0], q[1] + (dy || 0)], t, col); }
  if (typeof document !== 'undefined') document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z' && X && undo && S0() && !(e.target && e.target.matches && e.target.matches('input,textarea'))) { e.preventDefault(); annuler(); } });
  T2ZEditeur.section({ id: 'mobiles',
    hit(p, tol, x) { X = x; lastP = p; const w = Math.max(tol, .8), s = S0(), r0 = s && railOf(s.id), P = r0 ? posOf(r0) : [];
      if (r0 && s.pos != null && P[s.pos] && !fixe(r0, P, s.pos) && near(shift(r0, P[s.pos].d), p, w * .8)) return { t: 'mobiles', id: r0.id, pos: s.pos, m: 'pos' }; // position choisie : prioritaire (glisser = la déplacer)
      for (const r of RL()) if (near(shift(r, cur(r)), p, w)) return { t: 'mobiles', id: r.id, m: 'rail' }; // le rail : glisser = nouvelle position
      if (r0) for (let i = 0; i < P.length; i++) if (near(shift(r0, P[i].d), p, w * .8)) return { t: 'mobiles', id: r0.id, pos: i, m: 'pos' }; }, // fantômes du rail choisi
    drag(p, x) { X = x; const s = S0(), r = s && railOf(s.id); if (!r) return; const P = posOf(r), i = s.pos != null && P[s.pos] ? s.pos : null;
      if (!drag0) drag0 = { p0: lastP || p, d0: i != null ? P[i].d : cur(r), i };
      let d = drag0.d0 + (p[0] - drag0.p0[0]) * r.vx + (p[1] - drag0.p0[1]) * r.vz, sn = null; const tolS = 11 / X.E('cam').s;
      for (const t of [0].concat(P.filter((_, k) => k !== drag0.i).map(q => q.d))) if (Math.abs(d - t) < tolS && (sn == null || Math.abs(d - t) < Math.abs(d - sn))) sn = t; // aimant : circuit et autres positions
      if (sn != null) d = sn; ghost = { id: r.id, d: R2(Math.max(-40, Math.min(40, d))), i: drag0.i, snap: sn != null }; },
    end(d, x) { X = x; const g = ghost, d0 = drag0; drag0 = null; armed = null; const s = S0(), r = s && railOf(s.id); if (!r || !g) { ghost = null; return; }
      if (g.i != null) { if (!movePos(r, g.i, g.d)) ghost = null; return; }
      if (Math.abs(g.d - d0.d0) < r.tol / 2) { ghost = null; return; } // à peine bougé : rien
      if (!addAt(r, g.d)) { ghost = null; X.openSel(); } },
    tap(d, x) { X = x; drag0 = null; armed = null; const s = S0(); if (ghost && (!s || ghost.id !== s.id || ghost.i != null)) ghost = null; },
    draw(P, oc, x) { X = x; const s = S0(), sc = X.E('cam').s;
      for (const r of RL()) { const on = !!s && s.id === r.id;
        if (on) { const Q = posOf(r), z = restOf(r, Q), D = Q.map(q => q.d).concat([cur(r), ghost && ghost.id === r.id ? ghost.d : 0]), m = mid(r);
          // axe de coulissement (sens du déplacement) : pointillés à travers le milieu du rail
          strip(oc, P, [[m[0] + r.vx * (Math.min(...D) - 2), m[1] + r.vz * (Math.min(...D) - 2)], [m[0] + r.vx * (Math.max(...D) + 2), m[1] + r.vz * (Math.max(...D) + 2)]], { col: '#8a93a6', dash: [2, 5], a: .8, w: .12, min: 1.5 });
          Q.forEach((q, i) => { const hi = (hov && hov.id === r.id && hov.i === i) || s.pos === i, mv = ghost && ghost.id === r.id && ghost.i === i, dd = mv ? ghost.d : q.d;
            const L = strip(oc, P, shift(r, dd), { col: hi || mv ? '#f2c14e' : '#c9ced8', dash: [5, 4], a: hi || mv ? .95 : .65, w: hi ? .55 : .35 });
            nomme(oc, L, q.name + (i === z ? ' (départ)' : '') + (onC(r, dd) ? '' : ' — circuit coupé'), hi || mv ? '#f2c14e' : '#c9ced8'); }); }
        const L = strip(oc, P, shift(r, cur(r)), { col: on ? '#f2c14e' : '#d08a3a', a: on ? .8 : .5, w: on ? 1 : .8 });
        if (!on && (sc > 2.2)) tag(oc, L[L.length - 1], r.name + (onC(r, cur(r)) ? '' : ' — hors du circuit'), '#e0a060');
        if (ghost && ghost.id === r.id) { const G = strip(oc, P, shift(r, ghost.d), { col: '#fff', w: .3, min: 2 }), q = G[Math.floor(G.length / 2)];
          if (ghost.snap) { oc.strokeStyle = '#fff'; oc.lineWidth = 2; oc.beginPath(); oc.arc(q[0], q[1], 11, 0, 7); oc.stroke(); }
          tag(oc, G[G.length - 1], (ghost.i != null ? 'Déplacer' : 'Nouvelle position') + (onC(r, ghost.d) ? ' — sur le circuit' : ' — circuit coupé'), '#fff'); }
        else if (armed === r.id) tag(oc, L[L.length - 1], 'Glisser le rail vers sa nouvelle place', '#fff');
        else if (on) nomme(oc, L, 'Glisser pour ajouter une position', '#f2c14e', 16); } },
    selHTML(x) { X = x; const s = S0(), r = s && railOf(s.id); return r ? modalHTML(r, s) : ''; },
    selBind(x) { X = x; const s = S0(), r = s && railOf(s.id); if (r) modalBind(r); },
    panel(x) { X = x; cache = null; if (keep && !X.getSel()) { const k = keep; keep = null; if (k.sel && railOf(k.sel.id)) { X.setSel(k.sel); if (k.open) X.openSel(); } } keep = null; },
    ed(x) { X = x; return { mobiles: { info: () => RL(), pos: id => posOf(railOf(id)), rest: id => { const r = railOf(id); return restOf(r, posOf(r)); }, sel: (id, i) => { X.setSel(Object.assign({ t: 'mobiles', id }, i != null ? { pos: i } : {})); X.openSel(); },
      add: (id, d) => addAt(railOf(id), d), move: (id, i, d) => movePos(railOf(id), i, d), del: (id, i) => delPos(railOf(id), i), name: (id, i, n) => namePos(railOf(id), i, n), start: (id, i) => setStart(railOf(id), i),
      undo: () => annuler(), msg: () => msg && msg.txt, undoTxt: () => undo && undo.txt } }; } });
})();
