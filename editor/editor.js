'use strict';
/* Éditeur OSMrides — couche d'édition au-dessus du VRAI jeu (docs/ARCHITECTURE.md D4) : l'attraction est ouverte dans jeu.html (bac à sable, simulation figée) dans un
   cadre de même origine ; le moteur lit l'objet GAME (GM) que l'éditeur modifie en place, le rendu est donc celui du jeu. Barrières : GAME.barriers (surcharges par clé
   stable, D2) ; salle de contrôle : GAME.controlRooms (0 ou 1 salle, D3) ; zone d'attente du quai d'embarquement : GAME.boardAreas (un polygone, D7) ; profondeur des travées d'attente : GAME.board={depth} (D8). Écriture : seulement par le serveur (editor/server.js), après diff et validation. */
(function () {
  const S = window.T2ZSchema, $ = id => document.getElementById(id), fr = $('fr'), ov = $('ov'), oc = ov.getContext('2d');
  let lastEv = null, W = null, E = null, site = '', orig = { exists: false, text: '' }, sel = null, drag = null, ready = false, adding = null, snapped = null; // adding : nom du tronçon de la fourche où poser une barrière (clic du pivot)
  const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180, R2 = v => Math.round(v * 100) / 100, R1 = v => Math.round(v * 10) / 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Erreur serveur (HTTP 5xx) ou serveur injoignable : fenêtre modale commune (#modalErr) au lieu d'une exception « Failed to fetch » ; la réponse devient { error }.
  const errModal = m => { $('eMsg').textContent = m; $('modalErr').classList.add('on'); window.ED && (window.ED.lastError = m); return { error: m }; };
  const api = (u, o) => fetch(u, Object.assign({ cache: 'no-store' }, o)).then(async r => { let j = null; try { j = await r.json(); } catch (e) { } return r.status >= 500 ? errModal((j && j.error) || 'Erreur du serveur de l\'éditeur (HTTP ' + r.status + ').') : j; },
    () => errModal('Le serveur de l\'éditeur ne répond plus (arrêté ?). Relancer l\'éditeur (tools/editeur.sh ou docker compose up -d), puis recharger la page.'));
  const GM = () => E('GM');
  // Sections enfichables (docs/ARCHITECTURE.md D14) : engine/<couche>/editeur.js appelle T2ZEditeur.section({id, titre, avant, box, panel(X), panelLite(X), hit(p, tol, X), hitBas(p, tol, X) (après tout le reste),
  // drag(p, X), draw(P, oc, X), selHTML(X), contexte(X), ed(X)}) ; une poignée renvoyée par hit est {t: id de la section, m}. X : outils de l'éditeur (plus bas).
  const SECS = [], secOf = t => SECS.find(d => d.id === t); window.T2ZEditeur = { section: d => SECS.push(d) };
  const vctx = () => Object.assign({}, ...SECS.map(d => d.contexte ? d.contexte(X) : {})); // contexte de validation (nombre de trains au plus…)
  // jeu.html du dépôt de jeu, avec le moteur de cette version de l'éditeur (moteur=local : engine/ servi par editor/server.js depuis la librairie)
  const jeuUrl = id => { const [t, l, e] = id.split('/'); return '/jeu.html?type=' + t + '&lieu=' + l + '&el=' + e + '&moteur=local&mode=sandbox&editeur=' + Date.now(); };

  // ── ouverture d'une attraction ──
  // Écran « Jeu » (editor/jeu.js, docs/ref/editeur-general.md) au-dessus de l'éditeur d'une attraction : ouvert sans ?site=, et par le bouton « Jeu » ; ?site=<type>/<lieu>/<el> ouvre l'attraction.
  async function loadSites() {
    const L = await api('/api/sites'), s0 = new URLSearchParams(location.search).get('site');
    const s1 = s0 && (L.find(s => s.id === s0) || L.find(s => s.id.split('/')[2] === s0)); // ?site=parc/asterix/zeus (ou zeus seul)
    if (s1) open(s1.id); else showJeu();
  }
  function showJeu() { // le jeu de l'attraction reste chargé (caché) : y revenir ne le recharge pas (garde), sauf données changées sur le disque (perime : réimport, modifications abandonnées)
    garde = site && ready && !perime ? site : ''; perime = false;
    ready = false; window.ED.ready = false; sel = null; closeSel(); site = ''; if (!garde) fr.src = 'about:blank'; document.body.classList.add('jeu'); $('jeuScr').hidden = false;
    history.replaceState(null, '', location.pathname); if (window.T2ZJeu) window.T2ZJeu.show();
  }
  async function open(id) {
    document.body.classList.remove('jeu'); $('jeuScr').hidden = true; closeSel();
    if (id === garde && !perime) { garde = ''; site = id; history.replaceState(null, '', '?site=' + id); ready = true; window.ED.ready = true; panel(); return; } // même attraction : jeu gardé, rien rechargé
    garde = ''; perime = false;
    ready = false; sel = null; adding = null; picking = null; site = id; $('elNom').textContent = id; setName(''); siteUndo = null; keep = null; sideTop = 0;
    history.replaceState(null, '', '?site=' + id);
    orig = await api('/api/game/' + id);
    $('file').textContent = 'lieux/' + id + '.game.js : ' + (orig.exists ? (orig.error ? 'ILLISIBLE (' + orig.error + ')' : 'présent') : 'absent (créé à la première sauvegarde)');
    fr.src = jeuUrl(id);
  }
  fr.addEventListener('load', () => {
    if (!site) return; // écran « Jeu » : cadre vide
    nCharge++; // chargements du cadre (tests : une modification à chaud n'en ajoute aucun)
    W = fr.contentWindow; E = s => W.eval(s); camO = null; vue = null;
    const t0 = Date.now(), wait = () => {
      let ok = false; try { ok = E("typeof gateList==='function'&&typeof ctlRooms==='function'&&typeof reBoard==='function'&&typeof cam==='object'"); } catch (e) { }
      if (!ok) { if (Date.now() - t0 < 20000) return setTimeout(wait, 60); $('valBox').innerHTML = '<span class="err">Le jeu ne s\'est pas chargé' + (siteUndo ? ' avec ces paramètres de l\'attraction (par exemple pas de place au garage pour tous les trains).</span> <button id="bUndoSite">Annuler la dernière modification</button>' : '.</span>'); if (siteUndo && $('bUndoSite')) $('bUndoSite').onclick = () => { setName('t2z-draft:' + siteUndo); siteUndo = null; fr.src = jeuUrl(site); }; voileFin(); return; }
      const st = W.document.createElement('style'); // seulement la carte : pupitre, en-tête, journal masqués
      st.textContent = 'header,#side,#log,#tabs,#fsBar,#hint,#cams{display:none!important}#view{min-height:0!important}';
      W.document.head.appendChild(st); W.dispatchEvent(new W.Event('resize'));
      E("act('speed',0);synOn=false"); // simulation figée : seul le dessin tourne ; synoptique masqué (choix du joueur non modifié)
      if (keep) { const k = keep; keep = null; E('cam.g=null;cam.follow=-1;cam.key="";0'); const c = E('cam'); c.x = k.x; c.z = k.z; c.s = k.s; } // rechargement du jeu en cadre (GAME.site) : la vue de l'éditeur est gardée (issue #32)
      try { reprise = W.t2zReprise || null; } catch (e) { reprise = null; } // état de partie repris après une reconstruction (engine/noyau/sauvegarde.js)
      hook(); ready = true; panel(); if (!sel && reSel) { sel = reSel; panel(); } reSel = null; if (reOpen && sel) openSel(); reOpen = false; /* sélection rendue par sa section (keep) d'abord, sinon celle d'avant */ $('side').scrollTop = sideTop; window.ED.ready = true; voileFin();
    };
    wait();
  });

  // ── géométrie écran ⇄ monde (caméra du jeu) ──
  // caméra du jeu (objet gardé jusqu'au prochain chargement du cadre) et cadre de la vue (lu une fois par image : draw et pointerdown le remettent à zéro) : latence de la carte (propriétaire 11/12)
  let camO = null, vue = null;
  const camJ = () => camO || (camO = E('cam'));
  const view = () => { if (vue) return vue; const r = E("$('view').getBoundingClientRect()"); return vue = { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const toScr = (x, z) => { const c = camJ(), v = view(); return [v.x + (x - c.x) * c.s + v.w / 2, v.y + (z - c.z) * c.s + v.h / 2]; };
  const toW = (cx, cy) => { const c = camJ(), v = view(); return [c.x + (cx - v.x - v.w / 2) / c.s, c.z + (cy - v.y - v.h / 2) / c.s]; };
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
  // réellement retenue (ramenée sur une surface praticable). Appliquée à chaud (applyGame : entrée recalculée, file redessinée), sauf SITE.queue.gateAtMouth (reconstruction).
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
    if (sel && sel.t === 'gate') { const g = gates().find(x => x.key === sel.key); if (g && Math.hypot(p[0] - g.g.a[0], p[1] - g.g.a[1]) < tol) return { t: 'gate', key: g.key, m: 'a' };
      if (g && Math.hypot(p[0] - g.g.b[0], p[1] - g.g.b[1]) < tol) return { t: 'gate', key: g.key, m: 'rot' }; } // rond au bout du vantail ouvert : angle d'ouverture (propriétaire 08/12)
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
    // chemin (tout highway d'OSM, propriétaire 17/12) : fenêtre « Chemin » ; de rang supérieur à la voie sous le clic (w.sur) il la recouvre, sinon il passe dessous (ordre vertical du dessin)
    const w = pickWay(p, tol * .5); if (w && w.sur) return { t: 'file', w: w.id };
    let hb = null; for (const d of SECS) if (d.hitBas) { hb = d.hitBas(p, tol, X); if (hb) break; } // objets étendus des couches, priorité la plus basse (lift, zones de freinage, gare, rail moving)
    if (hb && hb.m !== 'gp') return hb; // tronçons de voie (gare comprise) avant le quai
    if (w) return { t: 'file', w: w.id };
    if (quaiPolys().some(P => pipE(P, p[0], p[1]))) return { t: 'quai' }; // quai : fenêtre « Quai » (sol, portillons, zone d'attente), avant l'emprise de la gare
    return hb || null;
  }
  function hook() {
    const cv = E('cv');
    const pos = e => toW(e.clientX, e.clientY);
    W.addEventListener('pointerdown', e => {
      if (e.target !== cv || e.button > 0) return; vue = null; const p = pos(e);
      if (picking) { e.stopImmediatePropagation(); e.preventDefault(); const cb = picking; picking = null; cv.style.cursor = ''; cb([R2(p[0]), R2(p[1])]); return; }
      if (adding) { e.stopImmediatePropagation(); e.preventDefault(); addGate(p); return; }
      lastEv = e; const h = hit(p); if (!h) return; // lastEv : touches Maj / Alt lues par les sections (X.ev, hauteurs : ajout à la sélection, rectangle)
      e.stopImmediatePropagation(); e.preventDefault(); cv.setPointerCapture(e.pointerId);
      if (h.t === 'area' && /^m\d/.test(h.m)) { const A = areaOvr(), i = +h.m.slice(1), q = mids(A.pts)[i], sn = snap(q, e.altKey); A.pts.splice(i + 1, 0, sn ? sn.p : [R2(q[0]), R2(q[1])]); h.m = 'v' + (i + 1); snapped = sn; E('reBoard()'); } // milieu d'un bord : nouveau sommet (aimanté)
      const prev = sel; sel = h.t === 'gate' ? { t: 'gate', key: h.key } : secOf(h.t) ? Object.assign({}, h, { m: undefined }) : h.t === 'qe' ? { t: 'qe' } : h.t === 'file' ? { t: 'file', w: h.w, all: !!(sel && sel.t === 'file' && sel.all && sel.w === h.w) } : h.t === 'quai' ? { t: 'quai' } : h.t === 'area' ? { t: 'area', v: h.m[0] === 'v' ? +h.m.slice(1) : (sel && sel.t === 'area' ? sel.v : undefined) } : { t: 'room' };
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
        else if (drag.m === 'rot') { snapped = null; o.oa = R1(deg(Math.atan2(p[1] - o.z, p[0] - o.x))); } // rond : direction du vantail ouvert (longueur et angle fermé gardés)
        else { const sn = barSnap(p, e.altKey, [o.x, o.z]), q = sn ? sn.p : p; snapped = sn; o.ang = R1(deg(Math.atan2(p[1] - o.z, p[0] - o.x))); o.len = R2(clamp(Math.hypot(q[0] - o.x, q[1] - o.z), .2, 20)); } // poignée A : orientation (celle du curseur, gardée) et longueur, bout aimanté au bord croisé
        E('reGates()');
      } else if (drag.t === 'file' || drag.t === 'quai') { if (!drag.pan) { drag.pan = drag.p0; E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = E('cam'); c.x -= p[0] - drag.pan[0]; c.z -= p[1] - drag.pan[1]; return; // glisser depuis une allée ou le quai : déplacer la carte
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
    const up = e => { if (!drag) return; e.stopImmediatePropagation(); e.preventDefault(); const d = drag; drag = null; snapped = null; if (d.t === 'qe' && d.moved) { reSel = { t: 'qe' }; reloadPreview(); return; }
      const sc = secOf(d.t);
      if (d.moved) { if (sc && sc.end) sc.end(d, X); panel(); return; }
      if (sc && sc.tap && sc.tap(d, X, e, d.prev) === false) { panel(); return; } // clic simple (sans glisser) : fenêtre modale
      { const f = fr.getBoundingClientRect(); mAvoid = { l: f.left + e.clientX - 40, t: f.top + e.clientY - 40, r: f.left + e.clientX + 40, b: f.top + e.clientY + 40 }; } // la fenêtre ne couvre pas l'objet cliqué
      panel(); openSel(); };
    W.addEventListener('pointerup', up, true); W.addEventListener('pointercancel', up, true);
  }

  // ── dessin de la couche d'édition ──
  function draw() {
    requestAnimationFrame(draw);
    vue = null;
    const r = ov.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (ov.width !== Math.round(r.width * dpr) || ov.height !== Math.round(r.height * dpr)) { ov.width = Math.round(r.width * dpr); ov.height = Math.round(r.height * dpr); }
    oc.setTransform(dpr, 0, 0, dpr, 0, 0); oc.clearRect(0, 0, r.width, r.height);
    if (!ready) return;
    let segs; try { segs = E('SEGS.map(s=>s.P)'); } catch (e) { return; }
    const P = (x, z) => toScr(x, z);
    if (sel && sel.t === 'quai') for (const Q of quaiPolys()) { const L = Q.map(q => P(q[0], q[1])); oc.strokeStyle = '#f2c14e'; oc.lineWidth = 2; oc.setLineDash([6, 4]); oc.beginPath(); L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.stroke(); oc.setLineDash([]); } // quai choisi
    if (sel && sel.t === 'file') for (const a of (sel.all ? fileWays() : qways().filter(x => x.id === sel.w))) { { oc.strokeStyle = 'rgba(242,193,78,.9)'; oc.lineWidth = 5; oc.lineCap = 'round'; oc.beginPath(); a.p.forEach((q, i) => { const s2 = P(q[0], q[1]); i ? oc.lineTo(s2[0], s2[1]) : oc.moveTo(s2[0], s2[1]); }); oc.stroke(); oc.lineCap = 'butt'; } } // chemin de file choisi (sol par chemin)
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
      if (on) { oc.strokeStyle = col; oc.fillStyle = '#fff'; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(b[0], b[1], 6, 0, 7); oc.fill(); oc.stroke(); } // rond : angle du vantail ouvert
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
  // Toute modification passe par reloadPreview() = apercu() (plus bas) : à chaud si le moteur le peut (applyGame), sinon reconstruction discrète ; le brouillon complet (barrières, salle, zone…)
  // voyage dans window.name du cadre (`t2z-draft:<JSON>`, lu seulement avec `?editeur=`), donc rien de non enregistré n'est perdu.
  let siteUndo = null, rt = 0, keep = null, sideTop = 0, reSel = null, reOpen = false, nCharge = 0, garde = '', perime = false, reprise = null; // reSel, reOpen : sélection et fenêtre rendues après une reconstruction
  const setName = v => { try { fr.contentWindow.name = v; } catch (e) { } }; // window.name du cadre : survit à la navigation suivante (même origine)
  /* ── mise à jour de l'aperçu sans recharger (propriétaire 07/12 : « ne pas rafraîchir la page lors des modifications ») ──
     apercu() : applyGame(GM) du moteur (engine/noyau/applique.js) applique à chaud ce qui a changé dans GAME, sans recréer la partie (trains en place, visiteurs, heure) ; la caméra, le zoom,
     la sélection et la fenêtre ne bougent pas. Une modification qui exige une reconstruction (géométrie : circuit, profil, garage, rails mobiles, sous-type…) recharge le cadre discrètement
     (reconstruire) : image figée du jeu par-dessus pendant le chargement (pas de flash blanc), état de partie passé au nouveau jeu (t2zSave.garder : trains à leur abscisse s, sinon
     en gare avec avertissement), caméra, zoom, sélection, fenêtre et défilement du panneau gardés. */
  function apercu() {
    if (!ready) return reconstruire();
    let r = null; try { r = E("typeof applyGame==='function'?applyGame(GM):null"); } catch (e) { r = null; }
    window.ED.dernier = r ? { chaud: [...r.chaud], reconstruire: [...r.reconstruire] } : null;
    if (r && !r.reconstruire.length) { reprise = null; reSel = null; panel(); return; }
    reconstruire();
  }
  function reconstruire() {
    try { const c = E('cam'); keep = { x: c.x, z: c.z, s: c.s }; } catch (e) { }
    sideTop = $('side').scrollTop; if (sel && !reSel) reSel = sel; reOpen = mOpen; voile(); ready = false; window.ED.ready = false; sel = null; adding = null; clearTimeout(rt);
    rt = setTimeout(() => { setName('t2z-draft:' + JSON.stringify(draft())); try { E('t2zSave.garder()'); } catch (e) { } fr.src = jeuUrl(site); }, 120);
  }
  const reloadPreview = apercu; // nom gardé (sections des couches : X.reloadPreview)
  // image figée du jeu (canevas du cadre) posée sur la scène pendant une reconstruction, retirée une fois le jeu rechargé et recadré
  function voile() { voileFin(); try { const c = E('cv'), r = c.getBoundingClientRect(), st = $('stage').getBoundingClientRect(), v = document.createElement('canvas'), dpr = window.devicePixelRatio || 1;
    v.id = 'voile'; v.width = Math.round(st.width * dpr); v.height = Math.round(st.height * dpr); v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    const g = v.getContext('2d'); g.fillStyle = W.getComputedStyle(W.document.body).backgroundColor || '#0b1120'; g.fillRect(0, 0, v.width, v.height); g.drawImage(c, r.left * dpr, r.top * dpr, r.width * dpr, r.height * dpr);
    $('stage').insertBefore(v, ov); } catch (e) { } }
  function voileFin() { const v = $('voile'); if (v) requestAnimationFrame(() => requestAnimationFrame(() => v.remove())); }
  // ── apparence de la file et du quai (issue #45, D11) : GAME.look = {queue:{col, tex}, plat:{col, tex}, rail, gate} ; le moteur relit GAME.look à chaque image
  // (engine/render.js look()) : appliqué à chaud, sans recharger le cadre. Clé absente = rendu d'origine (TEX.stone, PLAT_COL, garde-corps métal, portillons vert / rouge).
  const TEXN = { concrete: 'béton', asphalt: 'asphalte', sand: 'sable stabilisé', pavers: 'pavés', deck: 'platelage bois' }, RAILN = { metal: 'métal', wood: 'bois', stone: 'pierre (muret)' };
  function lookChange(fn) { const M = GM(); if (!M.look || typeof M.look !== 'object') M.look = {}; fn(M.look); const L = M.look;
    for (const k of ['queue', 'plat']) if (L[k] && !Object.keys(L[k]).length) delete L[k];
    if (L.ways) { for (const id of Object.keys(L.ways)) if (!Object.keys(L.ways[id]).length) delete L.ways[id]; if (!Object.keys(L.ways).length) delete L.ways; }
    if (!Object.keys(L).length) delete M.look; panel(); }
  // Sol par chemin (issue #45, 23/11 ; tout chemin depuis le 18/12) : GAME.look.ways = {"w123": {tex, col}} ; chemin cliqué sur la carte (fenêtre « Chemin »), « Tous les chemins de la file » au choix (issue #55).
  // qways : tout chemin dessiné d'OSM (moteur : QWAYS, tags lus dans OSM, jamais OSM.attrs) ; fileWays : ceux de la file (topologie de l'import) ; pickWay : chemin sous le point {id, rk}
  const qways = () => { try { return E('QWAYS') || []; } catch (e) { return []; } }, fileWays = () => qways().filter(a => a.q);
  function pickWay(p, t) { try { return E('cheminA(' + p[0] + ',' + p[1] + ',' + t + ')'); } catch (e) { return null; } }
  // Origine des réglages (issue #46, D12) : valeur lue dans OSM (engine/render.js OSML, depuis OSM.attrs) ou valeur du jeu ; étiquette « OSM » (valeur d'OSM, GAME absent ou identique) ou « modifié » (GAME écarte de OSM ou règle une valeur sans équivalent lu).
  /* Fenêtres « Allée de file » et « Quai » (propriétaire 08/12 : « passer le max d'éléments du menu de droite en modales ») : clic sur une allée de la file ou sur le quai = fenêtre modale commune ;
     réglages par listes bornées (aucune valeur à saisir : textures du moteur, teintes sourdes), « Origine » par ligne, appliqués à chaud (le moteur relit GAME.look à chaque image).
     Toit de la gare : plus réglé ici, lu dans OSM (roof:colour, roof:material ; un GAME.look.roof déjà écrit reste lu par le moteur). */
  const COLN = { '#bdb8ad': 'béton', '#6f7175': 'asphalte', '#c6b48f': 'sable', '#8f8577': 'pavés', '#8a6c4c': 'bois', '#c4c0b6': 'béton clair', '#7a5c40': 'brun', '#b8b2a6': 'pierre claire', '#a39d92': 'gris chaud', '#5f6166': 'gris foncé', '#4d525a': 'ardoise', '#3c5a78': 'bleu sourd', '#4f6b4a': 'vert sourd', '#8a3b32': 'rouge sourd', '#6e5a3a': 'ocre sombre' };
  const palette = () => { const o = Object.assign({}, COLN); for (const c of (S.TPAL || [])) if (!o[c[1]]) o[c[1]] = c[0].toLowerCase(); return o; };
  const badgeL = (g, o) => g != null ? (o != null && g === o ? '<span class="tag t-osm">OSM</span>' : '<span class="tag t-mod">modifié</span>') : o != null ? '<span class="tag t-osm">OSM</span>' : '';
  const fldL = (key, label, ctl, orig, mod, g, o) => `<div class="fld${mod ? ' mod' : ''}"><span>${label} ${badgeL(g, o)}</span>${ctl}<span class="orig">origine : ${esc(orig)}</span><button data-lrev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine (OSM si elle existe)">Origine</button></div>`;
  const texSel = (key, cur, first) => `<select data-l="${key}"><option value=""${cur ? '' : ' selected'}>${first}</option>${S.LOOK.tex.map(t => `<option value="${t}"${t === cur ? ' selected' : ''}>${TEXN[t]}</option>`).join('')}</select>`;
  const colSel = (key, cur, first) => { const P = palette(); return `<select data-l="${key}"><option value=""${cur ? '' : ' selected'}>${esc(first)}</option>${Object.keys(P).map(c => `<option value="${c}"${c === cur ? ' selected' : ''}>${esc(P[c])}</option>`).join('')}${cur && !P[cur] ? `<option value="${esc(cur)}" selected>autre ${esc(cur)}</option>` : ''}</select>`; };
  const txL = (o, def) => o.tex ? TEXN[o.tex] + ' (OSM)' : def, clL = (o, def) => o.col ? o.col + ' (OSM)' : def;
  // chemin (sel.w : chemin OSM cliqué, n'importe lequel ; sel.all : tous les chemins de la file) : ses tags lus dans OSM, son sol corrigé ; chemin de la file : aussi garde-corps et barrières de file
  function fileHTML(s) {
    const L = GM().look || {}, O = E('OSML') || {}, w0 = qways().find(a => a.id === s.w), WS = fileWays(), all = s.all || !w0, q = L.queue || {}, oq = O.queue || {}, ow = O.ways || {}, h = [], t0 = (w0 && w0.t) || {};
    h.push(`<div><b>${w0 ? 'Chemin ' + esc(w0.id) : 'File d\'attente'}</b>${w0 ? ` <span class="tag">${esc('highway=' + w0.k)} · ${Math.round(w0.l)} m · ${esc(t0.surface ? 'surface=' + t0.surface : 'sans surface')} · ${esc(t0.width ? 'width=' + t0.width : 'largeur ESTIMÉE')}${w0.rk > 0 ? ' · rang ' + w0.rk : ''}${w0.q ? ' · file' : ''}</span>` : ''}</div>`);
    if (w0 && w0.q) h.push(`<div class="row" role="group" aria-label="Chemins réglés"><button data-lall="0" aria-pressed="${!all}">Ce chemin</button><button data-lall="1" aria-pressed="${all}">Tous les chemins de la file</button></div>`);
    h.push(`<div class="note"><b>${w0 && !all ? 'Sol du chemin' : 'Sol de la file'}</b></div>`);
    if (all) { // « Tous » : valeur commune écrite sur chaque chemin (renvoyable vers OSM) et sur look.queue (prolongement, raccords)
      const vAll = k => { const v = WS.map(a => ((L.ways || {})[a.id] || {})[k]); return WS.length && v.every(x => x === v[0]) && v[0] ? v[0] : (WS.length && v.some(x => x) ? undefined : q[k]); },
        at = vAll('tex'), ac = vAll('col'), mt = !!q.tex || WS.some(a => ((L.ways || {})[a.id] || {}).tex), mc = !!q.col || WS.some(a => ((L.ways || {})[a.id] || {}).col);
      h.push(fldL('ways.*.tex', 'Texture', texSel('ways.*.tex', at, at === undefined && mt ? 'valeurs différentes' : txL(oq, 'béton (origine)')), txL(oq, 'béton clair'), mt, at, oq.tex));
      h.push(fldL('ways.*.col', 'Couleur', colSel('ways.*.col', ac, ac === undefined && mc ? 'valeurs différentes' : clL(oq, 'couleur de la texture')), clL(oq, 'béton clair #c4c0b6'), mc, ac, oq.col));
      h.push(`<p class="note">${WS.length ? 'Appliqué aux ' + WS.length + ' chemins de file, au prolongement de l\'entrée et aux raccords du quai.' : 'Prolongement de l\'entrée et raccords du quai.'}</p>`); }
    else { const w = (L.ways || {})[w0.id] || {}, o = ow[w0.id] || {};
      const d0 = w0.q ? 'comme les allées' : t0.surface ? 'teinte de surface=' + t0.surface : 'sable (sans surface)';
      h.push(fldL('ways.' + w0.id + '.tex', 'Texture', texSel('ways.' + w0.id + '.tex', w.tex, txL(o, d0)), txL(o, d0), !!w.tex, w.tex, o.tex));
      h.push(fldL('ways.' + w0.id + '.col', 'Couleur', colSel('ways.' + w0.id + '.col', w.col, clL(o, d0)), clL(o, d0), !!w.col, w.col, o.col));
      h.push(`<p class="note">Ce chemin seulement${w0.q ? ' ; renvoyé vers OSM sur ce way (surface, colour)' : ' ; réglage du jeu (l\'envoi vers OSM ne couvre encore que les chemins de la file)'}.</p>`);
      if (!w0.q) return h.join(''); }
    const rdef = O.rail || 'metal';
    h.push('<div class="note"><b>Garde-corps et barrières de file</b></div>', fldL('rail', 'Matériau', `<select data-l="rail">${S.LOOK.rail.map(r => `<option value="${r}"${r === (L.rail || rdef) ? ' selected' : ''}>${RAILN[r]}</option>`).join('')}</select>`, O.rail ? RAILN[O.rail] + ' (OSM)' : 'métal', !!L.rail, L.rail, O.rail));
    h.push('<p class="note">Toute la file ; les barrières pivotantes prennent ce matériau (pierre : vantail en fer entre piliers de pierre). Appliqué tout de suite dans le jeu ; teintes ESTIMÉES. « OSM » : valeur lue dans OpenStreetMap ; « modifié » : renvoyable par « Envoyer vers OSM ».</p>');
    return h.join('');
  }
  // quai : sol, portillons, zone d'attente et travées (leurs fenêtres)
  function quaiHTML() {
    const L = GM().look || {}, O = E('OSML') || {}, p = L.plat || {}, op = O.plat || {}, pc0 = E('PLAT_COL'), h = [];
    h.push(`<div><b>Quai</b> ${areaEd() ? '<span class="tag t-ovr">zone d\'attente éditée</span>' : ''}</div>`, '<div class="note"><b>Sol des quais</b></div>');
    h.push(fldL('plat.tex', 'Texture', texSel('plat.tex', p.tex, txL(op, 'béton lissé (origine)')), txL(op, 'béton lissé'), !!p.tex, p.tex, op.tex));
    h.push(fldL('plat.col', 'Couleur', colSel('plat.col', p.col, clL(op, 'origine')), clL(op, pc0 + (E('SITE.platCol') ? ' (SITE.platCol)' : ' (défaut)')), !!p.col, p.col, op.col));
    h.push('<div class="note"><b>Portillons du quai</b></div>', fldL('gate', 'Couleur', colSel('gate', L.gate, 'vert ouvert / rouge fermé'), 'vert ouvert / rouge fermé', !!L.gate, L.gate, null));
    h.push(`<div class="note"><b>Zone d'attente du quai</b> : ${areaEd() ? 'éditée, ' + GM().boardAreas[0].pts.length + ' sommets' : 'calculée (tirets jaunes)'}. Les visiteurs y attendent derrière les portillons ; elle se règle sur la carte (sommets à glisser).</div>`);
    h.push(`<div class="row"><button id="bQArea">Zone d'attente du quai</button><button id="bQDepth">Travées d'attente</button><button id="bQAreaAuto" ${areaEd() ? '' : 'disabled'}>Revenir au calcul auto</button>${secOf('freins') ? '<button id="bQGare">Gare (arrêt, profondeurs)</button>' : ''}</div>`);
    h.push('<p class="note">Appliqué tout de suite dans le jeu. Portillons de couleur réglée : leur état se lit à l\'angle du vantail et au voyant du poteau. Toit de la gare : lu dans OSM (<code>roof:colour</code>, <code>roof:material</code> du bâtiment), il se corrige dans OSM.</p>');
    h.push(ongletHTML('quai')); // réglages du quai déclarés par les couches (côté du quai d'embarquement, déplacé du panneau le 14/12)
    return h.join('');
  }
  function bindLook(B) {
    const s = sel, allW = p => p[0] === 'ways' && p[1] === '*' ? fileWays().map(a => ['ways', a.id, p[2]]).concat([['queue', p[2]]]) : [p]; // « Tous » : un chemin après l'autre
    for (const el of B.querySelectorAll('[data-l]')) el.addEventListener('change', () => { const v = el.value;
      lookChange(L => { for (const p of allW(el.dataset.l.split('.'))) { if (p.length === 1) { if (v === '' || (p[0] === 'rail' && v === ((E('OSML') || {}).rail || 'metal'))) delete L[p[0]]; else L[p[0]] = v; return; }
        let o = L; for (const k of p.slice(0, -1)) o = o[k] || (o[k] = {}); if (v === '') delete o[p[p.length - 1]]; else o[p[p.length - 1]] = v; } }); });
    for (const el of B.querySelectorAll('[data-lrev]')) el.onclick = () => lookChange(L => { for (const p of allW(el.dataset.lrev.split('.'))) { let o = L; for (const k of p.slice(0, -1)) { o = o[k]; if (!o) break; } if (o) delete o[p[p.length - 1]]; } });
    for (const el of B.querySelectorAll('[data-lall]')) el.onclick = () => { if (s && s.t === 'file') { s.all = el.dataset.lall === '1'; panelLite(); } };
    const qa = $('bQArea'); if (qa) qa.onclick = () => { sel = { t: 'area' }; openSel(); };
    const qd = $('bQDepth'); if (qd) qd.onclick = () => { sel = { t: 'depth' }; openSel(); };
    const qg = $('bQGare'); if (qg) qg.onclick = () => attrOpen('gare');
    const qr = $('bQAreaAuto'); if (qr) qr.onclick = () => { delete GM().boardAreas; E('reBoard()'); panel(); };
  }
  // quais (sol du moteur : drawStationFloor) et quai lu dans OSM : polygones cliquables
  function quaiPolys() { try { const P = E(PLATS), Q = E('QUAI_OSM'); return Q && Q.length > 2 ? P.concat([Q]) : P; } catch (e) { return []; } }

  // ── panneau ──
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function selHTML() {
    if (sel && sel.t === 'bloc') { const d = SECS.find(x => x.id === sel.b); return d ? '<div><b>' + esc(d.sous || d.titreBouton || '') + '</b></div>' : ''; } // bloc du panneau ouvert en fenêtre (son élément est déplacé dedans, ci-dessous)
    if (!sel) return '<span class="note">Cliquer une barrière, la salle de contrôle ou la zone d\'attente sur la carte. Glisser : déplacer ; poignée A d\'une barrière : orienter et allonger ; poignées de la salle : redimensionner, rond : tourner. La carte se déplace et se zoome comme dans le jeu.</span>';
    if (sel.t === 'gate') {
      const g = gates().find(x => x.key === sel.key); if (!g) return '<span class="err">Barrière introuvable.</span>';
      const G = g.g;
      return `<div><b>Barrière ${esc(g.key)}</b> ${g.from ? '<span class="tag t-est">reprise de ' + esc(g.from) + '</span>' : ''}</div><div class="note">Posée à la main ; dans le jeu, elle s'ouvre et se ferme seule au clic. Trait plein : fermée (A), tirets : ouverte. Fermée, elle bloque les visiteurs qui essaient d'y passer (évacuation comprise). Le pivot se colle au bord de l'allée le plus proche, le bout (poignée A) au bord opposé là où il arrive, l'angle choisi étant gardé ; maintenir <b>Alt</b> pour les poser librement.</div>
        <div class="row"><label><input type="checkbox" id="gOpen" ${G.open0 ? 'checked' : ''}> Ouverte au début de la partie</label></div>
        <div class="row"><button id="gSw" title="Le vantail s'ouvre de l'autre côté">Inverser le sens d'ouverture</button><span class="note">${G.oa != null ? 'ouverture réglée' : G.sw === -1 ? 'sens inverse' : 'sens direct'}</span></div>
        <div class="note"><b>Angle</b> : fermée à ${fr1(nAng(G.ang))}°, ouverte à ${fr1(nAng(gOpenAng(G)))}° (ouverture de ${fr1(Math.abs(dAng(gOpenAng(G), G.ang)))}° ; 0 = est, 90 = sud). Glisser la poignée A pour la position fermée, le rond au bout des tirets pour la position ouverte.</div>
        <div class="row"><button id="gAlP" title="Fermée en travers de l'allée, ouverte le long de l'allée">Aligner sur le chemin</button><button id="gAlV" title="Fermée parallèle à la voie la plus proche, ouverture à angle droit">Aligner sur la voie</button><button id="gOa" ${G.oa != null ? '' : 'disabled'} title="Ouverture à angle droit (comportement d'origine)">Origine</button></div>
        <div class="row"><button id="bDelGate" class="bad">Supprimer la barrière</button></div>`;
    }
    if (secOf(sel.t)) return secOf(sel.t).selHTML(X);
    if (sel.t === 'file') return fileHTML(sel);
    if (sel.t === 'quai') return quaiHTML();
    if (sel.t === 'attr') return attrHTML();
    if (sel.t === 'qe') { const Q = qe(); return `<div><b>Entrée de la file</b> ${qeEd() ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">calcul auto</span>'}</div><div class="note">${qeTxt(Q)} Glisser la poignée (rond bleu) sur la carte pour déplacer le point d'entrée.</div><div class="row"><button id="bQeAutoM" ${qeEd() ? '' : 'disabled'}>Revenir au calcul auto</button></div>`; }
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
  /* Fenêtre « Attraction » à onglets (propriétaire 08/12 et 14/12 : « passer le max d'éléments du menu de droite en modales déclenchées au clic sur la carte ») : ouverte par le bouton
     « Attraction » de l'en-tête (et du panneau) et par un clic sur la gare (onglet « Gare ») ; contenu = pièces déclarées par les sections des couches (onglets(X) → [{id, titre, ordre, si,
     html(), bind(el), hors?}], même id = même onglet, rangées par ordre) ; « hors » : pièce qui n'est pas un onglet, reprise par une autre fenêtre (quai, rail mobile : ongletHTML / ongletBind).
     Chaque pièce garde son stockage (GAME.site) et sa mise à jour (apercu : à chaud, sinon reconstruction discrète). */
  let lastTab = 'gen';
  function pieces(id) { const P = []; for (const d of SECS) if (d.onglets) { try { for (const o of d.onglets(X) || []) if (o && o.si !== false && (id ? o.id === id : !o.hors)) P.push(o); } catch (e) { console.error(e); } } return P.sort((a, b) => a.ordre - b.ordre); }
  function onglets() { const T = []; for (const p of pieces()) { if (!T.some(t => t.id === p.id)) T.push({ id: p.id, titre: p.titre }); } return T; }
  const ongletHTML = id => pieces(id).map((p, i) => `<div data-piece="${esc(id)}:${i}">${p.html()}</div>`).join('');
  function ongletBind(id, B) { if (!B) return; pieces(id).forEach((p, i) => { const el = B.querySelector(`[data-piece="${id}:${i}"]`); if (el && p.bind) p.bind(el); }); }
  function attrHTML() { const T = onglets(); if (!T.length) return '<div><b>Attraction</b></div><p class="note">Aucun réglage déclaré par ce type d\'attraction.</p>';
    if (!T.some(t => t.id === sel.tab)) sel.tab = T[0].id;
    return `<div><b>Attraction</b></div><div class="row onglets" role="tablist" aria-label="Onglets">${T.map(t => `<button role="tab" data-atab="${esc(t.id)}" aria-selected="${t.id === sel.tab}" aria-pressed="${t.id === sel.tab}">${esc(t.titre)}</button>`).join('')}</div><div id="siteBox" role="tabpanel">${ongletHTML(sel.tab)}</div>`; }
  function attrOpen(tab) { if (!ready) return; sel = { t: 'attr', tab: tab || lastTab }; if (tab) lastTab = tab; panel(); openSel(); }
  /* Blocs du panneau en fenêtres (propriétaire 15/12 : « sur le menu de droite, des boutons qui lancent des modales plutôt que tout mettre en défilement vertical ») : chaque bloc
     « Accès rapide » / « Ajouter » d'une couche n'est plus qu'un bouton ; son élément (contenu rendu par la couche dans son box, inchangé) est garé caché dans #blocs et déplacé dans la
     fenêtre commune quand on l'ouvre (sélection {t:'bloc', b:<id>}), puis rendu à #blocs dès qu'une autre sélection s'affiche. */
  function blocRendre() { for (const el of [...$('selBox').querySelectorAll(':scope > .bloc')]) $('blocs').appendChild(el); }
  // bloc montré dans la fenêtre : celui de la sélection {t:'bloc'}, ou celui d'une section dont la sélection propre est un mode de réglage (fenetre: true : « Régler sur la carte » de la vue)
  const blocVu = () => !sel ? null : sel.t === 'bloc' ? sel.b : SECS.some(d => d.id === sel.t && d.bloc && d.fenetre && d.fenetre(sel)) ? sel.t : null;
  function blocOuvrir(id) { sel = { t: 'bloc', b: id }; panel(); openSel(); }
  function panelLite() { blocRendre(); $('selBox').innerHTML = selHTML(); { const b = blocVu(); if (b && $(b)) $('selBox').appendChild($(b)); } modalSync(); bindSel(); if (sel && secOf(sel.t) && secOf(sel.t).selBind) secOf(sel.t).selBind(X); for (const d of SECS) if (d.panelLite) d.panelLite(X); status(); }
  /* Fenêtre modale commune (osmrides#69) : tout clic sur un objet de la carte (barrière, salle de contrôle, zone d'attente, rails mobiles, sections des couches) ouvre
     la même fenêtre centrée, qui ne contient que des actions (WYSIWYG : aucune valeur à saisir ; on règle en glissant sur la carte). Échap, « Fermer » ou un clic
     hors de la fenêtre la ferment ; la sélection reste (poignées sur la carte). Contenu : selHTML() (#selBox), boutons liés par bindSel() et selBind(X) des sections. */
  let mOpen = false, mRet = null;
  function modalSync() { const m = $('mSel'); if (!sel) mOpen = false; m.hidden = !mOpen; if (mOpen) { const b = $('selBox').querySelector('b'); $('mSelT').textContent = b ? b.textContent : 'Sélection'; mPlace(); } }
  function openSel() { if (!sel) return; if (!mOpen) mRet = document.activeElement; mOpen = true; panelLite(); const f = $('selBox').querySelector('button:not(:disabled),input,select') || $('mSelX'); try { f.focus(); } catch (e) { } }
  // Confirmation dans la même fenêtre (écran « Jeu » : retirer une attraction, supprimer ses fichiers) : promesse vraie sur le bouton d'action, fausse sur Annuler, Fermer, Échap
  let mAsk = null;
  function ask(titre, html, oui) { return new Promise(fin => { closeSel(); mRet = document.activeElement; mOpen = true; mAsk = fin; $('mSelT').textContent = titre;
    $('selBox').innerHTML = '<div class="note">' + html + '</div><div class="row"><button id="askOui" class="bad">' + esc(oui) + '</button><button id="askNon">Annuler</button></div>';
    $('mSel').hidden = false; mPlace(); $('askOui').onclick = () => { mAsk = null; closeSel(); fin(true); }; $('askNon').onclick = closeSel; $('askNon').focus(); }); }
  function closeSel() { if (mAsk) { const f = mAsk; mAsk = null; f(false); } if (!mOpen) return; mOpen = false; $('mSel').hidden = true; try { if (mRet && mRet.focus && mRet !== document.body) mRet.focus(); } catch (e) { } mRet = null; }
  $('mSelX').onclick = closeSel;
  // Fenêtre flottante (propriétaire 04/12 : « pouvoir déplacer les modales ») : glissée par sa barre de titre (souris et tactile, pointeurs), gardée dans la fenêtre du navigateur,
  // dernière position gardée tant que la page reste ouverte (aucun stockage) ; double-clic sur la barre = recentrée. Hors de la fenêtre, la carte reste cliquable (elle ne ferme plus).
  // Objet de la carte à ne pas couvrir (mAvoid, coordonnées de la page : point cliqué, ou étendue donnée par la section, X.evite) : la fenêtre se pose à côté plutôt qu'au centre.
  let mPos = null, mAvoid = null;
  function mFree(w, h, sd) { const c = { x: (innerWidth - w) / 2, y: (innerHeight - h) / 2 }; if (!mAvoid) return c; const A = mAvoid, R = sd.width && sd.left > w + 12 ? sd.left - 6 : innerWidth;
    const C = [c, { x: R - w - 8, y: c.y }, { x: 8, y: c.y }, { x: c.x, y: 56 }, { x: c.x, y: innerHeight - h - 8 }, { x: R - w - 8, y: 56 }, { x: 8, y: innerHeight - h - 8 }];
    const ov = q => { const x = clamp(q.x, 0, Math.max(0, innerWidth - w)), y = clamp(q.y, 0, Math.max(0, innerHeight - h)); return Math.max(0, Math.min(x + w, A.r + 12) - Math.max(x, A.l - 12)) * Math.max(0, Math.min(y + h, A.b + 12) - Math.max(y, A.t - 12)); };
    return C.reduce((a, q) => ov(q) < ov(a) ? q : a); }
  function mPlace() { const m = $('mSel'), b = m.querySelector('.box'); if (m.hidden || !b) return; const w = b.offsetWidth, h = b.offsetHeight, sd = $('side').getBoundingClientRect(); // bloc du panneau : posé contre le panneau, à sa gauche (boutons du panneau et centre de la carte dégagés)
    const p = mPos || (blocVu() && sd.width ? { x: sd.left - w - 6, y: sd.top + 6 } : mFree(w, h, sd));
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
    const gs = $('gSw'); if (gs) gs.onclick = () => { const g = gates().find(x => x.key === sel.key), o = ovrOf(g.g); if (o.oa != null) o.oa = R1(nAng(2 * o.ang - o.oa)); else if (g.g.sw === -1) delete o.sw; else o.sw = -1; applied(); }; // ouverture réglée : symétrique par rapport à la position fermée
    const dr = $('bDelRoom2'); if (dr) dr.onclick = deleteRoom;
    const brp = $('bRoomPos'); if (brp) brp.onclick = () => { const r = GM().controlRooms[0]; delete r.beacon; delete r.label; panel(); };
    const bd = $('bDelGate'); if (bd) bd.onclick = () => deleteGate(sel.key);
    const bv = $('bDelVtx'); if (bv) bv.onclick = () => delVertex(sel.v);
    const ba = $('bAreaAuto'); if (ba) ba.onclick = revertArea;
    const bq = $('bQeAutoM'); if (bq) bq.onclick = revertQe;
    if (sel && (sel.t === 'file' || sel.t === 'quai')) bindLook($('selBox'));
    if (sel && sel.t === 'quai') ongletBind('quai', $('selBox'));
    if (sel && sel.t === 'attr') { for (const b of $('selBox').querySelectorAll('[data-atab]')) b.onclick = () => { sel.tab = lastTab = b.dataset.atab; panelLite(); const f = $('selBox').querySelector('[data-atab="' + sel.tab + '"]'); if (f) f.focus(); };
      ongletBind(sel.tab, $('siteBox')); }
    const gOne = f => () => { const g = gates().find(x => x.key === sel.key); if (!g) return; const o = ovrOf(g.g); f(o, g.g); applied(); };
    const gp = $('gAlP'); if (gp) gp.onclick = gOne((o, G) => { const d = nearDir('path', [o.x, o.z]); if (d == null) return; o.ang = R1(nAng(closest(G.ang, [d + 90, d - 90]))); o.oa = R1(nAng(closest(gOpenAng(G), [d, d + 180]))); });
    const gv = $('gAlV'); if (gv) gv.onclick = gOne((o, G) => { const d = nearDir('track', [o.x, o.z]); if (d == null) return; o.ang = R1(nAng(closest(G.ang, [d, d + 180]))); delete o.oa; });
    const ga = $('gOa'); if (ga) ga.onclick = gOne(o => { delete o.oa; });
  }
  // angles des barrières (degrés) : ramené dans ]-180, 180], écart signé, angle ouvert effectif, direction de l'allée de file ou de la voie la plus proche (axe sans sens)
  const nAng = a => { a = ((a % 360) + 360) % 360; return a > 180 ? a - 360 : a; }, dAng = (a, b) => nAng(a - b), closest = (a, L) => L.reduce((m, x) => Math.abs(dAng(x, a)) < Math.abs(dAng(m, a)) ? x : m);
  const gOpenAng = G => G.oa != null ? G.oa : G.ang + (G.sw === -1 ? -90 : 90);
  function nearDir(k, q) { try { return E(`(()=>{const L=${k === 'path' ? 'SEGS.map(e=>e.P)' : '[OSM.cps.map(c=>[c[0],c[2]])]'},h=[${+q[0]},${+q[1]}];let b=null,bd=1e9;for(const P of L)for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],vx=c[0]-a[0],vz=c[1]-a[1],l2=vx*vx+vz*vz;if(l2<1e-6)continue;const t=Math.max(0,Math.min(1,((h[0]-a[0])*vx+(h[1]-a[1])*vz)/l2)),d=Math.hypot(a[0]+vx*t-h[0],a[1]+vz*t-h[1]);if(d<bd){bd=d;b=Math.atan2(vz,vx)*180/Math.PI;}}return b;})()`); } catch (e) { return null; } }
  function panel() {
    if (!ready) return;
    $('secMig').hidden = migrated() || !(E('!!B0') || E('!!defRoom()'));
    { const n = qways().length, L = GM().look || {}, r0 = rooms()[0]; // accès rapide (propriétaire 14/12) : file, quai, salle ; puis les blocs des couches (vue, rails, freins, hauteurs)
      $('lookBox').innerHTML = `<p class="note">Tout se règle en cliquant l'objet sur la carte ; ces boutons y mènent aussi.</p><div class="row"><button id="bLookFile">File d'attente${n ? ' (' + n + ' chemins)' : ''}${L.queue || L.ways || L.rail ? ' *' : ''}</button><button id="bLookQuai">Quai${L.plat || L.gate || areaEd() ? ' *' : ''}</button>${r0 ? '<button id="bSelRoom">Salle de contrôle</button>' : ''}</div>`;
      $('bLookFile').onclick = () => { const W = fileWays(), a = W[0]; sel = { t: 'file', w: a && a.id, all: true }; if (a) focus(a.p[Math.floor(a.p.length / 2)][0], a.p[Math.floor(a.p.length / 2)][1]); panel(); openSel(); };
      $('bLookQuai').onclick = () => { sel = { t: 'quai' }; const Q = quaiPolys()[0]; if (Q) focus(Q.reduce((a, q) => a + q[0], 0) / Q.length, Q.reduce((a, q) => a + q[1], 0) / Q.length); panel(); openSel(); };
      if ($('bSelRoom')) $('bSelRoom').onclick = () => { sel = { t: 'room' }; const r = rooms()[0]; focus(r.x, r.z); panel(); openSel(); }; }
    panelLite();
    // ajouter : barrière (bouton puis clic sur l'allée), salle de contrôle (s'il n'y en a pas), puis les blocs des couches (décors images, étiquettes, poste de maintenance)
    $('roomBox').innerHTML = rooms()[0] ? '' : '<div class="row"><button id="bNewRoom" class="go">Créer la salle de contrôle</button></div>';
    if ($('bNewRoom')) $('bNewRoom').onclick = createRoom;
    for (const d of SECS) if (d.panel) d.panel(X); // sections des couches (Attraction, accès rapide, ajouts…)
    $('bAddGate').textContent = adding ? 'Cliquer l\'allée sur la carte… (annuler)' : 'Ajouter une barrière';
    $('bAddGate').onclick = () => { adding = !adding; panel(); };
    status();
  }
  function focus(x, z) { E('cam.g=null;cam.follow=-1;cam.key="";0'); const c = E('cam'); c.x = x; c.z = z; if (c.s < 8) c.s = 12; }
  function status() {
    const d = draft(), v = S.validate(d, vctx()), t = S.text(d), dirty = orig.exists ? t !== orig.text : Object.keys(d).length > 0;
    $('dirty').textContent = dirty ? 'modifications non enregistrées' : 'aucune modification'; $('dirty').classList.toggle('on', dirty);
    $('valBox').innerHTML = (v.errors.length ? '<div class="err">' + v.errors.map(esc).join('<br>') + '</div>' : '<div>Validation : correcte.</div>') + (v.warnings.length ? '<div class="warn">' + v.warnings.map(esc).join('<br>') + '</div>' : '')
      + `<div>${gates().length} barrière(s) de file ; salle : ${Array.isArray(d.controlRooms) ? d.controlRooms.length : 'OSM ou SITE.booth (repli)'} ; zone d'attente : ${d.boardAreas && d.boardAreas.length ? 'éditée (' + d.boardAreas[0].pts.length + ' sommets)' : 'calcul auto'} ; travées : ${d.board ? d.board.depth + ' m' : 'calcul auto'} ; entrée de la file : ${d.queueEntry ? d.queueEntry.len + ' m à ' + d.queueEntry.ang + '°' : 'calcul auto'}.</div>`;
    if (reprise && reprise.complete === false) $('valBox').innerHTML += '<div class="warn">Géométrie modifiée : trains remis en gare et au garage, file vidée (heure, budget et statistiques repris).</div>';
    window.ED.dirty = dirty;
  }

  // ── envoi vers OSM (issue #46, D12) : écarts GAME ↔ OSM.attrs (S.osmDiff), cases à cocher, changeset commenté ; l'envoi lui-même est fait par le serveur (OAuth2 PKCE, editor/server.js) ──
  const PLATS = '(()=>{const a=BAYS[NCARS-1],b=BAYS[0],P=Object.assign({load:7.9,exit:0,back:1.5,front:1.6},SITE.plat),bk=P.back+CAR/2;const q=(l0,l1)=>[[a.x-a.tx*bk+a.rx*l0,a.z-a.tz*bk+a.rz*l0],[b.x+b.tx*P.front+b.rx*l0,b.z+b.tz*P.front+b.rz*l0],[b.x+b.tx*P.front+b.rx*l1,b.z+b.tz*P.front+b.rz*l1],[a.x-a.tx*bk+a.rx*l1,a.z-a.tz*bk+a.rz*l1]].map(p=>[+p[0].toFixed(2),+p[1].toFixed(2)]);return P.exit?[q(PEDGE,P.load),q(-PEDGE,-P.exit)]:[q(PEDGE,P.load)];})()';
  // objets OSM des tunnels dessinés (matière, #74) : engine/montagnes-russes/dessin.js tunnelsEd()
  const TUNS = '(typeof tunnelsEd==="function"?tunnelsEd():[]).flatMap(t=>t.ids)';
  /* Renvoi de « ele » (#74, D12) : nœuds de voie importés (OSM.trackNodes : [s d'origine, id, version, ele, gare]) avec leur hauteur d'origine (PROF.s0 / PROF.h0, interpolation comme
     engine/voies/trace.js) et leur hauteur réglée (PROF.h, GAME.profile appliqué) ; écarts et référence : S.eleRef / S.eleDiff (editor/schema.js). */
  // hs : hauteur « de départ » (profil de départ de « Régler les hauteurs », pSample, lissé comme le moteur) : un nœud n'est « changé » que si l'utilisateur l'a déplacé par rapport à elle,
  // pas pour l'écart de simplification du profil de départ à la courbe d'origine (0,4 à 0,5 m, ESTIMÉ) ; sans profil de départ connu : hauteur d'origine.
  const ELEN = smp => '(()=>{const T=OSM.trackNodes;if(!Array.isArray(T)||typeof PROF!=="object"||!PROF.s0.length)return null;const o=PROF.s0,h=PROF.h0,m=o.length,L0=PROF.L0;'
    + 'const h0=s=>{s=((s%L0)+L0)%L0;if(s>=o[m-1])return h[m-1];let a=0,b=m-1;while(b-a>1){const k=(a+b)>>1;if(o[k]<=s)a=k;else b=k;}return h[a]+(h[b]-h[a])*(s-o[a])/((o[b]-o[a])||1);};'
    + 'const fx=s=>PROF.fix.some(f=>s>=f[0]&&s<=f[1]),S0=' + JSON.stringify(smp || null) + ';let g=null;if(S0&&S0.length>=2){const P=S0.filter(q=>!fx(q[0]));for(const f of PROF.fix){P.push([f[0],h0(f[0])]);P.push([f[1],h0(f[1])]);}P.sort((a,b)=>a[0]-b[0]);g=profilLisse(P,L0);}'
    + 'const xz=s=>{const q=TR[((Math.round(PROF.eff(s)/DS)%N)+N)%N].p;return [+q.x.toFixed(2),+q.z.toFixed(2)];};'
    + 'return T.map(q=>({s:q[0],id:q[1],v:q[2],ele:q[3],st:!!q[4],h0:+h0(q[0]).toFixed(3),hs:+(g&&!fx(q[0])?g(q[0]):h0(q[0])).toFixed(3),h1:+PROF.h(q[0]).toFixed(3),xz:q[4]?xz(q[0]):null}));})()';
  let osmItems = [], osmBase = [], eleN = null, eleR = null, eleMode = '', eleMsg = '', osmSt = null;
  const frv = v => String(v).replace('.', ','); // valeur telle quelle, virgule décimale
  function eleItems() { // référence choisie -> écarts ele ; sans référence : aucun (renvoi désactivé, raison affichée)
    if (!eleN) return []; const ref = eleMode === 'osm' ? S.eleRef(eleN) : eleR; return S.eleDiff(eleN, ref).items; }
  function eleHTML() {
    if (!eleN) return E('Array.isArray(GM.profile)') ? 'Altitudes de la voie (<code>ele</code>) : nœuds de voie non importés (<code>OSM.trackNodes</code> absent) : « Mettre à jour depuis OSM » (catégorie Circuit) pour pouvoir renvoyer les hauteurs réglées.' : '';
    const ch = eleN.filter(n => Math.abs(n.h1 - (n.hs != null ? n.hs : n.h0)) >= 0.05).length; if (!ch) return '';
    const R0 = S.eleRef(eleN), st = eleN.filter(n => n.st), opt = (v, t, d) => `<option value="${v}" ${eleMode === v ? 'selected' : ''} ${d ? 'disabled' : ''}>${esc(t)}</option>`;
    let h = `<b>Altitudes de la voie (<code>ele</code>)</b> : ${ch} nœud(s) dont la hauteur a été changée dans l'éditeur. Altitude = altitude de référence (sol de la gare) + hauteur relative, arrondie à 0,1 m.<br>`
      + `Altitude de référence : <select id="oEleRef">${opt('', 'Aucune : renvoi des altitudes désactivé')}${opt('osm', R0 ? 'Valeur déjà dans OSM : ' + fr1(R0.alt) + ' m (' + R0.n + ' nœud(s) de la gare)' : 'Valeur déjà dans OSM : aucun nœud de la gare n\'a « ele »', !R0)}${opt('dem', 'Altitude du sol à cet endroit (service Open-Meteo)')}${opt('saisie', 'Altitude relevée d\'un nœud de la gare (saisie)')}</select>`;
    if (eleMode === 'saisie') h += `<br>Nœud de la gare : <select id="oEleNd">${st.map(n => `<option value="${n.id}" ${eleR && eleR.node === n.id ? 'selected' : ''}>${n.id}${n.ele != null ? ' (ele ' + frv(n.ele) + ')' : ''}</option>`).join('')}</select> altitude (m) : <input id="oEleAlt" type="number" step="0.1" min="-400" max="8800" style="width:90px" value="${eleR && eleR.src === 'saisie' ? eleR.nodeAlt : ''}"> <button id="oEleOk">Poser la référence</button>`
      + '<br><span class="warn">Seule valeur à saisir de l\'éditeur : c\'est une donnée du monde réel (altitude du nœud relevée sur le terrain, un plan topographique ou un repère de nivellement), jamais estimée par l\'éditeur.</span> Elle est renvoyée sur ce nœud (« ele ») pour que l\'import la relise.';
    if (eleMode === 'dem') h += '<br>Modèle numérique de terrain (Open-Meteo, environ 90 m de maille : précision de quelques mètres), interrogé par le navigateur au milieu de la gare ; renvoyé sur ce nœud de la gare pour que l\'import la relise.';
    if (eleMsg) h += '<br>' + eleMsg;
    const ref = eleMode === 'osm' ? R0 : eleR; if (!ref) h += '<br><span class="warn">' + esc(S.eleDiff(eleN, null).why) + '.</span>'; else h += '<br>Référence : <b>' + fr1(ref.alt) + ' m</b>' + (ref.src === 'osm' ? ' (lue dans OSM)' : ref.src === 'dem' ? ' (Open-Meteo)' : ' (saisie : nœud ' + esc(ref.node) + ')') + '.';
    return h;
  }
  async function eleDem() { // altitude du sol au milieu de la gare (Open-Meteo, sans clé) : origine de la fiche d'import + position du nœud ; échec = raison affichée, aucune valeur inventée
    const st = eleN.filter(n => n.st && n.xz), nd = st[st.length >> 1]; eleR = null;
    if (!nd) { eleMsg = '<span class="err">Aucun nœud de gare localisé.</span>'; return; }
    try { const c = await api('/api/import/' + site + '/fiche-contexte'), o = c && c.current && c.current.origin; if (!o) throw new Error('origine de la fiche d\'import inconnue');
      const lat = o[0] - nd.xz[1] / 111320, lon = o[1] + nd.xz[0] / (111320 * Math.cos(o[0] * Math.PI / 180));
      const r = await fetch('https://api.open-meteo.com/v1/elevation?latitude=' + lat.toFixed(6) + '&longitude=' + lon.toFixed(6)), j = await r.json(), e = j && Array.isArray(j.elevation) ? +j.elevation[0] : NaN;
      if (!r.ok || !isFinite(e)) throw new Error('réponse illisible (' + r.status + ')');
      eleR = { alt: e, src: 'dem', node: nd.id, nodeAlt: R1(e + nd.h0) }; eleMsg = 'Sol à ' + fr1(e) + ' m au nœud ' + esc(nd.id) + ' (' + lat.toFixed(5) + ', ' + lon.toFixed(5) + ').';
    } catch (e) { eleMsg = '<span class="err">Service d\'altitude injoignable ou refusé : ' + esc(e.message || e) + '. Choisir « Altitude relevée d\'un nœud de la gare ».</span>'; }
  }
  function osmList() {
    osmItems = osmBase.concat(eleItems()); $('oEle').innerHTML = eleHTML(); const st = osmSt || {};
    $('oList').innerHTML = osmItems.length ? osmItems.map((it, i) => it.role === 'node'
      ? `<label><input type="checkbox" data-oi="${i}" checked> <b>modifier</b> nœud <code>${esc(it.id)} v${it.v}</code> — ele : <code>${esc(it.from ? frv(it.from) : '(absent)')}</code> → <code>${esc(frv(it.to))}</code>${it.ref ? ' <span class="note">(référence de la gare)</span>' : ''}</label>`
      : `<label><input type="checkbox" data-oi="${i}" ${it.type === 'create' ? '' : 'checked'}> <b>${it.type === 'create' ? 'créer' : 'modifier'}</b> ${esc(it.role)} ${it.type === 'create' ? '' : '<code>' + esc(it.id) + ' v' + it.v + '</code>'} — ${esc(it.key)} : <code>${esc(it.from || '(absent)')}</code> → <code>${esc(it.to)}</code>${it.type === 'create' ? ' <span class="note">(décoché par défaut)</span>' : ''}</label>`).join('')
      : '<p class="note">Aucun écart avec OSM : tous les réglages concernés sont ceux d\'OSM (ou sans équivalent).</p>';
    const upd = () => { $('oSend').disabled = !(st.configured && st.loggedIn && $('oList').querySelector('input:checked')); };
    for (const c of $('oList').querySelectorAll('input')) c.onchange = upd; upd();
    const sr = $('oEleRef'); if (sr) sr.onchange = async () => { eleMode = sr.value; eleR = null; eleMsg = ''; if (eleMode === 'dem') { eleMsg = 'Interrogation du service d\'altitude…'; osmList(); await eleDem(); } osmList(); };
    const ok = $('oEleOk'); if (ok) ok.onclick = () => { const v = parseFloat($('oEleAlt').value), n = eleN.find(q => q.id === $('oEleNd').value);
      if (!n || !isFinite(v) || v < -400 || v > 8800) { eleR = null; eleMsg = '<span class="err">Altitude du nœud attendue en m (de −400 à 8 800).</span>'; } else { eleR = { alt: v - n.h0, src: 'saisie', node: n.id, nodeAlt: R1(v) }; eleMsg = ''; } osmList(); };
    window.ED.osmItems = osmItems;
  }
  async function showOsm() {
    if (!ready) return;
    $('oSite').textContent = site; $('modalOsm').classList.add('on'); $('oSend').disabled = true; $('oLogin').hidden = true;
    const st = await api('/api/osm/status'), attrs = E('OSM.attrs') || []; osmSt = st;
    osmBase = S.osmDiff(draft(), attrs, { plats: E(PLATS), tunnels: E(TUNS) });
    let smp = null; try { if (E('Array.isArray(GM.profile)') && window.ED.prof && window.ED.prof.sample) smp = window.ED.prof.sample(); } catch (e) { smp = null; }
    try { eleN = E(ELEN(smp)); } catch (e) { eleN = null; } window.ED.eleNodes = eleN; if (eleMode === 'osm' && !S.eleRef(eleN || [])) eleMode = ''; if (!eleMode && eleN && S.eleRef(eleN)) eleMode = 'osm';
    $('oCom').value = $('oCom').value || `Apparence de la file et du quai (${site}) : surface, couleur, matériau, toit`;
    const who = st.user ? ' (connecté : ' + esc(st.user) + ')' : '';
    if (!st.configured) $('oMsg').innerHTML = '<span class="err">Envoi non configuré : créer editor/osm.local.json (identifiant client OAuth2, voir editor/README.md).</span>';
    else $('oMsg').innerHTML = 'Serveur OSM : <code>' + esc(st.api) + '</code>' + (st.loggedIn ? ' — connecté' + who : ' — <span class="warn">non connecté</span>') + '. Un changeset sera ouvert, les écarts cochés envoyés, puis il sera fermé. Rien n\'est envoyé sans ce bouton.';
    $('oLogin').hidden = !st.configured || st.loggedIn;
    osmList();
  }
  async function sendOsm() {
    const items = [...$('oList').querySelectorAll('input:checked')].map(c => osmItems[+c.dataset.oi]);
    $('oSend').disabled = true; $('oMsg').textContent = 'Envoi…';
    const r = await api('/api/osm/send/' + site, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: $('oCom').value, items }) });
    window.ED.osmResult = r;
    if (r.ok) $('oMsg').innerHTML = `<span class="ok">Envoyé : changeset <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.changeset)}</a> (${r.modified.length} objet(s) modifié(s), ${r.created.length} créé(s)).</span> « Mettre à jour depuis OSM » pour relire les nouvelles versions : les écarts ci-dessus ne disparaissent qu'après.`;
    else $('oMsg').innerHTML = '<span class="err">Refusé : ' + esc((r.errors || [r.error]).join(' ; ')) + '</span>' + (r.conflicts ? '<br>' + r.conflicts.map(c => esc(c.id + ' : version importée ' + c.have + ', version actuelle ' + c.now)).join('<br>') + '<br>Relancer l\'import avant de renvoyer.' : '');
  }
  $('eClose').onclick = () => $('modalErr').classList.remove('on'); $('bOsm').onclick = showOsm; $('oClose').onclick = () => $('modalOsm').classList.remove('on'); $('oSend').onclick = sendOsm;
  $('oLogin').onclick = () => { window.open('/osm/login', 'osmlogin', 'width=720,height=820'); };
  window.addEventListener('message', e => { if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(e.origin) && e.data === 'osm-login' && $('modalOsm').classList.contains('on')) showOsm(); });

  // Réimport depuis OSM et fiche d'import (nouvelle attraction) : écran « Jeu », editor/jeu.js.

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
  $('bAttr').onclick = () => attrOpen();
  $('bJeu').onclick = () => { if (site && window.ED.dirty) { if (!confirm('Abandonner les modifications ?')) return; perime = true; } showJeu(); };

  // ── GAME.site (D9) : aides communes aux sections des couches (noyau, types). Valeur égale à celle de SITE_BASE (origine) : surcharge retirée ; objets vides retirés ; aperçu mis à jour (apercu) ──
  const pth = (o, p) => p.reduce((a, k) => a == null ? undefined : a[k], o), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function prune(o) { for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { prune(v); if (!Object.keys(v).length) delete o[k]; } } }
  function siteChange(fn) { siteUndo = JSON.stringify(draft()); const M = GM(); if (!M.site) M.site = {}; fn(M.site); prune(M.site); if (!Object.keys(M.site).length) delete M.site; reloadPreview(); }
  function delSite(s, p) { let o = s; for (const k of p.slice(0, -1)) { o = o[k]; if (!o) return; } delete o[p[p.length - 1]]; }
  function setSite(p, v) { siteChange(s => { const base = pth(E('SITE_BASE'), p); if (v === '' || (base !== undefined && same(base, v))) return delSite(s, p); let o = s; for (const k of p.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; } o[p[p.length - 1]] = v; }); }
  let picking = null; // pose sur la carte : le prochain clic sur la carte appelle picking([x, z]) (postes de maintenance…)
  // Outils passés aux sections des couches : cadre du jeu, brouillon, panneau, rechargement, sélection
  const X = { E: s => E(s), GM: () => GM(), S, $, esc, clamp, R2, api, site: () => site, draft, panel, panelLite, reloadPreview, focus, pth, same, siteChange, setSite, delSite, prune: M => { if (M.site) { prune(M.site); if (!Object.keys(M.site).length) delete M.site; } }, pick: cb => { picking = cb; try { E('cv').style.cursor = 'crosshair'; } catch (e) { } }, getSel: () => sel, setSel: v => { sel = v; }, openSel: () => openSel(), closeSel: () => closeSel(), modalOn: () => mOpen, attr: tab => attrOpen(tab), ongletHTML: id => ongletHTML(id), ongletBind: (id, B) => ongletBind(id, B), setUndo: v => { siteUndo = v; }, ev: () => lastEv, evite: P => { const f = fr.getBoundingClientRect(), Q = (P || []).map(q => toScr(q[0], q[1])); mAvoid = Q.length ? { l: f.left + Math.min(...Q.map(q => q[0])), t: f.top + Math.min(...Q.map(q => q[1])), r: f.left + Math.max(...Q.map(q => q[0])), b: f.top + Math.max(...Q.map(q => q[1])) } : null; if (mOpen) mPlace(); } };
  // Accès pour les tests (tools/editor-test.js) : rien de plus que ce que fait l'interface.
  window.ED = { ready: false, secs: () => SECS.map(d => d.id), isReady: () => ready, E: s => E(s), toScr: (x, z) => { const f = fr.getBoundingClientRect(), p = toScr(x, z); return [f.left + p[0], f.top + p[1]]; }, gates: () => gates(), rooms: () => rooms(), area: () => areaPts(), areaEd: () => areaEd(), viaEnd: () => viaEnd(), snapPx: SNAP_PX, qe: () => qe(), snapped: () => snapped, draft: () => draft(), site: () => site, sel: () => sel, adding: () => adding, refresh: () => panel(), modal: () => mOpen, chargements: () => nCharge, hit: (x, z) => hit([x, z]), quais: () => quaiPolys(), openSel: () => openSel(), closeSel: () => closeSel(), attr: tab => attrOpen(tab), onglets: () => onglets().map(t => t.id), bloc: id => blocOuvrir(id), montre: q => { const el = document.querySelector(q), b = el && el.closest('.bloc'); if (b && !(mOpen && $('selBox').contains(b))) blocOuvrir(b.id); } }; // montre : ouvre le bloc qui contient cet élément s'il est rangé (tests)
  window.T2ZEd = { open: id => open(id), showJeu, ask, api, esc, jeuUrl, modal: () => mOpen,
    // écran « Jeu » (editor/jeu.js) : horaires du lieu écrits (appliqués à chaud au jeu gardé du même lieu) ; fichiers d'une attraction réécrits (réimport : jeu gardé périmé)
    lieuChange: (lid, L) => { const id = site || garde; if (!id || id.split('/').slice(0, 2).join('/') !== lid) return; try { E('applyGame(GM,' + JSON.stringify({ lieu: L || {} }) + ')'); } catch (e) { } },
    perime: id => { if (id === garde || id === site) perime = true; } };
  // couches du moteur servies par editor/server.js (GET /api/couches) : schéma (sections de GAME) puis panneau, avant l'ouverture d'une attraction
  (async () => { let C = []; try { C = await api('/api/couches'); } catch (e) { }
    for (const c of C) for (const f of c.fichiers) await new Promise(ok => { const sc = document.createElement('script'); sc.src = '/engine/' + c.nom + '/' + f; sc.onload = sc.onerror = ok; document.head.appendChild(sc); });
    for (const d of SECS) if (d.titre) { const el = document.createElement('section'); el.id = d.id; el.innerHTML = '<h2>' + d.titre + '</h2><div id="' + d.box + '"></div>'; $('side').insertBefore(el, $(d.avant) || null); }
      else if (d.bloc && d.box) { const el = document.createElement('div'); el.id = d.id; el.className = 'bloc'; el.innerHTML = '<div id="' + d.box + '"></div>'; $('blocs').appendChild(el); // bloc « Accès rapide » ou « Ajouter » (propriétaire 14/12) : un bouton, contenu en fenêtre (15/12)
        const b = document.createElement('button'); b.id = 'bBloc-' + d.id; b.textContent = d.sous || d.titreBouton || d.id; b.onclick = () => blocOuvrir(d.id);
        $(d.bloc === 'ajout' ? 'ajBox' : 'accBox').appendChild(b); }
    for (const d of SECS) if (d.ed) Object.assign(window.ED, d.ed(X));
    loadSites(); })();
})();
