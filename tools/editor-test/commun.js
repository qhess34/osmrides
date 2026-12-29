'use strict';
// Constantes, serveur et gestes communs aux blocs de tools/editor-test.js
const vuBloc = async (pg, q) => { await pg.evaluate(q => window.ED.montre(q), q); return q; }; // bloc du panneau ouvert en fenêtre avant un clic (propriétaire 15/12)
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const S = require('../../editor/schema.js');
// LIB = ce dépôt (éditeur, moteur) ; ROOT = dépôt de jeu cloné à côté (JEU=…, défaut ../osmrides_parks), ouvert avec le moteur de LIB (?moteur=, docs/versions.md)
const LIB = path.resolve(__dirname, '..', '..'), ROOT = path.resolve(process.env.JEU || path.join(LIB, '..', 'osmrides_parks')), PORT = +process.env.PORT_TEST || 8791,
  BASE = 'http://127.0.0.1:' + PORT;
// fiche d'import d'une attraction du dépôt de jeu : lieux/parc/asterix/<el>.fiche.json ; dépôt pas encore migré : ancien emplacement tools/specs/<el>.json (ce que l'éditeur migre)
const ficheJeu = el => [path.join(ROOT, 'lieux', 'parc', 'asterix', el + '.fiche.json'), path.join(ROOT, 'tools', 'specs', el + '.json')].find(f => fs.existsSync(f)) ||
  null;
const MOT = '&moteur=' + path.relative(ROOT, path.join(LIB, 'engine')) + '/';
const args = process.argv.slice(2), SITES = args.filter(a => !a.startsWith('--')), CHECK = args.includes('--check');
const SHOT = (args.find(a => a.startsWith('--shot=')) || '').slice(7);
const ONLY = (args.find(a => a.startsWith('--seulement=')) || '').slice(12).replace(/^fiche$/,
  'jeu'); // --seulement=<bloc> : base (lot 1 seul), decors, jeu (alias fiche), import, serveur, freins, rails, rechargement, modales, hauteurs, perf, perf-carte, lift, cameras, entrainement, bateaux, tunnel, ele, tunnel-ele (les deux) : ce seul bloc (décors images, écran « Jeu », réimport OSM, robustesse du serveur, freins et gare, étiquettes)
if (!SITES.length) SITES.push('goudurix', 'zeus');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gp = id => path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.game.js');

let srv = null;
// Serveur de l'éditeur lancé par le test : prêt seulement quand CE processus écoute (ligne « Éditeur OSMrides : http:// » sur sa sortie) ; port 8791 déjà pris (autre test lancé
// en même temps, serveur d'un bloc précédent pas encore arrêté) = échec immédiat et clair, jamais un test qui parle au serveur d'un autre puis le perd en cours de route (dépassement de délai).
function lancer(env, stderr = 'inherit', opts = {}) {
  const p = spawn(process.execPath, [path.join(LIB, 'editor/server.js')],
    Object.assign({ env: Object.assign({}, process.env, { PORT: String(PORT), T2Z_ROOT: ROOT }, env), stdio: ['ignore', 'pipe', stderr] }, opts));
  p.pret = new Promise((ok, ko) => { let out = ''; const t = setTimeout(() => ko(new Error('serveur injoignable (port ' + PORT + ')')), 15000);
    p.stdout.on('data', c => { out += c; if (/Éditeur OSMrides : http:\/\//.test(out)) { clearTimeout(t); ok(); } });
    p.once('exit', c => { clearTimeout(t);
      ko(new Error('serveur arrêté au démarrage (code ' + c + ') : port ' + PORT + ' déjà utilisé ? un seul tools/editor-test.js à la fois')); }); });
  p.pret.catch(() => { });
  return p;
}
async function arreter(p) { if (!p || p.exitCode !== null || p.signalCode) return; const e = new Promise(r => p.once('exit', r)); p.kill('SIGTERM'); await e; }
async function startServer() { srv = lancer({}); await srv.pret; }
async function stopServer() { if (!srv) return; await arreter(srv); srv = null; }

async function drag(page, from, to) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  for (let k = 1; k <= 6; k++) await page.mouse.move(from[0] + (to[0] - from[0]) * k / 6, from[1] + (to[1] - from[1]) * k / 6);
  await page.mouse.up(); await sleep(60);
}
const ed = (page, s) => page.evaluate(s);
// fenêtre d'une barrière : clic sur son vantail (60 % de la poignée A), carte centrée dessus (la liste des barrières du panneau a été retirée le 14/12)
async function ouvreB(page, k) { await page.keyboard.press('Escape');
  const g = await ed(page, `ED.gates().find(g=>g.key==='${k}').g`), q = [g.h[0] + (g.a[0] - g.h[0]) * .6, g.h[1] + (g.a[1] - g.h[1]) * .6];
  await ed(page, `(()=>{ED.E('cam.g=null;cam.follow=-1;cam.key="";0');const c=ED.E('cam');c.x=${q[0]}+300/22;c.z=${q[1]};c.s=22;})()`); await sleep(120);
    const s = await ed(page, `ED.toScr(${q[0]},${q[1]})`); await page.mouse.click(s[0], s[1]); await sleep(150); }
// fenêtre « Attraction » (propriétaire 14/12) ouverte sur un onglet : bouton de l'en-tête, puis l'onglet
async function onglet(page, t) { await page.keyboard.press('Escape'); await page.click('#bAttr'); await page.click(`#mSel [data-atab="${t}"]`); await sleep(150); }
// Rails mobiles sur la carte (osmrides#64, #69) : un seul mécanisme (groupes de rails verrouillés, positions communes) ; clic = fenêtre modale ; glisser aimanté ;
// position ajoutée, cliquée sur la carte, survolée, renommée en place, redéplacée (glisser), supprimée ; deux rails choisis sur la carte puis verrouillés ; Origine

const C = { LIB, ROOT, PORT, BASE, MOT, ARGS: args, SITES, CHECK, SHOT, ONLY, sleep, gp, ficheJeu, lancer, arreter, startServer, stopServer, drag, ed, ouvreB, onglet,
  vuBloc, S, fs, path, execFileSync, chromium };
C.kill = () => { try { srv && srv.kill(); } catch (_) { } };
module.exports = C;
