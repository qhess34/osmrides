'use strict';
/* Lieu FICTIF pour essayer la page du lieu (docs/ref/lieu-complet.md, étape 4) : dépôt de jeu jetable, aucune donnée de parc.
     node tools/lieu-fictif.js <dossier> [--n=40] [--graine=1] [--jouables=3]      écrit le dépôt dans <dossier> ; ouvrir <dossier>/lieu.html?type=parc&lieu=fictif&moteur=<chemin relatif ../ du moteur>/
   Contenu : lieu.html, lieu.js, lieu-carte.js, lieu-sauve.js (copies des modèles de tools/jeu/), jeu.html (chargeur minimal type / lieu / el, comme tools/lieu-test.js), lieux/index.js, lieux/parc/fictif/lieu.js
   (emprise de 2,2 km sur 2,2 km, une position par attraction, jitter sur une grille de 8 x 5, aléa à graine), plan.data.js (PARK synthétique : 376 bâtiments, 114 chemins, 189 routes, eau, pelouses, forêts,
   zones piétonnes : mêmes ordres de grandeur que le plan du Parc Astérix) et n attractions ; chaque attraction a un type de voie (acier, bois, inversé, bobsleigh) :
     - les `jouables` premières sont des attractions du banc d'essai (tools/banc/constructeur.js, circuit de 180 m) : le jeu s'ouvre vraiment dans le cadre ;
     - les autres sont des DONNÉES seulement : <el>.data.js = OSM.cps (circuit fermé synthétique de 250 à 700 m, 200 à 450 points) et <el>.js = SITE minimal (type de voie, un train de 8 places) : suffisant pour la
       page du lieu (tracé, fiche du régime estimé), PAS pour ouvrir le jeu.
   Exporte aussi jeuHtml(lib) (le jeu.html jetable, partagé avec lieu-test.js) et varier(page) (états variés : ouvertes, fermées, en panne, files de 0 à 60). */
const fs = require('fs'), os = require('os'), path = require('path');
const LIB = path.resolve(__dirname, '..'), JEU = path.join(LIB, 'tools', 'jeu');

function jeuHtml() { // squelette du banc d'essai + chargeur d'un jeu : ?type=&lieu=&el=[&dans=lieu][&moteur=<dossier engine/>]
  const banc = fs.readFileSync(path.join(LIB, 'tools', 'banc', 'banc.html'), 'utf8'), i = banc.lastIndexOf('<script>');
  return banc.slice(0, i) + `<script>
(function(){ // chargeur d'un jeu : ?type=&lieu=&el=[&dans=lieu][&moteur=<dossier engine/>]
  const q=n=>{const m=new RegExp('[?&]'+n+'=([^&]+)').exec(location.search);return m?decodeURIComponent(m[1]):'';};
  const type=q('type'),lieu=q('lieu'),el=q('el'),moteur=q('moteur');
  const load=(src,next)=>{const s=document.createElement('script');s.src=src;s.onload=next;s.onerror=()=>{document.body.innerHTML='<p>Introuvable : '+src+'</p>';};document.body.appendChild(s);};
  load('lieux/'+type+'/'+lieu+'/'+el+'.js',()=>{SITE.id=el;SITE.type=type;SITE.lieu=lieu;load(moteur+'moteur.js');});
})();
</script>
</body>
</html>
`;
}
const graineur = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const KINDS = ['steel', 'wood', 'inverted', 'bob'], r1 = v => Math.round(v * 10) / 10;

