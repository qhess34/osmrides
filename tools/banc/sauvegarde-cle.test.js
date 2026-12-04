// Micro-test : clé de sauvegarde sans cleSauvegarde() du jeu (catalogue lieux/index.js fait de données seules) : le moteur se charge et sauvegarde sous t2z.save.<type>.<lieu>.<el>.<mode>.
require('./lib.js').essai('sauvegarde-cle', async ({ ouvrir, ok }) => {
  const p = await ouvrir({}, { sansCle: true });
  const r = await p.evaluate(() => { dispatchEvent(new Event('pagehide')); const k = []; for (let i = 0; i < localStorage.length; i++) k.push(localStorage.key(i)); return { fn: typeof cleSauvegarde, rendu: typeof render, k, id: SITE.id }; });
  ok('sans cleSauvegarde du jeu : le moteur se charge', r.fn === 'undefined' && r.rendu === 'function', r);
  ok('partie sauvegardée sous la clé t2z.save.<type>.<lieu>.<el>.sandbox', r.k.some(k => k === 't2z.save.' + undefined + '.' + undefined + '.' + r.id + '.sandbox'), r.k);
  await p.close();
});
