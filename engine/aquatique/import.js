'use strict';
/* ══════════ IMPORT ET CRÉATION d'un parcours d'eau (docs/ref/aquatique.md) ══════════
   Type déclaré à l'import générique (editor/import/) : ses étiquettes OSM, la lecture de son circuit, sa configuration. Chargé par editor/import-osm.js
   (Node) et par l'éditeur (navigateur). Aucun nom ni coordonnée de lieu.
   Voies : water_ride=track ; water_ride:track = station | lift_hill | wheeled | slide | brake_run (ou break, brake : ligne de frein), le reste est du canal. Hauteurs : « ele » des nœuds de voie quand il
   existe, sinon ESTIMÉES d'après layer, incline et les montées et descentes étiquetées (PAR_COUCHE m par couche). */
(function (I) {
  const PAR_COUCHE = 4, BOSSE = .25; // BOSSE : montée d'une bosse, en part de la hauteur de sa descente (ESTIMÉE)
  const PENTE_LIFT = .15; // rivière sans aucune descente étiquetée : pente du lift, qui rattrape tout ce que l'eau a descendu (ESTIMÉE ; 5 m pour un lift de 35 m)
  const PENTE = .375; // sans aucun layer sur le parcours : pente moyenne d'une descente (ESTIMÉE ; donne 11 m pour une attraction dont la hauteur publiée est 11 m)
  const ROLE = { station: 'station', lift_hill: 'm', wheeled: 'd', slide: 'd', brake_run: 'f', break: 'f', brake: 'f' };

  // Descente en plusieurs voies dont certaines remontent (incline=up) : hauteur à la fin de chaque voie. L : longueurs, monte : voies qui remontent.
  // Chaque bosse monte de BOSSE x la hauteur totale ; moins si un creux passait sous l'arrivée, ou si une crête était trop haute pour l'élan du bateau (0,1 m perdu par mètre).
  function bosses(h0, h1, L, monte) {
    const D = h0 - h1, bas = L.reduce((s, l, k) => s + (monte[k] ? 0 : l), 0), nb = monte.filter(Boolean).length; if (!nb || !bas || D <= 0) return null;
    for (let r = BOSSE * D, essai = 0; ; r /= 2, essai++) { let h = h0, d = 0;
      const H = L.map((l, k) => { d += l; return h += monte[k] ? r : -(D + nb * r) * l / bas; });
      d = 0; if (essai > 7 || H.every((x, k) => { d += L[k]; return x >= h1 - 1e-6 && (!monte[k] || x <= h0 - .1 * d); })) return H; }
  }

  // abscisse de chaque point de contrôle dans le tracé du moteur (même courbe que engine/voies/trace.js : Catmull-Rom, 24 pas), puis longueur du tour
  function abscisses(C) { const n = C.length, S = []; let len = 0, prev = null;
    const pas = q => { if (prev) len += Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]); prev = q; };
    for (let i = 0; i <= n; i++) { const p = [-1, 0, 1, 2].map(k => C[(i + k + n) % n]);
      for (let j = 0; j < (i < n ? 24 : 1); j++) { const t = j / 24;
        pas([0, 1, 2].map(k => .5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t)));
        if (!j) S.push(len); } }
    return S; }

  function circuit(K) {
    const { track, nds, W, tags, xy, dist, spec, NODE, NTAG, warn } = K, ids = [String(spec.start_way)];
    let seq = nds(W(ids[0])).slice(); if (spec.start_reversed) seq.reverse();
    const chaine = [seq]; let fin = seq[seq.length - 1];
    for (;;) { const m = track.find(x => !ids.includes(x) && (nds(W(x))[0] === fin || nds(W(x)).slice(-1)[0] === fin)); if (!m) break;
      let n = nds(W(m)).slice(); if (n[0] !== fin) n.reverse(); ids.push(m); chaine.push(n); fin = n[n.length - 1]; }
    if (ids.length !== track.length || fin !== seq[0]) throw new I.Stop('parcours ouvert : les voies ne forment pas une boucle depuis la gare');
    const n = ids.length, T = ids.map(m => tags(W(m))), role = i => ROLE[T[(i + n) % n]['water_ride:track']] || 'canal', haut = i => Math.max(0, +T[(i + n) % n].layer || 0) * PAR_COUCHE;
    const long = c => c.slice(1).reduce((s, b, k) => s + dist(xy(c[k]), xy(b)), 0);
    // hauteur à la FIN de chaque voie (ESTIMÉE) : une montée finit à la couche la plus haute du pont qu'elle atteint (2 m de plus si la suite descend encore),
    // une descente étiquetée finit au sol, les autres gardent leur couche (au sol sans layer). null : milieu d'une montée ou descente en plusieurs voies.
    const H = ids.map((m, i) => {
      if (role(i) === 'd') return role(i + 1) === 'd' ? null : 0;
      if (role(i) === 'm') { if (role(i + 1) === 'm') return null; return Math.max(haut(i), haut(i + 1)) + (T[(i + 1) % n].incline === 'down' ? 2 : 0); }
      return haut(i);
    });
    // aucun layer sur le parcours : les hauteurs se déduisent des descentes, en remontant depuis la gare au sol : une descente rend la pente PENTE sur sa longueur (une voie slide sans incline
    // à côté d'une voie incline=down reste plate), le canal est plat, la montée rattrape tout
    if (!T.some(t => +t.layer) && T.some((t, i) => role(i) === 'd') && !T.some((t, i) => role(i) === 'd' && t.incline === 'up')) { let h = 0;
      const plate = i => T[i].incline !== 'down' && [i - 1, i + 1].some(j => role(j) === 'd' && T[(j + n) % n].incline === 'down');
      for (let i = n - 1; i >= 0; i--) { H[i] = h; if (role(i) === 'd' && !plate(i)) h += PENTE * long(chaine[i]); else if (role(i) === 'm') { let j = i, l = 0; while (j > 0 && role(j - 1) === 'm') j--; for (let k = j; k <= i; k++) l += long(chaine[k]);
        let u = 0; for (let k = j; k <= i; k++) { u += long(chaine[k]); H[k] = h * u / l; } h = 0; i = j; } } }
    // rivière : un lift, aucune descente étiquetée : l'eau descend régulièrement (ESTIMÉ) de la gare jusqu'au pied du lift, qui remonte tout ; layer négatif = passages, pas des hauteurs
    if (!T.some((t, i) => role(i) === 'd') && !T.some(t => +t.layer > 0) && ids.filter((m, i) => role(i) === 'm' && role(i - 1) !== 'm').length === 1) {
      const lift = ids.findIndex((m, i) => role(i) === 'm' && role(i - 1) !== 'm'); let fin = lift, l = 0; while (role(fin) === 'm') l += long(chaine[fin++ % n]);
      const D = PENTE_LIFT * l, eau = ids.map((m, i) => i).filter(i => role(i) !== 'm' && role(i) !== 'station'), tot = eau.reduce((s, i) => s + long(chaine[i]), 0); let h = 0;
      for (let k = 0; k < n; k++) { const i = (fin + k) % n; if (eau.includes(i)) h -= D * long(chaine[i]) / tot; else if (role(i) === 'm') h += D * long(chaine[i]) / l; H[i] = Math.abs(h) < 1e-9 ? 0 : h; } }
    for (let i = 0; i < n; i++) if (H[i] === null) { let j = i; while (H[j % n] === null && j < i + n) j++;
      const h0 = H[(i + n - 1) % n] || 0, L = []; for (let k = i; k <= j; k++) L.push(long(chaine[k % n]));
      const B = role(i) === 'd' && bosses(h0, H[j % n], L, L.map((l, k) => T[(i + k) % n].incline === 'up'));
      if (B) { for (let k = i; k < j; k++) H[k % n] = B[k - i]; continue; }
      const tot = L.reduce((a, b) => a + b, 0) || 1; let s = 0; for (let k = i; k < j; k++) { s += L[k - i]; H[k % n] = h0 + (H[j % n] - h0) * s / tot; } }
    // repères des tronçons : st0 / st1 (gare), m<k>a / m<k>b (montées), d<k>a / d<k>b (descentes), f<k>a / f<k>b (lignes de frein) ; le moteur en déduit les tronçons (bateaux.js)
    const cps = [], raw = []; const nb = { m: 0, d: 0, f: 0 };
    const marques = []; // [indice de voie, repère de début, repère de fin]
    for (let i = 0; i < n; i++) { const r = role(i); if (r === 'canal') continue;
      if (marques.length && marques[marques.length - 1].r === r && marques[marques.length - 1].j === i - 1) { marques[marques.length - 1].j = i; continue; }
      marques.push({ r, i, j: i }); }
    const debutVoie = {}, finVoie = {};
    for (const q of marques) { const k = q.r === 'station' ? 0 : nb[q.r]++, a = q.r === 'station' ? 'st0' : q.r + k + 'a', b = q.r === 'station' ? 'st1' : q.r + k + 'b';
      (debutVoie[q.i] = debutVoie[q.i] || []).push(a); (finVoie[(q.j + 1) % n] = finVoie[(q.j + 1) % n] || []).push(b); }
    // descente sur roues (wheeled) : repères r<k>a / r<k>b en plus de ceux de la descente ; le bateau y roule sur des rails (slide : glissière mouillée)
    const roues = i => T[(i + n) % n]['water_ride:track'] === 'wheeled'; let nr = 0;
    for (let i = 0; i < n; i++) if (roues(i) && (!i || !roues(i - 1))) { let j = i; while (j + 1 < n && roues(j + 1)) j++;
      (debutVoie[i] = debutVoie[i] || []).push('r' + nr + 'a'); (finVoie[(j + 1) % n] = finVoie[(j + 1) % n] || []).push('r' + nr++ + 'b'); }
    // « ele » des nœuds de voie (lecture commune, editor/import/circuit.js) : hauteur exacte aux nœuds relevés ; entre deux, l'écart avec l'estimation est réparti selon la distance, ce qui garde
    // la forme estimée (ESTIMÉ). Gare : reste plate. dN : distance de chaque nœud, estN : sa hauteur estimée
    const noeuds = chaine.flatMap(c => c.slice(0, -1)).concat(chaine[0][0]), dN = [0], estN = [H[n - 1]], hGare = H[0];
    chaine.forEach((c, i) => { const h0 = H[(i + n - 1) % n], tot = long(c) || 1; let f = 0; for (let j = 0; j + 1 < c.length; j++) { const l = dist(xy(c[j]), xy(c[j + 1])); f += l; dN.push(dN[dN.length - 1] + l); estN.push(h0 + (H[i] - h0) * f / tot); } });
    const ELE = I.lusEle(noeuds, dN, NTAG), finGare = long(chaine[0]), g0 = ELE.length ? I.solEle(ELE, finGare, hGare, spec, warn) : null, tour = dN[dN.length - 1];
    const EC = g0 == null ? null : [[0, 0], [finGare, 0]].concat(ELE.filter(q => q[0] > finGare + .01).map(q => [q[0], q[1] - g0 - estN[dN.indexOf(q[0])]]), [[tour, 0]]);
    const ecart = d => { if (!EC) return 0; let k = 1; while (k < EC.length - 1 && EC[k][0] < d) k++; const a = EC[k - 1], b = EC[k]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (d - a[0]) / ((b[0] - a[0]) || 1))); };
    const iN = []; let dVoie = 0; // premier point de contrôle de chaque nœud
    const debut = []; // premier point de contrôle de chaque voie
    chaine.forEach((c, i) => { debut.push(cps.length);
      const h0 = H[(i + n - 1) % n], h1 = H[i], tot = long(c) || 1; let fait = 0; raw.push(...c.slice(0, -1).map(x => xy(x)));
      for (let j = 0; j + 1 < c.length; j++) { const a = xy(c[j]), b = xy(c[j + 1]), l = dist(a, b), pas = Math.max(1, Math.round(l / 2.5)); iN.push(cps.length);
        for (let m = 0; m < pas; m++) { const u = m / pas, h = h0 + (h1 - h0) * (fait + l * u) / tot + ecart(dVoie + fait + l * u);
          cps.push([Math.round((a[0] + (b[0] - a[0]) * u) * 100) / 100, Math.round(h * 100) / 100, Math.round((a[1] + (b[1] - a[1]) * u) * 100) / 100, 0]
            .concat(!j && !m ? (finVoie[i] || []).concat(debutVoie[i] || []) : [])); }
        fait += l; }
      dVoie += fait; });
    // niveaux OSM des voies (layer, sinon level ; non nuls) -> OSM.levels=[[s0,s1,niveau],…], comme les montagnes russes (docs/ref/voie.md « Ordre vertical »)
    const S = abscisses(cps), levels = [];
    T.forEach((t, i) => { const v = parseFloat(t.layer !== undefined ? t.layer : t.level); if (!v) return;
      const a = I.pyRound(S[debut[i]], 1), b = I.pyRound(S[i + 1 < n ? debut[i + 1] : cps.length], 1), d = levels[levels.length - 1], nv = Number.isInteger(v) ? BigInt(v) : v;
      if (d && d[2] === nv && d[1] === a) d[1] = b; else levels.push([a, b, nv]); });
    const tunnels = []; T.forEach((t, i) => { if (!t.tunnel || t.tunnel === 'no') return; const a = I.pyRound(S[debut[i]], 1), b = I.pyRound(S[i + 1 < n ? debut[i + 1] : cps.length], 1), d = tunnels[tunnels.length - 1]; if (d && d[1] === a) d[1] = b; else tunnels.push([a, b]); });
    return { chain_ways: ids, raw, cps, cpsOut: cps, tunnels, inversions: [], elements: [], stations: [], ele_out: EC ? ELE.map(q => [I.pyRound(S[iN[dN.indexOf(q[0])]], 1), I.pyRound(q[1] - g0, 2)]) : [], levels, track_nodes: I.noeudsVoie(noeuds, k => S[iN[k]], new Set(chaine[0]), NODE, NTAG), tun_ways: [], mv_ways: [] };
  }

  // Gare à plateau tournant : disque membre de la relation (man_made=pier fermé, rond à 5 % près) dont la gare suit le bord à moins de 4 m : polys.plateau. Bâtiment de la gare, si aucun ne contient la voie :
  // le plus petit bâtiment membre entièrement sur le disque. Sans disque : null, gare ordinaire. Étiquettes (propriétaire, 30/12) : conveying=forward|backward (sens du tracé du contour), contrôlé d'après celui
  // de l'eau, qui commande ; conveying=no : disque fixe, gare ordinaire. Centre fixe : second man_made=pier fermé et rond, membre, de même centre à 10 % du rayon près, sans conveying : polys.moyeu (absent : rayon ESTIMÉ, plateau.js).
  function polys(K) { const P = plateau(K), B = bassins(K); // contours propres au type : gare à plateau tournant, bassins navigables
    return P || B ? { polys: Object.assign({}, B && B.polys, P && P.polys), notes: (P ? P.notes : []).concat(B ? B.notes : []), todo: (P ? P.todo : []).concat(B ? B.todo : []) } : null; }
  /* Bassins navigables (docs/ref/aquatique.md, « Bassins ») : plans d'eau (natural=water) membres de la relation du site et traversés par le parcours : polys.bassin1, bassin2… ; multipolygone membre (un contour fermé par rôle
     outer) : ses trous (inner) sont des îlots : polys.ilot1… Un plan d'eau hors relation, ou que le parcours ne traverse pas, reste du décor. */
  function bassins({ WAY, MR, MW, track, nd, pxz }) {
    const ferme = id => { const w = WAY.get(id); return !!w && w.nd.length > 3 && w.nd[0] === w.nd[w.nd.length - 1]; }, eau = t => t.natural === 'water', polys = {}, notes = [], todo = []; let nb = 0, ni = 0;
    const T = track.flatMap(m => nd(m).map(pxz)), pts = T.flatMap((a, i) => { const b = T[i + 1] || a; return [0, .25, .5, .75].map(u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); });
    const dans = (P, q) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > q[1]) !== (P[j][1] > q[1]) && q[0] < (P[j][0] - P[i][0]) * (q[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    const ajoute = (id, trous) => { const P = nd(id).map(pxz); if (!pts.some(q => dans(P, q))) return; polys['bassin' + ++nb] = +id; for (const t of trous) polys['ilot' + ++ni] = +t; notes.push('bassin navigable : w' + id + (trous.length ? ' (îlots ' + trous.map(t => 'w' + t).join(', ') + ')' : '')); };
    for (const id of MW) if (WAY.get(id) && eau(WAY.get(id).t)) ferme(id) ? ajoute(id, []) : todo.push('plan d\'eau membre non fermé : w' + id);
    for (const r of MR || []) if (eau(r.t) && r.t.type === 'multipolygon') { const de = f => r.mem.filter(m => m.type === 'way' && f(m.role) && ferme(m.ref)).map(m => m.ref); de(x => x !== 'inner').forEach((id, k) => ajoute(id, k ? [] : de(x => x === 'inner'))); }
    return nb || todo.length ? { polys, notes, todo } : null; }
  function plateau({ WAY, MW, start, nd, pxz, area }) {
    const ferme = id => { const w = WAY.get(id); return w && w.nd.length > 3 && w.nd[0] === w.nd[w.nd.length - 1] ? nd(id).slice(0, -1).map(pxz) : null; }, G = nd(start).map(pxz);
    const rond = id => { const w = WAY.get(id), P = w && w.t.man_made === 'pier' && ferme(id); if (!P || P.length < 8) return null; const c = I.cercle(P); return P.every(q => Math.abs(Math.hypot(q[0] - c.x, q[1] - c.z) - c.r) < .05 * c.r) ? c : null; };
    const bouge = id => { const v = WAY.get(id).t.conveying; return v && v !== 'no' ? v : null; };
    for (const id of MW) { const c = WAY.get(id) && WAY.get(id).t.conveying !== 'no' ? rond(id) : null, d = q => Math.hypot(q[0] - c.x, q[1] - c.z); if (!c || !G.every(q => d(q) > c.r && d(q) < c.r + 4)) continue;
      const B = MW.filter(m => WAY.get(m) && WAY.get(m).t.building && ferme(m) && ferme(m).every(q => d(q) < c.r)).sort((a, b) => area(ferme(a)) - area(ferme(b)))[0];
      const M = MW.find(m => { const k = m !== id && WAY.get(m) && !bouge(m) ? rond(m) : null; return k && d([k.x, k.z]) < .1 * c.r && k.r < c.r - 1; }), notes = ['plateau tournant de la gare : w' + id + ' (rayon ' + c.r.toFixed(1) + ' m)'], todo = [];
      if (B) notes.push('bâtiment de la gare, sur le plateau : w' + B);
      if (M) notes.push('centre fixe du plateau : w' + M + ' (rayon ' + rond(M).r.toFixed(1) + ' m)'); else todo.push('centre fixe du plateau absent d\'OSM (man_made=pier rond, membre de la relation) : rayon estimé');
      let eau = 0; for (let i = 1; i < G.length; i++) eau += (G[i - 1][0] - c.x) * (G[i][1] - c.z) - (G[i][0] - c.x) * (G[i - 1][1] - c.z); // sens de l'eau autour du centre
      const v = bouge(id), bon = eau * c.a > 0 ? 'forward' : 'backward';
      if (!v || v === 'yes') todo.push('sens du plateau absent d\'OSM : conveying=' + bon + ' sur w' + id); else if (v !== bon && v !== 'reversible') todo.push('conveying=' + v + ' sur w' + id + ' contraire au sens de l\'eau (attendu : ' + bon + ') : le plateau suit l\'eau');
      return { polys: Object.assign({ plateau: +id }, M ? { moyeu: +M } : {}, B ? { station: +B } : {}), notes, todo }; }
    return null; }
  // centre, rayon moyen et aire signée (a > 0 : sens des aiguilles d'une montre) d'un contour rond (même calcul que engine/aquatique/plateau.js)
  I.cercle = P => { let x = 0, z = 0, a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], k = p[0] * q[1] - q[0] * p[1]; a += k; x += (p[0] + q[0]) * k; z += (p[1] + q[1]) * k; }); x /= 3 * a; z /= 3 * a; return { x, z, a, r: P.reduce((s, p) => s + Math.hypot(p[0] - x, p[1] - z), 0) / P.length }; };

  const svg = d => '<g fill="none" stroke="#8b929c" stroke-width="4">' + d + '</g>';
  const creation = {
    famille: 'parcours d\'eau', titre: 'Type de bateaux',
    TYPES: [
      { kind: 'buche', nom: 'Bûches', aide: 'Barques longues dans un canal étroit, passagers les uns derrière les autres.', svg: svg('<path d="M8 36H72"/>') + '<rect x="22" y="18" width="36" height="14" rx="7" fill="#76523a"/>' },
      { kind: 'bouee', nom: 'Bouées rondes', aide: 'Bouées rondes dans une rivière large, passagers assis en cercle.', svg: svg('<path d="M8 40H72"/>') + '<circle cx="40" cy="24" r="14" fill="#6c6f72"/>' }],
    typeDepuisOSM(els, rel) { const R = els.find(e => e.type === 'relation' && e.id === rel), t = (R && R.tags) || {},
      objs = [t].concat(((R && R.members) || []).map(m => (els.find(e => e.type === m.type && e.id === m.ref) || {}).tags || {}));
      for (const [v, kind] of [['river_rafting', 'bouee'], ['log_flume', 'buche'], ['flume_ride', 'buche']]) if (objs.some(o => o.attraction === v)) return { kind, lu: 'attraction=' + v, objet: 'r' + rel };
      return { kind: null, lu: null, cherche: ['attraction'] }; },
    reconnu(D, R, T) { const C = (R && R.cps) || [], nb = p => C.reduce((n, c) => n + c.slice(4).filter(t => p.test(t)).length, 0), P = D.spec.paths || {};
      let L = 0; for (let i = 1; i < C.length; i++) L += Math.hypot(C[i][0] - C[i - 1][0], C[i][2] - C[i - 1][2]);
      const ok = ['Parcours trouvé : ' + D.spec.track_ways.length + ' tronçon(s)' + (L ? ', ' + Math.round(L) + ' m' : '') + '.', 'Gare trouvée.',
        nb(/^m\d+a$/) + ' montée(s) et ' + nb(/^d\d+a$/) + ' descente(s) trouvées' + (nb(/^f\d+a$/) ? ', ' + nb(/^f\d+a$/) + ' ligne(s) de frein' : '') + '.'], av = [];
      (R && R.ele && R.ele.length ? ok : av).push(R && R.ele && R.ele.length ? 'Hauteurs lues dans OSM (ele), estimées entre les nœuds relevés.' : 'Hauteurs absentes d\'OSM : estimées d\'après les couches (layer) et les montées.');
      (D.spec.queue_paths ? ok : av).push(D.spec.queue_paths ? 'File d\'attente trouvée.' : 'Pas de file d\'attente : une file droite provisoire sera posée.');
      (Object.keys(P).some(k => /^exit/.test(k)) ? ok : av).push(Object.keys(P).some(k => /^exit/.test(k)) ? 'Sortie trouvée.' : 'Pas de sortie : une sortie droite provisoire sera posée.');
      if (T) (T.kind ? ok : av).push(T.kind ? 'Bateaux lus dans OSM (' + T.lu + ').' : 'Type de bateaux absent d\'OSM : à choisir ci-dessous.');
      return { ok, av }; },
    // S : configuration commune (editor/creation.js : gare, file, sortie, emprise, caméras) ; ici ce qui est propre à l'eau
    ajuste(S, o) {
      let L = 0; const C = o.cps; for (let i = 1; i < C.length; i++) L += Math.hypot(C[i][0] - C[i - 1][0], C[i][2] - C[i - 1][2]);
      for (const k of ['car', 'trains', 'phys', 'plat', 'catwalks', 'yard', 'stopBack']) delete S[k];
      S.extensions = ['aquatique']; S.water = { boat: { shape: o.kind }, boats: Math.max(3, Math.round(L / 40)) };
      return { lu: ['parcours, montées et descentes'], est: ['bateaux (' + S.water.boats + '), places, vitesses et hauteurs ESTIMÉS'] };
    }
  };

  I.types = I.types || [];
  I.types.push({ id: 'aquatique', famille: 'parcours d\'eau', voie: t => t.water_ride === 'track', gare: t => t['water_ride:track'] === 'station', tag: 'water_ride=track', circuit, polys, creation });
})(typeof module === 'object' && module.exports ? require('../../editor/import/socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
