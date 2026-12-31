'use strict';
/* Sections de GAME propres aux montagnes russes (éditeur ; docs/ARCHITECTURE.md D8, D9, D14) : site (surcharges de SITE, liste blanche) et board (profondeur des
   travées d'attente). Chargé par editor/schema.js (Node : serveur, tests) ou par editor/ed/ (navigateur) ; S = editor/schema.js. */
(function (inscrit) {
  inscrit(function (S) {
  // GAME.site (lot 3, D9) : surcharges partielles de SITE, liste blanche ; bornes ESTIMÉES (sûres pour le moteur, pas des mesures).
  const SK = { kind: ['wood', 'bob', 'inverted', 'steel'], restraint: ['lapbar', 'otsr', 'belt'], restraintPer: ['seat', 'row', 'group', 'car'], lift: ['chain', 'tyre'], look: ['classique', 'ailes', 'nez-ailes', 'coccinelle', 'bois'] }; // lift : chaîne ou roues de traction (GAME.site.lift.type)
  const SL = { len: [0.5, 6], n: [1, 30], seats: [1, 8], abreast: [1, 8], trainLen: 40, trains: [1, 8], wear: [0, 100], lane: [1, 8], roll: [0, 0.3], drag: [0, 0.01], vmin: [1, 6], name: 40,
    gauge: [0.5, 2], // track.gauge : écartement des rails d'une voie acier (m)
    w: [0.5, 3], pitch: [0.2, 3], rows: [1, 4], cols: [1, 4], group: [2, 8], liftV: [2, 12], // car.rows (rangées de places, liste 1 à 4) ; lift.v (vitesse du lift, m/s ; LIFT_VL de train.js)
    // car.w (largeur du wagon, m), car.pitch (m d'axe à axe, places l'une derrière l'autre) ; car.cols (places côte à côte par rangée, 1 = en ligne), car.group (rangées par lapbar, restraintPer 'group')
    lap: [30, 600], stopBack: [0, 15], maxRun: [1, 8], dropAfter: [0, 300], // tour (s), arrêt en gare avant la fin de gare (m), trains en ligne, cri après le haut du lift (m)
    zoneV: [1, 30], zoneHold: [0, 300], // zone de freinage : vitesse limite / de lancement (m/s), temps d'arrêt (s)
    drvV: [1, 12], drvA: [0.5, 5], // entraînement d'une zone ou de la gare (zones.<z>.drive, station.drive) : vitesse (m/s), accélération (m/s²) ; DRV_VL, DRV_AL de zones.js
    move: { v: [0.2, 10], vc: [0.1, 5], t: [0.5, 30] }, // manœuvre de l'appareil de voie : vitesse, vitesse de chariot (m/s), durée (s)
    rails: { d: [-40, 40], n: [1, 12] }, // positions des rails mobiles (osmrides#64) : distance du rail à l'axe du circuit (m), nombre de positions par rail (ESTIMÉES)
    plat: { load: [1.5, 30], exit: [0, 30], back: [0, 10], front: [0, 10] }, // profondeurs des quais (m) : embarquement, sortie, au-delà de l'arrière du dernier wagon, devant le premier
    txt: 40 }; // les bornes ci-dessus sont ESTIMÉES (sûres pour le moteur, pas des mesures)
  const SITE_KEYS = { kind: 'enum', car: ['len', 'n', 'seats', 'abreast', 'restraint', 'w', 'inline', 'pitch', 'rows', 'cols', 'restraintPer', 'group', 'look'], lift: ['type', 'v'], trains: 'list', track: ['spine', 'rail', 'support', 'gauge'], trough: ['lo', 'hi', 'edge', 'deck', 'rim', 'shine'], phys: ['roll', 'drag', 'vmin'],
    lap: 'num', stopBack: 'num', maxRun: 'int', holdBack: 'num', dropAfter: 'num', loadSide: 'enum2', preBrake: 'old', zones: 'zones', yard: ['move', 'devName', 'devLabel', 'rails', 'catwalks', 'equip'], catwalks: 'catwalks', movs: 'movs', plat: ['load', 'exit', 'back', 'front'], station: ['drive'] };
  const YARD_OLD = ['post', 'laneGap', 'retract', 'laneD']; // réglages chiffrés du pont de 0.6.0 : tolérés en lecture (ignorés par le moteur), plus écrits (osmrides#64)
  const RAIL_IDS = ['circuit', 'garage']; // rails mobiles : rail du circuit, rail du chariot ou tronçon en S (engine/voies/garage.js)
  const YCATW = ['none', 'left', 'right', 'both']; // passerelle de service d'un rail mobile (yard.catwalks[<id de rail>]) : côté par rapport au sens de marche du rail (absent = aucune)
  const RAILS_CW = 40; // passerelles de rail au plus (ESTIMÉ)
  const CATW_SIDE = ['auto', 'none', 'left', 'right', 'both', 1, -1]; // passerelle de service par zone : côté (absent = aucune, 'auto' = côté le plus dégagé)
  const ESC = ['ladder', 'straight', 'spiral'], ESC_N = 8; // escaliers de service d'une passerelle (escaliers.js) : types ; nombre au plus par passerelle (ESTIMÉ)
  const escErr = (L, p, E) => { if (!Array.isArray(L) || L.length > ESC_N) return E.push(p + ' : liste de ' + ESC_N + ' escaliers au plus attendue');
    L.forEach((o, i) => { const q = p + '[' + i + ']';
      if (!o || typeof o !== 'object' || Array.isArray(o) || Object.keys(o).some(k => !['s', 'type', 'side'].includes(k))) return E.push(q + ' : objet {s, type, side} attendu');
      if (!S.num(o.s, 0, 1e4)) E.push(q + '.s : abscisse en m attendue');
      if (!ESC.includes(o.type)) E.push(q + '.type : ' + ESC.join(', ') + ' attendu');
      if ('side' in o && o.side !== 'left' && o.side !== 'right') E.push(q + '.side : left ou right attendu'); }); };
  const escNorm = L => L.map(o => Object.assign({ s: S.r2(o.s), type: o.type }, 'side' in o ? { side: o.side } : {}));
  const parZone = (o, f) => Object.fromEntries(Object.keys(o).sort((a, b) => (a === 'Lift' ? -1 : b === 'Lift' ? 1 : +a.slice(1) - +b.slice(1))).map(id => [id, f(o[id])])); // Lift, B1, B2…
  const ZKEYS = ['trim', 'launch', 'hold', 'stop', 'drive']; // par zone de freinage B<k> (toutes identiques, #57 point 4) : vitesse limite (trim.v), vitesse de lancement, temps d'arrêt, arrêt obligatoire, moteurs (engine/montagnes-russes/zones.js)
  const DRV = ['none', 'tyre', 'chain']; // entraînement : aucun (frein seul), roues de traction, chaîne (engine/montagnes-russes/zones.js drvCfg)
  // drive : oui / non (comportement d'avant), 'none' | 'tyre' | 'chain', ou {type, v, a} (vitesse m/s, accélération m/s²) ; rend le message d'erreur, '' si valide
  const drvErr = d => { if (typeof d === 'boolean' || DRV.includes(d)) return ''; if (!d || typeof d !== 'object' || Array.isArray(d)) return 'oui, non, ' + DRV.join(' | ') + ' ou {type, v, a} attendu';
    for (const f of Object.keys(d)) if (!['type', 'v', 'a'].includes(f)) return 'clé ' + f + ' refusée (type, v, a)';
    if (!DRV.includes(d.type)) return 'type : ' + DRV.join(' | ') + ' attendu';
    if ('v' in d && !S.num(d.v, SL.drvV[0], SL.drvV[1])) return 'v : vitesse de ' + SL.drvV[0] + ' à ' + SL.drvV[1] + ' m/s';
    if ('a' in d && !S.num(d.a, SL.drvA[0], SL.drvA[1])) return 'a : accélération de ' + SL.drvA[0] + ' à ' + SL.drvA[1] + ' m/s²'; return ''; };
  const drvNorm = d => d && typeof d === 'object' ? Object.assign({ type: d.type }, 'v' in d ? { v: S.r2(d.v) } : {}, 'a' in d ? { a: S.r2(d.a) } : {}) : d;
  const DEPTH = [0.5, 6]; // profondeur des travées d'attente (m, issue #27), bornes ESTIMÉES (le moteur garde au moins un rang)
  // GAME.site : liste blanche stricte, clé par clé (toute clé hors liste est refusée). Une clé absente = valeur d'origine de SITE.
  const txt = v => typeof v === 'string' && v.trim() && v.length <= SL.txt && !/[\u0000-\u001f<>"\\]/.test(v);
  // GAME.site.yard.rails (osmrides#64, ancien format par rail, lu) : {circuit|garage: {pos: [{name, d}, …]} | {lock: 'garage'|'circuit'}} ; d = distance (m) du rail à l'axe du circuit, vers le garage
  // Format à groupes (osmrides#69, écrit par l'éditeur) : {groups: [{rails: ['circuit', 'garage'], pos: [{name, d: {circuit, garage}}, …]}, …]} ; un groupe = 1 rail
  // indépendant ou N rails verrouillés ensemble (déplacés d'un bloc : l'écart entre deux rails est le même à chaque position) ; un rail dans un seul groupe ; nom de rail
  // libre (RAIL_ID) : les appareils du moteur n'ont aujourd'hui que 'circuit' et 'garage', un autre nom est gardé mais sans effet. L'ancien format par rail reste lu.
  const RAIL_ID = /^[a-z][a-z0-9-]{0,23}$/, GROUPS_MAX = 8; // ESTIMÉ
  function validateGroups(G, p, E) {
    if (!Array.isArray(G) || !G.length || G.length > GROUPS_MAX) { E.push(p + ' : de 1 à ' + GROUPS_MAX + ' groupes de rails'); return; }
    const used = new Set();
    G.forEach((g, k) => { const q = p + '[' + k + ']';
      if (!g || typeof g !== 'object' || Array.isArray(g)) { E.push(q + ' : objet {rails, pos} attendu'); return; }
      for (const f of Object.keys(g)) if (f !== 'rails' && f !== 'pos') E.push(q + '.' + f + ' : clé refusée (rails, pos)');
      const ids = g.rails;
      if (!Array.isArray(ids) || !ids.length || ids.length > GROUPS_MAX || ids.some(id => typeof id !== 'string' || !RAIL_ID.test(id)) || new Set(ids).size !== ids.length) { E.push(q + '.rails : liste de rails distincts (' + RAIL_IDS.join(', ') + '…)'); return; }
      if (ids.some(id => used.has(id))) { E.push(q + '.rails : un rail ne peut appartenir qu\'à un groupe'); return; } ids.forEach(id => used.add(id));
      const P = g.pos;
      if (!Array.isArray(P) || P.length < SL.rails.n[0] || P.length > SL.rails.n[1]) { E.push(q + '.pos : de ' + SL.rails.n[0] + ' à ' + SL.rails.n[1] + ' positions'); return; }
      const seen = new Set(); let gap = null;
      P.forEach((o, i) => { const w = q + '.pos[' + i + ']';
        if (!o || typeof o !== 'object' || Array.isArray(o)) { E.push(w + ' : objet {name, d} attendu'); return; }
        for (const f of Object.keys(o)) if (f !== 'name' && f !== 'd') E.push(w + '.' + f + ' : clé refusée (name, d)');
        if (!txt(o.name)) E.push(w + '.name : texte de 1 à ' + SL.txt + ' caractères (sans < > " \\)'); else if (seen.has(o.name)) E.push(w + '.name : nom déjà pris'); else seen.add(o.name);
        const d = o.d; if (!d || typeof d !== 'object' || Array.isArray(d) || Object.keys(d).length !== ids.length || ids.some(id => !S.num(d[id], SL.rails.d[0], SL.rails.d[1]))) { E.push(w + '.d : distance de ' + SL.rails.d[0] + ' à ' + SL.rails.d[1] + ' m pour chaque rail du groupe (' + ids.join(', ') + ')'); return; }
        const e = ids.map(id => d[id] - d[ids[0]]); if (gap === null) gap = e; else if (e.some((x, j) => Math.abs(x - gap[j]) > .05)) E.push(w + '.d : les rails d\'un groupe bougent d\'un bloc (même écart à chaque position)'); });
    });
  }
  function validateRails(R, p, E) {
    if (!R || typeof R !== 'object' || Array.isArray(R)) { E.push(p + ' : objet {groups} ou {circuit, garage} attendu'); return; }
    if ('groups' in R) { for (const f of Object.keys(R)) if (f !== 'groups') E.push(p + '.' + f + ' : clé refusée avec groups'); validateGroups(R.groups, p + '.groups', E); return; }
    for (const id of Object.keys(R)) {
      const q = p + '.' + id, r = R[id];
      if (!RAIL_IDS.includes(id)) { E.push(q + ' : rail inconnu (' + RAIL_IDS.join(' | ') + ')'); continue; }
      if (!r || typeof r !== 'object' || Array.isArray(r)) { E.push(q + ' : objet {pos} ou {lock} attendu'); continue; }
      for (const f of Object.keys(r)) if (f !== 'pos' && f !== 'lock') E.push(q + '.' + f + ' : clé refusée (pos, lock)');
      if (('pos' in r) === ('lock' in r)) { E.push(q + ' : soit pos (positions), soit lock (verrouillé avec l\'autre rail)'); continue; }
      if ('lock' in r) { if (!RAIL_IDS.includes(r.lock) || r.lock === id) E.push(q + '.lock : ' + RAIL_IDS.filter(x => x !== id).join(' | ') + ' attendu');
        else if (R[r.lock] && R[r.lock].lock) E.push(q + '.lock : les deux rails ne peuvent pas être verrouillés l\'un sur l\'autre'); continue; }
      const P = r.pos;
      if (!Array.isArray(P) || P.length < SL.rails.n[0] || P.length > SL.rails.n[1]) { E.push(q + '.pos : de ' + SL.rails.n[0] + ' à ' + SL.rails.n[1] + ' positions'); continue; }
      const seen = new Set();
      P.forEach((o, i) => { const w = q + '.pos[' + i + ']';
        if (!o || typeof o !== 'object' || Array.isArray(o)) { E.push(w + ' : objet {name, d} attendu'); return; }
        for (const f of Object.keys(o)) if (f !== 'name' && f !== 'd') E.push(w + '.' + f + ' : clé refusée (name, d)');
        if (!txt(o.name)) E.push(w + '.name : texte de 1 à ' + SL.txt + ' caractères (sans < > " \\)'); else if (seen.has(o.name)) E.push(w + '.name : nom déjà pris'); else seen.add(o.name);
        if (!S.num(o.d, SL.rails.d[0], SL.rails.d[1])) E.push(w + '.d : distance de ' + SL.rails.d[0] + ' à ' + SL.rails.d[1] + ' m'); });
    }
  }
  function validateSite(T, E, W, ctx) {
    const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
    const sub = (key, keys, chk) => { // sous-objet à clés listées
      const v = T[key]; if (!(key in T)) return;
      if (!v || typeof v !== 'object' || Array.isArray(v)) { E.push('site.' + key + ' : objet attendu'); return; }
      for (const f of Object.keys(v)) if (!keys.includes(f)) E.push('site.' + key + '.' + f + ' : clé refusée'); else chk(f, v[f], 'site.' + key + '.' + f);
    };
    if ('kind' in T && !SK.kind.includes(T.kind)) E.push('site.kind : ' + SK.kind.join(' | ') + ' attendu');
    else if ('kind' in T) W.push('site.kind : changer le sous-type change le rendu, les sécurités par défaut et les supports ; la voie, la gare et le garage ne sont pas refaits (ESTIMÉ : à vérifier dans le jeu)');
    sub('car', SITE_KEYS.car, (f, v, p) => {
      if (f === 'len') { if (!S.num(v, SL.len[0], SL.len[1])) E.push(p + ' : longueur de ' + SL.len[0] + ' à ' + SL.len[1] + ' m'); }
      else if (f === 'restraint' || f === 'restraintPer' || f === 'look') { if (!SK[f].includes(v)) E.push(p + ' : ' + SK[f].join(' | ') + ' attendu'); }
      else if (f === 'w' || f === 'pitch') { if (!S.num(v, SL[f][0], SL[f][1])) E.push(p + ' : de ' + SL[f][0] + ' à ' + SL[f][1] + ' m'); }
      else if (f === 'inline') { if (typeof v !== 'boolean') E.push(p + ' : oui ou non'); }
      else if (!isInt(v, SL[f][0], SL[f][1])) E.push(p + ' : entier de ' + SL[f][0] + ' à ' + SL[f][1]);
    });
    sub('lift', SITE_KEYS.lift, (f, v, p) => { // lift (propriétaire 10/12) : type chaîne / roues de traction, vitesse (m/s) ; absent = chaîne à 5,5 m/s
      if (f === 'type') { if (!SK.lift.includes(v)) E.push(p + ' : ' + SK.lift.join(' | ') + ' attendu'); }
      else if (!S.num(v, SL.liftV[0], SL.liftV[1])) E.push(p + ' : vitesse de ' + SL.liftV[0] + ' à ' + SL.liftV[1] + ' m/s'); });
    if (T.car && typeof T.car === 'object' && Number.isInteger(T.car.rows) && Number.isInteger(T.car.seats) && T.car.rows > T.car.seats) E.push('site.car.rows : pas plus de rangées que de places par wagon');
    if (T.car && typeof T.car === 'object' && S.num(T.car.len, 0, 1e3) && isInt(T.car.n, 1, 1e3) && T.car.len * T.car.n > SL.trainLen) E.push('site.car : train trop long (len x n = ' + Math.round(T.car.len * T.car.n * 10) / 10 + ' m, ' + SL.trainLen + ' m au plus)');
    if ('trains' in T) {
      const A = T.trains;
      const tm = Number.isInteger(ctx.trainMax) && ctx.trainMax >= SL.trains[0] ? Math.min(SL.trains[1], ctx.trainMax) : SL.trains[1];
      if (!Array.isArray(A) || A.length < SL.trains[0] || A.length > tm) E.push('site.trains : de ' + SL.trains[0] + ' à ' + tm + ' trains' + (tm < SL.trains[1] ? ' (un par place où un train peut attendre : gare, voies de garage, zones de freinage)' : ''));
      else A.forEach((c, i) => {
        const p = 'site.trains[' + i + ']';
        if (!c || typeof c !== 'object' || Array.isArray(c)) { E.push(p + ' : objet attendu'); return; }
        for (const f of Object.keys(c)) if (!['name', 'col', 'col2', 'wear', 'lane'].includes(f)) E.push(p + '.' + f + ' : clé refusée');
        if (typeof c.name !== 'string' || !c.name.trim() || c.name.length > SL.name || /[\u0000-\u001f<>"\\]/.test(c.name)) E.push(p + '.name : texte de 1 à ' + SL.name + ' caractères (sans < > " \\)');
        for (const f of ['col', 'col2']) if (typeof c[f] !== 'string' || !S.HEX.test(c[f])) E.push(p + '.' + f + ' : couleur #rrggbb');
        if (!S.num(c.wear, SL.wear[0], SL.wear[1])) E.push(p + '.wear : usure de ' + SL.wear[0] + ' à ' + SL.wear[1]);
        if ('lane' in c && !isInt(c.lane, SL.lane[0], SL.lane[1])) E.push(p + '.lane : voie de garage de ' + SL.lane[0] + ' à ' + SL.lane[1]);
      });
    }
    sub('track', SITE_KEYS.track, (f, v, p) => { if (f === 'gauge') { if (!S.num(v, SL.gauge[0], SL.gauge[1])) E.push(p + ' : écartement de ' + SL.gauge[0] + ' à ' + SL.gauge[1] + ' m'); } else if (typeof v !== 'string' || !S.HEX.test(v)) E.push(p + ' : couleur #rrggbb'); });
    sub('trough', SITE_KEYS.trough, (f, v, p) => {
      if (f === 'lo' || f === 'hi') { if (!Array.isArray(v) || v.length !== 3 || !v.every(c => isInt(c, 0, 255))) E.push(p + ' : [r, g, b] entiers de 0 à 255'); }
      else if (f === 'shine') { if (typeof v !== 'string' || !S.RGBA.test(v)) E.push(p + ' : rgba(r,g,b,a) attendu'); }
      else if (typeof v !== 'string' || !S.HEX.test(v)) E.push(p + ' : couleur #rrggbb');
    });
    sub('phys', SITE_KEYS.phys, (f, v, p) => { if (!S.num(v, SL[f][0], SL[f][1])) E.push(p + ' : de ' + SL[f][0] + ' à ' + SL[f][1]); });
    if ('stopBack' in T && !S.num(T.stopBack, SL.stopBack[0], SL.stopBack[1])) E.push('site.stopBack : de ' + SL.stopBack[0] + ' à ' + SL.stopBack[1] + ' m'); // lap, dropAfter, holdBack, preBrake : tolérés en lecture (anciens GAME.site), ignorés, plus écrits
    if ('maxRun' in T && !isInt(T.maxRun, SL.maxRun[0], SL.maxRun[1])) E.push('site.maxRun : entier de ' + SL.maxRun[0] + ' à ' + SL.maxRun[1] + ' trains en ligne');
    if ('loadSide' in T && T.loadSide !== 1 && T.loadSide !== -1) E.push('site.loadSide : 1 ou -1');
    sub('station', SITE_KEYS.station, (f, v, p) => { const e = drvErr(v); if (e) E.push(p + ' : ' + e); }); // entraînement de la gare (absent = comportement d'avant)
    sub('plat', SITE_KEYS.plat, (f, v, p) => { if (!S.num(v, SL.plat[f][0], SL.plat[f][1])) E.push(p + ' : profondeur de ' + SL.plat[f][0] + ' à ' + SL.plat[f][1] + ' m'); });
    if (T.yard && typeof T.yard === 'object' && !Array.isArray(T.yard) && YARD_OLD.some(f => f in T.yard)) W.push('site.yard : ' + YARD_OLD.filter(f => f in T.yard).join(', ') + ' (réglages chiffrés de 0.6.0) ignorés : les positions des rails se règlent sur la carte (rails)');
    if ('movs' in T) { // rails mobiles du circuit (engine/voies/rails-mobiles.js) : {<id du way moving, w123>: {pos: [{name, d}], cw, start}} (start : nom de la position de départ)
      const M = T.movs;
      if (!M || typeof M !== 'object' || Array.isArray(M)) E.push('site.movs : objet {w<id>: {pos, cw}} attendu');
      else for (const id of Object.keys(M)) { const p = 'site.movs.' + id, R = M[id];
        if (!/^(w\d{1,12}|tr)$/.test(id)) { E.push(p + ' : identifiant de way OSM w<nombre> attendu'); continue; }
        if (!R || typeof R !== 'object' || Array.isArray(R)) { E.push(p + ' : objet {pos, cw} attendu'); continue; }
        for (const f of Object.keys(R)) if (!['pos', 'cw', 'start'].includes(f)) E.push(p + '.' + f + ' : clé refusée (pos, cw, start)');
        if ('start' in R && (!txt(R.start) || (Array.isArray(R.pos) && !R.pos.some(q => q && q.name === R.start)))) E.push(p + '.start : nom d\'une des positions attendu (position de départ)');
        if ('cw' in R && !YCATW.includes(R.cw)) E.push(p + '.cw : none, left, right ou both attendu');
        if ('pos' in R) { if (!Array.isArray(R.pos) || R.pos.length < 1 || R.pos.length > SL.rails.n[1]) E.push(p + '.pos : de 1 à ' + SL.rails.n[1] + ' positions');
          else R.pos.forEach((q, i) => { if (!q || typeof q !== 'object' || !txt(q.name) || !S.num(q.d, SL.rails.d[0], SL.rails.d[1])) E.push(p + '.pos[' + i + '] : {name, d} attendu (d de ' + SL.rails.d[0] + ' à ' + SL.rails.d[1] + ' m)'); }); } }
    }
    sub('yard', SITE_KEYS.yard.concat(YARD_OLD), (f, v, p) => { // appareil de voie : vitesses, durée, noms, positions des rails mobiles (le reste décrit la voie)
      if (YARD_OLD.includes(f)) return; // toléré, ignoré
      if (f === 'move') {
        if (!v || typeof v !== 'object' || Array.isArray(v)) { E.push(p + ' : objet {v, vc, t} attendu'); return; }
        for (const m of Object.keys(v)) if (!SL.move[m]) E.push(p + '.' + m + ' : clé refusée'); else if (!S.num(v[m], SL.move[m][0], SL.move[m][1])) E.push(p + '.' + m + ' : de ' + SL.move[m][0] + ' à ' + SL.move[m][1]);
      } else if (f === 'catwalks') {
        if (!v || typeof v !== 'object' || Array.isArray(v)) { E.push(p + ' : objet {circuit, garage} attendu'); return; }
        for (const id of Object.keys(v)) if (!RAIL_IDS.includes(id)) E.push(p + '.' + id + ' : rail refusé (circuit, garage)'); else if (!YCATW.includes(v[id])) E.push(p + '.' + id + ' : none, left, right ou both attendu');
      } else if (f === 'equip') { // mâchoires et roues dessinées sur un rail mobile du garage
        if (!v || typeof v !== 'object' || Array.isArray(v)) { E.push(p + ' : objet {circuit, garage} attendu'); return; }
        for (const id of Object.keys(v)) if (!RAIL_IDS.includes(id)) E.push(p + '.' + id + ' : rail refusé (circuit, garage)'); else if (typeof v[id] !== 'boolean') E.push(p + '.' + id + ' : oui ou non');
      } else if (f === 'rails') validateRails(v, p, E);
      else if (!txt(v)) E.push(p + ' : texte de 1 à ' + SL.txt + ' caractères (sans < > " \\)');
    });
    if ('catwalks' in T) { // passerelles de service (engine/montagnes-russes/dessin.js, CATW) : seulement le côté par zone (Lift, B1…Bn)
      const C = T.catwalks;
      if (!C || typeof C !== 'object' || Array.isArray(C)) E.push('site.catwalks : objet {side:{…}} attendu');
      else {
        for (const k of Object.keys(C)) if (!['side', 'rails', 'stairs'].includes(k)) E.push('site.catwalks.' + k + ' : clé refusée (seuls side, rails et stairs sont réglables ici)');
        if ('rails' in C) { // passerelles posées sur un rail quelconque : [{s:[début, fin], side}], abscisses d'origine en m
          if (!Array.isArray(C.rails) || C.rails.length > RAILS_CW) E.push('site.catwalks.rails : liste de ' + RAILS_CW + ' passerelles au plus attendue');
          else C.rails.forEach((o, i) => { const p = 'site.catwalks.rails[' + i + ']';
            if (!o || typeof o !== 'object' || Array.isArray(o) || Object.keys(o).some(k => !['s', 'side', 'stairs'].includes(k))) E.push(p + ' : objet {s:[début, fin], side, stairs} attendu');
            else { if (!Array.isArray(o.s) || o.s.length !== 2 || !o.s.every(v => S.num(v, 0, 1e4)) || o.s[0] === o.s[1]) E.push(p + '.s : [début, fin] en m attendu'); if (!['auto', 'left', 'right', 'both'].includes(o.side)) E.push(p + '.side : auto, left, right ou both attendu');
              if ('stairs' in o) escErr(o.stairs, p + '.stairs', E); } }); }
        if ('stairs' in C) { // escaliers des passerelles du lift et des zones de freinage
          const D = C.stairs;
          if (!D || typeof D !== 'object' || Array.isArray(D)) E.push('site.catwalks.stairs : objet {Lift, B1…} attendu');
          else for (const id of Object.keys(D)) { const p = 'site.catwalks.stairs.' + id, m = /^B([1-9]\d?)$/.exec(id);
            if (id !== 'Lift' && !m) { E.push(p + ' : seuls Lift et les zones de freinage B1, B2… sont réglables ici'); continue; }
            if (m && Number.isInteger(ctx.blocs) && +m[1] > ctx.blocs) E.push(p + ' : cette attraction n\'a que les zones de freinage B1 à B' + ctx.blocs);
            escErr(D[id], p, E); } }
        if ('side' in C) {
          const D = C.side;
          if (!D || typeof D !== 'object' || Array.isArray(D)) E.push('site.catwalks.side : objet {Lift, B1…} attendu');
          else for (const id of Object.keys(D)) {
            const p = 'site.catwalks.side.' + id, m = /^B([1-9]\d?)$/.exec(id);
            if (id !== 'Lift' && !m) { E.push(p + ' : seuls Lift et les zones de freinage B1, B2… sont réglables ici'); continue; }
            if (m && Number.isInteger(ctx.blocs) && +m[1] > ctx.blocs) E.push(p + ' : cette attraction n\'a que les zones de freinage B1 à B' + ctx.blocs);
            if (!CATW_SIDE.includes(D[id])) E.push(p + ' : auto, none, left, right, both attendu (1 = droite, -1 = gauche)');
          }
        }
      }
    }
    if ('zones' in T) { // zones de freinage B1…Bn (ctx.blocs = toutes, ctx.blk = celles suivies d'un canton) : vitesse limite, vitesse de lancement, temps d'arrêt, arrêt obligatoire, moteurs
      const Z = T.zones;
      if (!Z || typeof Z !== 'object' || Array.isArray(Z)) E.push('site.zones : objet {B<k>:{…}} attendu');
      else for (const id of Object.keys(Z)) {
        const p = 'site.zones.' + id, z = Z[id], m = /^B([1-9]\d?)$/.exec(id);
        if (!m) { E.push(p + ' : seules les zones de freinage B1, B2… sont réglables ici'); continue; }
        if (Number.isInteger(ctx.blocs) && +m[1] > ctx.blocs) E.push(p + ' : cette attraction n\'a que les zones de freinage B1 à B' + ctx.blocs);
        if (!z || typeof z !== 'object' || Array.isArray(z)) { E.push(p + ' : objet attendu'); continue; }
        for (const f of Object.keys(z)) {
          if (!ZKEYS.includes(f)) E.push(p + '.' + f + ' : clé refusée (autorisées : ' + ZKEYS.join(', ') + ')');
          else if (f === 'trim') {
            if (!z.trim || typeof z.trim !== 'object' || Array.isArray(z.trim) || Object.keys(z.trim).some(q => q !== 'v')) E.push(p + '.trim : objet {v} attendu');
            else if (!S.num(z.trim.v, SL.zoneV[0], SL.zoneV[1])) E.push(p + '.trim.v : vitesse limite de ' + SL.zoneV[0] + ' à ' + SL.zoneV[1] + ' m/s');
          } else if (f === 'launch') { if (!S.num(z.launch, SL.zoneV[0], SL.zoneV[1])) E.push(p + '.launch : vitesse de lancement de ' + SL.zoneV[0] + ' à ' + SL.zoneV[1] + ' m/s'); }
          else if (f === 'hold') { if (!S.num(z.hold, SL.zoneHold[0], SL.zoneHold[1])) E.push(p + '.hold : temps d\'arrêt de ' + SL.zoneHold[0] + ' à ' + SL.zoneHold[1] + ' s'); }
          else if (f === 'drive') { const e = drvErr(z.drive); if (e) E.push(p + '.drive : ' + e); }
          else if (typeof z[f] !== 'boolean') E.push(p + '.' + f + ' : oui ou non');
        }
        const stop0 = Number.isInteger(ctx.blk) && +m[1] > ctx.blk; // zone sans canton propre (dernière avant la gare ou le pont) : arrêt obligatoire par défaut (moteur, ZRG)
        if ('hold' in z && (z.stop === false || (z.stop !== true && !stop0))) W.push(p + '.hold : le temps d\'arrêt ne s\'applique qu\'avec l\'arrêt obligatoire (stop)');
        if (S.num(z.launch, 0, 1e3) && z.trim && S.num(z.trim.v, 0, 1e3) && z.launch > z.trim.v) W.push(p + ' : la vitesse de lancement est ramenée à la vitesse limite');
      }
    }
  }

  S.sitePart({ keys: Object.keys(SITE_KEYS), validate: (T, E, W, ctx) => validateSite(T, E, W, ctx),
      normalize(t, out) {
        const o = out;
        for (const key of Object.keys(SITE_KEYS)) {
          if (!(key in t)) continue;
          const v = t[key];
          if (key === 'kind') o.kind = v;
          else if (['lap', 'dropAfter', 'holdBack', 'preBrake'].includes(key)) continue; // tolérés en lecture seulement
          else if (key === 'stopBack') o[key] = S.r2(v);
          else if (key === 'maxRun' || key === 'loadSide') o[key] = v;
          else if (key === 'trains') o.trains = v.map(c => { const q = { name: c.name, col: String(c.col).toLowerCase(), col2: String(c.col2).toLowerCase(), wear: S.r2(c.wear) }; if (c.lane != null) q.lane = c.lane; return q; });
          else if (key === 'trough') { const q = {}; for (const f of SITE_KEYS.trough) if (f in v) q[f] = Array.isArray(v[f]) ? v[f].map(Math.round) : /^#/.test(v[f]) ? v[f].toLowerCase() : v[f]; o.trough = q; }
          else if (key === 'catwalks') { const cw = {}; if (v.rails && v.rails.length) cw.rails = v.rails.map(q => Object.assign({ s: q.s.map(S.r2), side: q.side }, q.stairs && q.stairs.length ? { stairs: escNorm(q.stairs) } : {}));
            if (v.side && Object.keys(v.side).length) cw.side = parZone(v.side, x => x); if (v.stairs && Object.keys(v.stairs).length) cw.stairs = parZone(v.stairs, escNorm); if (Object.keys(cw).length) o.catwalks = cw; }
          else if (key === 'zones') { const q = {}; for (const id of Object.keys(v).sort((a, b) => +a.slice(1) - +b.slice(1))) { const z = {}; for (const f of ZKEYS) if (f in v[id]) z[f] = f === 'trim' ? { v: S.r2(v[id].trim.v) } : f === 'drive' ? drvNorm(v[id].drive) : typeof v[id][f] === 'number' ? S.r2(v[id][f]) : v[id][f]; q[id] = z; } o.zones = q; }
          else if (key === 'station') { if ('drive' in v) o.station = { drive: drvNorm(v.drive) }; }
          else if (key === 'movs') { const q = {}; for (const id of Object.keys(v).sort()) { const R = v[id], r = {}; if (R.pos) r.pos = R.pos.map(x => ({ name: x.name, d: S.r2(x.d) })); if ('cw' in R) r.cw = R.cw; if ('start' in R) r.start = R.start; if (Object.keys(r).length) q[id] = r; } if (Object.keys(q).length) o.movs = q; }
          else if (key === 'yard') { const q = {}; for (const f of SITE_KEYS.yard) if (f in v) q[f] = f === 'catwalks' || f === 'equip' ? Object.fromEntries(RAIL_IDS.filter(id => id in v[f]).map(id => [id, v[f][id]])) : f === 'move' ? Object.fromEntries(['v', 'vc', 't'].filter(m => m in v.move).map(m => [m, S.r2(v.move[m])]))
              : f === 'rails' && v.rails.groups ? { groups: v.rails.groups.map(g => ({ rails: g.rails.slice(), pos: g.pos.map(o => ({ name: o.name, d: Object.fromEntries(g.rails.map(id => [id, S.r2(o.d[id])])) })) })) }
              : f === 'rails' ? Object.fromEntries(RAIL_IDS.filter(id => id in v.rails).map(id => [id, 'lock' in v.rails[id] ? { lock: v.rails[id].lock } : { pos: v.rails[id].pos.map(o => ({ name: o.name, d: S.r2(o.d) })) }])) : v[f];
            if (Object.keys(q).length) o.yard = q; } // post, laneGap, retract, laneD (0.6.0) : plus écrits
          else { const q = {}; for (const f of SITE_KEYS[key]) if (f in v) q[f] = typeof v[f] === 'number' ? (key === 'phys' ? Math.round(v[f] * 1e5) / 1e5 : S.r2(v[f])) : /^#/.test(v[f]) ? v[f].toLowerCase() : v[f]; o[key] = q; }
        }
      },
  });
  S.section({ cle: 'board', // quai d'embarquement (issue #27) : profondeur des travées d'attente derrière les portillons, en m depuis la ligne des portillons
      normalize: b => ({ depth: S.r2(b.depth) }),
      validate(B, E, W, ctx) { // quai d'embarquement (issue #27) : profondeur des travées d'attente derrière les portillons, en m depuis la ligne des portillons
      if (!B || typeof B !== 'object' || Array.isArray(B)) E.push('board : objet {depth} attendu');
      else {
        for (const k of Object.keys(B)) if (k !== 'depth') E.push('board : clé inconnue ' + k);
        const mx = ctx && typeof ctx.depthMax === 'number' ? Math.min(DEPTH[1], ctx.depthMax) : DEPTH[1]; // borne haute selon le quai (moteur : DEPTH_MAX, quai.js)
        if (!S.num(B.depth, DEPTH[0], mx)) E.push('board.depth : profondeur des travées de ' + DEPTH[0] + ' à ' + mx + ' m' + (mx < DEPTH[1] ? ' (quai court : au-delà, le couloir d\'attente ne recule plus derrière les travées)' : ''));
      }
    }
  });
  // Palette sobre des trains (section « Trains » de l'éditeur : choix dans la liste, pas de saisie) ; contient les teintes déjà utilisées par les attractions. Teintes sourdes, ESTIMÉES.
  const TPAL = [['Noir', '#2a2a2c'], ['Anthracite', '#3a3a3e'], ['Gris', '#7a7f87'], ['Gris clair', '#cfd3da'], ['Blanc cassé', '#d9dde2'], ['Crème', '#cfc6ac'], ['Rouge sourd', '#9a2d28'], ['Bordeaux', '#6e2a30'],
    ['Orange sourd', '#b9672a'], ['Jaune sourd', '#d8a92a'], ['Sable', '#f2c14e'], ['Vert mousse', '#3f6b47'], ['Vert sapin', '#2d4f3c'], ['Turquoise', '#1c8a94'], ['Bleu sarcelle', '#17727c'],
    ['Bleu sourd', '#2c4f8c'], ['Bleu nuit', '#1f2f4d'], ['Violet sourd', '#5a3f6b'], ['Brun', '#6b4a32']];
  Object.assign(S, { SK, SL, SITE_KEYS, ZKEYS, RAIL_IDS, TPAL, ESC_N }); S.LIM.depth = DEPTH; // panneaux de l'éditeur (engine/montagnes-russes/editeur.js)
  });
})(typeof module !== 'undefined' && module.exports ? f => { module.exports = f; } : f => f(window.T2ZSchema));
