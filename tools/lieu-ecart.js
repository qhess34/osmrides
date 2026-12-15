#!/usr/bin/env node
'use strict';
/* Écart entre plein détail et régime estimé (docs/ref/lieu-complet.md, étape 3 ; objectif : ≤ 10 % sur les passagers, ≤ 20 % sur la file moyenne). Reproductible (aléa à graine fixe).
     node tools/lieu-ecart.js                                              attraction fabriquée du banc d'essai (tools/banc/constructeur.js)
     node tools/lieu-ecart.js --jeu=<dépôt de jeu> --type=<type> --lieu=<lieu> --el=<id>[,<id>…]     attractions d'un dépôt de jeu, avec le moteur de CE dépôt
   Options : --chauffe=<min de jeu> (120), --mesure=<min de jeu> (240), --affluence=<a>[,<b>…] (1), --graine=<n> (1).
   Déroulé, pour chaque attraction et chaque affluence : partie neuve, beau temps fixe, entrée ouverte, départs AUTO, pannes écartées (usures remises à zéro à chaque pas : « AUTO stable »),
   un opérateur scripté ouvre et ferme portillons et sécurités au pupitre (comme tools/check.js des parcs) ; chauffe, puis profil (lieuProfil : intervalle, tour, places mesurés) ; puis mesure :
   passagers partis (assis au départ d'un train) et file moyenne (tous ceux qui attendent : file, accès, places d'attente). Le régime estimé (ESTIME) repart du même profil, à la même heure,
   sur la même durée, et l'on compare. Ligne « fiche » : même calcul avec les seuls paramètres déduits des données (attraction jamais ouverte, ESTIMÉ). Aucune donnée de jeu ici.
   Moteur local d'un dépôt de jeu : chemin RELATIF ../ calculé ici et VÉRIFIÉ dans le navigateur (le jeu retombe sinon en silence sur le moteur publié). */
const fs = require('fs'), os = require('os'), path = require('path');
const { pw } = require('./banc/lib.js'), { ecrire } = require('./banc/constructeur.js');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const LIB = path.resolve(__dirname, '..'), ENGINE = path.join(LIB, 'engine');
const CHAUFFE = +arg('chauffe', 120), MESURE = +arg('mesure', 240), AFF = arg('affluence', '1').split(',').map(Number), GRAINE = +arg('graine', 1) >>> 0;
const JEU = arg('jeu', '') && path.resolve(arg('jeu')), ELS = JEU ? arg('el', '').split(',').filter(Boolean) : ['banc'];

function adresse(el) {
  if (!JEU) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ecart-')); return { url: 'file://' + path.join(LIB, 'tools', 'banc', 'banc.html') + '?site=' + encodeURIComponent(ecrire(d, {})) + '&mode=career', moteur: 'file://' + ENGINE + '/moteur.js' }; }
  const rel = path.relative(JEU, ENGINE).split(path.sep).join('/') + '/';
  if (!/^(\.\.\/)+[a-z0-9_.\/-]+\/$/.test(rel)) throw new Error('chemin du moteur local refusé par jeu.html : ' + rel);
  return { url: `file://${JEU}/jeu.html?type=${arg('type', 'parc')}&lieu=${arg('lieu', '')}&el=${el}&mode=career&moteur=${rel}`, moteur: 'file://' + ENGINE + '/moteur.js' };
}

