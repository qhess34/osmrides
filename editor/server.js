'use strict';
/* Éditeur OSMrides — serveur local (Node 22, sans dépendance npm). docs/ARCHITECTURE.md D4, editor/README.md.
   - sert en LECTURE (GET seulement, pas de fichier caché, pas de traversée de chemin) : editor/ et engine/ depuis cette copie d'osmrides (librairie,
     docs/versions.md : l'éditeur et le moteur d'une même version vont ensemble), le reste depuis le dépôt de jeu T2Z_ROOT (jeu.html, lieux/) ;
   - envoi vers OSM (issue #46) : GET /osm/login, /osm/callback (OAuth2 PKCE), GET /api/osm/status, POST /api/osm/send/<site> ;
   - API : GET /api/couches (parties d'éditeur des couches du moteur), GET /api/sites, GET /api/game/<site>, POST /api/diff/<site>, PUT /api/game/<site>, <site> = <type>/<lieu>/<el> (docs/hierarchie.md) ;
   - décors images (GAME.decors) : POST /api/decors {name, data (base64)} copie un .svg / .png vérifié (editor/schema.js decorFile) dans img/decors/ du dépôt de jeu ;
   - n'écrit QUE lieux/<type>/<lieu>/<el>.game.js (liste blanche : un lieux/<type>/<lieu>/<el>.js existant) et lieux/<type>/<lieu>/lieu.js (GET/PUT /api/lieu/<type>/<lieu>, page du lieu : horaires, objectifs communs, postes de maintenance) et le catalogue
     lieux/index.js (PUT /api/catalogue : lieux, registre des attractions ; données seules), après validation (editor/schema.js) ; aucune opération Git ;
   - création de bout en bout (editor/creation.js) : POST /api/element/<site>/creer écrit la configuration <el>.js générée ; GET / PUT /api/alertes/<type>/<lieu> : alertes OSM (alertes.json du lieu) ;
   - écran « Jeu » (docs/ref/editeur-general.md) : GET /api/jeu (lieux, registre, fichiers de chaque attraction, version du moteur de jeu.html) ; POST /api/element/<site>/supprimer :
     supprime les fichiers d'une attraction déjà retirée du registre, sur seconde confirmation de l'interface ({confirme: <el>}) ;
   - réimport OSM (docs/ref/import-osm.md) : GET /api/import/<site>/plan, POST /api/import/<site>/preview (objets OSM téléchargés PAR LE NAVIGATEUR, catégories), POST /api/import/<site>/write :
     écrit lieux/<type>/<lieu>/<el>.data.js, seulement sur ce dernier appel (bouton « Écrire » après l'aperçu).
   Variables : PORT (8787), HOST (127.0.0.1 ; 0.0.0.0 dans le conteneur, le port publié reste lié à 127.0.0.1 sur l'hôte), T2Z_ROOT (dépôt de jeu, défaut : ce dépôt). */
const http = require('http'), fs = require('fs'), path = require('path');
const S = require('./schema.js'), IMP = require('./import-osm.js'), CR = require('./creation.js');
const LIB = path.resolve(__dirname, '..');                    // cette copie d'osmrides : editor/, engine/
const ROOT = path.resolve(process.env.T2Z_ROOT || LIB);       // dépôt de jeu : jeu.html, lieux/
const LIEUX = path.join(ROOT, 'lieux');
const PORT = +process.env.PORT || 8787, HOST = process.env.HOST || '127.0.0.1';
// Envoi vers OSM (issue #46, D12) : editor/osm-sync.js ; configuration locale non versionnée editor/osm.local.json (OSM_CONFIG).
const OSM = require('./osm-sync.js')({ configPath: process.env.OSM_CONFIG || path.join(__dirname, 'osm.local.json'), port: PORT, root: ROOT, fiche: id => specPath(id) });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8' };
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store', 'X-Frame-Options': 'SAMEORIGIN' };

// Éléments = lieux/<type>/<lieu>/<el>.js écrits à la main (ni .data.js ni .game.js) ; identifiant « <type>/<lieu>/<el> ».
const NOM = /^[a-z0-9-]{1,40}$/, dirs = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && NOM.test(e.name)).map(e => e.name); } catch (e) { return []; } };
const siteIds = () => dirs(LIEUX).flatMap(t => dirs(path.join(LIEUX, t)).flatMap(l => fs.readdirSync(path.join(LIEUX, t, l))
  .filter(f => /^[a-z0-9-]{1,40}\.js$/.test(f) && !S.EL_RES.includes(f.slice(0, -3)) && !/\.(data|game)\.js$/.test(f)).map(f => t + '/' + l + '/' + f.slice(0, -3)))).sort();
// Couches du moteur de cette version qui ont une partie d'éditeur (docs/ARCHITECTURE.md D14) : engine/<couche>/schema.js (sections de GAME), editeur.js (panneaux)
const parBase = (a, b) => (a.slice(0, -3) > b.slice(0, -3)) - (a.slice(0, -3) < b.slice(0, -3)); // schema.js avant schema-<nom>.js (tri simple : « - » avant « . »)
const couches = () => dirs(path.join(LIB, 'engine')).map(nom => ({ nom, fichiers: ['schema', 'editeur'].flatMap(b => fs.readdirSync(path.join(LIB, 'engine', nom)).filter(f => new RegExp('^' + b + '(-[a-z0-9-]+)?\\.js$').test(f)).sort(parBase)) })).filter(c => c.fichiers.length);
const gamePath = id => path.join(LIEUX, id + '.game.js');
const checkSite = id => typeof id === 'string' && /^[a-z0-9-]{1,40}\/[a-z0-9-]{1,40}\/[a-z0-9-]{1,40}$/.test(id) && siteIds().includes(id);

