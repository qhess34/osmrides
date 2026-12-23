// Micro-test : essai automatique de l'éditeur (engine/montagnes-russes/essai.js) : tours et passagers sur un site qui fonctionne, raison dite sur un site bloqué.
require('./lib.js').essai('essai-auto', async ({ ouvrir, ok }) => {
  const jouer = async prep => {
    const page = await ouvrir({}, { width: 320, height: 240 });
    const r = await page.evaluate(p => { if (p) eval(p); let r; do r = essaiPas(2000); while (!r.fini); return r; }, prep);
    await page.close(); return r;
  };
  const r = await jouer('');
  ok('site complet : l\'attraction fonctionne, tour chronométré et passagers', r.ok && r.faits.some(t => /Un tour dure/.test(t)) && r.faits.some(t => /passagers? en/.test(t)), r);
  const b = await jouer('act("estop")');
  ok('arrêt d\'urgence : « Aucun départ » avec sa raison', !b.ok && b.bloque.some(t => /Aucun départ : arrêt d'urgence/.test(t)), b);
});
