'use strict';
// Micro-test : pannes et entretien des équipements des parcours d'eau (aquatique/entretien.js, noyau/entretien.js ; propriétaire 31/12) : équipements présents, usure, panne tirée au passage d'un bateau, bateaux retenus
// sans se chevaucher, passagers bloqués et annonce, dépannage (durée, coût), révision, sauvegarde, page du lieu, bac à sable.
const fs = require('fs'), os = require('os'), path = require('path'), { pageEau } = require('./eau.js');
require('./lib.js').essai('eau-pannes', async ({ navigateur, ok, erreurs }) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pan-')), page = (o, mode, save) => pageEau(navigateur(), tmp, Object.assign({ pannes: true }, o), mode || 'career', erreurs, save);
  const PIR = { freins: true, water: { boats: 6, station: 'arret', stationBelt: 'roues', boat: { look: 'large', len: 4, width: 2.2, seats: 12, cols: 4 } } }, noms = p => p.evaluate(() => EQUIPEMENTS.map(e => e.nom).join());
  const calme = p => p.evaluate(() => { ENTRETIEN.p = 0; for (const e of EQUIPEMENTS) { e.p0 = e.risque.p; e.risque.p = 0; } }); // pannes provoquées une par une
  const [m, pir, plat, sb] = await Promise.all([page({ water: { range: false } }), page(PIR), page({ plateau: true }), page({ water: { range: false } }, 'sandbox')]);
  const N = await Promise.all([m, pir, plat].map(noms));
  ok('équipements présents : lifts et tapis ; lifts, roues et freins ; lift et plateau', N[0] === 'Lift 1,Lift 2,Tapis de la gare' && N[1] === 'Lift 1,Lift 2,Roues de la gare,Frein 1,Frein 2' && N[2] === 'Lift,Plateau tournant', N);
  await Promise.all([m, pir, plat].map(calme));
  // lift : l'usure monte, la panne vient du passage d'un bateau
  const l = await m.evaluate(() => { const r = {}, o = []; act('open'); G.crowd = 3; const w = G.wear.lift1; va(300, () => surLift(0) > 0 && bateaux.some(b => b.seats.some(Boolean) && secAt((b.s - EAU.len / 2 + L) % L) === LIFTS[0])); r.use = G.wear.lift1 > w;
    G.wear.lift1 = 100; const e = equip('lift1'), n = Math.random; e.risque.p = 1; r.panne = va(400, () => G.panneLift1); e.risque.p = 0; va(60, () => bateaux.some(b => b.v < .01 && b.seats.some(x => x && x.on) && immobilise(b))); 
    const b = bateaux.find(b => secAt((b.s - EAU.len / 2 + L) % L) === LIFTS[0]); r.dessus = !!b; const s = b && b.s; va(120); r.fixe = b && b.s === s; r.autre = liftMarche(LIFTS[1]); r.retenus = bateaux.filter(q => q.v < .01).length; r.chev = chev;
    ui(); r.carte = $('wLift1T').textContent; r.fix = !$('bLiftFix1').disabled; r.txt = $('bLift0').textContent; r.note = $('opNote').textContent; r.bloques = vrai('passagersBloques'); r.annonce = /momentanément arrêtée/.test($('log').textContent); r.rep = annonceImpossible('reprise'); r.alarme = vrai('alarme');
    const d = G.stats.costs, g = G.wage; act('job', 'liftFix1'); r.cout = G.stats.costs - d; va(17); r.encore = G.panneLift1; va(1.5); r.fini = !G.panneLift1 && G.wear.lift1 === 85; va(30); r.repart = b && b.s !== s; r.reprise = /redémarre/.test($('log').textContent); return r; });
  ok('lift : usure au passage, panne, bateau arrêté dessus, l\'autre lift marche', l.use && l.panne && l.dessus && l.fixe && l.autre, l); ok('lift en panne : bateaux retenus sans chevauchement', l.retenus > 1 && l.chev === 0, l);
  ok('passagers bloqués : annonce au micro, reprise interdite, alarme', l.bloques && l.annonce && l.rep && l.alarme, l); ok('pupitre : panne sur la carte, le bouton et la note', /en panne/.test(l.carte) && l.fix && l.txt === 'PANNE' && /En panne : lift 1/.test(l.note), l);
  ok('dépannage : 250 €, 18 s, usure moins 15, les bateaux repartent, annonce de reprise', l.cout === 250 && l.encore && l.fini && l.repart && l.reprise, l);
  // révision : refusée avec des passagers, puis équipement à l'arrêt pendant les travaux
  const v = await m.evaluate(() => { const r = {}, q = LIFTS[0]; r.pris = va(400, () => bateaux.some(o => occupe(o, q))); ui(); r.refus = $('bLiftRev1').disabled && !!$('bLiftRev1').title; act('job', 'liftRev1'); r.rien = !G.job; act('open'); act('evac'); r.libre = va(600, () => !bateaux.some(o => occupe(o, q)));
    act('job', 'liftRev1'); r.parti = !!G.job && !liftMarche(q); render(.05); va(31); r.neuf = !G.job && G.wear.lift1 < 5 && liftMarche(q); return r; });
  ok('révision refusée avec des passagers, sinon lift arrêté 30 s puis neuf', Object.values(v).every(Boolean), v);
  // convoyeurs enchaînés (eau-convoyeurs) : la panne du plateau arrête aussi le lift qui y mène, sans le mettre en panne ; il repart avec lui
  const ch = await page({ plateau: true }); await calme(ch); const c = await ch.evaluate(() => { const r = {}; if (!G.open) act('open'); const sur = () => bateaux.filter(o => secAt((o.s - EAU.len / 2 + L) % L) === LIFTS[0]);
    va(200); va(600, () => sur().some(o => o.seats.some(Boolean))); tombeEnPanne('gare', 'x'); va(3); const o = sur().find(o => o.seats.some(Boolean)), s = o && o.s; va(20); ui();
    r.lift = liftMarche(LIFTS[0]); r.fixe = !!o && o.s === s; r.bloque = !!o && immobilise(o); r.seul = enPanne().map(e => e.cle).join(); r.txt = [$('bLift0').textContent, $('bTapisG').textContent];
    act('job', 'gareFix'); va(25); ui(); r.repart = liftMarche(LIFTS[0]) && gareMarche(); r.txt2 = $('bLift0').textContent; return r; });
  ok('plateau en panne : le lift qui y mène attend, passagers bloqués, puis repart avec lui', !c.lift && c.fixe && c.bloque && c.seul === 'gare' && c.txt.join() === 'ATTEND,PANNE' && c.repart && c.txt2 === 'MARCHE', c);
  // tapis et plateau : gare arrêtée, personne ne monte ; sauvegarde pendant les travaux
  for (const [p, n] of [[m, 'tapis'], [plat, 'plateau']]) { const r = await p.evaluate(() => { const r = {}; if (!G.open) act('open'); va(200); va(300, () => bateaux.some(o => (u => u > 3 && u < QUAI.long - 6)(dansGare(o)))); tombeEnPanne('gare', 'x'); const a = G.plA; va(3); const S = bateaux.map(o => dansGare(o) == null ? null : o.s), n = G.plA; va(60);
      r.arret = bateaux.every((o, i) => S[i] == null || o.s === S[i]) && S.some(s => s != null); r.tourne = G.plA === n; r.chev = chev; act('job', 'gareFix'); va(2); return Object.assign(r, { save: [t2zSave.KEY, JSON.stringify(t2zSave.capture())] }); });
    ok(n + ' en panne : gare arrêtée, aucun chevauchement', r.arret && r.tourne && (n === 'plateau' || r.chev === 0), Object.assign({}, r, { save: 0 }));
    const p2 = await page(n === 'plateau' ? { plateau: true } : { water: { range: false } }, 'career', r.save), q = await p2.evaluate(() => { const r = { panne: G.panneGare, job: G.job && G.job.type, w: G.wear.gare > 0 }; va(20); r.fini = !G.panneGare && !G.job && gareMarche(); return r; });
    ok(n + ' : partie reprise en panne, dépannage en cours puis fini', q.panne && q.job === 'gareFix' && q.w && q.fini, q); await p2.close(); }
  // frein bloqué serré, gare à l'arrêt
  const f = await pir.evaluate(() => { const r = {}; act('open'); G.wear.frein1 = 100; equip('frein1').risque.p = 1; r.panne = va(600, () => G.panneFrein1); equip('frein1').risque.p = 0; const n = () => bateaux.map(o => o.tours).join(), dev = () => dansCanton(0); va(200); const d = dev(); r.surFrein = surFrein(0) > 0; act('lacherEau', 0); r.lacher = !G.lacher[0];
    const o = bateaux.find(o => dans(o.s, FREINS[0].s0, FREINS[0].hp)), s = o && o.s; va(60); r.fixe = !!o && o.s === s; ui(); r.txt = $('bFr0').textContent; act('job', 'freinFix1'); va(15); r.fini = !G.panneFrein1; va(120); r.repart = o && o.s !== s; r.chev = chev;
    r.quai = va(600, () => aQuai()); tombeEnPanne('gare', 'x'); r.depart = /gare/.test(refusDepart()); r.descend = !vrai('passagersBloques') || !immobilise(aQuai()) || bateaux.some(o => o !== aQuai() && immobilise(o)); act('job', 'gareFix'); va(19); return r; });
  ok('frein en panne : resté serré, Lâcher refusé, débloqué par l\'équipe', f.panne && f.surFrein && f.lacher && f.fixe && f.txt === 'PANNE' && f.fini && f.repart && f.chev === 0, f); ok('gare à l\'arrêt, roues en panne : départ refusé, pas de passagers bloqués à quai', f.quai && f.depart && f.descend, f);
  // page du lieu : profil, pannes gardées, bateau hors service, fiche d'une attraction jamais ouverte
  const e = await pir.evaluate(() => { const r = {}; G.panneLift2 = true; bateaux[1].wear = 77; const P = lieuProfil(), E = ESTIME.neuf(), p = ESTIME.fiche(SITE, OSM, null), GL = { time: T_OPEN + 120, day: 1, wx: { type: 'clear' }, sat: 75, sandbox: false, horaires: [T_OPEN, T_CLOSE] };
    r.fiche = p.capacite === 12 && p.trains === 6; r.profil = P.capacite === 12 && P.pannes.panneLift2 && P.trains.length === 6 && P.risques.length === 5 && P.intervalle > 0; ESTIME.reprendre(E, p, P); E.ouvert = true; for (let i = 0; i < 200; i++) ESTIME.pas(E, p, .5, GL); r.gardee = E.departs === 0 && ESTIME.bloque(E, p);
    E.pannes = {}; for (const t of E.trains) t.usure = 99; for (let i = 0; i < 2000; i++) { ESTIME.pas(E, p, .5, GL, () => 0); E.pannes = {}; } r.hs = E.trains.every(t => t.hs && !t.panne) && E.departs > 0; E.pannes = { panneLift2: true };
    G.panneLift2 = false; bateaux[1].wear = 0; lieuReprise(ESTIME.versMoteur(E)); r.rendue = G.panneLift2 === true && bateaux[1].wear > 90 && bateaux[1].hs; return r; });
  ok('page du lieu : fiche, profil, panne gardée et rendue, bateau hors service', Object.values(e).every(Boolean), e);
  const s = await sb.evaluate(() => { for (const e of EQUIPEMENTS) e.risque.p = 1; act('open'); va(500); ui(); return { w: Object.values(G.wear).every(x => x === 0), p: enPanne().length, b: bateaux.every(o => !o.wear && !o.hs), t: Math.max(...bateaux.map(o => o.tours)), u: /usure/.test($('atB').innerHTML + $('atTxt').textContent) }; });
  ok('bac à sable : ni usure ni panne', s.w && !s.p && s.b && s.t > 0 && !s.u, s);
  fs.rmSync(tmp, { recursive: true, force: true });
});
