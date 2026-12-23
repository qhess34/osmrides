'use strict';
/* Panneau « Bateaux » de l'éditeur (parcours d'eau) : GAME.site.water. Les montées et descentes viennent d'OSM ; ici ce qu'OSM ne dit pas. */
(function () {
  let X = null; const $ = id => document.getElementById(id);
  const NB = [['boats', 'Nombre de bateaux', 1], ['boat.seats', 'Places par bateau', 1], ['boat.len', 'Longueur d\'un bateau (m)', .1], ['boat.width', 'Largeur d\'un bateau (m)', .1], ['current', 'Vitesse du courant (m/s)', .1], ['belt', 'Vitesse des lifts (m/s)', .1],
    ['stationSpeed', 'Vitesse du tapis de la gare (m/s)', .05], ['channel', 'Largeur d\'eau (m)', .1]];
  const EN = { boats: 'boats', 'boat.seats': 'seats', 'boat.len': 'len', 'boat.width': 'width', current: 'current', belt: 'belt', stationSpeed: 'station', channel: 'channel' };
  // types de bateau : [clé, libellé, SITE.water.boat] ; choisir un type remplit places et dimensions (ESTIMÉES), réglables ensuite
  const TYPES_B = [['barque', 'bûche : barque en bois', { shape: 'buche', look: 'barque', len: 3.2, width: 1.3, seats: 4, rows: [1] }], ['tronc', 'bûche : tronc d\'arbre creusé', { shape: 'buche', look: 'tronc', len: 3.6, width: 1.3, seats: 4, rows: [1] }], ['menhir', 'bûche : menhir couché sur des rondins', { shape: 'buche', look: 'menhir', len: 4, width: 1.3, seats: 5, rows: [3, 2] }],
    ['bouee', 'bouée ronde', { shape: 'bouee', look: 'barque', len: 2.4, width: 2.4, seats: 9, rows: [1] }]]; // rows [1] : total différent des places = réparties
  function panel(x) {
    X = x; const B = $('eauBox'); if (!B) return;
    const eau = X.E('EAU'), montees = X.E("SECT.filter(q=>q.t==='lift').map(q=>q.belt||'tapis')"), vit = X.E('VL0');
    const choix = (id, v, o) => '<select id="' + id + '">' + o.map(([k, n]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>';
    // places des bûches : réparties sur la longueur, ou serrées en deux groupes avec une séparation (de l'avant vers l'arrière)
    const n = eau.seats, rg = X.E('RANGS?SITE.water.boat.rows.join("+"):""'), LG = [['', 'réparties']].concat(Array.from({ length: n - 1 }, (x, i) => [(n - 1 - i) + '+' + (i + 1), (n - 1 - i) + ' devant, ' + (i + 1) + ' derrière']));
    if (!LG.some(q => q[0] === rg)) LG.push([rg, rg.split('+').join(' + ')]);
    const propre = X.E('!EAU.look&&!!(SITE.draw&&SITE.draw.bateau)'), buche = eau.shape === 'buche';
    B.innerHTML = '<div class="fld"><span>Type de bateau</span>' + choix('eauType', propre ? 'propre' : buche ? eau.look || 'barque' : 'bouee', (propre ? [['propre', 'propre au jeu']] : []).concat(TYPES_B)) + '</div>' +
      (buche ? '<div class="fld"><span>Places</span>' + choix('eauRangs', rg, LG) + '</div>' : '') +
      NB.map(([k, l, st]) => '<div class="fld"><span>' + l + '</span><input type="number" step="' + st + '" data-eau="' + k + '" value="' + eau[EN[k]] + '"></div>').join('') +
      montees.map((s, i) => '<div class="fld"><span>Lift ' + (i + 1) + '</span>' + choix('eauM' + i, s, [['tapis', 'tapis noir'], ['planches', 'tapis à planches']]) + '</div><div class="fld"><span>Vitesse du lift ' + (i + 1) + ' (m/s)</span><input type="number" step=".1" id="eauV' + i + '" value="' + vit[i] + '"></div>').join('') +
      '<p class="note">Valeurs estimées tant qu\'elles ne sont pas réglées. Gare, montées et descentes se corrigent dans OSM.</p>';
    $('eauType').onchange = e => { const T = TYPES_B.find(t => t[0] === e.target.value); if (T) X.siteChange(s => { (s.water = s.water || {}).boat = JSON.parse(JSON.stringify(T[2])); }); };
    if (buche) $('eauRangs').onchange = e => X.setSite(['water', 'boat', 'rows'], e.target.value ? e.target.value.split('+').map(Number) : [1]);
    for (const i of B.querySelectorAll('[data-eau]')) i.onchange = () => { const v = +i.value; if (v > 0) X.setSite(['water', ...i.dataset.eau.split('.')], v); panel(X); };
    montees.forEach((s, i) => { $('eauM' + i).onchange = e => X.setSite(['water', 'belts', String(i)], e.target.value);
      $('eauV' + i).onchange = e => { const v = +e.target.value; if (v > 0) X.setSite(['water', 'beltSpeeds', String(i)], v); panel(X); }; });
  }
  T2ZEditeur.section({ id: 'secEau', titre: 'Bateaux', avant: 'secAcces', box: 'eauBox', panel });
})();
