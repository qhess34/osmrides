'use strict';
/* Pupitre des trains : une case par train avec son état (propriétaire 29/12) ; sections titrées, annonces dans la leur. Vrais clics. */
require('./lib.js').essai('trains-liste', async ({ ouvrir, ok }) => {
  const p = await ouvrir({}); const r = await p.evaluate(() => { const B = () => trains.map(t => $('trB' + t.i)), r = {}; act('speed', 0); trains.forEach(t => { t.wear = 10; t.hs = false; }); ui(); r.n = B().filter(Boolean).length === trains.length && trains.length > 1;
    r.bon = B()[0].style.background; trains[0].wear = 70; ui(); r.revoir = B()[0].style.background; trains[0].hs = true; ui(); r.hs = B()[0].style.background; r.titre = B()[0].title;
    r.pale = trains.every(t => ($('trB' + t.i).style.opacity === '0.45') === (t.st === 'garage')); $('trB1').click(); r.suivi = cam.follow; r.txt = $('trTxt').textContent; r.nom = trains[1].name; $('trB1').click(); r.fin = cam.follow;
    const S = [...document.querySelectorAll('#desk .dsec')].map(d => d.textContent.trim()); r.ann = S[S.length - 1]; r.sections = S; return r; });
  ok('une case par train, pâle au garage', r.n && r.pale, r); ok('couleur selon l\'état : bon état, à réviser, hors service', new Set([r.bon, r.revoir, r.hs]).size === 3 && /hors service/.test(r.titre), r);
  ok('clic : la caméra suit le train et son état s\'affiche ; second clic : elle ne le suit plus', r.suivi === 1 && r.txt.startsWith(r.nom) && r.fin === -1, r); const s = await p.evaluate(() => { const r = {}, t = trains[1]; r.cartes = $('trains').offsetParent !== null; r.boutons = [...document.querySelectorAll('button')].filter(b => /lapbars?$|^Réviser \(600/.test(b.textContent)).length;
    t.wear = 72; t.hs = false; ui(); r.survol = $('trB1').title; r.aVoir = $('trTxt').textContent.includes(t.name + ' (usure 72 %)'); $('trB1').click(); cam.follow = -1; cam.key = ''; ui(); r.garde = $('trTxt').textContent; return r; });
  ok('usure au passage de la souris sur la case ; ni carte ni bouton par train', /usure 72 %/.test(s.survol) && s.aVoir && !s.cartes && !s.boutons, s); ok('train choisi gardé quand la carte bouge', /usure 72 %/.test(s.garde), s);
  ok('annonces au micro : leur propre section, en dernier', r.ann === 'Annonces au micro' && r.sections.includes('Trains'), r.sections);
});
