// Test de l'éditeur (lot 1) : node tools/editor-test.js [goudurix zeus] [--check] [--shot=f.jpg]
// (NODE_PATH=$(npm root -g) pour Playwright). Pour chaque attraction : serveur editor/server.js lancé ici, éditeur ouvert, une barrière déplacée, orientée
// et allongée à la souris, salle de contrôle reprise de SITE.booth, déplacée, redimensionnée, tournée, supprimée puis recréée, diff, sauvegarde ; serveur redémarré,
// relecture identique ; zone d'attente du quai (GAME.boardAreas, issue #22) : polygone calculé affiché, sommet déplacé, sommet ajouté (milieu d'un bord) puis supprimé, retour au calcul
// auto, sommet déplacé de nouveau (écrit) ; barrière calculée supprimée ({off:true}), barrière ajoutée à une fourche, supprimée puis rajoutée ('add:<tronçon>:1') ; puis jeu.html (file://) :
// barrières et salle appliquées (géométrie, dessin, clic sur la carte, barrière supprimée ignorée, barrière ajoutée liée à sa fourche), visiteurs qui passent,
// zone d'attente appliquée (visiteurs à leur place dans le polygone, deux par portillon, évacuation depuis le polygone) ; profondeur des travées (GAME.board, issue #27) :
// calcul affiché, poignée glissée, valeur saisie, bornes, retour au calcul, valeur écrite ; dans le jeu, avec et sans zone éditée : visiteurs dans les rangs ajoutés.
// apparence de la file et du quai (issue #45, GAME.look) : choix enregistré, relu, appliqué à chaud et dans le jeu.
// paramètres de l'attraction (lot 3, GAME.site) : couleur d'un train, nombre de trains, sous-type, physique, hors bornes refusé, sauvegarde, relecture, effet dans le jeu.
// --check : tools/check.js de l'attraction avec ce game.js (offpath, strollQ, bars). Les lieux/parc/asterix/<el>.game.js créés sont retirés à la fin (ceux qui existaient
// avant sont restaurés).
// Les blocs sont dans tools/editor-test/ (un fichier par domaine) et dans les tools/editor-test-<bloc>.js.
const C = require('./editor-test/commun.js');
const { LIB, ROOT, BASE, SITES, ONLY, fs, path, gp, ed, drag, sleep, lancer, startServer, stopServer } = C;
(async () => {
  const backup = {}; for (const id of SITES) if (fs.existsSync(gp(id))) backup[id] = fs.readFileSync(gp(id), 'utf8');
  const LIEU_F = path.join(ROOT, 'lieux', 'parc', 'asterix', 'lieu.js'),
    lieuBak = fs.existsSync(LIEU_F) ? fs.readFileSync(LIEU_F, 'utf8') : null; // lieu.js du dépôt de jeu, rendu tel quel à la fin
  const browser = await C.chromium.launch(); let fail = 0;
  C.browser = browser;
  const veut = (...noms) => !ONLY || noms.includes(ONLY);
  try {
    for (const n of ['base', 'rails', 'import', 'serveur', 'jeu', 'decors', 'freins', 'largeurs', 'echange']) if (veut(n)) fail += await require('./editor-test/' + n + '.js')(C);
    if (!ONLY || ONLY === 'rechargement') fail += await require('./editor-test-rechargement.js')({ browser, ROOT, BASE, startServer, stopServer, gp, ed, drag, sleep });
    // ── fenêtre « Attraction » à onglets et panneau allégé (propriétaire 14/12) : --seulement=attraction ; bloc dans tools/editor-test-attraction.js
    if (!ONLY || ONLY === 'attraction') fail += await require('./editor-test-attraction.js')({ browser, ROOT, BASE, startServer, stopServer, gp, ed, drag, sleep });
    // ── page du lieu : horaires, postes de maintenance et objectif commun (osmrides#74, #57 point 1) : --seulement=lieu ; bloc dans tools/editor-test-lieu.js (dépôt de jeu jetable)
    if (!ONLY || ONLY === 'lieu') fail += await require('./editor-test-lieu.js')({ browser, ROOT, LIB, BASE, lancer, ed, sleep });
    // ── fenêtres modales (propriétaire 08/12 : lift, rail mobile, angle des barrières, file et quai en fenêtres) : --seulement=modales ; bloc dans tools/editor-test-modales.js
    if (!ONLY || ONLY === 'modales') fail += await require('./editor-test-modales.js')({ browser, ROOT, BASE, LIB, lancer, ed, drag, sleep });
    // ── rail mobile du circuit sans garage (osmrides#74, propriétaire 08/12) : --seulement=rail-mobile ; bloc dans tools/editor-test-rail-mobile.js
    if (!ONLY || ONLY === 'rail-mobile') fail += await require('./editor-test-rail-mobile.js')({ browser, ROOT, BASE, LIB, lancer, ed, drag, sleep });
    // ── hauteurs du circuit (propriétaire 08/12, #57 point 5 : points sur la carte, vue de profil zoomable) : --seulement=hauteurs ; bloc dans tools/editor-test-hauteurs.js
    if (!ONLY || ONLY === 'hauteurs') { fail += await require('./editor-test-hauteurs.js')({ browser, ROOT, BASE, lancer, ed, drag, sleep }); fail += await require('./editor-test-hauteurs-eau.js')({ browser, ROOT, BASE, lancer, ed, sleep }); }
    // ── frein modifié sans régénérer les textures (propriétaire 10/12) : --seulement=perf ; bloc dans tools/editor-test-perf.js
    if (!ONLY || ONLY === 'perf') fail += await require('./editor-test-perf.js')({ browser, ROOT, BASE, startServer, stopServer, gp, ed, sleep });
    // ── caméras et limites de la carte en WYSIWYG (propriétaire 10/12) : --seulement=cameras ; bloc dans tools/editor-test-cameras.js
    if (!ONLY || ONLY === 'cameras') fail += await require('./editor-test-cameras.js')({ browser, ROOT, BASE, LIB, lancer, ed, drag, sleep });
    // ── type et vitesse du lift, disposition des places (propriétaire 10/12) : --seulement=lift ; bloc dans tools/editor-test-lift.js
    if (!ONLY || ONLY === 'lift') fail += await require('./editor-test-lift.js')({ browser, ROOT, BASE, lancer, ed, sleep });
    // ── fluidité de la carte (propriétaire 11/12 : latence au glisser et au zoom) : --seulement=perf-carte ; bloc dans tools/editor-test-perf-carte.js
    if (!ONLY || ONLY === 'perf-carte') fail += await require('./editor-test-perf-carte.js')({ browser, ROOT, BASE, LIB, lancer, sleep });
    // ── entraînement des zones de freinage et de la gare (propriétaire 11/12) : --seulement=entrainement ; bloc dans tools/editor-test-entrainement.js
    if (!ONLY || ONLY === 'entrainement') fail += await require('./editor-test-entrainement.js')({ browser, ROOT, BASE, lancer, ed, sleep });
    // ── escaliers de service des passerelles (propriétaire 31/12) : --seulement=escaliers ; bloc dans tools/editor-test-escaliers.js
    if (!ONLY || ONLY === 'escaliers') fail += await require('./editor-test-escaliers.js')({ browser, ROOT, BASE, lancer, ed, drag, sleep });
    if (!ONLY || ONLY === 'bateaux') fail += await require('./editor-test-bateaux.js')({ browser, ROOT, BASE, lancer, ed, sleep });
    if (!ONLY || ONLY === 'scripts') fail += await require('./editor-test-scripts.js')({ browser, ROOT, BASE, lancer, ed, sleep });
    // ── matière des tunnels et renvoi de ele vers OSM (#74, propriétaire 11/12) : --seulement=tunnel, ele ou tunnel-ele ; blocs dans tools/editor-test-tunnel.js et tools/editor-test-ele.js
    if (!ONLY || ONLY === 'tunnel' || ONLY === 'tunnel-ele') fail += await require('./editor-test-tunnel.js')({ browser, ROOT, BASE, lancer, ed, sleep });
    if (!ONLY || ONLY === 'ele' || ONLY === 'tunnel-ele') fail += await require('./editor-test-ele.js')({ browser, ROOT, BASE, lancer, ed, sleep });
  } finally {
    await browser.close(); await stopServer();
    if (lieuBak != null) fs.writeFileSync(LIEU_F, lieuBak); else try { fs.unlinkSync(LIEU_F); } catch (e) { } // lieu.js d'origine rendu (ou celui du test retiré)
    for (const id of SITES) { if (backup[id] != null) fs.writeFileSync(gp(id), backup[id]); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
  }
  console.log(fail ? 'FAIL (' + fail + ')' : 'PASS');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); C.kill(); process.exit(1); });
