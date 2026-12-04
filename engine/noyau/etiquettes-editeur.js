'use strict';
/* Étiquettes de la carte dans l'éditeur (osmrides, décision du propriétaire 3/12) : GAME.labels = {<clé>: {t?, x?, z?, hide?}} (engine/noyau/etiquettes.js, schéma engine/noyau/schema.js).
   Chaque étiquette (nom OSM masqué par défaut, SITE.labels « Origine », étiquette propre au jeu) est dessinée sur la carte de l'éditeur ; clic dessus = fenêtre modale commune (osmrides#69) :
   texte libre, afficher / masquer, « Origine » ; glisser l'étiquette sur la carte la replace. Chargé par editor/editor.js (GET /api/couches) ; X = outils de l'éditeur. */
(function () {
  let X = null, d0 = null; const $ = id => document.getElementById(id), E = s => X.E(s), esc = s => X.esc(s);
  const list = () => E('etiquettes()'), get = k => list().find(e => e.k === k), LIM = () => X.S.NL;
  const cv = document.createElement('canvas').getContext('2d'), FONT = { osm: 'italic 11px system-ui,sans-serif', other: '600 12px system-ui,sans-serif' };
  const lim = e => e.src === 'osm' ? 9 : 16; // même échelle que le jeu (decor.js drawOverlay) : au-delà, l'étiquette n'est pas dessinée
  const srcTxt = e => e.src === 'osm' ? 'nom OSM' : e.src === 'site' ? 'Origine (SITE.labels)' : 'propre au jeu';
  function refresh() { E('reEtiq()'); X.panel(); }
  // écrit un champ dans GAME.labels ; un champ égal à l'origine est retiré (clé absente = origine)
  function patch(k, f) {
    const e = get(k); if (!e) return; const M = X.GM(); if (!M.labels) M.labels = {}; const q = Object.assign({}, M.labels[k]); f(q, e);
    if (e.o) { if (q.t === e.o.t) delete q.t; if (q.x === e.o.x && q.z === e.o.z) { delete q.x; delete q.z; } if (q.hide === e.o.hide) delete q.hide; }
    else if (q.hide === false) delete q.hide;
    if (e.o && !Object.keys(q).length) delete M.labels[k]; else M.labels[k] = q;
    if (!Object.keys(M.labels).length) delete M.labels;
  }
  const setText = (k, v) => { v = String(v).trim().slice(0, LIM().label); if (!v || /[<>"\\\u0000-\u001f]/.test(v)) return; patch(k, q => { q.t = v; }); refresh(); };
  const setHide = (k, h) => { patch(k, q => { q.hide = h; }); refresh(); };
  const revert = k => { const e = get(k); if (!e) return; const M = X.GM(); if (M.labels) { delete M.labels[k]; if (!Object.keys(M.labels).length) delete M.labels; } if (!e.o) X.setSel(null); refresh(); };
  function add() { const c = E('cam'), M = X.GM(); let n = 1; while ((M.labels || {})['c' + n]) n++; const k = 'c' + n; if (!M.labels) M.labels = {}; M.labels[k] = { t: 'Étiquette', x: X.R2(c.x), z: X.R2(c.z) }; X.setSel({ t: 'etiq', k }); refresh(); X.openSel(); return k; }
  const wid = e => { cv.font = e.src === 'osm' ? FONT.osm : FONT.other; return cv.measureText(e.t).width; };
  T2ZEditeur.section({ id: 'etiq', titre: 'Étiquettes de la carte', avant: 'secLook', box: 'etiqBox',
    hit(p, tol, x) { X = x; let s; try { s = E('cam').s; } catch (e) { return null; }
      const L = list().filter(e => s < lim(e)).reverse();
      for (const e of L) { const dx = (p[0] - e.x) * s, dz = (p[1] - e.z) * s; if (Math.abs(dx) <= wid(e) / 2 + 3 && dz >= -14 && dz <= 5) { d0 = { p, x: e.x, z: e.z }; return { t: 'etiq', k: e.k, m: 'move' }; } } return null; },
    drag(p, x) { X = x; const s = X.getSel(); if (!s || !d0) return; patch(s.k, q => { q.x = X.R2(d0.x + p[0] - d0.p[0]); q.z = X.R2(d0.z + p[1] - d0.p[1]); }); E('reEtiq()'); },
    end(d, x) { X = x; d0 = null; X.panel(); },
    tap(d, x) { X = x; d0 = null; },
    draw(P, oc, x) { X = x; let s; try { s = E('cam').s; } catch (e) { return; } const sel = X.getSel();
      oc.textAlign = 'center'; oc.lineJoin = 'round';
      for (const e of list()) { if (s >= lim(e)) continue; const q = P(e.x, e.z), cur = sel && sel.t === 'etiq' && sel.k === e.k, w = wid(e);
        oc.font = e.src === 'osm' ? FONT.osm : FONT.other; oc.globalAlpha = e.hide ? .55 : 1; oc.lineWidth = 3; oc.strokeStyle = 'rgba(10,16,28,.8)';
        oc.strokeText(e.t, q[0], q[1]); oc.fillStyle = cur ? '#f2c14e' : e.hide ? '#aab4c4' : '#fff'; oc.fillText(e.t, q[0], q[1]);
        oc.setLineDash(e.hide ? [3, 3] : []); oc.strokeStyle = cur ? '#f2c14e' : 'rgba(170,180,196,.6)'; oc.lineWidth = 1; oc.strokeRect(q[0] - w / 2 - 3, q[1] - 13, w + 6, 17);
        oc.globalAlpha = 1; oc.setLineDash([]); }
      oc.textAlign = 'start'; },
    selHTML(x) { X = x; const s = X.getSel(), e = s && get(s.k); if (!e) return '<span class="err">Étiquette introuvable.</span>';
      return `<div><b>Étiquette « ${esc(e.t)} »</b> <span class="tag ${e.mod ? 't-ovr' : 't-est'}">${e.mod ? 'réglée' : 'par défaut'}</span> <span class="tag">${srcTxt(e)}</span></div>
        <p class="note">${e.hide ? 'Masquée sur la carte du jeu.' : 'Affichée sur la carte du jeu.'} Les noms ne s'affichent pas par défaut (seul le synoptique du pupitre nomme freins, lift, gare et voies). Glisser l'étiquette sur la carte pour la replacer.</p>
        <div class="row"><label class="note">Texte <input id="eText" type="text" maxlength="${LIM().label}" style="width:200px" value="${esc(e.t)}"></label></div>
        <div class="row"><button id="eHide" class="go">${e.hide ? 'Afficher' : 'Masquer'}</button><button id="eRev" ${e.o && !e.mod ? 'disabled' : ''}>${e.o ? 'Origine' : 'Supprimer l\'étiquette'}</button></div>`; },
    selBind(x) { X = x; const s = X.getSel(); if (!s) return; const k = s.k, t = $('eText'); if (!t) return;
      t.onchange = () => setText(k, t.value); $('eHide').onclick = () => { const e = get(k); setHide(k, !e.hide); X.openSel(); }; $('eRev').onclick = () => { revert(k); if (X.getSel()) X.openSel(); else X.closeSel(); }; },
    panel(x) { X = x; const B = $('etiqBox'); if (!B) return; let L = []; try { L = list(); } catch (e) { }
      const cur = X.getSel() && X.getSel().t === 'etiq' ? X.getSel().k : null;
      B.innerHTML = `<p class="note">Les noms OSM des objets sont des étiquettes masquées par défaut ; <b>cliquer une étiquette sur la carte</b> (texte entouré, carte assez dézoomée) ou ci-dessous : texte, afficher / masquer, « Origine » ; la glisser pour la replacer.</p>
        <div class="row">${L.map(e => `<button data-etiq="${esc(e.k)}"${cur === e.k ? ' class="go"' : ''}>${esc(e.t)}${e.hide ? ' <span class="note">masquée</span>' : ''}</button>`).join('') || '<span class="note">Aucune étiquette sur cette attraction.</span>'}</div>
        <div class="row"><button id="eAdd">Ajouter une étiquette (au centre de la carte)</button></div>`;
      for (const el of B.querySelectorAll('[data-etiq]')) el.onclick = () => { const e = get(el.dataset.etiq); X.setSel({ t: 'etiq', k: e.k }); X.focus(e.x, e.z); X.panel(); X.openSel(); };
      $('eAdd').onclick = add; },
    ed(x) { X = x; return { etiq: { list: () => list().map(e => ({ k: e.k, t: e.t, x: e.x, z: e.z, hide: e.hide, src: e.src, mod: e.mod })), text: (k, v) => setText(k, v), hide: (k, h) => setHide(k, h), revert: k => revert(k), add: () => add(), sel: k => { X.setSel({ t: 'etiq', k }); X.panel(); } } }; } });
})();
