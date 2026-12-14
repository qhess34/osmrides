'use strict';
/* Sections de l'éditeur communes à tous les types (docs/ARCHITECTURE.md D9, D14, osmrides#53) : objectif (onglet « Général » de la fenêtre « Attraction »), postes de maintenance
   (poignées sur la carte ; caméras : « Vue, limites et caméras », editeur-vue.js ; chaque réglage garde la valeur de SITE tant qu'on n'y touche pas, bouton « Origine »), « Décors images ». Les horaires du lieu sont dans l'écran « Jeu » (editor/jeu.js).
   Chargé par editor/editor.js (GET /api/couches) ; X = outils de l'éditeur. */
(function () {
  let X = null; const S = window.T2ZSchema, $ = id => document.getElementById(id), E = s => X.E(s), esc = s => X.esc(s), NL = () => S.NL;
  const fr = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const SB = () => E('typeof SITE_LIEU==="object"?Object.assign({},SITE_BASE,SITE_LIEU):SITE_BASE'), cur = p => X.pth(X.GM().site || {}, p), base = p => X.pth(SB(), p), eff = (p, d) => { const v = cur(p); return v !== undefined ? v : base(p) !== undefined ? base(p) : d; };
  // Objectif (GAME.site.goal) : onglet « Général » de la fenêtre « Attraction » (editor/editor.js), curseur borné à pas fixe (aucune valeur à saisir)
  function goalHTML() {
    const goal = eff(['goal'], 400), T = E('({open:T_OPEN,close:T_CLOSE})'), L = NL().goal, mod = cur(['goal']) !== undefined;
    return `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div><span>Objectif : passagers par plage d'ouverture</span> : <b data-gv>${goal}</b></div>
      <input data-n="goal" type="range" min="${L[0]}" max="${L[1]}" step="10" value="${goal}" aria-label="Objectif" style="width:100%">
      <div class="row" style="margin-top:2px;align-items:center"><span class="orig" style="flex:1">origine : ${esc(base(['goal']) !== undefined ? base(['goal']) : '400 (défaut du moteur)')}${E('typeof SITE_LIEU==="object"&&SITE_LIEU.goal!==SITE_BASE.goal') ? ' (objectif commun du lieu)' : ''}</span><button data-rev="goal" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div></div>
      <p class="note">Sert au bilan (« excellente exploitation » au-delà de l'objectif par heure sur la plage ${Math.floor(T.open / 60)} h à ${Math.floor(T.close / 60)} h ; les horaires et l'objectif commun se règlent dans la page du lieu, écran « Jeu » ; l'objectif réglé ici prime). Bornes ${L[0]} à ${L[1]} (ESTIMÉES).</p>`;
  }
  function goalBind(B) {
    const r = B.querySelector('[data-n="goal"]'), lab = B.querySelector('[data-gv]'); if (!r) return;
    r.oninput = () => { if (lab) lab.textContent = r.value; };
    r.onchange = () => { const v = Math.round(+r.value); if (isFinite(v)) X.setSite(['goal'], v); };
    const o = B.querySelector('[data-rev="goal"]'); if (o) o.onclick = () => X.siteChange(s => X.delSite(s, ['goal']));
  }
  /* Postes de maintenance (GAME.site.jobsites = {<travail>: [x, z]}, propriétaire 14/12 : plus de coordonnées à saisir) : un carré par poste sur la carte (les travaux au même endroit
     partagent un poste), glissé pour le déplacer (écrit au lâcher : reconstruction discrète) ; origine = SITE, ou le poste du lieu le plus proche (page du lieu, écran « Jeu ») ; clic = fenêtre : travaux, « Déplacer au prochain clic »,
     « Origine », « Supprimer le poste » (seulement un poste ajouté dans l'éditeur : un travail de SITE garde toujours un poste). Travail sans poste : « Poser un poste » (bloc « Ajouter »). */
  let jHit = null, jTmp = null;
  const jobs = () => { try { return E('Object.keys(JOBS)'); } catch (e) { return []; } };
  const jLab = j => { try { return E('JOBS.' + j + '.label'); } catch (e) { return j; } };
  function postes() { const P = []; for (const j of jobs()) { const v = eff(['jobsites', j], null); if (!Array.isArray(v)) continue; const k = v[0].toFixed(2) + ',' + v[1].toFixed(2);
    let q = P.find(o => o.k === k); if (!q) P.push(q = { k, x: v[0], z: v[1], jobs: [] }); q.jobs.push(j); } return P; }
  const posteOf = j => postes().find(q => q.jobs.includes(j));
  const jSel = () => { const s = X.getSel(); return s && s.t === 'secExpl' ? posteOf(s.j) : null; };
  function jWrite(L, q) { X.siteChange(s => { for (const j of L) { const b = base(['jobsites', j]), v = q && [X.R2(q[0]), X.R2(q[1])];
    if (!v || (b && b[0] === v[0] && b[1] === v[1])) { if (s.jobsites) delete s.jobsites[j]; } else { s.jobsites = s.jobsites || {}; s.jobsites[j] = v; } } }); }
  T2ZEditeur.section({ id: 'secExpl', bloc: 'ajout', box: 'explBox',
    panel(x) { X = x; const B = $('explBox'); if (!B) return; const L = jobs().filter(j => !Array.isArray(eff(['jobsites', j], null)));
      B.innerHTML = L.length ? `<div class="row"><button id="bJobAdd">Poser un poste de maintenance</button></div><p class="note">Sans poste : ${L.map(j => esc(jLab(j))).join(', ')}. Cliquer ensuite sur la carte.</p>` : '';
      const b = $('bJobAdd'); if (b) b.onclick = () => { b.textContent = 'Cliquer la carte…'; X.pick(q => jWrite(L, q)); }; },
    onglets(x) { X = x; return [{ id: 'gen', titre: 'Général', ordre: 11, si: true, html: goalHTML, bind: goalBind }]; },
    hit(p, tol, x) { X = x; for (const q of postes()) if (Math.hypot(p[0] - q.x, p[1] - q.z) < tol * .8) { jHit = { p, j: q.jobs[0], x: q.x, z: q.z }; return { t: 'secExpl', j: q.jobs[0], m: 'move' }; } }, // poignée (carré) : avant les objets étendus
    drag(p, x) { X = x; if (!jHit) return; jTmp = { j: jHit.j, x: jHit.x + p[0] - jHit.p[0], z: jHit.z + p[1] - jHit.p[1] }; },
    end(d, x) { X = x; const t = jTmp, q = t && posteOf(t.j); jTmp = null; jHit = null; if (q) jWrite(q.jobs, [t.x, t.z]); },
    tap(d, x) { X = x; jTmp = null; jHit = null; },
    draw(P, oc, x) { X = x; const s = jSel(), sc = E('cam').s;
      for (const q of postes()) { const on = s && s.k === q.k, t = jTmp && q.jobs.includes(jTmp.j) ? jTmp : q, c = P(t.x, t.z);
        oc.fillStyle = on ? '#d9c08a' : '#a89470'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.fillRect(c[0] - 5, c[1] - 5, 10, 10); oc.strokeRect(c[0] - 5, c[1] - 5, 10, 10);
        if (sc > 2.2 || on) { const n = 'maintenance' + (q.jobs.length > 1 ? ' (' + q.jobs.length + ')' : ''); oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeText(n, c[0] + 8, c[1] + 14); oc.fillStyle = on ? '#d9c08a' : '#b8a888'; oc.fillText(n, c[0] + 8, c[1] + 14); } } },
    selHTML(x) { X = x; const q = jSel(); if (!q) return '<span class="err">Poste introuvable.</span>';
      const mod = q.jobs.some(j => cur(['jobsites', j]) !== undefined), site = q.jobs.some(j => base(['jobsites', j]));
      return `<div><b>Poste de maintenance</b> <span class="tag ${mod ? 't-ovr">déplacé' : 't-est">origine'}</span></div>
        <p class="note">Les techniciens s'y tiennent pendant : ${q.jobs.map(j => esc(jLab(j))).join(', ')}. Glisser le carré sur la carte pour le déplacer (le jeu se reconstruit au lâcher).</p>
        <div class="row"><button id="jMove" class="go">Déplacer au prochain clic sur la carte</button><button id="jRev" ${mod ? '' : 'disabled'} title="Revenir à la position d'origine">Origine</button><button id="jDel" class="bad" ${site ? 'disabled title="Un travail de l\'attraction garde toujours un poste : le déplacer, ou Origine"' : ''}>Supprimer le poste</button></div>`; },
    selBind(x) { X = x; const q = jSel(); if (!q) return; const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
      on('jMove', () => { X.closeSel(); X.pick(p => jWrite(q.jobs, p)); });
      on('jRev', () => X.siteChange(s => { for (const j of q.jobs) X.delSite(s, ['jobsites', j]); }));
      on('jDel', () => { X.setSel(null); X.closeSel(); jWrite(q.jobs, null); }); },
    contexte(x) { X = x; const c = {}; try { c.jobs = E('Object.keys(JOBS)'); } catch (e) { } return c; },
    ed(x) { X = x; return { postes: () => postes() }; } });

  // Horaires, objectif commun et postes de maintenance du lieu (lieux/<type>/<lieu>/lieu.js) : page du lieu, écran « Jeu » de l'éditeur (editor/jeu.js), plus dans l'éditeur d'une attraction.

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
  T2ZEditeur.section({ id: 'secDecor', bloc: 'ajout', sous: 'Décors images', box: 'decorBox',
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