function fabriquer(dossier, { n = 40, graine = 1, jouables = 3 } = {}) {
  const { ecrire } = require('./banc/constructeur.js'), A = graineur(graine >>> 0);
  fs.mkdirSync(path.join(dossier, 'lieux', 'parc', 'fictif'), { recursive: true });
  for (const f of ['lieu.html', 'lieu.js', 'lieu-carte.js', 'lieu-sauve.js']) fs.copyFileSync(path.join(JEU, f), path.join(dossier, f));
  fs.writeFileSync(path.join(dossier, 'jeu.html'), jeuHtml());
  const L0 = [49.130, 2.560], L1 = [49.150, 2.590], kx = 111320 * Math.cos(49.14 * Math.PI / 180), ky = 110574; // emprise : 2,2 km x 2,2 km
  const ids = [], origines = {}, els = [], cols = 8, rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i++) { const id = 'f' + String(i + 1).padStart(2, '0'), c = i % cols, r = Math.floor(i / cols), kind = KINDS[Math.floor(A() * 4)];
    ids.push(id); els.push({ id, nom: 'Attraction ' + String(i + 1).padStart(2, '0') });
    origines[id] = [+(L0[0] + (L1[0] - L0[0]) * (r + .15 + .7 * A()) / rows).toFixed(6), +(L0[1] + (L1[1] - L0[1]) * (c + .15 + .7 * A()) / cols).toFixed(6)];
    const base = path.join(dossier, 'lieux', 'parc', 'fictif', id);
    if (i < jouables) { const f = ecrire(path.join(os.tmpdir(), 'fictif-' + process.pid + '-' + id), kind === 'wood' ? { bois: true } : kind === 'inverted' ? { inverse: true } : kind === 'bob' ? { sorte: 'bob' } : {});
      fs.copyFileSync(f, base + '.js'); fs.rmSync(path.dirname(f), { recursive: true, force: true }); continue; }
    const N = 200 + Math.floor(A() * 250), R = 40 + A() * 110, k = 2 + Math.floor(A() * 3), a = A() * 6.28, ph = A() * 6.28, ax = 1 + A() * 1.4, cps = []; // lobes : r = R (1 + 0,35 cos(k t + ph)), étiré selon un axe tourné de a
    for (let j = 0; j < N; j++) { const t = j / N * 2 * Math.PI, rr = R * (1 + .35 * Math.cos(k * t + ph)), x0 = rr * ax * Math.cos(t), z0 = rr * Math.sin(t);
      cps.push([r1(x0 * Math.cos(a) - z0 * Math.sin(a)), 4, r1(x0 * Math.sin(a) + z0 * Math.cos(a)), 0]); }
    fs.writeFileSync(base + '.data.js', 'const OSM=' + JSON.stringify({ cps }) + ';\n');
    fs.writeFileSync(base + '.js', "'use strict';\nconst SITE={kind:'" + kind + "',car:{n:4,seats:2},lap:90};\n");
  }
  fs.writeFileSync(path.join(dossier, 'lieux', 'index.js'), "'use strict';\nconst TYPES=[{id:'parc',nom:'Parcs'}];\nconst LIEUX=[{type:'parc',id:'fictif',nom:'Lieu fictif',elements:" + JSON.stringify(els) + "}];\n");
  fs.writeFileSync(path.join(dossier, 'lieux', 'parc', 'fictif', 'lieu.js'), 'const LIEU=' + JSON.stringify({ bbox: [L0[1], L0[0], L1[1], L1[0]], hours: { open: '10:00', close: '19:00' }, origines }) + ';\n');
  // plan synthétique (repère du plan : mètres depuis PARK.origin, x est, z sud ; origine = centre de l'emprise)
  const O = [(L0[0] + L1[0]) / 2, (L0[1] + L1[1]) / 2], HX = (L1[1] - L0[1]) * kx / 2, HZ = (L1[0] - L0[0]) * ky / 2, ux = () => (A() * 2 - 1) * HX, uz = () => (A() * 2 - 1) * HZ;
  const blob = (cx, cz, r, m) => { const p = [], ph = A() * 6; for (let j = 0; j < m; j++) { const t = j / m * 6.2832, rr = r * (.7 + .3 * Math.sin(3 * t + ph)); p.push(r1(cx + rr * Math.cos(t)), r1(cz + rr * Math.sin(t))); } return p; };
  const marche = (m, pas) => { let x = ux(), z = uz(), d = A() * 6.28; const p = []; for (let j = 0; j < m; j++) { p.push(r1(x), r1(z)); d += (A() - .5) * .8; x += Math.cos(d) * pas; z += Math.sin(d) * pas; } return p; };
  const rect = () => { const cx = ux(), cz = uz(), w = 8 + A() * 22, h = 8 + A() * 22; return [[r1(cx), r1(cz), r1(cx + w), r1(cz), r1(cx + w), r1(cz + h), r1(cx), r1(cz + h)]]; };
  const PARK = { origin: O.map(v => +v.toFixed(6)), plaza: [], water: [], lawn: [], forest: [], bld: [], paths: [], roads: [], steps: [], rock: [] };
  for (let i = 0; i < 16; i++) PARK.plaza.push([blob(ux(), uz(), 30 + A() * 50, 30)]);
  for (let i = 0; i < 6; i++) PARK.water.push([blob(ux(), uz(), 40 + A() * 80, 40)]);
  for (let i = 0; i < 63; i++) PARK.lawn.push([blob(ux(), uz(), 30 + A() * 90, 24)]);
  for (let i = 0; i < 45; i++) PARK.forest.push([blob(ux(), uz(), 50 + A() * 150, 40)]);
  for (let i = 0; i < 376; i++) PARK.bld.push(rect());
  for (let i = 0; i < 114; i++) PARK.paths.push(marche(60 + Math.floor(A() * 60), 6));
  for (let i = 0; i < 189; i++) PARK.roads.push(marche(10 + Math.floor(A() * 30), 25));
  fs.writeFileSync(path.join(dossier, 'lieux', 'parc', 'fictif', 'plan.data.js'), 'const PARK=' + JSON.stringify(PARK) + ';\n');
  return { ids, origines, jouables: ids.slice(0, jouables) };
}
// états variés pour l'essai (dans la page, une fois les fiches lues) : un tiers ouvertes, un quart fermées, un dixième en panne, files de 0 à 60 visiteurs ; à appeler avec page.evaluate(varier, ids)
function varier(ids) { ids.forEach((id, i) => { const e = PAGE_LIEU.GL.el[id].etat; e.ouvert = i % 4 !== 0; e.pannes = i % 10 === 3 ? { liftBroken: true } : {}; e.file = (i * 7) % 61; e.affluence = 1; }); }
// DOMAINE SKIABLE fictif (docs/ref/domaine-skiable.md, étape S2) : dépôt de jeu jetable d'un lieu `station` (aucune donnée de station). Même chaîne que l'import S1 : extrait OSM synthétique de tools/banc/domaine-fictif.js
// (`construire()` : 7 remontées, 15 pistes ; `grand()` : 50 remontées, 206 pistes de 300 à 600 sommets, 2000 forêts, 2500 bâtiments sur 10 x 11 km, taille de Vars ESTIMÉE) -> ImportOSM.domaine -> plan.data.js ;
// lieux/index.js = une fiche par remontée (fiche.elements) ; lieu.js = rôle station, horaires, bbox de l'emprise (`bbox: false` : sans bbox, cadre pris dans le plan). Aucune donnée <el>.js : les remontées n'ont pas de fiche avant S3.
function fabriquerDomaine(dossier, { grand = false, bbox = true } = {}) {
  const I = require('../editor/import-osm.js'), D = require('./banc/domaine-fictif.js'), d = path.join(dossier, 'lieux', 'domaine-skiable', 'fictif');
  fs.mkdirSync(d, { recursive: true }); for (const f of ['lieu.html', 'lieu.js', 'lieu-carte.js', 'lieu-sauve.js']) fs.copyFileSync(path.join(JEU, f), path.join(dossier, f));
  fs.writeFileSync(path.join(dossier, 'jeu.html'), jeuHtml());
  const X = grand ? D.grand() : D.construire(), R = I.domaine(X.elements, { origine: X.origine, nom: 'Domaine fictif' }), P = R.park, F = R.fiche;
  fs.writeFileSync(path.join(d, 'plan.data.js'), R.texte); fs.writeFileSync(path.join(d, 'domaine.fiche.json'), JSON.stringify(F));
  fs.writeFileSync(path.join(dossier, 'lieux', 'index.js'), "'use strict';\nconst TYPES=[{id:'domaine-skiable',nom:'Domaines skiables'}];\nconst LIEUX=[{type:'domaine-skiable',id:'fictif',nom:'Domaine fictif',elements:" + JSON.stringify(F.elements) + "}];\n");
  const e = { bbox: P.emprise.filter(x => x.bbox).reduce((r, x) => r ? [Math.min(r[0], x.bbox[0]), Math.min(r[1], x.bbox[1]), Math.max(r[2], x.bbox[2]), Math.max(r[3], x.bbox[3])] : x.bbox.slice(), null) || [-2000, -1100, 2100, 1700] }, kx = 111320 * Math.cos(X.origine[0] * Math.PI / 180);
  const bb = [X.origine[1] + e.bbox[0] / kx, X.origine[0] - e.bbox[3] / 111320, X.origine[1] + e.bbox[2] / kx, X.origine[0] - e.bbox[1] / 111320].map(v => +v.toFixed(6));
  fs.writeFileSync(path.join(d, 'lieu.js'), 'const LIEU=' + JSON.stringify(Object.assign({ role: 'station', hours: { open: '09:00', close: '17:00' }, origines: F.origines }, bbox ? { bbox: bb } : {})) + ';\n');
  return { park: P, fiche: F, ids: F.elements.map(x => x.id), url: '?type=domaine-skiable&lieu=fictif' };
}
module.exports = { fabriquer, fabriquerDomaine, jeuHtml, varier };
if (require.main === module) { const d = process.argv[2], arg = (k, v) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? +a.slice(k.length + 3) : v; };
  if (!d) { console.error('usage : node tools/lieu-fictif.js <dossier> [--n=40] [--graine=1] [--jouables=3]'); process.exit(1); }
  const r = fabriquer(path.resolve(d), { n: arg('n', 40), graine: arg('graine', 1), jouables: arg('jouables', 3) }); console.log(r.ids.length + ' attractions écrites dans ' + path.resolve(d)); }