function send(res, code, body, type) {
  res.writeHead(code, Object.assign({ 'Content-Type': type || 'application/json; charset=utf-8' }, SEC));
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
// Dossier existant le plus proche d'un chemin (celui dont les droits décident d'une écriture) ; chemin relatif au dépôt de jeu, séparateur « / ».
const existant = d => { while (d.length > ROOT.length && !fs.existsSync(d)) d = path.dirname(d); return d; };
const relDir = d => path.relative(ROOT, existant(d)).split(path.sep).join('/') || '.';
// Message d'un dossier non écrivable : quoi faire (cause habituelle sous Docker : dossier hôte créé par root, ou conteneur non recréé après un changement de compose.yaml).
const msgDossier = d => 'le dossier ' + relDir(d) + ' n\'est pas écrivable par l\'éditeur (Docker : vérifier le montage dans compose.yaml et le propriétaire du dossier : `sudo chown -R $(id -u):$(id -g) ' + relDir(d) + '` puis `docker compose up -d --force-recreate`)';
// Écriture atomique d'un fichier du dépôt de jeu ; toute erreur du système de fichiers devient une erreur HTTP 500 en français (jamais une exception qui arrête le serveur).
function ecrire(f, data) {
  const tmp = f + '.tmp-' + process.pid;
  try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(tmp, data, { mode: 0o644 }); fs.renameSync(tmp, f); }
  catch (e) { try { fs.unlinkSync(tmp); } catch (_) { } const err = new Error('Écriture impossible : ' + path.relative(ROOT, f).split(path.sep).join('/') + ' : ' + (/^(EROFS|EACCES|EPERM)$/.test(e.code) ? msgDossier(path.dirname(f)) : e.code || e.message)); err.status = 500; throw err; }
}
// Dossiers que l'éditeur écrit : lieux/ (catalogue), lieux/<type>/<lieu>/ (game.js, data.js, fiche d'import, lieu.js), img/decors/ (décors images). Essai d'écriture réel (fichier jeté), au démarrage et à chaque lecture de l'écran « Jeu ».
const dossiersEcriture = () => [LIEUX].concat(dirs(LIEUX).flatMap(t => dirs(path.join(LIEUX, t)).map(l => path.join(LIEUX, t, l))), [path.join(ROOT, 'img', 'decors')]);
function essaiEcriture(d) { const t = path.join(existant(d), '.essai-ecriture-' + process.pid); try { fs.writeFileSync(t, ''); fs.unlinkSync(t); return true; } catch (e) { try { fs.unlinkSync(t); } catch (_) { } return false; } }
const avertissements = () => dossiersEcriture().filter(d => !essaiEcriture(d)).map(d => ({ dossier: relDir(d), message: msgDossier(d) }));
function readGame(id) {
  const p = gamePath(id);
  if (!fs.existsSync(p)) return { exists: false, game: null, text: '' };
  const text = fs.readFileSync(p, 'utf8');
  try { return { exists: true, game: S.parse(text), text }; } catch (e) { return { exists: true, game: null, text, error: 'fichier illisible : ' + e.message }; }
}
function body(req, max) {
  return new Promise((ok, ko) => {
    let n = 0; const ch = [];
    req.on('data', c => { n += c.length; if (n > (max || 1e6)) { ko(new Error('corps trop gros')); req.destroy(); } else ch.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(ch).toString('utf8'))); } catch (e) { ko(new Error('JSON invalide')); } });
    req.on('error', ko);
  });
}
// Proposition : validation, texte normalisé, diff avec le fichier actuel.
// trainMax : places d'attente des trains calculées par le moteur dans l'éditeur (TRAIN_MAX, issue #32), entier de 1 à 8 ; sinon borne générale du schéma.
// contexte de validation envoyé par l'éditeur (calculé par le moteur dans la page) : seuls les nombres sont retenus (trainMax, blocs = zones de freinage, blk = celles suivies d'un canton : entiers ; depthMax : m, bornes des travées selon le quai)
function ctxOf(b) { const c = (b && b.ctx && typeof b.ctx === 'object') ? b.ctx : {}, o = {}, ti = (v, a, z) => Number.isInteger(v) && v >= a && v <= z;
  const tm = b && b.trainMax != null ? b.trainMax : c.trainMax; if (ti(tm, 1, 8)) o.trainMax = tm; if (ti(c.blocs, 0, 50)) o.blocs = c.blocs; if (ti(c.blk, 0, 50)) o.blk = c.blk; if (typeof c.depthMax === 'number' && isFinite(c.depthMax) && c.depthMax >= 0.5 && c.depthMax <= 6) o.depthMax = c.depthMax;
  if (typeof c.profileL === 'number' && isFinite(c.profileL) && c.profileL >= 1 && c.profileL <= 1e5) o.profileL = c.profileL; // longueur du circuit (GAME.profile)
  const fz = c.faisa; if (fz && typeof fz === 'object' && fz.bloque === true && [fz.sOrig, fz.vMin, fz.vmin].every(v => typeof v === 'number' && isFinite(v))) o.faisa = { bloque: true, sOrig: fz.sOrig, vMin: fz.vMin, vmin: fz.vmin };
  if (Array.isArray(c.jobs) && c.jobs.length <= 20 && c.jobs.every(j => typeof j === 'string' && /^[A-Za-z]{2,24}$/.test(j))) o.jobs = c.jobs; return o; }
