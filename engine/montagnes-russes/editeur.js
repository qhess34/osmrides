'use strict';
/* Sections de l'éditeur propres aux montagnes russes (docs/ARCHITECTURE.md D8, D9, D14) : « Attraction » (GAME.site : sous-type, wagons, trains, couleurs de la voie,
   physique) et profondeur des travées d'attente (GAME.board.depth : poignée sur la carte, champ dans la section « Zone d'attente du quai »).
   Chargé par editor/editor.js (GET /api/couches) ; X = outils de l'éditeur (cadre du jeu, brouillon, panneau, rechargement, sélection). */
(function () {
  let X = null; const S = window.T2ZSchema, $ = id => document.getElementById(id), E = s => X.E(s), GM = () => X.GM(), esc = s => X.esc(s), draft = () => X.draft(), panel = () => X.panel(), reloadPreview = () => X.reloadPreview();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R2 = v => Math.round(v * 100) / 100;
  // profondeur des travées d'attente (issue #27) : GAME.board={depth} ; boardDepth() du moteur donne la valeur, le calcul, les bornes et le repère de la poignée
  // (ligne des portillons du portillon du milieu, direction vers l'arrière du quai)
  const dep = () => E('boardDepth()'), depthEd = () => !!(GM().board && GM().board.depth != null);
  const depthH = D => [D.u.o[0] + D.u.r[0] * D.depth, D.u.o[1] + D.u.r[1] * D.depth];
  function setDepth(v) { const D = dep(); GM().board = { depth: R2(clamp(v, D.min, D.max)) }; E('reBoard()'); }
  function revertDepth() { delete GM().board; E('reBoard()'); panel(); }
  const depthTxt = D => `${D.rows} rang(s) par travée ; ${D.game ? 'réglée' : 'calcul auto'} (calcul : ${D.calc.toFixed(2).replace('.', ',')} m ; de ${D.min.toFixed(2).replace('.', ',')} à ${D.max} m).`;
  // ── paramètres de l'attraction (lot 3, D9) : GAME.site = surcharges partielles de SITE (liste blanche, engine/montagnes-russes/schema.js) ──
  const SB = () => E('SITE_BASE'), SKIND = () => E('SITE.kind');
  // nombre de trains au plus (issue #32) : places d'attente du moteur (TRAIN_MAX, engine/montagnes-russes/etat.js : gare, voies de garage, zones de freinage), 8 au plus (editor/schema.js)
  const tMax = () => { let m = S.SL.trains[1]; try { m = Math.min(m, E('TRAIN_MAX')); } catch (e) { } return m; };
  function tPlaces() { let t = ''; try { const g = E('LANES.reduce((n,l)=>n+l.cap,0)'), z = E('TRAIN_SPOTS.map(p=>zName(p.z))'); t = `Au plus ${tMax()} trains : un par place où un train peut attendre (1 en gare, ${g} au garage${z.length ? ', ' + z.length + ' sur les zones de freinage : ' + z.join(', ') : ''}${E('TRAIN_MAX') > S.SL.trains[1] ? ' ; ' + S.SL.trains[1] + ' au plus dans l\'éditeur' : ''}). Les trains au-delà du garage partent arrêtés sur ces zones.`; } catch (e) { } return esc(t); }
  // aides communes de l'éditeur (editor/editor.js) : GAME.site modifié, valeur égale à l'origine = surcharge retirée, objets vides retirés, aperçu rechargé
  const pth = (o, p) => X.pth(o, p), same = (a, b) => X.same(a, b), siteChange = fn => X.siteChange(fn), setSite = (p, v) => X.setSite(p, v), delSite = (s, p) => X.delSite(s, p), prune = M => X.prune(M);
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgbHex = a => '#' + a.map(c => ('0' + clamp(Math.round(c), 0, 255).toString(16)).slice(-2)).join('');
  const SF = { // champs : chemin, libellé, type, défaut si SITE n'en donne pas (ESTIMÉ = valeur du moteur)
    car: [{ p: ['car', 'len'], l: 'Longueur d\'un wagon (m)', t: 'num', st: .05, d: null }, { p: ['car', 'n'], l: 'Wagons par train', t: 'int', d: null }, { p: ['car', 'seats'], l: 'Places par wagon', t: 'int', d: 2 }, { p: ['car', 'abreast'], l: 'Places côte à côte', t: 'int', d: 2 },
      { p: ['car', 'restraint'], l: 'Sécurités', t: 'enum', o: [['lapbar', 'lapbars'], ['otsr', 'harnais'], ['belt', 'ceintures']] },
      { p: ['car', 'w'], l: 'Largeur d\'un wagon (m)', t: 'num', st: .01, d: 1.24, lim: S.SL.w }, { p: ['car', 'inline'], l: 'Places l\'une derrière l\'autre', t: 'bool', d: false }, { p: ['car', 'pitch'], l: 'Écart entre deux places en ligne (m)', t: 'num', st: .05, d: null, lim: S.SL.pitch, orig: 'calculé (45 % de la longueur du wagon)' }],
    phys: [{ p: ['phys', 'roll'], l: 'Roulement (frottement)', t: 'num', st: .005, d: .098 }, { p: ['phys', 'drag'], l: 'Traînée (air)', t: 'num', st: .0001, d: .0006 }, { p: ['phys', 'vmin'], l: 'Vitesse minimale (m/s)', t: 'num', st: .5, d: 3 }],
  };
  const lim = p => { const L = S.SL[p[1]]; return L ? { min: L[0], max: L[1] } : {}; };
  function effRestraint() { return E('RES_KIND'); }
  function fieldHTML(f, kind) {
    const p = f.p, key = p.join('.'), ov = pth(GM().site || {}, p), base = pth(SB(), p), mod = ov !== undefined;
    let eff = mod ? ov : base !== undefined ? base : f.d; if (f.p[1] === 'restraint') eff = ov !== undefined ? ov : base !== undefined ? base : effRestraint();
    const o = base !== undefined ? base : f.orig != null ? f.orig : (f.d != null ? f.d + ' (défaut du moteur)' : f.p[1] === 'restraint' ? 'défaut du type' : '');
    let ctl;
    if (f.t === 'enum' || f.t === 'enumn') ctl = `<select data-p="${key}" data-t="${f.t}">${f.o.map(([v, n]) => `<option value="${v}"${String(v) === String(eff) ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
    else if (f.t === 'bool') ctl = `<input data-p="${key}" data-t="bool" type="checkbox"${eff ? ' checked' : ''}>`;
    else if (f.t === 'text') ctl = `<input data-p="${key}" data-t="txt" type="text" maxlength="${S.SL.txt}" value="${esc(eff == null ? '' : eff)}" style="width:100%">`;
    else { const L = f.lim ? { min: f.lim[0], max: f.lim[1] } : lim(p); ctl = `<input data-p="${key}" data-t="${f.t}" type="number" step="${f.st || 1}"${f.zero ? ' data-zero="1"' : ''}${L.min != null ? ` min="${L.min}" max="${L.max}"` : ''} value="${eff}">`; }
    return `<div class="fld${mod ? ' mod' : ''}"><span>${f.l}</span>${ctl}<span class="orig" title="Valeur d'origine de SITE">origine : ${esc(typeof o === 'object' ? JSON.stringify(o) : o)}</span><button data-rev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`;
  }
  function colorHTML(p, l, cur, base, mod, rgb) {
    const key = p.join('.'), hex = rgb ? rgbHex(cur) : cur;
    return `<div class="fld${mod ? ' mod' : ''}"><span>${l}</span><input data-p="${key}" data-t="${rgb ? 'rgb' : 'col'}" type="color" value="${hex}"><span class="orig">origine : ${base === undefined ? 'défaut du type' : esc(rgb ? rgbHex(base) : base)}</span><button data-rev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`;
  }
  function siteHTML() {
    const ov = GM().site || {}, base = SB(), kind = SKIND(), h = [];
    const km = ov.kind !== undefined;
    h.push(`<div class="fld${km ? ' mod' : ''}"><span>Sous-type</span><select data-p="kind">${S.SK.kind.map(k => `<option value="${k}"${k === kind ? ' selected' : ''}>${{ wood: 'bois', bob: 'bobsleigh', inverted: 'inversé', steel: 'acier' }[k]}</option>`).join('')}</select><span class="orig">origine : ${esc(base.kind)}</span><button data-rev="kind" ${km ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`);
    if (km) h.push('<p class="note warn">Changer le sous-type change le rendu, les sécurités par défaut et les supports ; voie, gare et garage ne sont pas refaits (ESTIMÉ : à vérifier dans le jeu).</p>');
    h.push('<h3>Wagons</h3>', ...SF.car.map(f => fieldHTML(f, kind)));
    const c = E('({len:CAR,n:NCARS})'), tl = c.len * c.n; h.push(`<p class="note${tl > S.SL.trainLen ? ' err' : ''}">Train : ${tl.toFixed(1).replace('.', ',')} m (${S.SL.trainLen} m au plus, ESTIMÉ). Les longueurs de wagon de SITE sont souvent ESTIMÉES (voir le commentaire de <code>sites/'+site+'.js</code>).</p>`);
    // trains
    const T = E('SITE.trains'), tm = ov.trains !== undefined, tmax = tMax(), full = T.length >= tmax;
    const palette = (f, cur, titre) => { const P = S.TPAL, inP = P.some(c => c[1] === cur); return `<select data-tf="${f}" title="${titre}" style="width:104px;border-left:12px solid ${esc(cur)}">` + P.map(c => `<option value="${c[1]}"${c[1] === cur ? ' selected' : ''}>${c[0]}</option>`).join('') + (inP ? '' : `<option value="${esc(cur)}" selected>autre ${esc(cur)}</option>`) + '</select>'; };
    h.push(`<h3>Trains (${T.length})</h3><div class="fld${tm ? ' mod' : ''}" style="display:block">` + T.map((t, i) => `<div class="trow" data-i="${i}"><input data-tf="name" value="${esc(t.name)}" title="Nom" style="width:96px">${palette('col', t.col, 'Couleur')}${palette('col2', t.col2, 'Seconde couleur')}<input data-tf="wear" type="number" min="0" max="100" step="1" value="${t.wear}" title="Usure (0 à 100)" style="width:48px"><input data-tf="lane" type="number" min="1" max="${Math.max(1, E('LANES.length'))}" step="1" value="${t.lane || ''}" placeholder="voie" title="Voie de garage au départ (vide : automatique ; le premier train est à quai)" style="width:48px"><button data-tdel="${i}" ${T.length > 1 ? '' : 'disabled'} title="Retirer ce train">x</button></div>`).join('')
      + `<div class="row"><button id="bTAdd" ${full ? 'disabled' : ''}>Ajouter un train</button><button id="bTWrite" ${tm ? 'disabled' : ''} title="Écrire les trains de SITE tels quels dans le fichier .game.js">Écrire dans le fichier</button><button data-rev="trains" ${tm ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div><span class="orig">${tm ? 'trains écrits dans le fichier (.game.js, prioritaires sur SITE)' : 'origine (SITE, teintes supposées) : ' + base.trains.length + ' train(s)'} ; noms, couleurs de la palette, usure, voie de garage. À la première modification, tous les trains de SITE sont repris tels quels dans le fichier. Le premier train est à quai ; chaque train garé a besoin d'une place au garage.</span><p class="note${full ? ' warn' : ''}">${tPlaces()}</p></div>`);
    h.push(fieldHTML({ p: ['maxRun'], l: 'Trains en circulation en même temps (les autres restent au garage)', t: 'int', d: null, lim: S.SL.maxRun, orig: 'tous les trains' }, kind), '<p class="note">Sans effet sans garage. La durée d\'un tour n\'est plus un réglage : le moteur la mesure en jeu (attente affichée au pupitre).</p>');
    // couleurs de voie
    if (kind === 'inverted' || kind === 'steel') { const K = E('TKC'), bt = base.track || {}; h.push('<h3>Couleurs de la voie</h3>', ...[['spine', 'Poutre'], ['rail', 'Rails'], ['support', 'Supports']].map(([f, l]) => colorHTML(['track', f], l, K[f], bt[f], pth(ov, ['track', f]) !== undefined))); }
    if (kind === 'bob') { const K = E('TRO'), bt = base.trough || {}; h.push('<h3>Gouttière du bobsleigh</h3>', ...[['lo', 'Fond (bas)', 1], ['hi', 'Fond (haut)', 1], ['edge', 'Bord', 0], ['deck', 'Tablier', 0], ['rim', 'Rebord', 0]].map(([f, l, r]) => colorHTML(['trough', f], l, K[f], bt[f], pth(ov, ['trough', f]) !== undefined, r)));
      const sm = pth(ov, ['trough', 'shine']) !== undefined; h.push(`<div class="fld${sm ? ' mod' : ''}"><span>Reflet</span><input data-p="trough.shine" data-t="txt" value="${esc(K.shine)}"><span class="orig">origine : ${esc(bt.shine || 'défaut du type')}</span><button data-rev="trough.shine" ${sm ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`); }
    h.push('<h3>Physique de base</h3>', ...SF.phys.map(f => fieldHTML(f, kind)), '<p class="note">Bornes sûres : roulement 0 à 0,3 ; traînée 0 à 0,01 ; vitesse minimale 1 à 6 m/s (ESTIMÉES). Les valeurs de SITE sont des réglages de jeu, pas des mesures.</p>');
    h.push(...extraHTML(kind));
    return h.join('');
  }
  // ── autres réglages de SITE (osmrides#53) : exploitation, gare et quais, zones de freinage, appareil de voie, valeurs déduites ──
  const fx = v => v == null ? '—' : String(Math.round(v * 100) / 100).replace('.', ',');
  function extraHTML(kind) {
    const h = [], SL = S.SL, ded = (() => { try { return E('DEDUIT'); } catch (e) { return {}; } })(), ev = k => { try { return E('SITE.' + k); } catch (e) { return undefined; } };
    // gare (arrêt, profondeurs du quai) et zones de freinage (vitesses, arrêt, moteurs, passerelle) : section « Freins et gare », fenêtre au clic sur la carte (#57 point 4)
    h.push('<h3>Gare et zones de freinage</h3><p class="note">Réglées dans la section « Freins et gare » : cliquer la gare ou une zone de freinage sur la carte (contour orange).</p>');
    // passerelles de service (dessin.js, CATW) : par zone (lift, zones de freinage), GAME.site.catwalks.side[<zone>] ; absent = automatique
    { const ids = []; let lift = false; try { lift = E('S_LIFT1>S_LIFT0'); } catch (e) { } if (lift && kind !== 'wood') ids.push('Lift'); // voie en bois : jamais de passerelle de service (la travée de 3 m en fait office), rien à proposer // zones de freinage : dans leur fenêtre (section « Freins et gare »)
      if (ids.length) {
        const CWO = [['auto', 'Automatique'], ['none', 'Aucune'], ['left', 'Gauche'], ['right', 'Droite'], ['both', 'Les deux']], nrm = v => v === 1 ? 'right' : v === -1 ? 'left' : v == null ? 'auto' : v;
        h.push('<h3>Passerelles de service</h3>');
        for (const id of ids) {
          const key = 'catwalks.side.' + id, ov = pth(GM().site || {}, ['catwalks', 'side', id]), bs = pth(SB(), ['catwalks', 'side', id]), mod = ov !== undefined, eff = nrm(mod ? ov : bs);
          const Z = id === 'Lift' ? { name: 'Lift' } : E(`ZONES.find(o=>o.id==='${id}')`) || {};
          h.push(`<div class="fld${mod ? ' mod' : ''}"><span>${esc(Z.name || id)} : passerelle de service</span><select data-cw="${id}">${CWO.map(([v, n]) => `<option value="${v}"${v === eff ? ' selected' : ''}>${n}</option>`).join('')}</select><span class="orig">origine : ${CWO.find(o => o[0] === nrm(bs))[1].toLowerCase()}</span><button data-rev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`);
        }
        h.push('<p class="note">Côtés vus dans le sens de marche. Automatique : le côté le plus dégagé, et rien sur une zone au sol ni sur un rail mobile (sa passerelle se règle dans « Rails mobiles »). Un choix explicite vaut aussi pour une zone au sol. Zones de freinage : dans leur fenêtre (section « Freins et gare »). Largeur, paliers et escaliers : ESTIMÉS.</p>');
      } }
    if (ev('yard')) h.push('<h3>Appareil de voie et garage</h3>', ...[
      { p: ['yard', 'move', 'v'], l: 'Vitesse de l\'appareil (m/s)', t: 'num', st: .1, d: 2.4, lim: SL.move.v }, { p: ['yard', 'move', 'vc'], l: 'Vitesse du train sur l\'appareil (m/s)', t: 'num', st: .1, d: .6, lim: SL.move.vc }, { p: ['yard', 'move', 't'], l: 'Durée de la manœuvre (s)', t: 'num', st: .5, d: 3, lim: SL.move.t },
      { p: ['yard', 'devName'], l: 'Nom de l\'appareil (pupitre)', t: 'text', d: ev('yard').device === 'switch' ? 'Aiguillage' : 'Pont transbordeur' }, { p: ['yard', 'devLabel'], l: 'Nom dans une phrase', t: 'text', d: ev('yard').device === 'switch' ? 'l\'aiguillage' : 'le pont transbordeur' }].map(f => fieldHTML(f, kind)));
    // valeurs déduites réglables : loadSide (dropAfter : déduit du profil, holdBack : fin de la zone lue dans OSM ; plus de champ) (SITE ne les donne plus ; l'éditeur ne sert qu'à corriger un cas particulier)
    const dl = `${ded.loadSide === 1 ? 'côté +R de la voie' : ded.loadSide === -1 ? 'côté -R de la voie' : 'indécis'}`;
    h.push('<h3>Valeurs déduites (corriger un cas particulier)</h3>', ...[
      { p: ['loadSide'], l: 'Côté du quai d\'embarquement', t: 'enumn', o: [['1', 'côté +R de la voie'], ['-1', 'côté -R de la voie']], d: E('LS'), orig: `déduit : côté où arrive la file (${dl})` }].map(f => fieldHTML(f, kind)),
      '<p class="note">Déduits par le moteur, avec priorité GAME > SITE > déduction. Mettre une valeur ici seulement pour un cas particulier. </p>');
    return h;
  }
  function bindSite() {
    const B = $('siteBox');
    for (const el of B.querySelectorAll('[data-p]')) el.addEventListener('change', () => {
      const p = el.dataset.p.split('.'), t = el.dataset.t; let v = el.value;
      if (t === 'bool') v = el.checked; else if (t === 'enumn') v = +v;
      else if (t === 'num' || t === 'int') { if (v === '' || !isFinite(+v)) return; v = +v; if (el.dataset.zero && v <= 0) v = ''; } else if (t === 'rgb') v = hexRgb(v);
      setSite(p, v);
    });
    for (const el of B.querySelectorAll('[data-cw]')) el.addEventListener('change', () => { // passerelle de service d'une zone : valeur d'origine ou automatique sans surcharge = surcharge retirée
      const id = el.dataset.cw, p = ['catwalks', 'side', id], v = el.value, bs = pth(SB(), p), same0 = bs == null ? v === 'auto' : (bs === 1 ? 'right' : bs === -1 ? 'left' : bs) === v;
      siteChange(s => { if (same0) delSite(s, p); else { s.catwalks = s.catwalks || {}; s.catwalks.side = s.catwalks.side || {}; s.catwalks.side[id] = v; } }); });
    for (const el of B.querySelectorAll('[data-rev]')) el.onclick = () => { const p = el.dataset.rev.split('.'); siteChange(s => delSite(s, p)); };
    const trains = () => JSON.parse(JSON.stringify(E('SITE.trains')));
    const putTrains = (A, force) => { // couleurs, noms, usure : appliqués à chaud au jeu en cadre ; nombre de trains ou voie de garage : jeu en cadre rechargé (vue gardée)
      const cur = trains(), hot = A.length === cur.length && A.every((t, i) => (t.lane || null) === (cur[i].lane || null));
      const kept = force || (GM().site && GM().site.trains !== undefined); // déjà écrits dans le fichier : gardés même égaux à SITE (retrait = bouton « Origine »)
      if (!hot) return siteChange(s => { if (!kept && same(A, SB().trains)) delete s.trains; else s.trains = A; });
      X.setUndo(JSON.stringify(draft())); const M = GM(); if (!M.site) M.site = {}; if (!kept && same(A, SB().trains)) delete M.site.trains; else M.site.trains = A; prune(M);
      E('SITE.trains=' + JSON.stringify(A) + ';SITE.trains.forEach((c,i)=>{const t=trains[i];if(t){t.name=c.name;t.col=c.col;t.col2=c.col2;t.wear=c.wear;}});0');
      panel(); };
    for (const el of B.querySelectorAll('.trow [data-tf]')) el.addEventListener('change', () => { const A = trains(), i = +el.closest('.trow').dataset.i, f = el.dataset.tf; let v = el.value;
      if (f === 'wear') v = clamp(+v || 0, 0, 100); else if (f === 'lane') { if (v === '') { delete A[i].lane; return putTrains(A); } v = Math.round(+v); }
      A[i][f] = v; putTrains(A); });
    const bw = $('bTWrite'); if (bw) bw.onclick = () => putTrains(trains(), true); // migration explicite : trains de SITE écrits tels quels
    for (const el of B.querySelectorAll('[data-tdel]')) el.onclick = () => { const A = trains(); A.splice(+el.dataset.tdel, 1); putTrains(A); };
    const ba = $('bTAdd'); if (ba) ba.onclick = () => { if (trains().length >= tMax()) { panel(); return; } const A = trains(), l = A[A.length - 1], c = Object.assign({}, l, { name: 'Train ' + (A.length + 1), wear: 30 }); delete c.lane; A.push(c); putTrains(A); };
  }
  T2ZEditeur.section({ id: 'secSite', titre: 'Attraction', avant: 'secLook', box: 'siteBox',
    panel(x) {
      X = x;
      // Clé d'origine absente de SITE (kind, car, trains, track, trough, phys) : message clair plutôt qu'une section vide (osmrides#53)
      try { $('siteBox').innerHTML = siteHTML(); bindSite(); }
      catch (e) { $('siteBox').innerHTML = '<p class="err">Section « Attraction » illisible : SITE doit garder ses valeurs d\'origine (kind, car, trains, track ou trough, phys) ; GAME.site ne contient que les modifications. Détail : ' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); }
    },
    contexte(x) { X = x; const c = { trainMax: tMax() }; try { c.depthMax = E('boardDepth().max'); c.blocs = E('BLK.length+1+(PSB?1:0)'); c.blk = E('BLK.length'); c.lanes = E('LANES.length'); } catch (e) { } return c; } }); // validation : nombre de trains au plus, borne des travées (selon le quai), zones de freinage (toutes ; blk : suivies d'un canton)
  T2ZEditeur.section({ id: 'depth', // travées d'attente : poignée (losange orange) et champ ajouté à la section « Zone d'attente du quai »
    hit(p, tol, x) { X = x; const D = dep(), q = depthH(D); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol) return { t: 'depth', m: 'depth' }; },
    drag(p, x) { X = x; const D = dep(); setDepth((p[0] - D.u.o[0]) * D.u.r[0] + (p[1] - D.u.o[1]) * D.u.r[1]); }, // profondeur = distance à la ligne des portillons
    draw(P, oc, x) { X = x; const sel = X.getSel();
    { const D = dep(), o = P(D.u.o[0], D.u.o[1]), q = P(...depthH(D)), on = sel && sel.t === 'depth'; // profondeur des travées : trait depuis la ligne des portillons, poignée carrée
      oc.strokeStyle = '#ff8a3d'; oc.lineWidth = on ? 2.5 : 1.6; oc.setLineDash(D.game ? [] : [4, 3]); oc.beginPath(); oc.moveTo(o[0], o[1]); oc.lineTo(q[0], q[1]); oc.stroke(); oc.setLineDash([]);
      oc.fillStyle = on ? '#ff8a3d' : '#fff'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.beginPath(); oc.moveTo(q[0], q[1] - 6); oc.lineTo(q[0] + 6, q[1]); oc.lineTo(q[0], q[1] + 6); oc.lineTo(q[0] - 6, q[1]); oc.closePath(); oc.fill(); oc.stroke();
      const t = 'travées ' + D.depth.toFixed(2).replace('.', ',') + ' m'; oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeText(t, q[0] + 9, q[1] - 7); oc.fillStyle = '#ff8a3d'; oc.fillText(t, q[0] + 9, q[1] - 7); }
    },
    selHTML(x) { X = x; const D = dep(); return `<div><b>Profondeur des travées d'attente</b> ${D.game ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">calcul auto</span>'}</div><div class="note">${D.depth.toFixed(2).replace('.', ',')} m depuis la ligne des portillons : ${D.rows} rang(s) par travée (calcul : ${D.calc.toFixed(2).replace('.', ',')} m). Glisser la poignée (losange orange) pour la régler.</div><div class="row"><button id="bDepthAutoM" ${D.game ? '' : 'disabled'}>Revenir au calcul auto</button></div>`; },
    selBind(x) { X = x; const b = $('bDepthAutoM'); if (b) b.onclick = revertDepth; },
    panelLite(x) { X = x; const di = $('depth'); if (di && document.activeElement !== di) { const D = dep(); di.value = D.depth.toFixed(2); $('depthInfo').textContent = depthTxt(D); } },
    panel(x) { X = x;
    { const D = dep(); $('areaBox').insertAdjacentHTML('beforeend', `<h3 style="margin:10px 0 4px;font-size:12px">Profondeur des travées d'attente</h3><p class="note">Distance de la ligne des portillons au bout des séparateurs : nombre de rangs des travées ; les rangs au-delà des places des portillons servent de réserve. Poignée : losange orange sur la carte.</p>
      <div class="grid"><span>Profondeur (m)</span><span><input id="depth" type="number" step="0.1" min="${D.min}" max="${D.max}" value="${D.depth.toFixed(2)}"></span></div><p class="note" id="depthInfo">${depthTxt(D)}</p><div class="row"><button id="bDepthAuto" ${D.game ? '' : 'disabled'}>Revenir au calcul auto</button></div>`);
      $('depth').onchange = () => { const v = +$('depth').value; if (isFinite(v) && v > 0) { setDepth(v); X.setSel({ t: 'depth' }); panel(); } };
      $('bDepthAuto').onclick = revertDepth; }
    },
    ed(x) { X = x; return { depth: () => dep() }; } }); // accès de test (tools/editor-test.js ED.depth)
  /* ── Freins et gare sur la carte (#57 point 4 ; modèle : « Rails mobiles », fenêtre modale commune #69) ──
     Chaque zone de freinage (Frein 1…n, toutes identiques : aucune n'est « finale ») est un tronçon du circuit au contour orange, et la gare son tronçon d'arrêt et son emprise
     (quai lu dans OSM, sinon SITE.stationPoly) ; clic = fenêtre avec les réglages que le moteur sait appliquer (freinsEd(), engine/montagnes-russes/zones.js), sans valeur à
     saisir : curseurs bornés (pas fixe), boutons de choix, « Origine ». Écrit GAME.site.zones.B<k> {trim:{v}, launch, stop, hold, drive}, GAME.site.catwalks.side.B<k>,
     GAME.site.stopBack, GAME.site.plat (schema.js) ; clé absente = comportement d'origine. Priorité de clic la plus basse (après barrières, salle, zone d'attente, poignées). */
  let fz = null, fzT = 0, fkeep = null, fpan = null;
  const FE = () => { const t = Date.now(); if (!fz || t - fzT > 1000) { try { fz = E('freinsEd()'); } catch (e) { fz = null; } fzT = t; } return fz; };
  const fSel = () => { const s = X.getSel(); return s && s.t === 'freins' ? s : null; };
  const fZone = id => { const F = FE(); return F && (id === 'St' ? F.gare : F.zones.find(z => z.id === id)); };
  const nearL = (L, p, w) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1e-9, t = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2, 0, 1);
    if (Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]) < w) return true; } return false; };
  const pip = (P, p) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const kmh = v => Math.round(v * 3.6); // fr1 : plus bas (Hauteurs du circuit)
  const vTxt = v => v > 0 ? fr1(v) + ' m/s (' + kmh(v) + ' km/h)' : '—';
  function fKeep() { fkeep = { sel: Object.assign({}, fSel()), open: X.modalOn() }; fz = null; }
  // valeur d'origine d'un réglage de zone : SITE.zones (zone, puis groupe B), sinon défaut du moteur (sans GAME)
  const zOrig = (z, k) => { const b = SB().zones || {}, q = k === 'trim' ? ['trim', 'v'] : [k], v = pth(b, [z.id].concat(q)), g = pth(b, ['B'].concat(q)), o = v !== undefined ? v : g !== undefined ? g : z.def[k]; return k === 'drive' || k === 'stop' ? !!o : +o || 0; };
  const zKey = k => k === 'trim' ? ['trim', 'v'] : [k];
  const zGame = (z, k) => pth(GM().site || {}, ['zones', z.id].concat(zKey(k)));
  const zCur = (z, k) => { const g = zGame(z, k); return g !== undefined ? (k === 'drive' || k === 'stop' ? !!g : +g) : zOrig(z, k); };
  function zSet(z, k, v) { fKeep(); const p = ['zones', z.id].concat(zKey(k));
    siteChange(s => { if (v === undefined || same(v, zOrig(z, k))) { delSite(s, p); if (k === 'trim' && s.zones && s.zones[z.id]) delete s.zones[z.id].trim; } else { let o = s; for (const q of p.slice(0, -1)) { if (!o[q] || typeof o[q] !== 'object') o[q] = {}; o = o[q]; } o[p[p.length - 1]] = v; } }); }
  // passerelle de service de la zone (même règle que la section « Attraction » pour le lift)
  const CWO = [['auto', 'Automatique'], ['none', 'Aucune'], ['left', 'Gauche'], ['right', 'Droite'], ['both', 'Les deux']], nrmCw = v => v === 1 ? 'right' : v === -1 ? 'left' : v == null ? 'auto' : v;
  const cwCur = id => nrmCw(pth(GM().site || {}, ['catwalks', 'side', id]) !== undefined ? pth(GM().site, ['catwalks', 'side', id]) : pth(SB(), ['catwalks', 'side', id]));
  function cwSet(id, v) { fKeep(); const p = ['catwalks', 'side', id], bs = pth(SB(), p), same0 = nrmCw(bs) === v;
    siteChange(s => { if (same0) delSite(s, p); else { s.catwalks = s.catwalks || {}; s.catwalks.side = s.catwalks.side || {}; s.catwalks.side[id] = v; } }); }
  // ligne à curseur : libellé, valeur affichée (mise à jour en glissant), curseur borné à pas fixe, origine, bouton Origine de la ligne
  const rng = (key, lab, cur, mn, mx, st, txt, orig, mod, dis) => `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div><span>${lab}</span> : <b data-frv="${key}">${esc(txt(cur))}</b></div>
    <input type="range" data-fr="${key}" min="${mn}" max="${mx}" step="${st}" value="${clamp(cur, mn, mx)}" aria-label="${lab}"${dis ? ' disabled' : ''} style="width:100%">
    <div class="row" style="margin-top:2px;align-items:center"><span class="orig" style="flex:1">${orig}</span><button data-frev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div></div>`;
  const choix = (key, lab, opts, cur, mod, why) => `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div>${lab}</div><div class="row" role="group" aria-label="${lab}">${opts.map(([v, n, off]) => `<button data-fb="${key}" data-v="${v}" aria-pressed="${String(v) === String(cur)}"${off ? ' disabled title="' + esc(off) + '"' : ''}>${n}</button>`).join('')}</div>${why ? `<div class="orig">${why}</div>` : ''}</div>`;
  function zoneHTML(z) {
    const SL = S.SL, o = k => zOrig(z, k), c = k => zCur(z, k), m = k => zGame(z, k) !== undefined, any = !!pth(GM().site || {}, ['zones', z.id]) || pth(GM().site || {}, ['catwalks', 'side', z.id]) !== undefined;
    const vo = v => v > 0 ? vTxt(v) : 'aucune limite', lo = (v, k) => v > 0 ? vTxt(v) : k === 'launch' ? 'vitesse d\'entrée du train' : 'aucune limite';
    const h = [`<div><b>${esc(z.name)}</b> ${any ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">réglages d\'origine</span>'}</div>`,
      `<p class="note">Zone de freinage (tronçon orange sur la carte). Comme toutes les zones de freinage, elle retient le train tant que la section suivante n'est pas libre. Les réglages ci-dessous valent en AUTO ; glisser un curseur, le jeu se recharge.</p>`,
      rng('trim', 'Vitesse limite', c('trim'), SL.zoneV[0], SL.zoneV[1], .5, vo, 'origine : ' + lo(o('trim'), 'trim') + ' ; le train est ramené à cette vitesse dans la zone', m('trim')),
      rng('launch', 'Vitesse de lancement', c('launch'), SL.zoneV[0], SL.zoneV[1], .5, v => v > 0 ? vTxt(v) : 'vitesse d\'entrée du train', 'origine : ' + lo(o('launch'), 'launch') + ' ; vitesse de relance d\'un train arrêté (au plus la vitesse limite)', m('launch')),
      choix('stop', 'Arrêt obligatoire', [[true, 'Oui'], [false, 'Non']], c('stop'), m('stop'), 'origine : ' + (o('stop') ? 'oui' : 'non') + ' ; non : le train ne s\'arrête que si la section suivante est occupée'),
      rng('hold', 'Temps d\'arrêt', c('hold'), SL.zoneHold[0], SL.zoneHold[1], 1, v => fr1(v) + ' s', 'origine : ' + fr1(o('hold')) + ' s ; avec l\'arrêt obligatoire seulement', m('hold'), !c('stop')),
      choix('drive', 'Moteurs (pneus, roues de propulsion)', [[true, 'Oui'], [false, 'Non', z.raccord ? 'Zone de raccordement du garage : ses moteurs conduisent les trains vers l\'appareil' : '']], c('drive'), m('drive'), 'origine : ' + (o('drive') ? 'oui' : 'non') + ' ; sans moteurs, pas de bouton AVANCER au pupitre'),
      SKIND() === 'wood' ? `<div class="fld" style="display:block"><div>Passerelle de service</div><div class="orig">sans objet : une voie en bois n'a pas de passerelle de service (la travée de 3 m en fait office)</div></div>` : choix('cw', 'Passerelle de service', CWO, cwCur(z.id), pth(GM().site || {}, ['catwalks', 'side', z.id]) !== undefined, 'côtés vus dans le sens de marche ; automatique : le côté le plus dégagé'),
      `<div class="row"><button id="bFRev" ${any ? '' : 'disabled'} title="Revenir aux réglages d'origine de cette zone">Origine</button></div>`];
    return h.join('');
  }
  const PLATF = [['load', 'Profondeur du quai d\'embarquement'], ['exit', 'Profondeur du quai de sortie'], ['back', 'Quai derrière le dernier wagon'], ['front', 'Quai devant le premier wagon']];
  const PLAT0 = { load: 7.9, exit: 0, back: .1, front: 1.6 }; // défauts du moteur (quai.js, ESTIMÉS)
  function gareHTML(g) {
    const SL = S.SL, ov = GM().site || {}, sv = (p, d) => { const v = pth(ov, p); if (v !== undefined) return v; const b = pth(SB(), p); return b !== undefined ? b : d; }, mod = p => pth(ov, p) !== undefined;
    const ob = p => { const b = pth(SB(), p); return b !== undefined ? b : null; }, any = ov.stopBack !== undefined || ov.plat !== undefined, osm = g.osm;
    const pl = (() => { try { return E('SITE.plat') || {}; } catch (e) { return {}; } })();
    return [`<div><b>${esc(g.name)}</b> ${any ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">réglages d\'origine</span>'}</div>`,
      `<p class="note">Zone d'attente du circuit où les trains se chargent (tronçon orange : le train arrêté${g.poly ? ' ; emprise : ' + (osm ? 'quai lu dans OSM' : 'gare de SITE') : ''}). Départ : bouton Départ du pupitre.</p>`,
      rng('stopBack', 'Arrêt avant la fin de la gare', sv(['stopBack'], 0), SL.stopBack[0], SL.stopBack[1], .5, v => fr1(v) + ' m', 'origine : ' + fr1(ob(['stopBack']) || 0) + ' m' + (g.poly ? ' ; avec une emprise de quai, le train s\'arrête le long du quai' : ''), mod(['stopBack'])),
      osm ? `<p class="note">Profondeurs du quai lues dans OSM (zone railway=platform) : ${PLATF.map(([k, l]) => l.toLowerCase() + ' ' + fr1(pl[k] || 0) + ' m').join(', ')}. Elles se règlent en modifiant la zone dans OSM.</p>`
        : PLATF.map(([k, l]) => rng('plat.' + k, l, sv(['plat', k], PLAT0[k]), SL.plat[k][0], SL.plat[k][1], .1, v => fr1(v) + ' m', 'origine : ' + fr1(ob(['plat', k]) != null ? ob(['plat', k]) : PLAT0[k]) + ' m' + (ob(['plat', k]) == null ? ' (défaut du moteur, ESTIMÉ)' : ''), mod(['plat', k]))).join(''),
      `<p class="note">Sur la carte : zone d'attente du quai (jaune) et profondeur des travées (losange orange) ; un quai plus court réduit la profondeur maximale des travées.</p>`,
      `<div class="row"><button id="bFArea">Zone d'attente du quai</button><button id="bFDepth">Travées d'attente</button><button id="bFRev" ${any ? '' : 'disabled'} title="Revenir aux réglages d'origine de la gare">Origine</button></div>`].join('');
  }
  function fBind() {
    const s = fSel(), z = s && fZone(s.id); if (!z) return; const B = $('selBox'), gare = s.id === 'St';
    for (const el of B.querySelectorAll('[data-fr]')) {
      const k = el.dataset.fr, lab = B.querySelector(`[data-frv="${k}"]`), fmt = k === 'trim' || k === 'launch' ? vTxt : k === 'hold' ? v => fr1(v) + ' s' : v => fr1(v) + ' m';
      el.oninput = () => { if (lab) lab.textContent = fmt(+el.value); };
      el.onchange = () => { const v = +el.value; if (gare) { fKeep(); setSite(k.split('.'), v); } else zSet(z, k, v); };
    }
    for (const el of B.querySelectorAll('[data-frev]')) el.onclick = () => { const k = el.dataset.frev; fKeep(); if (gare) siteChange(o => delSite(o, k.split('.'))); else zSet(z, k, undefined); };
    for (const el of B.querySelectorAll('[data-fb]')) el.onclick = () => { const k = el.dataset.fb, v = el.dataset.v; if (k === 'cw') cwSet(z.id, v); else zSet(z, k, v === 'true'); };
    const rv = $('bFRev'); if (rv) rv.onclick = () => { fKeep(); siteChange(o => { if (gare) { delete o.stopBack; delete o.plat; } else { delSite(o, ['zones', z.id]); delSite(o, ['catwalks', 'side', z.id]); } }); };
    const ba = $('bFArea'); if (ba) ba.onclick = () => { X.setSel({ t: 'area' }); X.openSel(); };
    const bd = $('bFDepth'); if (bd) bd.onclick = () => { X.setSel({ t: 'depth' }); X.openSel(); };
  }
  function fShow(id) { const z = fZone(id); if (!z) return; const m = z.pts[Math.floor(z.pts.length / 2)]; X.setSel({ t: 'freins', id }); X.focus(m[0], m[1]); panel(); X.openSel(); }
  T2ZEditeur.section({ id: 'freins', titre: 'Freins et gare', avant: 'secLook', box: 'freinsBox',
    hitBas(p, tol, x) { X = x; const F = FE(); if (!F) return; const w = Math.max(tol, 1.2); // priorité la plus basse : après les poignées, barrières, salle, zone d'attente
      for (const z of F.zones) if (nearL(z.pts, p, w)) return { t: 'freins', id: z.id, m: 'z', p };
      if (nearL(F.gare.pts, p, w) || (F.gare.poly && pip(F.gare.poly, p))) return { t: 'freins', id: 'St', m: 'g', p }; },
    drag(p, x) { X = x; const s = fSel(); if (!fpan) { fpan = s && s.p ? s.p : p; E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = E('cam'); c.x -= p[0] - fpan[0]; c.z -= p[1] - fpan[1]; }, // glisser sur une zone : déplace la carte
    end(d, x) { X = x; fpan = null; },
    tap(d, x) { X = x; fpan = null; },
    draw(P, oc, x) { X = x; const F = FE(); if (!F) return; const s = fSel(), sc = E('cam').s;
      const line = (L, col, a, w, dash) => { const Q = L.map(q => P(q[0], q[1])); oc.lineCap = 'butt'; oc.setLineDash(dash || []); oc.strokeStyle = col; oc.globalAlpha = a; oc.lineWidth = w; oc.beginPath(); Q.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1; oc.setLineDash([]); return Q; };
      const tag = (q, t, col) => { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(t, q[0] + 8, q[1] - 6); oc.fillStyle = col; oc.fillText(t, q[0] + 8, q[1] - 6); };
      const W0 = Math.max(3, 1.1 * sc);
      for (const z of F.zones.concat([F.gare])) { const on = s && s.id === z.id;
        if (z === F.gare && z.poly && on) line(z.poly.concat([z.poly[0]]), '#f2c14e', .8, 1.5, [6, 4]);
        const Q = line(z.pts, on ? '#f2c14e' : '#d08a3a', on ? .75 : .45, W0 * (on ? 1 : .8)); if (on) line(z.pts, '#fff', 1, W0 * .25);
        if (sc > 2.2 || on) tag(Q[Math.floor(Q.length / 2)], z.name, on ? '#f2c14e' : '#e0a060'); } },
    selHTML(x) { X = x; const s = fSel(), z = s && fZone(s.id); return !z ? '<span class="err">Zone introuvable.</span>' : s.id === 'St' ? gareHTML(z) : zoneHTML(z); },
    selBind(x) { X = x; fBind(); },
    panel(x) { X = x; fz = null; fpan = null; const B = $('freinsBox'); if (!B) return; const F = FE();
      if (fkeep && !X.getSel()) { const k = fkeep; fkeep = null; if (k.sel && fZone(k.sel.id)) { X.setSel(k.sel); if (k.open) X.openSel(); } } fkeep = null;
      if (!F) { B.innerHTML = '<p class="note">Aucune zone de freinage sur cette attraction.</p>'; return; }
      const s = fSel(), mods = id => !!pth(GM().site || {}, ['zones', id]) || pth(GM().site || {}, ['catwalks', 'side', id]) !== undefined;
      B.innerHTML = `<p class="note">Cliquer une zone de freinage ou la gare sur la carte (contour orange) : ses réglages s'ouvrent dans une fenêtre. Toutes les zones de freinage ont les mêmes réglages.</p><div class="row">`
        + F.zones.concat([F.gare]).map(z => `<button data-fsel="${z.id}"${s && s.id === z.id ? ' class="go"' : ''}>${esc(z.name)}${z.id !== 'St' && mods(z.id) || z.id === 'St' && GM().site && (GM().site.stopBack !== undefined || GM().site.plat) ? ' *' : ''}</button>`).join('') + '</div>';
      for (const el of B.querySelectorAll('[data-fsel]')) el.onclick = () => fShow(el.dataset.fsel); },
    ed(x) { X = x; return { freins: { info: () => (fz = null, FE()), show: id => fShow(id), cur: (id, k) => zCur(fZone(id), k), orig: (id, k) => zOrig(fZone(id), k) } }; } });
  // ── Hauteurs du circuit (GAME.profile, osmrides#53 lot 2) : graphique s / hauteur, points déplaçables, repères du circuit ; le moteur (engine/voies/trace.js, PROF) applique ──
  let pf = null, psel = -1, pdrag = null;
  const fr1 = v => String(Math.round(v * 10) / 10).replace('.', ','), PL = () => S.PROF, pEd = () => Array.isArray(GM().profile), pts = () => (GM().profile || []).map(q => q.slice());
  function pfLoad() { pf = JSON.parse(E('JSON.stringify({L0:PROF.L0,on:PROF.on,tag:PROF.tag0,tun:PROF.tun0,inv:PROF.inv0,fix:PROF.fix,s0:PROF.s0,h0:PROF.h0,faisa:faisabilite(),cur:Array.from({length:Math.ceil(PROF.L0/2)+1},(_,i)=>+PROF.h(Math.min(i*2,PROF.L0-1e-6)).toFixed(2))})')); }
  const inFixP = s => pf.fix.some(f => s >= f[0] - .01 && s <= f[1] + .01), curAt = s => { const f = Math.max(0, Math.min(pf.cur.length - 1, s / 2)), a = Math.floor(f); return pf.cur[a] + ((pf.cur[Math.min(a + 1, pf.cur.length - 1)] - pf.cur[a]) * (f - a)); };
  function rdp(P, eps) { // simplification de la courbe d'origine (Douglas-Peucker) pour le premier profil
    const keep = new Array(P.length).fill(false); keep[0] = keep[P.length - 1] = true; const st = [[0, P.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let m = -1, d = eps; for (let i = a + 1; i < b; i++) { const t = (P[i][0] - P[a][0]) / ((P[b][0] - P[a][0]) || 1), e = Math.abs(P[i][1] - (P[a][1] + (P[b][1] - P[a][1]) * t)); if (e > d) { d = e; m = i; } } if (m > 0) { keep[m] = true; st.push([a, m], [m, b]); } }
    return P.filter((_, i) => keep[i]); }
  function pSample() { // points de départ : courbe d'origine simplifiée (écart de 0,4 m, plus large si trop de points), sans les zones figées
    const P0 = pf.s0.map((s, i) => [s, pf.h0[i]]); let eps = .4, R; do { R = rdp(P0, eps).filter(q => !inFixP(q[0])); eps *= 1.4; } while (R.length > PL().n[1] - 6);
    const o = []; for (const q of R) { const s = Math.round(q[0] * 10) / 10, h = Math.round(q[1] * 100) / 100; if (!o.length || s - o[o.length - 1][0] >= PL().gap + .2) o.push([s, Math.max(PL().h[0], Math.min(PL().h[1], h))]); }
    // affinage : la courbe lisse du moteur (profilLisse) ne suit pas les segments droits de la simplification ; ajoute le point d'origine le plus écarté jusqu'à 0,5 m d'écart
    try { const lisse = E('profilLisse'); for (let k = 0; k < 40 && o.length < PL().n[1] - 6; k++) { const f = lisse(o.map(q => q.slice()), pf.L0); let w = -1, d = .5;
        P0.forEach((q, i) => { if (inFixP(q[0]) || o.some(p => Math.abs(p[0] - q[0]) < PL().gap + .2)) return; const e = Math.abs(f(q[0]) - q[1]); if (e > d) { d = e; w = i; } });
        if (w < 0) break; o.push([Math.round(P0[w][0] * 10) / 10, Math.round(P0[w][1] * 100) / 100]); o.sort((a, b) => a[0] - b[0]); } } catch (e) { }
    return o; }
  function pCommit(P, keepSel) { P.sort((a, b) => a[0] - b[0]); X.setUndo(JSON.stringify(draft())); GM().profile = P.map(q => q.length > 2 && q[2] === 'lin' ? [R2(q[0]), R2(q[1]), 'lin'] : [R2(q[0]), R2(q[1])]); if (!keepSel) psel = -1; reloadPreview(); }
  const pInit = () => { pfLoad(); pCommit(pSample()); };
  const pReset = () => { if (!pEd()) return; X.setUndo(JSON.stringify(draft())); delete GM().profile; psel = -1; reloadPreview(); };
  function pAdd(s) { if (!pEd() || !pf) return false; s = Math.round(s * 10) / 10; const P = pts(); if (s < 0 || s > pf.L0 || inFixP(s) || P.some(q => Math.abs(q[0] - s) < PL().gap) || P.length >= PL().n[1]) return false;
    P.push([s, Math.round(curAt(s) * 100) / 100]); P.sort((a, b) => a[0] - b[0]); psel = P.findIndex(q => q[0] === s); pCommit(P, true); return true; }
  function pSet(i, s, h, lin) { const P = pts(); if (!P[i]) return false; const a = i ? P[i - 1][0] + PL().gap : 0, b = i < P.length - 1 ? P[i + 1][0] - PL().gap : pf.L0;
    s = Math.round(Math.max(a, Math.min(b, s)) * 10) / 10; h = Math.round(Math.max(PL().h[0], Math.min(PL().h[1], h)) * 100) / 100; if (inFixP(s)) return false;
    P[i] = lin ? [s, h, 'lin'] : [s, h]; psel = i; pCommit(P, true); return true; }
  function pDel(i) { const P = pts(); if (!P[i] || P.length <= PL().n[0]) return false; P.splice(i, 1); pCommit(P); return true; }
  // dessin : bandes des repères (gare, lift, freins, tunnels, inversions), courbe d'origine (gris), courbe réglée (or), points
  const PW = 300, PH_ = 210, M = { l: 34, r: 6, t: 8, b: 18 };
  function pRange(P) { let lo = 0, hi = 10; for (const v of pf.h0.concat(pf.cur, (P || []).map(q => q[1]))) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return [Math.floor(lo - 2), Math.ceil(hi + 2)]; }
  function pDraw(P) {
    const cv = $('profCv'); if (!cv || !pf) return; const c = cv.getContext('2d'), [lo, hi] = pRange(P), X0 = s => M.l + s / pf.L0 * (PW - M.l - M.r), Y0 = h => PH_ - M.b - (h - lo) / (hi - lo) * (PH_ - M.t - M.b);
    c.clearRect(0, 0, PW, PH_); c.fillStyle = '#141d33'; c.fillRect(0, 0, PW, PH_); c.font = '9px system-ui'; c.textBaseline = 'top';
    const band = (a, b, col, lab) => { c.fillStyle = col; c.fillRect(X0(a), M.t, Math.max(1.5, X0(b) - X0(a)), PH_ - M.t - M.b); if (lab) { c.fillStyle = '#c9d3ea'; c.fillText(lab, X0(a) + 1, M.t + 1); } };
    const T = pf.tag; if (T.st0 != null && T.st1 != null) band(T.st0, T.st1, 'rgba(76,195,138,.28)', 'gare'); if (T.lift0 != null && T.lift1 != null) band(T.lift0, T.lift1, 'rgba(79,140,255,.25)', 'lift');
    for (let k = 1; T['blk' + k] != null; k++) band(T['bz' + k] != null ? T['bz' + k] : T['blk' + k] - 6, T['blk' + k], 'rgba(229,72,77,.3)', 'B' + k);
    if (T.brk != null) band(T.brk, T.fin != null ? T.fin : T.brk + 6, 'rgba(229,72,77,.3)', 'frein');
    pf.tun.forEach(t => band(t[0], t[1], 'rgba(200,170,110,.32)', 'tunnel')); pf.inv.forEach(v => band(v.s0, v.s1, 'rgba(180,120,220,.28)', v.type === 'loop' ? 'looping' : 'vrille'));
    c.lineWidth = 1; c.fillStyle = '#9aa7c4'; c.textBaseline = 'middle'; c.textAlign = 'right';
    const stp = hi - lo > 60 ? 20 : hi - lo > 25 ? 10 : 5; for (let h = Math.ceil(lo / stp) * stp; h <= hi; h += stp) { c.beginPath(); c.moveTo(M.l, Y0(h)); c.lineTo(PW - M.r, Y0(h)); c.strokeStyle = h === 0 ? '#5a6e9f' : '#2a3a5f'; c.stroke(); c.fillText(h + '', M.l - 3, Y0(h)); }
    c.textAlign = 'center'; c.textBaseline = 'top'; for (let s = 0; s <= pf.L0; s += pf.L0 > 600 ? 200 : 100) c.fillText(s + '', X0(s), PH_ - M.b + 3); c.textAlign = 'left';
    c.strokeStyle = '#7d8aa8'; c.lineWidth = 1; c.setLineDash(pEd() ? [3, 3] : []); c.beginPath(); pf.s0.forEach((s, i) => { if (i) c.lineTo(X0(s), Y0(pf.h0[i])); else c.moveTo(X0(s), Y0(pf.h0[i])); }); c.stroke(); c.setLineDash([]);
    if (pEd()) { c.strokeStyle = '#f2c14e'; c.lineWidth = 2; c.beginPath(); if (pdrag) (P || []).forEach((q, i) => (i ? c.lineTo(X0(q[0]), Y0(q[1])) : c.moveTo(X0(q[0]), Y0(q[1])))); else pf.cur.forEach((h, i) => { const sx = X0(Math.min(i * 2, pf.L0)); if (i) c.lineTo(sx, Y0(h)); else c.moveTo(sx, Y0(h)); }); c.stroke();
      (P || []).forEach((q, i) => { const on = i === psel; c.beginPath(); c.arc(X0(q[0]), Y0(q[1]), on ? 5.5 : 4, 0, 7); c.fillStyle = on ? '#ff8a3d' : q[2] === 'lin' ? '#5fd3e6' : '#fff'; c.fill(); c.strokeStyle = '#0b1120'; c.lineWidth = 1.5; c.stroke(); }); }
    pf._m = { lo, hi, X0, Y0 }; }
  const pHit = (P, x, y) => { const m = pf._m; let b = -1, d = 9; P.forEach((q, i) => { const e = Math.hypot(m.X0(q[0]) - x, m.Y0(q[1]) - y); if (e < d) { d = e; b = i; } }); return b; };
  function profilHTML() {
    pfLoad(); const P = pts(), ed = pEd(), h = [];
    h.push(`<p class="note">Hauteur de la voie au-dessus de la gare (m) selon l'abscisse <i>s</i> du tracé d'origine (m). ${ed ? 'Courbe réglée : <span style="color:var(--gold)">or</span> ; origine : tirets gris.' : 'Origine (grise) : aucune modification.'} Gare et inversions gardent leurs hauteurs (zones colorées : gare, lift, freins, tunnels, inversions). Hauteur de ${PL().h[0]} à ${PL().h[1]} m, ${PL().n[0]} à ${PL().n[1]} points (ESTIMÉS).</p>`,
      `<canvas id="profCv" width="${PW}" height="${PH_}" style="width:100%;max-width:${PW}px;touch-action:none;border-radius:6px"></canvas>`);
    if (!ed) h.push('<div class="row"><button id="bProfInit" class="go">Régler les hauteurs</button></div><p class="note">Crée un profil de départ qui suit la courbe d\'origine (' + pSample().length + ' points, écart de 0,4 m environ), puis chaque point se déplace. Tunnel enterré (par exemple sous l\'eau) : descendre les points sous 0 m.</p>');
    else {
      h.push(`<p class="note">Clic sur la courbe : ajoute un point ; glisser un point : le déplace ; <span style="color:#5fd3e6">cyan</span> = segment droit jusqu'au point suivant. ${P.length} point(s).</p>`);
      if (psel >= 0 && P[psel]) { const q = P[psel]; h.push(`<div class="fld mod" style="display:block"><div><b>Point ${psel + 1}</b></div><div>s <input id="pS" type="number" step="0.5" min="0" max="${R2(pf.L0)}" value="${q[0]}" style="width:70px"> m, hauteur <input id="pH" type="number" step="0.1" min="${PL().h[0]}" max="${PL().h[1]}" value="${q[1]}" style="width:62px"> m</div><label style="display:block;margin-top:4px"><input id="pLin" type="checkbox"${q[2] === 'lin' ? ' checked' : ''} style="width:auto"> segment droit jusqu'au point suivant</label><div class="row"><button id="bPDel" ${P.length <= PL().n[0] ? 'disabled' : ''}>Supprimer le point</button></div></div>`); }
      else h.push('<p class="note">Aucun point sélectionné.</p>');
      h.push('<div class="row"><button id="bProfRev" title="Revenir aux hauteurs d\'origine">Origine</button></div>');
      // alertes : pente, circuit infaisable (estimation du moteur : pente, roulement, traînée, sans freins de bloc)
      const sl = []; P.forEach((q, i) => { if (!i) return; const a = P[i - 1], g = Math.abs(q[1] - a[1]) / (q[0] - a[0]); if (g > PL().slope) sl.push(`${Math.round(g * 100)} % entre s = ${fr1(a[0])} et ${fr1(q[0])} m`); });
      if (sl.length) h.push(`<p class="note warn">Pente de plus de ${PL().slope * 100} % (ESTIMÉ) : ${esc(sl.join(' ; '))}.</p>`);
      const F = pf.faisa; if (F) h.push(F.bloque ? `<p class="note err">Circuit infaisable : le train s'arrêterait vers s = ${fr1(F.sOrig)} m (vitesse estimée ${fr1(F.vMin)} m/s, minimum du moteur ${fr1(F.vmin)} m/s).</p>` : `<p class="note">Vitesse la plus basse estimée après le lift : ${fr1(F.vMin)} m/s vers s = ${fr1(F.sOrig)} m (minimum du moteur ${fr1(F.vmin)} m/s ; estimation sans les freins de bloc).</p>`);
    }
    return h.join('');
  }
  function bindProfil() {
    const cv = $('profCv'); if (!cv) return; pDraw(pts());
    const bi = $('bProfInit'); if (bi) bi.onclick = pInit; const br = $('bProfRev'); if (br) br.onclick = pReset;
    const xy = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * PW / r.width, (e.clientY - r.top) * PH_ / r.height]; };
    const sOf = x => (x - M.l) / (PW - M.l - M.r) * pf.L0;
    cv.onpointerdown = e => { if (!pEd()) return; const [x, y] = xy(e), P = pts(), i = pHit(P, x, y);
      if (i >= 0) { psel = i; pdrag = { i, P, moved: false }; cv.setPointerCapture(e.pointerId); pDraw(P); }
      else if (x >= M.l) { if (!pAdd(sOf(x))) panel(); } e.preventDefault(); };
    cv.onpointermove = e => { if (!pdrag) return; const [x, y] = xy(e), m = pf._m, P = pdrag.P, i = pdrag.i, q = P[i];
      const a = i ? P[i - 1][0] + PL().gap : 0, b = i < P.length - 1 ? P[i + 1][0] - PL().gap : pf.L0, s = Math.max(a, Math.min(b, sOf(x))), h = Math.max(PL().h[0], Math.min(PL().h[1], m.lo + (PH_ - M.b - y) / (PH_ - M.t - M.b) * (m.hi - m.lo)));
      if (!inFixP(s)) { P[i] = q[2] === 'lin' ? [s, h, 'lin'] : [s, h]; pdrag.moved = true; } pDraw(P); };
    cv.onpointerup = () => { if (!pdrag) return; const d = pdrag; pdrag = null; if (d.moved) pCommit(d.P, true); else panel(); };
    const ps = $('pS'), ph = $('pH'), pl = $('pLin'), bd = $('bPDel');
    if (ps) { const ap = () => { if (isFinite(+ps.value) && isFinite(+ph.value)) pSet(psel, +ps.value, +ph.value, pl.checked); }; ps.onchange = ph.onchange = pl.onchange = ap; bd.onclick = () => pDel(psel); }
  }
  T2ZEditeur.section({ id: 'secProfil', titre: 'Hauteurs du circuit', avant: 'secLook', box: 'profBox',
    panel(x) { X = x; try { $('profBox').innerHTML = profilHTML(); bindProfil(); } catch (e) { $('profBox').innerHTML = '<p class="err">Section « Hauteurs du circuit » illisible : ' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); } },
    contexte(x) { X = x; const c = {}; try { c.profileL = E('PROF.L0'); c.faisa = JSON.parse(E('JSON.stringify(faisabilite())')); } catch (e) { } return c; },
    ed(x) { X = x; return { prof: { pts: () => pts(), on: () => pEd(), info: () => { pfLoad(); return pf; }, sample: () => { pfLoad(); return pSample(); }, init: () => pInit(), add: s => (pfLoad(), pAdd(s)), set: (i, s, h, lin) => pSet(i, s, h, lin), del: i => pDel(i), reset: () => pReset(), sel: () => psel, select: i => { psel = i; panel(); } } }; } });
})();
