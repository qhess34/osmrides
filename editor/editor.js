'use strict';
/* Éditeur OSMrides — couche d'édition au-dessus du VRAI jeu (docs/ARCHITECTURE.md D4) : l'attraction est ouverte dans jeu.html (bac à sable, simulation figée) dans un
   cadre de même origine ; le moteur lit l'objet GAME (GM) que l'éditeur modifie en place, le rendu est donc celui du jeu. Barrières : GAME.barriers (surcharges par clé
   stable, D2) ; salle de contrôle : GAME.controlRooms (0 ou 1 salle, D3) ; zone d'attente du quai d'embarquement : GAME.boardAreas (un polygone, D7) ; profondeur des travées d'attente : GAME.board={depth} (D8). Écriture : seulement par le serveur (editor/server.js), après diff et validation. */
(function () {
  const S = window.T2ZSchema, $ = id => document.getElementById(id), fr = $('fr'), ov = $('ov'), oc = ov.getContext('2d');
  let W = null, E = null, site = '', orig = { exists: false, text: '' }, sel = null, drag = null, ready = false, adding = null, snapped = null; // adding : nom du tronçon de la fourche où poser une barrière (clic du pivot)
  const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180, R2 = v => Math.round(v * 100) / 100, R1 = v => Math.round(v * 10) / 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Erreur serveur (HTTP 5xx) ou serveur injoignable : fenêtre modale commune (#modalErr) au lieu d'une exception « Failed to fetch » ; la réponse devient { error }.
  const errModal = m => { $('eMsg').textContent = m; $('modalErr').classList.add('on'); window.ED && (window.ED.lastError = m); return { error: m }; };
  const api = (u, o) => fetch(u, Object.assign({ cache: 'no-store' }, o)).then(async r => { let j = null; try { j = await r.json(); } catch (e) { } return r.status >= 500 ? errModal((j && j.error) || 'Erreur du serveur de l\'éditeur (HTTP ' + r.status + ').') : j; },
    () => errModal('Le serveur de l\'éditeur ne répond plus (arrêté ?). Relancer l\'éditeur (tools/editeur.sh ou docker compose up -d), puis recharger la page.'));
  const GM = () => E('GM');
  // Sections enfichables (docs/ARCHITECTURE.md D14) : engine/<couche>/editeur.js appelle T2ZEditeur.section({id, titre, avant, box, panel(X), panelLite(X), hit(p, tol, X),
  // drag(p, X), draw(P, oc, X), selHTML(X), contexte(X), ed(X)}) ; une poignée renvoyée par hit est {t: id de la section, m}. X : outils de l'éditeur (plus bas).
  const SECS = [], secOf = t => SECS.find(d => d.id === t); window.T2ZEditeur = { section: d => SECS.push(d) };
  const vctx = () => Object.assign({}, ...SECS.map(d => d.contexte ? d.contexte(X) : {})); // contexte de validation (nombre de trains au plus…)
  // jeu.html du dépôt de jeu, avec le moteur de cette version de l'éditeur (moteur=local : engine/ servi par editor/server.js depuis la librairie)
  const jeuUrl = id => { const [t, l, e] = id.split('/'); return '/jeu.html?type=' + t + '&lieu=' + l + '&el=' + e + '&moteur=local&mode=sandbox&editeur=' + Date.now(); };

  // ── ouverture d'une attraction ──
  async function loadSites() {
    const L = await api('/api/sites'), s0 = new URLSearchParams(location.search).get('site');
    $('site').innerHTML = L.map(s => `<option value="${s.id}">${s.id}${s.game ? ' (game.js)' : ''}</option>`).join('');
    const s1 = L.find(s => s.id === s0) || L.find(s => s.id.split('/')[2] === s0); // ?site=parc/asterix/zeus (ou zeus seul)
    open(s1 ? s1.id : L[0].id);
  }
  async function open(id) {
    ready = false; sel = null; wsel = '*'; adding = null; picking = null; site = id; $('site').value = id; setName(''); siteUndo = null; keep = null; sideTop = 0;
    history.replaceState(null, '', '?site=' + id);
    orig = await api('/api/game/' + id);
    $('file').textContent = 'lieux/' + id + '.game.js : ' + (orig.exists ? (orig.error ? 'ILLISIBLE (' + orig.error + ')' : 'présent') : 'absent (créé à la première sauvegarde)');
    fr.src = jeuUrl(id);
  }
  fr.addEventListener('load', () => {
    W = fr.contentWindow; E = s => W.eval(s);
    const t0 = Date.now(), wait = () => {
      let ok = false; try { ok = E("typeof gateList==='function'&&typeof ctlRooms==='function'&&typeof reBoard==='function'&&typeof cam==='object'"); } catch (e) { }
      if (!ok) { if (Date.now() - t0 < 20000) return setTimeout(wait, 60); $('valBox').innerHTML = '<span class="err">Le jeu ne s\'est pas chargé' + (siteUndo ? ' avec ces paramètres de l\'attraction (par exemple pas de place au garage pour tous les trains).</span> <button id="bUndoSite">Annuler la dernière modification</button>' : '.</span>'); if (siteUndo && $('bUndoSite')) $('bUndoSite').onclick = () => { setName('t2z-draft:' + siteUndo); siteUndo = null; fr.src = jeuUrl(site); }; return; }
      const st = W.document.createElement('style'); // seulement la carte : pupitre, en-tête, journal masqués
      st.textContent = 'header,#side,#log,#tabs,#fsBar,#hint,#cams{display:none!important}#view{min-height:0!important}';
      W.document.head.appendChild(st); W.dispatchEvent(new W.Event('resize'));
      E("act('speed',0);synOn=false"); // simulation figée : seul le dessin tourne ; synoptique masqué (choix du joueur non modifié)
      if (keep) { const k = keep; keep = null; E('cam.g=null;cam.follow=-1;cam.key="";0'); const c = E('cam'); c.x = k.x; c.z = k.z; c.s = k.s; } // rechargement du jeu en cadre (GAME.site) : la vue de l'éditeur est gardée (issue #32)
      hook(); ready = true; if (reSel) { sel = reSel; reSel = null; } panel(); $('side').scrollTop = sideTop; window.ED.ready = true;
    };
    wait();
  });

  // ── géométrie écran ⇄ monde (caméra du jeu) ──
  const view = () => { const r = E("$('view').getBoundingClientRect()"); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const toScr = (x, z) => { const c = E('cam'), v = view(); return [v.x + (x - c.x) * c.s + v.w / 2, v.y + (z - c.z) * c.s + v.h / 2]; };
  const toW = (cx, cy) => { const c = E('cam'), v = view(); return [c.x + (cx - v.x - v.w / 2) / c.s, c.z + (cy - v.y - v.h / 2) / c.s]; };
  const gates = () => E('gateList()'), rooms = () => E('ctlRooms()');
  const migrated = () => Array.isArray(GM().controlRooms);
  const roomPt = (r, l) => { const t = rad(r.angle); return [r.x + l[0] * Math.cos(t) - l[1] * Math.sin(t), r.z + l[0] * Math.sin(t) + l[1] * Math.cos(t)]; };
  const toLocal = (r, p) => { const t = rad(r.angle), dx = p[0] - r.x, dz = p[1] - r.z; return [dx * Math.cos(t) + dz * Math.sin(t), -dx * Math.sin(t) + dz * Math.cos(t)]; };
  const dSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l, 0, 1); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
  const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const rotH = r => roomPt(r, [0, r.d / 2 + 1.4]);
  // zone d'attente (D7) : polygone édité (GAME.boardAreas[0]) ou polygone calculé (boardAreaCalc, en tirets) ; la première modification le reprend dans GAME
  const areaPts = () => E('boardArea()'), areaEd = () => Array.isArray(GM().boardAreas) && GM().boardAreas.length > 0;
  const pipE = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const mids = P => P.map((q, i) => { const r = P[(i + 1) % P.length]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; });
  // fin de la file à raccorder (issue #24) : boardViaEnd() du moteur ; aimant : un sommet glissé ou créé se colle au point de fin de file (ou à un bord de l'allée au bout
  // de la file) à moins de SNAP_PX pixels écran, sauf Alt maintenue. SNAP_PX = 11 px (demande du propriétaire : 10-12 px).
  // entrée de la file (issue #39) : GAME.queueEntry={len, ang} ; queueEntry() du moteur donne le début du chemin de file OSM (o), le bout (end), le calcul et la longueur
  // réellement retenue (ramenée sur une surface praticable). Le moteur ne la lit qu'au chargement : un réglage recharge le jeu en cadre (comme GAME.site).
  const qe = () => E('queueEntry()'), qeEd = () => !!(GM().queueEntry && typeof GM().queueEntry === 'object');
  const qeEnd = (Q, v) => { const t = rad(v.ang); return [Q.o[0] + Math.cos(t) * v.len, Q.o[1] + Math.sin(t) * v.len]; };
  function setQe(len, ang, now) { const Q = qe(); GM().queueEntry = { len: R2(clamp(len, 0, Q.max)), ang: R1(((ang % 360) + 540) % 360 - 180) }; if (now) { reSel = { t: 'qe' }; reloadPreview(); } }
  function revertQe() { if (!qeEd()) return; delete GM().queueEntry; reSel = { t: 'qe' }; reloadPreview(); }
  const SNAP_PX = 11, viaEnd = () => { try { return E('boardViaEnd()'); } catch (e) { return null; } };
  function snap(q, alt) { if (alt) return null; const V = viaEnd(); if (!V) return null; const s = E('cam').s; let best = null, bd = SNAP_PX;
    for (const [t, k] of [[V.end, 'end'], [V.edges[0], 'edge'], [V.edges[1], 'edge']]) { const d = Math.hypot(q[0] - t[0], q[1] - t[1]) * s; if (d < bd) { bd = d; best = { p: [t[0], t[1]], k }; } if (best && best.k === 'end') break; } // le point de fin de file l'emporte sur les bords
    return best; }

  // aimant des barrières (demande du propriétaire, 20/11) : bords des allées de file dessinées (edgeSnap du moteur : largeur OSM ou dessinée), SNAP_PX px écran, Alt = libre.
  // Pivot : collé au bord le plus proche. Bout du vantail (piv donné) : l'angle choisi est GARDÉ (jamais de perpendiculaire imposée) ; seule la longueur s'ajuste pour que
  // le bout tombe sur le bord (opposé ou autre) que croise la direction pivot → curseur, à moins de SNAP_PX px du curseur.
  function barSnap(q, alt, piv) { if (alt) return null; const r = SNAP_PX / E('cam').s;
    if (!piv) { const s1 = E(`edgeSnap(${q[0]},${q[1]},${r})`); return s1 ? { p: s1.p, k: 'bar' } : null; }
    const L0 = Math.hypot(q[0] - piv[0], q[1] - piv[1]); if (L0 < .2) return null; const u = [(q[0] - piv[0]) / L0, (q[1] - piv[1]) / L0];
    const L = E(`(()=>{const f=L=>{const s=edgeSnap(${piv[0]}+${u[0]}*L,${piv[1]}+${u[1]}*L,.5);return s?s.d:9;},a=Math.max(.2,${L0 - r}),b=${L0 + r},n=60;let bL=null,bd=.3;
      for(let i=0;i<=n;i++){const L=a+(b-a)*i/n,d=f(L);if(d<bd){bd=d;bL=L;}}if(bL==null)return null;let lo=Math.max(.2,bL-(b-a)/n),hi=bL+(b-a)/n;
      for(let k=0;k<40;k++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3;if(f(m1)<f(m2))hi=m2;else lo=m1;}const L=(lo+hi)/2;return f(L)<.02?L:null;})()`); // croisement du rayon avec un bord (distance au bord nulle)
    return L == null ? null : { p: [piv[0] + u[0] * L, piv[1] + u[1] * L], k: 'bar' }; }
  // ── données éditées ──
  function draft() { const g = JSON.parse(W.JSON.stringify(GM())); if (g.barriers && !Object.keys(g.barriers).length) delete g.barriers; if (Array.isArray(g.boardAreas) && !g.boardAreas.length) delete g.boardAreas; if (g.board && g.board.depth == null) delete g.board; if (g.queueEntry && !(isFinite(g.queueEntry.len) && isFinite(g.queueEntry.ang))) delete g.queueEntry; if (g.site && !Object.keys(g.site).length) delete g.site; if (g.look && !Object.keys(g.look).length) delete g.look; if (g.labels && !Object.keys(g.labels).length) delete g.labels; return g; }
  // barrières (issue #37) : GAME.barriers = {'b<n>': {x, z, ang, len, open?, sw?}} ; anciennes clés (surcharges, ajouts) lues et converties par le moteur (barSpecs),
  // réécrites au nouveau format à la première modification d'une barrière (own)
  function own() { const M = GM(), B = M.barriers || {}; if (Object.keys(B).every(k => /^b[0-9]+$/.test(k)) && M.barriers) return M.barriers;
    const L = E('barSpecs(GM.barriers)'); M.barriers = {}; for (const s of L) { const q = { x: R2(s.x), z: R2(s.z), ang: R1(s.ang), len: R2(s.len) }; if (s.open) q.open = true; if (s.sw === -1) q.sw = -1; M.barriers[s.key] = q; }
    return M.barriers; }
  function ovrOf(g) { return own()[g.key]; }
  function migrate() { // salle déduite de SITE.booth (D3) : SITE reste inchangé, la salle passe dans GAME à la sauvegarde
    const M = GM(); if (Array.isArray(M.controlRooms)) return;
    const b = E('defRoom()'); M.controlRooms = b ? [{ id: 'poste', x: R2(b.x), z: R2(b.z), angle: R1(b.angle), w: R2(b.w), d: R2(b.d), main: true }] : [];  // salle OSM (OSM.ctl), sinon SITE.booth
  }
  const applied = () => { E('reGates()'); panel(); };
  // Supprimer : clé retirée de GAME (plus de barrière calculée à garder)
  function deleteGate(key) { const B = own(); delete B[key]; if (!Object.keys(B).length) delete GM().barriers; sel = null; applied(); }
  // Ajouter : clic sur la carte = en travers de l'allée de file la plus proche (barPlace du moteur), fermée au départ ; clé 'b<n>' (n libre le plus petit)
  function addGate(p) { const B = own(); let n = 1; while (B['b' + n]) n++; const key = 'b' + n, s = E(`barPlace(${p[0]},${p[1]})`);
    B[key] = { x: R2(s.x), z: R2(s.z), ang: R1(s.ang), len: R2(clamp(s.len, .2, 20)) }; if (s.sw === -1) B[key].sw = -1; adding = null; sel = { t: 'gate', key }; applied(); return key; }
  function areaOvr() { const M = GM(); if (!areaEd()) M.boardAreas = [{ id: 'quai', pts: areaPts().map(q => [R2(q[0]), R2(q[1])]) }]; return M.boardAreas[0]; }
  const areaApplied = () => { E('reBoard()'); panel(); };
  function revertArea() { delete GM().boardAreas; sel = sel && sel.t === 'area' ? { t: 'area' } : sel; areaApplied(); }
  function delVertex(i) { const A = areaOvr(); if (A.pts.length <= 3) return; A.pts.splice(i, 1); sel = { t: 'area' }; areaApplied(); }
  function createRoom() { migrate(); const M = GM(); if (M.controlRooms.length) return; const c = E('cam'); M.controlRooms.push({ id: 'poste', x: R2(c.x), z: R2(c.z), angle: 0, w: 3.75, d: 1.7, main: true }); sel = { t: 'room' }; panel(); }
  function deleteRoom() { migrate(); GM().controlRooms.length = 0; sel = null; panel(); }

  // ── sélection et poignées ──
  function hit(p) {
    const s = E('cam').s, tol = Math.max(.35, 9 / s);
    if (sel && sel.t === 'gate') { const g = gates().find(x => x.key === sel.key); if (g && Math.hypot(p[0] - g.g.a[0], p[1] - g.g.a[1]) < tol) return { t: 'gate', key: g.key, m: 'a' }; }
    if (sel && sel.t === 'room') { const r = rooms()[0], rp = r && (() => { try { return E('roomPos()'); } catch (e) { return null; } })();
      if (rp) for (const f of ['beacon', 'label']) if (rp[f]) { const q = roomPt(r, rp[f]); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol * .8) return { t: 'room', m: f }; } }
    if (sel && sel.t === 'room') { const r = rooms()[0]; if (r) { if (Math.hypot(p[0] - rotH(r)[0], p[1] - rotH(r)[1]) < tol) return { t: 'room', m: 'rot' }; for (let i = 0; i < 4; i++) { const q = roomPt(r, [CORNERS[i][0] * r.w / 2, CORNERS[i][1] * r.d / 2]); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol) return { t: 'room', m: 'c' + i }; } } }
    if (sel && sel.t === 'area') { const P = areaPts(); for (let i = 0; i < P.length; i++) if (Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) < tol) return { t: 'area', m: 'v' + i };
      const M = mids(P); for (let i = 0; i < M.length; i++) if (Math.hypot(p[0] - M[i][0], p[1] - M[i][1]) < tol * .8) return { t: 'area', m: 'm' + i }; }
    { const Q = qe(); if (Math.hypot(p[0] - Q.end[0], p[1] - Q.end[1]) < tol) return { t: 'qe', m: 'end' }; } // poignée au bout de l'entrée de la file
    for (const d of SECS) if (d.hit) { const h = d.hit(p, tol, X); if (h) return h; } // poignées des sections des couches (travées…)
    let best = null, bd = tol;
    for (const g of gates()) { const d = Math.min(Math.hypot(p[0] - g.g.h[0], p[1] - g.g.h[1]) * .8, dSeg(p, g.g.h, g.g.a), dSeg(p, g.g.h, g.g.b)); if (d < bd) { bd = d; best = { t: 'gate', key: g.key, m: 'move' }; } }
    if (best) return best;
    const r = rooms()[0]; if (r) { const l = toLocal(r, p); if (Math.abs(l[0]) <= r.w / 2 + .2 && Math.abs(l[1]) <= r.d / 2 + .2) return { t: 'room', m: 'move' }; }
    if (pipE(areaPts(), p[0], p[1])) return { t: 'area', m: 'move' };
    return null;
  }
  function hook() {
    const cv = E('cv');
    const pos = e => toW(e.clientX, e.clientY);
    W.addEventListener('pointerdown', e => {
      if (e.target !== cv || e.button > 0) return; const p = pos(e);
      if (picking) { e.stopImmediatePropagation(); e.preventDefault(); const cb = picking; picking = null; cv.style.cursor = ''; cb([R2(p[0]), R2(p[1])]); return; }
      if (adding) { e.stopImmediatePropagation(); e.preventDefault(); addGate(p); return; }
      const h = hit(p); if (!h) return;
      e.stopImmediatePropagation(); e.preventDefault(); cv.setPointerCapture(e.pointerId);
      if (h.t === 'area' && h.m[0] === 'm') { const A = areaOvr(), i = +h.m.slice(1), q = mids(A.pts)[i], sn = snap(q, e.altKey); A.pts.splice(i + 1, 0, sn ? sn.p : [R2(q[0]), R2(q[1])]); h.m = 'v' + (i + 1); snapped = sn; E('reBoard()'); } // milieu d'un bord : nouveau sommet (aimanté)
      const prev = sel; sel = h.t === 'gate' ? { t: 'gate', key: h.key } : secOf(h.t) ? Object.assign({}, h, { m: undefined }) : h.t === 'qe' ? { t: 'qe' } : h.t === 'area' ? { t: 'area', v: h.m[0] === 'v' ? +h.m.slice(1) : (sel && sel.t === 'area' ? sel.v : undefined) } : { t: 'room' };
      if (h.t === 'room' && !migrated()) migrate(); // première modification de la salle : reprise de SITE.booth
      const r = h.t === 'room' ? GM().controlRooms[0] : null;
      drag = Object.assign({ p0: p, id: e.pointerId, moved: false, prev, r0: r && Object.assign({}, r) }, h);
      if (h.t === 'gate') { const o = (GM().barriers || {})[h.key]; drag.o0 = o ? JSON.parse(JSON.stringify(o)) : null; }
      if (h.t === 'area') drag.a0 = JSON.parse(W.JSON.stringify(areaPts()));
      panel();
    }, true);
    W.addEventListener('pointermove', e => {
      if (!drag) { if (e.target === cv && picking) { cv.style.cursor = 'crosshair'; e.stopImmediatePropagation(); return; } if (e.target === cv && adding) { cv.style.cursor = 'crosshair'; e.stopImmediatePropagation(); return; } if (e.target === cv && hit(pos(e))) { cv.style.cursor = 'move'; e.stopImmediatePropagation(); } return; }
      e.stopImmediatePropagation(); e.preventDefault(); const p = pos(e), dx = p[0] - drag.p0[0], dz = p[1] - drag.p0[1];
      if (!drag.moved && Math.hypot(dx, dz) * E('cam').s < 3) return; drag.moved = true;
      if (drag.t === 'gate') {
        const g = gates().find(x => x.key === drag.key); if (!g) return;
        if (!drag.o0) drag.o0 = JSON.parse(JSON.stringify(ovrOf(g.g)));
        const o = ovrOf(g.g);
        if (drag.m === 'move') { const q = [drag.o0.x + dx, drag.o0.z + dz], sn = barSnap(q, e.altKey); snapped = sn; o.x = sn ? sn.p[0] : R2(q[0]); o.z = sn ? sn.p[1] : R2(q[1]); } // pivot aimanté au bord le plus proche
        else { const sn = barSnap(p, e.altKey, [o.x, o.z]), q = sn ? sn.p : p; snapped = sn; o.ang = R1(deg(Math.atan2(p[1] - o.z, p[0] - o.x))); o.len = R2(clamp(Math.hypot(q[0] - o.x, q[1] - o.z), .2, 20)); } // poignée A : orientation (celle du curseur, gardée) et longueur, bout aimanté au bord croisé
        E('reGates()');
      } else if (drag.t === 'qe') { const Q = qe(); setQe(Math.hypot(p[0] - Q.o[0], p[1] - Q.o[1]), deg(Math.atan2(p[1] - Q.o[1], p[0] - Q.o[0]))); // aperçu ; appliqué au lâcher (rechargement)
      } else if (secOf(drag.t)) { secOf(drag.t).drag(p, X); // section d'une couche (travées…)
      } else if (drag.t === 'area') {
        const A = areaOvr();
        if (drag.m === 'move') A.pts = drag.a0.map(q => [R2(q[0] + dx), R2(q[1] + dz)]); else { const i = +drag.m.slice(1), q = [drag.a0[i][0] + dx, drag.a0[i][1] + dz], sn = snap(q, e.altKey); snapped = sn; A.pts[i] = sn ? sn.p : [R2(q[0]), R2(q[1])]; } // sommet aimanté à la fin de la file (Alt : libre)
        E('reBoard()');
      } else {
        const r = GM().controlRooms[0], r0 = drag.r0; if (!r) return;
        if (drag.m === 'move') { r.x = R2(r0.x + dx); r.z = R2(r0.z + dz); }
        else if (drag.m === 'beacon' || drag.m === 'label') { const l = toLocal(r, p); r[drag.m] = [R2(clamp(l[0], -60, 60)), R2(clamp(l[1], -60, 60))]; } // gyrophare, étiquette : repère de la salle
        else if (drag.m === 'rot') { r.angle = R1(((deg(Math.atan2(p[1] - r0.z, p[0] - r0.x)) - 90) % 360 + 540) % 360 - 180); }
        else { const [sx, sz] = CORNERS[+drag.m[1]], Q = roomPt(r0, [-sx * r0.w / 2, -sz * r0.d / 2]), t = rad(r0.angle), vx = p[0] - Q[0], vz = p[1] - Q[1];
          const lx = vx * Math.cos(t) + vz * Math.sin(t), lz = -vx * Math.sin(t) + vz * Math.cos(t), w = clamp(sx * lx, .5, 40), d = clamp(sz * lz, .5, 40);
          const c = roomPt({ x: Q[0], z: Q[1], angle: r0.angle }, [sx * w / 2, sz * d / 2]); Object.assign(r, { x: R2(c[0]), z: R2(c[1]), w: R2(w), d: R2(d) }); }
      }
      panelLite();
    }, true);
    let tap = null; // clic simple sur une allée de file (sans barrière ni zone sous le curseur) : choisit le chemin OSM dont on règle le sol (issue #45)
    W.addEventListener('pointerdown', e => { tap = e.target === cv && e.button <= 0 && !adding && !picking && !hit(pos(e)) ? { x: e.clientX, y: e.clientY } : null; }, true);
    W.addEventListener('pointerup', e => { if (!tap || drag) { tap = null; return; } const t = tap; tap = null; if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 4) return; const id = pickWay(pos(e)); if (id) { wsel = id; panel(); $('secLook').scrollIntoView({ block: 'nearest' }); } }, true);
    const up = e => { if (!drag) return; e.stopImmediatePropagation(); e.preventDefault(); const d = drag; drag = null; snapped = null; if (d.t === 'qe' && d.moved) { reSel = { t: 'qe' }; reloadPreview(); return; }
      const sc = secOf(d.t);
      if (d.moved) { if (sc && sc.end) sc.end(d, X); panel(); return; }
      if (sc && sc.tap && sc.tap(d, X, e, d.prev) === false) { panel(); return; } // clic simple (sans glisser) : fenêtre modale
      panel(); openSel(); };
    W.addEventListener('pointerup', up, true); W.addEventListener('pointercancel', up, true);
  }

  // ── dessin de la couche d'édition ──
  function draw() {
    requestAnimationFrame(draw);
    const r = ov.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (ov.width !== Math.round(r.width * dpr) || ov.height !== Math.round(r.height * dpr)) { ov.width = Math.round(r.width * dpr); ov.height = Math.round(r.height * dpr); }
    oc.setTransform(dpr, 0, 0, dpr, 0, 0); oc.clearRect(0, 0, r.width, r.height);
    if (!ready) return;
    let segs; try { segs = E('SEGS.map(s=>s.P)'); } catch (e) { return; }
    const P = (x, z) => toScr(x, z);
    if (wsel && wsel !== '*') for (const a of qways().filter(x => x.id === wsel)) { { oc.strokeStyle = 'rgba(242,193,78,.9)'; oc.lineWidth = 5; oc.lineCap = 'round'; oc.beginPath(); a.p.forEach((q, i) => { const s2 = P(q[0], q[1]); i ? oc.lineTo(s2[0], s2[1]) : oc.moveTo(s2[0], s2[1]); }); oc.stroke(); oc.lineCap = 'butt'; } } // chemin de file choisi (sol par chemin)
    oc.setLineDash([5, 5]); oc.strokeStyle = 'rgba(255,255,255,.55)'; oc.lineWidth = 1.2; // axe des tronçons de file
    for (const L of segs) { oc.beginPath(); L.forEach((q, i) => { const a = P(q[0], q[1]); i ? oc.lineTo(a[0], a[1]) : oc.moveTo(a[0], a[1]); }); oc.stroke(); }
    oc.setLineDash([]);
    { const V = viaEnd(); if (V) { // fin de la file à raccorder (issue #24) : dernière portion du trajet vers le quai (vert d'eau épais), bords de l'allée (losanges creux), point d'extrémité (losange plein cerclé)
        const L = V.pts.map(q => P(q[0], q[1])); oc.strokeStyle = 'rgba(11,17,32,.7)'; oc.lineWidth = 6; oc.lineCap = 'round'; oc.beginPath(); L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke();
        oc.strokeStyle = '#3ee0b0'; oc.lineWidth = 3; oc.stroke(); oc.lineCap = 'butt';
        const dia = (q, r, fill) => { oc.beginPath(); oc.moveTo(q[0], q[1] - r); oc.lineTo(q[0] + r, q[1]); oc.lineTo(q[0], q[1] + r); oc.lineTo(q[0] - r, q[1]); oc.closePath(); if (fill) { oc.fillStyle = fill; oc.fill(); } oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.stroke(); };
        const E2 = V.edges.map(q => P(q[0], q[1])); oc.strokeStyle = '#3ee0b0'; oc.lineWidth = 1.5; oc.setLineDash([3, 3]); oc.beginPath(); oc.moveTo(E2[0][0], E2[0][1]); oc.lineTo(E2[1][0], E2[1][1]); oc.stroke(); oc.setLineDash([]);
        for (const q of E2) { dia(q, 5); oc.strokeStyle = '#3ee0b0'; oc.lineWidth = 1.5; oc.beginPath(); oc.moveTo(q[0], q[1] - 3); oc.lineTo(q[0] + 3, q[1]); oc.lineTo(q[0], q[1] + 3); oc.lineTo(q[0] - 3, q[1]); oc.closePath(); oc.stroke(); }
        const en = P(V.end[0], V.end[1]); oc.strokeStyle = snapped && snapped.k === 'end' ? '#fff' : '#3ee0b0'; oc.lineWidth = 2; oc.beginPath(); oc.arc(en[0], en[1], SNAP_PX, 0, 7); oc.stroke(); dia(en, 7, '#3ee0b0');
        oc.font = '600 11px system-ui'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 3; oc.fillStyle = '#3ee0b0'; oc.strokeText('fin de file', en[0] + 12, en[1] + 14); oc.fillText('fin de file', en[0] + 12, en[1] + 14); } }
    { const AP = areaPts().map(q => P(q[0], q[1])), on = sel && sel.t === 'area'; // zone d'attente : tirets = calculée, trait plein = éditée (GAME.boardAreas)
      oc.fillStyle = 'rgba(242,193,78,.13)'; oc.strokeStyle = '#f2c14e'; oc.lineWidth = on ? 2.5 : 1.5; oc.setLineDash(areaEd() ? [] : [6, 4]);
      oc.beginPath(); AP.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.fill(); oc.stroke(); oc.setLineDash([]);
      if (on) { oc.lineWidth = 1.5; for (const q of mids(AP)) { oc.fillStyle = 'rgba(242,193,78,.85)'; oc.beginPath(); oc.arc(q[0], q[1], 3.5, 0, 7); oc.fill(); oc.strokeStyle = '#0b1120'; oc.stroke(); }
        AP.forEach((q, i) => { oc.fillStyle = sel.v === i ? '#f2c14e' : '#fff'; oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeStyle = '#0b1120'; oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10); }); } }
    { const Q = qe(), G = GM().queueEntry, ed = qeEd(), v = drag && drag.t === 'qe' && G ? G : null, on = sel && sel.t === 'qe'; // entrée de la file : trait depuis le début du chemin OSM, poignée ronde au bout
      const o = P(Q.o[0], Q.o[1]), q = P(...(v ? qeEnd(Q, v) : Q.end)), L = v ? v.len : Q.len;
      if (!v && ed && Q.clamped) { const w = P(...qeEnd(Q, { len: Q.want, ang: Q.ang })); oc.strokeStyle = 'rgba(127,178,255,.55)'; oc.lineWidth = 1.2; oc.setLineDash([2, 4]); oc.beginPath(); oc.moveTo(q[0], q[1]); oc.lineTo(w[0], w[1]); oc.stroke(); oc.setLineDash([]); } // longueur demandée au-delà de la surface praticable
      oc.strokeStyle = '#7fb2ff'; oc.lineWidth = on ? 3 : 2; oc.setLineDash(ed ? [] : [5, 4]); oc.beginPath(); oc.moveTo(o[0], o[1]); oc.lineTo(q[0], q[1]); oc.stroke(); oc.setLineDash([]);
      oc.fillStyle = '#7fb2ff'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(o[0], o[1], 3.5, 0, 7); oc.fill(); oc.stroke();
      oc.fillStyle = on ? '#7fb2ff' : '#fff'; oc.beginPath(); oc.arc(q[0], q[1], 6.5, 0, 7); oc.fill(); oc.stroke();
      const t = 'entrée ' + L.toFixed(1).replace('.', ',') + ' m'; oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeText(t, q[0] + 10, q[1] + 14); oc.fillStyle = '#7fb2ff'; oc.fillText(t, q[0] + 10, q[1] + 14); }
    for (const d of SECS) if (d.draw) d.draw(P, oc, X); // poignées des sections des couches
    for (const g of gates()) {
      const col = g.g.open0 ? '#f0a23b' : '#5fd3e6', on = sel && sel.t === 'gate' && sel.key === g.key, h = P(g.g.h[0], g.g.h[1]), a = P(g.g.a[0], g.g.a[1]), b = P(g.g.b[0], g.g.b[1]);
      oc.strokeStyle = col; oc.lineWidth = on ? 3 : 2; oc.beginPath(); oc.moveTo(h[0], h[1]); oc.lineTo(a[0], a[1]); oc.stroke();
      oc.setLineDash([4, 3]); oc.lineWidth = on ? 2 : 1.3; oc.beginPath(); oc.moveTo(h[0], h[1]); oc.lineTo(b[0], b[1]); oc.stroke(); oc.setLineDash([]);
      oc.fillStyle = g.from ? '#8a94a6' : '#4cc38a'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(h[0], h[1], on ? 6 : 4.5, 0, 7); oc.fill(); oc.stroke();
      if (on) for (const [q, t] of [[a, 'A']]) { oc.fillStyle = '#fff'; oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10); oc.fillStyle = '#fff'; oc.font = '600 11px system-ui'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 3; oc.strokeText(t, q[0] + 8, q[1] - 6); oc.fillText(t, q[0] + 8, q[1] - 6); oc.lineWidth = 1.5; }
    }
    if (snapped && snapped.k === 'bar') { const q = P(snapped.p[0], snapped.p[1]); oc.strokeStyle = '#fff'; oc.lineWidth = 2; oc.beginPath(); oc.arc(q[0], q[1], SNAP_PX, 0, 7); oc.stroke(); } // barrière aimantée à un bord
    for (const rm of rooms()) {
      const on = sel && sel.t === 'room', C = CORNERS.map(c => P(...roomPt(rm, [c[0] * rm.w / 2, c[1] * rm.d / 2])));
      oc.strokeStyle = '#c99cff'; oc.lineWidth = on ? 2.5 : 1.5; oc.setLineDash(migrated() ? [] : [6, 4]); oc.beginPath(); C.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.stroke(); oc.setLineDash([]);
      if (on) { let rp = null; try { rp = E('roomPos()'); } catch (e) { } if (rp && rp.beacon) { const q = P(...roomPt(rm, rp.beacon)); oc.fillStyle = '#ff8a3d'; oc.fillRect(q[0] - 3, q[1] - 3, 6, 6); } if (rp && rp.label) { const q = P(...roomPt(rm, rp.label)); oc.strokeStyle = '#ff8a3d'; oc.lineWidth = 2; oc.beginPath(); oc.moveTo(q[0] - 5, q[1]); oc.lineTo(q[0] + 5, q[1]); oc.moveTo(q[0], q[1] - 5); oc.lineTo(q[0], q[1] + 5); oc.stroke(); oc.strokeStyle = '#c99cff'; oc.lineWidth = 2.5; } }
      if (on) { const f = P(...roomPt(rm, [0, rm.d / 2])), rh = P(...rotH(rm)); oc.beginPath(); oc.moveTo(f[0], f[1]); oc.lineTo(rh[0], rh[1]); oc.stroke();
        oc.fillStyle = '#c99cff'; oc.beginPath(); oc.arc(rh[0], rh[1], 6, 0, 7); oc.fill(); oc.fillStyle = '#fff'; for (const q of C) { oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeStyle = '#0b1120'; oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10); } }
    }
  }
  requestAnimationFrame(draw);

  // ── paramètres de l'attraction (lot 3, D9) : GAME.site = surcharges partielles de SITE (liste blanche, editor/schema.js) ──
  // Le moteur fusionne GAME.site dans SITE au chargement (engine/core.js) : toute modification recharge le jeu en cadre ; le brouillon complet (barrières, salle, zone…)
  // voyage dans window.name du cadre (`t2z-draft:<JSON>`, lu seulement avec `?editeur=`), donc rien de non enregistré n'est perdu.
  let siteUndo = null, rt = 0, keep = null, sideTop = 0, reSel = null; // reSel : sélection rendue après le rechargement du cadre (entrée de la file)
  const setName = v => { try { fr.contentWindow.name = v; } catch (e) { } }; // window.name du cadre : survit à la navigation suivante (même origine)
  const reloadPreview = () => { try { const c = E('cam'); keep = { x: c.x, z: c.z, s: c.s }; } catch (e) { } sideTop = $('side').scrollTop; ready = false; window.ED.ready = false; sel = null; adding = null; clearTimeout(rt); rt = setTimeout(() => { setName('t2z-draft:' + JSON.stringify(draft())); fr.src = jeuUrl(site); }, 120); };
  // ── apparence de la file et du quai (issue #45, D11) : GAME.look = {queue:{col, tex}, plat:{col, tex}, rail, gate} ; le moteur relit GAME.look à chaque image
  // (engine/render.js look()) : appliqué à chaud, sans recharger le cadre. Clé absente = rendu d'origine (TEX.stone, PLAT_COL, garde-corps métal, portillons vert / rouge).
  const TEXN = { concrete: 'béton', asphalt: 'asphalte', sand: 'sable stabilisé', pavers: 'pavés', deck: 'platelage bois' }, RAILN = { metal: 'métal', wood: 'bois', stone: 'pierre (muret)' };
  function lookChange(fn) { const M = GM(); if (!M.look || typeof M.look !== 'object') M.look = {}; fn(M.look); const L = M.look;
    for (const k of ['queue', 'plat']) if (L[k] && !Object.keys(L[k]).length) delete L[k];
    if (L.ways) { for (const id of Object.keys(L.ways)) if (!Object.keys(L.ways[id]).length) delete L.ways[id]; if (!Object.keys(L.ways).length) delete L.ways; }
    if (!Object.keys(L).length) delete M.look; panel(); }
  // Sol par chemin de file (issue #45, 23/11) : GAME.look.ways = {"w123": {tex, col}} ; chemin choisi dans la liste ou en cliquant une allée sur la carte (wsel = identifiant OSM).
  let wsel = '*'; // « Tous » par défaut (issue #55)
  const qways = () => { try { return E('QWAYS') || []; } catch (e) { return []; } };
  function pickWay(p) { let b = null, bd = 1.6; for (const a of qways()) { const d = E('dPl(' + p[0] + ',' + p[1] + ',QWAYS.find(a=>a.id==="' + a.id + '").p)'); if (d < bd) { bd = d; b = a.id; } } return b; }
  // Origine des réglages (issue #46, D12) : valeur lue dans OSM (engine/render.js OSML, depuis OSM.attrs) ou valeur du jeu ; étiquette « OSM » (valeur d'OSM, GAME absent ou identique) ou « modifié » (GAME écarte de OSM ou règle une valeur sans équivalent lu).
  function lookHTML() {
    const L = GM().look || {}, h = [], fd = E('FLOOR_DEF'), O = E('OSML') || {};
    const badge = (g, o) => g != null ? (o != null && g === o ? '<span class="tag t-osm">OSM</span>' : '<span class="tag t-mod">modifié</span>') : o != null ? '<span class="tag t-osm">OSM</span>' : '';
    const fld = (key, label, ctl, orig, mod, g, o) => `<div class="fld${mod ? ' mod' : ''}"><span>${label} ${badge(g, o)}</span>${ctl}<span class="orig">origine : ${esc(orig)}</span><button data-lrev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine (OSM si elle existe)">Origine</button></div>`;
    const texSel = (key, cur, first) => `<select data-l="${key}"><option value=""${cur ? '' : ' selected'}>${first}</option>${S.LOOK.tex.map(t => `<option value="${t}"${t === cur ? ' selected' : ''}>${TEXN[t]}</option>`).join('')}</select>`;
    const q = L.queue || {}, p = L.plat || {}, oq = O.queue || {}, op = O.plat || {};
    const tx = (o, def) => o.tex ? TEXN[o.tex] + ' (OSM)' : def, cl = (o, def) => o.col ? o.col + ' (OSM)' : def;
    const pc0 = E('PLAT_COL'), WS = qways(), ow = O.ways || {};
    h.push('<h3>Sol de la file</h3>'); // une seule section (issue #55) : « Tous » (défaut) écrit chaque chemin ET look.queue (prolongement d'entrée, raccords au quai) ; un chemin choisi garde son réglage propre
    if (WS.length) {
      const lab = a => a.id + ' · ' + Math.round(a.l) + ' m · ' + (a.t && a.t.surface ? a.t.surface : 'sans surface');
      h.push(`<div class="wl" style="margin:4px 0"><span>Chemin</span> <select data-wsel style="max-width:100%"><option value="*"${wsel === '*' ? ' selected' : ''}>Tous (cliquer une allée sur la carte pour un seul chemin)</option>${WS.map(a => `<option value="${a.id}"${a.id === wsel ? ' selected' : ''}>${esc(lab(a))}${(L.ways || {})[a.id] ? ' *' : ''}</option>`).join('')}</select></div>`);
    }
    if (wsel === '*' || !WS.length) { // « Tous » : valeur commune écrite sur chaque chemin (renvoyable vers OSM) et sur look.queue (prolongement, raccords)
      const all = k => { const v = WS.map(a => ((L.ways || {})[a.id] || {})[k]); return WS.length && v.every(x => x === v[0]) && v[0] ? v[0] : (WS.length && v.some(x => x) ? undefined : q[k]); },
        at = all('tex'), ac = all('col'), mt = !!q.tex || WS.some(a => ((L.ways || {})[a.id] || {}).tex), mc = !!q.col || WS.some(a => ((L.ways || {})[a.id] || {}).col), mixT = at === undefined && mt;
      h.push(fld('ways.*.tex', 'Texture', texSel('ways.*.tex', at, mixT ? 'valeurs différentes' : tx(oq, 'béton (origine)')), tx(oq, 'béton clair'), mt, at, oq.tex));
      h.push(fld('ways.*.col', 'Couleur', `<input data-l="ways.*.col" type="color" value="${ac || oq.col || (at || oq.tex ? fd[at || oq.tex] : '#c4c0b6')}">`, cl(oq, 'béton clair #c4c0b6'), mc, ac, oq.col));
      h.push(`<p class="note">${WS.length ? 'Appliqué aux ' + WS.length + ' chemins de file, au prolongement de l\'entrée et aux raccords du quai ; « Origine » remet tout.' : 'Prolongement de l\'entrée et raccords du quai.'}</p>`); }
    else { const w = (L.ways || {})[wsel] || {}, o = ow[wsel] || {}, base = { tex: q.tex || oq.tex, col: q.col || oq.col };
      const wt = (o2, def) => o2.tex ? TEXN[o2.tex] + ' (OSM)' : def, wc = (o2, def) => o2.col ? o2.col + ' (OSM)' : def;
      h.push(fld('ways.' + wsel + '.tex', 'Texture', texSel('ways.' + wsel + '.tex', w.tex, wt(o, 'comme les allées')), wt(o, 'comme les allées'), !!w.tex, w.tex, o.tex));
      h.push(fld('ways.' + wsel + '.col', 'Couleur', `<input data-l="ways.${wsel}.col" type="color" value="${w.col || o.col || base.col || (w.tex || o.tex || base.tex ? fd[w.tex || o.tex || base.tex] : '#c4c0b6')}">`, wc(o, 'comme les allées'), !!w.col, w.col, o.col));
      h.push('<p class="note">Ce chemin seulement ; renvoyé vers OSM sur ce way (surface, colour).</p>'); }
    h.push('<h3>Sol des quais</h3>');
    h.push(fld('plat.tex', 'Texture', texSel('plat.tex', p.tex, tx(op, 'béton lissé (origine)')), tx(op, 'béton lissé'), !!p.tex, p.tex, op.tex));
    h.push(fld('plat.col', 'Couleur', `<input data-l="plat.col" type="color" value="${p.col || op.col || (p.tex || op.tex ? fd[p.tex || op.tex] : pc0)}">`, cl(op, pc0 + (E('SITE.platCol') ? ' (SITE.platCol)' : ' (défaut)')), !!p.col, p.col, op.col));
    h.push('<h3>Garde-corps et barrières de file</h3>');
    const rdef = O.rail || 'metal';
    h.push(fld('rail', 'Matériau', `<select data-l="rail">${S.LOOK.rail.map(r => `<option value="${r}"${r === (L.rail || rdef) ? ' selected' : ''}>${RAILN[r]}</option>`).join('')}</select>`, O.rail ? RAILN[O.rail] + ' (OSM)' : 'métal', !!L.rail, L.rail, O.rail));
    h.push('<h3>Portillons du quai</h3>');
    h.push(fld('gate', 'Couleur', `<input data-l="gate" type="color" value="${L.gate || '#4d525a'}">`, 'vert ouvert / rouge fermé', !!L.gate, L.gate, null));
    h.push('<h3>Toit de la gare</h3>');
    const rf0 = E('SITE.stationRoofCol');
    h.push(fld('roof', 'Couleur', `<input data-l="roof" type="color" value="${L.roof || O.roof || (/^#[0-9a-f]{6}$/i.test(rf0 || '') ? rf0 : '#a24e38')}">`, O.roof ? O.roof + ' (OSM roof:colour)' : (rf0 ? rf0 + ' (SITE.stationRoofCol)' : 'couleur du bâtiment (OSM)'), !!L.roof, L.roof, O.roof));
    h.push('<p class="note">Appliqué tout de suite dans le jeu. Textures et couleurs générées par le jeu, teintes ESTIMÉES (pas relevées). Les barrières pivotantes prennent le matériau des garde-corps (pierre : vantail en fer entre piliers de pierre). Portillons de couleur réglée : leur état se lit à l\'angle du vantail et au voyant vert / rouge du poteau. « OSM » : valeur lue dans OpenStreetMap ; « modifié » : écart avec OSM, renvoyable par « Envoyer vers OSM » (jamais automatique). Les portillons n\'ont pas d\'équivalent OSM lu.</p>');
    return h.join('');
  }
  function bindLook() {
    const B = $('lookBox');
    const allW = p => p[0] === 'ways' && p[1] === '*' ? qways().map(a => ['ways', a.id, p[2]]).concat([['queue', p[2]]]) : [p]; // « Tous » : un chemin après l'autre
    for (const el of B.querySelectorAll('[data-l]')) el.addEventListener('change', () => { const v = el.value;
      lookChange(L => { for (const p of allW(el.dataset.l.split('.'))) { if (p.length === 1) { if (v === '' || (p[0] === 'rail' && v === ((E('OSML') || {}).rail || 'metal'))) delete L[p[0]]; else L[p[0]] = v; return; }
        let o = L; for (const k of p.slice(0, -1)) o = o[k] || (o[k] = {}); if (v === '') delete o[p[p.length - 1]]; else o[p[p.length - 1]] = v; } }); });
    for (const el of B.querySelectorAll('[data-lrev]')) el.onclick = () => lookChange(L => { for (const p of allW(el.dataset.lrev.split('.'))) { let o = L; for (const k of p.slice(0, -1)) { o = o[k]; if (!o) break; } if (o) delete o[p[p.length - 1]]; } });
    const ws = B.querySelector('[data-wsel]'); if (ws) ws.onchange = () => { wsel = ws.value || '*'; panel(); };
  }

  // ── panneau ──
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function selHTML() {
    if (!sel) return '<span class="note">Cliquer une barrière, la salle de contrôle ou la zone d\'attente sur la carte. Glisser : déplacer ; poignée A d\'une barrière : orienter et allonger ; poignées de la salle : redimensionner, rond : tourner. La carte se déplace et se zoome comme dans le jeu.</span>';
    if (sel.t === 'gate') {
      const g = gates().find(x => x.key === sel.key); if (!g) return '<span class="err">Barrière introuvable.</span>';
      const G = g.g;
      return `<div><b>Barrière ${esc(g.key)}</b> ${g.from ? '<span class="tag t-est">reprise de ' + esc(g.from) + '</span>' : ''}</div><div class="note">Posée à la main ; dans le jeu, elle s'ouvre et se ferme seule au clic. Trait plein : fermée (A), tirets : ouverte. Fermée, elle bloque les visiteurs qui essaient d'y passer (évacuation comprise). Le pivot se colle au bord de l'allée le plus proche, le bout (poignée A) au bord opposé là où il arrive, l'angle choisi étant gardé ; maintenir <b>Alt</b> pour les poser librement.</div>
        <div class="row"><label><input type="checkbox" id="gOpen" ${G.open0 ? 'checked' : ''}> Ouverte au début de la partie</label></div>
        <div class="row"><button id="gSw" title="Le vantail s'ouvre de l'autre côté">Inverser le sens d'ouverture</button><span class="note">${G.sw === -1 ? 'sens inverse' : 'sens direct'}</span></div>
        <div class="row"><button id="bDelGate" class="bad">Supprimer la barrière</button></div>`;
    }
    if (secOf(sel.t)) return secOf(sel.t).selHTML(X);
    if (sel.t === 'qe') { const Q = qe(); return `<div><b>Entrée de la file</b> ${qeEd() ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">calcul auto</span>'}</div><div class="note">${qeTxt(Q)} Glisser la poignée (rond bleu) ou saisir les valeurs dans la section « Entrée de la file ».</div>`; }
    if (sel.t === 'area') {
      const Ps = areaPts(), v = sel.v != null && sel.v < Ps.length ? sel.v : null;
      return `<div><b>Zone d'attente du quai</b> ${areaEd() ? '<span class="tag t-ovr">éditée</span>' : '<span class="tag t-est">calcul auto</span>'}</div><div class="note">${Ps.length} sommets. Glisser un sommet (carré) pour le déplacer, un rond (milieu d'un bord) pour ajouter un sommet, l'intérieur pour tout déplacer. Un sommet se colle (aimant) au point de fin de file (losange vert plein, cercle) ou aux bords de l'allée au bout de la file (losanges creux) ; maintenir <b>Alt</b> pour le poser librement.</div>
        <div class="row">${v != null ? `<button id="bDelVtx" class="bad" ${Ps.length > 3 ? '' : 'disabled'}>Supprimer le sommet</button>` : ''}<button id="bAreaAuto" ${areaEd() ? '' : 'disabled'}>Revenir au calcul auto</button></div>`;
    }
    const r = rooms()[0]; if (!r) return '<span class="note">Aucune salle.</span>'; const rp = (() => { try { return E('roomPos()'); } catch (e) { return null; } })();
    return `<div><b>Salle de contrôle</b> ${migrated() ? '' : (E('OSM_ROOM') ? '<span class="tag">OSM (bâtiment Salle de contrôle)</span>' : '<span class="tag t-est">SITE.booth (repli)</span>')}</div>
      <p class="note">Glisser la salle pour la déplacer, un coin pour la redimensionner, le rond pour la tourner (la vitre, côté du rond, est tournée vers la voie). Gyrophare (carré orange) et étiquette (croix) : glisser pour les déplacer ; le gyrophare reste au plus à 0,5 m de la salle (ESTIMÉ, limite du moteur).</p>
      <div class="row">${rp && (rp.game.beacon || rp.game.label) ? '<button id="bRoomPos">Origine (gyrophare et étiquette)</button>' : ''}<button id="bDelRoom2" class="bad">Supprimer la salle</button></div>`;
  }
  function panelLite() { $('selBox').innerHTML = selHTML(); modalSync(); bindSel(); if (sel && secOf(sel.t) && secOf(sel.t).selBind) secOf(sel.t).selBind(X); for (const d of SECS) if (d.panelLite) d.panelLite(X); status(); }
  /* Fenêtre modale commune (osmrides#69) : tout clic sur un objet de la carte (barrière, salle de contrôle, zone d'attente, rails mobiles, sections des couches) ouvre
     la même fenêtre centrée, qui ne contient que des actions (WYSIWYG : aucune valeur à saisir ; on règle en glissant sur la carte). Échap, « Fermer » ou un clic
     hors de la fenêtre la ferment ; la sélection reste (poignées sur la carte). Contenu : selHTML() (#selBox), boutons liés par bindSel() et selBind(X) des sections. */
  let mOpen = false, mRet = null;
  function modalSync() { const m = $('mSel'); if (!sel) mOpen = false; m.hidden = !mOpen; if (mOpen) { const b = $('selBox').querySelector('b'); $('mSelT').textContent = b ? b.textContent : 'Sélection'; mPlace(); } }
  function openSel() { if (!sel) return; if (!mOpen) mRet = document.activeElement; mOpen = true; panelLite(); const f = $('selBox').querySelector('button:not(:disabled),input,select') || $('mSelX'); try { f.focus(); } catch (e) { } }
  function closeSel() { if (!mOpen) return; mOpen = false; $('mSel').hidden = true; try { if (mRet && mRet.focus && mRet !== document.body) mRet.focus(); } catch (e) { } mRet = null; }
  $('mSelX').onclick = closeSel;
  // Fenêtre flottante (propriétaire 04/12 : « pouvoir déplacer les modales ») : glissée par sa barre de titre (souris et tactile, pointeurs), gardée dans la fenêtre du navigateur,
  // dernière position gardée tant que la page reste ouverte (aucun stockage) ; double-clic sur la barre = recentrée. Hors de la fenêtre, la carte reste cliquable (elle ne ferme plus).
  let mPos = null;
  function mPlace() { const m = $('mSel'), b = m.querySelector('.box'); if (m.hidden || !b) return; const w = b.offsetWidth, h = b.offsetHeight, p = mPos || { x: (innerWidth - w) / 2, y: (innerHeight - h) / 2 };
    b.style.left = clamp(p.x, 0, Math.max(0, innerWidth - w)) + 'px'; b.style.top = clamp(p.y, 0, Math.max(0, innerHeight - h)) + 'px'; }
  { const hd = $('mSel').querySelector('.hd'); let mg = null;
    hd.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('button')) return; const r = $('mSel').querySelector('.box').getBoundingClientRect(); mg = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; try { hd.setPointerCapture(e.pointerId); } catch (x) { } hd.classList.add('drag'); e.preventDefault(); });
    hd.addEventListener('pointermove', e => { if (!mg || e.pointerId !== mg.id) return; mPos = { x: e.clientX - mg.dx, y: e.clientY - mg.dy }; mPlace(); const b = $('mSel').querySelector('.box'); mPos = { x: parseFloat(b.style.left), y: parseFloat(b.style.top) }; });
    const fin = e => { if (!mg || e.pointerId !== mg.id) return; mg = null; hd.classList.remove('drag'); };
    hd.addEventListener('pointerup', fin); hd.addEventListener('pointercancel', fin);
    hd.addEventListener('dblclick', e => { if (e.target.closest('button')) return; mPos = null; mPlace(); }); }
  window.addEventListener('resize', mPlace);
  document.addEventListener('keydown', e => { if (!mOpen) return; if (e.key === 'Escape') { e.preventDefault(); closeSel(); return; }
    if (e.key === 'Tab') { const F = [...$('mSel').querySelectorAll('button:not(:disabled),input,select')]; if (!F.length) return; const a = F[0], z = F[F.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } else if (!$('mSel').contains(document.activeElement)) { e.preventDefault(); a.focus(); } } });
  const fr1 = v => (+v).toFixed(1).replace('.', ','), qeTxt = Q => `Prolongement de ${fr1(Q.len)} m depuis le début du chemin de file OSM, orienté à ${fr1(Q.ang)}° (0 = est, 90 = sud)${Q.game && Q.clamped ? ` ; ${fr1(Q.want)} m demandés, ramenés au bord de la surface praticable (zone piétonne, chemin)` : ''}. Calcul : ${fr1(Q.calc.len)} m à ${fr1(Q.calc.ang)}°.`;
  function bindSel() {
    const go = $('gOpen'); if (go) go.onchange = () => { const o = ovrOf(gates().find(x => x.key === sel.key).g); if (go.checked) o.open = true; else delete o.open; applied(); };
    const gs = $('gSw'); if (gs) gs.onclick = () => { const g = gates().find(x => x.key === sel.key), o = ovrOf(g.g); if (g.g.sw === -1) delete o.sw; else o.sw = -1; applied(); };
    const dr = $('bDelRoom2'); if (dr) dr.onclick = deleteRoom;
    const brp = $('bRoomPos'); if (brp) brp.onclick = () => { const r = GM().controlRooms[0]; delete r.beacon; delete r.label; panel(); };
    const bd = $('bDelGate'); if (bd) bd.onclick = () => deleteGate(sel.key);
    const bv = $('bDelVtx'); if (bv) bv.onclick = () => delVertex(sel.v);
    const ba = $('bAreaAuto'); if (ba) ba.onclick = revertArea;
  }
  function panel() {
    if (!ready) return;
    $('secMig').hidden = migrated() || !(E('!!B0') || E('!!defRoom()'));
    $('lookBox').innerHTML = lookHTML(); bindLook();
    panelLite();
    const R = migrated() ? GM().controlRooms : null;
    $('roomBox').innerHTML = !R ? (E('!!defRoom()') ? '<p class="note">Salle actuelle : OSM (<code>OSM.ctl</code>) ou <code>SITE.booth</code> (repli). La première modification la reprend dans <code>game.js</code>.</p><div class="row"><button id="bSelRoom">Sélectionner</button><button id="bDelRoom" class="bad">Supprimer</button></div>' : '<p class="note">Aucune salle.</p><div class="row"><button id="bNewRoom" class="go">Créer la salle de contrôle</button></div>')
      : R.length ? `<p class="note">Salle « ${esc(R[0].id)} » : ${R[0].w} x ${R[0].d} m. Une seule salle par attraction (pupitre).</p><div class="row"><button id="bSelRoom">Sélectionner</button><button id="bDelRoom" class="bad">Supprimer</button></div>`
        : '<p class="note">Aucune salle (ni pupitre dessiné, ni gyrophare).</p><div class="row"><button id="bNewRoom" class="go">Créer la salle de contrôle</button></div>';
    if ($('bNewRoom')) $('bNewRoom').onclick = createRoom;
    if ($('bDelRoom')) $('bDelRoom').onclick = deleteRoom;
    $('areaBox').innerHTML = `<p class="note">${areaEd() ? `Zone éditée (<code>game.js</code>) : ${GM().boardAreas[0].pts.length} sommets. Les visiteurs y attendent derrière les portillons.` : 'Zone calculée (travées et couloir d\'attente, en tirets). La première modification la reprend dans <code>game.js</code>.'} Trait vert : fin de la file (losange plein = point où les visiteurs entrent dans la zone) ; un sommet glissé s'y colle (Alt : sans aimant). La zone se remplit : places des portillons, puis réserve dans tout le polygone.</p><div class="row"><button id="bSelArea">Sélectionner</button><button id="bAreaAuto2" ${areaEd() ? '' : 'disabled'}>Revenir au calcul auto</button></div>`;
    for (const d of SECS) if (d.panel) d.panel(X); // sections des couches (Attraction, travées dans la zone d'attente…)
    { const Q = qe(), G = GM().queueEntry; $('qeBox').innerHTML = `<p class="note">Prolongement de la file depuis le début du chemin de file OSM vers la zone piétonne ou l'accès : les visiteurs arrivent par là. Poignée : rond bleu sur la carte (trait plein = réglé, tirets = calcul). Le jeu se recharge à chaque réglage ; les barrières posées à la main ne bougent pas.</p>
      <div class="grid"><span>Longueur (m)</span><span><input id="qeLen" type="number" step="0.1" min="0" max="${Q.max}" value="${(+(G ? G.len : Q.len)).toFixed(1)}"></span><span>Orientation (°)</span><span><input id="qeAng" type="number" step="1" min="-180" max="180" value="${(+(G ? G.ang : Q.ang)).toFixed(1)}"></span></div>
      <p class="note" id="qeInfo">${qeTxt(Q)}</p><div class="row"><button id="bSelQe">Sélectionner</button><button id="bQeAuto" ${qeEd() ? '' : 'disabled'}>Revenir au calcul auto</button></div>`;
      const qch = () => { const l = +$('qeLen').value, a = +$('qeAng').value; if (isFinite(l) && isFinite(a) && l >= 0) setQe(l, a, true); };
      $('qeLen').onchange = qch; $('qeAng').onchange = qch; $('bQeAuto').onclick = revertQe;
      $('bSelQe').onclick = () => { sel = { t: 'qe' }; const Q2 = qe(); focus((Q2.o[0] + Q2.end[0]) / 2, (Q2.o[1] + Q2.end[1]) / 2); panel(); }; }
    $('bSelArea').onclick = () => { sel = { t: 'area' }; const Q = areaPts(); focus(Q.reduce((a, q) => a + q[0], 0) / Q.length, Q.reduce((a, q) => a + q[1], 0) / Q.length); panel(); };
    $('bAreaAuto2').onclick = revertArea;
    if ($('bSelRoom')) $('bSelRoom').onclick = () => { sel = { t: 'room' }; const r = rooms()[0]; focus(r.x, r.z); panel(); };
    const L = gates();
    $('gList').innerHTML = L.length ? L.map(g => `<div class="it${sel && sel.t === 'gate' && sel.key === g.key ? ' sel' : ''}" data-key="${esc(g.key)}"><span class="tag ${g.g.open0 ? 't-entry">ouverte' : 't-fork">fermée'}</span><span class="k" title="${esc(g.from || g.key)}">Barrière ${esc(g.key)}</span>${g.from ? '<span class="tag t-est">reprise</span>' : ''}</div>`).join('') : '<p class="note">Aucune barrière.</p>';
    for (const el of $('gList').querySelectorAll('.it')) el.onclick = () => { sel = { t: 'gate', key: el.dataset.key }; const g = gates().find(x => x.key === sel.key); focus(g.g.h[0], g.g.h[1]); panel(); openSel(); };
    $('bAddGate').textContent = adding ? 'Cliquer l\'allée sur la carte… (annuler)' : 'Ajouter une barrière';
    $('bAddGate').onclick = () => { adding = !adding; panel(); };
    $('orph').innerHTML = '';
    status();
  }
  function focus(x, z) { E('cam.g=null;cam.follow=-1;cam.key="";0'); const c = E('cam'); c.x = x; c.z = z; if (c.s < 8) c.s = 12; }
  function status() {
    const d = draft(), v = S.validate(d, vctx()), t = S.text(d), dirty = orig.exists ? t !== orig.text : Object.keys(d).length > 0;
    $('dirty').textContent = dirty ? 'modifications non enregistrées' : 'aucune modification'; $('dirty').classList.toggle('on', dirty);
    $('valBox').innerHTML = (v.errors.length ? '<div class="err">' + v.errors.map(esc).join('<br>') + '</div>' : '<div>Validation : correcte.</div>') + (v.warnings.length ? '<div class="warn">' + v.warnings.map(esc).join('<br>') + '</div>' : '')
      + `<div>${gates().length} barrière(s) de file ; salle : ${Array.isArray(d.controlRooms) ? d.controlRooms.length : 'OSM ou SITE.booth (repli)'} ; zone d'attente : ${d.boardAreas && d.boardAreas.length ? 'éditée (' + d.boardAreas[0].pts.length + ' sommets)' : 'calcul auto'} ; travées : ${d.board ? d.board.depth + ' m' : 'calcul auto'} ; entrée de la file : ${d.queueEntry ? d.queueEntry.len + ' m à ' + d.queueEntry.ang + '°' : 'calcul auto'}.</div>`;
    window.ED.dirty = dirty;
  }

  // ── envoi vers OSM (issue #46, D12) : écarts GAME ↔ OSM.attrs (S.osmDiff), cases à cocher, changeset commenté ; l'envoi lui-même est fait par le serveur (OAuth2 PKCE, editor/server.js) ──
  const PLATS = '(()=>{const a=BAYS[NCARS-1],b=BAYS[0],P=Object.assign({load:7.9,exit:0,back:1.5,front:1.6},SITE.plat),bk=P.back+CAR/2;const q=(l0,l1)=>[[a.x-a.tx*bk+a.rx*l0,a.z-a.tz*bk+a.rz*l0],[b.x+b.tx*P.front+b.rx*l0,b.z+b.tz*P.front+b.rz*l0],[b.x+b.tx*P.front+b.rx*l1,b.z+b.tz*P.front+b.rz*l1],[a.x-a.tx*bk+a.rx*l1,a.z-a.tz*bk+a.rz*l1]].map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]);return P.exit?[q(PEDGE,P.load),q(-PEDGE,-P.exit)]:[q(PEDGE,P.load)];})()';
  let osmItems = [];
  async function showOsm() {
    if (!ready) return;
    $('oSite').textContent = site; $('modalOsm').classList.add('on'); $('oSend').disabled = true; $('oLogin').hidden = true;
    const st = await api('/api/osm/status'), attrs = E('OSM.attrs') || [];
    osmItems = S.osmDiff(draft(), attrs, { plats: E(PLATS) });
    $('oCom').value = $('oCom').value || `Apparence de la file et du quai (${site}) : surface, couleur, matériau, toit`;
    const who = st.user ? ' (connecté : ' + esc(st.user) + ')' : '';
    if (!st.configured) $('oMsg').innerHTML = '<span class="err">Envoi non configuré : créer editor/osm.local.json (identifiant client OAuth2, voir editor/README.md).</span>';
    else $('oMsg').innerHTML = 'Serveur OSM : <code>' + esc(st.api) + '</code>' + (st.loggedIn ? ' — connecté' + who : ' — <span class="warn">non connecté</span>') + '. Un changeset sera ouvert, les écarts cochés envoyés, puis il sera fermé. Rien n\'est envoyé sans ce bouton.';
    $('oLogin').hidden = !st.configured || st.loggedIn;
    $('oList').innerHTML = osmItems.length ? osmItems.map((it, i) => `<label><input type="checkbox" data-oi="${i}" ${it.type === 'create' ? '' : 'checked'}> <b>${it.type === 'create' ? 'créer' : 'modifier'}</b> ${esc(it.role)} ${it.type === 'create' ? '' : '<code>' + esc(it.id) + ' v' + it.v + '</code>'} — ${esc(it.key)} : <code>${esc(it.from || '(absent)')}</code> → <code>${esc(it.to)}</code>${it.type === 'create' ? ' <span class="note">(décoché par défaut)</span>' : ''}</label>`).join('')
      : '<p class="note">Aucun écart avec OSM : tous les réglages concernés sont ceux d\'OSM (ou sans équivalent).</p>';
    const upd = () => { $('oSend').disabled = !(st.configured && st.loggedIn && $('oList').querySelector('input:checked')); };
    for (const c of $('oList').querySelectorAll('input')) c.onchange = upd; upd();
  }
  async function sendOsm() {
    const items = [...$('oList').querySelectorAll('input:checked')].map(c => osmItems[+c.dataset.oi]);
    $('oSend').disabled = true; $('oMsg').textContent = 'Envoi…';
    const r = await api('/api/osm/send/' + site, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: $('oCom').value, items }) });
    window.ED.osmResult = r;
    if (r.ok) $('oMsg').innerHTML = `<span class="ok">Envoyé : changeset <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.changeset)}</a> (${r.modified.length} objet(s) modifié(s), ${r.created.length} créé(s)).</span> Relancer l'import (<code>tools/make_site.py</code>) pour relire les nouvelles versions : les écarts ci-dessus ne disparaissent qu'après.`;
    else $('oMsg').innerHTML = '<span class="err">Refusé : ' + esc((r.errors || [r.error]).join(' ; ')) + '</span>' + (r.conflicts ? '<br>' + r.conflicts.map(c => esc(c.id + ' : version importée ' + c.have + ', version actuelle ' + c.now)).join('<br>') + '<br>Relancer l\'import avant de renvoyer.' : '');
  }
  $('eClose').onclick = () => $('modalErr').classList.remove('on'); $('bOsm').onclick = showOsm; $('oClose').onclick = () => $('modalOsm').classList.remove('on'); $('oSend').onclick = sendOsm;
  $('oLogin').onclick = () => { window.open('/osm/login', 'osmlogin', 'width=720,height=820'); };
  window.addEventListener('message', e => { if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(e.origin) && e.data === 'osm-login' && $('modalOsm').classList.contains('on')) showOsm(); });

  // ── réimport depuis OSM (docs/ref/import-osm.md) : le NAVIGATEUR télécharge (le serveur local peut être sans DNS), le serveur calcule l'aperçu par catégorie ; rien n'est écrit sans « Écrire » ──
  let imp = null;
  const impCats = () => [...$('iCats').querySelectorAll('input:checked')].map(c => c.value), post = (u, b) => api(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  async function showImp() {
    if (!site) return; $('iSite').textContent = site; $('modalImp').classList.add('on'); $('iWrite').disabled = true; $('iList').innerHTML = ''; $('iCats').innerHTML = ''; imp = null;
    const r = await api('/api/import/' + site + '/plan');
    if (r.error) { $('iMsg').innerHTML = '<span class="err">' + esc(r.error) + '</span>'; $('iGet').disabled = true; return; }
    imp = Object.assign({ token: null }, r);
    $('iCats').innerHTML = '<b>Catégories à reprendre d\'OSM</b> (les autres restent telles quelles dans le fichier)' + r.cats.map(([c, l]) => `<label><input type="checkbox" value="${c}" checked> ${esc(l)}</label>`).join('');
    for (const c of $('iCats').querySelectorAll('input')) c.onchange = () => { if (imp && imp.token) preview(); };
    $('iMsg').innerHTML = `Serveur OSM : <code>${esc(r.api)}</code> ; zone de la fiche d'import : ${r.plan.urls.length} tuile(s). Le navigateur télécharge, l'éditeur montre les écarts avec <code>${esc(r.file)}</code> ; rien n'est écrit avant « Écrire ».`;
    $('iGet').disabled = false;
  }
  async function download() {
    if (!imp) return; $('iGet').disabled = true; $('iWrite').disabled = true;
    const get = async u => { const x = await fetch(imp.api + u, { cache: 'no-store' }); if (!x.ok) throw new Error(u + ' : ' + x.status); return x.json(); };
    try {
      const parts = []; let k = 0;
      for (const u of imp.plan.urls) { $('iMsg').textContent = 'Téléchargement de la zone ' + (++k) + '/' + imp.plan.urls.length + '…'; parts.push(await get(u)); }
      const ex = ImportOSM.needed(ImportOSM.mergeElements(parts), imp.spec); k = 0;
      for (const u of ex) { $('iMsg').textContent = 'Objets complets ' + (++k) + '/' + ex.length + '…'; try { parts.push(await get(u)); } catch (e) { } } // objet supprimé (404, 410) : signalé ensuite par l'import
      $('iMsg').textContent = 'Calcul de l\'aperçu…';
      await preview(ImportOSM.mergeElements(parts));
    } catch (e) { $('iMsg').innerHTML = '<span class="err">Téléchargement impossible : ' + esc(e.message) + '</span>'; }
    $('iGet').disabled = false;
  }
  const impCounts = (a, b) => Object.keys(b).filter(k => b[k] || (a && a[k])).map(k => k + ' ' + (a && a[k] != null ? (a[k] === b[k] ? b[k] : a[k] + ' → ' + b[k]) : b[k])).join(', ');
  const impList = sm => Object.values(sm).filter(s => s.changes.length).map(s => `<details><summary>${esc(s.label)} : ${s.changes.length} écart(s)</summary><div>${s.changes.map(c => `<div class="${c[0] === '+' ? 'a' : c[0] === '-' ? 'r' : 'c'}">${esc(c)}</div>`).join('')}</div></details>`).join('');
  async function preview(els) {
    $('iWrite').disabled = true;
    const r = await post('/api/import/' + site + '/preview', els ? { elements: els, cats: impCats() } : { token: imp.token, cats: impCats() });
    window.ED.importView = r;
    if (r.error) { $('iMsg').innerHTML = '<span class="err">' + esc(r.error) + '</span>' + (r.warnings ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : ''); return; }
    imp.token = r.token;
    $('iMsg').innerHTML = (r.same ? 'Aucun écart avec <code>' + esc(r.file) + '</code> pour les catégories cochées.' : 'Écarts avec <code>' + esc(r.file) + '</code> pour les catégories cochées (+ ajouté, - retiré, ~ modifié). Rien n\'est écrit avant « Écrire ».')
      + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '') + '<br>Objets : ' + esc(impCounts(r.before, r.counts));
    $('iList').innerHTML = impList(r.summary);
    $('iWrite').disabled = r.same;
  }
  async function writeImp() {
    $('iWrite').disabled = true;
    const r = await post('/api/import/' + site + '/write', { token: imp.token, cats: impCats() });
    window.ED.importWritten = r;
    if (!r.written) { $('iMsg').innerHTML = '<span class="err">' + esc(r.error || 'rien à écrire') + '</span>'; return; }
    $('iMsg').innerHTML = 'Écrit : <code>' + esc(r.written) + '</code>. Rien n\'est envoyé à Git : relire, puis committer soi-même. Vérification : rechargement du jeu…'; $('iList').innerHTML = '';
    window.ED.importCheck = null; reloadPreview(); const t0 = Date.now(); // le moteur relit le fichier écrit
    const chk = () => { if (!window.ED.ready) { if (Date.now() - t0 < 30000) return setTimeout(chk, 200); window.ED.importCheck = { ok: false }; $('iMsg').innerHTML += ' <span class="err">le jeu ne s\'est pas chargé avec ces données.</span>'; return; }
      const c = { ok: true, cps: E('OSM.cps.length'), feats: E('OSM.feats.length') }; window.ED.importCheck = c;
      $('iMsg').innerHTML += ` <span class="ok">le jeu se charge (${c.cps} points de voie, ${c.feats} objets du décor).</span>` + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : ''); };
    setTimeout(chk, 300);
  }
  $('bImp').onclick = showImp; $('iClose').onclick = () => $('modalImp').classList.remove('on'); $('iGet').onclick = download; $('iWrite').onclick = writeImp;

  // ── fiche d'import déduite de la relation type=site (osmrides#54, docs/ref/import-osm.md) : le navigateur télécharge la relation puis la zone (mêmes aperçu et liste que le réimport), l'éditeur pose les questions restantes sous forme de choix, enregistre tools/specs/<el>.json sur demande ──
  let fi = null; // { api, file, cur (fiche actuelle), rel, els, pickLL, token }
  const fOpt = (v, l) => `<option value="${v}">${esc(l)}</option>`, fGet = async u => { const x = await fetch(fi.api + u, { cache: 'no-store' }); if (!x.ok) throw new Error(u + ' : ' + x.status); return x.json(); };
  async function showFiche() {
    if (!site) return; $('fSite').textContent = site; $('modalFiche').classList.add('on'); for (const k of ['fWrite', 'fGet']) $(k).disabled = true; $('fList').innerHTML = ''; $('fRels').innerHTML = ''; $('fQ').hidden = true; $('fConf').checked = false; $('fId').value = ''; fi = null;
    const r = await api('/api/import/' + site + '/fiche-contexte'); if (r.error) { $('fMsg').innerHTML = '<span class="err">' + esc(r.error) + '</span>'; return; }
    fi = { api: r.api, file: r.file, cur: r.current, rel: null, els: null, pickLL: null, token: null };
    $('fFind').disabled = !(fi.cur && fi.cur.origin);
    $('fMsg').innerHTML = `Serveur OSM : <code>${esc(r.api)}</code>. Choisir la relation <code>type=site</code> de l'attraction${fi.cur && fi.cur.origin ? ' (liste des relations de la zone visible, ou son identifiant OSM)' : ' (son identifiant OSM : pas de fiche actuelle, donc pas de zone visible à explorer)'}, puis « Télécharger et déduire » ; rien n'est écrit avant « Enregistrer la fiche » (<code>${esc(r.file)}</code>).`;
  }
  async function findRels() { // relations type=site de la zone visible de la carte (origine = celle de la fiche actuelle) ; zone limitée à 0,01 degré (limite de l'API /map)
    try {
      const c = E('cam'), v = E("document.getElementById('view').getBoundingClientRect()"), [lat0, lon0] = fi.cur.origin, kx = 111320 * Math.cos(lat0 * Math.PI / 180), hx = Math.min(v.width / 2 / c.s, .005 * kx), hz = Math.min(v.height / 2 / c.s, .005 * 111320);
      const bb = [lon0 + (c.x - hx) / kx, lat0 - (c.z + hz) / 111320, lon0 + (c.x + hx) / kx, lat0 - (c.z - hz) / 111320].map(q => Math.round(q * 1e7) / 1e7); $('fMsg').textContent = 'Recherche dans la zone visible…';
      const L = ImportOSM.siteRelations(await fGet('/api/0.6/map.json?bbox=' + bb.join(','))).sort((a, b) => b.coaster - a.coaster);
      $('fRels').innerHTML = L.length ? L.map(r => `<label><input type="radio" name="fRel" value="${esc(r.id)}"> r${esc(r.id)} « ${esc(r.name || '?')} »${r.coaster ? '' : ' (aucun tronçon de montagnes russes dans la zone)'}</label>`).join('') : '<span class="warn">Aucune relation type=site dans la zone visible : déplacer la carte, ou donner l\'identifiant.</span>';
      for (const i of $('fRels').querySelectorAll('input')) i.onchange = () => { $('fId').value = i.value; $('fGet').disabled = false; };
      $('fMsg').textContent = L.length + ' relation(s) type=site dans la zone visible.';
    } catch (e) { $('fMsg').innerHTML = '<span class="err">Recherche impossible : ' + esc(e.message) + '</span>'; }
  }
  async function getFiche() { // relation complète, puis zone autour du circuit déduit ; ensuite les questions
    const rel = $('fId').value.replace(/\D/g, ''); if (!rel) return; $('fGet').disabled = true; $('fWrite').disabled = true; $('fList').innerHTML = '';
    try {
      $('fMsg').textContent = 'Téléchargement de la relation r' + rel + '…'; const parts = [await fGet('/api/0.6/relation/' + rel + '/full.json')];
      const D0 = ImportOSM.deduceSpec(ImportOSM.mergeElements(parts), { rel }), pl = ImportOSM.plan(D0.spec); let k = 0;
      for (const u of pl.urls) { $('fMsg').textContent = 'Téléchargement de la zone ' + (++k) + '/' + pl.urls.length + '…'; parts.push(await fGet(u)); }
      fi.rel = rel; fi.els = ImportOSM.mergeElements(parts); fi.pickLL = null; fi.token = null; fi.ans = {};
      $('fOrig').innerHTML = fOpt('auto', 'Centre du circuit (proposé)') + (fi.cur && fi.cur.origin ? fOpt('fiche', 'Origine de la fiche actuelle') : ''); $('fPick').hidden = !(fi.cur && fi.cur.origin);
      $('fProf').innerHTML = fOpt('osm', D0.spec.profile && D0.spec.profile.length > 1 ? 'Profil lu dans OSM (« ele » des nœuds, proposé)' : 'Plat, niveau 0 (proposé)') + (fi.cur && fi.cur.profile ? fOpt('fiche', 'Profil de la fiche actuelle') : ''); $('fConf').checked = false; $('fQ').hidden = false;
      await ficheView();
    } catch (e) { $('fMsg').innerHTML = '<span class="err">' + esc(e.message) + '</span>'; }
    $('fGet').disabled = false;
  }
  async function ficheView() { // fiche déduite avec les réponses, aperçu avant / après avec lieux/<…>.data.js (même rendu que le réimport)
    $('fWrite').disabled = true; const o = $('fOrig').value, p = $('fProf').value;
    let D; try { D = ImportOSM.deduceSpec(fi.els, { rel: fi.rel, origin: o === 'fiche' ? fi.cur.origin : o === 'carte' ? fi.pickLL : undefined }); } catch (e) { $('fMsg').innerHTML = '<span class="err">' + esc(e.message) + '</span>'; return; }
    // questions de la déduction (files, garage) : une liste de choix chacune, le premier choix est celui de la fiche proposée
    const Qs = D.questions || []; let sp = D.spec; for (const q of Qs) { const n = fi.ans[q.id] || 0; if (n > 0) sp = ImportOSM.withAnswers(sp, q.choices[n].answers); }
    $('fQs').innerHTML = Qs.map(q => `<div class="fld"><span>${esc(q.text)}</span><select data-q="${esc(q.id)}">${q.choices.map((c, i) => `<option value="${i}"${(fi.ans[q.id] || 0) === i ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></div>`).join('');
    for (const x of $('fQs').querySelectorAll('select')) x.onchange = () => { fi.ans[x.dataset.q] = +x.value; $('fConf').checked = false; ficheView(); };
    const spec = ImportOSM.withAnswers(sp, p === 'fiche' ? { level: fi.cur.level, flat: fi.cur.flat, profile: fi.cur.profile } : null); fi.spec = spec;
    const r = await post('/api/import/' + site + '/fiche-apercu', { elements: fi.els, spec }); window.ED.ficheView = { spec, notes: D.notes, todo: D.todo, view: r };
    if (r.error) { $('fMsg').innerHTML = '<span class="err">' + esc(r.error) + '</span>' + (r.warnings ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : ''); return; }
    fi.token = r.token;
    $('fMsg').innerHTML = D.notes.map(esc).join('<br>') + '<br><span class="warn">' + D.todo.concat(D.warnings || []).map(esc).join('<br>') + '</span><br>Aperçu des écarts avec <code>' + esc(r.file) + '</code> (+ ajouté, - retiré, ~ modifié) : ' + (r.same ? 'aucun écart.' : 'voir ci-dessous.') + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '') + '<br>Objets : ' + esc(impCounts(r.before, r.counts));
    $('fList').innerHTML = impList(r.summary); ficheCanWrite();
  }
  const ficheCanWrite = () => { $('fWrite').disabled = !(fi && fi.token && $('fConf').checked); };
  async function writeFiche() {
    $('fWrite').disabled = true; const r = await post('/api/import/' + site + '/fiche-ecrire', { token: fi.token }); window.ED.ficheWritten = r;
    $('fMsg').innerHTML = r.written ? 'Écrit : <code>' + esc(r.written) + '</code>. Rien n\'est envoyé à Git : relire, puis committer soi-même. « Réimporter depuis OSM » écrit ensuite les données de l\'attraction.' : '<span class="err">' + esc(r.error || 'rien à écrire') + '</span>';
  }
  function pickOrigin() { // origine pointée sur la carte (repère de la fiche actuelle)
    $('modalFiche').classList.remove('on');
    X.pick(([x, z]) => { const [lat0, lon0] = fi.cur.origin; fi.pickLL = [Math.round((lat0 - z / 111320) * 1e6) / 1e6, Math.round((lon0 + x / (111320 * Math.cos(lat0 * Math.PI / 180))) * 1e6) / 1e6];
      if (!$('fOrig').querySelector('[value=carte]')) $('fOrig').insertAdjacentHTML('beforeend', fOpt('carte', 'Point pointé sur la carte')); $('fOrig').value = 'carte'; $('modalFiche').classList.add('on'); ficheView(); });
  }
  $('bFiche').onclick = showFiche; $('fClose').onclick = () => $('modalFiche').classList.remove('on'); $('fFind').onclick = findRels; $('fGet').onclick = getFiche; $('fWrite').onclick = writeFiche; $('fPick').onclick = pickOrigin;
  $('fId').oninput = () => { $('fGet').disabled = !$('fId').value.replace(/\D/g, ''); };
  $('fOrig').onchange = $('fProf').onchange = () => { $('fConf').checked = false; ficheView(); }; $('fConf').onchange = ficheCanWrite;

  // ── diff et sauvegarde ──
  const summary = g => `${Object.keys((g && g.barriers) || {}).length} barrière(s) · salle : ${g && Array.isArray(g.controlRooms) ? (g.controlRooms.length ? g.controlRooms.map(r => `${r.id} (${r.x}, ${r.z}), ${r.angle}°, ${r.w} x ${r.d} m`).join('') : 'aucune') : 'OSM ou SITE.booth (repli)'} · zone d'attente : ${g && g.boardAreas && g.boardAreas.length ? g.boardAreas.map(a => a.id + ', ' + a.pts.length + ' sommets').join('') : 'calcul auto'} · travées : ${g && g.board ? g.board.depth + ' m' : 'calcul auto'} · entrée de la file : ${g && g.queueEntry ? g.queueEntry.len + ' m à ' + g.queueEntry.ang + '°' : 'calcul auto'} · attraction (SITE) : ${g && g.site ? Object.keys(g.site).join(', ') : 'valeurs d\'origine'}`;
  async function showDiff() {
    if (!ready) return;
    const g = draft(), r = await api('/api/diff/' + site, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: g, ctx: vctx() }) });
    $('mFile').textContent = 'lieux/' + site + '.game.js'; $('modal').classList.add('on');
    $('mBefore').innerHTML = '<b>Avant</b><br>' + (orig.exists ? esc(summary(orig.game)) : 'fichier absent');
    $('mAfter').innerHTML = '<b>Après</b><br>' + esc(summary(g));
    if (!r.ok) { $('mMsg').innerHTML = '<span class="err">Refusé :<br>' + r.errors.map(esc).join('<br>') + '</span>'; $('diff').textContent = ''; $('bSave').disabled = true; return; }
    $('mMsg').innerHTML = (r.same ? 'Aucune différence avec le fichier.' : 'Lignes retirées en rouge, ajoutées en vert.') + (r.warnings.length ? '<br><span class="warn">' + r.warnings.map(esc).join('<br>') + '</span>' : '');
    $('diff').innerHTML = r.diff.map(l => `<div class="${l.t === '+' ? 'a' : l.t === '-' ? 'r' : 'c'}">${l.t} ${esc(l.s)}</div>`).join('');
    $('bSave').disabled = r.same;
  }
  async function save() {
    const r = await api('/api/game/' + site, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: draft(), ctx: vctx() }) });
    if (!r.written) { $('mMsg').innerHTML = '<span class="err">Échec : ' + esc((r.errors || [r.error]).join(' ; ')) + '</span>'; return; }
    orig = r; $('mMsg').textContent = 'Enregistré : ' + r.written + '. Rien n\'est envoyé à Git : relire, puis committer soi-même.'; $('bSave').disabled = true;
    $('file').textContent = r.written + ' : présent'; window.ED.saved = (window.ED.saved || 0) + 1; status();
  }
  $('bDiff').onclick = showDiff; $('bSave').onclick = save; $('bCancel').onclick = () => $('modal').classList.remove('on');
  $('bReload').onclick = () => { if (!window.ED.dirty || confirm('Abandonner les modifications ?')) open(site); };
  $('bMig').onclick = () => { migrate(); sel = { t: 'room' }; panel(); };
  $('site').onchange = () => { if (window.ED.dirty && !confirm('Abandonner les modifications ?')) { $('site').value = site; return; } open($('site').value); };

  // ── GAME.site (D9) : aides communes aux sections des couches (noyau, types). Valeur égale à celle de SITE_BASE (origine) : surcharge retirée ; objets vides retirés ; aperçu rechargé ──
  const pth = (o, p) => p.reduce((a, k) => a == null ? undefined : a[k], o), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function prune(o) { for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { prune(v); if (!Object.keys(v).length) delete o[k]; } } }
  function siteChange(fn) { siteUndo = JSON.stringify(draft()); const M = GM(); if (!M.site) M.site = {}; fn(M.site); prune(M.site); if (!Object.keys(M.site).length) delete M.site; reloadPreview(); }
  function delSite(s, p) { let o = s; for (const k of p.slice(0, -1)) { o = o[k]; if (!o) return; } delete o[p[p.length - 1]]; }
  function setSite(p, v) { siteChange(s => { const base = pth(E('SITE_BASE'), p); if (v === '' || (base !== undefined && same(base, v))) return delSite(s, p); let o = s; for (const k of p.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; } o[p[p.length - 1]] = v; }); }
  let picking = null; // pose sur la carte : le prochain clic sur la carte appelle picking([x, z]) (postes de maintenance…)
  // Outils passés aux sections des couches : cadre du jeu, brouillon, panneau, rechargement, sélection
  const X = { E: s => E(s), GM: () => GM(), S, $, esc, clamp, R2, api, site: () => site, draft, panel, panelLite, reloadPreview, focus, pth, same, siteChange, setSite, delSite, prune: M => { if (M.site) { prune(M.site); if (!Object.keys(M.site).length) delete M.site; } }, pick: cb => { picking = cb; try { E('cv').style.cursor = 'crosshair'; } catch (e) { } }, getSel: () => sel, setSel: v => { sel = v; }, openSel: () => openSel(), closeSel: () => closeSel(), modalOn: () => mOpen, setUndo: v => { siteUndo = v; } };
  // Accès pour les tests (tools/editor-test.js) : rien de plus que ce que fait l'interface.
  window.ED = { ready: false, secs: () => SECS.map(d => d.id), isReady: () => ready, E: s => E(s), toScr: (x, z) => { const f = fr.getBoundingClientRect(), p = toScr(x, z); return [f.left + p[0], f.top + p[1]]; }, gates: () => gates(), rooms: () => rooms(), area: () => areaPts(), areaEd: () => areaEd(), viaEnd: () => viaEnd(), snapPx: SNAP_PX, qe: () => qe(), snapped: () => snapped, draft: () => draft(), site: () => site, sel: () => sel, adding: () => adding, refresh: () => panel(), modal: () => mOpen, openSel: () => openSel(), closeSel: () => closeSel() };
  // couches du moteur servies par editor/server.js (GET /api/couches) : schéma (sections de GAME) puis panneau, avant l'ouverture d'une attraction
  (async () => { let C = []; try { C = await api('/api/couches'); } catch (e) { }
    for (const c of C) for (const f of c.fichiers) await new Promise(ok => { const sc = document.createElement('script'); sc.src = '/engine/' + c.nom + '/' + f; sc.onload = sc.onerror = ok; document.head.appendChild(sc); });
    for (const d of SECS) if (d.titre) { const el = document.createElement('section'); el.id = d.id; el.innerHTML = '<h2>' + d.titre + '</h2><div id="' + d.box + '"></div>'; $('side').insertBefore(el, $(d.avant) || null); }
    for (const d of SECS) if (d.ed) Object.assign(window.ED, d.ed(X));
    loadSites(); })();
})();
