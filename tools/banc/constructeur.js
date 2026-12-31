'use strict';
/* Constructeur de mini-sites synthétiques du banc d'essai (docs/ref/banc.md). Aucune donnée d'un lieu réel : un petit circuit fermé d'environ 180 m
   (gare, lift, descente, zone de freinage), des chemins de file et de sortie, et des options qui ajoutent chacune un objet OSM ou un réglage de SITE.
   Usage : const { construire, ecrire } = require('./constructeur.js'); ecrire(dossier, { inverse: true, passerelle: true }) -> <dossier>/site.js
   (page : banc.html?site=<dossier>/site.js). Repères : x est, z sud, mètres ; le train circule dans le sens des z croissants le long de la gare (x = 0).
   Options (toutes facultatives, fausses par défaut) :
     inverse      coaster inversé (SITE.kind 'inverted' : train suspendu sous la voie)
     bois         montagne russe en bois (SITE.kind 'wood', train de 1,4 m) : gabarit réel, travée 3 m, lit 1,4 m, rails à 1 m
     passerelle   passerelles de service du lift (SITE.catwalks, plancher galvanisé sous la voie d'un coaster inversé) ; un objet {Lift:'both', B1:'left'…} remplace SITE.catwalks.side (côté choisi par zone)
     toit         toit de gare : bâtiment OSM building=roof de l'emprise de la gare, forme et couleur dans ses tags (f.t)
     quai         zone railway=platform le long de la voie (quai lu dans OSM, de 3 m et 4 m de part et d'autre de l'axe)
     quaiCourt    gare taguée station de 4 m, plus courte que le train de 6 m, quai commençant à 1 m de st0 (arrêt au-delà de st1)
     voies        highway=* par type (z 120 à 162, x -40 à -10) : w120 residential, w121 path (width 1,8, surface gravel), w122 cycleway, w123 track, w124 service (width 6, asphalt), w125 tertiary layer 2, w126 type inconnu (proposed), w127 cycleway confondue avec la file (non redessinée), w128 footway (allée d'avant)
     attractions  une attraction=* par type de la table (types-osm.js : w130 à w145, grille de 5 par ligne dès z 180, x -40 à 110), des nœuds carrousel (n140), de type inconnu (n141) et roller_coaster (n142) : aucun dessin ; w145 : inconnu_xyz (emprise à liseré) ; w132 : tour de chute height 40
     allees       deux allées highway=footway, l'une avec width 1 (OSM.widths), l'autre sans
     garageChemin  voie de garage (x 5, z 8 à 24) déclarée aussi comme chemin : OSM.paths.gar1 et SITE.paths (tracé de la voie) ; plus une allée SITE.paths (16 ; -14) -> (5 ; 8) qui touche le bout de la voie (jamais empruntée : propriétaire 04/12)
     largeurs     chemins v2 : file en deux ways w201, w202 sans width ; allées w203 (width 1.5), w204 (est_width 2), w205 (rien) ; path w206, escalier w207 (largeur d'un voisin : 1.2), passerelle w208
     teintes      sols : allées w221 (surface asphalt), w222 (gravel, sans texture du jeu), w223 (sans surface), w225 (surface inconnue), route service w224 (asphalt), escalier w226 (gravel)
     sortieCourte  allée SITE.paths dont un tronçon de 1,4 m aboutit au palier d'un escalier (OSM.stairs, porte de sortie à moins de 4 m : palier à ce bout) ; le court tronçon reste dessiné
     parties      parties de bâtiment building:part (implique `toit`) : sous le toit de gare w1, poteaux ronds de 13 sommets (diamètre 0,6 m, height 5) w141 sans tag (bois ESTIMÉ, x -5,2 z -10), w142 building:material=steel (x 5,2 z -10), w143 colour=white + material=wood (x -5,2 z -2) ; hors bâtiment : w144 rect x 60-66 z 0-4 height 4 min_height 3 layer 1, w147 rect x 70-74 z 0-4 sans tag ; w148 colonne irrégulière (13 sommets à 0,1 m, 1,07 m) x -5,2 z -6 ; w145 qui coïncide avec le bâtiment w146 (x 80-86 z 0-6)
     aires        quatre aires area:highway=* (w80 service asphalt, w81 service gravel, w82 parking sans surface, w83 service sand layer 1 hors de toute voie) une partie de bâtiment building:part (w84, non dessinée) et un tube de jeu playground=tunnel_tube bambou level 3 (w85, x -20 à -14, z 74 à 80), x -40 à -10, z 60 à 70
     autres       objets OSM sans dessin propre (rien d'écarté) : landuse=commercial w86 et leisure=pitch w94 (sols), amenity=cafe w95 (contour), power=minor_line w87 et boundary w88 (lignes), bridge:support=pier w89, place=islet w90, attraction=carousel w91, wall=no w93 (aires), level seul w92 (ligne), x -40 à 0, z 90 à 110
     acces        cinq allées highway=footway de 60 m (x -90 à -30, z 60, 70, 80, 90, 96) : w90 sans tag, w91 access=private, w92 sans tag mais dans une zone landuse=grass access=private (z 76 à 84), w97 access=permissive (z 90), w98 access=no (z 96) ; la promenade (FOOT) prend w90, w97, w98
     sortieFourche  chemins OSM prolongeant la sortie (fin du trajet en (16 ; -14)) : w93 vers (34 ; -22), w94 vers (30 ; -2), w95 access=private vers (30 ; -30) (jamais suivi) ; sans cette option rien ne prolonge la sortie
     sortieZone   la sortie (fin du trajet en (16 ; -14)) finit au bord d'une zone piétonne highway=pedestrian (x 10 à 30, z -30 à -14) trouée par un bâtiment (x 18-24, z -22 à -17) et coupée par une route highway=service (z -26) ;
                  chemins w97 touchant son bord est vers (44 ; -22) et w98 touchant son bord sud vers (20 ; -40) (derrière la route : inaccessible)
     barriereFile barrière OSM barrier=fence (w160, material wood ou la valeur donnée) à 1 m de l'axe de la file, de (-19 ; 9) à (-13 ; 9) : elle remplace le garde-corps du moteur là où elle passe (osmFile)
     fileCroise   file en équerres qui franchit la voie de la gare (axe x = 0, sans niveau) à z = 14 : (16 ; 21) -> (16 ; 14) -> (-9 ; 14) -> (-9 ; 9) -> (-6 ; 6) ; son tronçon z = 14 est le way w162, layer = valeur de l'option (0 ou 1) ; une allée w163 sans niveau (x = 8, z 8 à 20) le croise sans nœud commun
     fileAuBord   la file finit en (-1,1 ; 0), entre la voie et les portillons (nœud entrance d'OSM au bord du quai)
     fileLacet    file de 1 m de large en lacet : deux allées parallèles, écart des axes = la valeur (m)
     fileEtages   file sur deux étages superposés : w190 (niveau 0), escalier w191 sans layer, w192 (niveau 1) qui repasse au-dessus de w190
     paliers      allée w180, escalier w181 (width 1,4), paliers de niveau 1 w182 (sans width ; un nombre > 1 : sa width) et w183 (width 1), et le même tracé en allée de SITE.paths
     fileEtage    chemin highway=footway w162 layer 1 (surface asphalt, width 1) sur l'axe de la file ((-20 ; 8) -> (-12 ; 8)), compose la file (OSM.src.paths.queue) et OSM.attrs rôle queue ; 'sansAttr' : même chemin absent de OSM.attrs ; 'horsFile' : loin de la file ((-20 ; 40) -> (-12 ; 40)), hors de sa topologie
     fileBoucle   deuxième chemin de file (-20 ; 8) -> (-20 ; 0) -> (-12 ; 0) -> (-12 ; 8) : une fourche, boucle de 24 m et raccourci de 8 m
     accesPoint   accès réduit à l'entrée de la file (attraction créée par l'éditeur), sur une zone piétonne highway=pedestrian (z > 21)
     escaliers    escaliers OSM.stairs : w170 sur la file ((-18 ; 8) -> (-14 ; 8), surface wood, layer 1), w171 sans tag (x -40 à -30, z 50) croisé au sol par l'allée w172 layer 1, w173 (x 3 à 7, z 14) sous l'allée w174 layer 2 qui franchit la voie, w175 souterrain (couvert, layer -1, surface wood)
     allecFile    allée highway=footway w161 de (-16 ; 20) jusqu'à l'axe de la file en (-16 ; 8) (nœud commun, comme dans OSM) : raccord sans coupure (sable sur la bordure de la file)
     sansVue      SITE.view absent : cadrage et limites calculés par le moteur (emprise de l'attraction)
     tranchee     tranchée man_made=excavation (level -2, béton) et voie en niveau -1 (OSM.levels)
     salle        salle de contrôle (building=yes w81 + OSM.ctl) chevauchée par un grand bâtiment à toit à pans (w80, listé après) ; 'sansCtl' = sans OSM.ctl
     toits        un bâtiment OSM par valeur de roof:shape (id w10…, rangée au sud du circuit : 13 formes, quadruple_saltbox et valeur inconnue = plat) et quelques combinaisons de tags (orientation, direction, matériau, couleur)
     plateforme   deux man_made=platform metal : w50 level 0 sans voie dessous (x 30-36, z 20-26), w51 level 1 sous le lift de niveau 2 (x 12-20, z 30-34) ; OSM.levels comme structureNiveaux
     structureBois  une structure man_made=structure en bois, level 0 (id w40)
     niveauCircuit n  tout le circuit au niveau OSM n (OSM.levels)
     niveauxVoie  [[s0, s1, n]…] OSM.levels tel quel
     ajout        {stairs, feats} objets ajoutés tels quels à OSM.stairs et OSM.feats (sortie de l'import d'un OSM fabriqué par le test)
     rochers      quatre rochers : r62 sur la file, r63 traversé par un chemin couvert w166 (aucun sommet dedans), r64 où un chemin couvert w167 s'arrête au bord, r65 sans rien dessous
     rocherFile   rocher r62 au-dessus de la file (x -22..-10, z 4..12) et rocher isolé r63 (x -60..-48, z 60..70)
     rocherTunnel  un rocher natural=rock qui couvre tout le mini-site (test : un tunnel dessous ne dessine rien : ni galerie, ni portails)
     solBat       sol des chemins dans un bâtiment (04/12) : herbe landuse=grass x -70..-20, z 95..130 ; bâtiment w110 (x -60..-48, z 100..110, effaçable : SITE.fade) qui abrite un escalier building_passage w111 (cv, level 1, surface asphalt, width 1) et un chemin w112 (width 2, paving_stones) ; bâtiment w113 (x -60..-48, z 115..125, non effaçable ailleurs) sans chemin ; chemin w114 et escalier w115 hors bâtiment (x -40..-30)
     batTunnel    un bâtiment building=yes qui couvre tout le mini-site (test : une galerie dessous n'est pas dessinée)
     trace        tracé de SITE.paths à la place des autres (ex. sortie faite de plusieurs ways d'objets)
     objets       objets OSM.feats ajoutés tels quels (polygones, chemins)
     tunnelVoie   [[s0, s1]] : OSM.tunnels (tunnel de voie sans galerie) recoupé par les polygones de tunnelPoly
     tunnelAttrs  OSM.attrs (liste) : ways de voie en tunnel [{role:'tunnel', id, v, t:{material}, s:[s0, s1]}] (matière des tunnels de voie, #74)
     tunnelPoly   liste de tags (objets) : un polygone man_made=tunnel de 4 m sur le lift par élément, tags fusionnés (layer, material, tunnel:material), sans tunnel de voie (ids w20…)
     structure    structure man_made=structure (acier, niveaux -1 et 1) sous le rail mobile
     structureGarage  n  une structure acier de niveau n (id w34, x 3-8, z 10-16) sur la voie de garage (x 5, z 8-24)
  yardLv       n  OSM.yardLv = n : niveau OSM des voies hors circuit (garage, rails mobiles)
  structureNiveaux  trois structures acier level=1 : s1 sous le lift dont le tronçon est de niveau 2 (ids w31), s2 sans voie dessous (w32), s3 sous le retour de niveau 1 (w33) ; OSM.levels les deux tronçons
     rangs        ordre vertical commun (layer / level) : lift B de niveau 1 (haut), retour D de niveau 2 (bas) ; allée w70 layer 2 en travers du lift ; canal w71 layer 1 croisé par
                  une allée w72 layer 2 et une allée w73 sans niveau (loin de la voie) ; voies voisines OSM.others : une layer 1 en travers du lift, une sans niveau en travers du retour (OSM.othersLv [1, null])
     matieres     [tags…] un bâtiment w900… par objet de tags roof:* (matières vues du ciel, textures.js)
     eauArbres    un plan d'eau et trois arbres isolés au sud du circuit
     fontaines    fontaines amenity=fountain au sud du circuit : nœuds dans un plan d'eau (n970), sur sa rive (n971), isolé (n972), contre un bâtiment (n973), diameter 6 et height 5 (n974), layer 2 (n975), splash_pad (n976),
                  drinking (n977) ; contour w970 (material, îlot vide) ; contour w971 et son nœud n978 ; zone piétonne w973 avec un bassin (w974) entre deux allées ; bois w975 autour d'un contour (w976)
     haies        une haie droite est-ouest, une haie en L une haie fermée et un massif (area=yes) au sud du circuit
     cheminZone   deux zones piétonnes qui se chevauchent, traversées par une allée et une voie de service
     faitages     toits à faîtages d'OSM (roof:ridge=yes) : en travers, en L, en T, croupe, en Y sans roof:shape, plat
     toitsRang    [a, b] petit toit bleu w181 (layer a, premier de la liste) dans l'emprise d'un grand toit rouge w182 (layer b)
     abri         {tags} abri amenity=shelter w190 au-dessus de la file (x -22..-10, z 4..12) avec ces tags, w191 collé à la gare (sans tag, x -6..6, z 3..7), w192 ligne ouverte amenity=shelter (z 60)
     escalierQuai n  escalier de sortie w197 (4 m) d'une porte, posé sur le quai de débarquement ; layer n, null : sans layer
     abriSousVoie n  abri w195 (x 12-20, z 30-34) sous le lift, au-dessus d'un chemin couvert w196 ; layer n, null : sans layer
     abriBati     avec abri : w190 et w191 sont des building=yes
     abriVoisin   avec abri : auvent w193 (x -16..-4, z 4..12) qui recouvre la moitié est de w190
     rangsSansTags  même géométrie que rangs, sans aucun niveau (ni OSM.levels, ni layer, ni OSM.othersLv) : rendu d'avant
     solTous      sol de TOUT bâtiment (04/12) : herbe landuse=grass x -70..-20, z 200..260 et sous la gare (x -9..9, z -21..7) ; w150 building=yes (x -60..-48, z 205..213, effaçable SITE.fade) ; w151 building=yes min_height 5, height 8, level 2, gabled (x -44..-32, même z, effaçable) ; w152 building=roof (x -60..-48, z 220..228) au-dessus du chemin w154 ; w153 building=roof seul (x -44..-32, même z) ; w155 building=yes (x -60..-48, z 232..248, non effaçable) qui couvre un chemin couvert w156 (cv, building_passage) ; w157 building=yes sur l'emprise de la gare, min_height 5, level 2 (effaçable : SITE.fade de la gare)
     batBois      bâtiment en bois plat (05/12, Goudurix w1585388393) : herbe landuse=grass x -70..-20, z 140..170 ; w120 (x -60..-48, z 145..153) {building=yes, level=1, roof:shape=flat, roof:material=wood, roof:colour=white;red}, effaçable (SITE.fade) ; w121 identique à côté (x -44..-32), non effaçable
     remise       trois bâtiments OSM building=yes : w40 sur la voie de garage (x 2-9, z 12-22), w41 sans aucune voie (loin au nord-ouest, x -38 à -30), w42 sur une voie décorative OSM.deco immobile (x -30 à -18) ; w43 : voie décorative hors de tout bâtiment
     railMobile   rail mobile du circuit SANS voie de garage (osmrides#74) : repères tr0 → tr1 (tronçon moving de 8 m sur la descente C ; railMobile:'avant' : entre la gare et le lift, sur A), SITE.yard = {at:'station', device:'switch', lanes:[]} ; positions : option yard ({rails})
     impasses     circuit à rebroussement : après la descente, impasse A (x 40, butoir z -60), retour à l'envers par z -30 (zone d'attente B2), impasse B (x 10, butoir z -60), puis marche avant vers la zone finale et la gare ;
                  zones B1 (impasse A), B2, B3 (impasse B) ; second lift sur C (repères l2a, l2b, de 8 à 12 m)
     movs         rails moving d'OSM (OSM.movs, engine/voies/rails-mobiles.js) : liste de [x0, z0, x1, z1] (bouts du way, sur l'axe du circuit), ids w9001, w9002… ; abscisses estimées 0 (le moteur projette)
     (garage)     toujours déclaré (le moteur exige SITE.yard) : aiguillage coulissant et une voie
     railsS       aiguillage à deux groupes de rails (yard.rails, osmrides#72) : tronçon droit du circuit seul (en ligne / retiré) et tronçon en S seul (retiré, attente, voie 1)
     pont         pont transbordeur à la place de l'aiguillage : rail mobile sur la zone finale (SITE.yard device 'traverser', deux voies) ; pont:'deux' = deux rails (rail du circuit + rail du chariot)
     yard         objet fusionné dans SITE.yard (retract, rails…) ; passerellesRails : SITE.yard.catwalks = {circuit|garage: 'left'|'right'|'both'} (passerelle de service solidaire d'un rail mobile)
     freins       une zone de freinage de bloc en parcours (B1, repères bz1/blk1 sur le retour) en plus de la zone finale brk/fin
     montee       la zone de bloc B1 est en montée (bosse de 3 m : ralentissement libre du train sous les mâchoires) ; implique freins
     decors       décors images GAME.decors (SVG en data: : ellipse opaque dans un cadre transparent, 10 x 5 m) : d1 au sol loin de la voie (haut 0), d2 sur le lift
                  (haut 6, rang 0, tourné de 30°), d3 sur le lift (haut 1, rang 1)
     decorsBat    (avec decors implicite) décors images posés sur cinq bâtiments building=yes de 2 m (x 10 m d'écart, z -70) : e1 rang 1 (au-dessus), e2 haut 5 (au-dessus à rang égal), e3 haut 0 (dessous), e4 haut 2 (égal : dessous, ordre d'avant), e5 rang 1 sur un bâtiment layer 2 (dessous)
     wagons       nombre de wagons par train (défaut 4), trains : nombre de trains (défaut 2)
     ecartement   écartement des rails (m), SITE.track.gauge ; ecartementOsm : le même, lu dans OSM (OSM.gauge)
     wagon        objet fusionné dans SITE.car (ex. {seats: 4, rows: 2}) ; sorte : SITE.kind imposé (ex. 'bob') ; lift : SITE.lift ({type: 'chain'|'tyre', v})
     jeu          objet écrit en `const GAME` dans site.js (données de l'éditeur : GAME.site.trains…), absent = aucun GAME ; fusionné avec decors
     lieu         objet écrit en `const LIEU` dans site.js (réglages du lieu, comme lieu.js : objectifs, postes, origines ; SITE.id = 'banc'), absent = aucun LIEU */
