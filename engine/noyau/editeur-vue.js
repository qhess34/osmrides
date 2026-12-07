'use strict';
/* Section « Cadrage » de l'éditeur (osmrides#53, propriétaire 03/12 : « à personnaliser dans l'éditeur en WYSIWYG ») : cadrage de départ (rectangle vert, GAME.site.view {x, z, w, h}) et limites de
   la carte (rectangle ambre, GAME.site.view.bounds) posés sur la carte ; glisser le cadrage pour le déplacer, un coin pour le dimensionner ; glisser un coin des limites. Aucune valeur à saisir.
   Boutons : « Régler sur la carte » (affiche les rectangles), « Emprise de l'attraction » (calcul du moteur, marges ESTIMÉES), « Origine » (retire le réglage, retour à SITE.view).
   Le réglage s'écrit au lâcher (appliqué à chaud ; limites agrandies : reconstruction discrète) ; la première modification reprend les valeurs actuelles (SITE.view) dans GAME.site.view, objet complet.
   Chargé par editor/editor.js (GET /api/couches) ; X = outils de l'éditeur. */
(function () {
  let X = null, drag0 = null, tmp = null, lastHit = null, keep = false;
  const $ = id => document.getElementById(id), E = s => X.E(s), esc = s => X.esc(s), MIN = 30, MAXW = 3000; // taille minimale et maximale du cadrage (m, ESTIMÉES, comme schema-vue.js)
  const on = () => { const s = X && X.getSel(); return !!(s && s.t === 'secCadrage'); };
  const cur = () => JSON.parse(E('JSON.stringify(VIEW)'));
  const V = () => tmp || cur();
  const R = v => X.R2(v), fr = v => String(Math.round(v)).replace('-', '−');
  const cornersV = v => [[v.x - v.w / 2, v.z - v.h / 2], [v.x + v.w / 2, v.z - v.h / 2], [v.x + v.w / 2, v.z + v.h / 2], [v.x - v.w / 2, v.z + v.h / 2]];
  const cornersB = b => [[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]];
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const round = v => ({ x: R(v.x), z: R(v.z), w: R(v.w), h: R(v.h), bounds: v.bounds.map(R) });
  function fit(v) { // zoom de la carte pour voir les limites en entier
    try { E('cam.g=null;cam.follow=-1;cam.key="";0'); const c = E('cam'), vw = E('VW'), vh = E('VH'), b = v.bounds;
      c.x = (b[0] + b[1]) / 2; c.z = (b[2] + b[3]) / 2; c.s = Math.max(.3, Math.min(30, .85 * Math.min(vw / (b[1] - b[0]), vh / (b[3] - b[2])))); } catch (e) { }
  }
  const sel = () => { const v = cur(); X.setSel({ t: 'secCadrage' }); fit(v); X.panel(); };
  function infoHTML() {
    const v = cur(), g = (X.GM().site || {}).view, b = E('SITE_BASE.view');
    const tag = g ? '<span class="tag t-ovr">réglé</span>' : b ? '<span class="tag">SITE.view (origine)</span>' : '<span class="tag t-est">emprise de l\'attraction calculée par le moteur, ESTIMÉE</span>';
    return `<p class="note">${tag} Cadrage de départ : centre (${fr(v.x)} ; ${fr(v.z)}), ${fr(v.w)} × ${fr(v.h)} m. Limites de la carte : x de ${fr(v.bounds[0])} à ${fr(v.bounds[1])}, z de ${fr(v.bounds[2])} à ${fr(v.bounds[3])} m.</p>
      <p class="note">« Régler sur la carte » : rectangle vert = cadrage de départ (glisser pour le déplacer, un coin pour le dimensionner), rectangle ambre = limites (glisser un coin). Bornes ESTIMÉES : cadrage de ${MIN} à ${MAXW} m, centre dans les limites.</p>
      <div class="row"><button id="bVueSel">${on() ? 'Terminer' : 'Régler sur la carte'}</button><button id="bVueEmp">Emprise de l'attraction</button><button id="bVueRev" ${g ? '' : 'disabled'}>Origine</button></div>`;
  }
  function bind() {
    $('bVueSel').onclick = () => { if (on()) { X.setSel(null); X.panel(); } else sel(); };
    $('bVueEmp').onclick = () => { let e = null; try { e = JSON.parse(E('JSON.stringify(vueEmprise())')); } catch (er) { } if (e) { keep = true; X.setSite(['view'], round(e)); } };
    $('bVueRev').onclick = () => { keep = on(); X.siteChange(s => X.delSite(s, ['view'])); };
  }
  T2ZEditeur.section({ id: 'secCadrage', titre: 'Cadrage', avant: 'secLook', box: 'cadrageBox',
    panel(x) { X = x; if (keep) { keep = false; if (!X.getSel()) X.setSel({ t: 'secCadrage' }); } // sélection rendue après une reconstruction (limites agrandies) ; à chaud, elle n'a pas bougé
      try { $('cadrageBox').innerHTML = infoHTML(); bind(); } catch (e) { $('cadrageBox').innerHTML = '<p class="err">Section « Cadrage » illisible : ' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); } },
    selHTML(x) { X = x; return '<div><b>Cadrage de départ et limites</b></div><div class="note">Rectangle vert : cadrage de départ ; rectangle ambre : limites de la carte. Glisser sur la carte ; « Terminer » dans la section « Cadrage » libère la carte.</div>'; },
    hit(p, tol, x) { X = x; if (!on()) return null; const v = V(), cs = cornersV(v), bs = cornersB(v.bounds); let h = null;
      cs.forEach((q, i) => { if (!h && Math.hypot(p[0] - q[0], p[1] - q[1]) < tol * 1.2) h = { t: 'secCadrage', m: 'c' + i }; });
      bs.forEach((q, i) => { if (!h && Math.hypot(p[0] - q[0], p[1] - q[1]) < tol * 1.2) h = { t: 'secCadrage', m: 'b' + i }; });
      if (!h && Math.abs(p[0] - v.x) <= v.w / 2 && Math.abs(p[1] - v.z) <= v.h / 2) h = { t: 'secCadrage', m: 'move' };
      lastHit = h ? { p, m: h.m } : null; return h; },
    drag(p, x) { X = x; if (!lastHit) return; if (!drag0) drag0 = { p0: lastHit.p, v0: cur(), m: lastHit.m };
      const v0 = drag0.v0, m = drag0.m, B = v0.bounds, dx = p[0] - drag0.p0[0], dz = p[1] - drag0.p0[1], v = JSON.parse(JSON.stringify(v0));
      if (m === 'move') { v.x = cl(v0.x + dx, B[0], B[1]); v.z = cl(v0.z + dz, B[2], B[3]); }
      else if (m[0] === 'c') { const i = +m[1], o = cornersV(v0)[(i + 2) % 4], sx = i === 0 || i === 3 ? -1 : 1, sz = i < 2 ? -1 : 1; // coin opposé fixe
        const w = cl(sx * (p[0] - o[0]), MIN, MAXW), h = cl(sz * (p[1] - o[1]), MIN, MAXW); v.w = w; v.h = h; v.x = cl(o[0] + sx * w / 2, B[0], B[1]); v.z = cl(o[1] + sz * h / 2, B[2], B[3]); }
      else { const i = +m[1]; if (i === 0 || i === 3) v.bounds[0] = Math.min(p[0], v0.x, B[1] - MIN); else v.bounds[1] = Math.max(p[0], v0.x, B[0] + MIN);
        if (i < 2) v.bounds[2] = Math.min(p[1], v0.z, B[3] - MIN); else v.bounds[3] = Math.max(p[1], v0.z, B[2] + MIN); }
      tmp = v; },
    end(d, x) { X = x; const v = tmp; tmp = null; drag0 = null; if (!v) return; keep = true; X.setSite(['view'], round(v)); }, // écrit au lâcher (aperçu mis à jour)
    tap(d, x) { X = x; tmp = null; drag0 = null; return false; },
    draw(P, oc, x) { X = x; if (!on()) return; const v = V(), cs = cornersV(v).map(q => P(q[0], q[1])), bs = cornersB(v.bounds).map(q => P(q[0], q[1]));
      const poly = (L, fill, stroke, dash, w) => { oc.setLineDash(dash); oc.lineWidth = w; oc.strokeStyle = stroke; oc.beginPath(); L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); if (fill) { oc.fillStyle = fill; oc.fill(); } oc.stroke(); oc.setLineDash([]); };
      poly(bs, null, '#f2c14e', [8, 5], 2); poly(cs, 'rgba(62,224,176,.08)', '#3ee0b0', [], 2.5);
      const sq = (q, c) => { oc.fillStyle = c; oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.strokeRect(q[0] - 5, q[1] - 5, 10, 10); };
      bs.forEach(q => sq(q, '#f2c14e')); cs.forEach(q => sq(q, '#3ee0b0'));
      oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120';
      for (const [t, q, c] of [['cadrage de départ', cs[0], '#3ee0b0'], ['limites', bs[0], '#f2c14e']]) { oc.strokeText(t, q[0] + 8, q[1] + 16); oc.fillStyle = c; oc.fillText(t, q[0] + 8, q[1] + 16); } }
  });
})();
