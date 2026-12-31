// Micro-test (propriétaire 24/12, La Revanche des Pirates : « des gens se baladent dans la file alors que l'attraction est fermée ») : la file part de SITE.queue.entry0 même si le premier chemin de
// SITE.queue.ways est le dernier morceau ; toute la file est alors réservée, sans ligne droite inventée, et aucun promeneur n'y passe.
require('./lib.js').essai('file-entree', async ({ ouvrir, ok }) => {
  const p = await ouvrir({}), r = await p.evaluate(() => {
    const A = [[0, 0], [60, 0], [60, 20]], B = [[60, 20], [0, 20], [0, 40]], E = [0, 40], lg = R => R.parts.reduce((n, q) => n + plen(q.pts || q.loop), 0);
    return { ordre: lg(deduceParts([A, B], E, A[0])), inverse: lg(deduceParts([B, A], E, A[0])), sans: lg(deduceParts([B, A], E)), ailleurs: lg(deduceParts([A, B], E, [-5, 0])),
      foule: strollers.length, dedans: FOOT.some(f => f.P.some(q => SEGS.some(e => dPl(q[0], q[1], e.P) < 1.5))) }; });
  await p.close();
  ok('file complète (160 m) quel que soit l\'ordre des chemins', r.ordre === 160 && r.inverse === 160 && r.sans === 80, r);
  ok('entrée qui n\'est pas un nœud des chemins : premier chemin, comme avant', r.ailleurs === 160, r);
  ok('aucune promenade dans la file', !r.dedans, r);
  // sortie réservée comme la file (propriétaire 31/12, Romus et Rapidus : « des visiteurs qui se baladent dans la file de sortie ») ; l'allée publique qui la prolonge garde ses promeneurs
  const q = await ouvrir({ alleeSortie: true }), t = await q.evaluate(() => { const X = SITE.exit.path, a = X[0], b = X[1];
    return { sortie: FOOT.some(f => f.P.some(u => dPl(u[0], u[1], [a, b]) < 1.5)), allee: FOOT.some(f => f.P.some(u => Math.abs(u[0] - 50) < 1 && Math.abs(u[1] + 14) < .1)) }; });
  await q.close(); ok('aucune promenade dans la sortie, l\'allée publique qui suit reste parcourue', !t.sortie && t.allee, t);
});
