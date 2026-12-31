// Micro-test : niveaux affichés (propriétaire 30/12 : « ajouter des boutons pour masquer des niveaux individuellement ») : un bouton par niveau présent, aucun s'il n'y en a qu'un ; n'afficher qu'un niveau change
// l'image, jamais la partie ; un objet masqué ne prend pas le clic (cheminA) ; tout remontré : image d'avant.
require('./lib.js').essai('niveaux-affiches', async ({ ouvrir, ok }) => {
  let page = await ouvrir({});
  ok('un seul niveau : aucun bouton', await page.evaluate(() => NIVEAUX.length === 1 && !document.querySelector('[data-act=niveau]')));
  await page.close();
  page = await ouvrir({ fileCroise: 1 });
  const r = await page.evaluate(() => {
    act('speed', 0); G.open = true; for (let i = 0; i < 4800; i++) step(.05);
    const im = () => { cam.g = null; cam.follow = -1; cam.x = 3; cam.z = 10; cam.s = 12; for (let i = 0; i < 3; i++) render(0); return cv.toDataURL(); };
    const etat = () => JSON.stringify([G.queue.map(v => [v.x, v.z, v.r, v.lv]), trains.map(t => [t.s, t.v, t.st]), QWS.map(q => q.w)]);
    const e0 = etat(), a = im(), clic = cheminA(12, 14, .1); act('niveau', 0); const b = im(), c1 = cheminA(12, 14, .1), v = G.queue.filter(nivV).length; const tx = [...document.querySelectorAll('[data-act=niveau]')].map(b => b.textContent + (b.classList.contains('on') ? ' allumé' : ''));
    act('niveau', 1); const deux = NIVM.size; act('niveau', 0); const c = im(), voie = nivVoieMasquee(TR[0].p.x, TR[0].p.z, .5); act('niveau', 1); const d = im(), voie2 = nivVoieMasquee(TR[0].p.x, TR[0].p.z, .5), e1 = etat();
    act('niveau', 7); return { niv: NIVEAUX, tx, change: a !== b && b !== c, retour: a === d, memeEtat: e0 === e1, clic: clic && clic.id, c1: c1 && c1.id, voie, voie2, v, deux, inconnu: NIVM.size };
  });
  ok('un bouton par niveau présent ; allumé = affiché, seul ; deux allumés : les deux (propriétaire, 31/12)', r.niv.join() === '0,1' && r.tx.join() === 'Niveau 0 allumé,Niveau 1' && r.deux === 0, r);
  ok('masquer change l\'image, remontrer la rend identique', r.change && r.retour, r);
  ok('la partie ne change pas (visiteurs, trains, largeurs)', r.memeEtat, r);
  ok('chemin masqué : pas de clic ; voie masquée : pas de clic', r.clic === 'w162' && r.c1 !== 'w162' && r.voie === true && r.voie2 === false, r);
  ok('visiteurs du niveau masqués ; niveau inconnu ignoré', r.v > 0 && r.inconnu === 0, r);
  await page.close();
});
