// Micro-test : aucune passerelle de service sur une voie en bois (propriétaire 07/12 : la travée de 3 m en fait déjà office), quel que soit SITE.catwalks ; acier et inversé inchangés.
require('./lib.js').essai('passerelle-bois', async ({ ouvrir, ok }) => {
  const n = page => page.evaluate(() => ({ fixe: CATW.walks.length, tours: CATW.towers.length, rail: CATW.yard.length, bois: WOODY }));
  const cas = [
    ['bois, passerelle Lift', { bois: true, passerelle: true }, 0, false],
    ['bois, choix explicite « both » sur le lift', { bois: true, passerelle: { Lift: 'both' } }, 0, false],
    ['bois, passerelle sur un rail mobile', { bois: true, pont: 'deux', passerellesRails: { garage: 'both' } }, 0, false],
    ['acier, passerelle Lift (inchangé)', { passerelle: true }, 1, true],
    ['inversé, plancher du lift (inchangé)', { inverse: true, passerelle: true }, 1, true],
    ['acier, rail mobile (inchangé)', { pont: 'deux', passerellesRails: { garage: 'both' } }, 1, true]];
  for (const [nom, o, plus, ex] of cas) { const page = await ouvrir(o), r = await n(page);
    ok(nom + ' : ' + (ex ? 'dessinée' : 'aucune passerelle'), ex ? r.fixe + r.rail > 0 && !r.bois : r.fixe + r.tours + r.rail === 0 && r.bois, r); await page.close(); }
});