const R = 6, PAS = 2;
const arrondi = v => Math.round(v * 100) / 100;

// Circuit : A (gare, vers le sud) -> B (lift, vers l'est) -> C (descente, vers le nord) -> D (zone de freinage, vers l'ouest) -> A. Coins arrondis de rayon R.
// circuit à deux impasses (option impasses) : trajet déplié, chaque impasse écrite à l'aller puis au retour (docs/ref/voie.md « Circuit à rebroussement »)
function circuitImpasses() {
  const P = []; const pt = (x, z, h, ...r) => P.push([arrondi(x), arrondi(h), arrondi(z), 0].concat(r));
  const ligne = (x0, z0, x1, z1, h0, h1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2)); for (let i = 0; i < n; i++) pt(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, h0 + (h1 - h0) * i / n); };
  const arc = (cx, cz, r, a0, a1, h) => { const n = Math.max(3, Math.round(Math.abs(a1 - a0) * r / 2)); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; pt(cx + r * Math.cos(a), cz + r * Math.sin(a), h); } };
  const rep = n => { P.nom = P.nom || []; P.nom.push([P.length, n]); }, Q = Math.PI / 2;
  ligne(0, -14, 0, 0, 4, 4); P[0].push('st0'); rep('st1'); ligne(0, 0, 0, 22, 4, 4); arc(10, 22, 10, Math.PI, Q, 4); rep('lift0'); ligne(10, 32, 30, 32, 4, 12); rep('lift1'); arc(30, 22, 10, Q, 0, 12);
  ligne(40, 22, 40, 10, 12, 8); rep('l2a'); ligne(40, 10, 40, 0, 8, 12); rep('l2b'); ligne(40, 0, 40, -30, 12, 4); ligne(40, -30, 40, -40, 4, 4);
  const impasse = (k, x, bz) => { rep('rsa' + k); ligne(x, -40, x, bz, 4, 4); rep('bz' + (2 * k - 1)); ligne(x, bz, x, -60, 4, 4); rep('reb' + k); rep('blk' + (2 * k - 1)); ligne(x, -60, x, -40, 4, 4); rep('rsr' + k); };
  impasse(1, 40, -46); arc(30, -40, 10, 0, Q, 4); rep('bz2'); ligne(30, -30, 21, -30, 4, 4); rep('blk2'); ligne(21, -30, 20, -30, 4, 4); arc(20, -40, 10, Q, Math.PI, 4);
  impasse(2, 10, -46); for (let i = 0; i < 9; i++) { const t = i / 9, u = 1 - t; pt(10 * (u * u * u + 3 * u * u * t), -40 * u * u * u - 36 * 3 * u * u * t - 34 * 3 * u * t * t - 30 * t * t * t, 4); }
  ligne(0, -30, 0, -29, 4, 4); rep('brk'); ligne(0, -29, 0, -17, 4, 4); rep('fin'); ligne(0, -17, 0, -14, 4, 4);
  for (const [i, n] of P.nom) P[i].push(n); delete P.nom; return P;
}
function circuit(o) {
  if (o.impasses) return circuitImpasses();
  const pts = []; // [x, h, z, dévers, repère…]
  const droit = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / PAS)); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, 0]); };
  const arc = (cx, cz, a0, a1) => { const n = Math.max(3, Math.round(Math.abs(a1 - a0) * R / PAS)); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + R * Math.cos(a), 0, cz + R * Math.sin(a), 0]); } };
  const X0 = 0, X1 = 40, Z0 = -36, Z1 = 32; // rectangle de la voie (axes des quatre côtés)
  droit(X0, Z0 + R, X0, Z1 - R);                       // A : gare vers le sud
  arc(X0 + R, Z1 - R, Math.PI, Math.PI / 2);           // coin sud-ouest (vers l'est)
  droit(X0 + R, Z1, X1 - R, Z1);                       // B : lift vers l'est
  arc(X1 - R, Z1 - R, Math.PI / 2, 0);                 // coin sud-est (vers le nord)
  droit(X1, Z1 - R, X1, Z0 + R);                       // C : descente vers le nord
  arc(X1 - R, Z0 + R, 0, -Math.PI / 2);                // coin nord-est (vers l'ouest)
  droit(X1 - R, Z0, X0 + R, Z0);                       // D : zone de freinage vers l'ouest
  arc(X0 + R, Z0 + R, -Math.PI / 2, -Math.PI);         // coin nord-ouest (vers le sud)
  const at = (x, z) => { let b = 0, d = 1e9; pts.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[2] - z); if (e < d) { d = e; b = i; } }); return b; };
  // hauteurs (ESTIMÉES) : gare et retour à 4 m, lift de 4 à 12 m sur B, descente de 12 à 4 m le long de C
  const iL0 = at(X0 + R, Z1), iL1 = at(X1 - R, Z1), iC1 = at(X1, Z0 + R);
  pts.forEach((p, i) => { p[1] = i <= iL0 ? 4 : i <= iL1 ? 4 + 8 * (i - iL0) / (iL1 - iL0) : i <= iC1 ? (o.plateau ? ((i - iL1) / (iC1 - iL1) < .4 ? 12 - 2 * (i - iL1) / (iC1 - iL1) / .4 : 10 - 10 * ((i - iL1) / (iC1 - iL1) - .4) / .6) : 12 - 8 * (i - iL1) / (iC1 - iL1)) : 4; }); // plateau : pente douce (2 m sur les 40 % premiers) puis chute de 10 m
  const rep = (i, n) => pts[i].push(n);
  const ST = o.quaiCourt ? [-10, -6] : [-14, 0]; // gare taguée station : 14 m, ou 4 m (plus courte que le train de 6 m) avec quaiCourt
  rep(at(X0, ST[0]), 'st0'); rep(at(X0, ST[1]), 'st1'); rep(iL0, 'lift0'); rep(iL1, 'lift1');
  // zone de freinage de bloc (option freins) : bz1 -> blk1 sur D, en montée si `montee` (bosse de 3 m sous la zone) ; zone finale brk -> fin avant la gare
  if (o.freins || o.montee) { rep(at(X1 - 7, Z0), 'bz1'); rep(at(X1 - 13, Z0), 'blk1'); }
  if (o.montee) pts.forEach(p => { if (Math.abs(p[2] - Z0) < .01 && p[0] > X1 - 22 && p[0] < X1 - 4) p[1] = 4 + 3 * Math.sin(Math.PI * (X1 - 4 - p[0]) / 18) * (p[0] > X1 - 13 ? 1 : 1); });
  rep(at(X0 + 22, Z0), 'brk'); rep(at(X0 + 12, Z0), 'fin');
  if (o.railMobile === 'avant') { rep(at(X0, 6), 'tr0'); rep(at(X0, 14), 'tr1'); } // moving entre la gare et le lift (8 m sur A, Vol d'Icare, propriétaire 15/12)
  else if (o.railMobile) { rep(at(X1, 10), 'tr0'); rep(at(X1, 2), 'tr1'); } // tronçon roller_coaster:track=moving du circuit (8 m sur la descente C)
  pts.forEach(p => { p[0] = arrondi(p[0]); p[1] = arrondi(p[1]); p[2] = arrondi(p[2]); });
  return pts;
}

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];

