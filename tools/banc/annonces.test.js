'use strict';
/* Annonces au micro (propriétaire 25/12 ; docs/ref/sons.md) : textes exacts, déclencheurs, une seule fois, muettes si le son est coupé, arrêtées par la pause. Synthèse vocale simulée. */
const fs = require('fs'), os = require('os'), path = require('path'), { ecrireEau } = require('./eau.js');
const NOM = 'Banc d\'essai'; // SITE.title du banc : dit dans chaque annonce (propriétaire 31/12)
const EVAC = 'Chers visiteurs, suite à un incident sur l\'attraction ' + NOM + ', nous devons la fermer. Merci d\'évacuer la file d\'attente. Veuillez nous excuser pour la gêne occasionnée.';
const PANNE = 'Chers visiteurs, l\'attraction ' + NOM + ' est momentanément arrêtée, pour votre sécurité, veuillez rester assis dans les embarcations.';
const REPRISE = 'Chers visiteurs, l\'attraction ' + NOM + ' redémarre. Merci de rester bien assis dans les embarcations. Nous vous remercions de votre patience.';
// voix simulée ; sans image ni minuterie réelle : avance(s) fait vivre le jeu et l'horloge ensemble
const simule = voix => { window.dits = []; window.coupe = 0;
  Object.assign(window.speechSynthesis, { getVoices: () => voix ? [{ lang: 'en-US', localService: true }, { lang: 'fr-FR', localService: true }] : [{ lang: 'en-US', localService: true }], speak: u => { if (u.text) { dits.push(u.text); window.phrase = u; } }, cancel: () => { window.coupe++; } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; }; };
const outils = () => { let t = 0, M = [], n = 0; window.requestAnimationFrame = () => 0; window.setTimeout = (f, ms) => { M.push([t + (ms || 0) / 1000, f, ++n]); return n; }; window.clearTimeout = i => { M = M.filter(q => q[2] !== i); };
  window.avance = s => { for (let i = 0; i < s * 20; i++) { t += .05; for (let k = 0; k < G.speed; k++) step(.05); sfx.update(.05, { sources: [] }); const P = M.filter(q => q[0] <= t); M = M.filter(q => q[0] > t); P.forEach(q => q[1]()); } };
  window.journal = () => [...$('log').children].filter(d => /Annonce/.test(d.textContent)).length; };
const visiteurs = () => { for (let i = 0; i < 3; i++) walker([[0, 0, 0], [60, 0, 60]], 1, null, .5, 0, 'evac'); };
require('./lib.js').essai('annonces', async ({ ouvrir, ok, navigateur, erreurs }) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'annonces-'));
  const page = async (voix, son) => { const p = await ouvrir({}); await p.evaluate(simule, voix); await p.evaluate(outils); await p.evaluate(s => { if (s) act('mute'); G.speed = 1; G.open = false; G.sandbox = false; G.money = 1e6; G.wx.next = 1e6; avance(.2); }, son); return p; };
  const p = await page(true, true);
  const e = await p.evaluate(ajoute => { new Function('return ' + ajoute)()(); const c = evacCan; G.plat[0] = { ci: 1, w: 0, ph: 0, on: true }; G.walkers.length = 0; act('evac'); visiteursEvac(); G.plat[0] = { ci: 1, w: 0, ph: 0, on: true }; act('evac'); avance(4); const r = { dits: dits.slice(), j: journal(), n: sfx.N.annonce }; phrase.onend(); avance(5); r.apres = dits.length; return r; },
    '() => { window.visiteursEvac = ' + visiteurs.toString() + '; }');
  ok('évacuation : texte exact, une fois même si le bouton est pressé deux fois', e.dits.length === 1 && e.dits[0] === EVAC && e.apres === 1 && e.n === 1 && e.j === 1, e);
  const a = await p.evaluate(() => { dits.length = 0; G.walkers.length = 0; const o = trains.find(o => o.st === 'station'), r = {}; o.st = 'run'; o.s = S_LIFT0 + 5; o.v = 0; G.liftBroken = true; avance(5); r.vide = dits.length;
    o.seats[0] = { ci: 1, on: true }; avance(5); r.dits = dits.slice(); phrase.onend(); avance(60); r.avant = dits.length; avance(40); r.rappel = dits.length; phrase.onend(); r.j = journal();
    G.liftBroken = false; avance(4); r.reprise = dits[dits.length - 1]; phrase.onend(); r.jr = journal(); G.estop = true; o.v = 0; avance(5); r.arret = dits.length; r.dernier = dits[dits.length - 1]; phrase.onend(); return r; });
  ok('panne du lift : rien si le train est vide, texte exact s\'il est occupé', a.vide === 0 && a.dits.length === 1 && a.dits[0] === PANNE, a);
  ok('redite après 90 s seulement, une ligne au journal par arrêt', a.avant === 1 && a.rappel === 2 && a.j === 2, a);
  ok('nouvel arrêt (arrêt d\'urgence en ligne) : annoncé', a.arret === 4 && a.dernier === PANNE, a);
  ok('fin de l\'arrêt : reprise annoncée une fois, au micro et au journal', a.reprise === REPRISE && a.jr === 3, a);
  const s = await p.evaluate(() => { const r = {}; G.estop = false; avance(4); phrase.onend(); G.estop = true; dits.length = 0; coupe = 0; Object.assign(trains.find(o => o.st === 'run'), { v: 0, s: S_LIFT0 + 5 }); G.speed = 8; avance(4); r.x8 = dits.length; G.speed = 0; avance(.5); r.pause = coupe; G.speed = 1; avance(5); r.reprise = dits.length;
    G.estop = false; avance(4); phrase.onend(); G.estop = true; Object.assign(trains.find(o => o.st === 'run'), { v: 0, s: S_LIFT0 + 5 }); avance(5); r.encore = dits.length; coupe = 0; act('mute'); r.muet = coupe; return r; });
  ok('jeu à ×8 : une seule à la fois ; la pause et le bouton Son la coupent', s.x8 === 1 && s.pause === 1 && s.reprise === 1 && s.encore === 3 && s.muet === 1, s);
  // boutons du pupitre (propriétaire 29/12) : vrais clics
  const h = await (await page(true, true)).evaluate(() => { const clic = id => $(id).click(), r = {}; G.walkers.length = 0; ui(); clic('bAnnPanne'); avance(4); r.dit = dits.slice(); r.clignote = $('bAnnPanne').classList.contains('mv'); clic('bAnnPanne'); avance(1); r.double = dits.length; phrase.onend(); avance(.2); ui(); r.eteint = !$('bAnnPanne').classList.contains('mv'); r.arrete = !!G.estop;
    clic('bAnnRep'); avance(4); r.reprise = dits[1]; phrase.onend(); clic('bAnnEvac'); avance(4); r.evac = dits[2]; r.marche = G.walkers.length; phrase.onend(); r.j = journal();
    const o = trains.find(o => o.st === 'station'); o.st = 'run'; o.s = S_LIFT0 + 5; o.v = 0; o.seats[0] = { ci: 1, on: true }; G.liftBroken = true; ui(); r.interdit = $('bAnnRep').disabled; clic('bAnnPanne'); avance(6); phrase.onend(); avance(6); r.seule = dits.length; G.liftBroken = false; avance(4); r.auto = dits[4]; return r; });
  ok('boutons du pupitre : interruption, reprise et fermeture dites à la demande, bouton clignotant, rien d\'autre ne change', h.dit.length === 1 && h.dit[0] === PANNE && h.clignote && h.double === 1 && h.eteint && !h.arrete && h.reprise === REPRISE && h.evac === EVAC && h.marche === 0 && h.j === 3, h);
  ok('interruption annoncée à la main pendant une panne : pas redite automatiquement, reprise annoncée à la fin', h.interdit && h.seule === 4 && h.auto === REPRISE, h);
  const bloque = () => { const o = trains.find(o => o.st === 'station'); o.st = 'run'; o.s = S_LIFT0 + 5; o.v = 0; o.seats[0] = { ci: 1, on: true }; G.liftBroken = true; avance(5); const r = { dits: dits.length, j: journal(), n: sfx.N.annonce }; avance(3); if (sfx.muted()) { act('mute'); avance(5); } r.apres = dits.length; return r; };
  const m = await (await page(true, false)).evaluate(bloque); ok('son coupé : muette, texte au journal, jamais dite en retard', m.dits === 0 && m.j === 1 && m.n === 0 && m.apres === 0, m);
  const v = await (await page(false, true)).evaluate(bloque); ok('sans voix française : carillon seul et texte au journal', v.dits === 0 && v.n === 1 && v.j === 1, v);
  const w = await navigateur().newPage(); w.on('pageerror', x => erreurs.push(String(x.message))); await w.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(tmp, { boats: 6 })) + '&mode=sandbox'); await w.waitForFunction(() => window.G && window.t2zSave && typeof LIFTS !== 'undefined');
  await w.evaluate(simule, true); await w.evaluate(outils);
  const b = await w.evaluate(() => { act('closeHelp'); act('mute'); G.speed = 1; act('estop'); avance(5); const r = { vide: dits.length }; act('estop'); bateaux[0].seats[0] = { ci: 1, on: true }; avance(1); act('estop'); avance(8); r.dits = dits.slice(); phrase.onend(); act('estop'); avance(3); r.reprise = dits[1]; r.nom = SITE.title; return r; });
  ok('bateaux : arrêt d\'urgence avec passagers à bord', b.vide === 0 && b.dits.length === 1 && b.dits[0] === PANNE.replace(NOM, b.nom) && b.reprise === REPRISE.replace(NOM, b.nom), b);
  const d = await w.evaluate(() => { const o = bateaux[0]; bateaux.forEach(q => q.seats.fill(null)); o.seats[0] = { ci: 1, on: true }; phrase.onend(); dits.length = 0; let s = 0; while (s < L && [0, 5, 10, 15].some(k => secAt((s + k) % L))) s += 1; bateaux.forEach((q, i) => { q.s = (s + L - i * (EAU.len + EAU.gap + .5)) % L; q.v = EAU.current; }); const j = journal(); act('estop'); avance(2); const v = o.v, n = journal() - j; avance(2); return { v, n, dits: dits.slice() }; });
  ok('bateaux : annonce dès l\'arrêt d\'urgence, même si le bateau occupé dérive encore', d.dits[0] === PANNE.replace(NOM, b.nom) && d.n === 1 && d.v > .05, d); fs.rmSync(tmp, { recursive: true, force: true });
});
