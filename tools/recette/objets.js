'use strict';
/* Table des types d'objets de la recette (docs/ref/recette.md, « Ajouter un type d'objet ») : UNE ligne par type, aucune ligne par attraction.
   Pour chaque attraction de attractions.js, tools/recette/objets-test.js prend les objets OSM réels de la relation type=site (données figées) qui répondent à `est`,
   crée l'attraction comme l'écran « Jeu » de l'éditeur, puis vérifie :
     importe  : l'objet est dans les données importées (<el>.data.js) ; `importe(t, id)` = texte des données, id 'w123' (défaut : l'id y figure)
     dessin   : la géométrie dessinée par le moteur passe sur l'objet (au moins 60 % de ses points à moins de `tol` m) ; expression évaluée dans le jeu
                qui rend une liste de tracés [[x, z], …] ; null = non vérifié
     fenetre  : clic de souris réel sur l'objet dans l'éditeur (plusieurs points de l'objet essayés) : titre de la fenêtre attendu ({id} = id de l'objet) ;
                null = le type n'a pas de fenêtre propre (ce qui s'ouvre est seulement relevé)
     retenu   : (facultatif) retenu(texte de <el>.data.js, id) : garde l'objet (ex. chemin fondu dans une zone piétonne : non dessiné, pas de fenêtre)
     etendue  : expression du jeu qui rend les rails [{id, pts}] : l'objet (id 'w123') y est, ses deux bouts à moins de 0,5 m des bouts du way OSM (aucune extension)
     positions: sélecteurs : après le bon clic, la fenêtre montre au moins une position réglable (le premier présent suffit)
     reglage  : sélecteurs essayés dans la fenêtre (le premier présent ; liste déroulante : option suivante) ; la modification doit changer GAME (brouillon),
                `voit` vrai = elle doit aussi changer l'image de la carte autour de l'objet ; GAME enregistré est ensuite relu par le jeu seul (jeu.html)
   est(w, c) : w = way OSM (tags), c = { spec, role : rôle de la relation, membre : vrai si membre de la relation, circuit : vrai si tronçon du circuit }. */
