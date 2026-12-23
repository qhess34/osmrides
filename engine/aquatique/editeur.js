'use strict';
/* Panneau « Bateaux » de l'éditeur (parcours d'eau) : GAME.site.water. Les montées et descentes viennent d'OSM ; ici ce qu'OSM ne dit pas. */
(function () {
  let X = null; const $ = id => document.getElementById(id);
  const NB = [['boats', 'Nombre de bateaux', 1], ['boat.seats', 'Places par bateau', 1], ['current', 'Vitesse du courant (m/s)', .1], ['belt', 'Vitesse des lifts (m/s)', .1],
    ['stationSpeed', 'Vitesse du tapis de la gare (m/s)', .05], ['channel', 'Largeur d\'eau (m)', .1]];
  const EN = { boats: 'boats', 'boat.seats': 'seats', current: 'current', belt: 'belt', stationSpeed: 'station', channel: 'channel' };
  function panel(x) {
    X = x; const B = $('eauBox'); if (!B) return;
    const eau = X.E('EAU'), montees = X.E("SECT.filter(q=>q.t==='lift').map(q=>q.belt||'tapis')"), vit = X.E('VL0');
    const choix = (id, v, o) => '<select id="' + id + '">' + o.map(([k, n]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>';
    B.innerHTML = '<div class="fld"><span>Bateaux</span>' + choix('eauForme', eau.shape, [['buche', 'bûches'], ['bouee', 'bouées rondes']]) + '</div>' +
      NB.map(([k, l, st]) => '<div class="fld"><span>' + l + '</span><input type="number" step="' + st + '" data-eau="' + k + '" value="' + eau[EN[k]] + '"></div>').join('') +
      montees.map((s, i) => '<div class="fld"><span>Lift ' + (i + 1) + '</span>' + choix('eauM' + i, s, [['tapis', 'tapis noir'], ['planches', 'tapis à planches']]) + '</div><div class="fld"><span>Vitesse du lift ' + (i + 1) + ' (m/s)</span><input type="number" step=".1" id="eauV' + i + '" value="' + vit[i] + '"></div>').join('') +
      '<p class="note">Valeurs estimées tant qu\'elles ne sont pas réglées. Gare, montées et descentes se corrigent dans OSM.</p>';
    $('eauForme').onchange = e => X.setSite(['water', 'boat', 'shape'], e.target.value);
    for (const i of B.querySelectorAll('[data-eau]')) i.onchange = () => { const v = +i.value; if (v > 0) X.setSite(['water', ...i.dataset.eau.split('.')], v); panel(X); };
    montees.forEach((s, i) => { $('eauM' + i).onchange = e => X.setSite(['water', 'belts', String(i)], e.target.value);
      $('eauV' + i).onchange = e => { const v = +e.target.value; if (v > 0) X.setSite(['water', 'beltSpeeds', String(i)], v); panel(X); }; });
  }
  T2ZEditeur.section({ id: 'secEau', titre: 'Bateaux', avant: 'secAcces', box: 'eauBox', panel });
})();