// dans la page : plein détail puis régime estimé ; durées en minutes de jeu (1 s de simulation = 0,5 min)
function essai([A, CH, ME, GR]) {
  let s = GR; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const DT = .05, att = () => { const q = fournit('attenteLieu', { quai: 0 }); return G.queue.length + q.quai; };
  try { act('closeHelp'); } catch (e) { } act('speed', 0); G.wx.type = 'clear'; G.wx.next = 1e6; G.crowd = A; G.auto = true; if (!G.open) act('open');
  const sain = () => { for (const k in G.wear) G.wear[k] = 0; G.liftBroken = G.brakeFault = false; for (const t of trains) { t.wear = 0; t.hs = false; if (t.fault) { t.fault = null; if (t.phase === 'fault') t.phase = 'ready'; } } };
  let opened = null; const press = () => { ui(); $('bGate').click(); }, pressRes = () => { ui(); $('bRes').click(); };
  const operateur = () => { // comme tools/check.js des parcs : sécurités ouvertes à l'arrivée, portillons ouverts pour embarquer, fermés train plein ou prêt, sécurités verrouillées
    const u = trains.find(t => t.st === 'station' && t.phase === 'unload' && count(t)); if (u && !G.resOpen) pressRes();
    const h = trains.find(t => t.st === 'station' && t.phase === 'board' && t.hs); if (h && G.resOpen && !G.gatesOpen && G.gate < .05) pressRes();
    const st = trains.find(t => t.st === 'station' && t.phase === 'board' && !t.hs);
    if (st) { if (!G.gatesOpen && opened !== st && !st.depReq) { if (!G.resOpen) pressRes(); press(); opened = st; }
      else if (G.gatesOpen && (st.depReq || count(st) === SEATS)) press();
      else if (!G.gatesOpen && G.gate < .05 && opened === st && (G.resOpen || st.rcT) && (st.depReq || count(st) === SEATS)) pressRes(); }
    else { if (G.gatesOpen) press(); if (!trains.some(t => t.st === 'station')) opened = null; } };
  const quai = new Map(), sejours = []; let partis = 0, n = 0, somme = 0;
  const pas = mes => { const avant = trains.map(t => t.st); step(DT); sain();
    trains.forEach((t, i) => { if (avant[i] !== 'station' && t.st === 'station') quai.set(t, G.played * 2);
      if (avant[i] === 'station' && t.st === 'run') { if (mes) partis += count(t); if (quai.has(t)) { sejours.push(G.played * 2 - quai.get(t)); quai.delete(t); } } }); };
  const p0 = G.played; for (let i = 0; G.played - p0 < CH; i++) { pas(false); if (i % 40 === 0) operateur(); }
  const P = lieuProfil(), t0 = G.time, sat0 = G.sat, F0 = att(); P.usures = {}; P.pannes = {}; P.trains = (P.trains || []).map(t => Object.assign({}, t, { usure: 0, hs: false, panne: '' }));
  const q0 = G.stats.quits, r0 = G.stats.turned, p1 = G.played; for (let i = 0; G.played - p1 < ME; i++) { pas(true); if (i % 40 === 0) { operateur(); n++; somme += att(); } }
  const detail = { passagers: partis, file: somme / n, abandons: G.stats.quits - q0, refoules: G.stats.turned - r0 };
  // régime estimé : même profil, même heure, même durée, même pas, file relevée au même rythme
  const estime = (p, depuisProfil) => { const e = ESTIME.neuf(), GL = { time: t0, day: 1, wx: { type: 'clear' }, sat: sat0, sandbox: false, horaires: [T_OPEN, T_CLOSE] };
    ESTIME.reprendre(e, p, Object.assign({}, P, depuisProfil ? {} : { intervalle: 0, tour: 0, tourMesure: false, capacite: null, enLigne: null }));
    if (!depuisProfil) Object.assign(p, ESTIME.fiche(SITE, OSM, typeof GAME !== 'undefined' ? GAME : null)); p.risques = []; p.train = null;
    e.file = F0; e.affluence = A; e.ouvert = true; e.passagers = 0; let k = 0, n2 = 0, s2 = 0;
    for (let tps = 0; tps < ME * 2 - 1e-9; tps += DT, k++) { GL.time += DT * .5; if (GL.time >= T_CLOSE) GL.time -= T_CLOSE - T_OPEN; const d = ESTIME.pas(e, p, DT, GL); GL.sat = clamp(GL.sat + d.satisfaction, 0, 100); if (k % 40 === 0) { n2++; s2 += ESTIME.attente(e); } }
    return { passagers: e.passagers, file: s2 / n2, abandons: e.abandons, refoules: e.refoules, intervalle: p.intervalle, tour: p.tour, capacite: p.capacite, enLigne: p.enLigne }; };
  const L = (() => { const C = OSM.cps; let l = 0; for (let i = 1; i < C.length; i++) l += Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1], C[i][2] - C[i - 1][2]); return l; })();
  return { detail, profil: estime({}, true), fiche: estime({}, false), mesures: { intervalle: P.intervalle, tour: P.tour, tourMesure: P.tourMesure, capacite: P.capacite, enLigne: P.enLigne, longueur: L, quai: sejours.length ? sejours.reduce((a, b) => a + b, 0) / sejours.length : 0, sat: Math.round(G.sat) } };
}

(async () => {
  const b = await pw.chromium.launch(); let echec = 0;
  const pc = (e, d) => d ? (100 * (e - d) / d).toFixed(1) + ' %' : '—';
  try {
    for (const el of ELS) for (const A of AFF) {
      const { url, moteur } = adresse(el), page = await b.newPage(), err = [];
      page.on('pageerror', e => err.push(String(e.message || e).slice(0, 160)));
      await page.addInitScript(() => { try { for (const k of Object.keys(localStorage)) if (k.startsWith('t2z.save.')) localStorage.removeItem(k); } catch (e) { } });
      await page.goto(url); await page.waitForFunction(() => window.G && typeof act === 'function' && typeof lieuProfil === 'function', null, { timeout: 20000 });
      const src = await page.evaluate(() => [...document.scripts].map(s => s.src).find(s => /\/moteur\.js$/.test(s)) || '');
      if (src !== moteur) throw new Error('moteur chargé « ' + src + ' » au lieu de ' + moteur);
      const r = await page.evaluate(essai, [A, CHAUFFE, MESURE, GRAINE]); await page.close();
      const m = r.mesures, d = r.detail;
      console.log(`${el} affluence ${Math.round(A * 100)} % (chauffe ${CHAUFFE} min, mesure ${MESURE} min de jeu, moteur local vérifié) : places ${m.capacite}, trains en service ${m.enLigne}, intervalle mesuré ${m.intervalle.toFixed(1)} s, tour ${m.tour.toFixed(1)} s${m.tourMesure ? '' : ' (non mesuré)'}, temps à quai ${m.quai.toFixed(1)} s, circuit ${Math.round(m.longueur)} m${err.length ? ', ERREURS ' + err.slice(0, 2).join(' | ') : ''}`);
      console.log(`  plein détail : passagers ${d.passagers}, file moyenne ${d.file.toFixed(1)} (abandons ${d.abandons}, refoulés ${d.refoules})`);
      for (const [nom, e] of [['profil mesuré', r.profil], ['fiche (données seules, ESTIMÉ)', r.fiche]])
        console.log(`  estimé, ${nom} : passagers ${e.passagers} (écart ${pc(e.passagers, d.passagers)}), file moyenne ${e.file.toFixed(1)} (écart ${pc(e.file, d.file)}) (abandons ${e.abandons}, refoulés ${e.refoules})` + (nom === 'profil mesuré' ? '' : ` ; intervalle ${e.intervalle.toFixed(1)} s, tour ${e.tour.toFixed(1)} s, en service ${e.enLigne}`));
      if (err.length) echec++;
    }
  } catch (e) { echec++; console.log('FAIL ' + String(e && e.message || e).split('\n')[0]); }
  await b.close(); process.exit(echec ? 1 : 0);
})();
