'use strict';
/* Texte d'aide au passage de la souris sur les boutons du pupitre (propriétaire, 31/12), trains et bateaux : il reste ouvert tant que la souris est sur le bouton, même s'il clignote et si son texte change
   (compte à rebours d'une révision), et se ferme quand elle part. L'infobulle du navigateur, invisible sans écran, se fermait à chaque changement de `title`. Mécanisme : uiBulle(), engine/noyau/interface.js. */
const path = require('path'), fs = require('fs'), os = require('os');
const { essai } = require('./lib.js'), { ecrireEau } = require('./eau.js');
essai('pupitre-bulle', async ({ ouvrir, ok, navigateur, erreurs }) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bulle-'));
  // souris réelle sur le bouton, puis relevé à chaque image pendant `ms`
  const survole = async (p, sel, ms) => { await p.$eval(sel, b => b.scrollIntoView({ block: 'center' })); const q = await p.$eval(sel, b => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await p.mouse.move(q[0], q[1], { steps: 4 }); await p.waitForFunction(() => !$('bulle')?.hidden && $('bulle')?.isConnected, null, { timeout: 5000 }).catch(() => {});
    return p.evaluate(async ([s, d]) => { const e = document.querySelector(s), T = new Set(), t0 = performance.now(); let ferme = 0, attr = 0, n = 0;
      while (performance.now() - t0 < d) { await new Promise(requestAnimationFrame); n++; const b = $('bulle'); if (!b || b.hidden || !b.isConnected) ferme++; else T.add(b.textContent); if (e.hasAttribute('title')) attr++; }
      ui(); const b = $('bulle'), r = b && b.getBoundingClientRect(); return { n, ferme, attr, textes: T.size, mv: e.classList.contains('mv'), gris: e.disabled, ajour: !!b && b.textContent === e.title && !!e.title, dedans: !!r && r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }, [sel, ms]); };
  const part = (p, sel) => p.mouse.move(2, 2).then(() => p.evaluate(s => { ui(); const e = document.querySelector(s); return $('bulle').hidden && !!e.getAttribute('title') && !Object.prototype.hasOwnProperty.call(e, 'title'); }, sel));
  const tient = r => r.n > 5 && r.ferme === 0 && r.attr === 0 && r.ajour && r.dedans;
  try {
    const p = await ouvrir({ trains: 3, freins: true });
    await p.evaluate(() => { const t = trains.find(o => o.st === 'garage'); window.gi = t.i; t.wear = 60; t.rev = 500; act('speed', 1); }); const c = '#trB' + await p.evaluate(() => gi);
    const a = await survole(p, c, 2600); ok('train en révision : la case clignote, le texte reste ouvert et suit le compte à rebours', tient(a) && a.mv && a.textes >= 2, a);
    ok('souris partie : texte fermé, `title` rendu', await part(p, c));
    await p.evaluate(() => { act('speed', 0); G.gatesOpen = true; G.gate = .5; ui(); }); const b = await survole(p, '#bGate', 1100); ok('portillons en mouvement, partie en pause : ouvert', tient(b) && b.mv, b);
    await p.evaluate(() => { G.gate = 1; ui(); }); const b2 = await survole(p, '#bGate', 300); ok('fin du clignotement, souris immobile : toujours ouvert', tient(b2) && !b2.mv, b2);
    const g = await survole(p, '#zLift_t', 300); ok('d\'un bouton à l\'autre, bouton grisé : son propre texte', tient(g) && g.gris && await p.evaluate(() => $('bGate').hasAttribute('title')), g);
    ok('bouton retiré sous la souris : texte fermé', await p.evaluate(() => { const e = $('zLift_t'), P = e.parentNode; e.remove(); uiBulle(); const r = $('bulle').hidden && e.hasAttribute('title'); P.appendChild(e); return r; }));
    await p.mouse.move(2, 2); await p.evaluate(() => { document.addEventListener('click', () => $('view').requestFullscreen(), { once: true }); $('view').appendChild($('side')); $('side').style.cssText = 'position:absolute;top:0;left:0;z-index:5;max-height:500px;overflow:auto'; }); await p.mouse.click(700, 300); await p.waitForFunction(() => document.fullscreenElement);
    const f = await survole(p, '#bGate', 300); ok('plein écran : texte dans l\'élément affiché', tient(f) && await p.evaluate(() => document.fullscreenElement.contains($('bulle'))), f); await p.close();
    // bateaux : réparation au local de maintenance
    const e = await navigateur().newPage({ viewport: { width: 1000, height: 700 } }); e.on('pageerror', x => erreurs.push(String(x.message).slice(0, 200)));
    await e.goto('file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrireEau(path.join(tmp, 'atelier'), { water: { range: false, boats: 14, atelier: { x: .6, z: -15, angle: 90, w: 9, d: 4, places: 3 } } })) + '&mode=sandbox');
    await e.waitForFunction(() => window.G && typeof QUAI !== 'undefined' && window.act, null, { timeout: 15000 });
    await e.evaluate(() => { act('closeHelp'); act('speed', 0); G.wx.next = 1e6; act('tapisGare'); if (tapisAval()) act('tapisPartie', 'aval'); const o = bateaux[0]; for (const q of bateaux) if (q !== o) q.s = (ATL.sc + L / 2 + q.i * 8) % L;
      o.s = (ATL.sc + EAU.len / 2) % L; o.v = 0; o.seats.fill(null); G.atelier.sel = 0; act('treuil', 'sortir'); ui(); });
    const s = await survole(e, '#bAtS', 1100); ok('bateaux, treuil en marche : SORTIR clignote, texte ouvert', tient(s) && s.mv, s);
    await e.evaluate(() => { const o = bateaux[0]; for (let i = 0; i < 2400 && o.at.e !== 'stock'; i++) step(.05); act('speed', 1); });
    const r = await survole(e, '#atB0', 2600); ok('bateau en réparation : la case clignote, texte ouvert et à jour', tient(r) && r.mv && r.textes >= 2, r); ok('bateaux, souris partie : texte fermé, `title` rendu', await part(e, '#atB0'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
