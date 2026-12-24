'use strict';
/* Micro-test (propriétaire 23/12, Menhir Express) : « la file est au dessus » : une passerelle de la file (layer=1) passe au-dessus de la voie d'eau de niveau inférieur, au-dessous à niveau égal
   ou supérieur ; « transition entre matières des files en ligne droite, pas avec demi-cercles » : limite droite entre deux matières, que la file soit relevée ou non. */
const path = require('path'), fs = require('fs'), os = require('os');
const { pw } = require('./lib.js'), { ecrireEau } = require('./eau.js');
(async () => {
  let fails = 0, browser; const errors = [], out = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eau-file-'));
  const ok = (n, c, info) => { if (!c) fails++; out.push((c ? 'ok   ' : 'FAIL ') + n + (!c && info !== undefined ? ' ' + JSON.stringify(info) : '')); };
  const lis = async opt => { const f = ecrireEau(fs.mkdtempSync(path.join(tmp, 's')), opt), page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
    await page.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(f) + '&mode=sandbox' + (process.env.MOTEUR ? '&moteur=' + encodeURIComponent(process.env.MOTEUR) : ''));
    await page.waitForFunction(() => window.G && typeof EAU !== 'undefined', null, { timeout: 15000 });
    const r = await page.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; bateaux.length = 0; strollers.length = 0; cam.g = null; cam.x = 1; cam.z = 10; cam.s = 40; for (let i = 0; i < 3; i++) render(1 / 30);
      const bois = (x, z) => { let n = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const c = ctx.getImageData(Math.round(((x - cam.x) * cam.s + VW / 2) * DPR) + 2 * i, Math.round(((z - cam.z) * cam.s + VH / 2) * DPR) + 2 * j, 1, 1).data; n += c[0] - c[2]; } return Math.round(n / 25); }; // rouge moins bleu : bois > asphalte, eau
      const pres = (P, x, z) => P.some((q, i) => i && dPl(x, z, [P[i - 1], q]) < .2), v = (x, z, hd) => ({ e: SEGS[0], x, z, hd }), u = QUP.find(u => u.ids.has('w170'));
      const lum = () => { let n = 0; for (let i = -9; i <= 9; i++) { const c = ctx.getImageData(Math.round(((-4.3 - cam.x) * cam.s + VW / 2) * DPR), Math.round(((-18 + i * .06 - cam.z) * cam.s + VH / 2) * DPR), 1, 1).data; n += (c[0] + c[1] + c[2]) / 3; } return Math.round(n / 19); };
      const voir = z => { cam.z = z; for (let i = 0; i < 2; i++) render(1 / 30); }; voir(-18); G.convoyeur = true; const gare = lum(), g0 = tapisGare; step(1); const avance = tapisGare - g0; G.estop = true; step(1); const arret = tapisGare - g0 - avance; G.estop = false; voir(10);
      const zone = (x, z) => [...ctx.getImageData(Math.round(((x - cam.x) * cam.s + VW / 2) * DPR) - 6, Math.round(((z - cam.z) * cam.s + VH / 2) * DPR) - 6, 13, 13).data], file = G.queue;
      const ecart = (x, z, hd) => { G.queue = []; render(0); const a = zone(x, z); G.queue = [Object.assign(v(x, z, hd), { ci: 0, ph: 0, mv: 0 })]; render(0); const b = zone(x, z); return a.filter((c, i) => Math.abs(c - b[i]) > 12).length; };
      const vus = [2.5, 1.5, .5, -.5, -1.5, -2.5, -3.5, -6].map(x => ecart(x, 10, -Math.PI / 2)), cache = ecart(0, 10.4, 0); G.queue = file;
      return { vus, cache, marches: (STAIRS.find(o => o.id === 'w173') || {}).rkU, gare, avance, arret, fermes: [8.85, 11.15].map(z => QPCS.some(p => pres(p.R, 0, z) || pres(p.R, 0, z > 10 ? z - .1 : z + .1))), melange: QPCS.some(p => p.R.some((m, i) => i && m[2] && p.R[i - 1][2] && autreNiveau(m[2].wid, p.R[i - 1][2].wid, m[0], m[1]))),
        dessous: u ? dessousQup(u, v(0, 10.4, 0)) : null, dessus: u ? dessousQup(u, v(.2, 10, Math.PI / 2)) : null, croise: bois(-4, 10), bois: bois(-7, 10), asphalte: bois(8, 10), avant: [-.5, 0, .5].map(d => bois(4.7, 10 + d)), apres: [-.5, 0, .5].map(d => bois(5.3, 10 + d)), id: (cheminA(-4, 10, .2) || {}).id, sur: !!(cheminA(-4, 10, .2) || {}).sur }; });
    await page.close(); return r; };
  const droite = r => { const m = (r.bois + r.asphalte) / 2; return r.bois - r.asphalte > 15 && r.avant.every(v => v > m) && r.apres.every(v => v < m); };
  try {
    browser = await pw.chromium.launch();
    const a = await lis({ passerelle: 1 }), b = await lis({ passerelle: 0 }), c = await lis({ passerelle: 1, niveauEau: 2 });
    ok('file layer=1 sur un canal sans niveau : dessinée au-dessus et prend le clic', Math.abs(a.croise - a.bois) < 15 && a.sur && a.id === 'w170', a);
    const e = await lis({ shape: 'bouee' });
    ok('gare des bûches : tapis roulant noir ; bouées : canal', a.gare < 60 && e.gare > 80, [a.gare, e.gare]);
    ok('le tapis de la gare avance avec les bateaux, arrêté à l\'arrêt d\'urgence', Math.abs(a.avance - .4) < .01 && a.arret === 0, a);
    ok('même niveau : le canal reste au-dessus', b.bois - b.croise > 25 && !b.sur, b);
    ok('canal layer=2 : il passe au-dessus de la file layer=1', c.bois - c.croise > 25 && !c.sur, c);
    // l'allée w172 (sans niveau) passe sous la passerelle w170 (layer=1) en x = 0, sans nœud commun ; à niveau égal, c'est un croisement et le garde-corps s'ouvre
    const s = await lis({ passerelle: 1, dessous: 1 }), t = await lis({ passerelle: 0, dessous: 1 });
    ok('allée sous la passerelle : garde-corps continu des deux côtés, aucun raccord entre les niveaux', s.fermes.every(Boolean) && !s.melange, s);
    ok('même niveau : le garde-corps reste ouvert au croisement', !t.fermes[0] && !t.fermes[1], t);
    ok('visiteur sous la passerelle : pas dessiné dessus ; visiteur de la passerelle : dessiné', s.dessous === true && s.dessus === false, s);
    // w170 commence par un escalier OSM de même niveau : un visiteur se voit partout, sur l'escalier comme sur le chemin ; celui du dessous reste caché (propriétaire 24/12, Menhir Express)
    const m = await lis({ passerelle: 1, dessous: 1, escalier: 1 });
    ok('escalier de la file relevé au-dessus d\'une allée : dessiné à son rang', m.marches === 1, m);
    ok('visiteurs visibles tout le long de l\'escalier et du chemin qui le prolonge, celui du dessous caché', m.vus.every(n => n > 20) && m.cache === 0, m);
    ok('limite droite entre bois et asphalte (file relevée)', droite(a), a);
    ok('limite droite entre bois et asphalte (file au sol)', droite(b), b);
  } catch (e) { fails++; out.push('FAIL exception ' + String(e.message).split('\n')[0]); }
  if (browser) await browser.close();
  if (errors.length) { fails++; out.push('FAIL pageerror ' + errors.slice(0, 2).join(' | ')); }
  console.log(out.join('\n')); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(fails ? 1 : 0);
})();