function construire(opt) {
  const o = Object.assign({ wagons: 4, trains: 2 }, opt);
  const cps = circuit(o);
  const OSM = { cps, doors: [[-8, 6, 'main', null, 'n1', 3], [4, -8, 'exit', null, 'n2', 3]], barriers: [], tunnels: [], feats: [], others: [], trees: [], pois: [], deco: [], attrs: {} };
  const queue = o.fileCroise != null ? [[16, 21], [16, 14], [-9, 14], [-9, 9], [-6, 6]] : [[-26, 22], [-24, 14], [-20, 8], [-12, 8], [-6, 6]], sortie = [[4, -8], [10, -12], [16, -14]], prom = [[-30, 26], [-26, 22]];
  if (o.fileAuBord) { queue.push([-6, 0], [-1.1, 0]); OSM.doors[0] = [-1.1, 0, 'main', null, 'n1', 3]; } // la file finit au bord du quai, devant la ligne des portillons
  if (o.fileEtages) { queue.length = 0; queue.push([-30, 8], [-12, 8], [-12, 12], [-26, 12], [-26, 8.1], [-13, 8.1], [-6, 6]);
    const w = (id, k, p, lv) => ({ id, v: 1, k: 'highway=' + k, c: 0, p, lv, t: { highway: k, layer: String(lv), width: '1' } });
    OSM.feats.push(w('w190', 'footway', [[-30, 8], [-12, 8]], 0), w('w192', 'footway', [[-12, 12], [-26, 12], [-26, 8.1], [-13, 8.1], [-6, 6]], 1));
    OSM.stairs = [{ p: [[-12, 8], [-12, 12]], up: 1, w: 1, id: 'w191', v: 1, t: {} }]; OSM.src = { paths: { queue: [['w190', 1], ['w191', 1], ['w192', 1]] } }; }
  if (o.fileLacet) { queue.length = 0; queue.push([-30, 20], [-14, 20], [-14, 20 - o.fileLacet], [-26, 20 - o.fileLacet], [-26, 8], [-6, 6]); OSM.widths = [[1, queue.map(q => q.slice()), 'w188']]; }
  OSM.paths = { queue, prom, xout: sortie };
  if (o.garageChemin) OSM.paths.gar1 = [[5, 8], [5, 16], [5, 24]];
  // bâtiment de gare : polygone de la gare (SITE.stationPoly), lu aussi comme bâtiment OSM quand `toit` est demandé
  const gare = rect(-6, -18, 6, 4);
  OSM.polys = { station: gare };
  if (o.toit || o.parties) OSM.feats.push({ k: 'building=roof', n: null, c: 1, p: gare.map(q => q.slice()), id: 'w1', v: 1, t: { building: 'roof', height: '6', 'roof:shape': 'gabled', 'roof:orientation': 'along', 'roof:height': '2', 'roof:colour': '#b8a98c' } });
  if (o.quai) OSM.feats.push({ k: 'railway=platform', n: null, c: 1, p: rect(-4, o.quaiCourt ? -9 : -16, 3, 2), id: 'w2', v: 1, t: { railway: 'platform', level: '1' } });
  if (o.tranchee) { OSM.feats.push({ k: 'man_made=excavation', n: null, c: 1, p: rect(18, 24, 30, 32), id: 'w3', v: 1, t: { man_made: 'excavation', level: '-2', material: 'concrete' } }); OSM.levels = [[120, 150, -1]]; }
  if (o.structure) for (const [i, lv] of [-1, 1].entries()) OSM.feats.push({ k: 'man_made=structure', n: null, c: 1, p: rect(-3 + i * 6, 12 + i * 6, 3 + i * 6, 18 + i * 6), id: 'w' + (4 + i), v: 1, t: { man_made: 'structure', material: 'steel', level: String(lv) } });
  if (o.ecartementOsm) OSM.gauge = o.ecartementOsm;
  if (o.escalierQuai !== undefined) { const t = { highway: 'steps' }; if (o.escalierQuai != null) t.layer = String(o.escalierQuai); OSM.doors.push([2.2, -5, 'exit', null, 'n197', 1]);
    OSM.stairs = (OSM.stairs || []).concat([{ p: [[2.2, -5], [2.2, -1]], up: 1, id: 'w197', v: 1, t }]); }
  if (o.abriSousVoie !== undefined) { const t = { building: 'yes', amenity: 'shelter' }; if (o.abriSousVoie != null) t.layer = String(o.abriSousVoie); OSM.feats.push({ k: 'building=yes', n: null, c: 1, p: rect(12, 30, 20, 34), id: 'w195', v: 1, t },
    { k: 'highway=footway', n: null, c: 0, cv: 1, p: [[13, 32], [19, 32]], id: 'w196', v: 1, t: { highway: 'footway', tunnel: 'yes' } }); }
  if (o.structureNiveaux) { [[12, 30, 20, 34], [10, 0, 18, 6], [12, -39, 20, -33]].forEach((r, i) => OSM.feats.push({ k: 'man_made=structure', n: null, c: 1, p: rect(...r), id: 'w' + (31 + i), v: 1, t: { man_made: 'structure', material: 'steel', level: '1' } })); OSM.levels = [[66, 92, 2], [178, 195, 1]]; } // lift s ~66-93 (x 6-34), retour sur D s ~175-196
  if (o.paliers) { // allée au sol, escalier, palier de niveau 1 sans width, puis palier avec width : le même tracé est aussi une allée de SITE.paths
    OSM.feats.push({ id: 'w180', v: 1, k: 'highway=footway', c: 0, p: [[-30, 40], [-24, 40]], t: { highway: 'footway' } },
      { id: 'w182', v: 1, k: 'highway=footway', c: 0, p: [[-20, 40], [-14, 40]], lv: 1, t: Object.assign({ highway: 'footway', surface: 'concrete', layer: '1' }, o.paliers > 1 ? { width: String(o.paliers) } : {}) },
      { id: 'w183', v: 1, k: 'highway=footway', c: 0, p: [[-14, 40], [-14, 46]], lv: 1, t: { highway: 'footway', surface: 'concrete', layer: '1', width: '1' } });
    OSM.stairs = [{ p: [[-24, 40], [-20, 40]], up: 1, w: 1.4, id: 'w181', v: 1, t: { layer: '1' } }]; }
  if (o.sortieCourte) { OSM.stairs = [{ p: [[7.9, -8], [8.3, -1]], up: 0, id: 'w80', v: 1 }]; }
  if (o.parties) { const rond = (id, cx, cz, t) => { const P = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * 2 * (i % 12) / 12; P.push([arrondi(cx + .3 * Math.cos(a)), arrondi(cz + .3 * Math.sin(a))]); } OSM.feats.push({ k: 'building:part=yes', n: null, c: 1, p: P, id, v: 1, t: Object.assign({ 'building:part': 'yes', height: '5' }, t) }); };
    rond('w141', -5.2, -10, {}); rond('w142', 5.2, -10, { 'building:material': 'steel' }); rond('w143', -5.2, -2, { colour: 'white', material: 'wood' });
    { const P = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * 2 * (i % 13) / 13; P.push([Math.round((-5.2 + .535 * Math.cos(a)) * 10) / 10, Math.round((-6 + .535 * Math.sin(a)) * 10) / 10]); } P[13 - 0] = P[0]; OSM.feats.push({ k: 'building:part=yes', n: null, c: 1, p: P, id: 'w148', v: 1, t: { 'building:part': 'yes', height: '5' } }); } // colonne de 1,07 m, 13 sommets arrondis à 0,1 m (cas de Zeus : polygone bosselé)
    OSM.feats.push({ k: 'building:part=yes', n: null, c: 1, p: rect(60, 0, 66, 4), id: 'w144', v: 1, t: { 'building:part': 'yes', height: '4', min_height: '3', layer: '1' } },
      { k: 'building:part=yes', n: null, c: 1, p: rect(70, 0, 74, 4), id: 'w147', v: 1, t: { 'building:part': 'yes' } },
      { k: 'building:part=yes', n: null, c: 1, p: rect(80, 0, 86, 6), id: 'w145', v: 1, t: { 'building:part': 'yes', height: '6' } },
      { k: 'building=yes', n: null, c: 1, p: rect(80, 0, 86, 6), id: 'w146', v: 1, t: { building: 'yes', height: '6' } }); }
  if (o.aires) { [['w80', 'service', 'asphalt', 0], ['w81', 'service', 'gravel', 8], ['w82', 'parking', null, 16], ['w83', 'service', 'sand', 24, '1']].forEach(([id, v, sf, dx, ly]) => OSM.feats.push({ k: 'area:highway=' + v, n: null, c: 1, p: rect(-40 + dx, 60, -34 + dx, 70), id, v: 1, t: Object.assign({ 'area:highway': v }, sf ? { surface: sf } : {}, ly ? { layer: ly } : {}) }));
    OSM.feats.push({ k: 'playground=tunnel_tube', n: null, c: 1, p: rect(-20, 74, -14, 80), id: 'w85', v: 1, t: { playground: 'tunnel_tube', area: 'yes', material: 'bamboo', level: '3' } });
    OSM.feats.push({ k: 'building:part=yes', n: null, c: 1, p: rect(-40, 74, -34, 80), id: 'w84', v: 1, t: { 'building:part': 'yes', height: '6' } }); }
  if (o.autres) { const Z = 90, poly = (id, k, t, x) => OSM.feats.push({ k, n: null, c: 1, p: rect(x, Z, x + 5, Z + 6), id, v: 1, t }), ligne = (id, k, t, x) => OSM.feats.push({ k, n: null, c: 0, p: [[x, Z], [x + 5, Z + 6], [x + 9, Z + 6]], id, v: 1, t });
    poly('w86', 'landuse=commercial', { landuse: 'commercial' }, -40); poly('w94', 'leisure=pitch', { leisure: 'pitch' }, -34); poly('w95', 'amenity=cafe', { amenity: 'cafe' }, -28);
    ligne('w87', 'power=minor_line', { power: 'minor_line' }, -22); ligne('w88', 'boundary=administrative', { boundary: 'administrative' }, -16); poly('w89', 'bridge:support=pier', { 'bridge:support': 'pier' }, -10);
    poly('w90', 'place=islet', { place: 'islet' }, -4); poly('w91', 'attraction=carousel', { attraction: 'carousel' }, 2); ligne('w92', 'level=2', { level: '2' }, 8); poly('w93', 'wall=no', { wall: 'no' }, 14); }
  if (o.barriereFile) OSM.feats.push({ k: 'barrier=fence', n: null, c: 0, p: [[-19, 9], [-16, 9], [-13, 9]], id: 'w160', v: 1, t: { barrier: 'fence', material: o.barriereFile === true ? 'wood' : o.barriereFile } }); // barrière OSM le long de la file (1 m de l'axe, tronçon (-20 ; 8) -> (-12 ; 8))
  if (o.fileCroise != null) { OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: [[16, 14], [-9, 14]], id: 'w162', v: 1, t: { highway: 'footway', layer: String(o.fileCroise), surface: 'asphalt' } }, { k: 'highway=footway', n: null, c: 0, p: [[8, 8], [8, 20]], id: 'w163', v: 1, t: { highway: 'footway', width: '2' } }); // file au-dessus de la voie (Vol d'Icare)
    OSM.src = { paths: { queue: [['a', 1], ['w162', 1], ['b', 2]] } }; }
  if (o.fileEtage) { const P = o.fileEtage === 'horsFile' ? [[-20, 40], [-12, 40]] : [[-20, 8], [-12, 8]], t = { highway: 'footway', layer: '1', surface: 'asphalt', width: '1' }; OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: P, id: 'w162', v: 1, t }); // chemin au-dessus du sol (Vol d'Icare)
    if (o.fileEtage !== 'horsFile') OSM.src = { paths: { queue: [['w162', 1]] } }; // topologie de l'import : w162 compose le tracé de la file (OSM.paths.queue)
    if (o.fileEtage === true) OSM.attrs = [{ role: 'queue', id: 'w162', v: 1, p: P, t }]; } // true : aussi dans OSM.attrs (traçabilité) ; 'sansAttr' : absent de OSM.attrs (réimport sélectif) ; 'horsFile' : loin de la file, hors de sa topologie
  if (o.accesPoint) OSM.feats.push({ k: 'highway=pedestrian', n: null, c: 1, p: rect(-50, 21, -10, 60), id: 'w97z', v: 1, t: { highway: 'pedestrian', area: 'yes' } });
  if (o.escaliers) { const A = (id, p, t) => OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p, id, v: 1, t: Object.assign({ highway: 'footway' }, t) });
    OSM.stairs = [{ p: [[-18, 8], [-14, 8]], up: 1, w: 1, id: 'w170', v: 3, t: { surface: 'wood', layer: '1' } }, { p: [[-40, 50], [-30, 50]], up: 0, w: 1, id: 'w171', v: 1 }, { p: [[3, 14], [7, 14]], up: 0, w: 1, id: 'w173', v: 1 }, { p: [[-40, 60], [-30, 60]], up: 1, cv: 1, lv: -1, w: 1, id: 'w175', v: 1, t: { surface: 'wood', layer: '-1' } }];
    OSM.feats.push({ k: 'highway=steps', n: null, c: 0, cv: 1, p: [[-40, 60], [-30, 60]], id: 'w175', v: 1, t: { highway: 'steps', layer: '-1', surface: 'wood' } });
    A('w172', [[-35, 44], [-35, 56]], { width: '2', layer: '1' }); A('w174', [[-9, 14], [9, 14]], { width: '2', layer: '2' }); }
  if (o.ajout) { OSM.stairs = (OSM.stairs || []).concat(o.ajout.stairs || []); OSM.feats.push(...(o.ajout.feats || [])); if (o.ajout.impWidths) OSM.impWidths = o.ajout.impWidths; }
  if (o.allecFile) OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: [[-16, 20], [-16, 14], [-16, 8]], id: 'w161', v: 1, t: { highway: 'footway' } }); // allée qui rejoint la file
  if (o.garageChemin) OSM.feats.push({ k: 'highway=service', n: null, c: 0, p: [[5, 8], [5, 16], [5, 24]], id: 'w130', v: 1, t: { highway: 'service' } }); // route OSM posée sur la voie de garage : jamais dessinée (ni route, ni allée)
  if (o.voies) { const V = (id, hw, P, t) => OSM.feats.push({ k: 'highway=' + hw, n: null, c: 0, p: P, id, v: 1, t: Object.assign({ highway: hw }, t) }), ln = z => [[-40, z], [-10, z]];
    V('w120', 'residential', ln(120)); V('w121', 'path', ln(126), { width: '1.8', surface: 'gravel' }); V('w122', 'cycleway', ln(132)); V('w123', 'track', ln(138));
    V('w124', 'service', ln(144), { width: '6', surface: 'asphalt' }); V('w125', 'tertiary', ln(150), { layer: '2' }); V('w126', 'proposed', ln(156));
    V('w127', 'cycleway', queue.map(q => [q[0] + .3, q[1]]), {}); // se confond avec la file : non redessinée
    V('w128', 'footway', ln(162)); } // allée : dessinée par le moteur comme avant (LY.foot), jamais dans LY.road
  if (o.attractions) { const TY = ['carousel', 'big_wheel', 'drop_tower', 'swing_ship', 'bumper_car', 'bumper_boats', 'water_slide', 'log_flume', 'dark_ride', 'maze', 'kiddie_ride', 'animal', 'amusement_ride', 'roller_coaster', 'pirate_ship', 'inconnu_xyz'];
    TY.forEach((ty, i) => { const x = -40 + (i % 5) * 30, z = 180 + Math.floor(i / 5) * 28, wide = ['swing_ship', 'water_slide', 'log_flume', 'dark_ride', 'roller_coaster', 'bumper_car'].includes(ty);
      OSM.feats.push({ k: 'attraction=' + ty, n: i === 0 ? 'Carrousel' : null, c: 1, p: rect(x, z, x + (wide ? 26 : 16), z + (wide ? 16 : 16)), id: 'w' + (130 + i), v: 1, t: Object.assign({ attraction: ty }, ty === 'drop_tower' ? { height: '40' } : {}) }); });
    OSM.feats.push({ k: 'attraction=carousel', n: null, c: 0, p: [[100, 190]], id: 'n140', v: 1, t: { attraction: 'carousel' } }, { k: 'attraction=truc_inconnu', n: null, c: 0, p: [[100, 210]], id: 'n141', v: 1, t: { attraction: 'truc_inconnu' } }, { k: 'attraction=roller_coaster', n: null, c: 0, p: [[100, 230]], id: 'n142', v: 1, t: { attraction: 'roller_coaster' } }); }
  if (o.alleeSortie) OSM.feats.push({ k: 'highway=footway', n: null, c: 0, id: 'w98', v: 1, p: [...sortie, [80, -14]] }); // allée publique dessinée d'un seul trait avec la sortie
  if (o.allees) { const A = [[-40, 40], [-20, 40]], B = [[-40, 46], [-20, 46]]; // deux allées OSM : A avec width 1 (OSM.widths), B sans
    for (const [i, P] of [A, B].entries()) OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: P, id: 'w' + (60 + i), v: 1, t: { highway: 'footway' } });
    OSM.widths = [[1, A, 'w60']]; } // format de l'import : [width, tracé, identifiant]
  if (o.largeurs) { const A = (id, hw, p, x) => OSM.feats.push(Object.assign({ k: 'highway=' + hw, n: null, c: 0, p, id, v: 2, t: { highway: hw } }, x));
    A('w201', 'footway', [[-26, 22], [-24, 14], [-20, 8]]); A('w202', 'footway', [[-20, 8], [-12, 8], [-6, 6]]); OSM.src = { paths: { queue: [['w201', 2], ['w202', 2]] } };
    A('w203', 'footway', [[-40, 40], [-20, 40]]); A('w204', 'footway', [[-40, 46], [-20, 46]]); A('w205', 'footway', [[-40, 52], [-20, 52]]); A('w206', 'path', [[-40, 58], [-20, 58]]); A('w208', 'footway', [[-40, 70], [-30, 70]], { br: 1 });
    OSM.widths = [[1.5, [[-40, 40], [-20, 40]], 'w203', 2]]; OSM.estWidths = [[2, [[-40, 46], [-20, 46]], 'w204', 2]];
    OSM.stairs = [{ p: [[-40, 64], [-30, 64]], up: 1, w: 1.2, id: 'w207', v: 2 }]; }
  if (o.teintes) { for (const [i, hw, s] of [[221, 'footway', 'asphalt'], [222, 'footway', 'gravel'], [223, 'footway'], [224, 'service', 'asphalt'], [225, 'footway', 'xyz']])
    OSM.feats.push({ k: 'highway=' + hw, n: null, c: 0, p: [[-40, 40 + (i - 221) * 6], [-20, 40 + (i - 221) * 6]], id: 'w' + i, v: 1, t: Object.assign({ highway: hw }, s ? { surface: s } : {}) });
    OSM.stairs = [{ p: [[-40, 76], [-30, 76]], up: 1, w: 2, id: 'w226', v: 1, t: { surface: 'gravel' } }]; }
  if (o.acces) { // allées de 60 m : sans tag, access=private, sans tag dans une zone access=private (pas de promenade), access=permissive et access=no (promenade : propriétaire 04/12)
    const al = (z, id, t) => OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: [[-90, z], [-30, z]], id, v: 1, t: Object.assign({ highway: 'footway' }, t) });
    al(60, 'w90', {}); al(70, 'w91', { access: 'private' }); al(80, 'w92', {}); al(90, 'w97', { access: 'permissive' }); al(96, 'w98', { access: 'no' });
    OSM.feats.push({ k: 'landuse=grass', n: null, c: 1, p: rect(-100, 76, -20, 84), id: 'w96', v: 1, t: { landuse: 'grass', access: 'private' } }); }
  if (o.sortieFourche) { // la sortie se termine en (16 ; -14) : deux chemins OSM la prolongent, un troisième est privé
    const br = (id, P, t) => OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: P, id, v: 1, t: Object.assign({ highway: 'footway' }, t) });
    br('w93', [[16, -14], [24, -20], [34, -22]], {}); br('w94', [[16, -14], [20, -6], [30, -2]], {}); br('w95', [[16, -14], [22, -24], [30, -30]], { access: 'private' }); }
  if (o.sortieZone) {
    OSM.feats.push({ k: 'highway=pedestrian', n: null, c: 1, p: rect(10, -30, 30, -14), h: [rect(18, -22, 24, -17)], id: 'w96z', v: 1, t: { highway: 'pedestrian', area: 'yes' } },
      { k: 'building=yes', n: null, c: 1, p: rect(18, -22, 24, -17), id: 'w96b', v: 1, t: { building: 'yes' } },
      { k: 'highway=service', n: null, c: 0, p: [[8, -26], [32, -26]], id: 'w96r', v: 1, t: { highway: 'service' } },
      { k: 'highway=footway', n: null, c: 0, p: [[30, -22], [44, -22]], id: 'w97', v: 1, t: { highway: 'footway' } },
      { k: 'highway=footway', n: null, c: 0, p: [[20, -30], [20, -40]], id: 'w98', v: 1, t: { highway: 'footway' } }); }
  if (o.structureGarage != null) OSM.feats.push({ k: 'man_made=structure', n: null, c: 1, p: rect(3, 10, 8, 16), id: 'w34', v: 1, t: { man_made: 'structure', material: 'steel', level: String(o.structureGarage) } });
  if (o.yardLv != null) OSM.yardLv = o.yardLv;
  if (o.noms) o.noms.forEach(([n, r, id], i) => OSM.feats.push({ k: 'building=yes', n, c: 1, p: rect(...r), id: id || 'w' + (80 + i), v: 1, t: { building: 'yes', height: '4' } })); // objets OSM nommés (étiquettes, etiquettes.test.js)
  if (o.plateforme) for (const [id, r, lv, mat] of [['w50', [30, 20, 36, 26], '0', 'metal'], ['w51', [12, 30, 20, 34], '1', 'metal']]) OSM.feats.push({ k: 'man_made=platform', n: null, c: 1, p: rect(...r), id, v: 1, t: { man_made: 'platform', material: mat, level: lv, wall: 'no' } });
  if (o.plateforme) OSM.levels = [[66, 92, 2], [178, 195, 1]];
  if (o.structureBois) OSM.feats.push({ k: 'man_made=structure', n: null, c: 1, p: rect(30, 8, 38, 14), id: 'w40', v: 1, t: { man_made: 'structure', material: 'wood', level: '0' } });
  if (o.tunnelPoly) o.tunnelPoly.forEach((tg, i) => OSM.feats.push({ k: 'man_made=tunnel', n: null, c: 1, p: rect(7 + i * 5.5, 28, 11 + i * 5.5, 36), id: 'w' + (20 + i), v: 1, t: Object.assign({ man_made: 'tunnel' }, tg) }));
  if (o.remise) {
    [[2, 12, 9, 22], [-38, 36, -30, 44], [-30, -34, -18, -26]].forEach((r, i) => OSM.feats.push({ k: 'building=yes', n: null, c: 1, p: rect(...r), id: 'w' + (40 + i), v: 1, t: { building: 'yes', height: '5' } }));
    OSM.deco.push({ p: [[-28, -30], [-20, -30]] }, { p: [[-28, -20], [-18, -20]] });
  }
  if (o.rangs || o.rangsSansTags) { const t = v => o.rangs ? { layer: String(v) } : {};
    OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: [[20, 24], [20, 40]], id: 'w70', v: 1, t: Object.assign({ highway: 'footway' }, t(2)) },
      { k: 'waterway=canal', n: null, c: 0, p: [[-44, 50], [-16, 50]], id: 'w71', v: 1, t: Object.assign({ waterway: 'canal' }, t(1)) },
      { k: 'highway=footway', n: null, c: 0, p: [[-36, 44], [-36, 56]], id: 'w72', v: 1, t: Object.assign({ highway: 'footway' }, t(2)) },
      { k: 'highway=footway', n: null, c: 0, p: [[-24, 44], [-24, 56]], id: 'w73', v: 1, t: { highway: 'footway' } });
    OSM.others.push([[12, 24], [12, 40]], [[30, -42], [30, -30]]);
    if (o.rangs) { OSM.levels = [[66, 92, 1], [178, 195, 2]]; OSM.othersLv = [1, null]; } } // lift s ~66-93 (4 -> 12 m), retour sur D s ~175-196 (4 m)
  if (o.tunnelVoie) OSM.tunnels = o.tunnelVoie;
  if (o.objets) OSM.feats.push(...o.objets);
  if (o.tunnelAttrs) OSM.attrs = o.tunnelAttrs; // OSM.attrs rôle 'tunnel' (ways du circuit tagués tunnel : id, version, matière, s ; #74)
  if (o.batBois) {
    const R = (id, p, t) => OSM.feats.push({ k: 'building=yes', n: null, c: 1, p, id, v: 1, t: Object.assign({ building: 'yes', level: '1', 'roof:shape': 'flat', 'roof:material': 'wood' }, t || {}) });
    OSM.feats.push({ k: 'landuse=grass', n: null, c: 1, p: rect(-70, 140, -20, 170), id: 'w119', v: 1, t: { landuse: 'grass' } });
    R('w120', rect(-60, 145, -48, 153), { 'roof:colour': 'white;red' }); R('w121', rect(-44, 145, -32, 153));
    OSM.feats.push({ k: 'building=roof', n: null, c: 1, p: rect(-6, -12, 6, -2), id: 'w122', v: 1, t: { building: 'roof', layer: '3', 'roof:colour': 'white;red', 'roof:material': 'fabric', 'roof:shape': 'gabled' } }); // toit de gare de Goudurix (way 1585383058)
  }
  if (o.solTous) {
    const R = (id, k, c, p, t, x) => OSM.feats.push(Object.assign({ k, n: null, c, p, id, v: 1, t }, x || {}));
    R('w160', 'landuse=grass', 1, rect(-70, 200, -20, 260), { landuse: 'grass' }); R('w161', 'landuse=grass', 1, rect(-9, -21, 9, 7), { landuse: 'grass' });
    R('w150', 'building=yes', 1, rect(-60, 205, -48, 213), { building: 'yes', height: '6' });
    R('w151', 'building=yes', 1, rect(-44, 205, -32, 213), { building: 'yes', height: '8', min_height: '5', level: '2', 'roof:shape': 'gabled', 'roof:colour': '#ccb281' });
    R('w152', 'building=roof', 1, rect(-60, 220, -48, 228), { building: 'roof', height: '4' }); R('w154', 'highway=footway', 0, [[-58, 224], [-50, 224]], { highway: 'footway', width: '1.5' });
    R('w153', 'building=roof', 1, rect(-44, 220, -32, 228), { building: 'roof', height: '4' });
    R('w155', 'building=yes', 1, rect(-60, 232, -48, 248), { building: 'yes', height: '6' }); R('w156', 'highway=footway', 0, [[-58, 240], [-50, 240]], { highway: 'footway', tunnel: 'building_passage', width: '1.5' }, { cv: 1 });
    R('w157', 'building=yes', 1, gare.map(q => q.slice()), { building: 'yes', height: '8', min_height: '5', level: '2' });
  }
  if (o.solBat) {
    const R = (id, k, c, p, t, x) => OSM.feats.push(Object.assign({ k, n: null, c, p, id, v: 1, t }, x || {}));
    R('w109', 'landuse=grass', 1, rect(-70, 95, -20, 130), { landuse: 'grass' });
    R('w110', 'building=yes', 1, rect(-60, 100, -48, 110), { building: 'yes', height: '8' });
    R('w113', 'building=yes', 1, rect(-60, 115, -48, 125), { building: 'yes', height: '6' });
    R('w111', 'highway=steps', 0, [[-58, 102], [-50, 108]], { highway: 'steps', tunnel: 'building_passage', level: '1', surface: 'asphalt', width: '1' }, { cv: 1 });
    R('w112', 'highway=footway', 0, [[-58, 104], [-50, 104]], { highway: 'footway', width: '2', surface: 'paving_stones' });
    R('w114', 'highway=footway', 0, [[-40, 100], [-30, 100]], { highway: 'footway', width: '2', surface: 'paving_stones' });
    OSM.stairs = (OSM.stairs || []).concat([{ p: [[-58, 102], [-50, 108]], up: 1, cv: 1, w: 1, id: 'w111', v: 1, t: { surface: 'asphalt', level: '1' } }, { p: [[-40, 104], [-30, 108]], up: 1, w: 1, id: 'w115', v: 1 }]);
    R('w115', 'highway=steps', 0, [[-40, 104], [-30, 108]], { highway: 'steps' });
  }
  if (o.decorsBat) for (let i = 0; i < 5; i++) OSM.feats.push({ k: 'building=yes', n: null, c: 1, p: rect(-64 + 14 * i, -73, -56 + 14 * i, -67), id: 'w' + (90 + i), v: 1, t: Object.assign({ building: 'yes', height: '2' }, i === 4 ? { layer: '2' } : {}) }); // bâtiments sous les décors e1 à e5 (decorsBat)
  if (o.batTunnel) OSM.feats.push({ k: 'building=yes', n: null, c: 1, p: rect(-80, -80, 80, 80), id: 'w60', v: 1, t: { building: 'yes' } }); // bâtiment qui couvre tout le mini-site
  if (o.rochers) { [['r62', rect(-19, 6, -14, 10)], ['r63', rect(-60, 60, -50, 70)], ['r64', rect(-45, 60, -35, 70)], ['r65', rect(-30, 60, -20, 70)]].forEach(([id, p]) => OSM.feats.push({ k: 'natural=rock', n: null, c: 1, p, id, v: 1, t: { natural: 'rock' } }));
    OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: [[-55, 55], [-55, 75]], id: 'w166', v: 1, cv: 1, t: { highway: 'footway' } }, { k: 'highway=footway', n: null, c: 0, p: [[-40, 50], [-40, 60]], id: 'w167', v: 1, cv: 1, t: { highway: 'footway' } }); }
  if (o.rocherFile) OSM.feats.push({ k: 'natural=rock', n: null, c: 1, p: rect(-22, 4, -10, 12), id: 'r62', v: 1, t: { natural: 'rock' } }, { k: 'natural=rock', n: null, c: 1, p: rect(-60, 60, -48, 70), id: 'r63', v: 1, t: { natural: 'rock' } }); // rocher sur la file, rocher isolé
  if (o.rocherTunnel) OSM.feats.push({ k: 'natural=rock', n: null, c: 1, p: rect(-80, -80, 80, 80), id: 'r61', v: 1, t: { natural: 'rock' } }); // rocher (relation) qui couvre tout le mini-site
  if (o.niveauxVoie) OSM.levels = o.niveauxVoie; // [[s0, s1, niveau]…] tels quels
  if (o.niveauCircuit) OSM.levels = [[0, 1e5, o.niveauCircuit]]; // tout le circuit au niveau OSM donné (rang de tri)
  if (o.abri) for (const [id, c, p, t] of [['w190', 1, rect(-22, 4, -10, 12), o.abri], ['w191', 1, rect(-6, 3, 6, 7), null], ['w192', 0, [[-20, 60], [-10, 60]], null]])
    OSM.feats.push(Object.assign({ k: c && o.abriBati ? 'building=yes' : 'amenity=shelter', n: null, c, p, id, v: 1 }, t ? { t } : {})); // abris (La Revanche des Pirates, w1597258626)
  if (o.abriVoisin) OSM.feats.push({ k: 'building=roof', n: null, c: 1, p: rect(-16, 4, -4, 12), id: 'w193', v: 1, t: { layer: '1' } }); // toit qui recouvre en partie w190
  if (o.toitsRang) [['w181', o.toitsRang[0], 'blue', rect(66, 70, 72, 76)], ['w182', o.toitsRang[1], 'red', rect(60, 64, 80, 82)]].forEach(([id, layer, c, p]) => OSM.feats.push({ k: 'building=yes', n: null, c: 1, p, id, v: 1, t: { layer: layer ? String(layer) : undefined, 'roof:colour': c, 'roof:shape': 'flat' } }));
  if (o.cheminZone) { // deux zones piétonnes qui se chevauchent (x 40-80 et 70-110), traversées par une allée (z 80) et une voie de service (z 95) qui en sortent à l'ouest
    for (const [id, a, b] of [['w960', 40, 80], ['w961', 70, 110]]) OSM.feats.push({ k: 'highway=pedestrian', n: null, c: 1, p: rect(a, 70, b, 105), id, v: 1, t: { area: 'yes' } });
    OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: [[20, 80], [120, 80]], id: 'w962', v: 1, t: { surface: 'asphalt', width: '4' } }, { k: 'highway=service', n: null, c: 0, p: [[20, 95], [120, 95]], id: 'w963', v: 1, t: { width: '4', surface: 'asphalt' } }); }
  if (o.faitages) { // toits à faîtages d'OSM (roof:ridge=yes, faitages.js), ids w970… : en travers de la longueur ; en L ; en T ; croupe ; sans roof:shape, en Y ; plat (roof:shape=flat l'emporte)
    const T = [[rect(0, 60, 16, 70), 'gabled', [[[10, 60], [10, 70]]]], [[[22, 60], [38, 60], [38, 66], [28, 66], [28, 76], [22, 76], [22, 60]], 'gabled', [[[25, 76], [25, 63]], [[25, 63], [38, 63]]]],
      [[[44, 60], [64, 60], [64, 68], [57, 68], [57, 76], [51, 76], [51, 68], [44, 68], [44, 60]], 'gabled', [[[44, 64], [64, 64]], [[54, 64], [54, 76]]]], [rect(70, 60, 86, 70), 'hipped', [[[75, 65], [81, 65]]]],
      [rect(92, 60, 102, 70), null, [[[97, 65], [92, 60]], [[97, 65], [102, 60]], [[97, 65], [97, 70]]]], [rect(108, 60, 124, 70), 'flat', [[[108, 65], [124, 65]]]]];
    T.forEach(([p, sh, L], i) => { OSM.feats.push({ k: 'building=yes', n: null, c: 1, p, id: 'w' + (970 + i), v: 1, t: Object.assign({ building: 'yes', height: '6' }, sh ? { 'roof:shape': sh } : {}) });
      L.forEach((q, j) => OSM.feats.push({ k: 'roof:ridge=yes', n: null, c: 0, p: q, id: 'w' + (980 + i * 3 + j), v: 1 })); }); }
  if (o.haies) { // haies vues du ciel (textures.js)
    const H = (id, p, c) => OSM.feats.push({ k: 'barrier=hedge', n: null, c: c ? 1 : 0, p, id, v: 1 });
    H('w190', [[40, 90], [60, 90]]); H('w191', [[70, 85], [80, 85], [80, 95]]); H('w192', [[90, 85], [100, 85], [100, 95], [90, 95], [90, 85]], true);
    H('w193', [[110, 85], [110, 95], [120, 95], [120, 85], [110, 85]], true); OSM.feats[OSM.feats.length - 1].t = { area: 'yes' };
  }
  if (o.fontaines) { // fontaines (engine/noyau/fontaines.js)
    const N = (id, x, z, t) => OSM.feats.push(Object.assign({ k: 'amenity=fountain', n: null, c: 0, p: [[x, z]], id, v: 1 }, t ? { t } : {})),
      Z = (id, k, p, t, h) => OSM.feats.push(Object.assign({ k, n: null, c: 1, p, id, v: 1 }, t ? { t } : {}, h ? { h } : {}));
    Z('w972', 'natural=water', rect(40, 70, 60, 90)); N('n970', 50, 80); N('n971', 60.4, 85); N('n972', 70, 75);
    Z('w977', 'building=yes', rect(80, 70, 90, 80), { building: 'yes', height: '6' }); N('n973', 90.2, 75);
    N('n974', 100, 75, { diameter: '6', height: '5' }); N('n975', 110, 75, { layer: '2' }); N('n976', 70, 85, { fountain: 'splash_pad' }); N('n977', 100, 85, { fountain: 'drinking' });
    Z('w970', 'amenity=fountain', rect(110, 82, 120, 90), { material: 'concrete' }, [rect(114, 85, 116, 87).reverse()]); Z('w971', 'amenity=fountain', rect(124, 70, 134, 78)); N('n978', 127, 74);
    Z('w973', 'highway=pedestrian', rect(40, 100, 70, 120), { area: 'yes' }); Z('w974', 'amenity=fountain', rect(52, 105, 58, 115));
    for (const [id, a, b] of [['w978', 30, 40], ['w979', 70, 80]]) OSM.feats.push({ k: 'highway=footway', n: null, c: 0, p: [[a, 110], [b, 110]], id, v: 1 });
    Z('w975', 'natural=wood', rect(56, 46, 98, 66)); Z('w976', 'amenity=fountain', rect(68, 50, 90, 64)); }
  if (o.eauArbres) { // plan d'eau de 40 x 40 m et trois arbres isolés, dont deux voisins (eau et arbres vus du ciel, textures.js)
    OSM.feats.push({ k: 'natural=water', n: null, c: 1, p: rect(40, 70, 80, 110), id: 'w950', v: 1, t: { natural: 'water' } });
    OSM.trees = (OSM.trees || []).concat([[100, 90], [120, 90], [122, 91.5]]); }
  if (o.matieres) { // toits par matière (textures.js) : 16 x 10 m, ids w900, w901… dans l'ordre de o.matieres (tags OSM) ; roof:shape conical : emprise ronde de 5 m de rayon
    o.matieres.forEach((t, i) => { const x = (i % 6) * 22, z = 60 + Math.floor(i / 6) * 18, rond = t['roof:shape'] === 'conical';
      OSM.feats.push({ k: 'building=yes', n: null, c: 1, id: 'w' + (900 + i), v: 1, t: Object.assign({ building: 'yes', height: '6' }, t),
        p: rond ? Array.from({ length: 25 }, (_, k) => [x + 8 + 5 * Math.cos(k % 24 * Math.PI / 12), z + 5 + 5 * Math.sin(k % 24 * Math.PI / 12)]) : rect(x, z, x + 16, z + 10) }); });
  }
  if (o.toits) { // rangée de bâtiments 16 x 10 m au sud du circuit, un par roof:shape ; ids w10, w11… dans l'ordre de TOITS
    const TOITS = ['flat', 'skillion', 'gabled', 'half-hipped', 'hipped', 'pyramidal', 'gambrel', 'mansard', 'saltbox', 'dome', 'round', 'onion', 'cone', 'quadruple_saltbox', 'bogus']
      .map(sh => ({ 'roof:shape': sh, 'roof:height': '3' }))
      .concat([{ 'roof:shape': 'gabled', 'roof:orientation': 'across', 'roof:angle': '40' }, { 'roof:shape': 'skillion', 'roof:direction': '90', 'roof:height': '2', 'roof:material': 'metal' },
        { 'roof:shape': 'skillion', 'roof:direction': 'N', 'roof:levels': '1', 'roof:colour': '#7a5a44' }, { 'roof:shape': 'hipped', 'roof:material': 'slate' }, { 'roof:shape': 'gabled', 'roof:material': 'unknown_stuff' }]);
    TOITS.forEach((t, i) => { const x = (i % 10) * 22, z = 60 + Math.floor(i / 10) * 18;
      OSM.feats.push({ k: 'building=yes', n: null, c: 1, p: rect(x, z, x + 16, z + 10), id: 'w' + (10 + i), v: 1, t: Object.assign({ building: 'yes', height: '6' }, t) }); });
  }
  if (o.salle) { // salle de contrôle (building=yes, OSM.ctl) listée AVANT un grand bâtiment à toit à pans qui la recouvre d'un demi-mètre : la salle doit se dessiner en dernier
    OSM.feats.push({ k: 'building=yes', n: 'Salle de contrôle', c: 1, p: rect(110, -22, 114, -18), id: 'w81', v: 1, t: { building: 'yes', height: '5', 'roof:shape': 'flat' } });
    OSM.feats.push({ k: 'building=yes', n: null, c: 1, p: rect(100, -40, 130, -19.5), id: 'w80', v: 1, t: { building: 'yes', height: '8', 'roof:shape': 'gabled' } });
    if (o.salle !== 'sansCtl') OSM.ctl = [{ x: 112, z: -20, angle: 0, w: 4, d: 2, name: 'Salle de contrôle', id: 'w81', v: 1 }]; }
  const site = {
    id: 'banc', title: 'Banc d\'essai', kind: o.sorte || (o.inverse ? 'inverted' : o.bois ? 'wood' : 'steel'), trackName: 'Voie', goal: 100, ...(o.ecartement ? { track: { gauge: o.ecartement } } : {}),
    car: Object.assign({ len: 1.5, n: o.wagons, seats: 2 }, o.bois ? { w: 1.4 } : {}, o.wagon || {}),
    ...(o.lift ? { lift: o.lift } : {}),
    trains: Array.from({ length: o.trains }, (_, i) => ({ name: 'Train ' + (i + 1), col: '#3a5a8a', col2: '#d0d4da', wear: 20 })),
    stopBack: .5, dropAfter: 20, phys: { roll: .08, drag: .001, vmin: 3 },
    stationPoly: 'POLY', stationAt: [0, -7, 8], stationRoofCol: '#a89a7c', fade: [[0, -7, 8]],
    plat: { load: 5, exit: 3, back: .5, front: 1.5 },
    booth: [4.5, -2, 0], boothLabel: [7, -4], beacon: [4.8, -4],
    queue: { entry0: queue[0], link: o.accesPoint ? undefined : o.fileCroise != null ? [[16, 24]] : [[-28, 24]], ways: o.fileBoucle ? [queue, [[-20, 8], [-20, 0], [-12, 0], [-12, 8]]] : [queue], parts: [{ pts: queue }] },
    paths: o.paliers ? [[[-30, 40], [-24, 40], [-20, 40], [-14, 40], [-14, 46]]] : o.sortieCourte ? [[[6.5, -8], [7.9, -8], [8.3, -1], [12, 0]]] : o.garageChemin ? [OSM.paths.gar1, [[16, -14], [5, 8]]] : [], approach: [{ w: 1, pts: o.accesPoint ? [queue[0]] : prom }],
    board: { via: [queue[queue.length - 1]], walk: 3.5 },
    exit: { door: sortie[0], path: sortie },
    jobsites: { liftFix: [20, 38], chainRev: [20, 38], trackRev: [44, -8], brakeFix: [20, -42], brakeRev: [20, -42], trainRev: [-12, -10], rearm: [8, -6] },
    view: { x: 14, z: -2, w: 110, h: 100, bounds: [-40, 70, -60, 56] },
    cams: { gare: { label: 'Gare', x: 0, z: -7, s: 14 }, lift: { label: 'Lift', x: 20, z: 32, s: 12 } },
    labels: 'LABELS'
  };
  if (o.solBat) site.fade.push([-54, 105, 9]);
  if (o.batBois) site.fade.push([-54, 149, 5]);
  if (o.solTous) site.fade.push([-54, 209, 9], [-38, 209, 9]);
  if (o.sansVue) delete site.view;
  if (o.trace) site.paths = [o.trace];
  if (o.sortieOsm) { OSM.paths = Object.assign({}, OSM.paths, { exit: sortie }); OSM.src = Object.assign({}, OSM.src); OSM.src.paths = Object.assign({}, OSM.src.paths, { exit: [['w91', 1]] }); // sortie : un way OSM, tags dans OSM.pathTags ; 'liste' : aussi dans SITE.paths
    OSM.pathTags = { w91: { highway: 'footway', surface: 'concrete', width: '1' } }; if (o.sortieOsm === 'liste') site.paths = [sortie]; }
  if (o.passerelle) site.catwalks = { side: o.passerelle && typeof o.passerelle === 'object' ? o.passerelle : { Lift: 1 } }; else site.catwalks = false;
  // garage : toujours déclaré (le moteur exige SITE.yard) ; aiguillage coulissant en aval de la gare, une voie à l'est
  site.yard = { at: 'station', device: 'switch', a: .8, b: 6.4, slide: 3.4, side: -1, len: 8.6, lanes: [{ name: 'Garage', pts: [[5, 8], [5, 24]] }], move: { v: 2.4, t: 3 } };
  if (o.railsS) site.yard.rails = { groups: [{ rails: ['circuit'], pos: [{ name: 'En ligne', d: { circuit: 0 } }, { name: 'Retiré', d: { circuit: -3.4 } }] },
    { rails: ['garage'], pos: [{ name: 'Retiré', d: { garage: 3.4 } }, { name: 'Attente', d: { garage: 1.7 } }, { name: 'Voie 1', d: { garage: 0 } }] }] };
  // pont transbordeur (rail mobile qui emporte le train) sur la zone finale, deux voies droites parallèles (d = distance à l'axe du circuit)
  if (o.pont) site.yard = { at: 'brake', device: 'traverser', single: o.pont !== 'deux', railName: 'Rail du pont', side: 1, post: .6, laneGap: .8, move: { v: 1.5, vc: .5, t: 4 }, lanes: [{ name: 'Voie 1', d: 3, len: 9, cap: 1 }, { name: 'Voie 2', d: 7, len: 9, cap: 1 }] };
  if (o.impasses) OSM.rebs = [{ id: 101 }, { id: 102 }];
  if (o.railMobile || o.impasses) site.yard = { at: 'station', device: 'switch', lanes: [] }; // rail mobile du circuit sans voie de garage (forme d'editor/creation.js)
  if (o.movs) OSM.movs = o.movs.map((m, k) => ({ id: 'w' + (9001 + k), s: [0, 0], p: [[m[0], m[1]], [m[2], m[3]]] })); // rails moving lus dans OSM (bouts du way)
  if (o.yard) site.yard = Object.assign({}, site.yard, o.yard); // fusion superficielle dans SITE.yard (tests des rails mobiles : retract, rails…)
  if (o.passerellesRails) site.yard.catwalks = o.passerellesRails; // passerelle de service par rail mobile : {circuit|garage: 'left'|'right'|'both'}
  return { OSM, site };
}

