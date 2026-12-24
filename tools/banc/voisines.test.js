// Micro-test : attractions voisines (propriétaire 24/12, docs/plans/attractions-voisines.md). Un dépôt de jeu jetable : une attraction jouée et des voisines d'origines différentes ; calage par les
// objets OSM communs, rien de vivant, tracé simplifié non doublé, ordre vertical, voisines absente, illisible, lointaine ou sans objet commun = image identique au pixel.
const fs = require('fs'), os = require('os'), path = require('path');
const { construire, source } = require('./constructeur.js'), { jeuHtml } = require('../lieu-fictif.js');
require('./lib.js').essai('voisines', async ({ ok, navigateur, erreurs }) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voisines-')), D = [26, 12], DH = [-14.5, 20.25]; // origine de la voisine « b », puis de « haute », dans le repère de l'attraction jouée
  const bat = (i, d) => { const x = -30 + 25 * i - d[0], z = 48 - d[1]; return { k: 'building=yes', n: null, c: 1, p: [[x, z], [x + 6, z], [x + 6, z + 5], [x, z + 5], [x, z]], id: 'w70' + i, v: 1, t: { building: 'yes', height: '4' } }; };
  const communs = d => [0, 1, 2, 3].map(i => bat(i, d));
  // fichiers <el>.data.js et <el>.js d'une attraction : mini-site du banc, objets OSM ajoutés
  const attraction = (lieu, el, opt, ajoute) => { const dos = path.join(tmp, 'lieux', 'parc', lieu); fs.mkdirSync(dos, { recursive: true });
    const { OSM } = construire(opt); ajoute(OSM);
    fs.writeFileSync(path.join(dos, el + '.data.js'), 'const OSM=' + JSON.stringify(OSM) + ';\n');
    fs.writeFileSync(path.join(dos, el + '.js'), source(opt).split('\n').filter(l => !l.startsWith('const OSM=')).join('\n')); return dos; };
  const trace = (opt, d) => construire(opt).OSM.cps.filter((_, i) => i % 4 === 0).map(c => [c[0] + d[0], c[2] + d[1]]);
  const jouee = O => { O.feats.push(...communs([0, 0]), { k: 'highway=footway', n: null, c: 0, p: [[60, 0], [72, 0]], id: 'w77', v: 1, t: { highway: 'footway', layer: '1' } }); // allée layer 1 au-dessus de la voie de « b »
    O.others = [trace({}, D), trace({ bois: true }, DH), [[-38, -40], [-38, -58]]]; }; // tracés simplifiés des deux voisines, et d'une voie qui n'est pas dans le jeu
  for (const l of ['seul', 'plein', 'refus']) attraction(l, 'a', {}, jouee);
  attraction('plein', 'b', { inverse: true }, O => O.feats.push(...communs(D)));
  attraction('plein', 'haute', { bois: true, niveauCircuit: 2 }, O => O.feats.push(...communs(DH)));
  attraction('refus', 'loin', {}, O => O.feats.push(...communs([900, 0])));
  attraction('refus', 'inconnue', {}, () => {});
  const dos = attraction('refus', 'sansconfig', {}, O => O.feats.push(...communs(D))); fs.rmSync(path.join(dos, 'sansconfig.js'));
  attraction('refus', 'casse', {}, O => O.feats.push(...communs(D))); fs.writeFileSync(path.join(dos, 'casse.js'), 'const SITE={;');
  attraction('refus', 'plante', {}, O => O.feats.push(...communs(D))); fs.writeFileSync(path.join(dos, 'plante.js'), 'const SITE={id:"plante"};');
  const L = (id, els) => ({ type: 'parc', id, nom: id, elements: els.map(e => ({ id: e, nom: e })) });
  fs.writeFileSync(path.join(tmp, 'lieux', 'index.js'), 'const LIEUX=' + JSON.stringify([L('seul', ['a']), L('plein', ['a', 'b', 'haute']), L('refus', ['a', 'loin', 'absente', 'inconnue', 'sansconfig', 'casse', 'plante'])]) + ';\n');
  fs.writeFileSync(path.join(tmp, 'jeu.html'), jeuHtml().replace("load('lieux/'+type+'/'+lieu+'/'+el+'.js',()=>{", "const d='lieux/'+type+'/'+lieu+'/'+el;load('lieux/index.js',()=>load(d+'.data.js',()=>load(d+'.js',()=>{").replace("moteur.js');});", "moteur.js');})));"));

  const moteur = (process.env.MOTEUR ? path.relative(tmp, path.resolve(process.env.MOTEUR)) : path.relative(tmp, path.join(__dirname, '..', '..', 'engine'))) + '/';
  const joue = async lieu => { const p = await navigateur().newPage({ viewport: { width: 800, height: 600 } }); p.on('pageerror', e => erreurs.push(String(e.message || e).slice(0, 200)));
    await p.addInitScript(() => { if (window.top !== window) return; // images comparables : aléa et horloge figés dans la page
      let s = 1; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; performance.now = () => 1000; Date.now = () => 1.7e12; window.requestAnimationFrame = () => 0;
      window.graine = () => { s = 1; }; localStorage.clear(); addEventListener('t2z-voisines', () => { window.FINI = 1; }); });
    await p.goto('file://' + tmp + '/jeu.html?type=parc&lieu=' + lieu + '&el=a&mode=sandbox&moteur=' + moteur);
    await p.waitForFunction(() => window.FINI, null, { timeout: 20000, polling: 100 }); // requestAnimationFrame est figé
    await p.evaluate(() => { try { act('closeHelp'); } catch (e) {} act('speed', 0); G.wx.next = 1e6; }); return p; };
  const image = (p, x, z, s) => p.evaluate(([x, z, s]) => { graine(); cam.g = null; cam.follow = -1; cam.x = x; cam.z = z; cam.s = s; for (let i = 0; i < 4; i++) render(0); return cv.toDataURL(); }, [x, z, s]);

  try {
    const [seul, plein, refus] = await Promise.all(['seul', 'plein', 'refus'].map(joue));
    const r = await plein.evaluate(() => ({ v: VOISINES.map(V => ({ id: V.id, d: V.d })), non: VOISINES_REFUS, oth: OTH.map(o => o.P[0]),
      vivant: VOISINES.map(V => { const w = V.cadre.contentWindow; return w.eval('[trains.length,typeof OPS!=="undefined"?OPS.length:0,document.querySelectorAll("canvas").length>=0]'); }),
      cles: Object.keys(localStorage).filter(k => /\.(b|haute)\./.test(k)), cadres: document.querySelectorAll('iframe').length }));
    ok('deux voisines installées, calées sur les objets OSM communs (origines différentes)', r.v.length === 2 && [[r.v[0], D], [r.v[1], DH]].every(([v, d]) => Math.hypot(v.d[0] - d[0], v.d[1] - d[1]) < .001), r);
    ok('rien de vivant : aucun train ni opérateur, aucune sauvegarde de voisine', r.vivant.every(v => !v[0] && !v[1]) && !r.cles.length, r);
    ok('tracés simplifiés des voisines retirés, celui d\'une voie absente du jeu gardé', r.oth.length === 1 && r.oth[0][0] === -38, r.oth);
    // ordre des objets d'une image : tronçons d'ici, tronçons des voisines (id), allée de niveau
    const o = await plein.evaluate(() => { cam.x = 30; cam.z = 5; cam.s = 5; for (const V of VOISINES) { const t = V.trace; V.trace = (q, s) => { seq.push({ v: V.id, r: q.r || 0, h: q.h }); return t(q, s); }; }
      const e = EXTENSIONS.find(x => x.dessinObjet), d0 = e.dessinObjet, S0 = Object.assign({}, SURF), P77 = OSM.feats.find(f => f.id === 'w77').p; let seq = [];
      e.dessinObjet = (q, s) => { if (chunks.includes(q)) seq.push({ v: 'ici', r: q.r || 0, h: q.h }); return d0(q, s); };
      for (const k of Object.keys(SURF)) SURF[k] = q => { if ((q.pts || q) === P77) seq.push({ v: 'allée' }); return S0[k](q); };
      FIGE_GEN++; render(0); e.dessinObjet = d0; Object.assign(SURF, S0); return { seq, part: EXTENSIONS.find(x => x.voisinesPart).voisinesPart() }; });
    const pos = f => o.seq.map((q, i) => f(q) ? i : -1).filter(i => i >= 0), S = o.seq, ici = pos(q => q.v === 'ici'), b = pos(q => q.v === 'b'), haute = pos(q => q.v === 'haute'), al = pos(q => q.v === 'allée');
    ok('voisine de niveau 2 au-dessus de la voie d\'ici', haute.filter(i => S[i].r === 2).length && Math.min(...haute.filter(i => S[i].r === 2 && i > ici[0])) > Math.max(...ici), { ici: ici.length, haute });
    ok('allée layer 1 au-dessus de la voisine sans niveau', al.length === 1 && b.length && Math.max(...b) < al[0], { al, b: b.slice(-3) });
    ok('couche figée et objets triés un par un tous deux utilisés', o.part[0] > 0 && o.part[1] > 0, o.part);
    const ref = await refus.evaluate(() => ({ v: VOISINES.length, non: VOISINES_REFUS, cadres: document.querySelectorAll('iframe').length, oth: OTH.length }));
    ok('voisine lointaine, absente, sans objet commun, sans configuration, illisible ou incomplète : écartée avec sa raison, cadre retiré', !ref.v && ref.non.length === 6 && !ref.cadres && ref.oth === 3, ref);
    for (const [nom, ...v] of [['ensemble', 14, -2, 5], ['près', 30, 10, 20]]) ok('sans voisine utilisable, image identique au pixel (' + nom + ')', await image(refus, ...v) === await image(seul, ...v));
    ok('voisines vues à l\'écran', await image(plein, 60, 10, 8) !== await image(seul, 60, 10, 8));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
