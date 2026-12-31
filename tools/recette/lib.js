'use strict';
/* Outils communs des tests de la recette (docs/ref/recette.md) : données OSM figées, dépôt de jeu jetable fabriqué COMME l'écran « Jeu » de l'éditeur
   (API du serveur : fiche-apercu, fiche-ecrire, creer ; mêmes fonctions editor/import-osm.js et editor/creation.js), serveur de l'éditeur, page prête.
   Aucun réseau : tout vient de tools/recette/fixtures/. Aucun nom d'attraction ici : la liste est dans attractions.js. */
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), http = require('http'), { spawn } = require('child_process');
const { pw } = require('../banc/lib.js');
const LIB = path.resolve(__dirname, '..', '..'), I = require(path.join(LIB, 'editor/import-osm.js')), CR = require(path.join(LIB, 'editor/creation.js'));
const ATTR = require('./attractions.js'), FIX = path.join(__dirname, 'fixtures');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LIEU = ['parc', 'recette']; // type et lieu du dépôt jetable

function fixture(a, ancien) { // objets OSM figés d'une attraction (ancien : état antérieur, attractions.js « ancien »)
  const f = path.join(FIX, a.id + (ancien ? '.ancien' : '') + '.osm.json.gz');
  if (!fs.existsSync(f)) throw new Error('données figées absentes : ' + path.relative(LIB, f) + ' (node tools/recette/telecharger.js ' + a.id + ')');
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(f))).elements;
}
// jeu.html jetable : squelette du banc d'essai + chargeur des jeux (catalogue, <el>.data.js, <el>.js, <el>.game.js facultatif, moteur) ; ?moteur=local (éditeur) ou chemin relatif ../
function jeuHtml() {
  const banc = fs.readFileSync(path.join(LIB, 'tools', 'banc', 'banc.html'), 'utf8'), i = banc.lastIndexOf('<script>');
  return banc.slice(0, i) + `<script>
(function(){
  const q=n=>{const m=new RegExp('[?&]'+n+'=([^&]+)').exec(location.search);return m?decodeURIComponent(m[1]):'';};
  const type=q('type'),lieu=q('lieu'),el=q('el'),mo=q('moteur'),dir='lieux/'+type+'/'+lieu+'/',ENGINE=!mo||mo==='local'?'engine/':mo;
  const load=(src,next,opt)=>{const s=document.createElement('script');s.src=src;s.onload=next;s.onerror=opt?next:()=>{document.body.innerHTML='<p>Introuvable : '+src+'</p>';};document.body.appendChild(s);};
  load('lieux/index.js',()=>load(dir+el+'.data.js',()=>load(dir+el+'.js',()=>{SITE.type=type;SITE.lieu=lieu;load(dir+el+'.game.js',()=>load(ENGINE+'moteur.js'),1);})));
})();
</script>
</body>
</html>
`;
}
function catalogue(dir, els) {
  fs.writeFileSync(path.join(dir, 'lieux', 'index.js'), "'use strict';\nconst TYPES=" + JSON.stringify([{ id: LIEU[0], nom: 'Parcs' }]) + ";\nconst LIEUX=" + JSON.stringify([{ type: LIEU[0], id: LIEU[1], nom: 'Recette', elements: els }]) + ";\n");
}
function depotVide() { // dossier jetable : jeu.html, catalogue vide, lieu
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recette-jeu-')), L = path.join(dir, 'lieux', ...LIEU);
  fs.mkdirSync(L, { recursive: true }); fs.mkdirSync(path.join(dir, 'img', 'decors'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'jeu.html'), jeuHtml()); catalogue(dir, []);
  fs.writeFileSync(path.join(L, 'lieu.js'), "const LIEU={hours:{open:'10:00',close:'19:00'}};\n");
  return { dir, L };
}
function lancerEditeur(root, port) { // serveur de l'éditeur de CE dépôt sur le dépôt de jeu root ; prêt quand il écoute
  const p = spawn(process.execPath, [path.join(LIB, 'editor/server.js')], { env: Object.assign({}, process.env, { PORT: String(port), T2Z_ROOT: root }), stdio: ['ignore', 'pipe', 'pipe'] });
  p.pret = new Promise((ok, ko) => { let out = ''; const t = setTimeout(() => ko(new Error('serveur de l\'éditeur injoignable (port ' + port + ')')), 15000);
    p.stdout.on('data', c => { out += c; if (/Éditeur OSMrides : http:\/\//.test(out)) { clearTimeout(t); ok(); } }); p.stderr.on('data', () => { });
    p.once('exit', c => { clearTimeout(t); ko(new Error('serveur de l\'éditeur arrêté au démarrage (code ' + c + ') : port ' + port + ' déjà pris ?')); }); });
  p.pret.catch(() => { });
  p.arreter = async () => { if (p.exitCode !== null || p.signalCode) return; const e = new Promise(r => p.once('exit', r)); p.kill('SIGTERM'); await e; };
  return p;
}
function requete(base, meth, u, corps) {
  return new Promise((ok, ko) => { const d = corps === undefined ? null : Buffer.from(JSON.stringify(corps)), r = http.request(base + u, { method: meth, headers: d ? { 'content-type': 'application/json', 'content-length': d.length } : {} }, res => {
    let t = ''; res.on('data', c => { t += c; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch (e) { } ok({ code: res.statusCode, j: j || {}, t }); }); });
    r.on('error', ko); if (d) r.write(d); r.end(); });
}
// Crée l'attraction a dans le dépôt servi (comme « Ajouter une attraction » : fiche déduite, réponses par défaut, aperçu, écriture, configuration) ; rend { el, spec, D, els }
async function creer(base, a, ancien) {
  const els = fixture(a, ancien), D = I.deduceSpec(els, { rel: a.rel }), lid = LIEU.join('/'), el = a.id + (ancien ? '-ancien' : '');
  const spec = Object.assign({}, D.spec, { site_rel: +D.site.id }, D.site.name ? { site_name: D.site.name } : {});
  const ty = CR.pour(spec.type).typeDepuisOSM(els, a.rel, spec.track_ways), kind = ty.kind || a.kind;
  let r = await requete(base, 'POST', '/api/import/' + lid + '/' + el + '/fiche-apercu?nouveau=1', { elements: els, spec });
  if (r.code !== 200) throw new Error(el + ' : aperçu de la fiche refusé (' + r.code + ' ' + (r.j.error || r.t).slice(0, 200) + ')');
  r = await requete(base, 'POST', '/api/import/' + lid + '/' + el + '/fiche-ecrire?nouveau=1', { token: r.j.token });
  if (r.code !== 200) throw new Error(el + ' : écriture de la fiche refusée (' + r.code + ' ' + (r.j.error || '') + ')');
  r = await requete(base, 'POST', '/api/element/' + lid + '/' + el + '/creer', { kind, kindLu: ty.lu });
  if (r.code !== 201) throw new Error(el + ' : configuration refusée (' + r.code + ' ' + (r.j.error || '') + ')');
  return { el, a, nom: r.j.nom, rel: a.rel, spec, D, els, kind };
}
// dépôt complet : toutes les attractions demandées, créées par le serveur, puis le catalogue ; rend { dir, L, srv, base, crees, arreter }
async function depot(liste, port) { // liste : attractions ; une attraction qui a un état « ancien » est créée une seconde fois avec lui (<id>-ancien)
  const d = depotVide(), srv = lancerEditeur(d.dir, port), base = 'http://127.0.0.1:' + port; await srv.pret;
  const crees = [];
  try { for (const a of liste) { crees.push(await creer(base, a)); if (a.ancien && fs.existsSync(path.join(FIX, a.id + '.ancien.osm.json.gz'))) crees.push(await creer(base, a, true)); } }
  catch (e) { await srv.arreter(); fs.rmSync(d.dir, { recursive: true, force: true }); throw e; } // sinon le serveur garde le port et la relance échoue
  catalogue(d.dir, crees.map(c => ({ id: c.el, nom: c.nom, rel: c.rel })));
  return Object.assign(d, { srv, base, crees, arreter: async () => { await srv.arreter(); if (!process.env.GARDER) fs.rmSync(d.dir, { recursive: true, force: true }); } });
}
// projection OSM -> repère du jeu (même formule que l'import : x est, z sud, origine de la fiche)
function projection(spec) { const [lat0, lon0] = spec.origin, kx = 111320 * Math.cos(lat0 * Math.PI / 180); return n => [(n.lon - lon0) * kx, -(n.lat - lat0) * 111320]; }
async function editeurPret(p) { for (;;) { await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(400); if (await p.evaluate(() => window.ED.ready && window.ED.isReady())) return; } }
module.exports = { LIB, I, CR, ATTR, LIEU, pw, sleep, fixture, depot, depotVide, catalogue, lancerEditeur, requete, creer, projection, editeurPret, jeuHtml };