// Décors images du banc (option decors) : une ellipse opaque dans un cadre transparent (silhouette vérifiable : coins transparents), en data: (aucun fichier, pas de canevas « sali »)
const SVG_BANC = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><ellipse cx="100" cy="50" rx="96" ry="46" fill="#8f897d"/></svg>';
const decorsBanc = o => { const src = 'data:image/svg+xml;base64,' + Buffer.from(SVG_BANC).toString('base64');
  return [{ id: 'd1', src, x: -30, z: -20, w: 10, angle: 0, haut: 0 }, { id: 'd2', src, x: 20, z: 32, w: 10, h: 5, angle: 30, haut: 6 }, { id: 'd3', src, x: 12, z: 32, w: 10, h: 5, angle: 0, haut: 1, rang: 1 }].concat(o && o.decorsBat ? [['e1', 0, 1], ['e2', 5, 0], ['e3', 0, 0], ['e4', 2, 0], ['e5', 0, 1]].map(([id, haut, rang], i) => ({ id, src, x: -60 + 14 * i, z: -70, w: 8, h: 4, angle: 0, haut, rang })) : []); };
// Source du fichier site.js : `const OSM`, puis `const SITE` (le moteur lit ces deux constantes, comme les fichiers .data.js et .js d'un jeu)
function source(opt) {
  const { OSM, site } = construire(opt);
  const j = JSON.stringify(site).replace('"POLY"', 'OSM.polys.station').replace('"LABELS"', opt && opt.siteLabels ? JSON.stringify(opt.siteLabels) : '()=>[]');
  const jeu = Object.assign({}, opt && opt.jeu, opt && (opt.decors || opt.decorsBat) ? { decors: decorsBanc(opt) } : {}), g = Object.keys(jeu).length ? `const GAME=${JSON.stringify(jeu)};\n` : '';
  const l = opt && opt.lieu ? `const LIEU=${JSON.stringify(opt.lieu)};\n` : ''; // chargé avant le moteur, comme lieu.js (engine/moteur.js ne le recharge pas)
  return `'use strict';\n${l}const OSM=${JSON.stringify(OSM)};\nconst SITE=${j};\n` + g;
}
function ecrire(dossier, opt) {
  const fs = require('fs'), path = require('path');
  fs.mkdirSync(dossier, { recursive: true });
  const f = path.join(dossier, 'site.js'); fs.writeFileSync(f, source(opt)); return f;
}
module.exports = { construire, source, ecrire };
