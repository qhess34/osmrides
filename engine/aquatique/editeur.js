'use strict';
/* Panneau « Bateaux » de l'éditeur (parcours d'eau) : GAME.site.water. Les montées et descentes viennent d'OSM ; ici ce qu'OSM ne dit pas. */
(function () {
  let X = null; const $ = id => document.getElementById(id);
  const NB = [['boats', 'Nombre de bateaux', 1], ['boat.seats', 'Places par bateau', 1], ['boat.len', 'Longueur d\'un bateau (m)', .1], ['boat.width', 'Largeur d\'un bateau (m)', .1], ['current', 'Vitesse du courant (m/s)', .1], ['belt', 'Vitesse des lifts (m/s)', .1],
    ['stationSpeed', 'Vitesse en gare (m/s)', .05], ['channel', 'Largeur d\'eau (m)', .1]];
  const EN = { boats: 'boats', 'boat.seats': 'seats', 'boat.len': 'len', 'boat.width': 'width', current: 'current', belt: 'belt', stationSpeed: 'station', channel: 'channel' };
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
  function atHTML() { const a = atDe(); return '<h4>Local de maintenance</h4>' + (!a ? '<div class="row"><button id="atAdd">Ajouter le local et son treuil</button></div><p class="note">Sans local, les bateaux ne s\'usent pas et ne se révisent pas.</p>' :
    [['places', 'Places de stockage (étagères)', 1, a.places || AT0.places], ['w', 'Longueur (m)', .1, atW(a)], ['d', 'Profondeur (m)', .1, atD(a)], ['angle', 'Orientation (degrés)', 1, a.angle || 0]].map(([k, l, st, v]) => '<div class="fld"><span>' + l + '</span><input type="number" step="' + st + '" data-at="' + k + '" value="' + v + '"></div>').join('') +
    '<div class="row"><button id="atVoir">Voir sur la carte</button><button id="atBati">Caler sur le bâtiment OSM</button><button id="atSup">Supprimer</button></div>' + (X.E('!ATL') ? '<p class="note err">Local trop près du tapis ou gare trop courte : il n\'est pas utilisé.</p>' : '') +
    '<p class="note">Glissez le local sur la carte ; un coin change sa taille, le rond son orientation. Deux parties sous la poutre : réparation (un bateau) côté tapis, stockage au fond. Un treuil sur une poutre perpendiculaire au parcours prend le bateau en face, et le tapis de la gare est coupé en deux juste avant (trait bleu). Aucun toit n\'est ajouté : seul un bâtiment d\'OSM peut le couvrir. Durées, usure et prix estimés.</p>'); }
  function atBind(B) { const a = atDe(), voir = v => { X.setSel({ t: 'secEau', id: 'atelier' }); X.focus(v.x, v.z); }; if ($('atAdd')) $('atAdd').onclick = () => { const n = atNeuf(), v = atBati(n) || n; atEcrit(v); voir(v); }; if (!$('atSup')) return;
    $('atSup').onclick = () => { X.setSel(null); X.siteChange(s => X.delSite(s, ['water', 'atelier'])); }; $('atVoir').onclick = () => voir(a); $('atBati').onclick = () => { const v = atBati(a); if (v) atEcrit(Object.assign({}, a, v)); };
    for (const i of B.querySelectorAll('[data-at]')) i.onchange = () => { const v = +i.value; if (isFinite(v) && (v > 0 || i.dataset.at === 'angle')) atEcrit(Object.assign({}, a, { [i.dataset.at]: v })); }; }
  function panel(x) {
    X = x; const B = $('eauBox'); if (!B) return;
    const eau = X.E('EAU'), montees = X.E("SECT.filter(q=>q.t==='lift').map(q=>q.belt||'tapis')"), vit = X.E('VL0');
    const choix = (id, v, o) => '<select id="' + id + '">' + o.map(([k, n]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>';
    // places des bûches : réparties sur la longueur, ou serrées en deux groupes avec une séparation (de l'avant vers l'arrière)
    const n = eau.seats, rg = X.E('RANGS?SITE.water.boat.rows.join("+"):""'), LG = [['', 'réparties']].concat(Array.from({ length: n - 1 }, (x, i) => [(n - 1 - i) + '+' + (i + 1), (n - 1 - i) + ' devant, ' + (i + 1) + ' derrière']));
    if (!LG.some(q => q[0] === rg)) LG.push([rg, rg.split('+').join(' + ')]);
    const propre = X.E('!EAU.look&&!!(SITE.draw&&SITE.draw.bateau)'), buche = eau.shape === 'buche', tg = X.E('typeGare()');
    B.innerHTML = '<div class="fld"><span>Type de bateau</span>' + choix('eauType', propre ? 'propre' : buche ? eau.look || 'barque' : 'bouee', (propre ? [['propre', 'propre au jeu']] : []).concat(TYPES_B)) + '</div>' +
      (eau.look === 'large' ? '<div class="fld"><span>Couleur de la coque</span><input type="color" id="eauCol" value="' + (eau.col || '#b5532e') + '"></div>' : '') + (eau.cols > 1 ? '<div class="fld"><span>Places de front</span><input type="number" step="1" data-eau="boat.cols" value="' + eau.cols + '"></div>' : '') +
      (buche && X.E('!!STATION') ? '<div class="fld"><span>Gare</span>' + choix('eauGare', eau.arret ? eau.envoi ? 'operateur' : 'arret' : 'marche', [['marche', 'tapis en marche, envoi par l\'opérateur'], ['arret', 'bateau à l\'arrêt, portillons'], ['operateur', 'bateau à l\'arrêt, envoi par l\'opérateur']]) + '</div>' : '') +
      (X.E('!!STATION') ? '<div class="fld"><span>Entraînement en gare</span>' + choix('eauTG', tg, (tg === 'canal' || eau.arret || !buche ? [['canal', 'eau du canal']] : []).concat(ENTR)) + '</div>' : '') +
      (X.E('FREINS.length') ? '<div class="fld"><span>Départ des freins</span>' + choix('eauDep', X.E('departs()'), [['cantons', 'par cantons (nombre de bateaux)'], ['scripts', 'par scripts et capteurs']]) + '</div><p class="note">' + (X.E('departs()') === 'cantons' ? 'Un frein laisse partir un bateau s\'il y a de la place jusqu\'au frein suivant. Tous les scripts sont arrêtés.' : 'Vos scripts activent et désactivent les freins, pupitre en Auto. En Manuel, la règle des cantons revient.') + '</p>' : '') +
      X.E('FREINS.map((f,k)=>[f.adm,typeFrein(k),scrCompile().F.has("F"+(k+1))])').map(([v, t, sc], k) => '<div class="fld"><span>Frein ' + (k + 1) + '</span>' + choix('eauT' + k, t, ENTR.concat([['garnitures', 'garnitures le long du canal']])) + '</div>' + (X.E('departs()') === 'scripts' ? (sc ? '' : '<p class="note">Frein ' + (k + 1) + ' : aucun script ne le commande, il laisse passer tous les bateaux.</p>') : '<div class="fld"><span>Bateaux admis après le frein ' + (k + 1) + '</span><input type="number" step="1" min="1" max="9" id="eauF' + k + '" value="' + v + '"></div>')).join('') +
      (buche && !(eau.cols > 1) ? '<div class="fld"><span>Places</span>' + choix('eauRangs', rg, LG) + '</div>' : '') +
      NB.map(([k, l, st]) => '<div class="fld"><span>' + l + '</span><input type="number" step="' + st + '" data-eau="' + k + '" value="' + eau[EN[k]] + '"></div>').join('') +
      montees.map((s, i) => '<div class="fld"><span>Lift ' + (i + 1) + '</span>' + choix('eauM' + i, s, ENTR) + '</div><div class="fld"><span>Vitesse du lift ' + (i + 1) + ' (m/s)</span><input type="number" step=".1" id="eauV' + i + '" value="' + vit[i] + '"></div>').join('') +
      (buche && !eau.arret && X.E('!!STATION') ? atHTML() : '') +
      '<p class="note">Valeurs estimées tant qu\'elles ne sont pas réglées. Gare, montées et descentes se corrigent dans OSM.</p>';
    $('eauType').onchange = e => { const T = TYPES_B.find(t => t[0] === e.target.value); if (T) X.siteChange(s => { (s.water = s.water || {}).boat = JSON.parse(JSON.stringify(T[2])); }); };
    atBind(B);
    if ($('eauCol')) $('eauCol').onchange = e => X.setSite(['water', 'boat', 'col'], e.target.value);
    if ($('eauGare')) $('eauGare').onchange = e => X.setSite(['water', 'station'], e.target.value);
    if ($('eauTG')) $('eauTG').onchange = e => { if (e.target.value === 'canal' && !X.E('RIVIERE')) X.siteChange(s => X.delSite(s, ['water', 'stationBelt'])); else X.setSite(['water', 'stationBelt'], e.target.value); };
    if ($('eauDep')) $('eauDep').onchange = e => X.setSite(['water', 'departs'], e.target.value);
    for (let k = 0; $('eauT' + k); k++) $('eauT' + k).onchange = e => X.setSite(['water', 'brakes', String(k)], e.target.value);
    for (const i of B.querySelectorAll('[id^=eauF]')) { const k = i.id.slice(4); i.onchange = e => { const v = Math.round(+e.target.value); if (v > 0) X.setSite(['water', 'cantons', k], v); }; }
    if ($('eauRangs')) $('eauRangs').onchange = e => X.setSite(['water', 'boat', 'rows'], e.target.value ? e.target.value.split('+').map(Number) : [1]);
    for (const i of B.querySelectorAll('[data-eau]')) i.onchange = () => { const v = +i.value; if (v > 0) X.setSite(['water', ...i.dataset.eau.split('.')], v); panel(X); };
    montees.forEach((s, i) => { $('eauM' + i).onchange = e => X.setSite(['water', 'belts', String(i)], e.target.value);
      $('eauV' + i).onchange = e => { const v = +e.target.value; if (v > 0) X.setSite(['water', 'beltSpeeds', String(i)], v); panel(X); }; });
  }
  T2ZEditeur.section({ id: 'secEau', titre: 'Bateaux', avant: 'secAcces', box: 'eauBox', panel,
    hit(p, tol, x) { X = x; const a = at(); if (!a) return; const r = atRond(a), prend = m => { atG = { m, p0: p, o: Object.assign({}, a), v: Object.assign({}, a) }; return { t: 'secEau', id: 'atelier', m }; };
      if (Math.hypot(p[0] - r[0], p[1] - r[1]) < tol) return prend('rot'); for (let i = 0; i < 4; i++) { const q = atPt(a, [COINS[i][0] * atW(a) / 2, COINS[i][1] * atD(a) / 2]); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol) return prend('c' + i); }
      const l = atLoc(a, p); if (Math.abs(l[0]) < atW(a) / 2 && Math.abs(l[1]) < atD(a) / 2) return prend('move'); },
    drag(p, x) { X = x; if (!atG) return; const { m, p0, o, v } = atG, R2 = X.R2; if (m === 'move') { v.x = R2(o.x + p[0] - p0[0]); v.z = R2(o.z + p[1] - p0[1]); }
      else if (m === 'rot') v.angle = Math.round(((Math.atan2(p[1] - o.z, p[0] - o.x) * 180 / Math.PI - 90 + 540) % 360 - 180) * 10) / 10;
      else { const l = atLoc(o, p); v.w = R2(X.clamp(Math.abs(l[0]) * 2, 4, 40)); v.d = R2(X.clamp(Math.abs(l[1]) * 2, 2, 20)); } }, // coin : autour du milieu
    end(d, x) { X = x; const g = atG; atG = null; if (g) atEcrit(g.v); },
    tap(d, x) { X = x; atG = null; },
    draw(P, oc, x) { X = x; const sc = X.E('cam').s, W0 = Math.max(3, 1.1 * sc); // freins, lifts et gare nommés (propriétaire, 29/12), même dessin que les zones des trains
      for (const z of X.E('tronconsNommes()')) { const Q = z.pts.map(q => P(q[0], q[1])), m = Q[Math.floor(Q.length / 2)]; oc.save(); oc.globalAlpha = .45; oc.strokeStyle = z.id[0] === 'F' ? '#d08a3a' : '#8fa3b8'; oc.lineWidth = W0 * .8; oc.beginPath(); Q.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1;
        if (sc > 2.2) { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(z.name, m[0] + 8, m[1] - 6); oc.fillStyle = z.id[0] === 'F' ? '#e0a060' : '#c9d6e4'; oc.fillText(z.name, m[0] + 8, m[1] - 6); } oc.restore(); }
      const a = at(); if (!a) return; const s = X.getSel(), on = !!atG || !!(s && s.t === 'secEau'), C = COINS.map(c => P(...atPt(a, [c[0] * atW(a) / 2, c[1] * atD(a) / 2])));
      oc.strokeStyle = '#7db7e8'; oc.lineWidth = on ? 2.5 : 1.2; oc.setLineDash(on ? [] : [5, 4]); oc.beginPath(); C.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.closePath(); oc.stroke(); oc.setLineDash([]);
      if (!atG) { const j = X.E('ATL?(()=>{const f=frameAt(ATL.coupe,mkF()),l=Math.hypot(f.R.x,f.R.z)||1,k=(EAU.channel/2+.6)/l;return [[f.p.x-f.R.x*k,f.p.z-f.R.z*k],[f.p.x+f.R.x*k,f.p.z+f.R.z*k]];})():null'); if (j) { const m = P(...j[0]), n = P(...j[1]); oc.lineWidth = 3; oc.beginPath(); oc.moveTo(m[0], m[1]); oc.lineTo(n[0], n[1]); oc.stroke(); } } // coupure du tapis
      if (!on) return; const b = P(...atPt(a, [0, atD(a) / 2])), r = P(...atRond(a)); oc.lineWidth = 1.5; oc.beginPath(); oc.moveTo(b[0], b[1]); oc.lineTo(r[0], r[1]); oc.stroke(); oc.fillStyle = '#7db7e8'; oc.beginPath(); oc.arc(r[0], r[1], 6, 0, 7); oc.fill();
      oc.fillStyle = '#fff'; for (const q of C) oc.fillRect(q[0] - 5, q[1] - 5, 10, 10); },
    selHTML() { return '<div><b>Local de maintenance</b></div><p class="note">Glissez-le, tirez un coin ou tournez le rond. Places, dimensions et suppression : panneau « Bateaux ».</p>'; } });
})();
