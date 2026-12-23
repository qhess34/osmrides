// Micro-test : le régime estimé GARDE les états (décision du propriétaire, docs/ref/lieu-complet.md) : panne du lift et barrière de file fermée relevées par lieuProfil, gardées
// pendant le régime estimé (une panne n'est jamais réparée par l'automate : aucun départ), rendues au moteur par lieuReprise ; l'orage suspend départs et entrée, la fin de l'orage les rend,
// sans toucher à « ouvert » ; entrée fermée par le joueur : personne n'arrive ; panne tirée en estimé avec l'usure du moteur (usure poussée au maximum).
require('./lib.js').essai('estime-etats', async ({ ouvrir, ok }) => {
  const page = await ouvrir({}, { mode: 'career' });
  const r = await page.evaluate(() => {
    const e = SEG_IN, d = Math.min(e.len * .5, 12); let i = 1; while (i < e.P.length - 1 && e.C[i] < d) i++;
    const a = e.P[i - 1], b = e.P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (d - e.C[i - 1]) / l, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
    GM.barriers = { b1: { x: a[0] + tx * l * k - tz * 1.3, z: a[1] + tz * l * k + tx * 1.3, ang: Math.atan2(-tx, tz) * 180 / Math.PI, len: 2.6, open: true } }; reGates();
    G.open = true; G.liftBroken = true; BARS[0].open = false; qRoute();
    const P = lieuProfil(), E = ESTIME.neuf(), p = ESTIME.fiche(SITE, OSM, null); ESTIME.reprendre(E, p, P);
    const GL = { time: T_OPEN + 120, day: 1, wx: { type: 'clear' }, sat: 75, sandbox: false, horaires: [T_OPEN, T_CLOSE] };
    const o = { profil: P.pannes.liftBroken === true && P.barrieres.b1 === false && P.fileOuverte === false && P.ouvert === true };
    E.file = 30; E.fileOuverte = true; // file présente (et entrée praticable pour l'essai) : avec la panne, aucun départ
    for (let n = 0; n < 200; n++) ESTIME.pas(E, p, .5, GL);
    o.panneGardee = E.pannes.liftBroken === true && E.departs === 0 && E.passagers === 0 && /En panne/.test(ESTIME.libelle(E, p));
    G.liftBroken = false; BARS[0].open = true; qRoute(); lieuReprise(ESTIME.versMoteur(E));
    o.reprise = G.liftBroken === true && BARS[0].open === false && G.open === true;
    // orage : départs et entrée suspendus, puis rendus ; « ouvert » inchangé
    // tirages imposés (5e argument de ESTIME.pas) : une panne tirée au hasard pendant l'essai cachait « Fermée » sous « En panne » (≈ 1 essai sur 10, 23/12)
    const sansPanne = () => .999999;
    E.pannes = {}; E.file = 0; const d0 = E.departs, a0 = E.arrivees; GL.wx.type = 'storm';
    for (let n = 0; n < 200; n++) ESTIME.pas(E, p, .5, GL, sansPanne);
    o.orage = E.suspendu && E.ouvert && E.departs === d0 && E.arrivees === a0 && /orage/.test(ESTIME.libelle(E, p));
    GL.wx.type = 'clear'; for (let n = 0; n < 400; n++) ESTIME.pas(E, p, .5, GL, sansPanne);
    o.finOrage = !E.suspendu && E.departs > d0 && E.arrivees > a0;
    // entrée fermée par le joueur : plus d'arrivée, état « Fermée »
    E.ouvert = false; const a1 = E.arrivees; for (let n = 0; n < 200; n++) ESTIME.pas(E, p, .5, GL, sansPanne);
    o.ferme = E.arrivees === a1 && /^Fermée/.test(ESTIME.libelle(E, p));
    // panne tirée : usure de chaîne au maximum, lois du moteur (profil)
    E.ouvert = true; E.usures.chain = 100; for (let n = 0; n < 20000 && !E.pannes.liftBroken; n++) { ESTIME.pas(E, p, .5, GL); for (const k in E.pannes) if (k !== 'liftBroken') delete E.pannes[k];
      for (const k in E.usures) if (k !== 'chain') E.usures[k] = 0; for (const t of E.trains) { t.panne = null; t.hs = false; t.usure = 0; } } // une autre panne tirée avant arrêterait les départs, donc les tirages : réparée
    o.tiree = E.pannes.liftBroken === true;
    return o;
  });
  ok('profil : panne du lift, barrière fermée, entrée ouverte relevées', r.profil, r);
  ok('régime estimé : panne gardée, aucun départ, « En panne »', r.panneGardee, r);
  ok('reprise par le moteur : panne et barrière rendues', r.reprise, r);
  ok('orage : départs et entrée suspendus, « ouvert » gardé', r.orage, r);
  ok('fin de l\'orage : départs et arrivées reprennent', r.finOrage, r);
  ok('entrée fermée par le joueur : aucune arrivée, « Fermée »', r.ferme, r);
  ok('panne tirée en estimé avec les lois d\'usure du moteur', r.tiree, r);
  await page.close();
});
