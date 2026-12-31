'use strict';
/* Sons du jeu (propriétaire 25/12 : « à l'exception des bruits de freins les autres sons ne sont pas réalistes » ; docs/ref/sons.md). Rendu hors ligne (ecoute.js) : on mesure, on n'écoute pas.
   Freins : empreinte relevée sur le moteur d'avant (0.27.0), même graine. Autres sons : niveaux, saturation, silence en pause et son coupé, distance, vitesse, météo, boucles refermées, coût. */
const fs = require('fs'), os = require('os'), path = require('path');
const { ecrireEau } = require('./eau.js'), E = require('./ecoute.js');
const FORT = 2, EMPREINTE = [[.0349, .0349], [.00118, .00118], [.01424, .01772], [.00013, .00015], [.00412, .00032], [.00007, .00001], [.0491, .04911], [.00467, .00467]].map(q => q.map(v => v * FORT)); // volume doublé (propriétaire, 31/12), timbre d'avant
const FENETRES = [[.1, .6], [.6, 1.2], [2, 2.1], [2.1, 2.6], [3.5, 3.7], [3.7, 4.2], [5, 5.3], [5.3, 6]];
const freins = (t, k) => { G.speed = 1; cam.s = 18; cam.g = null; if (k === 2) { semer(7); sfx.brake(); } if (k === 40) { semer(8); sfx.brakeOn(cam.x + 3, cam.z); }
  if (k === 70) { semer(9); sfx.brakeOff(cam.x - 20, cam.z + 4); } if (k === 100) { semer(10); sfx.brakeOn(); sfx.brakeOff(); sfx.brake(); } };
// lapbars et signal de départ : sons d'origine gardés par le propriétaire (29/12)
const GARDES = [[.00786, .00974], [.00121, .00085], [.03398, .03398], [.00315, .00315]], F_GARDES = [[.1, .5], [2, 2.4], [3.5, 3.8], [3.8, 4.6]];
const gardes = (t, k) => { G.speed = 1; cam.s = 18; cam.g = null; if (k === 2) { semer(11); sfx.resAir(cam.x + 3, cam.z); } if (k === 40) { semer(12); sfx.resClose(cam.x - 5, cam.z); } if (k === 70) { semer(13); sfx.bell(); } };
// un train plein part, monte et plonge ; pause à 16 s, reprise à 19 s, son coupé à 22 s
const tour = (t, k) => { if (!k) { const o = trains.find(o => o.st === 'station') || trains[0]; o.seats.fill({ ci: 1, on: true }); o.st = 'run'; o.v = 3; G.speed = 1; cam.g = null; cam.s = 14; window.T0 = o; window.dts = 0; window.voixVues = {}; }
  if (k === 320) G.speed = 0; if (k === 380) G.speed = 1; if (k === 440) act('mute');
  cam.x = T0 ? BAYS[0].x : cam.x; if (G.speed) step(.05); const S = Object.assign({}, ...appel('sons')), a = performance.now(); sfx.update(.05, S); window.dts += performance.now() - a;
  for (const q of S.sources) if (sfx.audible(q.id)) voixVues[q.type] = 1; if (sfx.audible('roulement')) voixVues.roulement = 1; };
// lift à chaîne : des coups séparés, rien entre deux (propriétaire, 29/12 : pas de bruit continu)
const lift = (t, k) => { G.speed = 1; cam.g = null; cam.s = 18; G.wx.type = 'calme'; sfx.update(.05, { sources: [], lift: k > 60 ? { v: 1, x: cam.x, z: cam.z } : null }); };
// cri : 8 passagers font le même cri que 24 (propriétaire, 29/12 : un petit train ne faisait entendre que 2 voix)
const cri = (t, k) => { G.speed = 1; cam.g = null; cam.s = 18; if (k === 2 || k === 102) { semer(20); sfx.scream(k === 2 ? 24 : 8, cam.x, cam.z); } if (k === 2 || k === 102) sfx.update(.05, { sources: [] }); };
// roulement : lent, vite, vite mais loin ; puis averse
const roule = (t, k) => { G.speed = 1; cam.g = null; cam.s = 18; const loin = k >= 160 && k < 240, v = k < 80 ? 5 : 20;
  sfx.update(.05, { sources: k < 240 ? [{ id: 't', type: 'bob', v, n: Math.pow(v / 22, 1.25), x: cam.x + (loin ? 150 : 0), z: cam.z }] : [] }); if (k === 300) G.wx.type = 'rain'; };
const eau = (t, k) => { if (!k) { act('liftEau', 0); act('liftEau', 1); act('tapisGare'); G.speed = 1; cam.g = null; cam.s = 10; window.voixVues = {}; bateaux.forEach(o => o.seats.fill({ ci: 1, on: true })); }
  step(.05); const S = Object.assign({}, ...appel('sons')); sfx.update(.05, S); for (const q of S.sources) if (sfx.audible(q.id)) voixVues[q.type] = 1; };
