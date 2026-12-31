// Micro-test (propriétaire 31/12 : « editer les escaliers […] et choisir le type ») : escaliers de service des passerelles (engine/montagnes-russes/escaliers.js, SITE.catwalks.stairs et rails[i].stairs).
const S = require('../../editor/schema.js');
require('./lib.js').essai('escaliers-service', async ({ ouvrir, ok }) => {
  const jeu = c => ({ jeu: { version: 1, site: { catwalks: c } } }), B1 = { freins: true, montee: true, passerelle: { B1: 'right' } };
  const lire = () => { render(1 / 30); const W = CATW.walks[0], c = q => q.reduce((a, p) => [a[0] + p[0] / q.length, a[1] + p[1] / q.length], [0, 0]);
    return { bois: WOODY, W: CATW.walks.map(w => [w.id, w.sd, w.i0, w.i1]), T: CATW.towers.map(t => ({ z: t.zone, ty: t.type, i: t.i, sd: t.sd, h: t.h, y: t.y, c: c(t.poly) })), DS }; };
  const essai = async (o, f) => { const p = await ouvrir(o), r = await p.evaluate(f || lire); await p.close(); return r; };
  // place du sommet de la bosse (B1 surélevée de 3 m), abscisse d'origine
  const p = await ouvrir(B1), base = await p.evaluate(() => { const w = CATW.walks.find(q => q.id === 'B1'), q = CATW.proposer('B1'); let m = w.i0; for (let i = w.i0; i <= w.i1; i++) if (TR[i].p.y > TR[m].p.y) m = i;
    return { t: CATW.towers.length, q, s: +PROF.inv(m * DS).toFixed(2), m, s0: PROF.inv(w.i0 * DS), s1: PROF.inv(w.i1 * DS), L, i0: w.i0, i1: w.i1, y: TR[m].p.y - ST_Y }; });
  ok('passerelle réglée, escalier non réglé : aucun escalier ; une place est proposée du côté de la passerelle', base.t === 0 && base.q && base.q.side === 'right' && base.y > 2, base);
  const chaud = await p.evaluate(s => { const poser = L => { const n = JSON.parse(JSON.stringify(GM)); n.site = { catwalks: { stairs: { B1: L } } }; return applyGame(n).reconstruire.length; }, r = [];
    for (const type of ['ladder', 'straight', 'spiral']) { const rec = poser([{ s, type, side: 'right' }]), t = CATW.towers[0]; let n = 0; const f = drawEscalier; drawEscalier = q => { n++; return f(q); }; cam.g = null; cam.follow = -1; cam.x = t.x; cam.z = t.z; cam.s = 14; render(1 / 30); drawEscalier = f;
      const d = q => (q[0] - t.x) * t.nx + (q[1] - t.z) * t.nz; r.push({ type: t.type, rec, n, i: t.i, h: t.h, lg: Math.max(...t.poly.map(q => (q[0] - t.x) * t.ux + (q[1] - t.z) * t.uz)) - Math.min(...t.poly.map(q => (q[0] - t.x) * t.ux + (q[1] - t.z) * t.uz)), ext: Math.min(...t.poly.map(d)) > .5, volees: t.fl.length, marches: (t.marches || []).length }); }
    poser([{ s, type: 'ladder' }, { s: PROF.inv(CATW.walks[0].i0 * DS + 6), type: 'spiral' }]); const deux = CATW.towers.length; poser([]); return { r, deux, zero: CATW.towers.length }; }, base.s);
  ok('les trois types : appliqués à chaud, dessinés, à la place réglée, au bord extérieur de la passerelle', chaud.r.map(t => t.type).join() === 'ladder,straight,spiral' && chaud.r.every(t => t.rec === 0 && t.n === 1 && t.i === base.m && t.ext && Math.abs(t.h - base.y) < .01), chaud);
  ok('formes : échelle étroite, volées superposées, marches en éventail', chaud.r[0].lg < .8 && chaud.r[1].volees === 2 && chaud.r[2].marches >= 10, chaud.r);
  ok('plusieurs escaliers par passerelle, puis retrait', chaud.deux === 2 && chaud.zero === 0, chaud);
  const suivi = await p.evaluate(m => { const f = TR[m], q = CATW.suivre('B1', f.p.x, f.p.z), loin = CATW.suivre('B1', 500, 500); return { q, i: q && Math.round(PROF.eff(q.s) / DS), loin: loin && Math.round(PROF.eff(loin.s) / DS) }; }, base.m);
  ok('éditeur : un point de la carte est ramené sur la passerelle, dans ses limites', suivi.i === base.m && suivi.loin >= base.i0 && suivi.loin <= base.i1, suivi);
  await p.close();
  if (process.env.CAPTURE) { const u = k => +(base.s0 + (base.s1 - base.s0) * k).toFixed(2), q = await ouvrir(Object.assign({}, B1, { passerelle: { B1: 'both' } }, jeu({ stairs: { B1: [{ s: u(.3), type: 'ladder', side: 'right' }, { s: u(.75), type: 'spiral', side: 'right' }, { s: u(.2), type: 'straight', side: 'left' }] } })));
    await q.evaluate(() => { const t = CATW.towers[1]; cam.follow = -1; cam.g = null; cam.x = t.x - 1; cam.z = t.z; cam.s = 44; render(1 / 30); for (const e of document.body.querySelectorAll('*')) if (e !== ctx.canvas) e.style.visibility = 'hidden'; ctx.canvas.style.visibility = 'visible'; });
    await q.locator('canvas').first().screenshot({ path: process.env.CAPTURE, type: 'jpeg', quality: 70 }); await q.close(); } // capture facultative : CAPTURE=<fichier.jpg>

  const loin = await essai(Object.assign({}, B1, jeu({ stairs: { B1: [{ s: base.L - 5, type: 'straight' }] } })), () => { const w = CATW.walks[0], t = CATW.infos('B1').L[0]; return { i: Math.round(PROF.eff(t.s) / DS), i0: w.i0, i1: w.i1 }; });
  ok('place hors de la passerelle : ramenée à un bout', loin.i === loin.i0 || loin.i === loin.i1, loin);
  const deux = await essai(Object.assign({}, B1, { passerelle: { B1: 'both' } }, jeu({ stairs: { B1: [{ s: base.s, type: 'ladder', side: 'left' }, { s: base.s, type: 'spiral', side: 'right' }] } })));
  ok('passerelle des deux côtés : chaque escalier de son côté', deux.T.length === 2 && deux.T[0].sd === -1 && deux.T[1].sd === 1, deux.T);
  const sol = await essai(Object.assign({}, B1, { montee: false }, jeu({ stairs: { B1: [{ s: base.s, type: 'straight' }] } })), () => ({ n: CATW.towers.length, w: CATW.walks.length, I: CATW.infos('B1') }));
  ok('passerelle au sol : pas d\'escalier dessiné, l\'éditeur le sait', sol.w === 1 && sol.n === 0 && !sol.I.ok && !sol.I.L[0].vu, sol);
  const nu = await essai(Object.assign({}, B1, { passerelle: { B1: 'none' } }, jeu({ stairs: { B1: [{ s: base.s, type: 'straight' }] } })));
  ok('pas de passerelle : pas d\'escalier', nu.W.length === 0 && nu.T.length === 0, nu);

  // valeurs conservées après un changement des hauteurs du circuit : même place sur le plan
  const T3 = { catwalks: { stairs: { B1: [{ s: base.s, type: 'spiral' }] } } }, a = await essai(Object.assign({}, B1, { jeu: { version: 1, site: T3 } }));
  const b = await essai(Object.assign({}, B1, { jeu: { version: 1, site: T3 } }), () => 0) === 0 && await (async () => { const q = await ouvrir(B1), P = await q.evaluate(s => { const n = 24, R = []; for (let k = 0; k < n; k++) { const u = PROF.L0 * k / n; R.push([+u.toFixed(1), +(PROF.h(u) + (u > 40 && u < s - 25 ? 14 : 0)).toFixed(2)]); } return R; }, base.s); await q.close();
    return essai(Object.assign({}, B1, { jeu: { version: 1, profile: P, site: T3 } }), () => { const t = CATW.towers[0]; return { on: PROF.on, L, i: t && t.i, x: t && t.x, z: t && t.z }; }); })();
  const xz = await essai(Object.assign({}, B1, { jeu: { version: 1, site: T3 } }), () => ({ L, i: CATW.towers[0].i, x: CATW.towers[0].x, z: CATW.towers[0].z }));
  ok('hauteurs du circuit changées : l\'escalier reste au même endroit du plan', a.T.length === 1 && b.on && Math.abs(b.L - xz.L) > 1 && Math.hypot(b.x - xz.x, b.z - xz.z) < .6, { b, xz });

  // rail ordinaire (réglage porté par la passerelle elle-même), bobsleigh, coaster inversé, bois
  for (const [nom, o] of [['acier', {}], ['bobsleigh', { sorte: 'bob' }], ['inversé', { inverse: true }], ['bois', { bois: true }]]) {
    const q = await ouvrir(Object.assign({}, B1, o, { passerelle: { Lift: 'none' } })), s = await q.evaluate(() => { let b = 0; for (let i = 0; i < N; i++) if (TR[i].p.y > TR[b].p.y) b = i; return +PROF.inv(b * DS).toFixed(2); }); await q.close();
    const r = await essai(Object.assign({}, B1, o, { passerelle: { Lift: 'both', B1: 'right' } }, jeu({ rails: [{ s: [s - 6, s + 6], side: 'left', stairs: [{ s, type: 'spiral', side: 'left' }] }], stairs: { B1: [{ s: base.s, type: 'straight' }], Lift: [{ s: s - 8, type: 'ladder' }] } })));
    if (nom === 'bois') ok('bois : ni passerelle ni escalier, quel que soit le réglage', r.bois && r.W.length === 0 && r.T.length === 0, r);
    else { const t = r.T.find(q => q.z === 'T0'); ok(nom + ' : escalier d\'une passerelle de rail, à gauche, haut de la hauteur du plancher', t && t.ty === 'spiral' && t.sd === -1 && t.h > 2 && r.T.some(q => q.z === 'Lift'), r.T); }
  }

  const bob = await ouvrir(Object.assign({}, B1, { sorte: 'bob' }, jeu({ rails: [{ s: [base.s - 40, base.s - 28], side: 'left' }] }))), rc = await bob.evaluate(() => { const go = f => { const n = JSON.parse(JSON.stringify(GM)); f(n.site.catwalks.rails[0]); return applyGame(n).reconstruire.length; };
    return [go(r => { r.stairs = [{ s: r.s[0], type: 'ladder' }]; }), go(r => { r.s[1] += 2; })]; }); await bob.close();
  ok('bobsleigh : escalier d\'une passerelle de rail à chaud ; passerelle allongée : reconstruction (gouttière)', rc[0] === 0 && rc[1] > 0, rc);

  const er = c => S.validate({ version: 1, site: { catwalks: c } }, { blocs: 2, blk: 1 }).errors.length, e = { s: 10, type: 'ladder', side: 'left' };
  ok('schéma : valeurs valides acceptées', er({ stairs: { Lift: [e], B1: [] }, rails: [{ s: [1, 9], side: 'left', stairs: [{ s: 5, type: 'spiral' }] }] }) === 0);
  ok('schéma : type, place, côté, zone, clé et nombre hors bornes refusés', [{ B1: [{ s: 1, type: 'rampe' }] }, { B1: [{ s: -1, type: 'ladder' }] }, { B1: [{ s: 1, type: 'ladder', side: 'both' }] }, { B7: [e] }, { St: [e] }, { B1: [Object.assign({ w: 2 }, e)] }, { B1: Array(9).fill(e) }].every(x => er({ stairs: x }) > 0));
  const nm = S.normalize({ version: 1, site: { catwalks: { stairs: { B1: [{ s: 3.14159, type: 'ladder', side: 'left' }], Lift: [e] } } } });
  ok('schéma : écriture normalisée (Lift puis B1…, 2 décimales)', JSON.stringify(nm.site.catwalks) === '{"stairs":{"Lift":[{"s":10,"type":"ladder","side":"left"}],"B1":[{"s":3.14,"type":"ladder","side":"left"}]}}', nm);
});
