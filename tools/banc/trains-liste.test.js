'use strict';
/* Pupitre des trains : une case par train avec son état (propriétaire 29/12) ; sections titrées, annonces dans la leur. Vrais clics. */
require('./lib.js').essai('trains-liste', async ({ ouvrir, ok }) => {
  const p = await ouvrir({}); const r = await p.evaluate(() => { const B = () => trains.map(t => $('trB' + t.i)), r = {}; act('speed', 0); trains.forEach(t => { t.wear = 10; t.hs = false; }); ui(); r.n = B().filter(Boolean).length === trains.length && trains.length > 1;
    r.bon = B()[0].style.background; trains[0].wear = 70; ui(); r.revoir = B()[0].style.background; trains[0].hs = true; ui(); r.hs = B()[0].style.background; r.titre = B()[0].title;
    r.pale = trains.every(t => ($('trB' + t.i).style.opacity === '0.45') === (t.st === 'garage')); $('trB1').click(); r.suivi = cam.follow; r.txt = $('trTxt').textContent; r.nom = trains[1].name; $('trB1').click(); r.fin = cam.follow;
    const S = [...document.querySelectorAll('#desk .dsec')].map(d => d.textContent.trim()); r.ann = S[S.length - 1]; r.sections = S; return r; });
  ok('une case par train, pâle au garage', r.n && r.pale, r); ok('couleur selon l\'état : bon état, à réviser, hors service', new Set([r.bon, r.revoir, r.hs]).size === 3 && /hors service/.test(r.titre), r);
  ok('clic : la caméra suit le train et son état s\'affiche ; second clic : elle ne le suit plus', r.suivi === 1 && r.txt.startsWith(r.nom) && r.fin === -1, r); const s = await p.evaluate(() => { const r = {}, vu = id => $(id).offsetParent !== null, t = trains.find(t => t.st === 'garage') || trains[trains.length - 1], q = trains.find(q => q !== t); G.sandbox = false; G.money = 5000;
    ui(); r.vide = [vu('trBU'), vu('tR')]; r.cartes = $('trains').offsetParent !== null; t.wear = 72; t.hs = false; t.st = 'garage'; t.mv = 0; ui(); r.aVoir = $('trTxt').textContent.includes(t.name + ' (usure 72 %)');
    $('trB' + t.i).click(); ui(); r.ouvert = [vu('trBU'), vu('tR'), vu('tA')]; r.usure = $('trBWT').textContent; cam.follow = -1; cam.key = ''; ui(); r.garde = !$('tR').disabled && $('tA').disabled; $('tR').click(); ui(); r.rev = t.rev > 0 && $('tR').disabled;
    q.st = 'station'; q.hs = false; q.fault = 'lapbars'; q.phase = 'fault'; ui(); r.rouge = $('trB' + q.i).style.background; $('trB' + q.i).click(); ui(); r.pret = !$('tA').disabled && $('tR').disabled; $('tA').click(); r.job = !!G.job && G.job.type === 'rearm' && G.job.t === q; return r; });
  ok('sans train choisi : ni usure ni boutons, trains à voir nommés, plus de cartes à droite', !s.vide.some(Boolean) && !s.cartes && s.aVoir, s); ok('train choisi : usure et boutons, gardés quand la carte bouge', s.ouvert.every(Boolean) && /72 %/.test(s.usure) && s.garde, s);
  ok('Réviser et Réarmer agissent sur le train choisi', s.rev && s.pret && s.job, s); ok('annonces au micro : leur propre section, en dernier', r.ann === 'Annonces au micro' && r.sections.includes('Trains'), r.sections);
});