function propose(id, game, ctx) {
  const v = S.validate(game, ctx || {}), cur = readGame(id);
  if (v.errors.length) return { ok: false, errors: v.errors, warnings: v.warnings };
  const text = S.text(game);
  return { ok: true, warnings: v.warnings, exists: cur.exists, before: cur.text, after: text, same: cur.text === text, diff: S.diff(cur.text, text) };
}

// Réglages du lieu (osmrides#53) : lieux/<type>/<lieu>/lieu.js, `const LIEU = {…}`, commun à toutes les attractions du lieu (lu par engine/moteur.js, facultatif). Seul autre fichier écrit par l'éditeur.
const lieuPath = id => path.join(LIEUX, id, 'lieu.js'), checkLieu = id => typeof id === 'string' && /^[a-z0-9-]{1,40}\/[a-z0-9-]{1,40}$/.test(id) && dirs(path.join(LIEUX, id.split('/')[0])).includes(id.split('/')[1]);
function readLieu(id) { const p = lieuPath(id); if (!fs.existsSync(p)) return { exists: false, lieu: null, text: '' }; const text = fs.readFileSync(p, 'utf8'); try { return { exists: true, lieu: S.parseLieu(text), text }; } catch (e) { return { exists: true, lieu: null, text, error: 'fichier illisible : ' + e.message }; } }
const lieuFichiers = id => siteIds().filter(s => s.startsWith(id + '/')).map(s => s.split('/')[2]); // attractions du lieu qui ont leur <el>.js (seules admises au registre)
function proposeLieu(id, lieu) { const v = S.validateLieu(lieu), cur = readLieu(id); if (v.errors.length) return { ok: false, errors: v.errors, warnings: v.warnings }; const text = S.textLieu(lieu); return { ok: true, warnings: v.warnings, exists: cur.exists, before: cur.text, after: text, same: cur.text === text, diff: S.diff(cur.text, text) }; }
// Catalogue du jeu (décision du propriétaire 04/12) : lieux/index.js, DONNÉES seules (editor/schema.js parseCat, validateCat, textCat) = types, lieux et registre des attractions.
// Un catalogue qui contient encore du code (fonctions, migration) est lu mais jamais réécrit (`code` : à déplacer côté jeu, docs/ref/editeur-general.md).
const catPath = path.join(LIEUX, 'index.js');
function readCat() { if (!fs.existsSync(catPath)) return { exists: false, cat: null, code: '' }; const text = fs.readFileSync(catPath, 'utf8');
  try { const c = S.parseCat(text); return { exists: true, cat: { types: c.types, lieux: c.lieux }, code: c.code }; } catch (e) { return { exists: true, cat: null, code: '', error: 'catalogue illisible : ' + e.message }; } }
