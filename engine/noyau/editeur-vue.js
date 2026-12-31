'use strict';
/* Section « Vue, limites et caméras » de l'éditeur (osmrides#53 ; caméras : osmrides#74 / #57 point 6, propriétaire 10/12 : « caméras et limites de la carte en WYSIWYG, pour chaque attraction ») :
   - cadrage de départ (rectangle vert, GAME.site.view {x, z, w, h}) et limites de la carte (rectangle ambre, GAME.site.view.bounds) posés sur la carte : glisser le cadrage pour le déplacer, un coin
     pour le dimensionner ; glisser un coin des limites pour les dimensionner, la poignée du haut pour les déplacer. Une limite ne peut pas exclure le circuit, la gare, la file ni la sortie
     (l'éditeur ramène la limite et l'avertit ; le moteur corrige aussi : carte.js vueCorrige). Boutons « Emprise de l'attraction » (circuit, gare, file, sortie + marge du moteur), « Autour du circuit »
     (circuit + 30 m, ESTIMÉ, élargi à la gare et à la file), « Origine » (retire le réglage, retour à SITE.view) ;
   - caméras (bleu, GAME.site.cams = même format que SITE.cams {label, x, z, s}) : « Ajouter une caméra » = on cadre la carte (déplacer, zoomer) puis « Enregistrer la caméra ici » (nom choisi dans une
     liste proposée ou libre) ; clic sur une caméra (marqueur et son cadre) = fenêtre modale commune : « Aller à cette caméra », « Recadrer ici », renommer, supprimer, « Origine » ; glisser le marqueur
     la déplace, la poignée du coin de son cadre change le zoom. Première modification = toutes les caméras actuelles reprises dans GAME.site.cams (une caméra d'origine supprimée y vaut null).
   Un bouton « Régler sur la carte » par section (propriétaire 31/12 : « c'est pas clair ») : `mode` = 'vue' (cadrage), 'limites' ou 'cams' ; seul l'objet de la section a des poignées et prend la souris,
   les autres restent dessinés en pâle. Limites : un bord (sur toute sa longueur) ou un coin se tire.
   Aucune valeur à saisir (noms libres permis). Écrit au lâcher, appliqué à chaud (limites agrandies : reconstruction discrète) ; chargé par editor/ed/ (GET /api/couches) ; X = outils de l'éditeur. */
