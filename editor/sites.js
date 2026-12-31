'use strict';
/* Éditeur OSMrides — attractions OSM d'un lieu, proposées à l'étape 1 de l'assistant « Ajouter une attraction » (osmrides#74 ; docs/ref/import-osm.md « Attractions du lieu ») :
   lecture : relations type=site de l'emprise du lieu, par l'API OSM (tuiles /map, pas d'Overpass), à l'ouverture de l'assistant, gardées jusqu'à « Relire OSM » ;
   analyse : la même que l'étape 2 (deduceSpec, alertes) : prête, incomplète (ce qui manque et la correction à faire dans OSM), déjà ajoutée, type non pris en charge ;
   affichage : liste et carte de situation (rectangles = emprise des membres dans OSM, aucune forme inventée), survol lié. Aucun nom de lieu ni d'attraction ici. */
(function (root, f) { const M = f(); if (typeof module === 'object' && module.exports) module.exports = M; else root.SitesOSM = M; })(typeof self !== 'undefined' ? self : this, function () {
  const node = typeof module === 'object' && module.exports, I = node ? require('./import-osm.js') : self.ImportOSM, CR = node ? require('./creation.js') : self.CreationOSM;
  const MARGE = 100, TUILES = 40; // m autour de l'emprise du lieu (ESTIMÉ) ; nombre maxi de tuiles de 0,01° lues d'un coup (ESTIMÉ : environ 4 km sur 4 km)
  const RANG = { prete: 0, manque: 1, pris: 2, non: 3 }; // ordre de la liste : ce qu'on peut ajouter d'abord
  const clair = m => Object.assign(new Error(m), { clair: true }); // message déjà écrit pour l'utilisateur
  const pts = els => els.filter(e => e.type === 'node' && isFinite(e.lat)).map(e => [e.lon, e.lat]);

  // ── lecture ── lieu : { rel, bbox, origines: [[lat, lon]…] } ; lit(url) rend le JSON de l'API ; dit(texte) : avancement. Rend { els, bbox }
  async function lire(lieu, lit, dit) {
    const parts = [], P = (lieu.origines || []).map(o => [o[1], o[0]]);
    if (lieu.bbox) P.push([lieu.bbox[0], lieu.bbox[1]], [lieu.bbox[2], lieu.bbox[3]]);
    if (lieu.rel) { dit('Lecture du lieu dans OSM…');
      try { const E = (await lit('/api/0.6/relation/' + lieu.rel + '/full.json')).elements, R = E.find(e => e.type === 'relation' && e.id === lieu.rel) || {}; parts.push({ elements: E });
        for (const m of (R.members || []).filter(m => m.type === 'relation')) parts.push(await lit('/api/0.6/relation/' + m.ref + '/full.json')); // attractions membres du lieu : leur emprise compte
      } catch (e) { if (!P.length || !/ : (404|410)$/.test(e.message)) throw e; } // relation du lieu supprimée d'OSM : son emprise connue suffit
      P.push(...pts(parts.flatMap(p => p.elements))); }
    if (!P.length) throw clair('L\'emprise de ce lieu est inconnue (ni lieu OSM, ni zone, ni attraction placée) : cherchez l\'attraction par son nom ou son numéro ci-dessous.');
    const lo = P.map(q => q[0]), la = P.map(q => q[1]), bbox = [Math.min(...lo), Math.min(...la), Math.max(...lo), Math.max(...la)],
      dy = MARGE / 111320, dx = dy / Math.cos((bbox[1] + bbox[3]) / 2 * Math.PI / 180), urls = I.plan({ osm_bbox: [bbox[0] - dx, bbox[1] - dy, bbox[2] + dx, bbox[3] + dy] }).urls;
    if (urls.length > TUILES) throw clair('Ce lieu est trop grand pour être lu d\'un coup dans OSM : cherchez l\'attraction par son nom ou son numéro ci-dessous.');
    const tuile = async (u, n) => { try { parts.push(await lit(u)); }
      catch (e) { if (n > 2 || !/ : 400$/.test(e.message)) throw e; // trop d'objets dans la tuile : quatre plus petites
        const [o, s, x, h] = u.split('bbox=')[1].split(',').map(Number), mx = +((o + x) / 2).toFixed(7), my = +((s + h) / 2).toFixed(7);
        for (const b of [[o, s, mx, my], [mx, s, x, my], [o, my, mx, h], [mx, my, x, h]]) await tuile('/api/0.6/map.json?bbox=' + b.join(','), n + 1); } };
    let k = 0; for (const u of urls) { dit('Lecture des attractions du lieu dans OSM : zone ' + (++k) + ' sur ' + urls.length + '…'); await tuile(u, 0); }
    // attraction qui dépasse de la zone : relation complétée, sinon elle paraîtrait incomplète à tort
    for (const r of I.siteRelations(I.mergeElements(parts))) if (r.attraction && r.absents && +r.id !== lieu.rel) { dit('Lecture de « ' + (r.name || r.id) + ' »…'); parts.push(await lit('/api/0.6/relation/' + r.id + '/full.json')); }
    return { els: I.mergeElements(parts), bbox };
  }

  // ── analyse ── rend { liste: [{ id, nom, type, etat: 'prete' | 'manque' | 'non', texte, manques: [alerte], points, emprise }], autres: [relations écartées], voies: [voies sans relation] }
  function analyse(els, relLieu) {
    const S = I.siteRelations(els), W = els.filter(e => e.type === 'way'), N = new Map(els.filter(e => e.type === 'node').map(e => [e.id, e])),
      mem = new Set(els.filter(e => e.type === 'relation' && (e.tags || {}).type === 'site').flatMap(r => (r.members || []).filter(m => m.type === 'way').map(m => m.ref))),
      seules = W.filter(w => !mem.has(w.id) && I.types.some(T => T.voie(w.tags || {}))); // voies d'attraction qui ne sont dans aucune relation
    const alerte = (id, quoi, faire) => ({ grav: 'bloq', objet: { type: 'relation', id }, autres: [], quoi, faire });
    const liste = S.filter(r => r.attraction && +r.id !== relLieu).map(r => { const id = +r.id, o = { id, nom: r.name, emprise: r.emprise, etat: 'prete', manques: [], points: 0, type: r.type ? r.type.famille : null };
      if (!r.type && r.valeur) return Object.assign(o, { etat: 'non', texte: 'attraction=' + r.valeur });
      if (!r.type) return Object.assign(o, { etat: 'manque', manques: [alerte(id, 'Le type d\'attraction manque.', 'Poser attraction=* sur la relation (par exemple attraction=roller_coaster) et y ajouter ses voies.')] });
      if (!r.coaster) { const b = r.emprise, pres = b ? seules.filter(w => (I.types.find(T => T.id === r.type.id)).voie(w.tags) && w.nodes.some(i => { const n = N.get(i); return n && n.lon >= b[0] && n.lon <= b[2] && n.lat >= b[1] && n.lat <= b[3]; })) : [];
        return Object.assign(o, { etat: 'manque', manques: [Object.assign(alerte(id, 'Aucune voie dans la relation.', pres.length ? 'Ajouter à la relation les chemins ' + r.type.tag + ' de son emprise : ' + pres.map(w => w.id).join(', ') + '.' :
          'Tracer la voie (chemins ' + r.type.tag + ') et l\'ajouter à la relation.'), { autres: pres.slice(0, 5).map(w => ({ type: 'way', id: w.id })) })] }); }
      const K = CR.pour(r.type.id); let al, tw = [];
      try { const D = I.deduceSpec(els, { rel: id }); tw = D.spec.track_ways; al = CR.alertes(D.todo.concat(D.warnings || [], K.controles(els, D)), els, id); }
      catch (e) { al = CR.alertes([e.message], els, id).map(a => Object.assign(a, { grav: 'bloq' })); } // la déduction s'arrête : rien d'importable
      const T = K.typeDepuisOSM(els, id, tw); if (T.kind) o.type += ', ' + CR.nomType(T.kind).toLowerCase();
      o.manques = al.filter(a => a.grav === 'bloq'); o.points = al.filter(a => a.grav === 'corr').length; if (o.manques.length) o.etat = 'manque'; return o; });
    liste.sort((a, b) => RANG[a.etat] - RANG[b.etat] || String(a.nom).localeCompare(String(b.nom), 'fr'));
    return { liste, autres: S.filter(r => !r.attraction && +r.id !== relLieu).map(r => ({ id: +r.id, nom: r.name })), voies: seules.map(w => ({ id: w.id, nom: (w.tags || {}).name || null })) };
  }

  // ── affichage ── Z : { etat: 'lit' | 'ok' | 'err', msg, bbox, liste, autres, voies } ; o : { esc, pris(id) -> texte ou null, choisir(id), relire() }
  const C = { prete: '#d9c08a', manque: '#c98f6a', pris: '#8fb39a', non: '#7d8aa5' }, CW = 420, CH = 340;
  const url = q => 'https://www.openstreetmap.org/' + q.type + '/' + q.id, NOM = { way: 'chemin', node: 'point', relation: 'attraction OSM' };
  function dessiner(box, Z, o) {
    if (!box) return; const esc = o.esc, lien = (q, t) => `<a href="${url(q)}" target="_blank" rel="noopener">${esc(t)}</a>`;
    if (!Z || Z.etat === 'lit') { box.innerHTML = '<p class="note" role="status">' + esc(Z && Z.msg || 'Lecture des attractions du lieu dans OSM…') + '</p>'; return; }
    const relire = t => '<button data-relire>' + t + '</button>', brancher = () => { const b = box.querySelector('[data-relire]'); if (b) b.onclick = o.relire; };
    if (Z.etat === 'err') { box.innerHTML = '<p class="warn" role="alert">' + Z.msg + '</p>' + relire('Réessayer'); return brancher(); }
    const L = Z.liste.map(s => { const p = o.pris(s.id); return Object.assign({}, s, p ? { etat: 'pris', texte: p } : {}); }).sort((a, c) => RANG[a.etat] - RANG[c.etat]), ok = s => s.etat === 'prete' || s.etat === 'manque';
    const voir = A => A.length ? ' Voir : ' + A.map(q => lien(q, NOM[q.type] + ' ' + q.id)).join(', ') + '.' : '';
    const ET = { prete: () => 'À ajouter', manque: () => 'Incomplète dans OSM', pris: s => s.texte, non: s => 'Type non pris en charge (' + s.texte + ')' };
    const ligne = s => `<div class="site${ok(s) ? '' : ' off'}" data-site="${s.id}" data-etat="${s.etat}" style="border-left:4px solid ${C[s.etat]}"><div class="row"><span><b>${esc(s.nom || 'Sans nom')}</b>${s.type ? ' <span class="note">' + esc(s.type) + '</span>' : ''}</span>${ok(s) ? `<button data-rel="${s.id}"${s.etat === 'prete' ? ' class="go"' : ''}>${s.etat === 'prete' ? 'Choisir' : 'Voir en détail'}</button>` : ''}</div>
      <p class="note">${esc(ET[s.etat](s))}${s.etat === 'prete' && s.points ? ' ; ' + s.points + ' point(s) à corriger dans OSM, sans bloquer' : ''} — ${lien({ type: 'relation', id: s.id }, 'ouvrir dans OSM')}${s.emprise ? '' : ' ; sans position'}</p>
      ${s.etat === 'manque' ? s.manques.map(a => `<p>${esc(a.quoi)} <b>À faire :</b> ${esc(a.faire)}${voir((a.objet && a.objet.type !== 'relation' ? [a.objet] : []).concat(a.autres || []))}</p>`).join('') : ''}</div>`;
    const n = L.filter(ok).length;
    box.innerHTML = `<p class="note">${L.length ? L.length + ' attraction(s) du lieu dans OSM, dont ' + n + ' à ajouter. Rectangles : emprise de chaque attraction dans OSM ; pointillé : zone du lieu.' : 'Aucune attraction trouvée dans OSM pour ce lieu.'} ${relire('Relire OSM')}</p>
      ${L.length ? `<div class="sites"><canvas data-scarte width="${CW * 2}" height="${CH * 2}" style="width:${CW}px;aspect-ratio:${CW}/${CH}" role="img" aria-label="Carte de situation des attractions"></canvas><div class="slist">${L.map(ligne).join('')}</div></div>` : ''}
      <details class="det"><summary>Une attraction manque dans cette liste ?</summary>Seules les relations OSM type=site qui portent attraction=*, tourism=attraction ou contiennent une voie d'attraction sont proposées : créez la relation dans OSM, puis « Relire OSM ».
        ${Z.voies.length ? '<br>Voies d\'attraction sans relation : ' + Z.voies.slice(0, 20).map(v => lien({ type: 'way', id: v.id }, (v.nom ? v.nom + ', ' : '') + 'chemin ' + v.id)).join(' ; ') + (Z.voies.length > 20 ? ' ; et ' + (Z.voies.length - 20) + ' autre(s)' : '') + '.' : ''}
        ${Z.autres.length ? '<br>Relations écartées (pas une attraction) : ' + Z.autres.slice(0, 20).map(r => lien({ type: 'relation', id: r.id }, r.nom || 'relation ' + r.id)).join(' ; ') + (Z.autres.length > 20 ? ' ; et ' + (Z.autres.length - 20) + ' autre(s)' : '') + '.' : ''}</details>`;
    brancher(); const cv = box.querySelector('[data-scarte]'); if (!cv) return;
    // carte : même cadre pour le lieu et toutes les attractions, au moins 8 px par rectangle
    const E = L.map(s => s.emprise).filter(Boolean).concat([Z.bbox]), b = [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...E.map(e => e[i]))), kx = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180), M = 16,
      k = Math.min((CW - 2 * M) / ((b[2] - b[0]) * kx || 1e-6), (CH - 2 * M) / ((b[3] - b[1]) || 1e-6)), X = v => CW / 2 + (v - (b[0] + b[2]) / 2) * kx * k, Y = v => CH / 2 - (v - (b[1] + b[3]) / 2) * k;
    const cadre = e => { const x = X(e[0]), y = Y(e[3]), w = X(e[2]) - x, h = Y(e[1]) - y, W = Math.max(8, w), H = Math.max(8, h); return [x - (W - w) / 2, y - (H - h) / 2, W, H]; };
    const R = L.filter(s => s.emprise).map(s => ({ s, r: cadre(s.emprise) })).sort((p, q) => q.r[2] * q.r[3] - p.r[2] * p.r[3]); let sur = null;
    const peindre = () => { const g = cv.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#1b2742'; g.fillRect(0, 0, CW, CH); g.strokeStyle = '#46526b'; g.lineWidth = 1; g.setLineDash([4, 4]); g.strokeRect(...cadre(Z.bbox)); g.setLineDash([]);
      for (const q of R) { const on = q.s.id === sur; g.fillStyle = C[q.s.etat] + (on ? '66' : '22'); g.fillRect(...q.r); g.strokeStyle = C[q.s.etat]; g.lineWidth = on ? 2.5 : 1; g.strokeRect(...q.r); }
      g.font = '600 11px system-ui'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const mis = []; // noms : au centre ; un nom qui en couvrirait un autre n'apparaît qu'au survol
      for (const q of R.slice().sort((a, c) => (c.s.id === sur) - (a.s.id === sur))) { const t = q.s.nom || 'Sans nom', w = g.measureText(t).width, x = Math.max(4, Math.min(CW - w - 4, q.r[0] + q.r[2] / 2 - w / 2)), y = q.r[1] + q.r[3] / 2;
        if (mis.some(m => x < m[0] + m[2] + 4 && m[0] < x + w + 4 && Math.abs(m[1] - y) < 14)) continue; mis.push([x, y, w]);
        g.strokeStyle = '#0b1120'; g.lineWidth = 3; g.strokeText(t, x, y); g.fillStyle = q.s.id === sur ? '#ffffff' : '#c9d4ea'; g.fillText(t, x, y); } };
    const survol = (id, defile) => { if (id === sur) return; sur = id; peindre(); for (const d of box.querySelectorAll('[data-site]')) { const on = +d.dataset.site === id; d.classList.toggle('sur', on);
      if (on && defile) { const l = d.parentNode, a = d.getBoundingClientRect(), c = l.getBoundingClientRect(); if (a.top < c.top) l.scrollTop -= c.top - a.top; else if (a.bottom > c.bottom) l.scrollTop += Math.min(a.bottom - c.bottom, a.top - c.top); } } };
    const vise = ev => { const c = cv.getBoundingClientRect(), x = (ev.clientX - c.left) * CW / c.width, y = (ev.clientY - c.top) * CH / c.height;
      return R.filter(q => x >= q.r[0] && x <= q.r[0] + q.r[2] && y >= q.r[1] && y <= q.r[1] + q.r[3]).pop() || null; }; // le plus petit rectangle sous la souris
    cv.onmousemove = ev => { const q = vise(ev); cv.style.cursor = q && ok(q.s) ? 'pointer' : 'default'; survol(q ? q.s.id : null, true); }; cv.onmouseleave = () => survol(null);
    cv.onclick = ev => { const q = vise(ev); if (q && ok(q.s)) o.choisir(q.s.id); };
    for (const d of box.querySelectorAll('[data-site]')) { const s = L.find(q => q.id === +d.dataset.site); d.onmouseenter = () => survol(s.id); d.onmouseleave = () => survol(null); d.onfocusin = () => survol(s.id);
      if (ok(s)) { d.style.cursor = 'pointer'; d.onclick = ev => { if (!ev.target.closest('a')) o.choisir(s.id); }; } }
    peindre();
  }
  return { lire, analyse, dessiner };
});