require('./lib.js').essai('sons', async ({ ouvrir, ok, navigateur, erreurs }) => {
  const lance = async (page, duree, f) => { await E.prepare(page); const x = await E.rendre(page, duree, f), r = await page.evaluate(() => ({ N: sfx.N, voix: window.voixVues, dts: window.dts, suspendu: window.suspendu || 0 })); await page.close(); return Object.assign(r, { x }); };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sons-')), pageEau = await navigateur().newPage({ viewport: { width: 800, height: 600 } }); pageEau.on('pageerror', e => erreurs.push(String(e.message)));
  await pageEau.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(tmp, { boats: 8 })) + '&mode=sandbox'); await pageEau.waitForFunction(() => window.G && window.t2zSave && typeof LIFTS !== 'undefined');
  await pageEau.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; });
  const P = await Promise.all([0, 0, 0, 0, 0, 0].map(() => ouvrir({}))), [f, t, r, w, o, c, h] = await Promise.all([lance(P[0], 7, freins), lance(P[1], 24, tour), lance(P[2], 20, roule), lance(pageEau, 40, eau), lance(P[3], 5, gardes), lance(P[4], 9, lift), lance(P[5], 10, cri)]);
  fs.rmSync(tmp, { recursive: true, force: true });
  const niv = (x, F) => F.map(q => [0, 1].map(c => +E.efficace(x[c], ...q).toFixed(5))), pareil = (e, R) => e.every((q, i) => q.every((v, c) => Math.abs(v - R[i][c]) <= .00002 + R[i][c] * .01));
  const e = niv(f.x, FENETRES), l = niv(o.x, F_GARDES);
  ok('freins : timbre d\'avant, deux fois plus fort', pareil(e, EMPREINTE), e);
  ok('lapbars et signal de départ : son d\'origine', pareil(l, GARDES), l);
  const g = t.x[0], fini = x => x.every(c => c.every(Number.isFinite));
  ok('un tour de train : roulement, cliquetis du lift et cris entendus', t.voix.roulement === 1 && t.N.cri > 0 && t.N.liftClick > 0, [t.voix, t.N]);
  const T = []; for (let u = 4; u < 9; u += .05) T.push(E.efficace(c.x[0], u, u + .05)); const fond = E.efficace(c.x[0], 1.5, 3), bas = T.slice().sort((a, b) => a - b)[Math.floor(T.length * .2)];
  ok('lift à chaîne : cliquetis d\'origine, aucun bruit continu entre deux', Math.max(...T) > fond * 2 && bas < fond * 1.5, [fond, bas, Math.max(...T)]);
  const hc = [[.3, 3], [5.3, 8]].map(q => E.efficace(h.x[0], ...q)); ok('cri : aussi fourni à 8 passagers qu\'à 24', hc[0] > .02 && Math.abs(hc[1] / hc[0] - 1) < .25, hc);
  ok('jamais de saturation', [f, t, r, w].every(q => fini(q.x) && q.x.every(c => E.crete(c) < .9)), [f, t, r, w].map(q => q.x.map(c => E.crete(c))));
  ok('pause : fondu, silence, contexte suspendu', E.efficace(g, 14, 16) > .004 && E.efficace(g, 17.5, 19) < 1e-4 && t.suspendu > 0, [E.efficace(g, 14, 16), E.efficace(g, 17.5, 19), t.suspendu]);
  ok('reprise après la pause, puis son coupé', E.efficace(g, 20, 22) > .002 && E.efficace(g, 22.2, 24) === 0, [E.efficace(g, 20, 22), E.efficace(g, 22.2, 24)]);
  const y = r.x[0], n = [[1.5, 4], [5, 8], [9.5, 12], [13, 15], [17.5, 20]].map(q => E.efficace(y, ...q));
  ok('roulement : plus fort avec la vitesse, plus faible au loin', n[1] > n[0] * 2 && n[2] < n[1] * .5, n);
  ok('averse plus forte que le beau temps', n[4] > n[3] * 2.5, n);
  ok('parcours d\'eau : canal, lift à tapis, lift à planches, descente, clapot, gerbe et cris', ['canal', 'tapis', 'planches', 'torrent', 'clapot'].every(v => w.voix[v]) && w.N.gerbe > 0 && w.N.cri > 0, w.voix);
  ok('parcours d\'eau : aucun oiseau (propriétaire, 29/12), entendus ailleurs', w.N.oiseau === 0 && r.N.oiseau > 0, [w.N.oiseau, r.N.oiseau]);
  ok('réglage des sons : moins de 0,5 ms par image', t.dts / 480 < .5, t.dts / 480);
  // boucles : aucun saut au raccord, assez longues pour ne pas s'entendre
  const M = new Function(fs.readFileSync(path.join(__dirname, '../../engine/noyau/sons-matieres.js'), 'utf8') + ';return MATIERES_SON')(), B = {};
  for (const k of ['rose', 'joints', 'rouleaux', 'lattes', 'ruisseau', 'torrent', 'pluie']) { const q = M.liste[k](M.ESSIEUX); let s; do s = q.next(); while (!s.done); const b = s.value; let d = 0; for (let i = 1; i < b.length; i++) d = Math.max(d, Math.abs(b[i] - b[i - 1])); B[k] = [b.length / M.FE, Math.abs(b[0] - b[b.length - 1]) / d]; }
  ok('boucles : au moins 9 s, raccord sans saut', Object.values(B).every(q => q[0] >= 9 && q[1] <= 1), B);
});