(function () {
  let X = null, drag0 = null, tmp = null, ctmp = null, lastHit = null, keep = false, adding = false, nom = '', warn = '', mode = 'vue';
  const $ = id => document.getElementById(id), E = s => X.E(s), esc = s => X.esc(s), MIN = 30, MAXW = 3000, LIM = 5000, SPAN = 10000; // tailles minimale et maximale (m, ESTIMÉES, comme schema-vue.js)
  const NOMS = ['Gare', 'File', 'Lift', 'Sommet', 'Descente', 'Freins', 'Garage', 'Sortie']; // noms proposés pour une caméra (liste de saisie : un nom libre reste permis)
  const on = () => { const s = X && X.getSel(); return !!(s && s.t === 'secCadrage'); };
  const cur = () => JSON.parse(E('JSON.stringify(VIEW)'));
  const V = () => tmp || cur();
  const R = v => X.R2(v), fr = v => String(Math.round(v)).replace('-', '−');
  const cornersV = v => [[v.x - v.w / 2, v.z - v.h / 2], [v.x + v.w / 2, v.z - v.h / 2], [v.x + v.w / 2, v.z + v.h / 2], [v.x - v.w / 2, v.z + v.h / 2]];
  const cornersB = b => [[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]];
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const round = v => ({ x: R(v.x), z: R(v.z), w: R(v.w), h: R(v.h), bounds: v.bounds.map(R) });
  const brute = () => { const e = JSON.parse(E('JSON.stringify(empriseBrute())')); return [Math.floor(e[0]), Math.ceil(e[1]), Math.floor(e[2]), Math.ceil(e[3])]; }; // circuit, gare, file, sortie : que les limites doivent contenir
  const circuit = () => { const P = JSON.parse(E('JSON.stringify(OSM.cps.map(p=>[p[0],p[2]]))')); return [Math.min(...P.map(q => q[0])), Math.max(...P.map(q => q[0])), Math.min(...P.map(q => q[1])), Math.max(...P.map(q => q[1]))]; };
  function contient(v) { const e = brute(), B = v.bounds; // limites ramenées autour du circuit, de la gare et de la file ; centre du cadrage gardé dedans ; vrai si elles ont bougé
    const a = B.slice(); B[0] = Math.min(B[0], e[0]); B[1] = Math.max(B[1], e[1]); B[2] = Math.min(B[2], e[2]); B[3] = Math.max(B[3], e[3]);
    v.x = cl(v.x, B[0], B[1]); v.z = cl(v.z, B[2], B[3]); return a.some((q, i) => q !== B[i]); }
  function fit(v, m) { // zoom de la carte pour voir l'objet réglé (cadrage ou limites) en entier
    try { E('cam.g=null;cam.follow=-1;cam.key="";0'); const c = E('cam'), vw = E('VW'), vh = E('VH'), b = m === 'vue' ? [v.x - v.w / 2, v.x + v.w / 2, v.z - v.h / 2, v.z + v.h / 2] : v.bounds;
      c.x = (b[0] + b[1]) / 2; c.z = (b[2] + b[3]) / 2; c.s = Math.max(.3, Math.min(30, .85 * Math.min(vw / (b[1] - b[0]), vh / (b[3] - b[2])))); } catch (e) { }
  }
  const sel = m => { mode = m; X.setSel({ t: 'secCadrage' }); fit(cur(), m); X.panel(); };
  const regler = m => { warn = ''; adding = false; if (on() && mode === m) { X.setSel(null); X.panel(); } else { sel(m); X.closeSel(); } }; // fenêtre fermée : elle couvrait les poignées ; la sélection les garde

  // ── caméras (GAME.site.cams, même format que SITE.cams) ──
  const NLc = () => X.S.NL;
  const fitS = () => { try { return E('fitS()'); } catch (e) { return 5; } };
  const baseCams = () => JSON.parse(E('JSON.stringify(SITE_BASE.cams||{})'));
  const rc = (c, k) => ({ label: c.label || k, x: R(c.x), z: R(c.z), s: R(cl(c.s > 0 ? c.s : fitS(), NLc().camS[0], NLc().camS[1])) });
  const camsEff = () => JSON.parse(E('JSON.stringify(Object.entries(CAMS).filter(([k])=>k!=="vue").map(([k,c])=>Object.assign({k},c)))')).map(c => Object.assign({ k: c.k }, rc(c, c.k)));
  const camsOn = () => camsEff().map(c => ctmp && ctmp.k === c.k ? Object.assign({}, c, ctmp) : c);
  const camGet = k => camsOn().find(c => c.k === k);
  const vwh = () => { try { return [E('VW'), E('VH')]; } catch (e) { return [900, 600]; } };
  const slug = l => { let s = String(l).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20); if (!/^[a-z]/.test(s)) s = 'cam' + s; if (s === 'vue' || s.startsWith('suivi')) s = 'cam-' + s; return s; };
  const propre = t => String(t).replace(/[<>"\\\u0000-\u001f]/g, '').trim().slice(0, NLc().label);
  function editCams(fn) { // fn(m) modifie la table complète {id: {label, x, z, s}} ; écrite en entier dans GAME.site.cams, retirée si identique à l'origine
    keep = true;
    X.siteChange(s => { const m = {}; for (const c of camsEff()) m[c.k] = { label: c.label, x: c.x, z: c.z, s: c.s }; fn(m);
      const b = baseCams(), out = {}; for (const k of Object.keys(m)) out[k] = rc(m[k], k); for (const k of Object.keys(b)) if (!(k in m)) out[k] = null;
      const ids = Object.keys(b), egal = Object.keys(out).length === ids.length && ids.every(k => out[k] && X.same(rc(b[k], k), out[k]));
      if (egal) delete s.cams; else s.cams = out; }); }
  function nouveauNom() { const pris = camsEff().map(c => c.label); return NOMS.find(n => !pris.includes(n)) || 'Caméra ' + (pris.length + 1); }
  function enregistrer() { const c = E('cam'), label = propre(nom) || nouveauNom(); let id = slug(label), i = 2; const ex = camsEff().map(q => q.k); while (ex.includes(id)) id = slug(label).slice(0, 18) + i++;
    if (ex.length >= NLc().cams) return; editCams(m => { m[id] = { label, x: c.x, z: c.z, s: c.s }; }); adding = false; nom = ''; mode = 'cams'; X.setSel({ t: 'secCadrage', cam: id }); X.panel(); X.openSel(); }
  const camSet = (k, patch) => editCams(m => { if (m[k]) Object.assign(m[k], patch); });

  function infoHTML() {
    const v = cur(), g = (X.GM().site || {}).view, b = E('SITE_BASE.view'), gc = (X.GM().site || {}).cams, C = camsEff(), cs = (X.getSel() || {}).cam;
    const tag = g ? '<span class="tag t-ovr">réglé</span>' : b ? '<span class="tag">SITE.view (origine)</span>' : '<span class="tag t-est">emprise de l\'attraction calculée par le moteur, ESTIMÉE</span>';
    const nomIn = adding ? `<div class="row"><label class="note">Nom de la caméra <input id="bCamNom" list="camNoms" type="text" maxlength="${NLc().label}" style="width:170px" value="${esc(nom || nouveauNom())}"></label><datalist id="camNoms">${NOMS.map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
      <p class="note">Déplacer et zoomer la carte pour cadrer la vue voulue, puis enregistrer : la caméra prend le centre et le zoom de la carte.</p>
      <div class="row"><button id="bCamSave" class="go">Enregistrer la caméra ici</button><button id="bCamCancel">Annuler</button></div>` : '';
    const btn = (id, m) => `<button id="${id}"${on() && mode === m ? ' class="go"' : ''}>${on() && mode === m ? 'Terminer' : 'Régler sur la carte'}</button>`;
    return `${warn ? `<p class="note" id="vueWarn"><b>${esc(warn)}</b></p>` : ''}
      <h3>Cadrage de départ <b style="color:#3ee0b0">(vert)</b></h3>
      <p class="note">${tag} Ce que la carte montre à l'ouverture : ${fr(v.w)} × ${fr(v.h)} m, centre (${fr(v.x)} ; ${fr(v.z)}). Glisser le rectangle le déplace, un coin le dimensionne (${MIN} à ${MAXW} m, ESTIMÉ).</p>
      <div class="row">${btn('bVueSel', 'vue')}</div>
      <h3>Limites de la carte <b style="color:#f2c14e">(ambre)</b></h3>
      <p class="note">On ne peut pas sortir de ce rectangle : x de ${fr(v.bounds[0])} à ${fr(v.bounds[1])}, z de ${fr(v.bounds[2])} à ${fr(v.bounds[3])} m. Tirer un bord ou un coin ; le losange du haut le déplace. Il contient toujours le circuit, la gare et la file.</p>
      <div class="row">${btn('bVueLim', 'limites')}<button id="bVueEmp" title="Circuit, gare, file et sortie, avec la marge du moteur">Emprise de l'attraction</button><button id="bVueCir" title="Le circuit et 30 m autour, sans jamais exclure la gare ni la file">Autour du circuit</button></div>
      <div class="row"><button id="bVueRev" ${g ? '' : 'disabled'} title="Retire le cadrage et les limites réglés dans l'éditeur">Origine du cadrage et des limites</button></div>
      <h3>Caméras <b style="color:#5aa9ff">(bleu)</b></h3>
      <p class="note">Glisser un marqueur déplace la caméra, le coin de son cadre change le zoom ; cliquer un marqueur ouvre sa fenêtre.</p>
      <div class="row">${btn('bCamSel', 'cams')}</div>
      <div class="row">${C.map(c => `<button data-cam="${esc(c.k)}"${cs === c.k ? ' class="go"' : ''}>${esc(c.label)}</button>`).join('') || '<span class="note">Aucune caméra.</span>'}</div>
      ${nomIn}<div class="row">${adding ? '' : `<button id="bCamAdd" ${C.length >= NLc().cams ? 'disabled' : ''}>Ajouter une caméra</button>`}<button id="bCamRev" ${gc ? '' : 'disabled'} title="Retire les caméras réglées dans l'éditeur">Origine des caméras</button></div>`;
  }
  function ecrireVue(v) { keep = true; X.setSite(['view'], round(v)); }
  function bind() {
    $('bVueSel').onclick = () => regler('vue'); $('bVueLim').onclick = () => regler('limites'); $('bCamSel').onclick = () => regler('cams');
    $('bVueEmp').onclick = () => { warn = ''; let e = null; try { e = JSON.parse(E('JSON.stringify(vueEmprise())')); } catch (er) { } if (e) { const v = cur(); v.bounds = e.bounds; contient(v); ecrireVue(v); } };
    $('bVueCir').onclick = () => { warn = ''; const c = circuit(), v = cur(), m = 30; v.bounds = [Math.floor(c[0] - m), Math.ceil(c[1] + m), Math.floor(c[2] - m), Math.ceil(c[3] + m)]; contient(v); ecrireVue(v); };
    $('bVueRev').onclick = () => { warn = ''; keep = on(); X.siteChange(s => X.delSite(s, ['view'])); };
    for (const el of $('cadrageBox').querySelectorAll('[data-cam]')) el.onclick = () => { warn = ''; adding = false; const k = el.dataset.cam, c = camGet(k); mode = 'cams'; X.setSel({ t: 'secCadrage', cam: k });
      if (c) { E('cam.g=null;cam.follow=-1;cam.key="";0'); const q = E('cam'); q.x = c.x; q.z = c.z; q.s = Math.min(q.s, 6); } X.panel(); X.openSel(); }; // carte centrée sur la caméra, sa fenêtre ouverte
    const ba = $('bCamAdd'); if (ba) ba.onclick = () => { warn = ''; adding = true; nom = ''; mode = 'cams'; X.setSel({ t: 'secCadrage' }); X.panel(); X.openSel(); }; // fenêtre gardée (bloc et « Enregistrer la caméra ici » dedans), la carte reste libre derrière
    const bn = $('bCamNom'); if (bn) bn.oninput = () => { nom = bn.value; };
    const bs = $('bCamSave'); if (bs) bs.onclick = () => { nom = $('bCamNom').value; enregistrer(); };
    const bc = $('bCamCancel'); if (bc) bc.onclick = () => { adding = false; nom = ''; X.panel(); };
    $('bCamRev').onclick = () => { keep = true; X.siteChange(s => { delete s.cams; }); };
  }
  function camHTML(k) {
    const c = camGet(k); if (!c) return '<span class="err">Caméra introuvable.</span>';
    const b = baseCams()[k], mod = !b || !X.same(rc(b, k), rc(c, k)), g = (X.GM().site || {}).cams;
    return `<div><b>Caméra « ${esc(c.label)} »</b> <span class="tag ${g && g[k] ? 't-ovr' : 't-est'}">${b ? (g && g[k] && mod ? 'réglée' : 'origine') : 'ajoutée'}</span></div>
      <p class="note">Le cadre bleu est ce que la caméra montre. Glisser le marqueur la déplace, la poignée au coin du cadre change le zoom ; « Recadrer ici » reprend la vue de la carte.</p>
      <div class="row"><button id="cGo" class="go">Aller à cette caméra</button><button id="cHere">Recadrer ici</button></div>
      <div class="row"><label class="note">Nom <input id="cNom" type="text" maxlength="${NLc().label}" style="width:170px" value="${esc(c.label)}"></label></div>
      <div class="row"><button id="cDel" class="bad">Supprimer la caméra</button><button id="cRev" ${b && mod ? '' : 'disabled'}>Origine</button></div>`;
  }
  function camBind(k) {
    const c = camGet(k); if (!c) return;
    $('cGo').onclick = () => { try { E('setCam(' + JSON.stringify(k) + ')'); } catch (e) { } };
    $('cHere').onclick = () => { const q = E('cam'); camSet(k, { x: q.x, z: q.z, s: q.s }); X.panel(); X.openSel(); };
    $('cNom').onchange = () => { const l = propre($('cNom').value); if (l) { camSet(k, { label: l }); X.panel(); } };
    $('cDel').onclick = () => { editCams(m => { delete m[k]; }); X.setSel({ t: 'secCadrage' }); X.closeSel(); X.panel(); };
    $('cRev').onclick = () => { const b = baseCams()[k]; if (b) { camSet(k, rc(b, k)); X.panel(); X.openSel(); } };
  }

  T2ZEditeur.section({ id: 'secCadrage', bloc: 'acces', sous: 'Vue, limites et caméras', box: 'cadrageBox', fenetre: s => !s.cam, // réglage sur la carte : le bloc reste dans la fenêtre (pas dans celle d'une caméra)
    panel(x) { X = x; if (keep) { keep = false; if (!X.getSel()) X.setSel({ t: 'secCadrage' }); } // sélection rendue après une reconstruction (limites agrandies) ; à chaud, elle n'a pas bougé
      try { $('cadrageBox').innerHTML = infoHTML(); bind(); } catch (e) { $('cadrageBox').innerHTML = '<p class="err">Section « Vue, limites et caméras » illisible : ' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); } },
    selHTML(x) { X = x; const s = X.getSel(); if (s && s.cam) return camHTML(s.cam);
      return ''; },
    selBind(x) { X = x; const s = X.getSel(); if (s && s.cam && $('cGo')) camBind(s.cam); },
    hit(p, tol, x) { X = x; if (!on()) return null; const v = V(), cs = cornersV(v), bs = cornersB(v.bounds), t = tol * 1.2; let h = null;
      const [vw, vh] = vwh(), s = E('cam').s;
      if (mode === 'cams') for (const c of camsOn().reverse()) { const hw = vw / c.s / 2, hh = vh / c.s / 2; // marqueur au centre (déplacer), poignée du coin bas-droit du cadre (zoom)
        if (!h && Math.hypot(p[0] - (c.x + hw), p[1] - (c.z + hh)) < t) h = { t: 'secCadrage', m: 'camz', cam: c.k };
        if (!h && Math.hypot(p[0] - c.x, p[1] - c.z) < t) h = { t: 'secCadrage', m: 'cam', cam: c.k }; }
      if (mode === 'vue') cs.forEach((q, i) => { if (!h && Math.hypot(p[0] - q[0], p[1] - q[1]) < t) h = { t: 'secCadrage', m: 'c' + i }; });
      if (mode === 'limites') bs.forEach((q, i) => { if (!h && Math.hypot(p[0] - q[0], p[1] - q[1]) < t) h = { t: 'secCadrage', m: 'b' + i }; });
      if (mode === 'limites' && !h) { const B = v.bounds, dx = p[0] > B[0] - t && p[0] < B[1] + t, dz = p[1] > B[2] - t && p[1] < B[3] + t;
        if (Math.hypot(p[0] - (B[0] + B[1]) / 2, p[1] - B[2]) < t) h = { t: 'secCadrage', m: 'bm' };
        else { const i = [dz && Math.abs(p[0] - B[0]) < t * .7, dz && Math.abs(p[0] - B[1]) < t * .7, dx && Math.abs(p[1] - B[2]) < t * .7, dx && Math.abs(p[1] - B[3]) < t * .7].indexOf(true); if (i >= 0) h = { t: 'secCadrage', m: 'e' + i }; } } // bord tiré : 0 ouest, 1 est, 2 nord, 3 sud
      if (mode === 'vue' && !h && Math.abs(p[0] - v.x) <= v.w / 2 && Math.abs(p[1] - v.z) <= v.h / 2) h = { t: 'secCadrage', m: 'move' };
      lastHit = h ? { p, m: h.m, cam: h.cam } : null; return h; },
    drag(p, x) { X = x; if (!lastHit) return;
      if (lastHit.cam) { const c = camGet(lastHit.cam); if (!c) return; if (!drag0) drag0 = { c0: Object.assign({}, c), p0: lastHit.p, m: lastHit.m };
        if (drag0.m === 'cam') ctmp = { k: c.k, x: R(drag0.c0.x + p[0] - drag0.p0[0]), z: R(drag0.c0.z + p[1] - drag0.p0[1]) };
        else { const [vw, vh] = vwh(), hw = Math.max(Math.abs(p[0] - drag0.c0.x), Math.abs(p[1] - drag0.c0.z) * vw / vh, .5); ctmp = { k: c.k, s: R(cl(vw / (2 * hw), NLc().camS[0], NLc().camS[1])) }; }
        return; }
      if (!drag0) drag0 = { p0: lastHit.p, v0: cur(), m: lastHit.m };
      const v0 = drag0.v0, m = drag0.m, B = v0.bounds, dx = p[0] - drag0.p0[0], dz = p[1] - drag0.p0[1], v = JSON.parse(JSON.stringify(v0)), e = brute(); warn = '';
      if (m === 'move') { v.x = cl(v0.x + dx, B[0], B[1]); v.z = cl(v0.z + dz, B[2], B[3]); }
      else if (m[0] === 'c') { const i = +m[1], o = cornersV(v0)[(i + 2) % 4], sx = i === 0 || i === 3 ? -1 : 1, sz = i < 2 ? -1 : 1; // coin opposé fixe
        const w = cl(sx * (p[0] - o[0]), MIN, MAXW), h = cl(sz * (p[1] - o[1]), MIN, MAXW); v.w = w; v.h = h; v.x = cl(o[0] + sx * w / 2, B[0], B[1]); v.z = cl(o[1] + sz * h / 2, B[2], B[3]); }
      else if (m === 'bm') { const a = Math.min(e[0] - B[0], v0.x - B[0]), b = Math.max(e[1] - B[1], v0.x - B[1]), c = Math.min(e[2] - B[2], v0.z - B[2]), d = Math.max(e[3] - B[3], v0.z - B[3]), ox = cl(dx, b, a), oz = cl(dz, d, c); // déplacer les limites : sans exclure le circuit, la gare, la file ni le cadrage
        if (ox !== dx || oz !== dz) warn = 'Les limites ne peuvent pas exclure le circuit, la gare ni la file.'; v.bounds = [B[0] + ox, B[1] + ox, B[2] + oz, B[3] + oz]; }
      else { const cd = m[0] === 'b', i = +m[1], ox = cd ? i === 0 || i === 3 : i === 0, ex = cd ? !ox : i === 1, no = cd ? i < 2 : i === 2, su = cd ? !no : i === 3; if (ox) v.bounds[0] = Math.max(-LIM, Math.min(p[0], e[0], v0.x, B[1] - MIN), B[1] - SPAN); if (ex) v.bounds[1] = Math.min(LIM, Math.max(p[0], e[1], v0.x, B[0] + MIN), B[0] + SPAN);
        if (no) v.bounds[2] = Math.max(-LIM, Math.min(p[1], e[2], v0.z, B[3] - MIN), B[3] - SPAN); if (su) v.bounds[3] = Math.min(LIM, Math.max(p[1], e[3], v0.z, B[2] + MIN), B[2] + SPAN);
        if (ox && p[0] > v.bounds[0] || ex && p[0] < v.bounds[1] || no && p[1] > v.bounds[2] || su && p[1] < v.bounds[3]) warn = 'Les limites ne peuvent pas exclure le circuit, la gare ni la file.'; }
      tmp = v; },
    end(d, x) { X = x; const v = tmp, c = ctmp; tmp = null; ctmp = null; drag0 = null; if (c) { const k = c.k; camSet(k, Object.assign({}, c)); return; } if (!v) return; ecrireVue(v); }, // écrit au lâcher (aperçu mis à jour)
    tap(d, x) { X = x; tmp = null; ctmp = null; drag0 = null; if (d && d.cam) return; return false; },
    draw(P, oc, x) { X = x; if (!on()) return; const v = V(), cs = cornersV(v).map(q => P(q[0], q[1])), bs = cornersB(v.bounds).map(q => P(q[0], q[1])), sl = X.getSel();
      const poly = (L, fill, stroke, dash, w) => { oc.setLineDash(dash); oc.lineWidth = w; oc.strokeStyle = stroke; oc.beginPath(); L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); if (fill) { oc.fillStyle = fill; oc.fill(); } oc.stroke(); oc.setLineDash([]); };
      const seul = (m, f) => { oc.globalAlpha = mode === m ? 1 : .3; f(); oc.globalAlpha = 1; }; // seul l'objet de la section réglée est net
      seul('limites', () => poly(bs, null, '#f2c14e', mode === 'limites' ? [] : [8, 5], mode === 'limites' ? 3 : 2)); seul('vue', () => poly(cs, mode === 'vue' ? 'rgba(62,224,176,.08)' : null, '#3ee0b0', [], 2.5));
      const sq = (q, c) => { oc.fillStyle = c; oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10); };
      if (mode === 'limites') { bs.forEach((q, i) => { const r = bs[(i + 1) % 4]; sq(q, '#f2c14e'); if (i) sq([(q[0] + r[0]) / 2, (q[1] + r[1]) / 2], '#f2c14e'); }); } if (mode === 'vue') cs.forEach(q => sq(q, '#3ee0b0'));
      if (mode === 'limites') { const q = P((v.bounds[0] + v.bounds[1]) / 2, v.bounds[2]); oc.fillStyle = '#f2c14e'; oc.beginPath(); oc.moveTo(q[0], q[1] - 7); oc.lineTo(q[0] + 7, q[1]); oc.lineTo(q[0], q[1] + 7); oc.lineTo(q[0] - 7, q[1]); oc.closePath(); oc.fill(); oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.stroke(); } // poignée de déplacement des limites
      oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120';
      for (const [t, q, c] of [mode === 'vue' && ['cadrage de départ', cs[0], '#3ee0b0'], mode === 'limites' && ['limites de la carte : tirer un bord ou un coin' + (warn ? '. ' + warn : ''), [Math.max(bs[0][0], 0), Math.max(bs[0][1], 0)], '#f2c14e']].filter(Boolean)) { oc.strokeText(t, q[0] + 8, q[1] + 16); oc.fillStyle = c; oc.fillText(t, q[0] + 8, q[1] + 16); }
      const [vw, vh] = vwh();
      if (mode === 'cams') for (const c of camsOn()) { const hw = vw / c.s / 2, hh = vh / c.s / 2, a = P(c.x - hw, c.z - hh), b = P(c.x + hw, c.z + hh), q = P(c.x, c.z), cur = sl && sl.cam === c.k, col = cur ? '#8cc4ff' : '#5aa9ff';
        oc.setLineDash(cur ? [] : [4, 3]); oc.lineWidth = cur ? 2.5 : 1.5; oc.strokeStyle = col; oc.fillStyle = 'rgba(90,169,255,.06)'; oc.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); oc.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); oc.setLineDash([]);
        oc.beginPath(); oc.arc(q[0], q[1], 7, 0, 7); oc.fillStyle = col; oc.fill(); oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.stroke(); sq(b, col);
        oc.fillStyle = col; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(c.label, q[0] + 10, q[1] - 8); oc.fillText(c.label, q[0] + 10, q[1] - 8); } },
    ed(x) { X = x; return { vue: { cams: () => camsEff(), warn: () => warn, adding: () => adding } }; }
  });
})();