const catCtx = () => ({ lieux: lieuIds(), fichiers: Object.fromEntries(lieuIds().map(l => [l, lieuFichiers(l)])) });
function writeCat(C) { // { errors } ou { written }
  const cur = readCat(); if (cur.error) return { errors: [cur.error] };
  if (cur.code) return { errors: ['lieux/index.js contient du code (' + cur.code.split('\n')[0].slice(0, 80) + '…) : le déplacer côté jeu avant que l\'éditeur écrive le catalogue (docs/ref/editeur-general.md)'] };
  const v = S.validateCat(C, catCtx()); if (v.errors.length) return { errors: v.errors };
  ecrire(catPath, S.textCat(C));
  console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, catPath)); return { written: 'lieux/index.js', warnings: v.warnings };
}
// Écran « Jeu » (docs/ref/editeur-general.md) : chaque lieu, son lieu.js (horaires, registre `elements`), les fichiers de chaque attraction (<el>.js écrit à la main, .data.js, .game.js,
// fiche d'import <el>.fiche.json) et SITE.title lu dans <el>.js (nom proposé à l'ajout au registre) ; version du moteur = MOTEUR de jeu.html (même lecture que tools/jeu/compose.yaml).
const lieuIds = () => dirs(LIEUX).flatMap(t => dirs(path.join(LIEUX, t)).map(l => t + '/' + l)).sort();
// Fiche d'import : un seul endroit, lieux/<type>/<lieu>/<el>.fiche.json (lue et écrite là par l'éditeur et tools/import-osm.js ; docs/ref/import-osm.md).
// Migration de l'ancien emplacement tools/specs/<el>.json (dépôts de jeu d'avant le 18/12) : lu une seule fois, quand la fiche du lieu manque, recopié octet pour octet
// au nouvel endroit, puis ignoré (le fichier ancien n'est ni relu ni effacé ; à retirer du dépôt de jeu). Dossier non écrivable : lu sur place et averti, jusqu'à correction.
const fichePath = id => path.join(LIEUX, id + '.fiche.json'), ficheMigration = id => path.join(ROOT, 'tools', 'specs', id.split('/')[2] + '.json');
function specPath(id) {
  const f = fichePath(id), old = ficheMigration(id); if (fs.existsSync(f) || !fs.existsSync(old)) return f;
  try { ecrire(f, fs.readFileSync(old)); console.log(new Date().toISOString(), 'migré', path.relative(ROOT, old), '->', path.relative(ROOT, f)); return f; }
  catch (e) { console.warn(new Date().toISOString(), 'ATTENTION : fiche d\'import non migrée (' + e.message + ') ; lue dans', path.relative(ROOT, old)); return old; }
}
const elFiles = id => { const [t, l, el] = id.split('/'), d = path.join(LIEUX, t, l); return [path.join(d, el + '.js'), path.join(d, el + '.data.js'), path.join(d, el + '.game.js'), specPath(id)]; };
function jeuView() {
  let moteur = null; try { const m = /const\s+MOTEUR\s*=\s*'([^']{1,40})'/.exec(fs.readFileSync(path.join(ROOT, 'jeu.html'), 'utf8')); moteur = m ? m[1] : null; } catch (e) { }
  return { moteur, lieux: lieuIds().map(id => {
    const ids = [...new Set(fs.readdirSync(path.join(LIEUX, id)).map(f => /^([a-z0-9-]{1,40})(\.data\.js|\.js|\.fiche\.json)$/.exec(f)).filter(m => m && !S.EL_RES.includes(m[1])).map(m => m[1]))].sort();
    return { id, lieu: readLieu(id), els: ids.map(el => { const F = elFiles(id + '/' + el), [js, data, game, spec] = F.map(f => fs.existsSync(f)), specs = spec ? [path.relative(ROOT, F[3]).split(path.sep).join('/')] : []; let title = null;
      if (js) { const m = /\btitle\s*:\s*(['"])([^'"\n]{1,80})\1/.exec(fs.readFileSync(path.join(LIEUX, id, el + '.js'), 'utf8')); if (m) title = m[2]; }
      let rel = null, relNom = null; if (spec) { try { const f = JSON.parse(fs.readFileSync(specPath(id + '/' + el), 'utf8')); if (Number.isInteger(f.site_rel)) { rel = f.site_rel; relNom = typeof f.site_name === 'string' ? f.site_name : null; } } catch (e) { } }
      return { id: el, js, data, game, spec, specs, title, rel, relNom, origin: origineEl(id + '/' + el), jobsites: js ? postesSite(id + '/' + el) : null }; }) }; }), catalogue: readCat(), avertissements: avertissements() };
}
// Page du lieu (docs/ref/editeur-general.md) : origine [lat, lon] du repère d'une attraction (sa fiche d'import) ; postes de maintenance de SITE (`jobsites: {<travail>: [x, z]}` lu dans <el>.js sans eval,
// pour « Reprendre dans le lieu ») ; origines de toutes les attractions du lieu, écrites dans lieu.js avec ses postes (le moteur y place les postes du lieu dans le repère de chaque attraction).
function origineEl(sid) { try { const o = JSON.parse(fs.readFileSync(specPath(sid), 'utf8')).origin; return Array.isArray(o) && o.length === 2 && o.every(v => typeof v === 'number' && isFinite(v)) ? o : null; } catch (e) { return null; } }
function postesSite(sid) { try { const t = fs.readFileSync(path.join(LIEUX, sid + '.js'), 'utf8'), m = /\bjobsites['"]?\s*:\s*/.exec(t); if (!m) return null; const J = S.litteral(t, m.index + m[0].length), o = {};
  for (const k of Object.keys(J || {})) if (Array.isArray(J[k]) && J[k].length === 2 && J[k].every(v => typeof v === 'number' && isFinite(v))) o[k] = J[k]; return o; } catch (e) { return null; } }
function originesLieu(lid) { const o = {}; for (const el of fs.readdirSync(path.join(LIEUX, lid)).map(f => /^([a-z0-9-]{1,40})\.js$/.exec(f)).filter(m => m && !S.EL_RES.includes(m[1])).map(m => m[1]).sort()) { const g = origineEl(lid + '/' + el); if (g) o[el] = g; } return o;
}
// Réimport OSM (docs/ref/import-osm.md) : fiche lieux/<type>/<lieu>/<el>.fiche.json (specPath) ; le navigateur télécharge (le serveur n'a pas forcément de DNS), le serveur calcule et écrit.
const dataPath = id => path.join(LIEUX, id + '.data.js');
const importApi = () => { let c = {}; try { c = JSON.parse(fs.readFileSync(process.env.OSM_CONFIG || path.join(__dirname, 'osm.local.json'), 'utf8')); } catch (e) { } return String(c.api || 'https://api.openstreetmap.org').replace(/\/+$/, ''); };
// Recherche par nom (nouvelle attraction, nouveau lieu) : service Nominatim, faite par le navigateur ; `nominatim` de editor/osm.local.json (défaut : service public d'OSM)
const nominatimApi = () => { let c = {}; try { c = JSON.parse(fs.readFileSync(process.env.OSM_CONFIG || path.join(__dirname, 'osm.local.json'), 'utf8')); } catch (e) { } return String(c.nominatim || 'https://nominatim.openstreetmap.org').replace(/\/+$/, ''); };
const IMPORTS = new Map(); // site -> { token, B } : dernier import calculé (les cases à cocher refont seulement la fusion)
function importView(id, imp, cats) {
  const cur = fs.existsSync(dataPath(id)) ? fs.readFileSync(dataPath(id), 'utf8') : null, res = IMP.merge(cur, imp.B, cats), after = IMP.text(res);
  let before = null; try { before = cur ? IMP.counts(IMP.parseData(cur)) : null; } catch (e) { }
  return { cur, after, view: { token: imp.token, file: 'lieux/' + id + '.data.js', exists: !!cur, same: cur === after, circuit: imp.B.ok.circuit, warnings: imp.B.warnings, summary: IMP.summary(cur, res), counts: IMP.counts(res), before } };
}
// Fiche d'import déduite de la relation type=site (osmrides#54, docs/ref/import-osm.md) : le navigateur télécharge la relation et la zone, déduit la fiche (ImportOSM.deduceSpec) ;
// ici : contexte (origine et profil de la fiche actuelle), aperçu avant / après avec la fiche proposée, enregistrement de lieux/<type>/<lieu>/<el>.fiche.json (seul fichier écrit avec <el>.data.js, sur demande).
const FICHES = new Map(); // site -> { token, spec, B }
const ficheOk = f => f && typeof f === 'object' && !Array.isArray(f) && Array.isArray(f.track_ways) && f.track_ways.length > 0 && f.track_ways.every(w => Number.isInteger(w) && w > 0) && Number.isInteger(f.start_way)
  && Array.isArray(f.origin) && f.origin.length === 2 && f.origin.every(v => typeof v === 'number' && isFinite(v)) && Array.isArray(f.bbox) && f.bbox.length === 4 && f.bbox.every(v => typeof v === 'number' && isFinite(v));
// Nouvelle attraction (écran « Jeu ») : identifiant libre dans un lieu existant, sans <el>.js nulle part ; la fiche écrite, ses données OSM <el>.data.js sont écrites aussi (même aperçu).
const checkNew = id => typeof id === 'string' && /^[a-z0-9-]{1,40}\/[a-z0-9-]{1,40}\/[a-z0-9-]{1,40}$/.test(id) && checkLieu(id.split('/').slice(0, 2).join('/')) && !S.EL_RES.includes(id.split('/')[2])
  && !siteIds().some(s => s.split('/')[2] === id.split('/')[2]);
async function ficheRoute(id, act, req, res, nouveau) {
  const has = fs.existsSync(specPath(id)); let cur = null; try { cur = has ? JSON.parse(fs.readFileSync(specPath(id), 'utf8')) : null; } catch (e) { }
  const file = 'lieux/' + id + '.fiche.json';
  if (act === 'fiche-contexte' && req.method === 'GET') return send(res, 200, { api: importApi(), file, exists: has, current: cur && { origin: cur.origin, level: cur.level, flat: cur.flat, profile: cur.profile } });
  if (req.method !== 'POST') return send(res, 405, { error: 'méthode refusée' });
  const b = await body(req, 80e6);
  if (act === 'fiche-apercu') {
    if (!ficheOk(b.spec) || !Array.isArray(b.elements)) return send(res, 422, { error: 'fiche proposée incomplète (circuit, gare, origine, zone)' });
    let B; try { B = IMP.build(IMP.mergeElements([b.elements]), JSON.stringify(b.spec)); } catch (e) { return send(res, 422, { error: e.message }); }
    const imp = { token: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), spec: b.spec, B }; FICHES.set(id, imp);
    let v; try { v = importView(id, imp, null); } catch (e) { return send(res, 422, { error: e.message, warnings: B.warnings }); }
    return send(res, 200, Object.assign(v.view, { fiche: file, ficheExists: has }));
  }
  const imp = FICHES.get(id);
  if (!imp || b.token !== imp.token) return send(res, 409, { error: 'aperçu à refaire' });
  ecrire(fichePath(id), JSON.stringify(imp.spec, null, 1) + '\n');
  console.log(new Date().toISOString(), 'écrit', file);
  if (!nouveau) return send(res, 200, { written: file });
  const v = importView(id, imp, null); ecrire(dataPath(id), v.after);
  console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, dataPath(id)));
  return send(res, 200, { written: file, data: v.view.file });
}
async function importRoute(id, act, req, res, nouveau) {
  if (act.startsWith('fiche-')) return ficheRoute(id, act, req, res, nouveau);
  if (!fs.existsSync(specPath(id))) return send(res, 404, { error: 'fiche d\'import absente : lieux/' + id + '.fiche.json (dépôt de jeu)' });
  const specText = fs.readFileSync(specPath(id), 'utf8'), spec = JSON.parse(specText);
  if (act === 'plan' && req.method === 'GET') return send(res, 200, { api: importApi(), plan: IMP.plan(spec), spec: { track_ways: spec.track_ways, paths: spec.paths, polys: spec.polys, drop_ways: spec.drop_ways }, cats: IMP.CATS, file: 'lieux/' + id + '.data.js' });
  if (req.method !== 'POST') return send(res, 405, { error: 'méthode refusée' });
  const b = await body(req, 80e6), cats = Array.isArray(b.cats) ? b.cats.filter(c => IMP.CATS.some(k => k[0] === c)) : null;
  let imp = IMPORTS.get(id);
  if (act === 'preview' && Array.isArray(b.elements)) { const B = IMP.build(IMP.mergeElements([b.elements]), specText); imp = { token: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), B }; IMPORTS.set(id, imp); }
  if (!imp || (b.token && b.token !== imp.token) || (act === 'write' && b.token !== imp.token)) return send(res, 409, { error: 'import à refaire (télécharger de nouveau depuis OSM)' });
  let v; try { v = importView(id, imp, cats); } catch (e) { return send(res, 422, { error: e.message, warnings: imp.B.warnings }); }
  if (act === 'preview') return send(res, 200, v.view);
  if (act === 'write') {
    if (v.view.same) return send(res, 200, Object.assign(v.view, { written: null }));
    ecrire(dataPath(id), v.after); // fichier écrit par l'import ; plus la fiche quand la liste des tronçons du circuit a été relue dans la relation (IMP.build, B.fiche)
    console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, dataPath(id)));
    if (imp.B.fiche && (!cats || cats.includes('circuit'))) { ecrire(fichePath(id), JSON.stringify(imp.B.fiche, null, 1) + '\n'); console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, fichePath(id))); }
    return send(res, 200, Object.assign(v.view, { written: v.view.file, same: true }));
  }
  return send(res, 404, { error: 'inconnu' });
}
// Création de bout en bout (osmrides#74, docs/ref/editeur-general.md) : POST /api/element/<site>/creer {kind, kindLu} écrit la configuration <el>.js générée (editor/creation.js)
// d'après <el>.data.js et la fiche (le navigateur l'ajoute ensuite au catalogue) ; GET / PUT /api/alertes/<type>/<lieu> : alertes OSM du lieu (lieux/<type>/<lieu>/alertes.json).
const alertesPath = lid => path.join(LIEUX, lid, 'alertes.json');
function readAlertes(lid) { try { return JSON.parse(fs.readFileSync(alertesPath(lid), 'utf8')); } catch (e) { return {}; } }
async function creationRoute(sid, lid, req, res) {
  if (sid) {
    const [t, l, el] = sid.split('/'); if (req.method !== 'POST') return send(res, 405, { error: 'méthode refusée' });
    if (!checkLieu(t + '/' + l) || !S.EL_ID.test(el) || S.EL_RES.includes(el)) return send(res, 404, { error: 'attraction inconnue' });
    const b = await body(req), js = path.join(LIEUX, sid + '.js');
    let spec = {}; try { spec = JSON.parse(fs.readFileSync(specPath(sid), 'utf8')); } catch (e) { }
    if (!CR.pour(spec.type).TYPES.some(t => t.kind === b.kind)) return send(res, 422, { error: 'type d\'attraction inconnu' });
    if (fs.existsSync(js) || siteIds().some(s => s.split('/')[2] === el)) return send(res, 409, { error: 'cette attraction a déjà sa configuration' });
    if (!fs.existsSync(dataPath(sid))) return send(res, 409, { error: 'données importées absentes : refaire l\'import depuis OSM' });
    let r; try { r = CR.configTexte({ el, nom: spec.site_name || el, kind: b.kind, kindLu: typeof b.kindLu === 'string' ? b.kindLu.slice(0, 120) : null, data: IMP.parseData(fs.readFileSync(dataPath(sid), 'utf8')), spec, date: new Date().toISOString().slice(0, 10) }); }
    catch (e) { return send(res, 422, { error: 'configuration impossible : ' + e.message }); }
    ecrire(js, r.text); console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, js));
    return send(res, 201, { written: 'lieux/' + sid + '.js', nom: spec.site_name || el, rel: Number.isInteger(spec.site_rel) ? spec.site_rel : null, lu: r.lu, estime: r.estime, kind: r.kind });
  }
  if (!checkLieu(lid)) return send(res, 404, { error: 'lieu inconnu' });
  if (req.method === 'GET') return send(res, 200, readAlertes(lid));
  if (req.method !== 'PUT') return send(res, 405, { error: 'méthode refusée' });
  const b = await body(req), A = readAlertes(lid), el = b.el;
  if (!S.EL_ID.test(el || '')) return send(res, 422, { errors: ['attraction attendue'] });
  const e = A[el] = A[el] || {}; e.ignorees = e.ignorees || {};
  if (Array.isArray(b.liste)) { e.liste = b.liste; e.verifie = new Date().toISOString().slice(0, 16); }
  if (b.ignorer && typeof b.ignorer.cle === 'string') e.ignorees[b.ignorer.cle] = String(b.ignorer.motif || '').slice(0, 200);
  if (typeof b.retablir === 'string') delete e.ignorees[b.retablir];
  if (!Object.keys(e.ignorees).length) delete e.ignorees;
  const er = CR.validerAlertes(A); if (er.length) return send(res, 422, { errors: er });
  ecrire(alertesPath(lid), JSON.stringify(A, null, 1) + '\n'); console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, alertesPath(lid)));
  return send(res, 200, A);
}
const server = http.createServer(async (req, res) => {
  try {
    // Hôte local seulement (contre le rebinding DNS) ; écritures : même origine et JSON (contre les requêtes d'un autre site).
    const host = String(req.headers.host || '').replace(/:\d+$/, '');
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(host)) return send(res, 403, { error: 'hôte refusé' });
    const url = new URL(req.url, 'http://local'), p = decodeURIComponent(url.pathname);
    if (req.method === 'GET' && p === '/osm/login') { const r = OSM.login(); if (r.location) { res.writeHead(302, Object.assign({ Location: r.location }, SEC)); return res.end(); } return send(res, r.code, r.text, 'text/plain; charset=utf-8'); }
    if (req.method === 'GET' && p === '/osm/callback') { const r = await OSM.callback(url); return r.html ? send(res, r.code, r.html, 'text/html; charset=utf-8') : send(res, r.code, r.text, 'text/plain; charset=utf-8'); }
    if (p.startsWith('/api/')) {
      if (req.method !== 'GET') {
        const o = req.headers.origin;
        if (o && !/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(o)) return send(res, 403, { error: 'origine refusée' });
        if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'JSON attendu' });
      }
      if (req.method === 'GET' && p === '/api/osm/status') return send(res, 200, OSM.status());
      if (req.method === 'GET' && p === '/api/couches') return send(res, 200, couches());
      if (p === '/api/decors' && req.method === 'POST') { // décor image (GAME.decors) : copie du fichier choisi dans img/decors/ du dépôt de jeu ; même contenu = même fichier
        const b = await body(req, 6e6), buf = typeof b.data === 'string' ? Buffer.from(b.data, 'base64') : null, f = S.decorFile(b.name, buf);
        if (f.errors.length) return send(res, 422, { errors: f.errors });
        const dir = path.join(ROOT, 'img', 'decors'), [base, ext] = f.nom.split('.');
        let nom = f.nom; for (let k = 2; fs.existsSync(path.join(dir, nom)) && !fs.readFileSync(path.join(dir, nom)).equals(buf); k++) nom = base + '-' + k + '.' + ext;
        if (!fs.existsSync(path.join(dir, nom))) { ecrire(path.join(dir, nom), buf); console.log(new Date().toISOString(), 'écrit', 'img/decors/' + nom); }
        return send(res, 200, { src: 'img/decors/' + nom });
      }
      const mo = /^\/api\/osm\/send\/([^/]+\/[^/]+\/[^/]+)$/.exec(p);
      if (mo && req.method === 'POST') { if (!checkSite(mo[1])) return send(res, 404, { error: 'attraction inconnue' }); const r = await OSM.send(mo[1], await body(req)); /* fiche d'import */ return send(res, r.code, r.body); }
      const mi = /^\/api\/import\/([^/]+\/[^/]+\/[^/]+)\/(plan|preview|write|fiche-contexte|fiche-apercu|fiche-ecrire)$/.exec(p);
      if (mi) { // ?nouveau=1 : fiche d'une NOUVELLE attraction (écran « Jeu ») : identifiant libre exigé, jamais la fiche d'une attraction existante
        const nv = url.searchParams.get('nouveau') === '1' && mi[2].startsWith('fiche-');
        if (nv && !checkNew(mi[1])) return send(res, 409, { error: 'identifiant déjà pris par une attraction, ou lieu inconnu' });
        if (!nv && !checkSite(mi[1])) return send(res, 404, { error: 'attraction inconnue' }); return await importRoute(mi[1], mi[2], req, res, nv); }
      const mc = /^\/api\/(?:element\/([^/]+\/[^/]+\/[^/]+)\/creer|alertes\/([^/]+\/[^/]+))$/.exec(p); if (mc) return await creationRoute(mc[1], mc[2], req, res); // création de bout en bout, alertes OSM
      if (req.method === 'GET' && p === '/api/jeu') return send(res, 200, Object.assign(jeuView(), { api: importApi(), nominatim: nominatimApi(), types: S.TYPES_LIEU }));
      if (req.method === 'PUT' && p === '/api/catalogue') { const b = await body(req), r = writeCat(b.cat); return send(res, r.errors ? 422 : 200, r); }
      if (req.method === 'POST' && p === '/api/lieu-nouveau') { // nouveau lieu (écran « Jeu ») : entrée du catalogue (nom, registre vide), dossier lieux/<type>/<lieu>/ et son lieu.js (relation, emprise)
        const b = await body(req), t = b.type, l = b.id, ty = S.TYPES_LIEU.find(x => x[0] === t), cur = readCat();
        if (!ty) return send(res, 422, { errors: ['type de lieu inconnu'] });
        if (typeof l !== 'string' || !/^[a-z0-9-]{1,40}$/.test(l)) return send(res, 422, { errors: ['identifiant du lieu : a-z, 0-9, - (40 caractères au plus)'] });
        if (fs.existsSync(path.join(LIEUX, t, l))) return send(res, 409, { errors: ['le lieu ' + t + '/' + l + ' existe déjà'] });
        const L = Object.assign({}, b.lieu), v = S.validateLieu(L); if (v.errors.length) return send(res, 422, { errors: v.errors });
        const C = cur.cat ? JSON.parse(JSON.stringify(cur.cat)) : { types: [], lieux: [] };
        if (!C.types.some(x => x.id === t)) C.types.push({ id: t, nom: ty[1] });
        C.lieux.push({ type: t, id: l, nom: typeof b.nom === 'string' ? b.nom.trim() : '', elements: [] });
        const vc = S.validateCat(C, { fichiers: {} }); if (vc.errors.length) return send(res, 422, { errors: vc.errors });
        if (cur.code || cur.error) return send(res, 422, { errors: writeCat(C).errors });
        const f = lieuPath(t + '/' + l); ecrire(f, S.textLieu(L)); console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, f));
        const w = writeCat(C); if (w.errors) { fs.rmSync(path.join(LIEUX, t, l), { recursive: true, force: true }); return send(res, 422, w); }
        return send(res, 201, { written: ['lieux/index.js', 'lieux/' + t + '/' + l + '/lieu.js'], id: t + '/' + l });
      }
      const md = /^\/api\/element\/([^/]+\/[^/]+\/[^/]+)\/supprimer$/.exec(p);
      if (md && req.method === 'POST') { // fichiers d'une attraction RETIRÉE du registre (lieu.js avec `elements` qui ne la contient pas), sur seconde confirmation
        const id = md[1], [t, l, el] = id.split('/'), lid = t + '/' + l, b = await body(req), C = readCat(), CL = C.cat && C.cat.lieux.find(x => x.type + '/' + x.id === lid);
        if (!checkLieu(lid) || !S.EL_ID.test(el) || S.EL_RES.includes(el)) return send(res, 404, { error: 'attraction inconnue' });
        if (b.confirme !== el) return send(res, 422, { error: 'confirmation absente' });
        if (!CL || !Array.isArray(CL.elements) || C.cat.lieux.some(x => (x.elements || []).some(e => e.id === el))) return send(res, 409, { error: 'retirer d\'abord l\'attraction du jeu (registre du catalogue lieux/index.js)' });
        const del = elFiles(id).filter(f => fs.existsSync(f)); if (!del.length) return send(res, 404, { error: 'aucun fichier' });
        for (const f of del) { fs.unlinkSync(f); console.log(new Date().toISOString(), 'supprimé', path.relative(ROOT, f)); }
        IMPORTS.delete(id); FICHES.delete(id);
        return send(res, 200, { deleted: del.map(f => path.relative(ROOT, f).split(path.sep).join('/')) });
      }
      const ml = /^\/api\/lieu\/([^/]+\/[^/]+)$/.exec(p);
      if (ml) {
        if (!checkLieu(ml[1])) return send(res, 404, { error: 'lieu inconnu' });
        if (req.method === 'GET') return send(res, 200, readLieu(ml[1]));
        if (req.method === 'PUT') {
          const b = await body(req), L = b.lieu && typeof b.lieu === 'object' && !Array.isArray(b.lieu) ? b.lieu : null;
          if (L) { delete L.origines; if (Array.isArray(L.postes) && L.postes.length) { const o = originesLieu(ml[1]); if (Object.keys(o).length) L.origines = o; } } // origines : du serveur seul (fiches), avec les postes
          const r = proposeLieu(ml[1], b.lieu);
          if (!r.ok) return send(res, 422, r);
          ecrire(lieuPath(ml[1]), r.after);
          console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, lieuPath(ml[1])));
          return send(res, 200, Object.assign(readLieu(ml[1]), { written: 'lieux/' + ml[1] + '/lieu.js', warnings: r.warnings }));
        }
        return send(res, 405, { error: 'méthode refusée' });
      }
      const m = /^\/api\/(sites|game|diff)(?:\/([^/]+\/[^/]+\/[^/]+))?$/.exec(p);
      if (!m) return send(res, 404, { error: 'inconnu' });
      if (m[1] === 'sites' && req.method === 'GET') return send(res, 200, siteIds().map(id => ({ id, game: fs.existsSync(gamePath(id)) })));
      if (!checkSite(m[2])) return send(res, 404, { error: 'attraction inconnue' });
      const id = m[2];
      if (m[1] === 'game' && req.method === 'GET') return send(res, 200, readGame(id));
      if (m[1] === 'diff' && req.method === 'POST') { const b = await body(req); return send(res, 200, propose(id, b.game, ctxOf(b))); }
      if (m[1] === 'game' && req.method === 'PUT') {
        const b = await body(req), r = propose(id, b.game, ctxOf(b));
        if (!r.ok) return send(res, 422, r);
        ecrire(gamePath(id), r.after); // écriture atomique
        console.log(new Date().toISOString(), 'écrit', path.relative(ROOT, gamePath(id)));
        return send(res, 200, Object.assign(readGame(id), { written: 'lieux/' + id + '.game.js', warnings: r.warnings }));
      }
      return send(res, 405, { error: 'méthode refusée' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'lecture seule' });
    if (p === '/' ) { res.writeHead(302, { Location: '/editor/' }); return res.end(); }
    if (p === '/sw.js') return send(res, 404, 'pas de service worker dans l\'éditeur', 'text/plain'); // évite tout cache hors ligne de game.js
    const rel = path.normalize(p.endsWith('/') ? p + 'index.html' : p).replace(/^([/\\])+/, '');
    const base = /^(editor|engine)[/\\]/.test(rel) ? LIB : ROOT, f = path.resolve(base, rel); // éditeur et moteur : ceux de cette version
    if (!f.startsWith(base + path.sep) || /\.local\.json$/.test(f) || rel.split(/[/\\]/).some(s => s.startsWith('.')) || rel.split(/[/\\]/)[0] === 'node_modules') return send(res, 404, 'introuvable', 'text/plain');
    if (rel === path.join('editor', 'index.html')) { // types d'attraction des couches (engine/<couche>/import.js), chargés avec l'import
      const T = dirs(path.join(LIB, 'engine')).filter(d => fs.existsSync(path.join(LIB, 'engine', d, 'import.js'))).map(d => '<script src="/engine/' + d + '/import.js"></script>').join('\n');
      const page = fs.readFileSync(f, 'utf8').replace('<script src="import-osm.js"></script>', m => T + '\n' + m);
      res.writeHead(200, Object.assign({ 'Content-Type': TYPES['.html'], 'Content-Length': Buffer.byteLength(page) }, SEC)); return res.end(req.method === 'HEAD' ? undefined : page);
    }
    fs.stat(f, (e, st) => {
      if (e || !st.isFile()) return send(res, 404, '', TYPES[path.extname(f).toLowerCase()] || 'text/plain'); // script absent (game.js facultatif) : simple 404
      res.writeHead(200, Object.assign({ 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size }, SEC));
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(f).pipe(res);
    });
  } catch (e) { if (e.status !== 500) console.error(new Date().toISOString(), req.method, req.url, e.message); if (!res.headersSent) send(res, e.status || 400, { error: e.message }); else res.end(); }
});
// Aucune erreur ne doit arrêter l'éditeur : journalisée, le serveur continue.
process.on('unhandledRejection', e => console.error(new Date().toISOString(), 'promesse rejetée :', e && e.stack || e));
process.on('uncaughtException', e => console.error(new Date().toISOString(), 'exception :', e && e.stack || e));
server.on('clientError', (e, sock) => { try { sock.destroy(); } catch (_) { } });
// Port déjà pris (autre éditeur, autre test) : message clair et arrêt, jamais un processus vivant qui n'écoute pas (uncaughtException ci-dessus garderait le processus).
server.on('error', e => { console.error('Éditeur OSMrides : écoute impossible sur 127.0.0.1:' + PORT + ' (' + (e.code === 'EADDRINUSE' ? 'port déjà utilisé par un autre programme' : e.code || e.message) + ').'); process.exit(1); });
server.listen(PORT, HOST, () => { console.log('Éditeur OSMrides : http://127.0.0.1:' + PORT + '/ (dépôt de jeu ' + ROOT + ', éditeur et moteur ' + LIB + ')');
  for (const a of avertissements()) console.warn('ATTENTION : ' + a.message + ' ; rien ne pourra y être écrit tant que ce n\'est pas corrigé (écran « Jeu » : bandeau).'); });
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => process.exit(0)));
