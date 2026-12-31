'use strict';
/* Montagnes russes lues dans OSM (docs/ref/import-osm.md) : chaîne des tronçons, impasses, profil, gare, lifts, rails mobiles, profil estimé. Déclaré à l'import par import.js.
   Chargé par editor/import-osm.js (Node) ou par la page de l'éditeur, après editor/import/ (I : parties communes), jamais par le jeu. */
(function (I) {
  const { fsum, pyFloat, pyRound, pyRoundInt, pmod, pysum, DEG, hyp, isIntLit, fnum, lusEle, solEle, noeudsVoie } = I;
  /* Impasses d'un circuit à rebroussement (docs/ref/import-osm.md « Circuit à rebroussement ») : une suite de tronçons qui part d'un nœud du circuit et finit au butoir
     (railway=buffer_stop), là où le circuit fait demi-tour sur place (plus de 90° entre l'arrivée et le départ). ways : tous les tronçons de voie ; boucle : nœuds de la
     boucle fermée, sans impasse. -> [{noeud, ways: [aiguillage … butoir], nodes: [idem]}], dans l'ordre de la boucle. */
  function impasses(ways, boucle, nds, NTAG, xy) {
    const R = [], B = boucle.slice(0, -1), n = B.length, dedans = new Set(B), ends = new Map();
    for (const m of ways) { const q = nds(m); for (const e of [q[0], q[q.length - 1]]) { if (!ends.has(e)) ends.set(e, []); ends.get(e).push(m); } }
    B.forEach((i, k) => {
      const [a, o, b] = [B[pmod(k - 1, n)], i, B[(k + 1) % n]].map(j => xy(j)); if ((o[0] - a[0]) * (b[0] - o[0]) + (o[1] - a[1]) * (b[1] - o[1]) >= 0) return;
      for (const m0 of ends.get(i) || []) { const W = [], N = [i]; let m = m0, last = i;
        while (m) { let q = nds(m); if (q[0] !== last) q = q.slice().reverse(); if (q.slice(1).some(j => dedans.has(j))) { N.length = 1; break; }
          W.push(m); N.push(...q.slice(1)); last = q[q.length - 1]; const p = m; m = (ends.get(last) || []).find(w => w !== p && !W.includes(w)); }
        if (N.length > 1 && (NTAG.get(last) || {}).railway === 'buffer_stop') { R.push({ noeud: i, ways: W, nodes: N }); break; } }
    });
    return R;
  }

  function circuit(K) {
    const { track, WAY, NODE, NTAG, nds, W, tags, xy, dist, spec, specRaw, TUNV, levelInt, lvOfWay, p, warn } = K;
    const ends = new Map(), push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    const miss = track.filter(m => !WAY.has(m));
      if (miss.length) throw new I.Stop('tronçon(s) de voie absent(s) d\'OSM (supprimé(s) ou hors de l\'extrait) : ' + miss.map(m => 'w' + m).join(', '));
    // impasses : les tronçons qui mènent à un butoir sont mis de côté, la boucle est lue sans eux, puis ils sont insérés à l'aller et au retour
    const bouts = new Map(), COTE = new Set(); for (const m of track) { const n = nds(W(m)); for (const e of [n[0], n[n.length - 1]]) push(bouts, e, m); }
    for (const [e, ms] of bouts) if (ms.length === 1 && (NTAG.get(e) || {}).railway === 'buffer_stop') { let last = e, m = ms[0];
      while (m && !COTE.has(m)) { COTE.add(m); const n = nds(W(m)); last = n[0] === last ? n[n.length - 1] : n[0]; const r = bouts.get(last).filter(w => w !== m); m = r.length === 1 ? r[0] : null; } }
    const boucle = track.filter(m => !COTE.has(m));
    for (const m of boucle) { const n = nds(W(m)); push(ends, n[0], m); push(ends, n[n.length - 1], m); }
    const cur = String(spec.start_way); let seq = nds(W(cur)); if (spec.start_reversed) seq = seq.slice().reverse();
    const used = new Set([cur]), chain = seq.slice(), ewy = Array(seq.length - 1).fill(cur); let last = seq[seq.length - 1];
    for (;;) {
      const nx = (ends.get(last) || []).filter(m => !used.has(m)); if (!nx.length) break;
      const m = nx[0]; used.add(m); let n = nds(W(m)); if (n[0] !== last) n = n.slice().reverse();
      chain.push(...n.slice(1)); last = n[n.length - 1]; for (let k = 1; k < n.length; k++) ewy.push(m);
    }
    if (used.size !== boucle.length) throw new I.Stop('circuit ouvert, tronçons non reliés : ' + boucle.filter(m => !used.has(m)).map(m => 'w' + m).join(', '));
    if (chain[0] !== chain[chain.length - 1]) throw new I.Stop('circuit ouvert : le circuit ne se referme pas');
    const IMP = COTE.size ? impasses([...COTE], chain, m => nds(W(m)), NTAG, i => xy(i)) : [], REB = []; // REB : [arête de la pointe à l'aller, du butoir, de la pointe au retour]
    const oubli = [...COTE].filter(m => !IMP.some(q => q.ways.includes(m)));
    if (oubli.length) throw new I.Stop('impasse sans rebroussement du circuit à son aiguillage : ' + oubli.map(m => 'w' + m).join(', '));
    if (IMP.length % 2) throw new I.Stop('circuit à ' + IMP.length + ' rebroussement(s) : il en faut un nombre pair');
    for (const q of IMP) { const k = chain.indexOf(q.noeud), al = [], c = q.nodes.length - 1; // trajet déplié : la boucle passe à l'aiguillage, va au butoir et en revient
      for (const m of q.ways) for (let j = 1; j < nds(W(m)).length; j++) al.push(m);
      chain.splice(k + 1, 0, ...q.nodes.slice(1), ...q.nodes.slice(0, -1).reverse()); ewy.splice(k, 0, ...al, ...al.slice().reverse()); REB.push([k, k + c, k + 2 * c, q.noeud]); }
    const retour = i => REB.some(r => r[1] <= i && i < r[2]); // arête parcourue une seconde fois, en sortant de l'impasse
    if (REB.length) p('  rebroussements : ' + IMP.map(q => 'aiguillage n' + q.noeud + ', impasse ' + q.ways.map(m => 'w' + m).join(', ')).join(' ; '));
    const chain_ways = ewy.filter((m, k) => k === 0 || ewy[k - 1] !== m);
    const raw = chain.slice(0, -1).map(i => xy(i)), N0 = raw.length;
    const L0 = fsum(raw.map((q, i) => dist(q, raw[(i + 1) % N0])));
    const is_tunnel = t => { const l = pyFloat(t.layer ?? '0'); const lay = l == null ? 0 : l; return TUNV.includes(t.tunnel) || (t.covered === 'yes' && lay < 0); };
    const tun_edges = new Map(), TUN_IGN = new Set((spec.tunnels_ignore || []).map(String)), ek = (a, b) => a < b ? a + ',' + b : b + ',' + a;
    for (const m of track) if (!TUN_IGN.has(m) && is_tunnel(tags(W(m)))) {
      const nn = nds(W(m)), l_ = tags(W(m)).layer ?? '0', k = /^\d+$/.test(l_.replace(/^-+/, '').replace(/\./g, '')) && pyFloat(l_) > 0 ? 'roof' : '';
      for (let j = 0; j + 1 < nn.length; j++) tun_edges.set(ek(nn[j], nn[j + 1]), k);
    }
    const cumr = [0]; for (let i = 0; i < N0; i++) cumr.push(cumr[i] + dist(raw[i], raw[(i + 1) % N0]));
    const tunnels = [];
    for (let i = 0; i < N0; i++) { const e = ek(chain[i], chain[i + 1]);
      if (tun_edges.has(e)) { const L = tunnels[tunnels.length - 1];
      if (L && Math.abs(L[1] - cumr[i]) < 1e-6) L[1] = cumr[i + 1]; else tunnels.push([cumr[i], cumr[i + 1]].concat(tun_edges.get(e) ? [tun_edges.get(e)] : [])); } }
    const cmpL = (a, b) => { for (let k = 0; k < Math.min(a.length, b.length); k++) { if (a[k] < b[k]) return -1; if (a[k] > b[k]) return 1; }
      return a.length - b.length; };
    const tunnels_ground = tunnels.concat((spec.tunnels_extra || []).map(t => t.slice())).sort(cmpL);
    // repères lus dans OSM (roller_coaster:track), forcés au besoin par la fiche (tags)
    const ROLE_OF = { station: 'station', lift_hill: 'lift', brake_run: 'brake', waiting: 'brake', moving: 'brake', block_brake: 'brake', storage: 'brake',
      transfer: 'brake' };
    const role = m => (spec.roles || {})[m] || ROLE_OF[tags(W(m))['roller_coaster:track']] || 'run';
    const osm_iv = [];
    for (let i = 0; i < N0; i++) { const r = retour(i) ? 'run' : role(ewy[i]), L = osm_iv[osm_iv.length - 1];
      if (L && L[3] === ewy[i] && L[0] === r && Math.abs(L[2] - cumr[i]) < 1e-6) L[2] = cumr[i + 1]; else osm_iv.push([r, cumr[i], cumr[i + 1], ewy[i]]); }
    const auto = new Map(), stv = osm_iv.filter(v => v[0] === 'station'), st_groups = [];
    for (const v of stv) {
      const r_ = tags(W(v[3]))['roller_coaster:station'] || '', G = st_groups[st_groups.length - 1];
      if (G && Math.abs(G[2] - v[1]) < 1e-6 && (!r_ || r_ === G[0] || !G[0])) { G[2] = v[2]; G[0] = G[0] || r_;
        G[3].push(v[3]); } else st_groups.push([r_, v[1], v[2], [v[3]]]);
    }
    if (st_groups.length > 1) p('  gares :', JSON.stringify(st_groups.map(g => [g[0] || '?', pyRound(g[1], 1), pyRound(g[2], 1)])),
      '(seule la gare à s = 0 est exploitée par le moteur)');
    if (stv.length && stv[0][1] < 1 && st_groups.length && st_groups[0][0] === 'unload') warn('la gare de départ est taguée unload (débarquement)');
    const autoInt = new Set();
    if (stv.length && stv[0][1] < 1) {
      let e_ = stv[0][2]; for (const v of stv.slice(1)) if (Math.abs(v[1] - e_) < 1e-6) e_ = v[2];
      auto.set('st0', 0); autoInt.add('st0'); auto.set('st1', pyRound(e_, 1));
      const tv = stv.filter(v => tags(W(v[3]))['roller_coaster:track'] === 'station' && v[2] <= e_ + 1e-6);
      if (tv.length && tv[tv.length - 1][2] < e_ - .5) auto.set('stp', pyRound(tv[tv.length - 1][2], 1));
    } else warn('aucune gare (roller_coaster:track=station) au départ du circuit');
    const lfv = osm_iv.filter(v => v[0] === 'lift');
    // lifts : des tronçons à la suite forment un seul lift ; un second lift, séparé du premier, a ses repères l2a, l2b (l3a… ; engine/montagnes-russes/train.js LIFTX)
    const LF = []; for (const v of lfv) { const q = LF[LF.length - 1]; if (q && v[1] - q[1] < ECART_LIFT) q[1] = v[2]; else LF.push([v[1], v[2]]); }
    LF.forEach(([a, b], k) => { auto.set(k ? 'l' + (k + 1) + 'a' : 'lift0', pyRound(a, 1)); auto.set(k ? 'l' + (k + 1) + 'b' : 'lift1', pyRound(b, 1)); });
    REB.forEach((r, k) => ['rsa', 'reb', 'rsr'].forEach((q, j) => auto.set(q + (k + 1), cumr[r[j]])));
    const bkv = osm_iv.filter(v => v[0] === 'brake' && (!lfv.length || v[1] >= lfv[0][1]));
    const auto_names = bk => {
      const tg_ = bk.map(v => tags(W(v[3]))['roller_coaster:track']); if (!bk.length) return [];
      let mv = tg_.findIndex(t => t === 'moving'); if (mv < 0) mv = bk.length;
      const nm = tg_.map((t, k) => k).filter(k => tg_[k] !== 'moving'), f = mv > 0 ? mv - 1 : (nm.length ? Math.max(...nm) : bk.length - 1);
      return Array.from({ length: f }, (x, k) => 'blk' + (k + 1)).concat(['brk'], tg_.slice(f + 1).map(t => t === 'moving' ? 'tr' : 'pre'));
    };
    const names = (spec.osm_brakes && spec.osm_brakes.length) ? spec.osm_brakes : auto_names(bkv);
    if (names.length !== bkv.length) throw new I.Stop(`osm_brakes : ${names.length} noms pour ${bkv.length} zones de freinage OSM`);
    names.forEach((nm, k) => {
      const v = bkv[k], a = pyRound(v[1], 1), b = pyRound(v[2], 1);
      if (nm.startsWith('blk')) { auto.set(nm, b); auto.set('bz' + nm.slice(3), a); }
      else if (nm === 'brk') { auto.set('brk', a); auto.set('fin', b); }
      else if (nm === 'tr' || nm === 'pre') { auto.set(nm + '0', a); auto.set(nm + '1', b); }
      else if (nm !== 'skip') throw new I.Stop('osm_brakes : nom inconnu ' + nm);
    });
    // tronçon moving AVANT le lift (entre la gare et le lift : Vol d'Icare, propriétaire 15/12) : écarté des zones de freinage ci-dessus, il donne quand même les repères
    // tr0 → tr1 (rail mobile du circuit, engine/voies/garage.js MOB) ; sans eux, le rail n'était ni dessiné ni cliquable dans l'éditeur. Seulement sans voie de garage
    // dans la fiche (clés garage, switch, gar…) : avec un garage (Zeus), ce tronçon appartient à l'aiguillage et rien ne change
    if (!auto.has('tr0') && !Object.keys(spec.paths || {}).some(k => /^(garage|switch|gar[AB]|gar\d+|gS)$/.test(k))) {
      const mv0 = osm_iv.find(v => v[0] === 'brake' && !bkv.includes(v) && tags(W(v[3]))['roller_coaster:track'] === 'moving');
      if (mv0) { auto.set('tr0', pyRound(mv0[1], 1)); auto.set('tr1', pyRound(mv0[2], 1)); } }
    const T = new Map(auto), stags = spec.tags || {};
    for (const k of Object.keys(stags)) if (stags[k] !== null) T.set(k, stags[k]);
    for (const k of Object.keys(stags)) if (stags[k] === null) T.delete(k);
    for (const v of osm_iv) if (v[0] !== 'run') p(`  OSM ${v[0].padEnd(7)} s=${v[1].toFixed(1).padStart(6)}..${v[2].toFixed(1).padStart(6)} (${(v[2] - v[1]).toFixed(1)} m) way ${v[3]}`);
    p('repères (OSM puis fiche) :', JSON.stringify(Object.fromEntries([...T].sort((a, b) => a[1] - b[1]))));
    // tracé : rééchantillonné au mètre, lissé (sauf zones keep)
    const SA = REB.length ? [] : null; // abscisse de chaque point, quand le pas change (impasses : un point exactement à la pointe et au butoir, retour = aller renversé)
    const resample = (pts, step) => {
      const P = pts.concat([pts[0]]), cum = [0]; for (let i = 0; i + 1 < P.length; i++) cum.push(cum[i] + dist(P[i], P[i + 1]));
      if (SA) { const o = [], lim = [0, ...REB.flatMap(r => r.slice(0, 3)), pts.length], at = s => { let j = 0; while (j + 2 < cum.length && cum[j + 1] < s) j++; const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
        return [0, 1].map(c => P[j][c] + (P[j + 1][c] - P[j][c]) * f); };
        for (let q = 0; q + 1 < lim.length; q++) { const a = cum[lim[q]], b = cum[lim[q + 1]], m = 3 * Math.max(1, Math.ceil((b - a) / step / 3)); REBI.push(o.length); for (let k = 0; k < m; k++) { SA.push(a + (b - a) * k / m); o.push(at(SA[SA.length - 1])); } }
        return o; }
      const n = pyRoundInt(cum[cum.length - 1] / step), o = []; let j = 0;
      for (let k = 0; k < n; k++) { const s = k * cum[cum.length - 1] / n; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
        o.push([P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f]); }
      return o;
    };
    const smooth = (a, w, passes, ints) => { // ints[i] : a[i] est un entier Python (hauteur de la gare hors profil)
      for (let ps = 0; ps < passes; ps++) {
        const L = a.length, d = (w + 1) ** 2;
        a = a.map((x, i) => a[0].map((z, c) => { const xs = [], it = [];
          for (let k = -w; k <= w; k++) { const q = pmod(i + k, L); xs.push(a[q][c] * (w + 1 - Math.abs(k))); it.push(!!(ints && ps === 0 && ints[q])); }
          return pysum(xs, it).v / d; }));
      }
      return a;
    };
    const REBI = []; // premier point de chaque morceau : départ, puis pointe, butoir, pointe de chaque impasse
    let pts = resample(raw, 1.0); const n = pts.length, S = SA ? i => i < n ? SA[i] : L0 : i => i * L0 / n;
    const iS = s => { if (!SA) return s * n / L0; let a = 0; while (a + 1 < n && SA[a + 1] <= s) a++; return a + (s - SA[a]) / ((a + 1 < n ? SA[a + 1] : L0) - SA[a]); }; // rang (fractionnaire) du point à l'abscisse s
    const RB = REB.map((r, k) => REBI.slice(1 + 3 * k, 4 + 3 * k)); // rangs [pointe, butoir, pointe] de chaque impasse
    const [sw, sp] = spec.smooth || [3, 2], sm = smooth(pts, sw, sp), keepZ = spec.keep || [], keep = s => keepZ.some(([a, b]) => a <= s && s <= b);
    // rail mobile AVANT le lift (pont transbordeur de Vol d'Icare, propriétaire 23/12 : « rails de travers dans le garage ») : droit dans OSM, il le reste. Le lissage arrondissait
    // le virage suivant jusque sur le rail, et les voies de garage, parallèles à sa corde, étaient tournées. Attractions ajoutées depuis leur relation seulement (site_rel).
    // Gare droite dans OSM (propriétaire 23/12, Zeus : gare courbée de 26 cm par le lissage des virages voisins) : même règle, pour toute attraction.
    const DROIT = osm_iv.filter(v => tags(W(v[3]))['roller_coaster:track'] === 'station' && v[1] < .5 || spec.site_rel && lfv.length && v[0] === 'brake' && v[2] <= lfv[0][1] + 1e-6 && tags(W(v[3]))['roller_coaster:track'] === 'moving')
      .filter(v => { const q = nds(W(v[3])).map(i => xy(i)), a = q[0], b = q[q.length - 1], l = dist(a, b);
        return l > 2 && q.every(c => Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / l < .1); })
      .map(v => [Math.floor(iS(v[1])) - (v[1] < .5 ? 1 : 0), Math.ceil(iS(v[2])), v]); // un point de marge de chaque côté ; avant la gare (s 0) : dernier point du circuit
    const brut = pts, RAC = 8, leger = DROIT.length || RB.length ? smooth(pts, 1, 2) : null; // RAC : raccord (m, ESTIMÉ) entre la droite et le tracé lissé, suivi au plus près d'OSM
    pts = smooth(pts.map((q, i) => keep(S(i)) ? q : sm[i]), 1, 1);
    for (const [a, b] of DROIT) for (const [d0, sg] of [[b, 1], [a, -1]]) for (let d = 1; d <= RAC; d++) { const i = pmod(d0 + sg * d, n), w = d / (RAC + 1); // raccords d'abord, droites ensuite (elles gagnent)
      pts[i] = [0, 1].map(c => leger[i][c] * (1 - w) + pts[i][c] * w); }
    for (const [a, b] of DROIT) { const q = brut[Math.min(b - 1, n - 1)], o = brut[a + 1], l = dist(o, q); // points du tronçon et un point de chaque côté, sur sa droite
      for (let i = a; i <= Math.min(b, n - 1); i++) { const t = (i - a - 1) * (L0 / n) / l; pts[pmod(i, n)] = [o[0] + (q[0] - o[0]) * t, o[1] + (q[1] - o[1]) * t]; } }
    // Virage qui bute sur une droite (propriétaire, 31/12, Zeus : « un soucis avec ce rail ») : la droite, prolongée d'un point, coupait le virage par un angle.
    // Au-delà de CASSE degrés entre deux points (ESTIMÉ), le raccord devient une courbe tangente à la droite et au tracé lissé ; ailleurs rien ne change.
    const CASSE = 12, capA = (i, j) => { const u = pts[pmod(i, n)], v = pts[pmod(j, n)]; return Math.atan2(v[1] - u[1], v[0] - u[0]); };
    for (const [a, b] of DROIT) for (const [d0, sg] of [[Math.min(b, n - 1), 1], [a, -1]]) {
      let casse = 0; for (let d = -1; d < 3; d++) { const q = capA(d0 + sg * d, d0 + sg * (d + 1)) - capA(d0 + sg * (d - 1), d0 + sg * d); casse = Math.max(casse, Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) * 180 / Math.PI); }
      if (casse < CASSE) continue;
      const m = RAC + 1, P = pts[pmod(d0, n)], Q = pts[pmod(d0 + sg * m, n)], c0 = capA(d0 - sg, d0), c1 = capA(d0 + sg * m, d0 + sg * (m + 1)), l = dist(P, Q);
      const U = [Math.cos(c0) * l, Math.sin(c0) * l], V = [Math.cos(c1) * l, Math.sin(c1) * l];
      for (let d = 1; d < m; d++) { const t = d / m, t2 = t * t, t3 = t2 * t;
        pts[pmod(d0 + sg * d, n)] = [0, 1].map(c => (2 * t3 - 3 * t2 + 1) * P[c] + (t3 - 2 * t2 + t) * U[c] + (3 * t2 - 2 * t3) * Q[c] + (t3 - t2) * V[c]); }
      p(`  raccord courbe ${sg > 0 ? 'après' : 'avant'} la droite s=${S(pmod(d0, n)).toFixed(1)} (cassure de ${casse.toFixed(0)}°)`);
    }
    // impasse : la voie d'OSM telle quelle, la même à l'aller et au retour ; raccordée au tracé lissé de part et d'autre de l'aiguillage
    for (const [a, , b] of RB) { for (const [d0, sg] of [[b, 1], [a, -1]]) for (let d = 1; d <= RAC; d++) { const i = pmod(d0 + sg * d, n), w = d / (RAC + 1); pts[i] = [0, 1].map(c => (leger[i][c] * (1 - w)) + pts[i][c] * w); }
      for (let i = a; i <= b; i++) pts[i] = brut[i].slice(); }
    // profil en hauteur (fiche ; « ele » des nœuds de voie si présent)
    let H = spec.profile, flat = spec.flat; const level = spec.level;
    const ELE = lusEle(chain, cumr, NTAG);
    let ele_pts = [];
    if (ELE.length) {
      const g0 = solEle(ELE, auto.has('st1') ? auto.get('st1') : 0, level, spec, warn);
      if (g0 != null) {
        ele_pts = ELE.map(([a, e]) => [pyRound(a, 1), pyRound(e - g0, 2)]); const kp = spec.ele_keep ?? 10;
        H = H.filter(q => ele_pts.every(([a]) => Math.abs(q[0] - a) > kp)).concat(ele_pts.map(q => q.slice())).sort((a, b) => a[0] - b[0]);
        p(`  hauteurs relevées (ele, sol ${g0.toFixed(2)} m) : ${ele_pts.length} points ; le reste du profil est ESTIMÉ`);
      }
    } else p('  aucune hauteur relevée (ele) sur la voie : profil ESTIMÉ (fiche)');
    const est = spec.profile_auto && !ELE.length ? estimateProfile(T, L0, level) : null;
    if (est) { H = est.profile; flat = est.flat; p(`  profil ESTIMÉ (aucune hauteur dans OSM) : haut du lift ${est.h} m, puis descente jusqu'au frein`); }
    const hraw = s => { for (let k = 0; k + 1 < H.length; k++) { const a = H[k], b = H[k + 1];
      if (a[0] <= s && s <= b[0]) { let f = (s - a[0]) / (b[0] - a[0]); if (a.length < 3) f = (1 - Math.cos(Math.PI * f)) / 2;
      return [a[1] + (b[1] - a[1]) * f, false]; } } return [level, levelInt]; };
    const hr = Array.from({ length: n }, (x, i) => hraw(S(i)));
    const hs = smooth(hr.map(q => [q[0]]), 3, 2, hr.map(q => q[1])).map(q => q[0]), hInt = Array(n).fill(false);
    const [fa, fb] = flat; for (let i = 0; i < n; i++) if (S(i) < fa || S(i) > fb) { hs[i] = level; hInt[i] = levelInt; }
    for (const [a, r, b] of RB) for (let i = r + 1; i <= b; i++) hs[i] = hs[2 * r - i]; // même hauteur au retour qu'à l'aller
    // inversions (fiche) : vrilles, loopings estimés, loopings dessinés dans OSM
    let rows = Array.from({ length: n }, (x, i) => { const r = [pts[i][0], hs[i], pts[i][1], 0.0, S(i)]; r.hi = hInt[i]; return r; });
    const tan2 = i => { const a = pts[pmod(i - 1, n)], b = pts[(i + 1) % n], l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const nrm3 = v => { const l = Math.sqrt(fsum(v.map(c => c * c))) || 1; return v.map(c => c / l); };
    const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot3 = (a, b) => fsum(a.map((x, k) => x * b[k]));
    const bankOf = (Q, newL) => { let Rf = null; const bank = [];
      for (let k = 1; k + 1 < Q.length; k++) {
        const T3 = nrm3([Q[k + 1][0] - Q[k - 1][0], Q[k + 1][1] - Q[k - 1][1], Q[k + 1][2] - Q[k - 1][2]]), R0 = nrm3([-T3[2], 0, T3[0]]), U0 = cross3(R0, T3);
        Rf = Rf === null ? R0 : nrm3([0, 1, 2].map(c => Rf[c] - dot3(Rf, T3) * T3[c]));
        const U = cross3(Rf, T3); let b = Math.atan2(-dot3(U, R0), dot3(U, U0)) * DEG;
        if (bank.length) b += 360 * pyRoundInt((bank[bank.length - 1] - b) / 360); bank.push(b);
      }
      const rest = bank[bank.length - 1] - 360 * pyRoundInt(bank[bank.length - 1] / 360);
      newL.forEach((w, k) => { w[3] = bank[k] - rest * k / (newL.length - 1); }); return bank;
    };
    const INV = (spec.inversions || []).map((iv, k) => [iv, specRaw && specRaw.inversions ? specRaw.inversions[k] : null]).sort((a, b) => b[0].s0 - a[0].s0),
      inv_ground = [];
    for (const [iv, ivRaw] of INV) {
      const s0 = iv.s0, s1 = iv.s1;
      if (iv.type === 'corkscrew') {
        const nn = iv.n ?? 1, r = iv.r ?? 1.2;
        rows.forEach((w, i) => { if (s0 <= w[4] && w[4] <= s1) {
          const u = (w[4] - s0) / (s1 - s0), b = 2 * Math.PI * nn * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)) * ((iv.dir ?? 1) > 0 ? 1 : -1);
          const [tx, tz] = tan2(i); w[0] += r * Math.sin(b) * -tz; w[2] += r * Math.sin(b) * tx; w[1] += r * (1 - Math.cos(b)); w.hi = false; w[3] = b * DEG; } });
        inv_ground.push([iv, ivRaw, s0, s1]);
      } else if (iv.type === 'loop' && iv.osm) {
        const I = rows.map((w, i) => i).filter(i => s0 <= rows[i][4] && rows[i][4] <= s1), A = rows[I[0]], B = rows[I[I.length - 1]];
        let ax = B[0] - A[0], az = B[2] - A[2]; const al = hyp(ax, az); ax /= al; az /= al; const pr = w => (w[0] - A[0]) * ax + (w[2] - A[2]) * az;
        let c1 = I[0]; for (const i of I) { if (pr(rows[i]) > pr(rows[c1])) c1 = i; else if (pr(rows[c1]) - pr(rows[i]) > 3) break; }
        let c2 = c1; for (const i of I) { if (i <= c1) continue; if (pr(rows[i]) < pr(rows[c2])) c2 = i; else if (pr(rows[i]) - pr(rows[c2]) > 3) break; }
        if (c2 === c1) throw new I.Stop(`looping OSM s=${s0}..${s1} : aucun rebroussement dans le tracé`);
        const R = (pr(rows[c1]) - pr(rows[c2])) / 2, xc = pr(rows[c2]) + R;
        const e1 = Math.max(...I.filter(i => i < c1 && pr(rows[i]) <= xc)), e2 = Math.min(...I.filter(i => i > c2 && pr(rows[i]) >= xc));
        const leg = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push([rows[i][0], rows[i][2], rows[i][4], pr(rows[i]) - xc]); return o; };
        const at = (L_, x) => { for (let k = 0; k + 1 < L_.length; k++) { const P = L_[k], Q = L_[k + 1];
          if ((P[3] - x) * (Q[3] - x) <= 0 && P[3] !== Q[3]) { const f = (x - P[3]) / (Q[3] - P[3]); return [0, 1, 2].map(c => P[c] + (Q[c] - P[c]) * f); } }
          let bst = L_[0]; for (const q of L_) if (Math.abs(q[3] - x) < Math.abs(bst[3] - x)) bst = q; return bst.slice(0, 3); };
        const legs = [leg(e1, c1), leg(c1, c2), leg(c2, e2)], Hh = iv.h ?? 20, hb0 = rows[e1][1], hb1 = rows[e2][1], K = iv.k ?? 96, nw = [];
        for (let k = 0; k <= K; k++) { const th = 2 * Math.PI * k / K, x = R * Math.sin(th), g = th <= Math.PI / 2 ? legs[0] : th <= 3 * Math.PI / 2 ? legs[1] : legs[2];
          const [px, pz, sg] = at(g, x), hb = hb0 + (hb1 - hb0) * k / K; nw.push([px, hb + Hh / 2 * (1 - Math.cos(th)), pz, 0.0, sg]); }
        for (let k = 1; k < K; k++) nw[k][4] = Math.max(nw[k][4], nw[k - 1][4] + 1e-3);
        const Q = rows.slice(Math.max(0, e1 - 1), e1).concat(nw, rows.slice(e2 + 1, e2 + 2)); bankOf(Q, nw);
        rows.splice(e1, e2 - e1 + 1, ...nw);
        p(`looping OSM s=${rows[e1][4].toFixed(1)}..${nw[nw.length - 1][4].toFixed(1)} (au sol) : recul ${(2 * R).toFixed(1)} m, hauteur ${Hh} m`);
        inv_ground.push([iv, ivRaw, nw[0][4], nw[nw.length - 1][4]]);
      } else if (iv.type === 'loop') {
        const i0 = rows.findIndex(w => w[4] >= s0); let i1 = 0; rows.forEach((w, i) => { if (w[4] <= s1) i1 = i; });
        const A = rows[i0], B = rows[i1], Lg = hyp(B[0] - A[0], B[2] - A[2]), tx = (B[0] - A[0]) / Lg, tz = (B[2] - A[2]) / Lg, sd = iv.side ?? 1, nx = -tz * sd,
          nz = tx * sd;
        const dc = Lg * (iv.at ?? .5), hc = A[1] + (B[1] - A[1]) * dc / Lg, bh = (iv.h ?? 20) / 2, Wd = iv.w ?? 6, e = iv.e ?? 3,
          ease = u => (1 - Math.cos(Math.PI * u)) / 2;
        const curve = (a, k) => {
          const P = []; for (let j = 0; j <= k; j++) P.push([dc * j / k, -e / 2 * ease(j / k), A[1] + (hc - A[1]) * j / k]);
          for (let j = 1; j <= k; j++) { const th = 2 * Math.PI * j / k;
            P.push([dc + a * Math.sin(th), -e / 2 + e * th / (2 * Math.PI) + Wd * Math.sin(th / 2) ** 2, hc + bh * (1 - Math.cos(th))]); }
          for (let j = 1; j <= k; j++) P.push([dc + (Lg - dc) * j / k, e / 2 * (1 - ease(j / k)), hc + (B[1] - hc) * j / k]);
          const Cc = [0]; for (let j = 1; j < P.length; j++) Cc.push(Cc[j - 1] + hyp(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1], P[j][2] - P[j - 1][2]));
            return [P, Cc];
        };
        const target = iv.len ?? 4 * Lg; let lo = .5, hi = 80.0, a = 0;
        for (let k = 0; k < 40; k++) { a = (lo + hi) / 2; const Cc = curve(a, 300)[1]; if (Cc[Cc.length - 1] < target) lo = a; else hi = a; }
        const [P, Cc] = curve(a, 3000), m = Math.max(2, pyRoundInt(Cc[Cc.length - 1])), nw = []; let j = 0;
        for (let k = 0; k <= m; k++) { const c = Cc[Cc.length - 1] * k / m; while (j < Cc.length - 2 && Cc[j + 1] < c) j++;
          const f = (c - Cc[j]) / ((Cc[j + 1] - Cc[j]) || 1), [d, lat, h] = [0, 1, 2].map(q => P[j][q] + (P[j + 1][q] - P[j][q]) * f);
          nw.push([A[0] + tx * d + nx * lat, h, A[2] + tz * d + nz * lat, 0.0, A[4] + (B[4] - A[4]) * k / m]); }
        const Q = rows.slice(Math.max(0, i0 - 1), i0).concat(nw, rows.slice(i1 + 1, i1 + 2)); bankOf(Q, nw);
        rows.splice(i0, i1 - i0 + 1, ...nw);
        inv_ground.push([iv, ivRaw, A[4], B[4]]);
      }
    }
    const nr = rows.length, SG = rows.map(w => w[4]), P2 = rows.map(w => [w[0], w[2]]), HS = rows.map(w => w[1]);
    p(`longueur au sol ${L0.toFixed(1)} m, ${n} points`);
    const step = spec.cp_step ?? 3, inInv = s => inv_ground.some(g => g[2] - 6 <= s && s <= g[3] + 6);
    let CR = []; for (let i = 0; i < nr;) { CR.push(i); i += inInv(SG[i]) ? 1 : step; }
    const argS = s => { let b = 0; for (let r = 1; r < nr; r++) if (Math.abs(SG[r] - s) < Math.abs(SG[b] - s)) b = r; return b; };
    // point de contrôle exactement au repère : arrêt en gare (stp) et bouts du rail mobile (tr0, tr1 : sinon posés sur le point de contrôle d'avant, pas de 3 m, le rail du jeu
    // s'arrêtait jusqu'à 3 m avant le bout du tronçon moving d'OSM, propriétaire 17/12, Vol d'Icare w1590758112) ; repère au bout du circuit : dernier point
    if (RB.length && inv_ground.length) throw new I.Stop('circuit à rebroussement avec inversions : pas encore pris en charge');
    if (RB.length) CR = CR.filter(i => !RB.some(([a, , b]) => a <= i && i <= b)).concat(RB.flatMap(([a, , b]) => { const X = []; for (let i = a; i <= b; i += step) X.push(i); return X; })).sort((a, b) => a - b); // impasse : points symétriques autour du butoir
    for (const k of ['stp', 'tr0', 'tr1']) if (T.has(k)) { const ti = Math.min(nr - 1, !inv_ground.length ? pyRoundInt(iS(T.get(k))) : argS(T.get(k)));
      if (!CR.includes(ti)) CR = CR.concat([ti]).sort((a, b) => a - b); }
    if (!inv_ground.length) for (const [a, b] of DROIT) { // points de contrôle serrés et réguliers sur le rail et son raccord
      const f = Math.min(nr - 1, b + RAC), X = [a, a + 1]; for (let i = a + 3; i < b - 2; i += 2) X.push(i); X.push(b - 1, b); for (let i = b + 2; i <= f; i += 2) X.push(i);
      CR = [...new Set(CR.filter(i => i < a || i > f).concat(X.map(i => pmod(i, nr))))].sort((x, y) => x - y); }
    const tagr = new Map();
    for (const [k, s] of T) { const ti = !inv_ground.length ? pyRoundInt(iS(s)) : argS(s); let c = -1; for (const q of CR) if (q <= ti && q > c) c = q;
      if (!tagr.has(c)) tagr.set(c, []); tagr.get(c).push(k); }
    const cps = [], cpsOut = [];
    for (const i of CR) { const w = rows[i], row = [pyRound(w[0], 2), pyRound(w[1], 2), pyRound(w[2], 2), w[3] ? pyRound(w[3], 1) : 0]; cps.push(row);
      cpsOut.push([row[0], w.hi ? BigInt(w[1]) : row[1], row[2], w[3] ? row[3] : 0n].concat(tagr.get(i) || [])); }
    // abscisse du moteur (longueur 3D le long de la spline Catmull-Rom des points de contrôle, comme le moteur)
    const engine_s = sg => {
      const m = cps.length, SUB = 24; let fi;
      if (inv_ground.length || DROIT.length || SA || CR.some((c, i) => c !== i * step)) { let r = nr - 1; // points de contrôle à pas inégal (point ajouté à l'arrêt en gare ou au bout d'un rail mobile compris : sinon tunnels et niveaux décalés de 3 m, OzIris, 31/12)
        for (let q = 1; q < nr; q++) if (SG[q] >= sg) { r = q; break; }
        const rf = r - 1 + (sg - SG[r - 1]) / ((SG[r] - SG[r - 1]) || 1); let jj = 0; CR.forEach((c, q) => { if (c <= rf) jj = q; });
        const nx_ = jj + 1 < CR.length ? CR[jj + 1] : nr; fi = jj + (rf - CR[jj]) / (nx_ - CR[jj]); }
      else fi = sg * n / L0 / step;
      const pt = (i, t) => { const P = [-1, 0, 1, 2].map(d => cps[pmod(i + d, m)]), t2 = t * t, t3 = t2 * t;
        return [0, 1, 2].map(k => .5 * ((2 * P[1][k]) + (-P[0][k] + P[2][k]) * t + (2 * P[0][k] - 5 * P[1][k] + 4 * P[2][k] - P[3][k]) * t2 + (-P[0][k] + 3 * P[1][k] - 3 * P[2][k] + P[3][k]) * t3)); };
      let i0 = Math.trunc(fi), jt = pyRoundInt((fi - i0) * SUB); if (jt >= SUB) { i0++; jt = 0; } // arrondi au point de contrôle suivant, pas au début du même (bout de tunnel jusqu'à 3 m trop court, 31/12)
      let acc = 0.0, prev = null;
      for (let i = 0; i <= i0; i++) for (let j = 0; j < SUB; j++) { const q = pt(i, j / SUB); if (prev) acc += hyp(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]);
        prev = q; if (i === i0 && j === jt) return acc; }
      return acc;
    };
    const tunOut = tunnels_ground.map(t => [pyRound(engine_s(t[0]), 1), pyRound(engine_s(t[1]), 1)].concat(t.slice(2)));
    p('tunnels (s moteur) :', JSON.stringify(tunOut));
    const inversions = inv_ground.slice().sort((a, b) => a[2] - b[2]).map(([iv, ivRaw, a, b]) => ({ type: iv.type, s0: pyRound(engine_s(a), 1),
      s1: pyRound(engine_s(b), 1), n: iv.n == null ? 1n : (ivRaw ? (isIntLit(ivRaw.n) ? BigInt(iv.n) : iv.n) : (Number.isInteger(iv.n) ? BigInt(iv.n) : iv.n)) }));
    const el_iv = [];
    for (let i = 0; i < N0; i++) { const ty = tags(W(ewy[i]))['roller_coaster:element']; if (!ty) continue; const L = el_iv[el_iv.length - 1];
      if (L && L[0] === ty && Math.abs(L[2] - cumr[i]) < 1e-6) { L[2] = cumr[i + 1];
      if (!L[3].includes(ewy[i])) L[3].push(ewy[i]); } else el_iv.push([ty, cumr[i], cumr[i + 1], [ewy[i]]]); }
    const elements = el_iv.map(([ty, a, b, ws]) => ({ type: ty, s0: pyRound(engine_s(a), 1), s1: pyRound(engine_s(b), 1), id: ws.map(m => 'w' + m) }));
    const stations = st_groups.length > 1 || st_groups.some(g => g[0]) ?
      st_groups.map(g => ({ role: g[0] || 'load', s0: pyRound(engine_s(g[1]), 1), s1: pyRound(engine_s(g[2]), 1), id: g[3].map(m => 'w' + m) })) : [];
    const ele_out = ele_pts.map(([a, h]) => [pyRound(engine_s(a), 1), h]);
    // niveaux OSM des tronçons du circuit (layer d'abord, puis level ; non nuls) -> OSM.levels=[[s0,s1,lv],…] (s du moteur ; docs/ref/voie.md « Ordre vertical »)
    const lv_iv = [];
    for (let i = 0; i < N0; i++) { const v = lvOfWay(tags(W(ewy[i]))); if (v === null) continue; const L = lv_iv[lv_iv.length - 1];
      if (L && L[2] === v && Math.abs(L[1] - cumr[i]) < 1e-6) L[1] = cumr[i + 1]; else lv_iv.push([cumr[i], cumr[i + 1], v]); }
    const levels = lv_iv.map(([a, b, v]) => [pyRound(engine_s(a), 1), pyRound(engine_s(b), 1), Number.isInteger(v) ? BigInt(v) : v]);
    const track_nodes = noeudsVoie(chain, k => engine_s(cumr[k]), new Set(nds(W(cur))), NODE, NTAG).filter((q, k) => !REB.some(r => r[1] < k && k <= r[2])); // un nœud d'impasse : une seule fois
    // ways du circuit tagués tunnel (#74, matière des tunnels de voie) : abscisses du moteur de chacun, pour OSM.attrs rôle 'tunnel'
    const tun_ways = []; for (let i = 0; i < N0; i++) { const m = ewy[i]; if (!tun_edges.has(ek(chain[i], chain[i + 1]))) continue;
      const L = tun_ways.find(t => t[0] === m && Math.abs(t[2] - cumr[i]) < 1e-6); if (L) L[2] = cumr[i + 1]; else tun_ways.push([m, cumr[i], cumr[i + 1]]); }
    // rails mobiles du circuit (propriétaire 17/12 : « un rail moving est un rail mobile où on règle ses positions, garage ou pas ») : chaque way roller_coaster:track=moving du circuit,
    // abscisses du moteur de ses bouts et sa géométrie OSM -> OSM.movs (engine/voies/rails-mobiles.js : l'étendue du rail est EXACTEMENT ce way, projeté sur le circuit du moteur)
    const mv_ways = []; for (let i = 0; i < N0; i++) { const m = ewy[i]; if (tags(W(m))['roller_coaster:track'] !== 'moving') continue;
      const L = mv_ways.find(t => t[0] === m && Math.abs(t[2] - cumr[i]) < 1e-6); if (L) L[2] = cumr[i + 1]; else mv_ways.push([m, cumr[i], cumr[i + 1]]); }
    const rebs = REB.map(r => ({ id: BigInt(r[3]) })); // aiguillages du circuit (OSM.rebs, engine/voies/rebroussements.js)
    return { rebs, chain_ways, raw, cps, cpsOut, tunnels: tunOut, inversions, elements, stations, ele_out, levels, track_nodes,
      tun_ways: tun_ways.map(([m, a, b]) => [m, pyRound(engine_s(a), 1), pyRound(engine_s(b), 1)]),
      mv_ways: mv_ways.map(([m, a, b]) => ({ id: 'w' + m, s: [pyRound(engine_s(a), 1), pyRound(engine_s(b), 1)], p: nds(W(m)).map(i => xy(i, 1)) })), warnOpen: null };
  }
  /* Profil ESTIMÉ d'une attraction à lift sans aucune hauteur dans OSM (fiche `profile_auto`), à corriger dans l'éditeur (« Hauteurs du circuit »). Gare et frein au niveau de la
     gare ; montée sur le lift ; première descente, puis pente régulière jusqu'au frein, sans bosse inventée. Hauteur du lift : celle qu'il faut pour vaincre le roulement et la
     traînée à une vitesse de croisière VC qui grandit avec la longueur (toutes les constantes sont ESTIMÉES), dans la limite d'un lift à 50 %. null sans lift. */
  const ECART_LIFT = 5; // m entre deux tronçons lift_hill au-delà desquels ce sont deux lifts (ESTIMÉ)
  function estimateProfile(T, L0, level) {
    if (T.has('l2a')) return profilLifts(T, L0, level);
    const a = T.get('lift0'), b = T.get('lift1'), end = T.get('brk') ?? L0 - 4;
    if (a == null || b == null || !(b > a) || !(end - b > 30)) return null;
    const G = 9.81, V0 = 5.5, ROLL = .089, DRAG = .001, D = end - b, VC = Math.min(16, Math.max(7, 6 + D / 150)), loss = ROLL + DRAG * VC * VC,
      drop = Math.min(30, D / 6), first = (VC * VC - V0 * V0) / (2 * G) + loss * drop / G;
    const h = Math.round(2 * Math.max(3, Math.min(.5 * (b - a), 60, first + loss * (D - drop) / G))) / 2, d1 = Math.min(first, .6 * h);
    const r = x => Math.round(x * 100) / 100;
    return { h, flat: [a, end], profile: [[r(a), level, 'lin'], [r(b), level + h, 'lin'], [r(b + drop), r(level + h - d1), 'lin'], [r(end), level]] };
  }
  // Plusieurs lifts (toutes les constantes sont ESTIMÉES) : chaque lift monte de ce qu'il faut pour rouler jusqu'au lift suivant ou jusqu'à la zone de freinage qui suit la dernière impasse
  // éloignée ; un lift suivi de près (moins de 40 m) par une impasse porte celle-ci à son sommet. Le reste est au niveau de la gare.
  function profilLifts(T, L0, level) {
    const r = x => Math.round(x * 100) / 100, P = [[0, level]], LF = [['lift0', 'lift1']]; for (let k = 2; T.has('l' + k + 'a'); k++) LF.push(['l' + k + 'a', 'l' + k + 'b']);
    LF.forEach(([a, b], k) => { const A = T.get(a), B = T.get(b), reb = [...T].filter(([q, s]) => /^rsa/.test(q) && s >= B && s - B < 40).map(([q]) => q.slice(3))[0], de = reb ? T.get('rsr' + reb) : B;
      const fin = k + 1 < LF.length ? T.get(LF[k + 1][0]) : Math.min(...[...T].filter(([q, s]) => (/^bz/.test(q) || q === 'brk') && s > de + 1).map(q => q[1]), L0 - 4), D = Math.max(1, fin - de);
      const h = Math.max(2, Math.min(.5 * (B - A), 60, 2 + 1.6 * .0125 * D));
      P.push([r(A), level, 'lin'], [r(B), r(level + h), 'lin']); if (reb) P.push([r(de), r(level + h), 'lin']); P.push([r(de + Math.min(30, D / 3)), r(level + .45 * h), 'lin'], [r(fin), level, 'lin']); });
    return { h: P.reduce((m, q) => Math.max(m, q[1]), 0) - level, flat: [T.get('lift0'), P[P.length - 1][0]], profile: P.concat([[r(L0), level]]) };
  }
  I.MR = Object.assign(I.MR || {}, { impasses, circuit, estimateProfile });
})(typeof module === 'object' && module.exports ? require('../../editor/import/socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
