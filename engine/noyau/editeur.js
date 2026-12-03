'use strict';
/* Sections de l'éditeur communes à tous les types (docs/ARCHITECTURE.md D9, D14, osmrides#53) : « Exploitation » (GAME.site : objectif, postes de maintenance, caméras ; chaque
   réglage garde la valeur de SITE tant qu'on n'y touche pas, bouton « Origine ») et « Lieu » (horaires d'ouverture : lieux/<type>/<lieu>/lieu.js, commun à toutes les attractions du lieu).
   Chargé par editor/editor.js (GET /api/couches) ; X = outils de l'éditeur. */
(function () {
  let X = null; const S = window.T2ZSchema, $ = id => document.getElementById(id), E = s => X.E(s), esc = s => X.esc(s), NL = () => S.NL;
  const fr = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const SB = () => E('SITE_BASE'), cur = p => X.pth(X.GM().site || {}, p), base = p => X.pth(SB(), p), eff = (p, d) => { const v = cur(p); return v !== undefined ? v : base(p) !== undefined ? base(p) : d; };
  const fld = (p, label, ctl, orig, extra) => { const mod = cur(p) !== undefined; return `<div class="fld${mod ? ' mod' : ''}"><span>${label}</span>${ctl}<span class="orig">origine : ${esc(orig)}</span><button data-rev="${p.join('.')}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button>${extra || ''}</div>`; };
  const num = (p, v, st, min, max) => `<input data-n="${p.join('.')}" type="number" step="${st}" ${min != null ? `min="${min}" max="${max}" ` : ''}value="${v}">`;
  // objets de SITE modifiés par morceaux : jobsites (paire x, z), caméra {label, x, z, s} ; chaque pas écrit la valeur entière (tableau) ou le champ
  function exploitationHTML() {
    const h = [], goal = eff(['goal'], 400), T = E('({open:T_OPEN,close:T_CLOSE})');
    h.push('<h3>Objectif</h3>', fld(['goal'], 'Passagers par plage d\'ouverture', num(['goal'], goal, 10, NL().goal[0], NL().goal[1]), base(['goal']) !== undefined ? base(['goal']) : '400 (défaut du moteur)'),
      `<p class="note">Sert au bilan (« excellente exploitation » au-delà de l'objectif par heure sur la plage ${Math.floor(T.open / 60)} h à ${Math.floor(T.close / 60)} h ; les horaires se règlent dans la section « Lieu »). Bornes ${NL().goal[0]} à ${NL().goal[1]} (ESTIMÉES).</p>`);
    h.push('<h3>Postes de maintenance</h3>');
    let jobs = []; try { jobs = E('Object.keys(JOBS)'); } catch (e) { }
    if (!jobs.length) h.push('<p class="note">Aucun travail de maintenance déclaré par ce type d\'attraction.</p>');
    for (const j of jobs) {
      const v = eff(['jobsites', j], null), lab = (() => { try { return E('JOBS.' + j + '.label'); } catch (e) { return j; } })();
      h.push(fld(['jobsites', j], esc(lab), ['0', '1'].map(i => `<input data-arr="jobsites.${j}" data-i="${i}" type="number" step="0.5" value="${v ? v[i] : ''}" style="width:70px">`).join(' ') + ` <button data-pick="jobsites.${j}">Poser au clic</button>`, base(['jobsites', j]) ? base(['jobsites', j]).join(', ') : 'aucun'));
    }
    h.push('<p class="note">Position où les techniciens se tiennent pendant le travail (carte, m). « Poser au clic » : cliquer ensuite sur la carte.</p>');
    h.push('<h3>Caméras</h3>');
    const C = E('Object.entries(CAMS).filter(([k])=>k!=="vue")'), c0 = base(['cams']) || {};
    for (const [k, c] of C) {
      const mod = cur(['cams', k]) !== undefined, o = c0[k], mk = (f, st) => `<input data-cam="${k}.${f}" type="number" step="${st}" value="${Math.round(c[f] * 100) / 100}" style="width:62px">`;
      h.push(`<div class="fld${mod ? ' mod' : ''}"><span>${esc(k)}</span><input data-cam="${k}.label" type="text" maxlength="${NL().label}" value="${esc(c.label || '')}" style="width:100%"><span>x ${mk('x', 1)} z ${mk('z', 1)} échelle ${mk('s', .5)}</span><span class="orig">origine : ${o ? esc(o.label) + ' (' + o.x + ', ' + o.z + ', ' + o.s + ')' : 'ajoutée dans l\'éditeur'}</span><button data-camtake="${k}" title="Prend la position et le zoom actuels de la carte">Cadrage courant</button><button data-camrev="${k}" ${mod ? '' : 'disabled'}>${o ? 'Origine' : 'Supprimer'}</button></div>`);
    }
    h.push(`<div class="row"><button id="bCamAdd" ${C.length >= NL().cams ? 'disabled' : ''}>Ajouter une caméra (cadrage courant)</button></div><p class="note">« Cadrage courant » : prend la position et le zoom actuels de la carte (déplacer et zoomer la carte d'abord). Une caméra venant de SITE ne se supprime pas : seul son cadrage revient à l'origine.</p>`);
    return h.join('');
  }
  function bindExploitation() {
    const B = $('explBox');
    for (const el of B.querySelectorAll('[data-n]')) el.addEventListener('change', () => { const v = Math.round(+el.value); if (!isFinite(v)) return; X.setSite(el.dataset.n.split('.'), v); });
    for (const el of B.querySelectorAll('[data-arr]')) el.addEventListener('change', () => { // tableau de nombres (poste de maintenance) : écrit en entier
      const p = el.dataset.arr.split('.'), n = 2, ins = [...B.querySelectorAll(`[data-arr="${el.dataset.arr}"]`)], v = ins.map(i => i.value === '' ? NaN : +i.value);
      if (v.some(x => !isFinite(x))) return; X.setSite(p, v.map(X.R2)); });
    for (const el of B.querySelectorAll('[data-pick]')) el.onclick = () => { el.textContent = 'Cliquer la carte…'; X.pick(q => X.setSite(el.dataset.pick.split('.'), q)); };
    for (const el of B.querySelectorAll('[data-rev]')) el.onclick = () => X.siteChange(s => X.delSite(s, el.dataset.rev.split('.')));
    const camSet = (k, patch) => X.siteChange(s => { if (!s.cams) s.cams = {}; const c = Object.assign({}, E('CAMS.' + k), s.cams[k], patch); s.cams[k] = { label: c.label || k, x: X.R2(c.x), z: X.R2(c.z), s: X.R2(c.s) }; const o = (base(['cams']) || {})[k]; if (o && X.same(o, s.cams[k])) delete s.cams[k]; });
    for (const el of B.querySelectorAll('[data-cam]')) el.addEventListener('change', () => { const [k, f] = el.dataset.cam.split('.'); if (f === 'label') { const v = el.value.trim(); if (v) camSet(k, { label: v }); return; } const v = +el.value; if (!isFinite(v)) return; camSet(k, { [f]: f === 's' ? Math.max(NL().camS[0], Math.min(NL().camS[1], v)) : v }); });
    const take = () => { const c = E('cam'); return { x: c.x, z: c.z, s: c.s }; };
    for (const el of B.querySelectorAll('[data-camtake]')) el.onclick = () => camSet(el.dataset.camtake, take());
    for (const el of B.querySelectorAll('[data-camrev]')) el.onclick = () => X.siteChange(s => { if (s.cams) delete s.cams[el.dataset.camrev]; });
    const ba = $('bCamAdd'); if (ba) ba.onclick = () => { const t = take(); let i = 1; const ex = E('Object.keys(CAMS)'); while (ex.includes('cam' + i)) i++; const k = 'cam' + i; X.siteChange(s => { if (!s.cams) s.cams = {}; s.cams[k] = { label: 'Caméra ' + i, x: X.R2(t.x), z: X.R2(t.z), s: X.R2(Math.max(NL().camS[0], Math.min(NL().camS[1], t.s))) }; }); };
  }
  T2ZEditeur.section({ id: 'secExpl', titre: 'Exploitation', avant: 'secLook', box: 'explBox',
    panel(x) { X = x; try { $('explBox').innerHTML = exploitationHTML(); bindExploitation(); } catch (e) { $('explBox').innerHTML = '<p class="err">Section « Exploitation » illisible : ' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); } },
    contexte(x) { X = x; const c = {}; try { c.jobs = E('Object.keys(JOBS)'); } catch (e) { } return c; } });

  // ── Lieu : horaires d'ouverture, communs à toutes les attractions du lieu (lieux/<type>/<lieu>/lieu.js) ──
  let lieu = null, lieuSite = '', msg = '';
  const hm = v => { const m = /^(\d{1,2}):(\d{2})$/.exec(v || ''); return m ? +m[1] * 60 + +m[2] : NaN; };
  const lieuId = () => X.site().split('/').slice(0, 2).join('/');
  async function loadLieu() { const id = lieuId(); if (lieuSite === id && lieu) return; lieuSite = id; lieu = null; try { lieu = await X.api('/api/lieu/' + id); } catch (e) { lieu = { error: 'lecture impossible' }; } msg = ''; render(); }
  function render() {
    const B = $('lieuBox'); if (!B) return; const id = lieuId(), H = (lieu && lieu.lieu && lieu.lieu.hours) || null, d = E('({open:T_OPEN,close:T_CLOSE})'), t = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const open = H ? H.open : t(d.open), close = H ? H.close : t(d.close), ok = hm(close) - hm(open) >= S.LIEU_MIN;
    B.innerHTML = `<p class="note warn">Ce réglage vaut pour <b>tout le lieu « ${esc(id)} »</b> : toutes ses attractions ouvrent et ferment aux mêmes heures. Il s'écrit dans <code>lieux/${esc(id)}/lieu.js</code>, pas dans le <code>game.js</code> de l'attraction : « Enregistrer » ci-dessous est distinct du bouton Enregistrer du haut.</p>
      <div class="fld${H ? ' mod' : ''}"><span>Ouverture</span><input id="hOpen" type="time" value="${open}"><span>Fermeture</span><input id="hClose" type="time" value="${close}"><span class="orig">origine : 10:00 à 19:00 (défaut du moteur)</span></div>
      <p class="note${ok ? '' : ' err'}">${ok ? 'L\'horloge du jeu tourne de l\'ouverture à la fermeture puis repart à l\'ouverture ; elle règle aussi les salaires, la courbe d\'affluence et le bilan.' : 'Ouverture de ' + (S.LIEU_MIN / 60) + ' h au moins (ESTIMÉ).'} ${lieu && lieu.error ? '<span class="err">' + esc(lieu.error) + '</span>' : ''}</p>
      <div class="row"><button id="bLieuSave" class="go" ${ok ? '' : 'disabled'}>Enregistrer les horaires du lieu</button><button id="bLieuRev" ${H ? '' : 'disabled'}>Origine (retirer le réglage)</button></div><p class="note" id="lieuMsg">${esc(msg)}</p>`;
    const chg = () => { const o = $('hOpen').value, c = $('hClose').value; lieu = Object.assign({}, lieu, { lieu: { hours: { open: o, close: c } } }); const okk = hm(c) - hm(o) >= S.LIEU_MIN; $('bLieuSave').disabled = !okk; };
    $('hOpen').onchange = $('hClose').onchange = chg;
    $('bLieuSave').onclick = () => save({ hours: { open: $('hOpen').value, close: $('hClose').value } });
    $('bLieuRev').onclick = () => save({});
  }
  async function save(L) {
    const id = lieuId(); try {
      const r = await fetch('/api/lieu/' + id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lieu: L }) }).then(x => x.json());
      if (r.errors) { msg = 'Refusé : ' + r.errors.join(' ; '); render(); return; }
      lieu = r; msg = 'Enregistré : ' + r.written + ' (toutes les attractions du lieu). Recharger le jeu pour voir les nouveaux horaires.'; render(); X.reloadPreview();
    } catch (e) { msg = 'Écriture impossible : ' + e.message; render(); }
  }
  T2ZEditeur.section({ id: 'secLieu', titre: 'Lieu', avant: 'secLook', box: 'lieuBox', panel(x) { X = x; if (lieuSite !== lieuId()) loadLieu(); else render(); } });

  // ── Décors images (propriétaire 03/12) : GAME.decors=[{id, src, x, z, w, h, angle, haut, rang?}] (editor/schema.js, dessin et ombre : engine/noyau/decor.js). WYSIWYG seul :
  // ajouter (fichier SVG / PNG choisi, copié dans img/decors/ du dépôt de jeu par le serveur, POST /api/decors), poser par un clic sur la carte, glisser (déplacer), coins
  // (redimensionner, proportions gardées, coin opposé fixe), rond (tourner) ; fenêtre au clic : hauteur et niveau par un choix, supprimer. Le moteur relit GAME.decors à chaque image.
  const DW0 = 6, CRN = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; // DW0 : largeur d'une image posée, en m (ESTIMÉ ; on la redimensionne ensuite sur la carte)
  let dMsg = '', dHit = null, dDrag = null, dPend = null;
  const decs = () => Array.isArray(X.GM().decors) ? X.GM().decors : [], dOf = id => decs().find(d => d.id === id);
  const dH = d => d.h > 0 ? d.h : (() => { try { return E('(d=>decorH(d,decorImg(d.src)))(GM.decors.find(q=>q.id===' + JSON.stringify(d.id) + '))'); } catch (e) { return d.w; } })();
  const dPt = (d, l) => { const t = (+d.angle || 0) * Math.PI / 180; return [d.x + l[0] * Math.cos(t) - l[1] * Math.sin(t), d.z + l[0] * Math.sin(t) + l[1] * Math.cos(t)]; };
  const dLoc = (d, p) => { const t = (+d.angle || 0) * Math.PI / 180, dx = p[0] - d.x, dz = p[1] - d.z; return [dx * Math.cos(t) + dz * Math.sin(t), -dx * Math.sin(t) + dz * Math.cos(t)]; };
  const dRot = (d, s) => dPt(d, [0, -dH(d) / 2 - Math.max(1.4, 26 / s)]); // poignée de rotation : au-dessus du haut de l'image
  const dSel = () => { const s = X.getSel(); return s && s.t === 'secDecor' ? dOf(s.id) : null; };
  const dSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
  const HAUTS = () => S.DEC.haut0, hautTxt = v => v ? fr(v) + ' m' : 'au sol (pas d\'ombre)';
  function dRatio(file, url) { // proportions de l'image : taille propre, sinon viewBox ou width / height du SVG ; 1 à défaut
    return new Promise(ok => { const im = new Image(); im.onload = () => { if (im.naturalWidth && im.naturalHeight) return ok(im.naturalHeight / im.naturalWidth); fromSvg(); }; im.onerror = fromSvg; im.src = url;
      function fromSvg() { if (!/\.svg$/i.test(file.name)) return ok(1); file.text().then(t => { const v = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(t); ok(v && +v[1] > 0 ? +v[2] / +v[1] : 1); }, () => ok(1)); } }); }
  async function dUpload(file) {
    dMsg = 'Copie de « ' + file.name + ' »…'; X.panel();
    try {
      const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, '')); r.onerror = () => ko(r.error); r.readAsDataURL(file); });
      const r = await fetch('/api/decors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: file.name, data: b64 }) }).then(x => x.json());
      if (!r.src) { dMsg = 'Refusé : ' + (r.errors || [r.error]).join(' ; '); X.panel(); return; }
      const ratio = await dRatio(file, '/' + r.src);
      dPend = { src: r.src, ratio }; dMsg = 'Image copiée dans ' + r.src + '. Cliquer sur la carte pour la poser.'; X.panel();
      X.pick(q => { const p = dPend; dPend = null; if (!p) return; const M = X.GM(); if (!Array.isArray(M.decors)) M.decors = []; let n = 1; while (dOf('d' + n)) n++;
        const h = X.R2(Math.max(S.DEC.size[0], Math.min(S.DEC.size[1], DW0 * p.ratio)));
        M.decors.push({ id: 'd' + n, src: p.src, x: q[0], z: q[1], w: DW0, h, angle: 0, haut: 0 }); dMsg = ''; X.setSel({ t: 'secDecor', id: 'd' + n }); X.panel(); X.openSel(); });
    } catch (e) { dMsg = 'Copie impossible : ' + e.message; X.panel(); }
  }
  function dDel(id) { const M = X.GM(), i = decs().findIndex(d => d.id === id); if (i < 0) return; M.decors.splice(i, 1); if (!M.decors.length) delete M.decors; X.setSel(null); X.closeSel(); X.panel(); }
  function decorsHTML() {
    const L = decs();
    return `<p class="note">Images de décor (statue, enseigne, objet du parc) : fichier <b>SVG</b> ou <b>PNG transparent</b>, copié dans <code>img/decors/</code> du dépôt de jeu, posé par un clic sur la carte. Glisser l'image pour la déplacer, un coin pour la redimensionner (proportions gardées), le rond pour la tourner ; clic : hauteur (ombre portée calculée par le jeu selon le soleil et la météo) et suppression.</p>
      <div class="row"><button id="bDecAdd" class="go">${dPend ? 'Cliquer la carte… (annuler)' : 'Ajouter une image (SVG ou PNG)'}</button><input type="file" id="decFile" accept=".svg,.png,image/svg+xml,image/png" hidden></div>
      ${dMsg ? `<p class="note" id="decMsg">${esc(dMsg)}</p>` : ''}
      <div id="decList">${L.length ? L.map(d => `<div class="it" data-dec="${esc(d.id)}"><span class="k">${esc(d.id)} : ${esc(d.src.replace(/^img\/decors\//, ''))}</span><span class="tag">${hautTxt(d.haut)}</span></div>`).join('') : '<p class="note">Aucune image.</p>'}</div>`;
  }
  function bindDecors() {
    const B = $('decorBox'); if (!B) return;
    $('bDecAdd').onclick = () => { if (dPend) { dPend = null; dMsg = ''; X.pick(null); X.panel(); return; } $('decFile').click(); };
    $('decFile').onchange = () => { const f = $('decFile').files[0]; if (f) dUpload(f); };
    for (const el of B.querySelectorAll('[data-dec]')) el.onclick = () => { const d = dOf(el.dataset.dec); if (!d) return; X.setSel({ t: 'secDecor', id: d.id }); X.focus(d.x, d.z); X.panel(); X.openSel(); };
  }
  T2ZEditeur.section({ id: 'secDecor', titre: 'Décors images', avant: 'secLook', box: 'decorBox',
    panel(x) { X = x; $('decorBox').innerHTML = decorsHTML(); bindDecors(); },
    hit(p, tol, x) { X = x; const L = decs(); if (!L.length) return; const s = E('cam').s, d0 = dSel();
      if (d0) { const r = dRot(d0, s); if (Math.hypot(p[0] - r[0], p[1] - r[1]) < tol) return (dHit = { p, id: d0.id, m: 'rot' }, { t: 'secDecor', id: d0.id, m: 'rot' });
        const h = dH(d0); for (let i = 0; i < 4; i++) { const q = dPt(d0, [CRN[i][0] * d0.w / 2, CRN[i][1] * h / 2]); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol) return (dHit = { p, id: d0.id, m: 'c' + i }, { t: 'secDecor', id: d0.id, m: 'c' + i }); } }
      try { if (E('gateList()').some(g => dSeg(p, g.g.h, g.g.a) < tol)) return; } catch (e) { } // une barrière de file sur l'image : elle garde le clic
      const inD = d => { const l = dLoc(d, p); return Math.abs(l[0]) <= d.w / 2 && Math.abs(l[1]) <= dH(d) / 2; };
      const top = d0 && inD(d0) ? d0 : L.slice().sort((a, b) => (a.rang || 0) - (b.rang || 0) || (a.haut || 0) - (b.haut || 0)).reverse().find(inD); // image du dessus (même ordre que le moteur)
      if (top) { dHit = { p, id: top.id, m: 'move' }; return { t: 'secDecor', id: top.id, m: 'move' }; } },
    drag(p, x) { X = x; const s = X.getSel(), d = s && dOf(s.id); if (!d || !dHit || dHit.id !== d.id) return;
      if (!dDrag) dDrag = { p0: dHit.p, m: dHit.m, o: { x: d.x, z: d.z, w: d.w, h: dH(d), angle: +d.angle || 0 } };
      const o = dDrag.o, m = dDrag.m, R2 = X.R2;
      if (m === 'move') { d.x = R2(o.x + p[0] - dDrag.p0[0]); d.z = R2(o.z + p[1] - dDrag.p0[1]); }
      else if (m === 'rot') { d.angle = Math.round((((Math.atan2(p[1] - o.z, p[0] - o.x) * 180 / Math.PI + 90) % 360 + 540) % 360 - 180) * 10) / 10; }
      else { const [sx, sz] = CRN[+m[1]], Q = dPt(o, [-sx * o.w / 2, -sz * o.h / 2]), C = dPt(o, [sx * o.w / 2, sz * o.h / 2]), L0 = Math.hypot(C[0] - Q[0], C[1] - Q[1]) || 1, u = [(C[0] - Q[0]) / L0, (C[1] - Q[1]) / L0];
        const k = Math.max(S.DEC.size[0] / Math.min(o.w, o.h), Math.min(S.DEC.size[1] / Math.max(o.w, o.h), ((p[0] - Q[0]) * u[0] + (p[1] - Q[1]) * u[1]) / L0)); // coin opposé fixe, proportions gardées
        Object.assign(d, { w: R2(o.w * k), h: R2(o.h * k), x: R2(Q[0] + u[0] * L0 * k / 2), z: R2(Q[1] + u[1] * L0 * k / 2) }); } },
    end() { dDrag = null; },
    tap() { dDrag = null; },
    draw(P, oc, x) { X = x; const L = decs(); if (!L.length) return; const s = E('cam').s, d0 = dSel();
      for (const d of L) { const on = d === d0, h = dH(d), C = CRN.map(c => P(...dPt(d, [c[0] * d.w / 2, c[1] * h / 2])));
        oc.strokeStyle = '#b6e36b'; oc.lineWidth = on ? 2.5 : 1.2; oc.setLineDash(on ? [] : [5, 4]); oc.beginPath(); C.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.stroke(); oc.setLineDash([]);
        if (!on) continue;
        const t = P(...dPt(d, [0, -h / 2])), r = P(...dRot(d, s)); oc.beginPath(); oc.moveTo(t[0], t[1]); oc.lineTo(r[0], r[1]); oc.stroke();
        oc.fillStyle = '#b6e36b'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(r[0], r[1], 6, 0, 7); oc.fill(); oc.stroke();
        oc.fillStyle = '#fff'; for (const q of C) { oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10); } } },
    selHTML(x) { X = x; const d = dSel(); if (!d) return '<span class="err">Image introuvable.</span>';
      const H = HAUTS().includes(d.haut) ? HAUTS() : HAUTS().concat([d.haut]).sort((a, b) => a - b);
      return `<div><b>Décor image ${esc(d.id)}</b> <span class="tag">${esc(d.src.replace(/^img\/decors\//, ''))}</span></div>
        <p class="note">Glisser l'image pour la déplacer, un coin (carré blanc) pour la redimensionner, le rond pour la tourner. Taille actuelle : ${fr(d.w)} x ${fr(dH(d))} m.</p>
        <div class="fld"><span>Hauteur de l'objet (ombre)</span><select id="decHaut">${H.map(v => `<option value="${v}" ${v === d.haut ? 'selected' : ''}>${hautTxt(v)}</option>`).join('')}</select></div>
        <div class="fld"><span>Niveau (dessiné au-dessus des niveaux inférieurs)</span><select id="decRang">${[0, 1, 2, 3, 4, 5].map(v => `<option value="${v}" ${v === (d.rang || 0) ? 'selected' : ''}>${v ? 'niveau ' + v : 'sol (niveau 0, comme la voie sans niveau)'}</option>`).join('')}</select></div>
        <div class="row"><button id="bDecDel" class="bad">Supprimer l'image</button></div>`; },
    selBind(x) { X = x; const d = dSel(); if (!d) return;
      $('decHaut').onchange = () => { d.haut = +$('decHaut').value; X.panel(); };
      $('decRang').onchange = () => { const v = +$('decRang').value; if (v) d.rang = v; else delete d.rang; X.panel(); };
      $('bDecDel').onclick = () => dDel(d.id); },
    ed(x) { X = x; return { decors: { list: () => JSON.parse(JSON.stringify(decs())), sel: id => { X.setSel({ t: 'secDecor', id }); X.panel(); }, rot: id => dRot(dOf(id), E('cam').s), corner: (id, i) => { const d = dOf(id); return dPt(d, [CRN[i][0] * d.w / 2, CRN[i][1] * dH(d) / 2]); } } }; } });
})();
