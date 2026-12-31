#!/usr/bin/env node
'use strict';
/* RECETTE automatique d'OSMrides (docs/ref/recette.md) : en une commande, une modification casse-t-elle ce que le propriétaire utilise ? Hors ligne, reproductible.
     node tools/recette.js --rapide       avant de déclarer un correctif « testé » (≈ 3 min) : banc d'essai, import OSM, objets réels (un par type), gestes de carte (ordinateur)
     node tools/recette.js --complete     avant une étiquette : en plus, tous les objets réels, gestes sur téléphone émulé, blocs de l'éditeur, page du lieu, envoi vers OSM,
                                          check / save / mobile des parcs (export de origin/main du dépôt de jeu, moteur local, comme l'adoption)
     options : --seulement=<domaine>[,…] (banc, import, objets, gestes, editeur, lieu, parcs) ; --parcs=<dépôt git osmrides_parks> (défaut ../osmrides_parks)
   Orchestre les tests existants SANS les dupliquer (tools/batterie.js, tools/editor-test.js --seulement=<bloc>, tools/lieu-*.js, tools/*-test.js) et ceux de tools/recette/.
   Instables : un test en échec est relancé UNE fois ; s'il passe alors, il est « instable » (pas un échec) et son taux est tenu dans tools/recette-sortie/historique.json.
   Défauts connus (attendu en échec) : tools/recette/defauts.js. Sortie : un tableau PASS / FAIL par domaine, code 1 si un échec ;
   journal machine tools/recette-sortie/<date>.json et dernier.json (dossier ignoré par git). Jamais de réseau, jamais d'écriture hors de dossiers jetables. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawn, execSync } = require('child_process');
const DEF = require('./recette/defauts.js'), LIB = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'recette-sortie'), argv = process.argv.slice(2);
const opt = k => (argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const COMPLETE = argv.includes('--complete'), SEUL = opt('seulement') ? opt('seulement').split(',') : null;
const NPMROOT = (() => { try { return execSync('npm root -g').toString().trim(); } catch (e) { return ''; } })();
const ENV = Object.assign({}, process.env, { NODE_PATH: [process.env.NODE_PATH, NPMROOT].filter(Boolean).join(path.delimiter) });
fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'recette-'));

// export de origin/main du dépôt de jeu (lu seulement), copie jetable : les tests de l'éditeur y écrivent leurs game.js
function exportParcs() {
  const src = path.resolve(opt('parcs') || path.join(LIB, '..', 'osmrides_parks')), d = path.join(tmp, 'osmrides_parks');
  try { fs.mkdirSync(d); execSync(`git -C "${src}" archive origin/main | tar -x -C "${d}"`, { stdio: 'pipe' }); return d; } catch (e) { return null; }
}
// une unité = une commande ; `echecs(sortie, code)` rend les noms en échec ; `relance(noms)` rend la commande qui ne relance qu'eux
const node = (f, ...a) => ['node', path.join(LIB, 'tools', f), ...a];
const lignesFail = s => s.split('\n').map(l => l.trim()).filter(l => /^FAIL\b/.test(l) && !/^FAIL \(\d+\)$/.test(l)).map(l => l.replace(/^FAIL\s+/, '').split('  — ')[0].slice(0, 200));
const batterieEchecs = s => s.split('\n').map(l => /^(\S+)\s+FAIL\s/.exec(l.trim())).filter(Boolean).map(m => m[1]);
function unites(parcs) {
  const U = [], add = (dom, nom, cmd, o) => U.push(Object.assign({ dom, nom, cmd, echecs: lignesFail }, o));
  // banc d'essai : chaque micro-test en échec est relancé seul
  add('banc', 'micro-tests du banc', node('batterie.js'), { echecs: batterieEchecs, relance: n => node('batterie.js', '--seulement=' + n) });
  add('import', 'import OSM', node('import-osm-test.js'));
  for (const f of ['role-test.js', 'lieu-carte-test.js', 'lieu-sauve-test.js']) add('lieu', f.replace('.js', ''), node(f));
  add('objets', 'objets réels (types de objets.js)', node('recette/objets-test.js', ...(COMPLETE ? [] : ['--rapide'])));
  add('objets', 'chemins (règle générale, way 1590758100 réel)', node('recette/chemins-test.js'));
  add('objets', 'création à la souris (écran « Jeu ») et mise à jour depuis OSM', node('recette/creation-test.js'));
  add('gestes', 'gestes de carte', node('recette/gestes-test.js', ...(COMPLETE ? [] : ['--rapide'])));
  if (!COMPLETE) return U;
  add('import', 'envoi vers OSM (faux serveur)', node('osm-sync-test.js'), { env: { JEU: parcs || '' }, besoin: parcs });
  add('lieu', 'page du lieu', node('lieu-test.js')); add('lieu', 'carte du lieu cachée', node('lieu-cache-test.js'));
  add('lieu', 'page du lieu sur téléphone émulé', node('lieu-telephone.js', '--cycles=2', '--secondes=5'), { echecs: s => lignesFail(s).concat(/\bNON\b/.test(s) ? ['vue immobile'] : []) });
  add('lieu', 'fluidité de la carte du lieu', node('lieu-perf.js', '--n=40'));
  for (const b of ['base', 'rails', 'import', 'serveur', 'jeu', 'decors', 'freins', 'largeurs', 'echange', 'rechargement', 'attraction', 'lieu', 'modales', 'rail-mobile', 'hauteurs', 'perf', 'cameras', 'lift', 'perf-carte', 'entrainement', 'escaliers', 'bateaux', 'scripts', 'tunnel', 'ele'])
    add('editeur', 'éditeur : ' + b, node('editor-test.js', '--seulement=' + b), { env: { JEU: parcs ? copie(parcs, b) : '' }, besoin: parcs, max: 420,
      echecs: s => { const f = s.split('\n').map(l => l.trim()).filter(l => /^FAIL /.test(l) && !/^FAIL \(\d+\)$/.test(l)).map(l => l.slice(5, 200)); return f.length || /\n\s*at /.test(s) ? f.concat(/\n\s*at /.test(s) && !f.length ? ['exception'] : []) : []; } });
  for (const t of ['check', 'save', 'mobile']) // une attraction après l'autre (batterie.js), moteur local vérifié dans le navigateur
    add('parcs', t + ' des parcs (moteur local)', node('batterie.js', '--parcs=' + (parcs || ''), '--seulement=' + t + '-'), { besoin: parcs, echecs: batterieEchecs, relance: n => node('batterie.js', '--parcs=' + parcs, '--seulement=' + n) });
  return U;
}
function copie(src, nom) { const d = path.join(tmp, 'jeu-' + nom); fs.cpSync(src, d, { recursive: true }); return d; }
function lancer(cmd, env, max) { // max : durée maximale (s) ; au-delà, l'unité est arrêtée (échec « délai dépassé »)
  return new Promise(ok => { const t0 = Date.now(), p = spawn(cmd[0], cmd.slice(1), { cwd: LIB, env: Object.assign({}, ENV, env || {}), detached: true }); let s = '';
    const t = setTimeout(() => { s += '\nFAIL délai dépassé (' + max + ' s)'; try { process.kill(-p.pid, 'SIGKILL'); } catch (e) { p.kill('SIGKILL'); } }, (max || 900) * 1000); p.stdout.on('data', c => { s += c; }); p.stderr.on('data', c => { s += c; });
    p.on('close', code => { clearTimeout(t); ok({ code, sortie: s, duree: (Date.now() - t0) / 1000 }); }); });
}
async function executer(u) {
  if ('besoin' in u && !u.besoin) return { etat: 'non testé', raison: 'dépôt de jeu absent (--parcs=<dépôt git osmrides_parks>)', duree: 0, instables: [], echecs: [] };
  const r = await lancer(u.cmd, u.env, u.max); let E = u.echecs(r.sortie, r.code);
  if (r.code !== 0 && !E.length) E = ['code ' + r.code + ' : ' + (r.sortie.trim().split('\n').slice(-1)[0] || '').slice(0, 160)];
  const connus = (r.sortie.match(/^connu /gm) || []).length;
  if (!E.length) return { etat: 'PASS', duree: r.duree, instables: [], echecs: [], connus, sortie: r.sortie };
  // relance une fois : ce qui passe alors est « instable »
  const r2 = u.relance ? null : await lancer(u.cmd, u.env, u.max), E2 = [];
  if (u.relance) for (const n of E) { const x = await lancer(u.relance(n), u.env, u.max); if (u.echecs(x.sortie, x.code).includes(n) || (x.code !== 0 && !u.echecs(x.sortie, x.code).length)) E2.push(n); }
  else { const F = u.echecs(r2.sortie, r2.code); for (const n of E) if (F.includes(n) || (r2.code !== 0 && (!F.length || F.some(f => /^exception/.test(f))))) E2.push(n); } // arrêtée par une exception, la relance n'a rien prouvé
  const inst = E.filter(n => !E2.includes(n)), dc = n => DEF.find(d => new RegExp(d.test).test(u.dom + ' : ' + u.nom + ' : ' + n)); // défaut connu d'une unité existante (attendu en échec)
  const E3 = E2.filter(n => !dc(n));
  return { etat: E3.length ? 'FAIL' : 'PASS', duree: r.duree + (r2 ? r2.duree : 0), instables: inst, echecs: E3, connus: connus + E2.length - E3.length, defauts: E2.filter(dc).map(n => n + ' (' + dc(n).raison + ')'), sortie: r.sortie };
}
(async () => {
  const T0 = Date.now(), parcs = COMPLETE ? exportParcs() : null, H = (() => { try { return JSON.parse(fs.readFileSync(path.join(OUT, 'historique.json'), 'utf8')); } catch (e) { return {}; } })();
  const U = unites(parcs).filter(u => !SEUL || SEUL.includes(u.dom)), R = [];
  console.log('Recette ' + (COMPLETE ? 'complète' : 'rapide') + ' : ' + U.length + ' unités' + (COMPLETE && !parcs ? ' (dépôt de jeu absent : éditeur et parcs non testés)' : ''));
  // deux files en parallèle : le banc d'essai (pages légères) et le reste, chacune dans l'ordre ; jamais deux éditeurs sur le même port
  const files = [U.filter(u => u.dom === 'banc'), U.filter(u => u.dom !== 'banc')];
  await Promise.all(files.map(async F => { for (const u of F) { const r = await executer(u); R.push(Object.assign({ dom: u.dom, nom: u.nom, cmd: u.cmd.slice(1).map(x => path.relative(LIB, x) || x).join(' ') }, r));
    console.log(`  ${r.etat.padEnd(9)} ${u.dom.padEnd(8)} ${u.nom}  (${r.duree.toFixed(0)} s)` + (r.echecs.length ? ' — ' + r.echecs.slice(0, 3).join(' | ') : '') + (r.instables.length ? ' — instable : ' + r.instables.join(', ') : '') + (r.defauts && r.defauts.length ? ' — connu : ' + r.defauts.join(', ') : '') + (r.raison ? ' — ' + r.raison : '')); } }));
  // historique des instables (taux)
  for (const r of R) { const k = r.dom + ' : ' + r.nom, h = H[k] = H[k] || { essais: 0, instables: 0, echecs: 0, noms: {} }; h.essais++; if (r.instables.length) h.instables++; if (r.etat === 'FAIL') h.echecs++; for (const n of r.instables) h.noms[n] = (h.noms[n] || 0) + 1; }
  fs.writeFileSync(path.join(OUT, 'historique.json'), JSON.stringify(H, null, 1));
  // tableau par domaine
  const doms = [...new Set(U.map(u => u.dom))], ligne = (a, b, c, d, e, f) => console.log(a.padEnd(9) + b.padEnd(10) + c.padStart(7) + d.padStart(10) + e.padStart(8) + f.padStart(9));
  console.log(''); ligne('domaine', 'résultat', 'unités', 'instables', 'connus', 'durée');
  for (const d of doms) { const L = R.filter(r => r.dom === d), e = L.some(r => r.etat === 'FAIL') ? 'FAIL' : L.every(r => r.etat === 'non testé') ? 'non testé' : 'PASS';
    ligne(d, e, String(L.length), String(L.reduce((s, r) => s + r.instables.length, 0)), String(L.reduce((s, r) => s + (r.connus || 0), 0)), Math.round(L.reduce((s, r) => s + r.duree, 0)) + ' s'); }
  const inst = Object.entries(H).filter(([, h]) => h.instables).map(([k, h]) => k + ' ' + Math.round(100 * h.instables / h.essais) + ' % (' + h.instables + '/' + h.essais + ')');
  if (inst.length) console.log('instables (taux sur l\'historique) : ' + inst.join(' ; '));
  const fail = R.some(r => r.etat === 'FAIL'), dur = (Date.now() - T0) / 1000, J = { date: new Date().toISOString(), mode: COMPLETE ? 'complete' : 'rapide', commit: (() => { try { return execSync('git -C "' + LIB + '" rev-parse --short HEAD').toString().trim(); } catch (e) { return null; } })(), duree: dur, resultat: fail ? 'FAIL' : 'PASS',
    unites: R.map(r => ({ dom: r.dom, nom: r.nom, cmd: r.cmd, etat: r.etat, duree: r.duree, echecs: r.echecs, instables: r.instables, connus: r.connus, raison: r.raison, fin: r.etat === 'FAIL' ? (r.sortie || '').split('\n').slice(-40).join('\n') : undefined })) };
  const f = path.join(OUT, J.date.replace(/[:.]/g, '-') + '-' + J.mode + '.json'); fs.writeFileSync(f, JSON.stringify(J, null, 1)); fs.writeFileSync(path.join(OUT, 'dernier.json'), JSON.stringify(J, null, 1));
  console.log(`\nRECETTE ${J.mode.toUpperCase()} : ${J.resultat} en ${Math.round(dur)} s (commit ${J.commit}) ; journal ${path.relative(LIB, f)}`);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(fail ? 1 : 0);
})();
