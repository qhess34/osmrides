'use strict';
// Micro-test : bouton de position d'un rail mobile survolé au pupitre = ses rails surlignés sur la carte à cette position, sans aucune commande (engine/montagnes-russes/pupitre.js).
require('./lib.js').essai('pupitre-survol', async ({ ouvrir, ok }) => {
  const essaie = async (nom, o, sel) => { const p = await ouvrir(o);
    const pos = () => p.evaluate(() => JSON.stringify([G.dev, G.ra, G.mv])), vue = () => p.evaluate(() => { render(0); return posVue; }), av = await pos();
    await p.$eval(sel, b => b.scrollIntoView({ block: 'center' })); await p.hover(sel); const a = await vue(); await p.mouse.move(2, 2); const b = await vue();
    await p.focus(sel); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); const c = await vue(); const att = await p.evaluate(s => posTraces(document.querySelector(s)), sel);
    ok(nom + ' : survol et focus clavier = rails surlignés, rien de commandé', !!a && a.length >= 1 && a[0].length > 1 && a.flat(2).every(isFinite) && JSON.stringify(a) === JSON.stringify(att) && b === null && JSON.stringify(c) === JSON.stringify(a) && await pos() === av, { a: a && a.length, b, c: c && c.length });
    await p.close(); };
  await essaie('aiguillage, voie 1', {}, '#y1');
  await essaie('rail du circuit indépendant, retiré', { railsS: true }, '#yA1');
  await essaie('rail mobile du circuit, « Écarté »', { railMobile: 'avant', movs: [[0, 10, 0, 16]], jeu: { version: 1, site: { movs: { w9001: { pos: [{ name: 'Circuit', d: 0 }, { name: 'Écarté', d: -3 }] } } } } }, '#mv0_1');
});
