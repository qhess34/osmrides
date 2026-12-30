'use strict';
/* Fenêtres de l'éditeur pour les parcours d'eau, ouvertes en cliquant l'objet sur la carte : GAME.site.water. Les montées et descentes viennent d'OSM ; ici ce qu'OSM ne dit pas. */
(function () {
  let X = null, CH = null; const $ = id => document.getElementById(id), S = window.T2ZSchema, C = () => CH || (CH = window.T2ZChamps(() => X)); // champs communs avec les trains (engine/noyau/editeur-champs.js)
  // réglages en nombre : chemin dans SITE.water, libellé, pas, unité, onglet, valeur appliquée dans EAU
  const NB = [['boats', 'Nombre de bateaux', 1, '', 'n', 'boats'], ['boat.seats', 'Places par bateau', 1, '', 'b', 'seats'], ['boat.len', 'Longueur d\'un bateau', .1, ' m', 'b', 'len'], ['boat.width', 'Largeur d\'un bateau', .1, ' m', 'b', 'width'],
    ['boat.cols', 'Places de front', 1, '', 'f', 'cols'], ['current', 'Vitesse du courant', .1, ' m/s', 'c', 'current'], ['stationSpeed', 'Vitesse en gare', .05, ' m/s', 'g', 'station'], ['channel', 'Largeur d\'eau', .1, ' m', 'c', 'channel']];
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
  /* Chaque objet se règle dans la fenêtre ouverte en le cliquant sur la carte (propriétaire, 29/12). Comme sur les trains, ce qui vaut pour toute l'attraction est dans la fenêtre « Attraction » à onglets
     (editor/ed/panneau.js) : Bateaux, Canal, Gare, ouverts par un clic sur un bateau, le canal ou la gare. Frein, lift et local de maintenance ont leur fenêtre : sélection {t: 'secEau', id} avec
     id = F1… (frein), Lift1… ou atelier. */
  const ONGLET = { bateau: 'bateaux', canal: 'canal', St: 'gare' };
  const ligne = (l, c) => '<div class="fld"><span>' + l + '</span>' + c + '</div>', DEF = 'défaut du moteur (estimé)', champ = f => C().champ(Object.assign({ orig: DEF }, f));
  const plateau = () => X.E('!!PLATEAU'); // gare à plateau tournant, lue dans OSM
  const nombres = (g, eau) => NB.filter(q => q[4] === g).map(([k, l, st, u, , e]) => champ({ p: ['water', ...k.split('.')], l: k === 'stationSpeed' && plateau() ? 'Vitesse du plateau (au bord)' : l, t: st === 1 ? 'int' : 'num', st, u, v: eau[e], lim: k === 'stationSpeed' && plateau() ? [.1, .8] : S.EAU[k.split('.').pop()] })).join('');
  // liste ; libre : écrite par lier(), pas telle quelle
  const choix = (id, chemin, l, v, o, libre, orig = DEF) => champ({ id, p: ['water', ...chemin], l, t: 'enum', o, v, libre, orig });
  const OUVRE = '<div class="row"><button id="eauScripts">Scripts et capteurs</button></div>';
  function freinHTML(k) { const [adm, t, sc] = X.E('[FREINS[' + k + '].adm,typeFrein(' + k + '),scrCompile().F.has("F' + (k + 1) + '")]'), dep = X.E('departs()');
    return choix('eauT', ['brakes', k], 'Entraînement', t, ENTR.concat([['garnitures', 'garnitures le long du canal']])) + (dep === 'scripts' ? '' : champ({ id: 'eauF', p: ['water', 'cantons', k], l: 'Bateaux admis après ce frein', t: 'int', v: adm, lim: [1, 9], orig: 'calculé (distance jusqu\'au frein suivant)' })) +
      choix('eauDep', ['departs'], 'Départ de tous les freins', dep, [['cantons', 'par cantons (nombre de bateaux)'], ['scripts', 'par scripts et capteurs']]) + '<p class="note">' + (dep === 'cantons' ? 'Un frein laisse partir un bateau s\'il y a de la place jusqu\'au frein suivant. Tous les scripts sont arrêtés.' :
        (sc ? '' : '<b>Aucun script ne commande ce frein : il laisse passer tous les bateaux.</b> ') + 'Vos scripts activent et désactivent les freins, pupitre en Auto. En Manuel, la règle des cantons revient.') + '</p>' + OUVRE; }
  const liftHTML = i => { const [b, v] = X.E("[SECT.filter(q=>q.t==='lift')[" + i + "].belt||'tapis',VL0[" + i + ']]'); return choix('eauM', ['belts', i], 'Entraînement', b, ENTR) + champ({ id: 'eauV', p: ['water', 'beltSpeeds', i], l: 'Vitesse', t: 'num', st: .1, u: ' m/s', v, lim: S.EAU.belt }) + OUVRE; };
  function gareHTML() { if (plateau()) return '<p class="note">Plateau tournant lu dans OSM (disque au bord de la gare) : il entraîne les bouées, on monte et on descend en marche. Son diamètre se corrige dans OSM.</p>' + nombres('g', X.E('EAU'));
    const eau = X.E('EAU'), buche = eau.shape === 'buche', tg = X.E('typeGare()');
    return (buche ? choix('eauGare', ['station'], 'Fonctionnement', eau.arret ? eau.envoi ? 'operateur' : 'arret' : 'marche', [['marche', 'tapis en marche, envoi par l\'opérateur'], ['arret', 'bateau à l\'arrêt, portillons'], ['operateur', 'bateau à l\'arrêt, envoi par l\'opérateur']]) : '') +
      choix('eauTG', ['stationBelt'], 'Entraînement', tg, (tg === 'canal' || eau.arret || !buche ? [['canal', 'eau du canal']] : []).concat(ENTR), true) + nombres('g', eau) + '<div class="row"><button id="eauQuai">Quai et zone d\'attente</button></div>' +
      (buche && !eau.arret && !atDe() ? '<div class="row"><button id="atAdd">Ajouter un local de maintenance et son treuil</button></div><p class="note">Sans local, les bateaux ne s\'usent pas et ne se révisent pas.</p>' : ''); }
  function bateauHTML() { const eau = X.E('EAU'), s = X.getSel() || {}, propre = X.E('!EAU.look&&!!(SITE.draw&&SITE.draw.bateau)'), buche = eau.shape === 'buche';
    // places des bûches : réparties sur la longueur, ou serrées en deux groupes avec une séparation (de l'avant vers l'arrière)
    const n = eau.seats, rg = X.E('RANGS?SITE.water.boat.rows.join("+"):""'), LG = [['', 'réparties']].concat(Array.from({ length: n - 1 }, (x, i) => [(n - 1 - i) + '+' + (i + 1), (n - 1 - i) + ' devant, ' + (i + 1) + ' derrière']));
    if (!LG.some(q => q[0] === rg)) LG.push([rg, rg.split('+').join(' + ')]);
    const z = s.sous && zoneDe(s.sous);
    return '<p class="note">Réglages communs à tous les bateaux.</p>' + nombres('n', eau) + champ({ id: 'eauType', p: ['water', 'boat'], l: 'Type de bateau', t: 'enum', v: propre ? 'propre' : buche ? eau.look || 'barque' : 'bouee', o: (propre ? [['propre', 'propre au jeu']] : []).concat(TYPES_B), libre: true, orig: 'bateau du jeu' }) +
      (eau.look === 'large' ? C().couleur(['water', 'boat', 'col'], 'Couleur de la coque', eau.col || '#b5532e') : '') + nombres('b', eau) + (eau.cols > 1 ? nombres('f', eau) : '') +
      (buche && !(eau.cols > 1) ? choix('eauRangs', ['boat', 'rows'], 'Places', rg, LG, true, 'places du jeu') : '') + (z ? '<div class="row"><button id="eauSous">Régler dessous : ' + z.name + '</button></div>' : ''); }
  const canalHTML = () => nombres('c', X.E('EAU')) + (X.E('EAU.shape') === 'bouee' ? choix('eauGuide', ['guide'], 'Guide dans les virages', X.E('GUIDE') ? 'bois' : 'aucun', [['aucun', 'aucun'], ['bois', 'poutre ronde en bois']]) : '') + '<p class="note">Montées, descentes, freins et gare se corrigent dans OSM. Hauteurs : bouton « Hauteurs du circuit ». Valeurs estimées tant qu\'elles ne sont pas réglées.</p>';
  let ZN = null, CN = null; // zones nommées et tracé du canal, relus à chaque panel()
  const zones = () => ZN || (ZN = JSON.parse(X.E('JSON.stringify(tronconsNommes())'))), zoneDe = id => zones().find(z => z.id === id);
  const canal = () => CN || (CN = JSON.parse(X.E('JSON.stringify(Array.from({length:Math.ceil(L)+1},(_,i)=>{const p=frameAt(Math.min(i,L-.01),mkF()).p;return [p.x,p.z];}))')));
  const coques = () => JSON.parse(X.E('JSON.stringify(bateaux.filter(o=>!absent(o)).map(o=>[0,.25,.5,.75,1].map(k=>{const f=frameAt((o.s-EAU.len*k+L)%L,mkF()),n=(o.y||0)/(Math.hypot(f.R.x,f.R.z)||1);return [f.p.x+f.R.x*n,f.p.z+f.R.z*n];})))'));
  const pres = (Q, p, w) => Q.some((b, i) => { if (!i) return false; const a = Q[i - 1], vx = b[0] - a[0], vz = b[1] - a[1], t = X.clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / (vx * vx + vz * vz || 1e-9), 0, 1); return Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]) < w; });
  // sélection : objet de la carte (secEau) ou onglet qui le règle
  const S0 = () => { const s = X.getSel(); return s && s.t === 'secEau' ? s : null; }, idVu = () => { const s = X.getSel(), k = s && s.t === 'attr' && Object.keys(ONGLET).find(k => ONGLET[k] === s.tab); return k || (S0() || {}).id; }, no = id => +id.replace(/\D/g, '') - 1;
  function selHTML() { const s = S0(), id = s && s.id, z = id && zoneDe(id), a = atDe(), T = (t, h) => '<div><b>' + t + '</b></div>' + h;
    // bateau, canal, gare : le temps d'un appui sur la carte, fenêtre déjà ouverte (tap ouvre ensuite l'onglet)
    if (id === 'atelier' && a) return T('Local de maintenance', atHTML(a));
    return !z ? '<span class="err">Objet introuvable.</span>' : T(z.name, id === 'bateau' ? bateauHTML() : id === 'canal' ? canalHTML() : id === 'St' ? gareHTML() : id[0] === 'F' ? freinHTML(no(id)) : liftHTML(no(id))); }
  function lier(B) { const on = (i, f) => { const e = B.querySelector('#' + i); if (e) e[e.tagName === 'BUTTON' ? 'onclick' : 'onchange'] = f; }, va = v => { X.setSel(v); X.panel(); X.openSel(); }; C().lier(B);
    on('eauScripts', () => va({ t: 'bloc', b: 'secScripts' })); on('eauQuai', () => va({ t: 'quai' })); on('eauSous', () => va({ t: 'secEau', id: X.getSel().sous }));
    on('eauTG', e => { if (e.target.value === 'canal' && !X.E('RIVIERE')) X.siteChange(o => X.delSite(o, ['water', 'stationBelt'])); else X.setSite(['water', 'stationBelt'], e.target.value); });
    on('eauType', e => { const T = TYPES_B.find(t => t[0] === e.target.value); if (T) X.siteChange(o => { (o.water = o.water || {}).boat = JSON.parse(JSON.stringify(T[2])); }); });
    on('eauRangs', e => X.setSite(['water', 'boat', 'rows'], e.target.value ? e.target.value.split('+').map(Number) : [1]));
    on('atAdd', () => { const n = atNeuf(), v = atBati(n) || n; X.setSel({ t: 'secEau', id: 'atelier' }); X.focus(v.x, v.z); atEcrit(v); }); on('atSup', () => { X.closeSel(); X.setSel(null); X.siteChange(o => X.delSite(o, ['water', 'atelier'])); });
    on('atBati', () => { const a = atDe(), v = atBati(a); if (v) atEcrit(Object.assign({}, a, v)); });
    for (const i of B.querySelectorAll('[data-at]')) i.onchange = () => { const v = +i.value; if (isFinite(v) && (v > 0 || i.dataset.at === 'angle')) atEcrit(Object.assign({}, atDe(), { [i.dataset.at]: v })); else X.panelLite(); }; }
  let pan = null;
  T2ZEditeur.section({ id: 'secEau', panel(x) { X = x; ZN = CN = null; }, selHTML(x) { X = x; return selHTML(); }, selBind(x) { X = x; lier($('selBox')); },
    onglets(x) { X = x; return [{ id: 'bateaux', titre: 'Bateaux', ordre: 20, si: true, html: bateauHTML, bind: lier }, { id: 'canal', titre: 'Canal', ordre: 50, si: true, html: canalHTML, bind: lier }, { id: 'gare', titre: 'Gare', ordre: 70, si: !!zoneDe('St'), html: gareHTML, bind: lier }]; },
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
    tap(d, x) { X = x; atG = null; pan = null; if (ONGLET[d.id]) X.setSel({ t: 'attr', tab: ONGLET[d.id], sous: d.sous }); }, // clic : l'onglet de la fenêtre « Attraction »
    draw(P, oc, x) { X = x; const sc = X.E('cam').s, W0 = Math.max(3, 1.1 * sc); // freins, lifts et gare nommés (propriétaire, 29/12), même dessin que les zones des trains
      const vu = idVu(), trait = (L, w, d) => { oc.save(); oc.strokeStyle = '#f2c14e'; oc.lineWidth = w; oc.setLineDash(d || []); oc.beginPath(); L.forEach((q, i) => { const a = P(q[0], q[1]); i ? oc.lineTo(a[0], a[1]) : oc.moveTo(a[0], a[1]); }); oc.stroke(); oc.restore(); };
      if (vu === 'canal') trait(canal(), 2, [8, 5]); if (vu === 'bateau') for (const Q of coques()) trait(Q, 2.5); if (vu && zoneDe(vu)) trait(zoneDe(vu).pts, W0 * .8);
      for (const z of zones()) { const Q = z.pts.map(q => P(q[0], q[1])), m = Q[Math.floor(Q.length / 2)]; oc.save(); oc.globalAlpha = .45; oc.strokeStyle = z.id[0] === 'F' ? '#d08a3a' : '#8fa3b8'; oc.lineWidth = W0 * .8; oc.beginPath(); Q.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1;
        if (sc > 2.2) { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(z.name, m[0] + 8, m[1] - 6); oc.fillStyle = z.id[0] === 'F' ? '#e0a060' : '#c9d6e4'; oc.fillText(z.name, m[0] + 8, m[1] - 6); } oc.restore(); }
      const a = at(); if (!a) return; const s = X.getSel(), on = !!atG || !!(s && s.t === 'secEau' && s.id === 'atelier'), C = COINS.map(c => P(...atPt(a, [c[0] * atW(a) / 2, c[1] * atD(a) / 2])));
      oc.strokeStyle = '#7db7e8'; oc.lineWidth = on ? 2.5 : 1.2; oc.setLineDash(on ? [] : [5, 4]); oc.beginPath(); C.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.stroke(); oc.setLineDash([]);
      if (!atG) { const j = X.E('ATL?(()=>{const f=frameAt(ATL.coupe,mkF()),l=Math.hypot(f.R.x,f.R.z)||1,k=(EAU.channel/2+.6)/l;return [[f.p.x-f.R.x*k,f.p.z-f.R.z*k],[f.p.x+f.R.x*k,f.p.z+f.R.z*k]];})():null'); if (j) { const m = P(...j[0]), n = P(...j[1]); oc.lineWidth = 3; oc.beginPath(); oc.moveTo(m[0], m[1]); oc.lineTo(n[0], n[1]); oc.stroke(); } } // coupure du tapis
      if (!on) return; const b = P(...atPt(a, [0, atD(a) / 2])), r = P(...atRond(a)); oc.lineWidth = 1.5; oc.beginPath(); oc.moveTo(b[0], b[1]); oc.lineTo(r[0], r[1]); oc.stroke(); oc.fillStyle = '#7db7e8'; oc.beginPath(); oc.arc(r[0], r[1], 6, 0, 7); oc.fill();
      oc.fillStyle = '#fff'; for (const q of C) oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); } });
})();
