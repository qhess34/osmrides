'use strict';
/* Section de l'éditeur propre aux voies : rails mobiles (osmrides#64, #69 ; format : docs/ref/editeur.md « Rails mobiles », règles : docs/manoeuvres.md « Positions des rails mobiles »).
   Une seule mécanique pour le pont transbordeur, le rail unique et l'aiguillage coulissant : des GROUPES de rails (1 rail indépendant, ou N rails verrouillés ensemble, déplacés d'un bloc) et, pour chaque
   groupe, ses positions (une position = la distance de chacun de ses rails). Tout se règle sur la carte, sans valeur à saisir : clic sur un rail = fenêtre modale commune
   de l'éditeur (editor/ed/) ; autres rails choisis sur la carte (ou Maj + clic) = « Faire bouger ces rails ensemble », « Séparer les rails » ; glisser un rail = le déplacer (aimant sur
   le circuit et les voies). Liste des positions (nom, endroit) et survol : communs aux rails mobiles du circuit (editeur-positions.js).
   Écrit GAME.site.yard.rails = {groups: [{rails, pos: [{name, d: {<rail>: m}}]}]} ; l'ancien format par rail (0.8.0) est lu. Le moteur en déduit les positions et le chariot
   (engine/voies/garage.js, railsEd()). Passerelle de service par rail (fenêtre du rail) : GAME.site.yard.catwalks = {<id de rail>: left | right | both} (absent = aucune), solidaire du rail. Chargé par editor/ed/ (GET /api/couches) ; X = outils de l'éditeur. */
