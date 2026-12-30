#!/usr/bin/env node
'use strict';
/* Preuve qu'un changement ne change rien à l'écran : les quatre attractions sont dessinées avec le moteur de référence et avec celui d'ici (aléa, horloge et images figés), puis comparées au pixel.
     git worktree add /tmp/ref HEAD && NODE_PATH=$(npm root -g) node tools/rendu-identique.js /tmp/ref/engine [--parcs=../osmrides_parks] [--attractions=menhir-express,zeus]
   Les attractions voisines (engine/noyau/voisines.js), chargées en différé, sont ôtées du catalogue pour que la comparaison ne dépende pas du moment de la capture.
   Une ligne par attraction ; code 1 si une image diffère ou si une page est en erreur. */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const LIB = path.resolve(__dirname, '..'), args = process.argv.slice(2);
const PARCS = path.resolve((args.find(a => a.startsWith('--parcs=')) || '').slice(8) || path.join(LIB, '..', 'osmrides_parks'));
const REF = path.resolve(args.find(a => !a.startsWith('--')) || '');
if (!fs.existsSync(path.join(REF, 'moteur.js'))) { console.error('usage : node tools/rendu-identique.js <dossier engine de référence>'); process.exit(2); }

async function images(b, el, moteur) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message));
  await p.addInitScript(() => {
    let s = 1; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    performance.now = () => 1000; Date.now = () => 1.7e12; window.requestAnimationFrame = () => 0; window.__graine = () => { s = 1; };
  });
  await p.route('**/lieux/index.js', async r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(PARCS, 'lieux', 'index.js'), 'utf8') + '\n;window.__sansVoisines=1;LIEUX.forEach(l=>{l.elements=(l.elements||[]).filter(e=>e.id===' + JSON.stringify(el) + ');});' }));
  const url = 'file://' + PARCS + '/jeu.html?type=parc&lieu=asterix&el=' + el + '&moteur=' + path.relative(PARCS, moteur) + '/';
  await p.goto(url); await p.waitForFunction(() => typeof render === 'function' && document.readyState === 'complete');
  await p.waitForTimeout(1200);
  const charge = await p.evaluate(() => [...document.scripts].map(s => s.src).filter(s => /noyau\/base\.js$/.test(s))[0] || '');
  if (!await p.evaluate(() => window.__sansVoisines)) erreurs.push('catalogue non remplacé : voisines présentes');
  if (charge !== 'file://' + moteur + '/noyau/base.js') erreurs.push('moteur chargé inattendu : ' + charge);
  const vues = await p.evaluate(() => {
    localStorage.clear(); __graine(); act('speed', 0); G.wx.next = 1e9;
    const out = [], pose = (nom) => { for (let i = 0; i < 3; i++) render(.05); out.push([nom, cv.toDataURL()]); };
    const vue = (x, z, s) => { cam.g = null; cam.follow = -1; cam.x = x; cam.z = z; cam.s = s; };
    pose('ouverture');
    act('open'); G.crowd = 3; for (let i = 0; i < 2500; i++) step(.05);
    const st = SITE.stationPoly, cx = st.reduce((a, q) => a + q[0], 0) / st.length, cz = st.reduce((a, q) => a + q[1], 0) / st.length;
    for (const [nom, x, z, s] of [['ensemble', VIEW.x, VIEW.z, 4], ['gare', cx, cz, 16], ['près', cx, cz, 34], ['nord-ouest', VIEW.x - 40, VIEW.z - 40, 11], ['sud-est', VIEW.x + 40, VIEW.z + 40, 11]]) { vue(x, z, s); pose(nom); }
    act('roof'); for (let i = 0; i < 40; i++) render(.05); vue(cx, cz, 16); pose('gare sans toits');
    return out;
  });
  await p.close();
  return { vues, erreurs };
}

(async () => {
  const b = await chromium.launch(); let fail = 0;
  for (const el of ((args.find(a => a.startsWith('--attractions=')) || '').slice(14) || 'zeus,goudurix,oziris,hourra').split(',')) {
    const a = await images(b, el, REF), n = await images(b, el, path.join(LIB, 'engine'));
    const diff = a.vues.filter((v, i) => !n.vues[i] || n.vues[i][1] !== v[1]).map(v => v[0]), err = [...a.erreurs, ...n.erreurs];
    if (new Set(a.vues.map(v => v[1])).size < 4) err.push('images suspectes : presque toutes pareilles');
    if (diff.length || err.length) fail++;
    console.log((diff.length || err.length ? 'FAIL ' : 'PASS ') + el + ' : ' + (diff.length ? 'images différentes : ' + diff.join(', ') : a.vues.length + ' vues identiques') + (err.length ? ' ; erreurs : ' + err.slice(0, 3).join(' | ') : ''));
  }
  await b.close(); process.exit(fail ? 1 : 0);
})();