const tag = (w, k) => (w.tags || {})[k], rc = w => tag(w, 'roller_coaster') === 'track', role = w => tag(w, 'roller_coaster:track') || '';
const ferme = w => w.nodes.length > 3 && w.nodes[0] === w.nodes[w.nodes.length - 1];
const fileIds = c => new Set((c.spec.queue_paths || []).flatMap(k => [].concat((c.spec.paths || {})[k] || [])).map(Number));
const PIETON = 'LY.footP.concat(LY.road.map(p=>p.pts),STAIRS.map(s=>s.p),Object.values(OSM.paths||{}))'; // allées, routes et chemins (LY.road), escaliers, tracés de la file
// chemin dessiné par le moteur comme allée ou route : pas fondu dans une zone piétonne (f.in), ni passerelle (f.br), ni couvert (f.cv) (dessins propres, sans fenêtre « Chemin ») ; lu dans les données importées
const dessinable = (d, id) => { const i = d.indexOf('"id":"' + id + '"'); if (i < 0) return false; const j = d.indexOf('{"k":', i), f = d.slice(i, j < 0 ? undefined : j); return !/"(in|br|cv)":/.test(f); };
const VOIE = '[TR.map(t=>[t.p.x,t.p.z])].concat((OSM.others||[]).map(P=>P.p||P))'; // circuit dessiné (TR) et voies hors circuit
module.exports = [
  // tout highway est un chemin (propriétaire 17/12, docs/ref/decor.md « Chemins ») : même fenêtre « Chemin <id> » (tags lus dans OSM, sol corrigé par identifiant), dans la file ou non
  { id: 'chemin', nom: 'chemin (highway, membre de la relation, hors file)', est: (w, c) => c.membre && tag(w, 'highway') && tag(w, 'highway') !== 'steps' && !fileIds(c).has(w.id), retenu: dessinable, dessin: PIETON,
    fenetre: '^Chemin {id}$', reglage: ['#mSel select[data-l$=".tex"]'], voit: true },
  { id: 'chemin-ordinaire', nom: 'chemin ordinaire non listé (highway hors relation, dans la zone)', est: (w, c) => c.zone && !c.membre && tag(w, 'highway') && tag(w, 'highway') !== 'steps' && !ferme(w), retenu: dessinable, dessin: PIETON,
    fenetre: '^Chemin {id}$', reglage: ['#mSel select[data-l$=".tex"]'], voit: true, max: 3 },
  { id: 'allee-file', nom: 'allée de file', est: (w, c) => tag(w, 'highway') && tag(w, 'highway') !== 'steps' && fileIds(c).has(w.id), dessin: PIETON, fenetre: '^Chemin {id}$',
    reglage: ['#mSel select[data-l$=".tex"]'], voit: true },
  { id: 'escalier', nom: 'escalier (highway=steps)', est: (w, c) => c.membre && tag(w, 'highway') === 'steps', dessin: PIETON, fenetre: null },
  { id: 'quai', nom: 'quai (railway=platform)', est: (w, c) => c.membre && tag(w, 'railway') === 'platform', dessin: null, fenetre: '^Quai$', reglage: ['#mSel select[data-l="plat.tex"]'], voit: true },
  { id: 'batiment', nom: 'bâtiment', est: (w, c) => c.membre && tag(w, 'building') && ferme(w), dessin: 'LY.bld.map(b=>b.pts)', tol: 1, fenetre: null },
  { id: 'building-part', nom: 'partie de bâtiment (building:part)', est: (w, c) => c.zone && tag(w, 'building:part') && ferme(w), dessin: 'LY.part.map(b=>b.pts)', tol: 1, fenetre: null, max: 3 },
  { id: 'rail', nom: 'rail du circuit (sans rôle)', est: (w, c) => c.circuit && rc(w) && !role(w) && tag(w, 'tunnel') !== 'yes', dessin: VOIE, tol: 2, fenetre: null },
  { id: 'rail-mobile', nom: 'rail mobile (roller_coaster:track=moving)', est: (w, c) => c.membre && rc(w) && role(w) === 'moving', dessin: VOIE, tol: 2, fenetre: '^Rail mobile(?! \\(lu dans OSM\\))', // propriétaire 17/12 : un rail moving est un rail mobile dont on règle les positions, garage ou non
    etendue: 'railsMobilesEd()', positions: ['#mSel [data-mvpos]', '#mSel [data-rpos]'], // étendue = way OSM (± 0,5 m), fenêtre avec ses positions (engine/voies/rails-mobiles.js)
    reglage: ['#mSel [data-rcw="both"]', '#mSel [data-fb="cw"][data-v="both"]'] },
  { id: 'garage', nom: 'voie de garage (maintenance, storage)', est: (w, c) => c.membre && rc(w) && /^(maintenance|storage|yard|siding)$/.test(role(w)), dessin: VOIE, tol: 2, fenetre: 'Garage|Appareil de voie|^Rail mobile(?! \\(lu dans OSM\\))' }, // le garage : seulement par le rail maintenance (propriétaire 17/12)
  { id: 'aiguillage', nom: 'aiguillage (voie qui quitte le circuit)', est: (w, c) => c.membre && rc(w) && !c.circuit && !role(w), dessin: VOIE, tol: 2, fenetre: 'Appareil de voie|Aiguillage|Rail mobile' },
  { id: 'lift', nom: 'lift (lift_hill)', est: (w, c) => c.circuit && /^lift(_hill)?$/.test(role(w)), dessin: VOIE, tol: 2, fenetre: '^Lift$', reglage: ['#mSel [data-fb="lt"][data-v="tyre"]'] },
  { id: 'frein', nom: 'zone de freinage (brake_run, block_brake, waiting)', est: (w, c) => c.circuit && /^(brake_run|block_brake|brake|waiting)$/.test(role(w)), dessin: VOIE, tol: 2, fenetre: '^Frein',
    reglage: ['#mSel [data-fb="stop"][data-v="false"]', '#mSel [data-fb="cw"][data-v="both"]'] },
  { id: 'gare', nom: 'gare (station)', est: (w, c) => c.circuit && role(w) === 'station', dessin: VOIE, tol: 2, fenetre: '^Attraction$' },
  { id: 'tunnel', nom: 'tunnel (tunnel=yes, man_made=tunnel)', est: (w, c) => c.membre && (tag(w, 'man_made') === 'tunnel' || (rc(w) && tag(w, 'tunnel') === 'yes')), dessin: null, fenetre: '^Tunnel',
    reglage: ['#mSel [data-tmat="brick"]', '#selBox [data-tmat="brick"]'] },
  // barrières de file : calculées par le moteur aux fourches de la file (les barrières OSM sont ignorées, règle du propriétaire) : objets pris dans ED.gates()
  { id: 'barriere', nom: 'barrière de file (moteur)', moteur: 'gates', fenetre: '^Barrière', reglage: [] },
];