(function () {
  let X = null, keep = null, cache = null, cacheT = 0, ghost = null, drag0 = null, lastHit = null, snapL = null, pick = false, moveI = -1, opan = null, undo = null, msg = null, armed = false; // undo : état d'avant la dernière modification (« Annuler », docs/ref/ux-positions-rail.md) ; msg : refus expliqué ; armed : « Ajouter une position » attend un glisser
  const $ = id => document.getElementById(id), esc = s => X.esc(s), R2 = v => Math.round(v * 100) / 100;
  // description du moteur (relue au plus toutes les 0,3 s ; null si l'attraction n'a pas de rail mobile réglable)
  function RD() { const t = Date.now(); if (!cache || t - cacheT > 300) { try { cache = X.E('typeof railsEd==="function"?railsEd():null'); } catch (e) { cache = null; } cacheT = t; } return cache; }
  // appareil du garage sans rail mobile réglable (appareilEd() du moteur) : cliquable, fenêtre « Appareil de voie » avec ses réglages (propriétaire 15/12)
  let acache = null, acacheT = 0;
  function AP() { const t = Date.now(); if (!acache || t - acacheT > 300) { try { acache = { v: X.E('typeof appareilEd==="function"?appareilEd():null') }; } catch (e) { acache = { v: null }; } acacheT = t; } return acache.v; }
  // voies de garage (garageEd() du moteur) : clic = fenêtre du garage, seule à porter les réglages de l'appareil et du garage (propriétaire 17/12)
  let gcache = null, gcacheT = 0;
  function GA() { const t = Date.now(); if (!gcache || t - gcacheT > 300) { try { gcache = { v: X.E('typeof garageEd==="function"?garageEd():null') }; } catch (e) { gcache = { v: null }; } gcacheT = t; } return gcache.v; }
  const voieHTML = s => `<div><b>Garage : ${esc(s.nom || 'voie de garage')}</b></div><p class="note">Voie de garage (rail de maintenance) : l'appareil qui y mène et le garage se règlent ici (vitesses, durée de la manœuvre, noms au pupitre). Les positions d'un rail mobile se règlent dans la fenêtre du rail.</p>${X.ongletHTML('garage')}`;
  const devHTML = A => `<div><b>Appareil de voie : ${esc(A.nom)}</b></div><p class="note">Appareil du garage (contour orange en tirets sur la carte) : ses vitesses, la durée de la manœuvre et ses noms au pupitre se règlent ici.</p>${X.ongletHTML('garage')}`;
  const enLigne = (P, p, w) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2)); if (Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]) < w) return true; } return false; };
  const reset = () => { cache = null; ghost = null; drag0 = null; snapL = null; moveI = -1; armed = false; };
  const S0 = () => { const s = X.getSel(); return s && s.t === 'rails' ? s : null; };
  const selId = () => { const s = S0(); if (!s) return null; if (!s.id && lastHit) s.id = lastHit.id; return s.id || null; };
  const railOf = (R, id) => R.rails.find(r => r.id === id);
  // qui bouge : le chariot (rails portés, décalage c) ou un rail seul (escamotable, distance d)
  const mover = (R, r) => r.car ? 'car' : 'ra';
  const curPlace = (R, r) => ghost && ghost.k === mover(R, r) ? ghost.v : r.car ? R.c : r.d;
  const dOf = (r, place) => r.car ? -(place + r.vo) : place; // distance du rail au circuit pour un placement du chariot (c) ou du rail seul (d)
  const W = (R, u, v) => { const F = R.frame; return [F.x + F.tx * u + F.vx * v, F.z + F.tz * u + F.vz * v]; };
  const dAll = (R, ids, place) => Object.fromEntries(ids.map(id => [id, R2(dOf(railOf(R, id), place))]));
  // ── données : groupes de rails verrouillés ensemble et leurs positions ──
  // GAME.site.yard.rails (format à groupes ; ancien format par rail converti), sinon positions effectives du moteur (même comportement à la première modification)
  function groups(R) {
    const g = X.GM().site && X.GM().site.yard && X.GM().site.yard.rails;
    if (g && Array.isArray(g.groups)) return JSON.parse(JSON.stringify(g.groups));
    const ids = k => R.rails.filter(r => mover(R, r) === k).map(r => r.id), out = [], used = new Set();
    if (g) for (const id of Object.keys(g)) { const h = railOf(R, id); if (!h || !g[id] || !Array.isArray(g[id].pos)) continue; // 0.8.0 : rail porteur + rail verrouillé = un bloc
      const I = ids(mover(R, h)); if (I.some(x => used.has(x))) continue; I.forEach(x => used.add(x));
      out.push({ rails: I, pos: g[id].pos.map(q => ({ name: q.name, d: dAll(R, I, h.car ? -q.d - h.vo : q.d) })) }); }
    if (out.length) return out;
    // position jamais nommée (le moteur donne alors son repère du pupitre : P, G, 1…) : nom par défaut
    if (R.car && ids('car').length) { const N = R.car.filter(q => q.name !== String(q.id)).map(q => q.name);
      out.push({ rails: ids('car'), pos: R.car.map((q, i) => { let nm = q.name; if (nm === String(q.id)) N.push(nm = T2ZPositions.nomDefaut(faces(R, 'car', q.c), N, i + 1)); return { name: nm, d: dAll(R, ids('car'), q.c) }; }) }); }
    if (R.ra) out.push({ rails: ids('ra'), pos: R.ra.map(q => ({ name: q.name, d: dAll(R, ids('ra'), q.d) })) });
    return out;
  }
  const grpOf = (D, id) => D.find(g => g.rails.includes(id));
  const placeOf = (R, G, q) => { const r = railOf(R, G.rails[0]); return r.car ? -q.d[r.id] - r.vo : q.d[r.id]; };
  // positions du groupe du rail id : {name, place, conn}
  function positions(R, id) { const D = groups(R), G = grpOf(D, id); if (!G) return []; const k = mover(R, railOf(R, id));
    return G.pos.map(q => { const place = placeOf(R, G, q); return { name: q.name, place, conn: connOf(R, k, place) }; }); }
  // en face de quoi est ce placement : axe d'un rail du bloc (circuit, voie k) ou rien
  function connOf(R, k, place) {
    for (const r of R.rails) { if (mover(R, r) !== k) continue; const d = dOf(r, place); for (const a of r.axes) if (Math.abs(d - a.d) < R.tol) return a.label; }
    return null;
  }
  // noms par défaut possibles d'un placement : ce qui est en face, puis avec le rail qui y est (deux positions sur le circuit, une par rail)
  function faces(R, k, place) { const c = connOf(R, k, place), r = c && R.rails.find(q => mover(R, q) === k && q.axes.some(a => a.label === c && Math.abs(dOf(q, place) - a.d) < R.tol)); return c ? [c, r.name + ' : ' + c] : []; }
  // aimant : placement le plus proche qui met un rail du bloc en face d'un axe, à moins de 11 px écran
  function snapPlace(R, k, place) {
    const s = X.E('cam').s, tol = 11 / s; let best = null, bd = tol;
    for (const r of R.rails) { if (mover(R, r) !== k) continue; for (const a of r.axes) { const p = r.car ? -a.d - r.vo : a.d, e = Math.abs(p - place); if (e < bd) { bd = e; best = { p, label: a.label, r }; } } }
    return best;
  }
  const avant = () => { const y = X.GM().site && X.GM().site.yard; return y && y.rails ? JSON.parse(JSON.stringify(y.rails)) : null; };
  const maxPos = () => (X.S.SL && X.S.SL.rails) ? X.S.SL.rails.n[1] : 12, dire = t => { msg = t; if (X.modalOn()) X.panelLite(); return false; };
  function write(D, s, fait, open) { msg = null; if (fait) undo = { prev: avant(), txt: fait }; keep = { foyer: T2ZPositions.foyer(), sel: s || Object.assign({}, S0()), open: open || X.modalOn() }; reset(); X.siteChange(o => { if (!o.yard) o.yard = {}; o.yard.rails = { groups: D }; }); }
  function revert() { msg = null; undo = { prev: avant(), txt: 'Positions d\'origine remises.' }; keep = { foyer: T2ZPositions.foyer(), sel: S0() && { t: 'rails', id: selId() }, open: X.modalOn() }; reset(); X.siteChange(s => { if (s.yard) delete s.yard.rails; }); }
  function annuler() { const u = undo; if (!u) return false; undo = null; msg = null; keep = { foyer: T2ZPositions.foyer(), sel: S0() && { t: 'rails', id: selId() }, open: X.modalOn() }; reset(); X.siteChange(o => { if (u.prev) { o.yard = o.yard || {}; o.yard.rails = u.prev; } else if (o.yard) delete o.yard.rails; }); return true; }
  function addPos(R, id) {
    const D = groups(R), G = grpOf(D, id), place = curPlace(R, railOf(R, id)); if (!G) return false;
    if (G.pos.length >= maxPos()) return dire(maxPos() + ' positions au plus : en supprimer une d\'abord.');
    const nm = T2ZPositions.nomDefaut(faces(R, mover(R, railOf(R, id)), place), G.pos.map(q => q.name), G.pos.length + 1); G.pos.push({ name: nm, d: dAll(R, G.rails, place) }); write(D, { t: 'rails', id, pos: G.pos.length - 1 }, '« ' + nm + ' » ajoutée.', true); return true;
  }
  // la seule position du bloc sur le circuit : ni déplacée ni supprimée (le moteur en remettrait une)
  const fixe = (R, id, i) => { const P = positions(R, id); return P.length < 2 ? 'Seule position : elle reste' : P[i] && P[i].conn === 'circuit' && P.filter(q => q.conn === 'circuit').length < 2 ? 'Seule position sur le circuit : elle reste' : ''; };
  function savePos(R, id, i, place) { const D = groups(R), G = grpOf(D, id), q = G && G.pos[i]; if (!q || Math.abs(placeOf(R, G, q) - place) < .01) return false;
    if (fixe(R, id, i) && connOf(R, mover(R, railOf(R, id)), place) !== 'circuit') return dire('« ' + q.name + ' » est la seule position sur le circuit : elle reste en place.'); q.d = dAll(R, G.rails, place); write(D, { t: 'rails', id, pos: i }, '« ' + q.name + ' » déplacée.'); return true; }
  function delPos(R, id, i) { const D = groups(R), G = grpOf(D, id); if (!G || !G.pos[i] || fixe(R, id, i)) return false; const nm = G.pos[i].name; G.pos.splice(i, 1); write(D, { t: 'rails', id }, '« ' + nm + ' » supprimée.'); return true; }
  function namePos(R, id, i, nm) { nm = T2ZPositions.nettoie(nm); const D = groups(R), G = grpOf(D, id), P = G && G.pos;
    if (!nm || !P || !P[i] || P[i].name === nm) return false;
    if (P.some((q, j) => j !== i && q.name === nm)) return dire('« ' + nm + ' » est déjà le nom d\'une autre position.'); const old = P[i].name; P[i].name = nm; write(D, { t: 'rails', id, pos: i }, '« ' + old + ' » renommée « ' + nm + ' ».'); return true; }
  /* Groupes (osmrides#69) : un groupe = des rails verrouillés ensemble, de 1 (rail indépendant) à N ; même modèle et même moteur dans tous les cas.
     Former un groupe (merge) : les rails choisis se déplacent d'un bloc ; leurs écarts sont ceux de l'appareil (rails portés : d = -(c + vo)) ; positions = celles des
     groupes réunis (le plus fourni d'abord), ramenées à tout le bloc, sans doublon de placement ni de nom. Défaire un groupe (split) : chaque rail redevient indépendant et
     garde les placements où il est en face de quelque chose (circuit, voie), au moins deux. Fonctions pures (R : rails {id, vo, axes}, tol ; D : groupes). */
  function mergeG(R, D, ids) {
    const Gs = D.filter(g => g.rails.some(id => ids.includes(id))); if (Gs.length < 2) return null;
    const rails = R.rails.map(r => r.id).filter(id => Gs.some(g => g.rails.includes(id))), out = [], n1 = (X && X.S && X.S.SL && X.S.SL.rails) ? X.S.SL.rails.n[1] : 12;
    for (const g of Gs.slice().sort((a, b) => b.pos.length - a.pos.length)) for (const q of g.pos) {
      const a = railOf(R, g.rails[0]), d = {}; for (const id of rails) d[id] = R2(q.d[a.id] + a.vo - railOf(R, id).vo);
      if (out.some(o => Math.abs(o.d[rails[0]] - d[rails[0]]) < R.tol)) continue;
      let nm = q.name, k = 2; while (out.some(o => o.name === nm)) nm = q.name + ' (' + k++ + ')'; out.push({ name: nm, d }); }
    return D.filter(g => !Gs.includes(g)).concat([{ rails, pos: out.slice(0, n1) }]);
  }
  function splitG(R, D, id) {
    const G = D.find(g => g.rails.includes(id)); if (!G || G.rails.length < 2) return null; const out = D.filter(g => g !== G);
    for (const rid of G.rails) { const r = railOf(R, rid), P = [];
      for (const q of G.pos) { const d = q.d[rid]; if (P.some(o => Math.abs(o.d[rid] - d) < R.tol) || P.some(o => o.name === q.name)) continue; P.push({ name: q.name, d: { [rid]: d }, c: r.axes.some(a => Math.abs(d - a.d) < R.tol) }); }
      let K = P.filter(o => o.c); if (K.length < 2) K = K.concat(P.filter(o => !o.c).slice(0, 2 - K.length));
      out.push({ rails: [rid], pos: K.map(o => ({ name: o.name, d: o.d })) }); }
    return out;
  }
  // regrouper les rails choisis / défaire le groupe d'un rail, si l'appareil le permet (R.lockable : pont à deux rails, aiguillage coulissant ; sinon R.lockWhy, bouton grisé)
  function lockIds(R, ids) { if (!R.lockable) return false; const N = mergeG(R, groups(R), ids); if (!N) return false; write(N, { t: 'rails', id: ids[0] }, 'Ces rails bougent maintenant ensemble.'); return true; }
  function unlock(R, id) { if (!R.lockable) return false; const N = splitG(R, groups(R), id); if (!N) return false; write(N, { t: 'rails', id }, 'Rails séparés : chacun bouge seul.'); return true; }
  // ── carte ──
  function strip(oc, P, R, r, place, sty) { // tracé du rail au placement donné
    const d = dOf(r, place); return T2ZPositions.trait(oc, r.pts.map(q => P(...W(R, q[0], q[1] - d))), Math.max(3, 1.1 * X.E('cam').s) * (sty.w || 1), sty);
  }
  const tag = (...a) => T2ZPositions.tag(...a), nomme = (...a) => T2ZPositions.nomme(...a); // editeur-positions.js est chargé après ce fichier
  const mid = L => L[Math.floor(L.length / 2)];
  function near(R, r, d, p, w) { // point p (m) à moins de w du rail r placé à la distance d
    for (let i = 1; i < r.pts.length; i++) { const a = W(R, r.pts[i - 1][0], r.pts[i - 1][1] - d), b = W(R, r.pts[i][0], r.pts[i][1] - d), vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2));
      if (Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vz * t) < w) return true; }
    return false;
  }
  const selIds = R => { const s = S0(); if (!s || !railOf(R, s.id)) return []; if (s.ids) return s.ids; const k = mover(R, railOf(R, s.id)); return R.rails.filter(r => mover(R, r) === k).map(r => r.id); };
  // ── passerelle de service d'un rail mobile : GAME.site.yard.catwalks[<id de rail>] = 'left' | 'right' | 'both' (absent = aucune ; engine/montagnes-russes/dessin.js, CATW.yard) ──
  const CWY = [['none', 'Aucune'], ['left', 'Gauche'], ['right', 'Droite'], ['both', 'Les deux']];
  const cwOf = id => { const c = X.GM().site && X.GM().site.yard && X.GM().site.yard.catwalks, b = X.pth(X.E('SITE_BASE'), ['yard', 'catwalks', id]), v = c && c[id] !== undefined ? c[id] : b; return CWY.some(o => o[0] === v) ? v : 'none'; };
  function setCw(id, v) { keep = { foyer: T2ZPositions.foyer(), sel: Object.assign({}, S0()), open: X.modalOn() }; const b = X.pth(X.E('SITE_BASE'), ['yard', 'catwalks', id]) || 'none';
    reset(); X.siteChange(o => { const same = v === b; if (same) { if (o.yard && o.yard.catwalks) delete o.yard.catwalks[id]; } else { o.yard = o.yard || {}; o.yard.catwalks = o.yard.catwalks || {}; o.yard.catwalks[id] = v; } }); }
  // mâchoires et roues dessinées sur un rail mobile : GAME.site.yard.equip[<id de rail>] = true (absent = rien ; OSM ne les donne pas)
  const eqOf = id => { const c = X.pth(X.GM().site || {}, ['yard', 'equip', id]), b = X.pth(X.E('SITE_BASE'), ['yard', 'equip', id]); return !!(c !== undefined ? c : b); };
  function setEq(id, v) { keep = { foyer: T2ZPositions.foyer(), sel: Object.assign({}, S0()), open: X.modalOn() }; const b = !!X.pth(X.E('SITE_BASE'), ['yard', 'equip', id]);
    reset(); X.siteChange(o => { if (v === b) X.delSite(o, ['yard', 'equip', id]); else { o.yard = o.yard || {}; o.yard.equip = o.yard.equip || {}; o.yard.equip[id] = v; } }); }
  // ── fenêtre modale (actions seulement) ──
  function modalHTML(R) {
    const s = S0(), r = s && railOf(R, s.id); if (!r) return '';
    const D = groups(R), G = grpOf(D, r.id), k = mover(R, r), nm = ids => ids.map(id => esc(railOf(R, id).name)).join(' + ');
    const out = ids => R.rails.some(q => !ids.includes(q.id));
    if (s.ids && s.ids.length > 1 && !s.ids.every(id => G.rails.includes(id))) // rails choisis sur la carte dans plusieurs groupes : les verrouiller ensemble
      return `<div><b>${nm(s.ids)}</b></div><p class="note">${s.ids.length} rails choisis ; ils ne bougent pas ensemble aujourd'hui. Une fois liés, ils se déplacent d'un bloc et chaque position vaut pour tous ces rails.</p>
        <div class="row"><button id="bRLockOn" class="go">Faire bouger ces rails ensemble</button>${out(s.ids) ? '<button id="bRPick">Lier un autre rail (le cliquer sur la carte)</button>' : ''}<button id="bRBack">Ne pas les lier</button></div>`;
    const P = positions(R, r.id), lk = G.rails.length > 1, ici = curPlace(R, r), ou = q => !q.conn ? 'aucune voie en face' : q.conn === 'circuit' ? 'sur le circuit' : 'en face de la ' + q.conn;
    const L = P.map((q, j) => ({ nom: q.name, ou: ou(q), ici: Math.abs(q.place - ici) < .05, fixe: fixe(R, r.id, j) }));
    return `<div><b>${esc(lk ? X.E('DEVN') : r.name)}</b></div>
      <p class="note">${lk ? `Un seul appareil : ses ${G.rails.length} rails bougent ensemble (${nm(G.rails)}).` : 'Ce rail bouge seul.'} Une position = un nom et une place, commandée au pupitre.</p>
      ${T2ZPositions.html(esc, L, { sec: 'rails', id: k, sel: s.pos != null && s.pos < P.length ? s.pos : -1, max: maxPos(), idAnnuler: 'bRUndo', idAjouter: 'bRAdd', fait: undo && undo.txt, msg })}
      ${X.E('SITE.kind') === 'wood' ? `<div class="note"><b>Passerelle de service</b> : sans objet, une voie en bois n'a pas de passerelle de service (la travée de 3 m en fait office).</div>` : `<div class="note"><b>Passerelle de service</b> sur ${esc(r.name)} : solidaire du rail, elle bouge avec lui${lk ? ' (propre à chaque rail ; le groupe les déplace d\'un bloc)' : ''}. Côtés vus dans le sens de marche du rail.</div>
      <div class="row" role="group" aria-label="Passerelle de service du rail">${CWY.map(([v, n]) => `<button data-rcw="${v}" aria-pressed="${v === cwOf(r.id)}">${n}</button>`).join('')}</div>`}
      <div class="note"><b>Freins et roues de propulsion</b> dessinés sur ${esc(r.name)} (OSM ne les donne pas ; le fonctionnement ne change pas).</div>
      <div class="row" role="group" aria-label="Freins et roues du rail">${[[0, 'Aucun'], [1, 'Dessinés']].map(([v, n]) => `<button data-req="${v}" aria-pressed="${!!v === eqOf(r.id)}">${n}</button>`).join('')}</div>
      <div class="row">${lk ? '<button id="bRLockOff"' + (R.lockable ? '' : ' disabled title="' + esc(R.lockWhy || 'impossible sur cet appareil') + '"') + '>Séparer les rails (chacun bouge seul)</button>' : ''}${R.lockable && out(G.rails) ? '<button id="bRPick">Lier un autre rail (le cliquer sur la carte)</button>' : ''}<button id="bRRev" ${R.rec ? '' : 'disabled'}>Remettre les positions d'origine</button></div>`;
  }
  function modalBind(R) {
    const s = S0(), r = s && railOf(R, s.id); if (!r) return; const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
    for (const el of $('selBox').querySelectorAll('[data-rcw]')) el.onclick = () => setCw(r.id, el.dataset.rcw);
    for (const el of $('selBox').querySelectorAll('[data-req]')) el.onclick = () => setEq(r.id, el.dataset.req === '1');
    on('bRLockOn', () => lockIds(R, s.ids));
    on('bRLockOff', () => unlock(R, r.id));
    on('bRBack', () => { X.setSel({ t: 'rails', id: r.id }); ghost = null; X.openSel(); });
    on('bRAdd', () => { armed = true; msg = null; X.closeSel(); X.panel(); });
    on('bRRev', revert); on('bRUndo', annuler);
    T2ZPositions.lier($('selBox'), { nommer: (i, n) => namePos(R, r.id, i, n), supprimer: i => delPos(R, r.id, i) });
    { const k = mover(R, r), L = []; for (const q of positions(R, r.id).concat([{ place: curPlace(R, r) }])) for (const rr of R.rails) if (mover(R, rr) === k) for (const t of [rr.pts[0], rr.pts[rr.pts.length - 1]]) L.push(W(R, t[0], t[1] - dOf(rr, q.place))); T2ZPositions.degage(X, 'rails:' + k, L); } // la fenêtre ne couvre ni le rail ni ses positions
    on('bRPick', () => { pick = true; X.closeSel(); X.panel(); });
  }
  T2ZEditeur.section({ id: 'rails',
    hit(p, tol, x) { X = x; const R = RD(); if (!R) return; const w = Math.max(tol, .8), s = S0(), r0 = s && railOf(R, s.id), k = r0 && mover(R, r0), P = r0 ? positions(R, r0.id) : [];
      const onPos = i => P[i] && R.rails.some(r => mover(R, r) === k && near(R, r, dOf(r, P[i].place), p, w * .8)) ? (lastHit = { p, id: r0.id }, { t: 'rails', id: r0.id, pos: i, m: 'pos' }) : null;
      if (s && s.pos != null && onPos(s.pos)) return onPos(s.pos); // position choisie : prioritaire (glisser = la redéplacer)
      for (const r of R.rails) if (near(R, r, dOf(r, curPlace(R, r)), p, w)) { lastHit = { p, id: r.id }; return { t: 'rails', id: r.id, m: r.id }; }
      for (let i = 0; i < P.length; i++) if (onPos(i)) return onPos(i); // positions dessinées du bloc choisi
      for (const kk of ['car', 'ra']) { const q0 = kk !== k && R.rails.find(r => mover(R, r) === kk), Q = q0 ? positions(R, q0.id) : []; // positions sans voie en face, toujours dessinées
        for (let i = 0; i < Q.length; i++) if (!Q[i].conn && R.rails.some(r => mover(R, r) === kk && near(R, r, dOf(r, Q[i].place), p, w * .8))) { lastHit = { p, id: q0.id }; return { t: 'rails', id: q0.id, pos: i, m: 'pos' }; } } },
    // position sous la souris (celle où est le rail, si c'est lui) : surlignée sur la carte et dans la liste
    survol(h, x) { X = x; const R = h && RD(), r = R && railOf(R, h.id); if (!r) return null; const s = S0(), k = mover(R, r), r0 = s && railOf(R, s.id); if (h.pos == null && !(r0 && mover(R, r0) === k)) return null;
      const i = h.pos != null ? h.pos : positions(R, r.id).findIndex(q => Math.abs(q.place - curPlace(R, r)) < R.tol); return i >= 0 ? T2ZPositions.cle('rails', k, i) : null; },
    drag(p, x) { X = x; const R = RD(); if (!R) { const s = S0(); if (s && s.id === 'dev') { if (!opan) { opan = s.p || p; X.E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = X.E('cam'); c.x -= p[0] - opan[0]; c.z -= p[1] - opan[1]; } return; } // rail lu dans OSM : glisser = déplacer la carte
      const s = S0(), r = s && railOf(R, s.id); if (!r) return;
      const k = mover(R, r);
      if (!drag0) { if (s.pos != null) { moveI = s.pos; ghost = { k, v: positions(R, r.id)[s.pos].place }; } drag0 = { p0: lastHit ? lastHit.p : p, v0: curPlace(R, r) }; }
      const dv = (p[0] - drag0.p0[0]) * R.frame.vx + (p[1] - drag0.p0[1]) * R.frame.vz; let v = k === 'car' ? drag0.v0 + dv : drag0.v0 - dv; // glisser le long du coulissement
      const sn = snapPlace(R, k, v); snapL = sn; if (sn) v = sn.p; ghost = { k, v: R2(v) }; },
    end(d, x) { X = x; const d0 = drag0; drag0 = null; opan = null; armed = false; const R = RD(), s = S0(); if (!R || !s || !ghost) return;
      if (moveI >= 0) { const i = moveI; moveI = -1; if (!savePos(R, s.id, i, ghost.v)) { ghost = null; if (msg) X.openSel(); } return; } // position redéplacée : enregistrée au lâcher
      if (!d0 || Math.abs(ghost.v - d0.v0) < R.tol / 2) { ghost = null; return; } // rail glissé puis lâché : nouvelle position là, sauf sur une position existante (choisie)
      const P = positions(R, s.id), i = P.findIndex(q => Math.abs(q.place - ghost.v) < R.tol); if (i < 0 && addPos(R, s.id)) return;
      ghost = null; if (i >= 0) { X.setSel({ t: 'rails', id: s.id, pos: i }); msg = 'Lâché sur « ' + P[i].name + ' » : aucune position ajoutée.'; } X.openSel(); },
    tap(d, x, e, prev) { X = x; drag0 = null; opan = null; armed = false; msg = null; const R = RD(); if (!R) return; const was = pick; pick = false; moveI = -1;
      if (d.pos != null) return; // position cliquée : sa ligne est encadrée dans la fenêtre
      if ((was || (e && e.shiftKey)) && prev && prev.t === 'rails' && prev.id && R.lockable) { // rail de plus choisi sur la carte (sélection multiple)
        const D = groups(R), ids = [...new Set((prev.ids || grpOf(D, prev.id).rails).concat(grpOf(D, d.id).rails))];
        X.setSel({ t: 'rails', id: prev.id, ids: ids.every(id => grpOf(D, prev.id).rails.includes(id)) ? undefined : ids }); } },
    draw(P, oc, x) { X = x; const R = RD(); if (!R) { const A = AP(); if (!A) return; const on = !!(S0() && S0().id === 'dev'), L = A.pts.map(q => P(q[0], q[1])), sc = X.E('cam').s;
        oc.setLineDash([6, 4]); oc.strokeStyle = on ? '#f2c14e' : '#d08a3a'; oc.globalAlpha = on ? .85 : .55; oc.lineWidth = Math.max(3, 1.1 * sc) * (on ? 1 : .8); oc.beginPath(); L.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1; oc.setLineDash([]);
        if (sc > 2.2 || on) tag(oc, mid(L), A.nom, on ? '#f2c14e' : '#e0a060'); return; }
      const s = S0(), sr = s && railOf(R, s.id), on = new Set(sr ? selIds(R) : []);
      for (const r of R.rails) { const o = on.has(r.id); strip(oc, P, R, r, curPlace(R, r), { col: o ? '#f2c14e' : '#d08a3a', a: o ? .75 : .45, w: o ? 1 : .8 }); } // rails à leur place (contour orange), rails choisis : clair
      const k = sr && mover(R, sr);
      for (const kk of ['car', 'ra']) { const r0 = R.rails.find(r => mover(R, r) === kk); if (!r0) continue; const mine = kk === k && !(s && s.ids && s.ids.length > 1);
        positions(R, r0.id).forEach((q, i) => { // positions : toutes pour le bloc choisi (cliquables), sinon seulement celles sans voie en face (tag « non connecté »)
          if (!mine && q.conn) return; const cur = mine && s.pos === i; let L = null;
          for (const r of R.rails) if (mover(R, r) === kk) L = strip(oc, P, R, r, q.place, { col: cur ? '#f2c14e' : '#c9ced8', dash: [5, 4], a: cur ? .95 : .7, w: .35 });
          const t = q.name + (q.conn ? '' : ' — aucune voie en face'), col = cur ? '#f2c14e' : q.conn ? '#c9ced8' : '#e8b0a0'; if (L && (ghost || T2ZPositions.active() !== T2ZPositions.cle('rails', kk, i))) mine ? nomme(oc, L, t, col) : tag(oc, mid(L), t, col); }); }
      if (sr) { const L = strip(oc, P, R, sr, curPlace(R, sr), { col: '#fff', w: .25 }), c = connOf(R, k, curPlace(R, sr));
        if (snapL) { const q = mid(L); oc.strokeStyle = '#fff'; oc.lineWidth = 2; oc.beginPath(); oc.arc(q[0], q[1], 11, 0, 7); oc.stroke(); }
        tag(oc, L[L.length - 1], sr.name + (c ? ' — en face : ' + c : ' — aucune voie en face'), c ? '#f2c14e' : '#e8b0a0'); }
      if (pick && sr) tag(oc, mid(strip(oc, P, R, sr, curPlace(R, sr), { col: '#fff', w: .15 })), 'Cliquer un autre rail', '#fff');
      if (armed && sr && !ghost) tag(oc, mid(strip(oc, P, R, sr, curPlace(R, sr), { col: '#fff', w: .15 })), 'Glisser le rail vers sa nouvelle place', '#fff');
      if (!ghost) for (const kk of ['car', 'ra']) { const r0 = R.rails.find(r => mover(R, r) === kk); if (r0) positions(R, r0.id).forEach((q, i) => { if (T2ZPositions.active() !== T2ZPositions.cle('rails', kk, i)) return;
        T2ZPositions.surligne(oc, R.rails.filter(r => mover(R, r) === kk).map(r => r.pts.map(a => P(...W(R, a[0], a[1] - dOf(r, q.place))))), X.E('cam').s, q.name + (q.conn ? '' : ' — aucune voie en face')); }); } },
    hitBas(p, tol, x) { X = x; const h = this._bas0(p, tol); if (h) return h; const V = GA(), w = Math.max(tol, 1.2); for (const l of V || []) if (enLigne(l.pts, p, w)) return { t: 'rails', id: 'voie', m: 'voie', p, nom: l.name }; },
    _bas0(p, tol) { if (RD()) return; const A = AP(); return A && enLigne(A.pts, p, Math.max(tol, 1.2)) ? { t: 'rails', id: 'dev', m: 'dev', p } : undefined; },
    selHTML(x) { X = x; const sv = S0(); if (sv && sv.id === 'voie') return voieHTML(sv); const R = RD(); if (R) return modalHTML(R); const A = AP(); return A ? devHTML(A) : ''; },
    selBind(x) { X = x; const sv = S0(); if (sv && sv.id === 'voie') return X.ongletBind('garage', $('selBox')); const R = RD(); if (R) return modalBind(R); if (AP()) X.ongletBind('garage', $('selBox')); },
    panel(x) { X = x; drag0 = null; cache = null; const R = RD(); // sélection rendue après une reconstruction
      const k = keep; keep = null; if (R && k && k.sel && railOf(R, k.sel.id) && (!X.getSel() || S0())) T2ZPositions.rendre(X, k); },
    ed(x) { X = x; const cur = () => { const R = RD(); return [R, selId()]; };
      return { rails: { info: () => RD(), groups: () => groups(RD()), sel: id => { X.setSel({ t: 'rails', id }); X.panel(); }, ghost: () => ghost, pick: () => pick,
        setGhost: v => { const [R, id] = cur(); ghost = { k: mover(R, railOf(R, id)), v }; X.panel(); },
        add: () => { const [R, id] = cur(); return addPos(R, id); }, save: i => { const [R, id] = cur(); return savePos(R, id, i, curPlace(R, railOf(R, id))); }, del: i => { const [R, id] = cur(); return delPos(R, id, i); },
        name: (i, n) => { const [R, id] = cur(); return namePos(R, id, i, n); }, revert: () => revert(), undo: () => annuler(), undoTxt: () => undo && undo.txt,
        lock: on => { const R = RD(); return on ? lockIds(R, R.rails.map(r => r.id)) : unlock(R, selId() || R.master); }, merge: ids => lockIds(RD(), ids), split: id => unlock(RD(), id),
        _merge: (R, D, ids) => mergeG(R, D, ids), _split: (R, D, id) => splitG(R, D, id),
        conn: () => { const [R, id] = cur(); return connOf(R, mover(R, railOf(R, id)), curPlace(R, railOf(R, id))); } } }; } });
})();
