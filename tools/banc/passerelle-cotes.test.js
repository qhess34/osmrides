// Micro-test : côté des passerelles de service par zone (SITE.catwalks.side : both / left / right / none / auto, 1 / -1 d'avant) ; zone au sol (option freins).
require('./lib.js').essai('passerelle-cotes', async ({ ouvrir, ok }) => {
  const lire = () => ({ n: CATW.walks.length, L: CATW.walks.filter(w => w.id === 'Lift').map(w => w.sd).sort(), B: CATW.walks.filter(w => w.id === 'B1').map(w => w.sd).sort(), tw: CATW.towers.length,
    seq: JSON.stringify(CATW.walks.map(w => [w.id, w.sd, w.i0, w.i1])) });
  const essai = async (opt, nom, cond) => { const page = await ouvrir(opt), r = await page.evaluate(lire); ok(nom, cond(r), r); await page.close(); return r; };
  await essai({ passerelle: true, freins: true }, 'ancien (Lift:1) : une passerelle à droite', r => r.L.length === 1 && r.L[0] === 1);
  const nu = await essai({ passerelle: {}, freins: true }, 'zone non réglée : aucune passerelle inventée (31/12)', r => r.n === 0 && r.tw === 0);
  if (process.env.CAPTURE) { const pc = await ouvrir({ passerelle: { Lift: 'both' }, freins: true }); await pc.evaluate(() => { cam.follow = -1; cam.g = null; cam.x = 20; cam.z = 30; cam.s = 14; render(1 / 30); }); await pc.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 60 }); await pc.close(); } // capture facultative : CAPTURE=<fichier.jpg>
  await essai({ passerelle: { Lift: 'both' }, freins: true }, 'both : deux passerelles de côtés opposés, tour une seule fois', r => r.L.length === 2 && r.L[0] === -1 && r.L[1] === 1);
  await essai({ passerelle: { Lift: 'left' }, freins: true }, 'left : une passerelle à gauche', r => r.L.length === 1 && r.L[0] === -1);
  await essai({ passerelle: { Lift: 'right' }, freins: true }, 'right : une passerelle à droite', r => r.L.length === 1 && r.L[0] === 1);
  await essai({ passerelle: { Lift: -1 }, freins: true }, '-1 : gauche (ancien)', r => r.L.length === 1 && r.L[0] === -1);
  await essai({ passerelle: { Lift: 'none' }, freins: true }, 'none : aucune sur le lift', r => r.L.length === 0);
  const un = await essai({ passerelle: { Lift: 'none', B1: 'left' }, freins: true, montee: true }, 'B1 surélevée, left : une passerelle à gauche et une tour', r => r.B.length === 1 && r.B[0] === -1 && r.tw >= 1);
  await essai({ passerelle: { Lift: 'none', B1: 'both' }, freins: true, montee: true }, 'B1 surélevée, both : deux côtés, mêmes tours qu\'un seul côté', r => r.B.length === 2 && r.B[0] === -1 && r.B[1] === 1 && r.tw === un.tw);
  await essai({ passerelle: { Lift: 'none', B1: 'none' }, freins: true, montee: true }, 'B1 surélevée, none : aucune', r => r.B.length === 0);
  await essai({ passerelle: { Lift: 'none', B1: 'both' }, freins: true }, 'B1 au sol, both : deux passerelles sans tour', r => r.B.length === 2 && r.tw === 0);
  await essai({ passerelle: { Lift: 'none', B1: 'right' }, freins: true }, 'B1 au sol, right : une passerelle à droite', r => r.B.length === 1 && r.B[0] === 1);
  await essai({ passerelle: { Lift: 'none', B1: 'none' }, freins: true }, 'B1 au sol, none : aucune', r => r.B.length === 0);
await essai({ passerelle: { Lift: 'auto' }, freins: true }, 'auto : une passerelle, côté le plus dégagé', r => r.L.length === 1);
  for (const bob of [false, true]) { // passerelle posée sur un rail ordinaire ; bob : gouttière étroite dessous
    const jeu = R => ({ freins: true, sorte: bob ? 'bob' : undefined, passerelle: { Lift: 'none' }, jeu: { version: 1, site: { catwalks: { rails: R } } } }), page = await ouvrir(jeu([]));
    const s0 = await page.evaluate(() => { const occ = s => BLK.some((b, i) => s > BZ0[i] - TLEN - 14 && s < b + 14) || s < S_ST + 26 || s > L - TLEN - 26 || s > S_LIFT0 - 14 && s < S_LIFT1 + 14 || S_BRK && s > S_BRK - 14; for (let s = 0; s < L; s++) if (!occ(s) && !occ(s + 12)) return PROF.inv(s); return -1; }); await page.close();
    const p2 = await ouvrir(jeu([{ s: [s0, s0 + 12], side: 'right' }])), r = await p2.evaluate(() => { const o = freinsEd().rails[0], W = CATW.walks.filter(w => w.id === 'T0'), m = (o.a + o.b) / 2; return { BOB, n: W.length, sd: W[0] && W[0].sd, lg: W[0] && (W[0].i1 - W[0].i0) * DS, t: TRF(m), loin: TRF(o.b + 6), fn: TRFN }; }); await p2.close();
    ok('rail ordinaire' + (bob ? ' (bob, gouttière étroite dessous seulement)' : '') + ' : passerelle de 12 m à droite', s0 >= 0 && r.BOB === bob && r.n === 1 && r.sd === 1 && Math.abs(r.lg - 12) < 1.6 && r.t === r.fn && (!bob || r.fn < 1 && r.loin === 1), { s0, r }); }
});
