'use strict';
/* Fenêtre « Tunnel » de l'éditeur (#74, propriétaire 11/12 ; D12) : clic sur un tunnel de la carte (polygone man_made=tunnel, ou tronçon de voie en tunnel) = fenêtre modale commune :
   matière choisie dans la liste des valeurs OSM connues (S.TUN_MAT, libellés français ; aucune saisie), « Origine » (valeur lue dans OSM : material, sinon tunnel:material).
   Écrit GAME.tunnels[<id OSM>] = {material} pour chaque objet OSM du tunnel (way ou relation) ; appliqué à chaud (chaud.js 'tunnels', dessin.js tunMat) ; renvoyé vers OSM (material sur
   ce way / cette relation) par « Envoyer vers OSM » (editor/schema.js osmDiff, ctx.tunnels). La matière se voit sur une galerie seulement (couverture au-dessus du sol). */
(function () {
  let X = null, pan = null;
  const S = window.T2ZSchema, $ = id => document.getElementById(id), esc = s => X.esc(s);
  const L = () => { try { return X.E('typeof tunnelsEd==="function"?tunnelsEd():[]') || []; } catch (e) { return []; } };
  const lbl = v => { const m = S.TUN_MAT.find(q => q[0] === v); return m ? m[1] : v ? v + ' (valeur OSM hors liste)' : 'non renseignée'; };
  const gm = t => { const T = X.GM().tunnels || {}; for (const o of t.ids) if (T[o.id] && T[o.id].material) return T[o.id].material; return null; };
  const pip = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const dSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
  const near = (t, p, w) => t.poly ? pip(t.poly, p[0], p[1]) : t.ax.some((a, k) => k && dSeg(p, t.ax[k - 1], a) < w);
  const cur = () => { const s = X.getSel(); return s && s.t === 'tunnel' ? L()[s.i] || null : null; };
  // réglage : chaque objet OSM du tunnel reçoit la matière ; valeur égale à celle d'OSM (ou Origine) = réglage retiré
  function setMat(t, v) {
    const M = X.GM(); X.setUndo(JSON.stringify(X.draft())); M.tunnels = M.tunnels || {};
    for (const o of t.ids) { const om = String((o.t || {}).material || (o.t || {})['tunnel:material'] || '').split(';')[0].trim().toLowerCase(); if (!v || v === om) delete M.tunnels[o.id]; else M.tunnels[o.id] = { material: v }; }
    if (!Object.keys(M.tunnels).length) delete M.tunnels; X.reloadPreview();
  }
  function html(t) {
    if (!t) return '<span class="err">Tunnel introuvable.</span>';
    const g = gm(t), nm = t.poly ? 'Tunnel (polygone OSM)' : 'Tunnel de la voie', fr1 = v => String(v).replace('.', ',');
    const ids = t.ids.length ? t.ids.map(o => '<code>' + esc(o.id) + '</code>').join(', ') : '<span class="warn">aucun objet OSM connu</span>';
    const vis = t.under === 'roof' ? 'Galerie couverte : la matière est dessinée sur sa couverture.' : 'Couverture ' + ({ ground: 'en remblai enherbé', rock: 'par le rocher', bld: 'par le bâtiment', water: 'sous l\'eau' }[t.under] || '') + ' : la matière n\'est pas dessinée (elle se voit sur une galerie), mais elle est gardée et renvoyable vers OSM.';
    const btn = (v, n) => `<button data-tmat="${v}" aria-pressed="${t.mat === v}" ${t.ids.length ? '' : 'disabled'}>${esc(n)}</button>`;
    return `<div><b>${nm}</b> ${g ? '<span class="tag t-mod">modifié</span>' : t.osm ? '<span class="tag t-osm">OSM</span>' : '<span class="tag t-est">non renseignée</span>'}</div>
      <p class="note">De ${fr1(t.a)} à ${fr1(t.b)} m après le début de la gare ; objet(s) OSM : ${ids}. ${vis}</p>
      <div class="note"><b>Matière</b> : ${esc(lbl(t.mat))}${t.mat ? ' (<code>material=' + esc(t.mat) + '</code>)' : ''}</div>
      <div class="row" role="group" aria-label="Matière du tunnel">${S.TUN_MAT.map(m => btn(m[0], m[1])).join('')}</div>
      <div class="row"><button id="bTunRev" ${g ? '' : 'disabled'} title="Revenir à la valeur lue dans OSM">Origine</button><span class="note">origine : ${esc(lbl(t.osm))}${t.osm ? ' (OSM)' : ' (gris neutre, ESTIMÉ)'}</span></div>
      <p class="note">Renvoi vers OSM : « Envoyer vers OSM » propose <code>material</code> sur ${t.ids.length > 1 ? 'chacun de ces objets' : 'cet objet'} (aperçu avant / après, à cocher).</p>`;
  }
  T2ZEditeur.section({ id: 'tunnel',
    hitBas(p, tol, x) { X = x; const T = L(), w = Math.max(tol, 1.5); for (const t of T) if (near(t, p, Math.max(w, t.w || 0))) return { t: 'tunnel', i: t.i, p0: p }; },
    drag(p, x) { X = x; const s = X.getSel(); if (!s || !s.p0) return; if (!pan) { pan = s.p0; X.E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = X.E('cam'); c.x -= p[0] - pan[0]; c.z -= p[1] - pan[1]; }, // glisser = déplacer la carte
    end() { pan = null; }, tap() { pan = null; },
    draw(P, oc, x) { X = x; const t = cur(); if (!t) return; oc.save(); oc.strokeStyle = '#f2c14e'; oc.lineWidth = 2.5; oc.setLineDash([6, 4]); oc.beginPath();
      const Q = (t.poly || t.ax).map(q => P(q[0], q[1])); Q.forEach((q, k) => k ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); if (t.poly) oc.closePath(); oc.stroke(); oc.restore(); },
    selHTML(x) { X = x; return html(cur()); },
    selBind(x) { X = x; const t = cur(); if (!t) return; for (const el of $('selBox').querySelectorAll('[data-tmat]')) el.onclick = () => setMat(t, el.dataset.tmat); const r = $('bTunRev'); if (r) r.onclick = () => setMat(t, null); },
    ed(x) { X = x; return { tunnels: { list: () => L(), sel: i => { X.setSel({ t: 'tunnel', i }); X.openSel(); }, set: (i, v) => setMat(L()[i], v) } }; } });
})();
