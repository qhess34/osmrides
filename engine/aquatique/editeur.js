'use strict';
/* Fenêtres de l'éditeur pour les parcours d'eau, ouvertes en cliquant l'objet sur la carte : GAME.site.water. Les montées et descentes viennent d'OSM ; ici ce qu'OSM ne dit pas. */
(function () {
  let X = null; const $ = id => document.getElementById(id);
  const NB = [['boats', 'Nombre de bateaux', 1, 'n'], ['boat.seats', 'Places par bateau', 1, 'b'], ['boat.len', 'Longueur d\'un bateau (m)', .1, 'b'], ['boat.width', 'Largeur d\'un bateau (m)', .1, 'b'], ['current', 'Vitesse du courant (m/s)', .1, 'c'],
    ['stationSpeed', 'Vitesse en gare (m/s)', .05, 'St'], ['channel', 'Largeur d\'eau (m)', .1, 'c']];
  const EN = { boats: 'boats', 'boat.seats': 'seats', 'boat.len': 'len', 'boat.width': 'width', current: 'current', stationSpeed: 'station', channel: 'channel' };
  // types de bateau : [clé, libellé, SITE.water.boat] ; choisir un type remplit places et dimensions (ESTIMÉES), réglables ensuite
  const TYPES_B = [['barque', 'bûche : barque en bois', { shape: 'buche', look: 'barque', len: 3.2, width: 1.3, seats: 4, rows: [1] }], ['tronc', 'bûche : tronc d\'arbre creusé', { shape: 'buche', look: 'tronc', len: 3.6, width: 1.3, seats: 4, rows: [1] }], ['menhir', 'bûche : menhir couché sur des rondins', { shape: 'buche', look: 'menhir', len: 4, width: 1.3, seats: 5, rows: [3, 2] }],
    ['large', 'grande barque, rangées de front', { shape: 'buche', look: 'large', len: 5.7, width: 2.5, seats: 20, cols: 4, col: '#b5532e', rows: [1] }], ['bouee', 'bouée ronde', { shape: 'bouee', look: 'barque', len: 2.4, width: 2.4, seats: 9, rows: [1] }]]; // rows [1] : total différent des places = réparties
  const ENTR = [['roues', 'roues de friction'], ['tapis', 'tapis noir'], ['planches', 'tapis à planches']]; // entraînement d'un lift, d'un frein ou de la gare (propriétaire 24/12)
  /* Local de maintenance (propriétaire, 24/12 : OSM ne sait pas décrire le local, son treuil et ses étagères) : site.water.atelier = {x, z, angle, w, d, places}. Sur la carte : glisser le local, un coin
     (taille) ou le rond (orientation). Le moteur coupe le tapis de la gare en deux en amont du point de treuil, qui suit le local. */
  const AT0 = { w: 10, d: 4, places: 6 }; let atG = null; // atG : glissement en cours {m, p0, o, v}
  const atDe = () => ((X.GM().site || {}).water || {}).atelier || (X.pth(X.E('SITE'), ['water', 'atelier'])), at = () => atG ? atG.v : atDe(), atEcrit = v => X.siteChange(s => { (s.water = s.water || {}).atelier = v; });
  const atPt = (a, l) => { const t = (a.angle || 0) * Math.PI / 180; return [a.x + l[0] * Math.cos(t) - l[1] * Math.sin(t), a.z + l[0] * Math.sin(t) + l[1] * Math.cos(t)]; }, atLoc = (a, p) => { const t = (a.angle || 0) * Math.PI / 180, x = p[0] - a.x, z = p[1] - a.z; return [x * Math.cos(t) + z * Math.sin(t), -x * Math.sin(t) + z * Math.cos(t)]; };
  const atW = a => a.w || AT0.w, atD = a => a.d || AT0.d, COINS = [[-1, -1], [1, -1], [1, 1], [-1, 1]], atRond = a => atPt(a, [0, atD(a) / 2 + 18 / X.E('cam').s]);
  // position de départ : le long de la gare, vers sa sortie, du côté opposé à la file (ESTIMÉE)
  function atNeuf() { return X.E(`(()=>{const f=frameAt((STATION.s0+aval(STATION.s0,STATION.s1)*.75)%L,mkF()),c=typeof QUAI!=='undefined'&&QUAI?Math.sign((QUAI.at(1,1)[0]-QUAI.at(1,0)[0])*f.R.x+(QUAI.at(1,1)[1]-QUAI.at(1,0)[1])*f.R.z):-1,l=Math.hypot(f.R.x,f.R.z)||1,k=-c*(EAU.channel/2+4)/l;return {x:Math.round((f.p.x+f.R.x*k)*100)/100,z:Math.round((f.p.z+f.R.z*k)*100)/100,angle:Math.round(Math.atan2(f.T.z,f.T.x)*1800/Math.PI)/10};})()`); }
  // bâtiment OSM sous le milieu du local : emprise orientée sur son plus long côté
  function atBati(a) { const B = X.E('OSM.feats').filter(f => f.c && /^building=/.test(f.k) && !/=roof$/.test(f.k) && X.E('pipXZ')(f.p, a.x, a.z)); if (!B.length) return null; const air = P => Math.abs(P.reduce((n, p, i) => { const q = P[(i + 1) % P.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0)), P = B.sort((m, n) => air(m.p) - air(n.p))[0].p;
    let L = 0, g = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; g = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
    const c = Math.cos(g), s = Math.sin(g), U = P.map(p => p[0] * c + p[1] * s), V = P.map(p => p[1] * c - p[0] * s), u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V), mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    return { x: X.R2(mu * c - mv * s), z: X.R2(mu * s + mv * c), angle: X.R2(g * 180 / Math.PI), w: X.R2(X.clamp(u1 - u0, 4, 40)), d: X.R2(X.clamp(v1 - v0, 2, 20)) }; }
  function atHTML(a) { return [['places', 'Places de stockage (étagères)', 1, a.places || AT0.places], ['w', 'Longueur (m)', .1, atW(a)], ['d', 'Profondeur (m)', .1, atD(a)], ['angle', 'Orientation (degrés)', 1, a.angle || 0]].map(([k, l, st, v]) => ligne(l, '<input type="number" step="' + st + '" data-at="' + k + '" value="' + v + '">')).join('') +
    '<div class="row"><button id="atBati">Caler sur le bâtiment OSM</button><button id="atSup">Supprimer</button></div>' + (X.E('!ATL') ? '<p class="note err">Local trop près du tapis ou gare trop courte : il n\'est pas utilisé.</p>' : '') +
    '<p class="note">Glissez le local sur la carte ; un coin change sa taille, le rond son orientation. Deux parties sous la poutre : réparation (un bateau) côté tapis, stockage au fond. Un treuil sur une poutre perpendiculaire au parcours prend le bateau en face, et le tapis de la gare est coupé en deux juste avant (trait bleu). Aucun toit n\'est ajouté : seul un bâtiment d\'OSM peut le couvrir. Durées, usure et prix estimés.</p>'; }
  /* Chaque objet se règle dans la fenêtre ouverte en le cliquant sur la carte (propriétaire, 29/12 ; plus de panneau « Bateaux » à droite) : sélection {t: 'secEau', id} avec
     id = F1… (frein), Lift1…, St (gare), bateau, canal ou atelier. Les réglages d'un bateau valent pour tous. */
  const choix = (id, v, o) => '<select id="' + id + '">' + o.map(([k, n]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>';
  const ligne = (l, c) => '<div class="fld' + (/^<select/.test(c) ? ' large' : '') + '"><span>' + l + '</span>' + c + '</div>', nombres = (g, eau) => NB.filter(q => q[3] === g).map(([k, l, st]) => ligne(l, '<input type="number" step="' + st + '" data-eau="' + k + '" value="' + eau[EN[k]] + '">')).join('');
  const OUVRE = '<div class="row"><button id="eauScripts">Scripts et capteurs</button></div>';
  function freinHTML(k) { const [adm, t, sc] = X.E('[FREINS[' + k + '].adm,typeFrein(' + k + '),scrCompile().F.has("F' + (k + 1) + '")]'), dep = X.E('departs()');
    return ligne('Entraînement', choix('eauT', t, ENTR.concat([['garnitures', 'garnitures le long du canal']]))) + (dep === 'scripts' ? '' : ligne('Bateaux admis après ce frein', '<input type="number" step="1" min="1" max="9" id="eauF" value="' + adm + '">')) +
      ligne('Départ de tous les freins', choix('eauDep', dep, [['cantons', 'par cantons (nombre de bateaux)'], ['scripts', 'par scripts et capteurs']])) + '<p class="note">' + (dep === 'cantons' ? 'Un frein laisse partir un bateau s\'il y a de la place jusqu\'au frein suivant. Tous les scripts sont arrêtés.' :
        (sc ? '' : '<b>Aucun script ne commande ce frein : il laisse passer tous les bateaux.</b> ') + 'Vos scripts activent et désactivent les freins, pupitre en Auto. En Manuel, la règle des cantons revient.') + '</p>' + OUVRE; }
  const liftHTML = i => { const [b, v] = X.E("[SECT.filter(q=>q.t==='lift')[" + i + "].belt||'tapis',VL0[" + i + ']]'); return ligne('Entraînement', choix('eauM', b, ENTR)) + ligne('Vitesse (m/s)', '<input type="number" step=".1" id="eauV" value="' + v + '">') + OUVRE; };
  function gareHTML(eau) { const buche = eau.shape === 'buche', tg = X.E('typeGare()');
    return (buche ? ligne('Fonctionnement', choix('eauGare', eau.arret ? eau.envoi ? 'operateur' : 'arret' : 'marche', [['marche', 'tapis en marche, envoi par l\'opérateur'], ['arret', 'bateau à l\'arrêt, portillons'], ['operateur', 'bateau à l\'arrêt, envoi par l\'opérateur']])) : '') +
      ligne('Entraînement', choix('eauTG', tg, (tg === 'canal' || eau.arret || !buche ? [['canal', 'eau du canal']] : []).concat(ENTR))) + nombres('St', eau) + '<div class="row"><button id="eauQuai">Quai et zone d\'attente</button></div>' +
      (buche && !eau.arret && !atDe() ? '<div class="row"><button id="atAdd">Ajouter un local de maintenance et son treuil</button></div><p class="note">Sans local, les bateaux ne s\'usent pas et ne se révisent pas.</p>' : ''); }
  function bateauHTML(eau, s) { const propre = X.E('!EAU.look&&!!(SITE.draw&&SITE.draw.bateau)'), buche = eau.shape === 'buche';
    // places des bûches : réparties sur la longueur, ou serrées en deux groupes avec une séparation (de l'avant vers l'arrière)
    const n = eau.seats, rg = X.E('RANGS?SITE.water.boat.rows.join("+"):""'), LG = [['', 'réparties']].concat(Array.from({ length: n - 1 }, (x, i) => [(n - 1 - i) + '+' + (i + 1), (n - 1 - i) + ' devant, ' + (i + 1) + ' derrière']));
    if (!LG.some(q => q[0] === rg)) LG.push([rg, rg.split('+').join(' + ')]);
    const z = s.sous && zoneDe(s.sous);
    return '<p class="note">Réglages communs à tous les bateaux.</p>' + nombres('n', eau) + ligne('Type de bateau', choix('eauType', propre ? 'propre' : buche ? eau.look || 'barque' : 'bouee', (propre ? [['propre', 'propre au jeu']] : []).concat(TYPES_B))) +
      (eau.look === 'large' ? ligne('Couleur de la coque', '<input type="color" id="eauCol" value="' + (eau.col || '#b5532e') + '">') : '') + nombres('b', eau) + (eau.cols > 1 ? ligne('Places de front', '<input type="number" step="1" data-eau="boat.cols" value="' + eau.cols + '">') : '') +
      (buche && !(eau.cols > 1) ? ligne('Places', choix('eauRangs', rg, LG)) : '') + (z ? '<div class="row"><button id="eauSous">Régler dessous : ' + z.name + '</button></div>' : ''); }
  let ZN = null, CN = null; // zones nommées et tracé du canal, relus à chaque panel()
  const zones = () => ZN || (ZN = JSON.parse(X.E('JSON.stringify(tronconsNommes())'))), zoneDe = id => zones().find(z => z.id === id);
  const canal = () => CN || (CN = JSON.parse(X.E('JSON.stringify(Array.from({length:Math.ceil(L)+1},(_,i)=>{const p=frameAt(Math.min(i,L-.01),mkF()).p;return [p.x,p.z];}))')));
  const coques = () => JSON.parse(X.E('JSON.stringify(bateaux.filter(o=>!absent(o)).map(o=>[0,.25,.5,.75,1].map(k=>{const p=frameAt((o.s-EAU.len*k+L)%L,mkF()).p;return [p.x,p.z];})))'));
  const pres = (Q, p, w) => Q.some((b, i) => { if (!i) return false; const a = Q[i - 1], vx = b[0] - a[0], vz = b[1] - a[1], t = X.clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (vx * vx + vz * vz || 1e-9), 0, 1); return Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]) < w; });
  const S0 = () => { const s = X.getSel(); return s && s.t === 'secEau' ? s : null; }, no = id => +id.replace(/\D/g, '') - 1;
  function selHTML() { const s = S0(), id = s && s.id, eau = X.E('EAU'), z = id && zoneDe(id), a = atDe(), T = (t, h) => '<div><b>' + t + '</b></div>' + h;
    if (id === 'atelier' && a) return T('Local de maintenance', atHTML(a)); if (id === 'bateau') return T('Bateaux', bateauHTML(eau, s));
    if (id === 'canal') return T('Canal', nombres('c', eau) + '<p class="note">Montées, descentes, freins et gare se corrigent dans OSM. Valeurs estimées tant qu\'elles ne sont pas réglées.</p>');
    return !z ? '<span class="err">Objet introuvable.</span>' : T(z.name, id === 'St' ? gareHTML(eau) : id[0] === 'F' ? freinHTML(no(id)) : liftHTML(no(id))); }
  function selBind(x) { X = x; const s = S0(), B = $('selBox'); if (!s) return; const id = s.id, k = String(no(id || '')), on = (i, f) => { const e = $(i); if (e) e[e.tagName === 'BUTTON' ? 'onclick' : 'onchange'] = f; }, va = v => { X.setSel(v); X.panel(); X.openSel(); };
    const pose = (p, min) => e => { const v = +e.target.value; if (v > 0 && !(min && v < min)) X.setSite(p, v); else X.panelLite(); };
    on('eauT', e => X.setSite(['water', 'brakes', k], e.target.value)); on('eauF', e => { const v = Math.round(+e.target.value); if (v > 0) X.setSite(['water', 'cantons', k], v); else X.panelLite(); }); on('eauDep', e => X.setSite(['water', 'departs'], e.target.value));
    on('eauM', e => X.setSite(['water', 'belts', k], e.target.value)); on('eauV', pose(['water', 'beltSpeeds', k])); on('eauScripts', () => va({ t: 'bloc', b: 'secScripts' }));
    on('eauGare', e => X.setSite(['water', 'station'], e.target.value)); on('eauQuai', () => va({ t: 'quai' }));
    on('eauTG', e => { if (e.target.value === 'canal' && !X.E('RIVIERE')) X.siteChange(o => X.delSite(o, ['water', 'stationBelt'])); else X.setSite(['water', 'stationBelt'], e.target.value); });
    on('eauType', e => { const T = TYPES_B.find(t => t[0] === e.target.value); if (T) X.siteChange(o => { (o.water = o.water || {}).boat = JSON.parse(JSON.stringify(T[2])); }); }); on('eauCol', e => X.setSite(['water', 'boat', 'col'], e.target.value));
    on('eauRangs', e => X.setSite(['water', 'boat', 'rows'], e.target.value ? e.target.value.split('+').map(Number) : [1])); on('eauSous', () => va({ t: 'secEau', id: s.sous }));
    for (const i of B.querySelectorAll('[data-eau]')) i.onchange = pose(['water', ...i.dataset.eau.split('.')]);
    on('atAdd', () => { const n = atNeuf(), v = atBati(n) || n; X.setSel({ t: 'secEau', id: 'atelier' }); X.focus(v.x, v.z); atEcrit(v); }); on('atSup', () => { X.closeSel(); X.setSel(null); X.siteChange(o => X.delSite(o, ['water', 'atelier'])); });
    on('atBati', () => { const a = atDe(), v = atBati(a); if (v) atEcrit(Object.assign({}, a, v)); });
    for (const i of B.querySelectorAll('[data-at]')) i.onchange = () => { const v = +i.value; if (isFinite(v) && (v > 0 || i.dataset.at === 'angle')) atEcrit(Object.assign({}, atDe(), { [i.dataset.at]: v })); else X.panelLite(); }; }
  let pan = null;
  T2ZEditeur.section({ id: 'secEau', panel(x) { X = x; ZN = CN = null; }, selHTML(x) { X = x; return selHTML(); }, selBind,
    // bateau, puis frein, lift ou gare, puis le reste du canal (après les chemins et le quai)
    hitBas(p, tol, x) { X = x; const eau = X.E('EAU'), w = Math.max(tol, eau.channel / 2), z = zones().find(z => pres(z.pts, p, w)), rend = (id, m) => ({ t: 'secEau', id, m, p, sous: id === 'bateau' && z ? z.id : undefined });
      return coques().some(Q => pres(Q, p, Math.max(tol * .6, eau.width / 2))) ? rend('bateau', 'z') : z ? rend(z.id, 'z') : pres(canal(), p, w) ? rend('canal', 'gp') : null; },
    hit(p, tol, x) { X = x; const a = at(); if (!a) return; const r = atRond(a), prend = m => { atG = { m, p0: p, o: Object.assign({}, a), v: Object.assign({}, a) }; return { t: 'secEau', id: 'atelier', m }; };
      if (Math.hypot(p[0] - r[0], p[1] - r[1]) < tol) return prend('rot'); for (let i = 0; i < 4; i++) { const q = atPt(a, [COINS[i][0] * atW(a) / 2, COINS[i][1] * atD(a) / 2]); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol) return prend('c' + i); }
      const l = atLoc(a, p); if (Math.abs(l[0]) < atW(a) / 2 && Math.abs(l[1]) < atD(a) / 2) return prend('move'); },
    drag(p, x) { X = x; if (!atG) { const s = S0(); if (!pan) { pan = s && s.p ? s.p : p; X.E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = X.E('cam'); c.x -= p[0] - pan[0]; c.z -= p[1] - pan[1]; return; } // glisser depuis un objet fixe : déplace la carte
      const { m, p0, o, v } = atG, R2 = X.R2; if (m === 'move') { v.x = R2(o.x + p[0] - p0[0]); v.z = R2(o.z + p[1] - p0[1]); }
      else if (m === 'rot') v.angle = Math.round(((Math.atan2(p[1] - o.z, p[0] - o.x) * 180 / Math.PI - 90 + 540) % 360 - 180) * 10) / 10;
      else { const l = atLoc(o, p); v.w = R2(X.clamp(Math.abs(l[0]) * 2, 4, 40)); v.d = R2(X.clamp(Math.abs(l[1]) * 2, 2, 20)); } }, // coin : autour du milieu
    end(d, x) { X = x; const g = atG; atG = null; pan = null; if (g) atEcrit(g.v); },
    tap(d, x) { X = x; atG = null; pan = null; },
    draw(P, oc, x) { X = x; const sc = X.E('cam').s, W0 = Math.max(3, 1.1 * sc); // freins, lifts et gare nommés (propriétaire, 29/12), même dessin que les zones des trains
      const s0 = S0(), trait = (L, w, d) => { oc.save(); oc.strokeStyle = '#f2c14e'; oc.lineWidth = w; oc.setLineDash(d || []); oc.beginPath(); L.forEach((q, i) => { const a = P(q[0], q[1]); i ? oc.lineTo(a[0], a[1]) : oc.moveTo(a[0], a[1]); }); oc.stroke(); oc.restore(); };
      if (s0 && s0.id === 'canal') trait(canal(), 2, [8, 5]); if (s0 && s0.id === 'bateau') for (const Q of coques()) trait(Q, 2.5); if (s0 && zoneDe(s0.id)) trait(zoneDe(s0.id).pts, W0 * .8);
      for (const z of zones()) { const Q = z.pts.map(q => P(q[0], q[1])), m = Q[Math.floor(Q.length / 2)]; oc.save(); oc.globalAlpha = .45; oc.strokeStyle = z.id[0] === 'F' ? '#d08a3a' : '#8fa3b8'; oc.lineWidth = W0 * .8; oc.beginPath(); Q.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1;
        if (sc > 2.2) { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(z.name, m[0] + 8, m[1] - 6); oc.fillStyle = z.id[0] === 'F' ? '#e0a060' : '#c9d6e4'; oc.fillText(z.name, m[0] + 8, m[1] - 6); } oc.restore(); }
      const a = at(); if (!a) return; const s = X.getSel(), on = !!atG || !!(s && s.t === 'secEau' && s.id === 'atelier'), C = COINS.map(c => P(...atPt(a, [c[0] * atW(a) / 2, c[1] * atD(a) / 2])));
      oc.strokeStyle = '#7db7e8'; oc.lineWidth = on ? 2.5 : 1.2; oc.setLineDash(on ? [] : [5, 4]); oc.beginPath(); C.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.stroke(); oc.setLineDash([]);
      if (!atG) { const j = X.E('ATL?(()=>{const f=frameAt(ATL.coupe,mkF()),l=Math.hypot(f.R.x,f.R.z)||1,k=(EAU.channel/2+.6)/l;return [[f.p.x-f.R.x*k,f.p.z-f.R.z*k],[f.p.x+f.R.x*k,f.p.z+f.R.z*k]];})():null'); if (j) { const m = P(...j[0]), n = P(...j[1]); oc.lineWidth = 3; oc.beginPath(); oc.moveTo(m[0], m[1]); oc.lineTo(n[0], n[1]); oc.stroke(); } } // coupure du tapis
      if (!on) return; const b = P(...atPt(a, [0, atD(a) / 2])), r = P(...atRond(a)); oc.lineWidth = 1.5; oc.beginPath(); oc.moveTo(b[0], b[1]); oc.lineTo(r[0], r[1]); oc.stroke(); oc.fillStyle = '#7db7e8'; oc.beginPath(); oc.arc(r[0], r[1], 6, 0, 7); oc.fill();
      oc.fillStyle = '#fff'; for (const q of C) oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); } });
})();
