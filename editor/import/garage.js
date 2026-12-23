'use strict';
/* Garage et aiguillage déduits de la relation, compléments à télécharger. Partie de editor/import-osm.js (Node : require ; navigateur : self.ImportOSMParts). */
(function (I) {
  const { DEG } = I; // des fichiers chargés avant
  // ── Garage et aiguillage déduits des tronçons de la relation type=site (osmrides#54, #65 ; docs/ref/import-osm.md, « Garage et aiguillage ») ──
  // Clés de la fiche (noms des fiches écrites à la main, lus par les SITE des jeux) : garage (une voie) ou gar1…n (de la plus proche de l'appareil à la plus éloignée),
  // switch (tronçon mobile en S d'un aiguillage coulissant), garA / garB (rail mobile du circuit / rail du chariot d'un pont transbordeur à deux rails),
  // gS (tronçon en S entre un nœud du circuit à trois branches et la voie de garage). Rend { yard, questions } : appareil reconnu (indication pour SITE.yard) et questions à choix.
  // Voies de train (garage, rails mobiles, aiguillage) : jamais des chemins de visiteurs (propriétaire, 04/12 ; moteur : engine/noyau/base.js CLE_VOIE_TRAIN). La fiche les liste à part dans `train_paths`.
  const VOIE_GARAGE = /^(maintenance|storage|yard|siding)$/, ZONE_TAG = /^(waiting|brake_run|block_brake|storage|transfer)$/;
  const CONTACT = 2, PARALLELE = 5; // m : bout d'un tronçon mobile « au contact » d'une voie de garage ; degrés : rail du chariot parallèle au rail mobile du circuit (ESTIMÉS)
  function deduceYard(c) {
    const { WAY, NTAG, MW, track, nd, pxz, spec, paths, notes, todo } = c, questions = [], T = w => WAY.get(w).t;
    const role = w => T(w)['roller_coaster:track'] || T(w).service || '';
    const kind = w => { const r = role(w); return r === 'moving' ? 'moving' : VOIE_GARAGE.test(r) ? 'lane' : r ? 'autre' : 'libre'; };
    const ends = w => { const n = nd(w); return [n[0], n[n.length - 1]]; }, P = w => nd(w).map(pxz), val = ws => ws.length === 1 ? Number(ws[0]) : ws.map(Number),
      ids = ws => ws.map(w => 'w' + w).join(' + ');
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const dseg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz,
      t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0; return dist(p, [a[0] + t * dx, a[1] + t * dz]); };
    const dline = (p, L) => L.reduce((m, Q) => Math.min(m, Q.length < 2 ? dist(p, Q[0]) : Q.slice(1).reduce((n, q, i) => Math.min(n, dseg(p, Q[i], q)), Infinity)),
      Infinity);
    const chord = w => { const p = P(w), a = p[0], b = p[p.length - 1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    const angle = (u, v) => { const d = Math.abs(u - v) % Math.PI; return Math.min(d, Math.PI - d) * DEG; }; // entre deux directions, sans le sens
    const inTrack = new Set(track), cn = new Set(track.flatMap(nd));
    const off = [...new Set(MW)].filter(w => !inTrack.has(w) && nd(w).length > 1 && (
      T(w).roller_coaster === 'track' || /^(rail|narrow_gauge|miniature|light_rail|funicular)$/.test(T(w).railway || '')));
    const mvC = track.filter(w => role(w) === 'moving'), mvO = off.filter(w => kind(w) === 'moving');
    // branches : tronçons hors circuit dont un bout est un nœud du circuit (nœud à trois branches) ; sans rôle = tronçon en S (gS)
    const br = off.filter(w => (kind(w) === 'libre' || kind(w) === 'lane') && ends(w).some(n => cn.has(n))), gS = br.filter(w => kind(w) === 'libre');
    // voies de garage : tronçons maintenance (storage, yard, siding) reliés bout à bout, prolongés par les tronçons sans rôle qui les touchent
    const pool = off.filter(w => (kind(w) === 'lane' || kind(w) === 'libre') && !gS.includes(w)), seen = new Set(), comps = [];
    for (const w0 of pool) { if (seen.has(w0) || kind(w0) !== 'lane') continue; const comp = [w0]; seen.add(w0);
      for (let i = 0; i < comp.length; i++) for (const w of pool) if (!seen.has(w) && ends(w).some(n => ends(comp[i]).includes(n))) { seen.add(w); comp.push(w); }
      comps.push(comp); }
    const A = mvC.concat(mvO, br).map(P); if (!A.length) A.push(...track.map(P)); // appareil (rails mobiles, branches), sinon circuit
    const deg = (comp, n) => comp.filter(w => ends(w).includes(n)).length;
    const chain = comp => { // tronçons dans l'ordre, depuis le bout le plus proche de l'appareil
      const fr = comp.flatMap(w => ends(w).filter(n => deg(comp, n) === 1).map(n => [w, n]));
      if (fr.length !== 2) { todo.push('voie de garage ramifiée ou fermée (' + ids(comp) + ') : ordre des tronçons à vérifier'); return comp.slice(); }
      fr.sort((a, b) => dline(pxz(a[1]), A) - dline(pxz(b[1]), A));
      const out = [], used = new Set(); let [w, n] = fr[0];
      while (w) { out.push(w); used.add(w); const e = ends(w), nx = e[0] === n ? e[1] : e[0]; n = nx; w = comp.find(x => !used.has(x) && ends(x).includes(nx)); }
      return out; };
    const lanes = comps.map(chain).map(l => ({ l,
      d: (dline(pxz(ends(l[0])[0]), A) + dline(pxz(ends(l[l.length - 1])[1]), A)) / 2 })).sort((a, b) => a.d - b.d).map(o => o.l);
    // tronçons mobiles hors circuit : au contact d'une voie de garage = S d'un aiguillage coulissant ; parallèle à un rail mobile du circuit = rail du chariot d'un pont
    const LE = lanes.flatMap(l => l.flatMap(ends)).map(pxz), sw = [], car = [], amb = [];
    for (const m of mvO) { const touch = ends(m).map(pxz).some(p => LE.some(q => dist(p, q) < CONTACT)), par = mvC.some(a => angle(chord(a), chord(m)) < PARALLELE);
      (touch && !par ? sw : par && !touch ? car : amb).push(m); }
    if (car.length > 1) amb.push(...car.splice(0));
    const key = base => { let k = base, n = 1; while (paths[k] != null) k = base + (++n); return k; }, got = [];
    if (lanes.length === 1) { const k = key('garage'); paths[k] = val(lanes[0]); got.push(k + ' ' + ids(lanes[0])); }
    else lanes.forEach((l, i) => { const k = key('gar' + (i + 1)); paths[k] = val(l); got.push(k + ' ' + ids(l)); });
    for (const m of sw) { const k = key('switch'); paths[k] = Number(m); got.push(k + ' w' + m); }
    if (car.length) { paths[key('garB')] = Number(car[0]); got.push('garB w' + car[0]); if (mvC.length) { paths[key('garA')] = val(mvC); got.push('garA ' + ids(mvC)); } }
    for (const w of gS) { const k = key('gS'); paths[k] = Number(w); got.push(k + ' w' + w); }
    for (const m of amb) { // même forme que deduceQueues : le choix 1 (aucun : rien d'inventé) est celui de la fiche par défaut
      const ch = [{ label: 'aucun des deux : laissé hors de la fiche', answers: {} },
        { label: 'tronçon en S d\'un aiguillage coulissant (relie le circuit à une voie de garage)', answers: { paths: { switch: Number(m) } } }];
      if (mvC.length) ch.push({ label: 'rail du chariot d\'un pont transbordeur (parallèle au rail mobile du circuit ' + ids(mvC) + ')',
        answers: { paths: { garB: Number(m), garA: val(mvC) } } });
      questions.push({ id: 'mobile:' + m, way: m, text: 'Tronçon mobile hors circuit w' + m + ' : quel rôle ?', choices: ch, default: 0 }); }
    // appareil : zone de raccordement lue dans l'ordre du circuit (gare = 'St' ; dernière zone avant les rails mobiles = 'brake', alias de ZF, docs/manoeuvres.md)
    const zoneOf = w => role(w) === 'station' ? 'St' : ZONE_TAG.test(role(w)) ? 'B' : null, N = track.length;
    const walk = (i, dir) => { for (let k = 1; k <= N; k++) { const w = track[((i + dir * k) % N + N) % N], z = zoneOf(w); if (z) return { w, z }; } return null; };
    let yard = null, how = '';
    const atMv = () => { const f = walk(track.indexOf(mvC[0]), -1); return f ? (f.z === 'St' ? 'St' : 'brake') : null; };
    if (car.length) { yard = { device: 'traverser', at: atMv() }; how = 'pont transbordeur à deux rails'; }
    else if (sw.length) { yard = { device: 'switch', at: atMv() }; how = 'aiguillage coulissant'; }
    else if (mvC.length && lanes.length && !mvO.length && !br.length) { yard = { device: 'traverser', single: true, at: atMv() };
      how = 'pont transbordeur à rail unique (rail mobile du circuit)'; }
    else if (br.length === 1 && !mvC.length && !mvO.length && lanes.length) { // nœud à trois branches (#65) : aiguillage rotatif, sans réglage dans l'éditeur
      const w = br[0], n = ends(w).find(x => cn.has(x)), seq = [];
      for (const t of track) { let q = nd(t); if (seq.length && q[0] !== seq[seq.length - 1]) q = q.slice().reverse(); seq.push(...(seq.length ? q.slice(1) : q)); }
      if (seq[seq.length - 1] === seq[0]) seq.pop(); // anneau des nœuds du circuit, dans le sens de marche
      const L = seq.length, p = seq.indexOf(n), nxt = seq[(p + 1) % L], a = pxz(seq[(p - 1 + L) % L]), b = pxz(nxt), bn = nd(w),
        o = pxz(bn[0] === n ? bn[1] : bn[bn.length - 2]), q0 = pxz(n);
      const back = (b[0] - a[0]) * (o[0] - q0[0]) + (b[1] - a[1]) * (o[1] - q0[1]) < 0; // branche tournée vers l'amont : le train y entre en marche arrière depuis la zone suivante
      const wi = track.findIndex(t => nd(t).includes(n) && nd(t).includes(nxt)), f = walk(wi < 0 ? 0 : wi, back ? 1 : -1) || null;
      yard = { device: 'switch', rotary: true, s: gS.length > 0, back, at: f && f.z === 'St' ? 'St' : null };
      if (!f) todo.push('aiguillage du nœud n' + n + ' : aucune zone (gare ou zone de freinage) ' + (back ? 'après' :
        'avant') + ' lui sur le circuit : SITE.yard.at à écrire à la main');
      else if (f.z !== 'St') todo.push('aiguillage du nœud n' + n + ' : zone de raccordement w' + f.w + ' (zone de freinage) : numéro B<k> à confirmer dans SITE.yard.at');
      if (!back) todo.push('aiguillage du nœud n' + n + ' pris en pointe (entrée en marche avant) : cas non rencontré, à vérifier');
      how = 'aiguillage rotatif au nœud n' + n + ((NTAG.get(n) || {}).railway === 'switch' ? ' (railway=switch)' :
        ' (sans railway=switch : nœud à trois branches seulement)') + (back ? ', entrée en marche arrière' : ''); }
    else if (mvC.length && !lanes.length && !mvO.length &&
      !br.length) { // rail mobile du circuit SANS voie de garage (osmrides#74) : l'appareil est ce tronçon (repères tr0 → tr1 de l'import), positions réglées dans l'éditeur
      yard = { device: 'switch', mobile: true, lanes: [], at: 'St' };
        how = 'rail mobile du circuit sans voie de garage (' + ids(mvC) + ', positions à régler dans l\'éditeur : Rails mobiles)';
      notes.push('appareil : ' + how); }
    else if (lanes.length || mvO.length ||
      br.length) todo.push('garage : appareil non reconnu sans ambiguïté (voies ' + lanes.length + ', rails mobiles du circuit ' + mvC.length + ', hors circuit ' + mvO.length + ', branches ' + br.length + ') : SITE.yard à écrire à la main');
    if (yard && !yard.at && !yard.rotary) todo.push('garage : aucune zone (gare ou zone de freinage) avant le rail mobile du circuit : SITE.yard.at à écrire à la main');
    if (got.length) notes.push('garage : ' + got.join(', ') + (how ? ' ; appareil : ' + how + (yard.at ? ', raccordé à ' + yard.at : '') : ''));
    if (got.length || questions.length) spec.note_garage = 'Déduit d\'OSM (#54) : ' + (got.join(', ') || 'aucune voie') + (how ? ' ; ' + how : '') + (questions.length ?
      ' ; à confirmer : ' + questions.map(q => q.text).join(' ; ') : '') + '. Le reste de SITE.yard (côté, longueurs, vitesses) reste dans le jeu.';
    for (const q of questions) todo.push('question : ' + q.text + ' (' + q.choices.map((c, i) => (i + 1) + '. ' + c.label).join(' ; ') + ')');
    if (yard) yard.ways = Object.fromEntries(Object.entries(paths).filter(([k]) => /^(garage|switch|gar[AB]|gar\d+|gS)\d*$/.test(k)));
    return { yard, questions };
  }
  function needed(els, spec, max) { // compléments : tronçons de la fiche absents (way/<id>/full), multipolygones coupés par la zone (relation/<id>/full)
    const W = new Set(), urls = []; for (const e of els) if (e.type === 'way') W.add(String(e.id));
    const ids = (spec.track_ways || []).concat(Object.values(spec.paths || {}).flat(), Object.values(spec.polys || {}), spec.drop_ways || []).map(String);
    for (const m of [...new Set(ids)]) if (!W.has(m)) urls.push('/api/0.6/way/' + m + '/full.json');
    for (const e of els) if (e.type === 'relation' && e.tags && e.tags.type === 'multipolygon' &&
      (e.members || []).some(m => m.type === 'way' && !W.has(String(m.ref)))) urls.push('/api/0.6/relation/' + e.id + '/full.json');
    return urls.slice(0, max || 40);
  }
  Object.assign(I, { deduceYard, needed });
})(typeof module === 'object' && module.exports ? require('./socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
