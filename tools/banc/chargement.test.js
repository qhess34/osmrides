// Micro-test : progression du chargement annoncée par engine/moteur.js (évènement t2z-moteur-progres, écran de chargement de jeu.html ; propriétaire 24/12) : un évènement par fichier exécuté,
// de 0 à 1 sans jamais reculer, avant t2z-moteur-charge ; page qui n'écoute rien : même jeu ; fichier du moteur absent : message lisible, 1 jamais annoncé.
const fs = require('fs'), os = require('os'), path = require('path'), { ecrire } = require('./constructeur.js');
require('./lib.js').essai('chargement', async ({ ouvrir, ok, navigateur, erreurs }) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chargement-')), moteur = process.env.MOTEUR ? '&moteur=' + encodeURIComponent(process.env.MOTEUR) : '';
  const url = 'file://' + path.join(__dirname, 'banc.html') + '?site=' + encodeURIComponent(ecrire(tmp, {})) + moteur + '&mode=sandbox';
  const page = async casse => { const p = await navigateur().newPage(); if (!casse) p.on('pageerror', e => erreurs.push(String(e.message || e).slice(0, 200)));
    await p.addInitScript(() => { window.PARTS = []; addEventListener('t2z-moteur-progres', e => PARTS.push(e.detail.part)); addEventListener('t2z-moteur-charge', () => { window.ANNONCES = PARTS.length; }); }); return p; };
  const p = await page(); await p.goto(url); await p.waitForFunction(() => window.ANNONCES !== undefined, null, { timeout: 15000 });
  const r = await p.evaluate(() => ({ P: PARTS, FIN: window.ANNONCES, n: [...document.scripts].filter(s => s.src && !/\/(site|moteur)\.js$/.test(s.src)).length }));
  ok('un évènement par fichier du moteur, tous avant la fin', r.P.length === r.n && r.FIN === r.n && r.n > 20, [r.P.length, r.FIN, r.n]);
  ok('la progression avance à chaque fichier, entre 0 et 1', r.P[0] > 0 && r.P.every((v, i) => !i || v > r.P[i - 1]), r.P);
  ok('elle finit exactement à 1', r.P[r.P.length - 1] === 1, r.P[r.P.length - 1]);
  const q = await page(true); await q.route('**/noyau/chemins.js', x => x.abort()); await q.goto(url); await q.waitForFunction(() => /introuvable/.test(document.body.textContent), null, { timeout: 15000 });
  const s = await q.evaluate(() => ({ P: PARTS, FIN: window.ANNONCES }));
  ok('fichier du moteur absent : message affiché, chargement jamais annoncé fini', s.FIN === undefined && s.P.length > 5 && s.P[s.P.length - 1] < 1, s);
  const t = await ouvrir({}); ok('page qui n\'écoute rien : le jeu tourne', await t.evaluate(() => { const a = G.time; step(.05); return G.time > a; }));
  fs.rmSync(tmp, { recursive: true, force: true });
});
