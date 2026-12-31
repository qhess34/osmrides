'use strict';
/* Plan de téléchargement, files, fiche déduite de la relation, origine du repère. Partie de editor/import-osm.js (Node : require ; navigateur : self.ImportOSMParts). I.x : défini dans un fichier chargé après, lu à l'appel. */
(function (I) {
  const { RAD, mergeElements, index } = I; // des fichiers chargés avant
  // ── Téléchargement (navigateur) : zone de la fiche + marge, découpée en tuiles ; objets incomplets relus un par un ──
  const MARGE = 60, TUILE = 0.01; // m autour de la zone de la fiche (ESTIMÉ) ; côté maxi d'une tuile en degrés (limite de taille de l'API /map)
  function plan(spec) {
    let bb = spec.osm_bbox; // [ouest, sud, est, nord] en degrés, facultatif dans la fiche
    if (!bb) { const [lat0, lon0] = spec.origin, kx = 111320 * Math.cos(lat0 * RAD), [x0, x1, z0, z1] = spec.bbox;
      bb = [lon0 + (x0 - MARGE) / kx, lat0 - (z1 + MARGE) / 111320, lon0 + (x1 + MARGE) / kx, lat0 - (z0 - MARGE) / 111320]; }
    const r7 = v => Math.round(v * 1e7) / 1e7, nx = Math.max(1, Math.ceil((bb[2] - bb[0]) / TUILE)), ny = Math.max(1, Math.ceil((bb[3] - bb[1]) / TUILE)), tiles = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) tiles.push([bb[0] + (bb[2] - bb[0]) * i / nx, bb[1] + (bb[3] - bb[1]) * j / ny,
      bb[0] + (bb[2] - bb[0]) * (i + 1) / nx, bb[1] + (bb[3] - bb[1]) * (j + 1) / ny].map(r7));
    return { bbox: bb.map(r7), urls: tiles.map(t => '/api/0.6/map.json?bbox=' + t.join(',')) };
  }
  // ── Files, sorties et autres chemins de la relation type=site (osmrides#54, tranche « files secondaires », docs/ref/import-osm.md) ──
  // Entrée C : { MW (tronçons membres), WAY, NTAG, nd, pxz }. Sortie : { paths, queue_paths, notes, warnings, questions, todo }.
  // Réseau = tronçons membres `highway=*` reliés par des nœuds communs (composantes). Composante qui touche entrance=main = file (la plus longue = principale `queue`, les autres = files
  // secondaires ou accès alternatifs `queue2`…, ESTIMÉ), entrance=exit = sortie(s) `exit`, `exit2`…, ni l'un ni l'autre = chemin `path…` ou escalier isolé `stair…`.
  // Dans une file, les tronçons bout à bout forment une chaîne ; les chaînes qui partent de la principale ou la rejoignent sont rangées par distance de leur raccord au départ de la principale.
  // Le moteur déduit lui-même boucles et raccourcis des nœuds communs (engine/noyau/personnes.js, deduceParts) : la fiche n'a qu'à lister tous les tronçons de la file (`queue_paths`).
  // Ambigu = question (liste de choix, la première est appliquée par défaut) ou avertissement : jamais silencieux. o : { skipBridge, keepSteps } (ensembles d'id) = choix des questions (réponses alternatives).
  const GAP = 10; // m : écart maxi entre deux composantes pour signaler un raccord manquant (ESTIMÉ)
  function deduceQueues(C, o) {
    o = o || {}; const { MW, WAY, NTAG, nd, pxz } = C, skipB = o.skipBridge || new Set(), keepS = o.keepSteps || new Set();
    const R = { paths: {}, queue_paths: [], notes: [], warnings: [], questions: [], todo: [] }, ow = m => WAY.get(m).t.oneway, hw = m => WAY.get(m).t.highway,
      last = a => a[a.length - 1];
    const dist = (a, b) => Math.hypot(pxz(a)[0] - pxz(b)[0], pxz(a)[1] - pxz(b)[1]),
      plen = m => { const n = nd(m); let l = 0; for (let k = 1; k < n.length; k++) l += dist(n[k - 1], n[k]); return l; };
    let ids = [...new Set(MW)].filter(m => hw(m) && !WAY.get(m).t.roller_coaster && nd(m).length > 1);
    const group = list => { const p = new Map(), f = x => { while (p.get(x) !== x) { p.set(x, p.get(p.get(x))); x = p.get(x); } return x; };
      for (const m of list) { const n = nd(m); for (const q of n) if (!p.has(q)) p.set(q, q); for (let k = 1; k < n.length; k++) p.set(f(n[k]), f(n[0])); }
      const g = new Map(); for (const m of list) { const r = f(nd(m)[0]); if (!g.has(r)) g.set(r, []); g.get(r).push(m); } return [...g.values()]; };
    const describe = ws => { const ns = new Set(ws.flatMap(nd)), tg = v => [...ns].filter(i => (NTAG.get(i) || {}).entrance === v);
      return { ws, ns, main: tg('main'), exit: tg('exit'), len: ws.reduce((a, m) => a + plen(m), 0) }; };
    // chemins à sens unique hors relation qui relient deux composantes dont l'une touche entrance=main (et aucune entrance=exit) : tronçon manquant de la relation (file coupée dans OSM)
    let comps = group(ids).map(describe); const bridges = [];
    for (let again = true; again;) { again = false;
      for (const [m, w] of WAY) { if (ids.includes(m) || !w.t.highway || w.t.roller_coaster || w.t.oneway !== 'yes' ||
        !['footway', 'steps', 'path'].includes(w.t.highway) || w.nd.length < 2) continue;
        const a = comps.find(c => c.ns.has(w.nd[0])), b = comps.find(c => c.ns.has(last(w.nd)));
        if (a && b && a !== b && !a.exit.length && !b.exit.length && (a.main.length || b.main.length)) { if (!bridges.includes(m)) bridges.push(m);
          if (!skipB.has(m)) { ids = ids.concat(m); comps = group(ids).map(describe); again = true; break; } } } }
    const rank = m => MW.indexOf(m), bymem = (a, b) => rank(a.ws[0]) - rank(b.ws[0]);
    const fileC = comps.filter(c => c.main.length).sort((a, b) => b.len - a.len), exitC = comps.filter(c => c.exit.length && !c.main.length).sort(bymem),
      otherC = comps.filter(c => !c.main.length && !c.exit.length).sort(bymem);
    const keys = new Set(), key = base => { let k = base, n = 1; while (keys.has(k)) k = base + (++n); keys.add(k); return k; },
      put = (k, ch) => { R.paths[k] = ch.length === 1 ? Number(ch[0]) : ch.map(Number); };
    const chainsOf = ws => { const starts = new Map(), cnt = new Map(), bump = (q, v) => cnt.set(q, (cnt.get(q) || 0) + v);
      for (const m of ws) { const n = nd(m); if (!starts.has(n[0])) starts.set(n[0], []); starts.get(n[0]).push(m); bump(n[0], 1); bump(last(n), 1);
        for (let k = 1; k < n.length - 1; k++) bump(n[k], 2); }
      const nextOf = new Map(), hasPrev = new Set();
        for (const m of ws) { const x = last(nd(m)), s = starts.get(x);
        if (s && s.length === 1 && cnt.get(x) === 2 && s[0] !== m) { nextOf.set(m, s[0]); hasPrev.add(s[0]); } }
      const seen = new Set(), out = [], run = h => { const ch = []; for (let m = h; m && !seen.has(m); m = nextOf.get(m)) { seen.add(m); ch.push(m); } return ch; };
      for (const m of ws) if (!hasPrev.has(m)) out.push(run(m)); for (const m of ws) if (!seen.has(m)) out.push(run(m)); return out; };
    // files
    fileC.forEach((c, ci) => {
      const sink = x => !c.ws.some(m => nd(m)[0] === x), stairs = [];
      const hasMain = ch => ch.some(m => nd(m).some(i => c.main.includes(i))), endsMain = ch => c.main.includes(last(nd(last(ch)))),
        mainish = new Map(); // porteuse de la porte : jugée avant retrait de l'escalier terminal
      const chains = chainsOf(c.ws).map(ch => { const l = last(ch), keep = r => { mainish.set(r, [hasMain(ch), endsMain(ch)]); return r; };
        if (ch.length > 1 && hw(l) === 'steps' && sink(last(nd(l))) && nd(l).some(i => c.main.includes(i))) {
          R.questions.push({ id: 'stair:' + l, way: l,
            text: 'L\'escalier w' + l + ' termine la file et porte entrance=main : l\'écarter de la file (escalier de la gare) ou le compter dans la file ?',
            choices: [{ label: 'escalier à part (`stair`), hors de la file' }, { label: 'escalier compris dans la file' }] });
          if (!keepS.has(l)) { stairs.push(l); return keep(ch.slice(0, -1)); } } return keep(ch); });
      const cand = chains.filter(ch => mainish.get(ch)[0]);
      const pri = cand.filter(ch => mainish.get(ch)[1]).concat(cand, chains)[0], prN = new Map(); let acc = 0;
      for (const m of pri) { const n = nd(m); n.forEach((q, k) => { if (!prN.has(q)) prN.set(q, acc + n.slice(1, k + 1).reduce((a, x, j) => a + dist(n[j], x), 0)); });
        acc += plen(m); }
      const at = ch => Math.min(Infinity, ...ch.flatMap(nd).filter(q => prN.has(q)).map(q => prN.get(q)));
      const sec = chains.filter(ch => ch !== pri).map(ch => ({ ch, at: at(ch) })).sort((a, b) => a.at - b.at || rank(a.ch[0]) - rank(b.ch[0]));
      const k0 = key('queue'); put(k0, pri); R.queue_paths.push(k0);
      R.notes.push((ci ? 'file secondaire (accès alternatif) ' :
        'file principale ') + k0 + ' : ' + pri.map(m => 'w' + m).join('+') + ' (composante de ' + Math.round(c.len) + ' m)');
      for (const s of sec) { const k = key('queue'); put(k, s.ch); R.queue_paths.push(k);
        R.notes.push('branche de file (boucle, raccourci ou amont) ' + k + ' : ' + s.ch.map(m => 'w' + m).join('+') + (isFinite(s.at) ?
        ', raccordée à ' + Math.round(s.at) + ' m du départ de ' + k0 : ', sans nœud commun avec ' + k0 + ' (même composante)')); }
      for (const m of stairs) put(key('stair'), [m]);
      if (c.main.length > 1) R.warnings.push('composante de file avec ' + c.main.length + ' nœuds entrance=main (n' + c.main.join(', n') + ') : la porte de la gare n\'est pas déduite (le moteur prend le nœud de file le plus proche d\'une entrée)');
      const nofl = c.ws.filter(m => ow(m) !== 'yes');
        if (nofl.length) R.warnings.push('tronçons de file sans oneway=yes (sens du dessin pris) : ' + nofl.map(m => 'w' + m).join(', '));
      for (const m of c.ws) if (ow(m) === '-1') R.warnings.push('w' + m + ' : oneway=-1, à retourner dans OSM (la fiche suppose le sens du dessin)');
      const entry = new Set(chains.map(ch => nd(ch[0])[0]).filter(q => !c.main.includes(q))), free = [];
      for (const [m, w] of WAY) if (w.t.highway && !w.t.roller_coaster && !ids.includes(m) && !bridges.includes(m) && w.nd.some(q => entry.has(q))) free.push(m);
      if (free.length) R.warnings.push('chemins hors relation qui touchent un début de file de ' + k0 + ' (raccord d\'entrée possible, non pris) : ' + free.map(m => 'w' + m).join(', '));
    });
    if (fileC.length > 1) R.warnings.push(fileC.length + ' files séparées (chacune avec son nœud entrance=main) : la plus longue est la principale (ESTIMÉ), les autres sont secondaires ou des accès alternatifs');
    for (const m of bridges) { if (!skipB.has(m)) R.notes.push('w' + m + ' : tronçon à sens unique hors relation qui relie deux morceaux de file, compris dans la file');
      R.questions.push({ id: 'bridge:' + m, way: m, text: 'Le tronçon w' + m + ' (hors relation) relie deux morceaux de file : le compter dans la file ?',
        choices: [{ label: 'oui, relier les morceaux' }, { label: 'non, laisser les morceaux séparés' }] }); }
    if (!R.queue_paths.length) R.todo.push('aucune file : pas de composante de chemins qui touche un nœud entrance=main');
    // sorties
    exitC.forEach(c => { for (const ch of chainsOf(c.ws)) { const k = key('exit'); put(k, ch);
      R.notes.push('sortie ' + k + ' : ' + ch.map(m => 'w' + m).join('+') + ' depuis n' + c.exit.join(', n')); }
      if (c.ws.some(m => ow(m) !== 'yes')) R.notes.push('sortie sans oneway=yes sur certains tronçons (sens du dessin pris)'); });
    if (exitC.length > 1) R.warnings.push(exitC.length + ' sorties séparées (entrance=exit) rangées dans l\'ordre de la relation (`exit`, `exit2`…) ; les queues de sortie (SITE.exit.tails, vers la zone piétonne) restent au jeu');
    if (!exitC.length) R.todo.push('aucune sortie : pas de composante de chemins qui touche un nœud entrance=exit');
    for (const c of otherC) for (const ch of chainsOf(c.ws)) put(key(ch.every(m => hw(m) === 'steps') ? 'stair' : 'path'), ch);
    // raccords manquants : extrémités de deux composantes (dont une file) à moins de GAP m sans nœud commun
    const all = fileC.concat(exitC, otherC), ends = c => c.ws.flatMap(m => [nd(m)[0], last(nd(m))]);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      if ((!fileC.includes(all[i]) && !fileC.includes(all[j])) || exitC.includes(all[i]) || exitC.includes(all[j])) continue;
      let best = null; /* sortie écartée : proche de la file par construction (porte de la gare) */
      for (const a of ends(all[i])) for (const b of ends(all[j])) { const d = dist(a, b); if (d < GAP && (!best || d < best[0])) best = [d, a, b]; }
      const nm = c => [...new Set(c.ws.map(m => Object.keys(R.paths).find(k => [].concat(R.paths[k]).map(String).includes(m))).filter(Boolean))].join('+');
      if (best) R.warnings.push('écart de ' + best[0].toFixed(1).replace('.',
        ',') + ' m entre ' + nm(all[i]) + ' et ' + nm(all[j]) + ' sans nœud commun (n' + best[1] + ', n' + best[2] + ') : raccord absent d\'OSM (file coupée ?), morceaux gardés séparés ; à relier dans OSM'); }
    if (!o.noAlt) for (const q of R.questions) { // réponses du 2e choix = écart avec la fiche par défaut (clé nulle = retirée par withAnswers)
      const o2 = { noAlt: true, skipBridge: new Set(skipB), keepSteps: new Set(keepS) }; (q.id.startsWith('bridge:') ? o2.skipBridge : o2.keepSteps).add(q.way);
      const A = deduceQueues(C, o2), ans = { paths: {}, queue_paths: A.queue_paths };
      for (const k of new Set(Object.keys(R.paths).concat(Object.keys(A.paths)))) if (JSON.stringify(R.paths[k]) !== JSON.stringify(A.paths[k])) ans.paths[k] = A.paths[k] == null ?
        null : A.paths[k];
      q.choices[0].answers = {}; q.choices[1].answers = ans; q.default = 0; }
    return R;
  }
  // ── Profil déduit de « ele » (osmrides#54) ──
  // Nœuds de voie du circuit (ordre de la voie, départ au début du tronçon de gare) : « ele » (m, altitude) sinon « height » (m, au-dessus du sol) ; rien d'autre n'est lu comme hauteur.
  // Hauteur du profil = relative à la gare (médiane des valeurs des nœuds du tronçon de gare), format de GAME.profile / OSM.cps : [[s, h], …], s = abscisse sur le circuit (m).
  // Entre deux nœuds relevés, le profil interpole (ESTIMÉ, signalé) ; sans valeur exploitable : null (l'appelant garde le profil plat « à confirmer »). Rien n'est inventé : pas de référence de gare = pas de profil.
  function profileFromEle(chain, startNodes, NTAG, pxz, track, WAY) {
    const num = x => { if (x == null) return null; const v = parseFloat(String(x).replace(/,/g, '.').replace(/m/g, '').trim()); return isFinite(v) ? v : null; };
    const pts = chain.slice(0, -1).map(pxz), N = pts.length, cum = [0];
    for (let i = 0; i < N; i++) cum.push(cum[i] + Math.hypot(pts[(i + 1) % N][0] - pts[i][0], pts[(i + 1) % N][1] - pts[i][1]));
    const L = cum[N];
    let key = 'ele'; if (!chain.some(i => num((NTAG.get(i) || {}).ele) != null)) key = 'height';
    const val = i => num((NTAG.get(i) || {})[key]);
    const rel = startNodes.map(val).filter(v => v != null).sort((a, b) => a - b);
    const have = []; for (let i = 0; i < N; i++) { const v = val(chain[i]); if (v != null) have.push(i); }
    const out = { notes: [], todo: [] };
    if (!have.length) return null;
    if (!rel.length) { out.todo.push('« ' + key + ' » présent sur ' + have.length + ' nœud(s) de voie mais aucun sur la gare : pas de référence, profil laissé plat (à confirmer)');
      return out; }
    const ref = rel[rel.length >> 1], r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100, P = [];
    for (const i of have) { const s = r1(cum[i]); if (!P.length || s - P[P.length - 1][0] >= 0.5) P.push([s, r2(val(chain[i]) - ref)]); }
    if (P.length < 2 || P.every(q => q[1] === P[0][1])) {
      out.todo.push('« ' + key + ' » : ' + have.length + ' nœud(s) de voie, tous à la hauteur de la gare : profil laissé plat (à confirmer)'); return out; }
    if (P[0][0] > 0.5) P.unshift([0, P[P.length - 1][1]]); // départ non relevé : prolonge la dernière valeur (ESTIMÉ)
    if (L - P[P.length - 1][0] > 0.5) P.push([r1(L), P[0][1]]);  // fermeture du circuit : retour à la valeur du départ (périodique)
    const gaps = []; let a = null; // nœuds sans valeur : interpolés, ESTIMÉ
    for (let i = 0; i <= N; i++) { const miss = i < N && val(chain[i]) == null; if (miss && a == null) a = i;
      if (!miss && a != null) { gaps.push([r1(cum[a]), r1(cum[i])]); a = null; } }
    const lay = track.filter(m => { const l = parseFloat((WAY.get(m).t || {}).layer); return l < 0; });
    out.profile = P;
    out.notes.push('profil en hauteur : ' + have.length + ' nœud(s) de voie avec « ' + key + ' » (hauteurs relatives à la gare, médiane ' + ref + ' m sur ' + rel.length + ' nœud(s))');
    if (gaps.length) out.todo.push('profil ESTIMÉ (interpolé) hors nœuds relevés, s = ' + gaps.slice(0, 6).map(g => g[0] + '..' + g[1]).join(', ') + (gaps.length > 6 ?
      ', … (' + gaps.length + ' zones)' : '') + ' ; à régler dans l\'éditeur (Hauteurs du circuit)');
    if (lay.length) out.todo.push('tronçons en layer < 0 (' + lay.map(m => 'w' + m).join(', ') + ') : la profondeur vient de « ' + key + ' » seulement ; sans valeur sous le sol, à régler dans l\'éditeur');
    out.level = 0; out.flat = [0, Math.ceil(L)];
    return out;
  }
  // ── Fiche d'import déduite de la relation type=site (osmrides#54, docs/ref/import-osm.md) ──
  // Entrée : extrait qui contient la relation et ses membres (relation/<id>/full.json). Sortie : { spec, site, notes, todo }.
  // spec = fiche complète (même forme que lieux/<type>/<lieu>/<el>.fiche.json) ; notes = ce qui a été déduit ; todo = ce que l'utilisateur confirme (profil, repères forcés, zones keep, figures, physique, skip).
  /* Types d'attraction, déclarés par les couches du moteur dans engine/<couche>/import.js : I.types.push({…}), le premier est le type par défaut.
     id ('' : type par défaut, jamais écrit dans la fiche ; sinon spec.type), voie(t), gare(t), tag : étiquettes OSM ; circuit(K) : lecture du circuit (construire.js) ; creation : configuration de départ (editor/creation.js).
     attractions : valeurs de attraction=* de ce type (relation sans voie : type reconnu quand même).
     Facultatifs : impasses, garage : déductions propres à la fiche ; polys : contours propres au type ; profilAuto : hauteurs estimées quand OSM n'en a pas. */
  I.types = I.types || []; I.typeDe = id => I.types.find(T => T.id === (id || ''));
  const typesDe = () => I.types;
  const typeDeSite = (site, WAY) => typesDe().find(T => site.mem.some(m => m.type === 'way' && WAY.has(m.ref) && T.voie(WAY.get(m.ref).t)));
  // gare oubliée dans la relation : aucun membre n'est une gare, mais un tronçon de gare de l'extrait touche un tronçon membre -> relation complétée en mémoire, à corriger dans OSM
  function avecGare(site, WAY, NODE, TY) {
    const nd = m => WAY.get(m).nd.filter(r => NODE.has(r)), M = site.mem.filter(m => m.type === 'way' && WAY.has(m.ref) && TY.voie(WAY.get(m.ref).t)).map(m => m.ref);
    if (M.some(m => TY.gare(WAY.get(m).t))) return null;
    const E = new Set(M.flatMap(m => { const n = nd(m); return [n[0], n[n.length - 1]]; }));
    for (const [m, w] of WAY) if (!M.includes(m) && TY.voie(w.t) && TY.gare(w.t)) { const n = nd(m); if (n.length > 1 && E.has(n[0]) && E.has(n[n.length - 1])) return { gare: m, site: Object.assign({}, site, { mem: site.mem.concat([{ type: 'way', ref: m, role: '' }]) }) }; }
    return null;
  }
  // circuit ouvert : où il est coupé (bouts de voie qui ne touchent aucune autre voie membre) et voies de l'extrait qui touchent ces bouts sans être membres de la relation
  function coupures(rc, MW, WAY, nd, TY) {
    const n = new Map(), bouts = m => { const q = nd(m); return [q[0], q[q.length - 1]]; };
    for (const m of rc) { const q = nd(m), b = bouts(m); for (const i of b) n.set(i, (n.get(i) || 0) + 1); for (const i of q.slice(1, -1)) n.set(i, (n.get(i) || 0) + 2); }
    const libres = [...new Set(rc.flatMap(bouts))].filter(i => n.get(i) === 1), L = new Set(libres);
    const hors = [...WAY.keys()].filter(m => !MW.includes(m) && TY.voie(WAY.get(m).t) && nd(m).length > 1 && nd(m).some(i => L.has(i)));
    return (hors.length ? ' ; voies hors relation qui touchent un bout libre : ' + hors.map(m => 'w' + m).join(', ') : '') + (libres.length ? ' ; bouts libres : ' + libres.map(i => 'n' + i).join(', ') : '');
  }
  function deduceSpec(input, opt) {
    opt = opt || {};
    const els = Array.isArray(input) && input.length && input[0] && input[0].type ? input : mergeElements([input]);
    const { NODE, NTAG, WAY, RELS } = index(els), notes = [], todo = [];
    const sites = RELS.filter(r => r.t.type === 'site' && typeDeSite(r, WAY));
    const named = opt.rel != null ? sites.filter(r => r.id === String(opt.rel)) : sites;
    if (!named.length) throw new Error(opt.rel != null ? 'relation type=site ' + opt.rel + ' absente de l\'extrait, ou sans tronçon ' + typesDe().map(T => T.tag).join(' ni ') :
      'aucune relation type=site avec des tronçons ' + typesDe().map(T => T.tag).join(' ou ') + ' dans l\'extrait');
    if (named.length > 1) throw new Error('plusieurs relations type=site : ' + named.map(r => 'r' + r.id + ' « ' + (r.t.name ||
      '?') + ' »').join(', ') + ' (en choisir une)');
    const oubli = avecGare(named[0], WAY, NODE, typeDeSite(named[0], WAY)), site = oubli ? oubli.site : named[0];
    if (oubli) todo.push('gare w' + oubli.gare + ' absente de la relation r' + site.id + ' : à ajouter comme membre dans OSM (reliée au circuit, elle est prise en compte ici)');
    const MW = site.mem.filter(m => m.type === 'way' && WAY.has(m.ref)).map(m => m.ref), nd = id => WAY.get(id).nd.filter(r => NODE.has(r));
    const TY = typeDeSite(site, WAY), rc = MW.filter(m => TY.voie(WAY.get(m).t) && nd(m).length > 1);
    // gare = tronçon roller_coaster:track=station (le premier de la relation) ; circuit = plus long cycle de tronçons membres qui la traverse
    const stations = rc.filter(m => TY.gare(WAY.get(m).t));
    if (!stations.length) throw new Error('relation r' + site.id + ' : aucun tronçon de gare (' + TY.tag.split('=')[0] + ':track=station) parmi les membres');
    if (stations.length > 1) todo.push('plusieurs tronçons de gare (' + stations.map(m => 'w' + m).join(', ') + ') : w' + stations[0] + ' pris comme départ');
    const start = stations[0], ends = new Map(), push = (k, v) => { if (!ends.has(k)) ends.set(k, []); ends.get(k).push(v); };
    for (const m of rc) { const n = nd(m); push(n[0], m); push(n[n.length - 1], m); }
    let best = null, steps = 0; // le sens du circuit est celui du tronçon de gare dans OSM
    const n0 = nd(start), first = n0[0], dfs = (last, used, order) => {
      if (++steps > 50000) return;
      if (last === first && order.length > 1) { if (!best || order.length > best.length) best = order.slice(); return; }
      for (const m of ends.get(last) || []) {
        if (used.has(m)) continue; const n = nd(m), nx = n[0] === last ? n[n.length - 1] : n[0];
        used.add(m); order.push(m); dfs(nx, used, order); order.pop(); used.delete(m);
      }
    };
    dfs(n0[n0.length - 1], new Set([start]), [start]);
    if (!best) throw new Error('relation r' + site.id + ' : les tronçons ' + TY.tag + ' membres ne forment pas un circuit fermé autour de la gare w' + start + coupures(rc, MW, WAY, nd, TY));
    // impasses des rebroussements : membres de la relation qui mènent d'un demi-tour du circuit à un butoir
    const bn = []; for (const m of best) { let n = nd(m); if (bn.length && n[0] !== bn[bn.length - 1]) n = n.slice().reverse(); bn.push(...(bn.length ? n.slice(1) : n)); }
    const pl = i => { const q = NODE.get(i); return [q.lo * Math.cos(q.la * RAD), -q.la]; }, IMP = !TY.impasses ? [] : TY.impasses(rc.filter(m => !best.includes(m)), bn, nd, NTAG, pl);
    if (IMP.length) notes.push('circuit à rebroussement : ' + IMP.map(q => 'aiguillage n' + q.noeud + ', impasse ' + q.ways.map(m => 'w' + m).join(', ')).join(' ; '));
    const boucle = best, track = best.concat(...IMP.map(q => q.ways)), off = rc.filter(m => !track.includes(m));
    if (off.length) notes.push('tronçons de voie membres hors circuit (voies décoratives ou de garage, lues par les règles génériques) : ' + off.map(m => 'w' + m).join(', '));
    // origine : premier nœud de la gare (règle d'origine lue dans OSM, debutGare) ; fiche existante : son origine est gardée (opt.origin, mise à jour sans saut) ; zone : emprise ci-dessous
    const O0 = opt.origin ? null : debutGare(site, WAY, NODE, TY), lat0 = opt.origin ? opt.origin[0] : O0.origin[0], lon0 = opt.origin ? opt.origin[1] : O0.origin[1],
      kx = 111320 * Math.cos(lat0 * RAD);
    if (O0) notes.push('origine du repère (0, 0) : premier nœud de la gare n' + O0.node + ' (tronçon w' + O0.way + ')');
    const pxz = i => { const q = NODE.get(i); return [(q.lo - lon0) * kx, -(q.la - lat0) * 111320]; };
    const spec = { origin: [lat0, lon0], track_ways: track.map(Number), start_way: Number(start) }; if (TY.id) spec.type = TY.id;
    // gare : plus petit bâtiment fermé qui contient le milieu (en longueur) du tronçon de gare ; un simple toit (building=roof) seulement à défaut d'un vrai bâtiment
    const milieu = Q => { const l = Q.slice(1).map((q, k) => Math.hypot(q[0] - Q[k][0], q[1] - Q[k][1])); let r = l.reduce((a, b) => a + b, 0) / 2, k = 0;
      while (k < l.length - 1 && r > l[k]) r -= l[k++]; const u = l[k] ? r / l[k] : 0; return [0, 1].map(c => Q[k][c] + (Q[k + 1][c] - Q[k][c]) * u); };
    const mid = milieu(nd(start).map(pxz)),
      inside = (pt, P) => { let c = false, j = P.length - 1;
      for (let i = 0; i < P.length; i++) { if ((P[i][1] > pt[1]) !== (P[j][1] > pt[1]) &&
      pt[0] < (P[j][0] - P[i][0]) * (pt[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; j = i; } return c; };
    const area = P => Math.abs(P.reduce((a, q, i) => a + q[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * q[1], 0) / 2);
    let st = null; for (const [id, w] of WAY) {
      if (!('building' in w.t) || w.nd.length < 4 || w.nd[0] !== w.nd[w.nd.length - 1] || w.nd.some(r => !NODE.has(r))) continue; const P = w.nd.map(pxz);
      if (inside(mid, P)) { const a = area(P), toit = w.t.building === 'roof'; if (!st || (toit === st[2] ? a < st[1] : st[2])) st = [id, a, toit]; } }
    if (st) { spec.polys = { station: Number(st[0]) };
      notes.push('bâtiment de la gare : w' + st[0]); }
    const PT = TY.polys ? TY.polys({ WAY, MR: site.mem.filter(m => m.type === 'relation').map(m => RELS.find(r => r.id === m.ref)).filter(Boolean), MW, track, start, nd, pxz, area }) : null; // contours propres au type (plateau tournant d'un parcours d'eau), lus dans OSM
    if (PT) { spec.polys = Object.assign({}, PT.polys, spec.polys); notes.push(...PT.notes); todo.push(...(PT.todo || [])); }
    if (!(spec.polys || {}).station) todo.push('aucun bâtiment ne contient la gare : fiche sans polys.station');
    // chemins : composantes de tronçons highway membres (files, sorties, autres) — deduceQueues
    const Q = deduceQueues({ MW, WAY, NTAG, nd, pxz }), paths = Q.paths, warnings = Q.warnings, questions = Q.questions;
    notes.push(...Q.notes); todo.push(...Q.todo);
    if (Object.keys(paths).length) spec.paths = paths;
    if (Q.queue_paths.length) spec.queue_paths = Q.queue_paths;
    const Y = !TY.garage ? { questions: [], yard: null } : TY.garage({ WAY, NTAG, MW, track, nd, pxz, spec, paths, notes, todo }); if (Object.keys(paths).length) spec.paths = paths;
    const TP = trainPaths(paths); if (TP.length) spec.train_paths = TP; // voies de train, séparées des chemins piétons (file : queue_paths ; le reste de paths : allées, sortie) // garage et aiguillage (avant la zone : ils y entrent)
    const all = []; for (const m of track.concat(...Object.values(paths).map(v => [].concat(v).map(String))).concat((spec.polys || {}).station ? [String(spec.polys.station)] :
      [])) for (const i of nd(m)) all.push(pxz(i));
    const M = 80, xs = all.map(q => q[0]), zs = all.map(q => q[1]);
    spec.bbox = [Math.floor(Math.min(...xs) - M), Math.ceil(Math.max(...xs) + M), Math.floor(Math.min(...zs) - M), Math.ceil(Math.max(...zs) + M)];
    // profil : lu sur « ele » des nœuds de voie quand il existe (profileFromEle), sinon plat « à confirmer »
    const chainN = []; for (const m of boucle) { let n = nd(m); if (chainN.length && n[0] !== chainN[chainN.length - 1]) n = n.slice().reverse();
      chainN.push(...(chainN.length ? n.slice(1) : n)); }
    const PE = profileFromEle(chainN, nd(start), NTAG, pxz, boucle, WAY);
    spec.level = 0; spec.flat = [0, 0]; spec.profile = [[0, 0]];
    if (PE && PE.profile) { spec.profile = PE.profile; spec.level = PE.level; spec.flat = PE.flat; }
    if (PE) { notes.push(...PE.notes); todo.push(...PE.todo); }
    if (TY.profilAuto && (!PE || !PE.profile)) { spec.profile_auto = true; todo.push('profil en hauteur ESTIMÉ depuis le lift et le frein tant que les nœuds de voie n\'ont pas « ele » ; à corriger dans l\'éditeur (Hauteurs du circuit)'); }
    todo.push('à confirmer dans l\'éditeur si besoin : repères forcés (tags, roles), zones keep, figures (inversions), physique (phys), clés écartées (skip)');
    notes.unshift('relation r' + site.id + ' « ' + (site.t.name || '?') + ' » : circuit de ' + track.length + ' tronçon(s) depuis la gare w' + start);
    return { spec, site: { id: site.id, name: site.t.name || null }, notes, todo, warnings, questions: questions.concat(Y.questions), yard: Y.yard };
  }
  // ── Origine du repère (0, 0) d'une attraction, lue dans OSM seul (convergence, étape 2 ; docs/ref/import-osm.md « Origine du repère ») ──
  // Premier nœud de la gare : début, dans le sens du circuit (celui du tronçon de gare dans OSM), de la suite de tronçons roller_coaster:track=station membres de la relation
  // type=site qui contient le premier d'entre eux (ordre de la relation, comme deduceSpec). Coordonnées du nœud telles qu'OSM (7 décimales), sans arrondi. Ne bouge pas quand OSM
  // est complété à côté (chemins, bâtiments, autres tronçons, ordre des membres, tronçon de gare redécoupé) ; seul un déplacement de ce nœud la change.
  function debutGare(site, WAY, NODE, TY) {
    TY = TY || typeDeSite(site, WAY) || I.typeDe(); site = (avecGare(site, WAY, NODE, TY) || { site }).site;
    const nd = id => WAY.get(id).nd.filter(r => NODE.has(r)),
      st = site.mem.filter(m => m.type === 'way' && WAY.has(m.ref) && TY.voie(WAY.get(m.ref).t) &&
      TY.gare(WAY.get(m.ref).t) && nd(m.ref).length > 1).map(m => m.ref);
    if (!st.length) throw new Error('relation r' + site.id + ' : aucun tronçon roller_coaster:track=station parmi les membres (origine du repère)');
    let w = st[0], a = nd(w)[0]; const vu = new Set([w]); // remonte les tronçons de gare amont (bout commun avec le début courant), quel que soit leur sens de dessin
    for (;;) { const p = st.find(m => !vu.has(m) && [nd(m)[0], nd(m)[nd(m).length - 1]].includes(a)); if (!p) break; vu.add(p); const n = nd(p);
      a = n[0] === a ? n[n.length - 1] : n[0]; w = p; }
    const q = NODE.get(a); return { origin: [q.la, q.lo], node: Number(a), way: Number(w), rel: Number(site.id) };
  }
  // Pour l'outil de migration et les tests : relation par son identifiant (opt.rel) ou, fiche écrite à la main sans site_rel, relation type=site dont un tronçon roller_coaster=track
  // membre est le tronçon de départ de la fiche (opt.start_way) ou l'un de ses tronçons (opt.track_ways).
  function origineOSM(input, opt) {
    opt = opt || {};
    const els = Array.isArray(input) && input.length && input[0] && input[0].type ? input : mergeElements([input]), { NODE, WAY, RELS } = index(els);
    const ws = [opt.start_way].concat(opt.track_ways || []).filter(v => v != null).map(String), sites = RELS.filter(r => r.t.type === 'site');
    const site = opt.rel != null ? sites.find(r => r.id === String(opt.rel)) :
      sites.find(r => r.mem.some(m => m.type === 'way' && ws[0] === m.ref)) ||
      sites.find(r => r.mem.some(m => m.type === 'way' && ws.includes(m.ref) && WAY.has(m.ref)) && typeDeSite(r, WAY));
    if (!site) throw new Error(opt.rel != null ? 'relation type=site ' + opt.rel + ' absente de l\'extrait' :
      'aucune relation type=site ne contient les tronçons de la fiche');
    return debutGare(site, WAY, NODE);
  }
  // Relations type=site d'un extrait (liste proposée dans l'éditeur) : id, nom, coaster (une voie membre d'un type déclaré est dans l'extrait) ; type : type déclaré, d'après les voies, sinon
  // d'après attraction=* (null : inconnu) ; attraction : la relation décrit une attraction (voie, attraction=* ou tourism=attraction) ; valeur : attraction=* ; absents : membres (nœuds,
  // chemins) hors de l'extrait ; emprise : [ouest, sud, est, nord] des membres présents (null : aucun)
  function siteRelations(input) {
    const els = Array.isArray(input) && input.length && input[0] && input[0].type ? input : mergeElements([input]), { NODE, WAY, RELS } = index(els);
    return RELS.filter(r => r.t.type === 'site').map(r => { const V = typeDeSite(r, WAY), v = r.t.attraction || null, T = V || (v && typesDe().find(q => (q.attractions || []).includes(v))) || null;
      const P = r.mem.flatMap(m => m.type === 'node' ? [m.ref] : m.type === 'way' && WAY.has(m.ref) ? WAY.get(m.ref).nd : []).map(i => NODE.get(i)).filter(Boolean), lo = P.map(q => q.lo), la = P.map(q => q.la);
      return { id: r.id, name: r.t.name || null, coaster: !!V, type: T && { id: T.id, famille: T.famille, tag: T.tag }, attraction: !!(V || v || r.t.tourism === 'attraction'), valeur: v,
        absents: r.mem.filter(m => m.type === 'way' ? !WAY.has(m.ref) : m.type === 'node' && !NODE.has(m.ref)).length,
        emprise: P.length ? [Math.min(...lo), Math.min(...la), Math.max(...lo), Math.max(...la)] : null }; });
  }
  const TRAIN_KEY = /^(garage|switch|moving|circuit|gar[AB]|gar\d+|gS)$/, trainPaths = P => Object.keys(P).filter(k => TRAIN_KEY.test(k));
  function withAnswers(spec, ans) { // réponses confirmées par l'utilisateur (fiche partielle) : ses clés l'emportent, polys, paths, tags et phys se complètent clé par clé
    const o = Object.assign({}, spec, ans || {});
    if (o.train_paths) delete o.train_paths; // recalculé ci-dessous
    for (const k of ['polys', 'paths', 'tags', 'phys']) if (spec[k] && ans && ans[k]) o[k] = Object.assign({}, spec[k], ans[k]);
    if (o.paths) for (const k of Object.keys(o.paths)) if (o.paths[k] === null) delete o.paths[k]; // réponse nulle = chemin retiré (choix d'une question de deduceQueues)
    if (o.paths) { const TP = trainPaths(o.paths); if (TP.length) o.train_paths = TP; }
    return o;
  }
  function needed(els, spec, max) { // compléments : tronçons de la fiche absents (way/<id>/full), multipolygones coupés par la zone (relation/<id>/full)
    const W = new Set(), urls = []; for (const e of els) if (e.type === 'way') W.add(String(e.id));
    const ids = (spec.track_ways || []).concat(Object.values(spec.paths || {}).flat(), Object.values(spec.polys || {}), spec.drop_ways || []).map(String);
    for (const m of [...new Set(ids)]) if (!W.has(m)) urls.push('/api/0.6/way/' + m + '/full.json');
    for (const e of els) if (e.type === 'relation' && e.tags && e.tags.type === 'multipolygon' &&
      (e.members || []).some(m => m.type === 'way' && !W.has(String(m.ref)))) urls.push('/api/0.6/relation/' + e.id + '/full.json');
    return urls.slice(0, max || 40);
  }
  Object.assign(I, { plan, needed, deduceQueues, profileFromEle, deduceSpec, origineOSM, siteRelations, TRAIN_KEY, withAnswers });
})(typeof module === 'object' && module.exports ? require('./socle.js') : (self.ImportOSMParts = self.ImportOSMParts || {}));
