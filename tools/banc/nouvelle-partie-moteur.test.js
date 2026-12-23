'use strict';
// « Nouvelle partie » garde la version du moteur demandée dans l'adresse (&moteur=). Avant (23/12) : elle la perdait et rechargeait le moteur publié depuis Internet ;
// blocage sans réseau, et les tests des parcs vérifiaient la nouvelle partie sur l'ancien moteur.
const M = '../../engine/'; process.env.MOTEUR = M;
require('./lib.js').essai('nouvelle-partie-moteur', async ({ ouvrir, ok }) => {
  for (const [b, mode] of [['#bNewCareer', 'career'], ['#bNewSandbox', 'sandbox']]) {
    const page = await ouvrir({}, { mode: 'career' }); let url = null;
    await page.route(/jeu\.html/, r => { url = r.request().url(); return r.fulfill({ contentType: 'text/html', body: 'ok' }); });
    await page.evaluate(() => act('help')); await page.click('#bNew'); await page.click(b);
    for (let i = 0; i < 50 && !url; i++) await new Promise(f => setTimeout(f, 50));
    const q = url ? new URL(url).searchParams : null;
    ok(mode + ' : adresse rechargée avec le même moteur et le bon mode', q && q.get('moteur') === M && q.get('mode') === mode, url); await page.close();
  }
});
