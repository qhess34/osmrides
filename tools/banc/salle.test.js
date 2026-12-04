// Micro-test : salle de contrôle (OSM.ctl, docs/ref/decor.md « Salle de contrôle ») : son bâtiment OSM se dessine après les autres toits
// (un grand bâtiment voisin qui la recouvre en partie ne la cache pas) ; sans OSM.ctl, ordre d'avant.
require('./lib.js').essai('salle', async ({ ouvrir, ok }) => {
  for (const [opt] of [[true], ['sansCtl']]) {
    const page = await ouvrir({ salle: opt });
    const r = await page.evaluate(() => { const log = [], f = drawBld; drawBld = (b, s) => { if (b.h === 8 || b.h === 5) log.push(b.h === 8 ? 'grand' : 'salle'); return f(b, s); };
      render(1 / 30); drawBld = f; return log; });
    const ordre = r.join(',');
    ok(opt === true ? 'avec OSM.ctl : la salle est dessinée après le grand bâtiment qui la recouvre' : 'sans OSM.ctl : ordre de la liste (salle puis grand bâtiment)',
      ordre === (opt === true ? 'grand,salle' : 'salle,grand'), r);
    await page.close();
  }
});
