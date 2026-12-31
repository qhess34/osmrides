'use strict';
/* Sections de l'éditeur propres aux montagnes russes (docs/ARCHITECTURE.md D8, D9, D14) : « Attraction » (GAME.site : sous-type, wagons, trains, couleurs de la voie,
   physique) et profondeur des travées d'attente (GAME.board.depth : poignée sur la carte, champ dans la section « Zone d'attente du quai »).
   Chargé par editor/ed/ (GET /api/couches) ; X = outils de l'éditeur (cadre du jeu, brouillon, panneau, rechargement, sélection). */
(function () {
  let X = null; const S = window.T2ZSchema, $ = id => document.getElementById(id), E = s => X.E(s), GM = () => X.GM(), esc = s => X.esc(s), draft = () => X.draft(), panel = () => X.panel(), reloadPreview = () => X.reloadPreview();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R2 = v => Math.round(v * 100) / 100, fr1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
  // profondeur des travées d'attente (issue #27) : GAME.board={depth} ; boardDepth() du moteur donne la valeur, le calcul, les bornes et le repère de la poignée
  // (ligne des portillons du portillon du milieu, direction vers l'arrière du quai)
  const dep = () => E('boardDepth()');
  const depthH = D => [D.u.o[0] + D.u.r[0] * D.depth, D.u.o[1] + D.u.r[1] * D.depth];
  function setDepth(v) { const D = dep(); GM().board = { depth: R2(clamp(v, D.min, D.max)) }; E('reBoard()'); }
  function revertDepth() { delete GM().board; E('reBoard()'); panel(); }
  const depthTxt = D => `${D.rows} rang(s) par travée ; ${D.game ? 'réglée' : 'calcul auto'} (calcul : ${D.calc.toFixed(2).replace('.', ',')} m ; de ${D.min.toFixed(2).replace('.', ',')} à ${D.max} m).`;
  // ── paramètres de l'attraction (lot 3, D9) : GAME.site = surcharges partielles de SITE (liste blanche, engine/montagnes-russes/schema.js) ──
  const SB = () => E('SITE_BASE'), SKIND = () => E('SITE.kind');
  // nombre de trains au plus (issue #32) : places d'attente du moteur (TRAIN_MAX, engine/montagnes-russes/etat.js : gare, voies de garage, zones de freinage), 8 au plus (editor/schema.js)
  const tMax = () => { let m = S.SL.trains[1]; try { m = Math.min(m, E('TRAIN_MAX')); } catch (e) { } return m; };
  function tPlaces() { let t = ''; try { const g = E('LANES.reduce((n,l)=>n+l.cap,0)'), z = E('TRAIN_SPOTS.map(p=>zName(p.z))'); t = `Au plus ${tMax()} trains : un par place où un train peut attendre (1 en gare, ${g} au garage${z.length ? ', ' + z.length + ' sur les zones de freinage : ' + z.join(', ') : ''}${E('TRAIN_MAX') > S.SL.trains[1] ? ' ; ' + S.SL.trains[1] + ' au plus dans l\'éditeur' : ''}). Les trains au-delà du garage partent arrêtés sur ces zones.`; } catch (e) { } return esc(t); }
  // aides communes de l'éditeur (editor/ed/) : GAME.site modifié, valeur égale à l'origine = surcharge retirée, objets vides retirés, aperçu rechargé
  const pth = (o, p) => X.pth(o, p), same = (a, b) => X.same(a, b), siteChange = fn => X.siteChange(fn), setSite = (p, v) => X.setSite(p, v), delSite = (s, p) => X.delSite(s, p), prune = M => X.prune(M);
  // champs communs (engine/noyau/editeur-champs.js) ; ici, bornes du schéma et sécurités par défaut du type
  let CH = null; const C = () => CH || (CH = window.T2ZChamps(() => X)), frn = v => C().frn(v), listeHTML = (...a) => C().liste(...a), colorHTML = (p, l, cur, rgb) => C().couleur(p, l, cur, rgb);
  const fieldHTML = f => C().champ(Object.assign({ lim: S.SL[f.p[1]] }, f));
  const SF = { // champs : chemin, libellé, type, défaut si SITE n'en donne pas (ESTIMÉ = valeur du moteur) ; nombres : curseurs bornés à pas fixe (aucune valeur à saisir)
    car: [{ p: ['car', 'len'], l: 'Longueur d\'un wagon', t: 'num', st: .05, d: null, u: ' m' }, { p: ['car', 'n'], l: 'Wagons par train', t: 'int', d: null }, { p: ['car', 'seats'], l: 'Places par wagon', t: 'int', d: 2 },
      { p: ['car', 'restraint'], l: 'Sécurités', t: 'enum', o: [['lapbar', 'lapbars'], ['otsr', 'harnais'], ['belt', 'ceintures']], orig: 'défaut du type', dv: () => E('RES_KIND') },
      { p: ['car', 'w'], l: 'Largeur d\'un wagon', t: 'num', st: .01, d: null, dv: () => E('CAR_W'), lim: S.SL.w, u: ' m', orig: 'calculée (écartement des rails, sinon type de voie)' }, { p: ['car', 'pitch'], l: 'Écart entre deux places en ligne', t: 'num', st: .05, d: null, dv: () => R2(E('Math.abs(seatOff(0)[0]-seatOff(S_COLS)[0])')), lim: S.SL.pitch, u: ' m', orig: 'calculé (places réparties sur la longueur du wagon)' }],
    phys: [{ p: ['phys', 'roll'], l: 'Roulement (frottement)', t: 'num', st: .005, d: .098 }, { p: ['phys', 'drag'], l: 'Traînée (air)', t: 'num', st: .0001, d: .0006 }, { p: ['phys', 'vmin'], l: 'Vitesse minimale', t: 'num', st: .5, d: 3, u: ' m/s' }],
  };
  /* Fenêtre « Attraction » à onglets (propriétaire 08/12 et 14/12 : « passer le max d'éléments du menu de droite en modales déclenchées au clic sur la carte ») : ouverte par un clic sur la gare
     (onglet « Gare ») et par le bouton « Attraction » de l'en-tête ou du panneau. Chaque morceau ci-dessous est l'ancien contenu de la section « Attraction » du panneau, déplacé tel quel :
     même stockage (GAME.site), même mise à jour (à chaud, sinon reconstruction discrète). Les onglets sont déclarés par onglets(X) (editor/ed/ les assemble ; le noyau ajoute l'objectif). */
  function genHTML() { // sous-type
    const ov = GM().site || {}, base = SB(), kind = SKIND(), km = ov.kind !== undefined, h = [];
    h.push(`<div class="fld${km ? ' mod' : ''}"><span>Sous-type</span><select data-p="kind">${S.SK.kind.map(k => `<option value="${k}"${k === kind ? ' selected' : ''}>${{ wood: 'bois', bob: 'bobsleigh', inverted: 'inversé', steel: 'acier' }[k]}</option>`).join('')}</select><span class="orig">origine : ${esc(base.kind)}</span><button data-rev="kind" ${km ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`);
    if (km) h.push('<p class="note warn">Changer le sous-type change le rendu, les sécurités par défaut et les supports ; voie, gare et garage ne sont pas refaits (ESTIMÉ : à vérifier dans le jeu).</p>');
    return h.join('');
  }
  // Modèles de train : familles génériques relevées sur des trains réels (docs/ref/trains-reels.md) ; longueurs de wagon ESTIMÉES. Tout reste réglable ensuite, champ par champ.
  const MODELES = [
    ['Court : 10 wagons de 2 places côte à côte', { n: 10, seats: 2, cols: 2, len: 1.5 }],
    ['Classique : 7 wagons de 2 rangées de 2', { n: 7, seats: 4, cols: 2, len: 2.2 }],
    ['Large : 9 wagons de 4 de front', { n: 9, seats: 4, cols: 4, len: 1.6 }],
    ['En ligne : 6 wagons de 2 places', { n: 6, seats: 2, cols: 1, len: 1.7 }],
    ['En ligne : 2 wagons de 4 places, une lap bar par paire', { n: 2, seats: 4, cols: 1, len: 2.9, restraint: 'lapbar', restraintPer: 'group', group: 2 }],
    ['En ligne à ailes : 2 nacelles tressées de 4 places, une lap bar par paire', { n: 2, seats: 4, cols: 1, len: 2.5, restraint: 'lapbar', restraintPer: 'group', group: 2, look: 'ailes' }],
    ['Premier wagon à ailes : 10 wagons au plus, 2 places côte à côte', { n: 10, seats: 2, cols: 2, len: 1.55, restraint: 'lapbar', restraintPer: 'row', look: 'nez-ailes' }],
    ['Coccinelle : 6 wagons au plus, 2 places côte à côte', { n: 6, seats: 2, cols: 2, len: 1.5, restraint: 'lapbar', restraintPer: 'row', look: 'coccinelle' }],
    ['Train en bois : 6 wagons au plus, 2 places côte à côte', { n: 6, seats: 2, cols: 2, len: 1.5, restraint: 'lapbar', restraintPer: 'row', look: 'bois' }],
    ['Voiture seule : 4 places', { n: 1, seats: 4, cols: 2, len: 2.2 }]];
  const MOD_F = ['n', 'seats', 'cols', 'len', 'restraint', 'restraintPer', 'group', 'rows', 'inline', 'abreast', 'look'];
  // modèle posé : pas plus de wagons que la gare n'en contient (marge 1 m, comme à la création)
  const modele = m => { let g = 0; try { g = E('TAG.st1-TAG.st0'); } catch (e) { } return Object.assign({}, m, g > 0 ? { n: Math.max(1, Math.min(m.n, Math.floor((g - 1) / m.len))) } : {}); };
  const WAGONS = [['classique', 'Classique'], ['ailes', 'Nacelle à ailes (tressée, places en ligne)'], ['nez-ailes', 'Premier wagon à ailes peintes (2 places côte à côte)'], ['coccinelle', 'Coccinelle (2 places côte à côte)'], ['bois', 'Train en bois (2 places côte à côte)']];
  const lk = c => c.look && c.look !== 'classique' ? c.look : '', modeleCourant = () => { const c = (GM().site || {}).car; return c ? MODELES.map(q => modele(q[1])).findIndex(m => Object.keys(m).every(k => c[k] === m[k]) && lk(c) === lk(m)) : -1; };
  function trainHTML() { // modèle, wagons et disposition des places
    // ordre : wagon (longueur, nombre, places, sécurités), disposition des places et lap bars avec l'aperçu, largeur ; écart des places en ligne seulement quand les places sont en ligne
    const kind = SKIND(), F = f => fieldHTML(f, kind), fl = k => SF.car.find(f => f.p[1] === k), h = ['len', 'n', 'seats', 'restraint'].map(k => F(fl(k)));
    const mc = modeleCourant(); h.unshift(listeHTML('Modèle de train', `<select data-modele><option value="">${mc < 0 ? 'Réglé champ par champ' : 'Choisir…'}</option>${MODELES.map(([t], i) => `<option value="${i}"${i === mc ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`, '<span class="orig">remplit les réglages ci-dessous (longueurs estimées)</span>', '', mc >= 0));
    if (kind === 'steel' || kind === 'wood') { // type de wagon (car.look) ; les types autres que « Classique » remplissent aussi les réglages de leur modèle
      const v = lk(E('SITE.car')), o = (GM().site || {}).car, mod = !!o && o.look !== undefined;
      h.splice(1, 0, listeHTML('Type de wagon', `<select data-wagon>${WAGONS.map(([k, t]) => `<option value="${k}"${k === (v || 'classique') ? ' selected' : ''}>${t}</option>`).join('')}</select>`, '<span class="orig">sauf « Classique » : remplit aussi places et longueur</span>', `<button data-rev="car.look" ${mod ? '' : 'disabled'}>Origine</button>`, mod)); }
    h.push(placesHTML(), F(fl('w'))); if (kind === 'steel') h.push(fieldHTML({ p: ['track', 'gauge'], l: 'Écartement des rails', t: 'num', st: .01, d: null, dv: () => E('STL_GAUGE'), lim: S.SL.gauge, u: ' m', orig: E('OSM.gauge') ? 'OSM (gauge)' : 'défaut du type' }));
    if (E('S_INL&&S_ROWS>1')) h.push(F(fl('pitch')));
    const c = E('({len:CAR,n:NCARS})'), tl = c.len * c.n; h.push(`<p class="note${tl > S.SL.trainLen ? ' err' : ''}">Train : ${tl.toFixed(1).replace('.', ',')} m (${S.SL.trainLen} m au plus, ESTIMÉ). Les longueurs de wagon de SITE sont souvent ESTIMÉES.</p>`);
    return h.join('');
  }
  /* Disposition des places et lap bars (propriétaire 10/12, 15/12, 18/12 : « des places en ligne comme la Trace du Hourra mais avec deux paires l'une derrière l'autre par wagon ») :
     deux listes, sans aucun chiffre à saisir, et un aperçu du wagon vu de dessus dessiné avec les positions du moteur (seatOff, RES_BARS) :
     - « Places côte à côte par rangée » (GAME.site.car.cols, 1 à 4 ; 1 = en ligne, l'une derrière l'autre) : les rangées l'une derrière l'autre en sont déduites ; remplace car.rows,
       car.abreast et car.inline du fichier (ceux de SITE restent lus tant que cols n'est pas écrit) ;
     - « Une lap bar pour » (GAME.site.car.restraintPer 'seat' | 'row' | 'group' | 'car', car.group = rangées par lap bar) : seulement les choix possibles et distincts pour la disposition
       (chaque place ; chaque rangée si plusieurs places côte à côte ; chaque groupe de N rangées à la suite si N divise le nombre de rangées ; tout le wagon). Harnais et ceintures : un par place. */
  const pl = k => k + ' place' + (k > 1 ? 's' : ''), rg = k => k + ' rangée' + (k > 1 ? 's' : '');
  const colsTxt = (k, n) => k === 1 ? `1 (en ligne : ${pl(n)} l'une derrière l'autre)` : `${k} côte à côte (${rg(Math.ceil(n / k))} l'une derrière l'autre)`;
  function barOpts(n, cols) { // [valeur, libellé] des lap bars possibles pour n places, cols côte à côte
    const r = Math.ceil(n / cols), o = [['seat', 'chaque place']];
    if (cols > 1 && r > 1) o.push(['row', `chaque rangée (${pl(cols)} côte à côte)`]);
    for (let g = 2; g < r; g++) if (r % g === 0) o.push(['g' + g, cols === 1 ? (g === 2 ? 'chaque paire de places à la suite' : `chaque groupe de ${g} places à la suite`) : `chaque groupe de ${g} rangées à la suite (${pl(g * cols)})`]);
    if (n > 1) o.push(['car', cols > 1 && r === 1 ? 'tout le wagon (toute la rangée)' : 'tout le wagon']);
    return o; }
  const barVal = (per, g, cols) => per === 'group' ? 'g' + g : per === 'row' && cols === 1 ? 'seat' : per; // une place par rangée : « chaque rangée » = « chaque place »
  function apercuSVG(D) { // wagon vu de dessus (avant à droite), places et lap bars à leur place dans le moteur ; échelle : 0,6 m de marge, 110 px/m au plus, 400 px de large au plus
    const L = D.len, W = D.w, sc = Math.min(110, 400 / (L + .6)), pw = Math.round((L + .6) * sc), ph = Math.round((W + .5) * sc), X0 = pw / 2, Y0 = ph / 2, X = x => (X0 + x * sc).toFixed(1), Y = y => (Y0 + y * sc).toFixed(1), Sz = v => (v * sc).toFixed(1);
    const bar = '#c8a35c', q = [];
    q.push(`<rect x="${X(-L / 2)}" y="${Y(-W / 2)}" width="${Sz(L)}" height="${Sz(W)}" rx="${Sz(.16)}" fill="#5d6470" stroke="#3a3e46" stroke-width="1"/>`); // caisse
    for (const [x, y] of D.P) q.push(`<rect x="${X(x - .2)}" y="${Y(y - .2)}" width="${Sz(.4)}" height="${Sz(.4)}" rx="${Sz(.07)}" fill="#1f2126" stroke="#8b8f97" stroke-width="1"/>`); // places
    const tr = (x, y0, y1) => `<rect x="${X(x - .05)}" y="${Y(y0)}" width="${Sz(.1)}" height="${Sz(y1 - y0)}" rx="${Sz(.04)}" fill="${bar}"/>`, ln = (x0, y0, x1, y1) => `<line x1="${X(x0)}" y1="${Y(y0)}" x2="${X(x1)}" y2="${Y(y1)}" stroke="${bar}" stroke-width="${Math.max(1.5, .06 * sc).toFixed(1)}" stroke-linecap="round"/>`;
    if (D.rk !== 'lapbar') for (const [x, y] of D.P) q.push(`<path d="M${X(x - .14)},${Y(y - .2)} L${X(x + .17)},${Y(y - .2)} Q${X(x + .3)},${Y(y - .2)} ${X(x + .3)},${Y(y)} Q${X(x + .3)},${Y(y + .2)} ${X(x + .17)},${Y(y + .2)} L${X(x - .14)},${Y(y + .2)}" fill="none" stroke="${bar}" stroke-width="${Math.max(1.5, .06 * sc).toFixed(1)}"/>`);
    else if (D.per === 'seat') for (const [x, y] of D.P) q.push(tr(x + .22, y - .21, y + .21));
    else if (D.per === 'car') { const xf = Math.max(...D.P.map(p => p[0])), x = Math.min(L / 2 - .13, xf + .22); q.push(tr(x, -.25, .25), ln(L / 2 - .06, -.25, x, -.25), ln(L / 2 - .06, .25, x, .25)); }
    else for (const b of D.B) { const w0 = b.y0 - .21, w1 = b.y1 + .21; q.push(tr(b.x + .22, w0, w1)); if (b.xb < b.x - .01) q.push(ln(b.x + .22, w0, b.xb - .14, w0), ln(b.x + .22, w1, b.xb - .14, w1)); }
    q.push(`<text x="${pw - 4}" y="${ph - 3}" text-anchor="end" font-size="10" fill="#9aa0a8">avant →</text>`);
    return `<svg id="carApercu" role="img" aria-label="Aperçu d'un wagon vu de dessus" width="${pw}" height="${ph}" viewBox="0 0 ${pw} ${ph}" style="display:block;margin:4px 0;background:#2b2f36;border-radius:4px">${q.join('')}</svg>`; }
  function placesHTML() {
    const D = E('({n:CSEATS,r:S_ROWS,c:S_COLS,per:RES_PER,g:RES_GRP,rn:RES_N,rk:RES_KIND,rname:RES_NAME,len:CAR,w:CW,P:Array.from({length:CSEATS},(_,i)=>{const q=seatOff(i);return [q[0]+(INL?0:-.06),q[1]*.91];}),B:RES_BARS.map(b=>({x:b.x,xb:b.xb,y0:b.y0,y1:b.y1}))})');
    const ov = (GM().site || {}).car || {}, bc = SB().car || {}, h = [];
    const bCols = bc.cols || (bc.rows ? Math.ceil(D.n / bc.rows) : bc.inline ? 1 : Math.min(bc.abreast || 2, D.n)), cm = ['cols', 'rows', 'inline', 'abreast'].some(f => ov[f] !== undefined);
    const co = []; for (let k = 1; k <= Math.min(4, D.n); k++) co.push([String(k), colsTxt(k, D.n)]); if (!co.some(o => +o[0] === D.c)) co.push([String(D.c), colsTxt(D.c, D.n)]);
    const rev = (k, m) => `<button data-plrev="${k}" ${m ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button>`;
    h.push(listeHTML('Places côte à côte par rangée', `<select data-pl="cols">${co.map(([v, t]) => `<option value="${v}"${+v === D.c ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`, `<span class="orig">origine : ${esc(colsTxt(Math.min(bCols, D.n), D.n))}</span>`, rev('cols', cm), cm));
    if (D.rk === 'lapbar') {
      const bo = barOpts(D.n, D.c), cur = barVal(D.per, D.g, D.c), bm = ov.restraintPer !== undefined; if (!bo.some(o => o[0] === cur)) bo.push([cur, cur === 'row' ? 'chaque rangée' : 'chaque groupe de ' + rg(D.g)]); // réglage du fichier hors des choix proposés : montré tel quel
      const bDef = { seat: 'une par place', row: 'une par rangée', group: 'une par groupe', car: 'une par wagon' }[bc.restraintPer] || 'défaut du type';
      h.push(listeHTML('Une lap bar pour', `<select data-pl="bar">${bo.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`, `<span class="orig">origine : ${esc(bDef)}</span>`, rev('bar', bm), bm)); }
    const pitch = D.c === 1 && D.n > 1 ? Math.abs(D.P[0][0] - D.P[1][0]) : 1, lMin = Math.ceil(((D.r - 1) * .55 + .7) * 10) / 10; // place en ligne : 0,55 m d'axe à axe au moins (ESTIMÉ), 0,35 m devant et derrière
    if (pitch < .5) h.push(`<p class="note warn">Wagon trop court pour ${esc(pl(D.n))} en ligne : places serrées (${pitch.toFixed(2).replace('.', ',')} m d'axe à axe). Allongez le wagon à ${String(lMin).replace('.', ',')} m au moins (curseur « Longueur d'un wagon »).</p>`);
    const quoi = D.rk !== 'lapbar' ? `${pl(D.n)} ; ${D.rn} ${D.rname} par wagon (un par place)` : `${D.rn} lap bar${D.rn > 1 ? 's' : ''} par wagon`;
    h.push(apercuSVG(D), `<p class="note" id="carNote">Un wagon vu de dessus : ${esc(D.c === 1 ? pl(D.n) + ' en ligne, l\'une derrière l\'autre' : rg(D.r) + ' de ' + pl(D.c) + ' côte à côte, l\'une derrière l\'autre')} ; ${esc(quoi)}. Une rangée = des places côte à côte.</p>`);
    return h.join(''); }
  function trainsHTML() { // liste des trains (noms, couleurs, usure, voie de garage), nombre en circulation
    const ov = GM().site || {}, base = SB(), kind = SKIND(), h = [];
    const T = E('SITE.trains'), tm = ov.trains !== undefined, tmax = tMax(), full = T.length >= tmax, nL = E('LANES.length');
    const palette = (f, cur, titre) => { const P = S.TPAL, inP = P.some(c => c[1] === cur); return `<select data-tf="${f}" title="${titre}" style="width:104px;border-left:12px solid ${esc(cur)}">` + P.map(c => `<option value="${c[1]}"${c[1] === cur ? ' selected' : ''}>${c[0]}</option>`).join('') + (inP ? '' : `<option value="${esc(cur)}" selected>autre ${esc(cur)}</option>`) + '</select>'; };
    const lane = t => nL ? `<select data-tf="lane" title="Voie de garage au départ (automatique : le premier train est à quai)" style="width:96px"><option value=""${t.lane ? '' : ' selected'}>garage auto</option>${Array.from({ length: nL }, (_, k) => `<option value="${k + 1}"${t.lane === k + 1 ? ' selected' : ''}>voie ${k + 1}</option>`).join('')}</select>` : '';
    h.push(`<div class="note"><b>Trains (${T.length})</b></div><div class="fld${tm ? ' mod' : ''}" style="display:block">` + T.map((t, i) => `<div class="trow" data-i="${i}" style="flex-wrap:wrap"><input data-tf="name" type="text" value="${esc(t.name)}" title="Nom" style="width:96px">${palette('col', t.col, 'Couleur')}${palette('col2', t.col2, 'Seconde couleur')}<label class="note" title="Usure (0 à 100)">usure <input data-tf="wear" type="range" min="0" max="100" step="1" value="${t.wear}" aria-label="Usure" style="width:70px;vertical-align:middle"> <b data-wv>${t.wear}</b></label>${lane(t)}<button data-tdel="${i}" ${T.length > 1 ? '' : 'disabled'} title="Retirer ce train">Retirer</button></div>`).join('')
      + `<div class="row"><button id="bTAdd" ${full ? 'disabled' : ''}>Ajouter un train</button><button id="bTWrite" ${tm ? 'disabled' : ''} title="Écrire les trains de SITE tels quels dans le fichier .game.js">Écrire dans le fichier</button><button data-rev="trains" ${tm ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div><span class="orig">${tm ? 'trains écrits dans le fichier (.game.js, prioritaires sur SITE)' : 'origine (SITE, teintes supposées) : ' + base.trains.length + ' train(s)'} ; noms, couleurs de la palette, usure, voie de garage. À la première modification, tous les trains de SITE sont repris tels quels dans le fichier. Le premier train est à quai ; chaque train garé a besoin d'une place au garage.</span><p class="note${full ? ' warn' : ''}">${tPlaces()}</p></div>`);
    h.push(fieldHTML({ p: ['maxRun'], l: 'Trains en circulation en même temps (les autres restent au garage)', t: 'int', d: null, dv: () => T.length, lim: S.SL.maxRun, orig: 'tous les trains' }, kind), '<p class="note">Sans effet sans garage. La durée d\'un tour n\'est plus un réglage : le moteur la mesure en jeu (attente affichée au pupitre).</p>');
    return h.join('');
  }
  function lookHTML() { // couleurs de la voie (acier, inversé) ou de la gouttière (bobsleigh) ; bois : aucune
    const ov = GM().site || {}, base = SB(), kind = SKIND(), h = [];
    if (kind === 'inverted' || kind === 'steel') { const K = E('TKC'); h.push('<div class="note"><b>Couleurs de la voie</b></div>', ...[['spine', 'Poutre'], ['rail', 'Rails'], ['support', 'Supports']].map(([f, l]) => colorHTML(['track', f], l, K[f]))); }
    if (kind === 'bob') { const K = E('TRO'), bt = base.trough || {}; h.push('<div class="note"><b>Gouttière du bobsleigh</b></div>', ...[['lo', 'Fond (bas)', 1], ['hi', 'Fond (haut)', 1], ['edge', 'Bord', 0], ['deck', 'Tablier', 0], ['rim', 'Rebord', 0]].map(([f, l, r]) => colorHTML(['trough', f], l, K[f], r)));
      const sm = pth(ov, ['trough', 'shine']) !== undefined; h.push(`<div class="fld${sm ? ' mod' : ''}"><span>Reflet</span><input data-p="trough.shine" data-t="txt" value="${esc(K.shine)}"><span class="orig">origine : ${esc(bt.shine || 'défaut du type')}</span><button data-rev="trough.shine" ${sm ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`); }
    return h.join('');
  }
  function physHTML() {
    const kind = SKIND();
    return [...SF.phys.map(f => fieldHTML(f, kind)), '<p class="note">Bornes sûres : roulement 0 à 0,3 ; traînée 0 à 0,01 ; vitesse minimale 1 à 6 m/s (ESTIMÉES). Les valeurs de SITE sont des réglages de jeu, pas des mesures.</p>'].join('');
  }
  const garee = () => { try { const V = X.E('typeof garageEd==="function"?garageEd():null'); return V && V[0]; } catch (e) { return null; } }; // première voie de garage du jeu, sinon rien
  const garageBouton = () => garee() ? '<div class="row"><button id="bTGar" title="Fenêtre de la voie de garage : vitesses, durée de la manœuvre, noms">Régler le garage</button></div>' : ''; // onglet ouvert par un clic sur un train, qui peut cacher la voie
  // ── autres réglages de SITE (osmrides#53) : appareil de voie (onglet « Garage » et fenêtre du rail mobile), côté du quai (fenêtre du quai) ──
  const fx = v => v == null ? '—' : String(Math.round(v * 100) / 100).replace('.', ',');
  const ev = k => { try { return E('SITE.' + k); } catch (e) { return undefined; } };
  function garageHTML() {
    const SL = S.SL, kind = SKIND(), y = ev('yard');
    return [`<div class="note"><b>Appareil de voie et garage</b></div>`, ...[
      { p: ['yard', 'move', 'v'], l: 'Vitesse de l\'appareil', t: 'num', st: .1, d: 2.4, lim: SL.move.v, u: ' m/s' }, { p: ['yard', 'move', 'vc'], l: 'Vitesse du train sur l\'appareil', t: 'num', st: .1, d: .6, lim: SL.move.vc, u: ' m/s' }, { p: ['yard', 'move', 't'], l: 'Durée de la manœuvre', t: 'num', st: .5, d: 3, lim: SL.move.t, u: ' s' },
      { p: ['yard', 'devName'], l: 'Nom de l\'appareil (pupitre)', t: 'text', d: y.device === 'switch' ? 'Aiguillage' : 'Pont transbordeur' }, { p: ['yard', 'devLabel'], l: 'Nom dans une phrase', t: 'text', d: y.device === 'switch' ? 'l\'aiguillage' : 'le pont transbordeur' }].map(f => fieldHTML(f, kind))].join('');
  }
  function quaiSideHTML() { // valeur déduite réglable (corriger un cas particulier) : côté du quai d'embarquement (priorité GAME > SITE > déduction)
    const ded = (() => { try { return E('DEDUIT'); } catch (e) { return {}; } })(), dl = `${ded.loadSide === 1 ? 'côté +R de la voie' : ded.loadSide === -1 ? 'côté -R de la voie' : 'indécis'}`;
    return '<div class="note"><b>Côté du quai d\'embarquement</b></div>' + fieldHTML({ p: ['loadSide'], l: 'Côté du quai', t: 'enumn', o: [['1', 'côté +R de la voie'], ['-1', 'côté -R de la voie']], d: E('LS'), orig: `déduit : côté où arrive la file (${dl})` }, SKIND())
      + '<p class="note">Déduit par le moteur (côté où arrive la file) ; à corriger seulement pour un cas particulier.</p>';
  }
  function bindSite(B) {
    C().lier(B);
    for (const el of B.querySelectorAll('[data-modele]')) el.addEventListener('change', () => { if (el.value === '') return;
      siteChange(s => { const c = s.car = s.car || {}; for (const f of MOD_F) delete c[f]; Object.assign(c, modele(MODELES[+el.value][1])); }); });
    for (const el of B.querySelectorAll('[data-wagon]')) el.addEventListener('change', () => { if (el.value === 'classique') return setSite(['car', 'look'], el.value);
      siteChange(s => { const c = s.car = s.car || {}; for (const f of MOD_F) delete c[f]; Object.assign(c, modele(MODELES.find(m => m[1].look === el.value)[1])); }); });
    for (const el of B.querySelectorAll('[data-pl]')) el.addEventListener('change', () => { const v = el.value; // disposition des places et lap bars (placesHTML)
      if (el.dataset.pl === 'cols') return siteChange(s => { const c = s.car = s.car || {}, n = E('CSEATS'), r = Math.ceil(n / +v); c.cols = +v; delete c.rows; delete c.inline; delete c.abreast; // seule commande de la disposition
        const per = c.restraintPer || E('SITE.car.restraintPer'), g = c.group || E('SITE.car.group'); if (per === 'group' && !(g > 1 && g < r && r % g === 0)) { c.restraintPer = 'seat'; delete c.group; } }); // groupe devenu impossible : une lap bar par place
      siteChange(s => { const c = s.car = s.car || {}; if (v[0] === 'g') { c.restraintPer = 'group'; c.group = +v.slice(1); } else { c.restraintPer = v; delete c.group; } }); });
    for (const el of B.querySelectorAll('[data-plrev]')) el.onclick = () => siteChange(s => { const c = s.car; if (!c) return; if (el.dataset.plrev === 'cols') for (const f of ['cols', 'rows', 'inline', 'abreast']) delete c[f]; else { delete c.restraintPer; delete c.group; } });
    const trains = () => JSON.parse(JSON.stringify(E('SITE.trains')));
    const putTrains = (A, force) => { // couleurs, noms, usure : appliqués à chaud par le moteur (chaud.js) ; nombre de trains ou voie de garage : reconstruction discrète (état et vue gardés)
      const kept = force || (GM().site && GM().site.trains !== undefined); // déjà écrits dans le fichier : gardés même égaux à SITE (retrait = bouton « Origine »)
      siteChange(s => { if (!kept && same(A, SB().trains)) delete s.trains; else s.trains = A; }); };
    for (const el of B.querySelectorAll('.trow [data-tf]')) {
      if (el.dataset.tf === 'wear') { const lab = el.parentNode.querySelector('[data-wv]'); el.addEventListener('input', () => { if (lab) lab.textContent = el.value; }); }
      el.addEventListener('change', () => { const A = trains(), i = +el.closest('.trow').dataset.i, f = el.dataset.tf; let v = el.value;
        if (f === 'wear') v = clamp(Math.round(+v) || 0, 0, 100); else if (f === 'lane') { if (v === '') { delete A[i].lane; return putTrains(A); } v = Math.round(+v); }
        A[i][f] = v; putTrains(A); }); }
    const bw = B.querySelector('#bTWrite'); if (bw) bw.onclick = () => putTrains(trains(), true); // migration explicite : trains de SITE écrits tels quels
    for (const el of B.querySelectorAll('[data-tdel]')) el.onclick = () => { const A = trains(); A.splice(+el.dataset.tdel, 1); putTrains(A); };
    const bg = B.querySelector('#bTGar'); if (bg) bg.onclick = () => { const v = garee(); X.setSel({ t: 'rails', id: 'voie', nom: v.name }); X.openSel(); };
    const ba = B.querySelector('#bTAdd'); if (ba) ba.onclick = () => { if (trains().length >= tMax()) { panel(); return; } const A = trains(), l = A[A.length - 1], c = Object.assign({}, l, { name: 'Train ' + (A.length + 1), wear: 30 }); delete c.lane; A.push(c); putTrains(A); };
  }
  const piece = (id, titre, ordre, si, html) => ({ id, titre, ordre, si, html, bind: el => bindSite(el) });
  T2ZEditeur.section({ id: 'secSite',
    onglets(x) { X = x; const kind = SKIND();
      return [piece('gen', 'Général', 10, true, genHTML), piece('train', 'Train', 20, true, () => trainHTML() + garageBouton()), piece('trains', 'Trains', 30, true, trainsHTML),
        piece('look', 'Apparence', 40, kind === 'inverted' || kind === 'steel' || kind === 'bob', lookHTML), piece('phys', 'Physique', 50, true, physHTML),
        Object.assign(piece('garage', 'Garage', 60, !!ev('yard'), garageHTML), { hors: true }) /* appareil de voie : dans sa propre fenêtre (clic sur le rail mobile ou l'appareil, propriétaire 15/12), plus un onglet de « Attraction » */, Object.assign(piece('quai', 'Quai', 90, true, quaiSideHTML), { hors: true })].concat(FE() && FE().gare ? [{ id: 'gare', titre: 'Gare', ordre: 70, si: true, html: () => gareHTML(FE().gare), bind: () => fBind('St') }] : []); },
    contexte(x) { X = x; const c = { trainMax: tMax() }; try { c.depthMax = E('boardDepth().max'); c.blocs = E('BLK.length+1+(PSB?1:0)'); c.blk = E('BLK.length'); c.lanes = E('LANES.length'); } catch (e) { } return c; } }); // validation : nombre de trains au plus, borne des travées (selon le quai), zones de freinage (toutes ; blk : suivies d'un canton)
  T2ZEditeur.section({ id: 'depth', // travées d'attente : poignée (losange orange) et champ ajouté à la section « Zone d'attente du quai »
    hit(p, tol, x) { X = x; const D = dep(), q = depthH(D); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < tol) return { t: 'depth', m: 'depth' }; },
    drag(p, x) { X = x; const D = dep(); setDepth((p[0] - D.u.o[0]) * D.u.r[0] + (p[1] - D.u.o[1]) * D.u.r[1]); }, // profondeur = distance à la ligne des portillons
    draw(P, oc, x) { X = x; const sel = X.getSel();
    { const D = dep(), o = P(D.u.o[0], D.u.o[1]), q = P(...depthH(D)), on = sel && sel.t === 'depth'; // profondeur des travées : trait depuis la ligne des portillons, poignée carrée
      oc.strokeStyle = '#ff8a3d'; oc.lineWidth = on ? 2.5 : 1.6; oc.setLineDash(D.game ? [] : [4, 3]); oc.beginPath(); oc.moveTo(o[0], o[1]); oc.lineTo(q[0], q[1]); oc.stroke(); oc.setLineDash([]);
      oc.fillStyle = on ? '#ff8a3d' : '#fff'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.beginPath(); oc.moveTo(q[0], q[1] - 6); oc.lineTo(q[0] + 6, q[1]); oc.lineTo(q[0], q[1] + 6); oc.lineTo(q[0] - 6, q[1]); oc.closePath(); oc.fill(); oc.stroke();
      const t = 'travées ' + D.depth.toFixed(2).replace('.', ',') + ' m'; oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeText(t, q[0] + 9, q[1] - 7); oc.fillStyle = '#ff8a3d'; oc.fillText(t, q[0] + 9, q[1] - 7); }
    },
    selHTML(x) { X = x; const D = dep(); return `<div><b>Profondeur des travées d'attente</b> ${D.game ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">calcul auto</span>'}</div><div class="note">${D.depth.toFixed(2).replace('.', ',')} m depuis la ligne des portillons : ${D.rows} rang(s) par travée (calcul : ${D.calc.toFixed(2).replace('.', ',')} m). Glisser la poignée (losange orange) pour la régler.</div><p class="note">${esc(depthTxt(D))}</p><div class="row"><button id="bDepthAutoM" ${D.game ? '' : 'disabled'}>Revenir au calcul auto</button></div>`; },
    selBind(x) { X = x; const b = $('bDepthAutoM'); if (b) b.onclick = revertDepth; },
    // panneau de droite : plus de champ (propriétaire 08/12, « le max en modales ») : la profondeur se règle par la poignée, sa fenêtre s'ouvre aussi depuis celle du quai

    ed(x) { X = x; return { depth: () => dep(), depthPose: v => { setDepth(v); X.setSel({ t: 'depth' }); panel(); } }; } }); // accès de test (tools/editor-test.js ED.depth ; depthPose = poignée posée à v, comme la glisser)
  /* ── Freins et gare sur la carte (#57 point 4 ; modèle : « Rails mobiles », fenêtre modale commune #69) ──
     Chaque zone de freinage (Frein 1…n, toutes identiques : aucune n'est « finale ») est un tronçon du circuit au contour orange, et la gare son tronçon d'arrêt et son emprise
     (quai lu dans OSM, sinon SITE.stationPoly) ; clic = fenêtre avec les réglages que le moteur sait appliquer (freinsEd(), engine/montagnes-russes/zones.js), sans valeur à
     saisir : curseurs bornés (pas fixe), boutons de choix, « Origine ». Écrit GAME.site.zones.B<k> {trim:{v}, launch, stop, hold, drive}, GAME.site.catwalks.side.B<k>,
     GAME.site.stopBack, GAME.site.plat, GAME.site.station.drive (schema.js) ; clé absente = comportement d'origine. Priorité de clic la plus basse (après barrières, salle, zone d'attente, poignées). */
  let fz = null, fzT = 0, fkeep = null, fpan = null;
  const FE = () => { const t = Date.now(); if (!fz || t - fzT > 1000) { try { fz = E('freinsEd()'); } catch (e) { fz = null; } fzT = t; } return fz; };
  const fSel = () => { const s = X.getSel(); return s && s.t === 'freins' ? s : null; };
  const fId = () => { const s = X.getSel(); return s && s.t === 'freins' ? s.id : s && s.t === 'attr' && s.tab === 'gare' ? 'St' : null; }; // gare : onglet « Gare » de la fenêtre « Attraction »
  const fZone = id => { const F = FE(); return F && (id === 'St' ? F.gare : id === 'Lift' ? F.lift : F.zones.concat(F.rails || []).find(z => z.id === id) || (id === 'Rail' ? railLibre() : undefined)); };
  const fAll = F => F.zones.concat(F.lift ? [F.lift] : [], [F.gare], F.rails || []);
  const nearL = (L, p, w) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1e-9, t = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2, 0, 1);
    if (Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]) < w) return true; } return false; };
  const pip = (P, p) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const kmh = v => Math.round(v * 3.6);
  const vTxt = v => v > 0 ? fr1(v) + ' m/s (' + kmh(v) + ' km/h)' : '—';
  function fKeep() { fkeep = { sel: Object.assign({}, X.getSel()), open: X.modalOn() }; fz = null; }
  // valeur d'origine d'un réglage de zone : SITE.zones (zone, puis groupe B), sinon défaut du moteur (sans GAME)
  const zOrig = (z, k) => { const b = SB().zones || {}, q = k === 'trim' ? ['trim', 'v'] : [k], v = pth(b, [z.id].concat(q)), g = pth(b, ['B'].concat(q)), o = v !== undefined ? v : g !== undefined ? g : z.def[k]; return k === 'drive' || k === 'stop' ? !!o : +o || 0; };
  const zKey = k => k === 'trim' ? ['trim', 'v'] : [k];
  const zGame = (z, k) => pth(GM().site || {}, ['zones', z.id].concat(zKey(k)));
  const zCur = (z, k) => { const g = zGame(z, k); return g !== undefined ? (k === 'drive' || k === 'stop' ? !!g : +g) : zOrig(z, k); };
  function zSet(z, k, v) { fKeep(); const p = ['zones', z.id].concat(zKey(k));
    siteChange(s => { if (v === undefined || same(v, zOrig(z, k))) { delSite(s, p); if (k === 'trim' && s.zones && s.zones[z.id]) delete s.zones[z.id].trim; } else { let o = s; for (const q of p.slice(0, -1)) { if (!o[q] || typeof o[q] !== 'object') o[q] = {}; o = o[q]; } o[p[p.length - 1]] = v; } }); }
  // passerelle de service de la zone (même règle que la section « Attraction » pour le lift)
  const CWO = [['none', 'Aucune'], ['auto', 'Côté libre'], ['left', 'Gauche'], ['right', 'Droite'], ['both', 'Les deux']], nrmCw = v => v === 1 ? 'right' : v === -1 ? 'left' : v == null ? 'none' : v;
  const cwCur = id => nrmCw(pth(GM().site || {}, ['catwalks', 'side', id]) !== undefined ? pth(GM().site, ['catwalks', 'side', id]) : pth(SB(), ['catwalks', 'side', id]));
  function cwSet(id, v) { fKeep(); const p = ['catwalks', 'side', id], bs = pth(SB(), p), same0 = nrmCw(bs) === v;
    siteChange(s => { if (same0) delSite(s, p); else { s.catwalks = s.catwalks || {}; s.catwalks.side = s.catwalks.side || {}; s.catwalks.side[id] = v; } }); }
  /* Passerelle sur un rail ordinaire (propriétaire 31/12) : GAME.site.catwalks.rails = [{s:[a, b], side}] (abscisses d'origine). Clic sur un rail nu : fenêtre « Rail du circuit », choisir un côté
     pose CW_LONG m de passerelle autour du point cliqué ; ensuite, clic sur elle : ses deux bouts se tirent sur la carte ; « Aucune » la retire. */
  const CW_LONG = 20; // m, ESTIMÉ (longueur de départ)
  const cwRails = () => (pth(GM().site || {}, ['catwalks', 'rails']) || pth(SB(), ['catwalks', 'rails']) || []).map(o => JSON.parse(JSON.stringify(o)));
  const sPres = p => E(`(()=>{let b=0,m=1e9;for(let i=0;i<N;i++){const q=TR[i].p,d=Math.hypot(q.x-(${p[0]}),q.z-(${p[1]}));if(d<m&&!nivOff(lvAt(i*DS)||0)){m=d;b=i;}}return [b*DS,m];})()`); // [abscisse du jeu, distance]
  const railLibre = () => { const s = X.getSel(); return s && s.t === 'freins' && s.id === 'Rail' && s.s != null ? { id: 'Rail', name: 'Rail du circuit', s: s.s } : undefined; };
  function cwEcrire(R, id) { X.setSel(id ? { t: 'freins', id } : null); // sélection posée avant : gardée à chaud comme après une reconstruction
    if (id) fKeep(); else { fz = null; X.closeSel && X.closeSel(); }
    siteChange(o => { o.catwalks = o.catwalks || {}; if (R.length) o.catwalks.rails = R; else delSite(o, ['catwalks', 'rails']); }); }
  function cwRail(z, v) { const R = cwRails();
    if (z.id === 'Rail') { if (v === 'none') return; const Lg = E('L'), h = Math.min(CW_LONG, Lg / 2) / 2, inv = s => R2(E('PROF').inv(((s % Lg) + Lg) % Lg)); R.push({ s: [inv(z.s - h), inv(z.s + h)], side: v }); return cwEcrire(R, 'T' + (R.length - 1)); }
    const i = +z.id.slice(1); if (!R[i]) return; if (v === 'none') { R.splice(i, 1); return cwEcrire(R, null); } R[i].side = v; cwEcrire(R, z.id); }
  function railHTML(z) { const neuf = z.id === 'Rail', cur = neuf ? 'none' : z.side, bois = SKIND() === 'wood';
    return `<div><b>${esc(z.name)}</b></div><p class="note">${neuf ? 'Rail sans rôle particulier dans OSM. Une passerelle posée ici fait ' + CW_LONG + ' m, autour du point cliqué ; ses bouts se tirent ensuite sur la carte.' : 'Passerelle de ' + fr1(z.b - z.a) + ' m : tirer ses deux bouts (carrés blancs) sur la carte. « Aucune » la retire.'}</p>`
      + (bois ? '<div class="orig">passerelle et escaliers sans objet : une voie en bois n\'a pas de passerelle de service (la travée de 3 m en fait office)</div>' : choix('cw', 'Passerelle de service', CWO, cur, !neuf, 'côtés vus dans le sens de marche ; côté libre : le plus dégagé' + (SKIND() === 'bob' ? ' ; la gouttière y est étroite, comme sur les freins' : '')) + (neuf ? '' : escHTML(z))); }
  /* Escaliers d'évacuation d'une passerelle (propriétaire 31/12 ; engine/montagnes-russes/escaliers.js) : GAME.site.catwalks.stairs.<zone> ou catwalks.rails[i].stairs = [{s, type, side}] (abscisse d'origine).
     Fenêtre du lift, d'une zone ou d'une passerelle de rail : un choix de type par escalier (« Aucun » le retire), un dernier choix pour en ajouter un ; sur la carte, son rond blanc se tire le long de la passerelle. */
  const ESCO = [['none', 'Aucun'], ['ladder', 'Échelle'], ['straight', 'Droit, demi-tours'], ['spiral', 'Colimaçon']], escNom = t => (ESCO.find(o => o[0] === t) || ESCO[0])[1];
  const escBase = id => pth(SB(), ['catwalks', 'stairs', id]) || [], escRail = id => /^T\d+$/.test(id);
  const escLire = id => JSON.parse(JSON.stringify(escRail(id) ? (cwRails()[+id.slice(1)] || {}).stairs || [] : pth(GM().site || {}, ['catwalks', 'stairs', id]) || escBase(id)));
  function escEcrire(id, L) {
    if (escRail(id)) { const R = cwRails(), o = R[+id.slice(1)]; if (!o) return; if (L.length) o.stairs = L; else delete o.stairs; return cwEcrire(R, id); }
    fKeep(); siteChange(s => { if (same(L, escBase(id))) return delSite(s, ['catwalks', 'stairs', id]); s.catwalks = s.catwalks || {}; s.catwalks.stairs = s.catwalks.stairs || {}; s.catwalks.stairs[id] = L; }); }
  function escType(id, k, v) { const L = escLire(id);
    if (v === 'none') { if (!L[k]) return; L.splice(k, 1); } else if (L[k]) L[k].type = v;
    else { const q = E('CATW').proposer(id); if (!q) return; L.push({ s: q.s, type: v, side: q.side }); }
    escEcrire(id, L); }
  function escCote(id, k, v) { const L = escLire(id); if (L[k]) { L[k].side = v; escEcrire(id, L); } }
  function escHTML(z) { const I = z.esc; if (!I || !I.n) return ''; // pas de passerelle : pas d'escalier
    if (!I.ok && !I.L.length) return '<div class="fld" style="display:block"><div>Escaliers</div><div class="orig">sans objet : la passerelle est au niveau du sol</div></div>';
    const n = I.L.length;
    return I.L.map((o, k) => choix('esc' + k, 'Escalier ' + (n > 1 ? k + 1 : ''), ESCO, o.type, true, o.vu ? fr1(o.h) + ' m de haut ; son rond blanc se tire sur la carte, le long de la passerelle' : 'pas dessiné : la passerelle est ici au sol ou en tunnel ; tirer son rond blanc sur la carte')
        + (I.cotes ? choix('esd' + k, 'Côté', [['left', 'Gauche'], ['right', 'Droite']], o.side, true, 'dans le sens de marche') : '')).join('')
      + (n < S.ESC_N && I.ok ? choix('esc' + n, n ? 'Ajouter un escalier' : 'Escalier', ESCO, 'none', false, n ? '' : 'OSM ne le donne pas : dessiné seulement s\'il est réglé ici ; dimensions estimées') : ''); }
  let escTire = null; // escalier tiré : {id, k, s, side, x, z, h}
  const escSel = () => { const s = fSel(), z = s && fZone(s.id); return z && z.esc && z.esc.L.length ? z : null; };
  const escSous = p => { const z = escSel(); let b = null; if (z) for (const o of z.esc.L) { const d = Math.hypot(o.x - p[0], o.z - p[1]); if (d < 9 / E('cam').s && (!b || d < b.d)) b = { d, k: o.k }; } return b && { d: b.d, h: { t: 'freins', id: z.id, m: 'e' + b.k } }; };
  let cwTire = null; // bout tiré : {i, k (0 | 1), s}
  const cwBout = p => { const s = fSel(), z = s && /^T\d+$/.test(s.id) && fZone(s.id); if (!z) return null; const w = 9 / E('cam').s; for (const k of [0, 1]) { const q = k ? z.pts[z.pts.length - 1] : z.pts[0], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < w) return { d, h: { t: 'freins', id: z.id, m: 'b' + k } }; } return null; };
  const poignee = p => { const a = cwBout(p), b = escSous(p); return a && b ? (a.d < b.d ? a : b).h : (a || b || {}).h; }; // la plus proche du pointeur
  // ligne à curseur : libellé, valeur affichée (mise à jour en glissant), curseur borné à pas fixe, origine, bouton Origine de la ligne
  const rng = (key, lab, cur, mn, mx, st, txt, orig, mod, dis) => `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div><span>${lab}</span> : <b data-frv="${key}">${esc(txt(cur))}</b></div>
    <input type="range" data-fr="${key}" min="${mn}" max="${mx}" step="${st}" value="${clamp(cur, mn, mx)}" aria-label="${lab}"${dis ? ' disabled' : ''} style="width:100%">
    <div class="row" style="margin-top:2px;align-items:center"><span class="orig" style="flex:1">${orig}</span><button data-frev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div></div>`;
  const choix = (key, lab, opts, cur, mod, why) => `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div>${lab}</div><div class="row" role="group" aria-label="${lab}">${opts.map(([v, n, off]) => `<button data-fb="${key}" data-v="${v}" aria-pressed="${String(v) === String(cur)}"${off ? ' disabled title="' + esc(off) + '"' : ''}>${n}</button>`).join('')}</div>${why ? `<div class="orig">${why}</div>` : ''}</div>`;
  function zoneHTML(z) {
    const SL = S.SL, o = k => zOrig(z, k), c = k => zCur(z, k), m = k => zGame(z, k) !== undefined, any = !!pth(GM().site || {}, ['zones', z.id]) || pth(GM().site || {}, ['catwalks', 'side', z.id]) !== undefined || !!pth(GM().site || {}, ['catwalks', 'stairs', z.id]);
    const vo = v => v > 0 ? vTxt(v) : 'aucune limite', lo = (v, k) => v > 0 ? vTxt(v) : k === 'launch' ? 'vitesse d\'entrée du train' : 'aucune limite';
    const h = [`<div><b>${esc(z.name)}</b> ${any ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">réglages d\'origine</span>'}</div>`,
      `<p class="note">Zone de freinage (tronçon orange sur la carte). Comme toutes les zones de freinage, elle retient le train tant que la section suivante n'est pas libre. Les réglages ci-dessous valent en AUTO ; glisser un curseur, le jeu se recharge.</p>`,
      rng('trim', 'Vitesse limite', c('trim'), SL.zoneV[0], SL.zoneV[1], .5, vo, 'origine : ' + lo(o('trim'), 'trim') + ' ; le train est ramené à cette vitesse dans la zone', m('trim')),
      rng('launch', 'Vitesse de lancement', c('launch'), SL.zoneV[0], SL.zoneV[1], .5, v => v > 0 ? vTxt(v) : 'vitesse d\'entrée du train', 'origine : ' + lo(o('launch'), 'launch') + ' ; vitesse de relance d\'un train arrêté (au plus la vitesse limite)' + (drvCur({ id: z.id }).v > 0 ? ' ; remplacée par la vitesse d\'entraînement' : ''), m('launch'), drvCur({ id: z.id }).v > 0),
      choix('stop', 'Arrêt obligatoire', [[true, 'Oui'], [false, 'Non']], c('stop'), m('stop'), 'origine : ' + (o('stop') ? 'oui' : 'non') + ' ; non : le train ne s\'arrête que si la section suivante est occupée'),
      rng('hold', 'Temps d\'arrêt', c('hold'), SL.zoneHold[0], Math.max(30, c('hold')), .5, v => fr1(v) + ' s', 'origine : ' + fr1(o('hold')) + ' s ; avec l\'arrêt obligatoire seulement', m('hold'), !c('stop')),
      drvHTML({ id: z.id }, z.raccord),
      SKIND() === 'wood' ? `<div class="fld" style="display:block"><div>Passerelle de service et escaliers</div><div class="orig">sans objet : une voie en bois n'a pas de passerelle de service (la travée de 3 m en fait office)</div></div>` : choix('cw', 'Passerelle de service', CWO, cwCur(z.id), pth(GM().site || {}, ['catwalks', 'side', z.id]) !== undefined, 'OSM ne la donne pas : dessinée seulement si elle est réglée ici ; côtés vus dans le sens de marche ; côté libre : le plus dégagé') + escHTML(z),
      `<div class="row"><button id="bFRev" ${any ? '' : 'disabled'} title="Revenir aux réglages d'origine de cette zone">Origine</button></div>`];
    return h.join('');
  }
  /* Entraînement d'une zone de freinage ou de la gare (propriétaire 11/12 : « choisir roues ou lift sur les zones de frein et la station ») : liste Aucun (frein seul) / Roues de traction /
     Lift à chaîne, vitesse et accélération par curseurs bornés (ESTIMÉS) ; écrit GAME.site.zones.B<k>.drive ou GAME.site.station.drive (false | 'tyre' | 'chain' | {type, v, a}) ;
     normalisé par le moteur (drvCfg, zones.js : true = roues sans vitesse réglée, comportement d'avant). Le lift garde sa fenêtre (type Chaîne / Roues, inchangé). Appliqué à chaud. */
  const DRVO = [['auto', 'Non précisé'], ['none', 'Aucun (frein seul)'], ['tyre', 'Roues de traction'], ['chain', 'Lift à chaîne']], DRVN = { none: 'aucun', tyre: 'roues de traction', chain: 'chaîne' };
  const drvPath = q => q.gare ? ['station', 'drive'] : ['zones', q.id, 'drive'];
  const drvOrigRaw = q => { const b = SB(); if (q.gare) { const v = pth(b, ['station', 'drive']); return v !== undefined ? v : pth(b, ['zones', 'St', 'drive']); }
    const v = pth(b, ['zones', q.id, 'drive']), g = pth(b, ['zones', 'B', 'drive']); return v !== undefined ? v : g; }; // undefined : non précisé (le jeu relance les trains comme avant, aucune roue dessinée)
  const drvRaw = q => { const g = pth(GM().site || {}, drvPath(q)); return g !== undefined ? g : drvOrigRaw(q); };
  const drvN = d => E('drvCfg(' + JSON.stringify(d === undefined ? true : d) + ')'), drvCur = q => drvN(drvRaw(q));
  function drvHTML(q, raccord) {
    const F = FE().drv, cur = drvCur(q), or = drvN(drvOrigRaw(q)), g = pth(GM().site || {}, drvPath(q)), mod = g !== undefined, gv = g && typeof g === 'object', kmh2 = v => fr1(v) + ' m/s (' + kmh(v) + ' km/h)';
    const h = [choix('drive', 'Entraînement', DRVO.map(([v, n]) => [v, n, v === 'none' && raccord ? 'Zone de raccordement du garage : ses moteurs conduisent les trains vers l\'appareil' : '']), drvRaw(q) === undefined ? 'auto' : cur.type, mod,
      drvOrigRaw(q) === undefined ? 'origine : non précisé (OSM ne le dit pas) ; les trains repartent, sans roue ni chaîne dessinée' : 'origine : ' + DRVN[or.type] + (or.type !== 'none' && !or.v ? ' sans vitesse réglée (' + (q.gare ? 'départ et approche d\'origine' : 'relance à la vitesse de lancement ou d\'entrée') + ')' : or.v ? ' à ' + kmh2(or.v) : '')
      + (cur.type === 'tyre' ? ' ; roues : pneus motorisés qui pincent le train et le ramènent à leur vitesse' : cur.type === 'chain' ? ' ; chaîne à taquets : tire le train jusqu\'à sa vitesse (un train plus rapide passe dessus), anti-recul' : ' ; frein seul : pas de moteurs' + (q.gare ? '' : ', au pupitre AVANCER desserre seulement le frein')))];
    if (cur.type !== 'none') { const D = F.def[cur.type];
      h.push(rng('dv', 'Vitesse d\'entraînement', cur.v || D.v, F.vl[0], F.vl[1], .5, kmh2, cur.v ? 'défaut ' + (cur.type === 'tyre' ? 'des roues' : 'de la chaîne') + ' : ' + kmh2(D.v) + ' (ESTIMÉ) ; en AUTO, ' + (q.gare ? 'au départ du train' : 'le train est entraîné dans la zone puis relâché') : 'non réglée : comportement d\'origine ; glisser pour régler', gv && 'v' in g));
      h.push(rng('da', 'Accélération', cur.acc || D.acc, F.al[0], F.al[1], .5, v => fr1(v) + ' m/s²', 'défaut : ' + fr1(D.acc) + ' m/s² (ESTIMÉ)', gv && 'a' in g, !cur.v)); }
    return h.join(''); }
  // k = 'type' (valeur de la liste), 'v' ou 'a' (curseur ; undefined = Origine de la ligne) ; valeur égale à l'origine = retirée
  function drvSet(q, k, v) { fKeep(); const p = drvPath(q), o0 = drvOrigRaw(q), ty = drvCur(q).type;
    siteChange(s => { const g = pth(s, p); let n;
      if (k === 'type') n = v === 'auto' ? undefined : v === 'none' ? false : v === 'tyre' ? true : v; // roues : sans vitesse réglée (fonctionnement inchangé) tant que le curseur n'a pas bougé
      else { const o = g && typeof g === 'object' ? Object.assign({}, g) : { type: ty }; if (v === undefined) delete o[k]; else o[k] = v; n = o.v === undefined && o.a === undefined ? (o.type === 'tyre' ? true : o.type) : o; }
      if (n === undefined || same(n, o0)) delSite(s, p); else { let w = s; for (const f of p.slice(0, -1)) { if (!w[f] || typeof w[f] !== 'object') w[f] = {}; w = w[f]; } w[p[p.length - 1]] = n; } }); }
  // fenêtre du lift (propriétaire 08/12 : « je ne peux pas cliquer sur le lift ») : ce que le moteur en sait (tronçon lu dans OSM, chaîne, commande au pupitre) et son seul réglage, la passerelle de service
  function liftHTML(z) { // type (chaîne / roues de traction) et vitesse (propriétaire 10/12) : GAME.site.lift {type, v}, appliqués à chaud (chaud.js)
    const lo = pth(GM().site || {}, ['lift']) || {}, lb = pth(SB(), ['lift']) || {}, m = pth(GM().site || {}, ['catwalks', 'side', 'Lift']) !== undefined || !!pth(GM().site || {}, ['catwalks', 'stairs', 'Lift']) || Object.keys(lo).length > 0, kmh2 = v => fr1(v) + ' m/s (' + kmh(v) + ' km/h)';
    const ty = z.type, R = ty === 'tyre', dv = z.def[ty].v, ob = lb.type === 'tyre' ? 'roues de traction' : 'chaîne', mv = lo.v !== undefined;
    return [`<div><b>Lift</b> ${m ? '<span class="tag t-ovr">réglé</span>' : '<span class="tag t-osm">OSM</span>'}</div>`,
      `<p class="note">Montée lue dans OSM (<code>roller_coaster:track=lift_hill</code>) : ${fr1(Math.round((z.b - z.a) * 10) / 10)} m de voie. Elle se modifie dans OSM. OSM n'a pas de tag documenté pour le type de lift : chaîne par défaut.</p>`,
      choix('lt', 'Type de lift', [['chain', 'Chaîne'], ['tyre', 'Roues de traction']], ty, lo.type !== undefined, 'origine : ' + ob + (R ? ' ; roues : pneus motorisés qui pincent le train, pas de chaîne ni d\'anti-retour' : ' ; chaîne à taquets, cliquetis des anti-retours')),
      rng('lv', 'Vitesse du lift', z.v, z.vl[0], z.vl[1], .5, kmh2, 'défaut ' + (R ? 'des roues : ' + kmh2(dv) + ' (ESTIMÉ)' : 'de la chaîne : ' + kmh2(dv)), mv),
      `<p class="note">Au pupitre : AUTO, ${R ? 'les roues démarrent' : 'la chaîne démarre'} quand un train est à ${z.avance} m du pied du lift et s'arrête${R ? 'nt' : ''} ${z.apres} s après son départ ; MANU, marche / arrêt. Un seul train sur le lift ; il attend en haut tant que la zone suivante est occupée.</p>`,
      SKIND() === 'wood' ? `<div class="fld" style="display:block"><div>Passerelle de service et escaliers</div><div class="orig">sans objet : une voie en bois n'a pas de passerelle de service (la travée de 3 m en fait office)</div></div>` : choix('cw', 'Passerelle de service', CWO, cwCur('Lift'), pth(GM().site || {}, ['catwalks', 'side', 'Lift']) !== undefined, 'OSM ne la donne pas : dessinée seulement si elle est réglée ici ; côtés vus dans le sens de marche ; côté libre : le plus dégagé') + escHTML(z),
      `<div class="row"><button id="bFRev" ${m ? '' : 'disabled'} title="Revenir au réglage d'origine du lift">Origine</button></div>`].join('');
  }
  // lift : type et vitesse dans GAME.site.lift ; valeur égale à l'origine (SITE.lift, sinon chaîne / défaut du type) = retirée ; changer de type remet la vitesse au défaut du type
  function liftSet(k, v) { fKeep(); const lb = pth(SB(), ['lift']) || {};
    siteChange(s => { const o = Object.assign({}, s.lift || {});
      if (k === 'type') { o.type = v; delete o.v; if (v === (lb.type || 'chain')) delete o.type; }
      else if (v === undefined) delete o.v; else { o.v = v; const t = o.type || lb.type || 'chain'; if (lb.v === undefined && Math.abs(v - E('LIFT_DEF')[t].v) < 1e-6 || v === lb.v) delete o.v; }
      if (Object.keys(o).length) s.lift = o; else delete s.lift; }); }
  const PLATF = [['load', 'Profondeur du quai d\'embarquement'], ['exit', 'Profondeur du quai de sortie'], ['back', 'Quai derrière le dernier wagon'], ['front', 'Quai devant le premier wagon']];
  const PLAT0 = { load: 7.9, exit: 0, back: .1, front: 1.6 }; // défauts du moteur (quai.js, ESTIMÉS)
  function gareHTML(g) {
    const SL = S.SL, ov = GM().site || {}, sv = (p, d) => { const v = pth(ov, p); if (v !== undefined) return v; const b = pth(SB(), p); return b !== undefined ? b : d; }, mod = p => pth(ov, p) !== undefined;
    const ob = p => { const b = pth(SB(), p); return b !== undefined ? b : null; }, any = ov.stopBack !== undefined || ov.plat !== undefined || ov.station !== undefined, osm = g.osm;
    const pl = (() => { try { return E('SITE.plat') || {}; } catch (e) { return {}; } })();
    return [`<div><b>${esc(g.name)}</b> ${any ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">réglages d\'origine</span>'}</div>`,
      `<p class="note">Zone d'attente du circuit où les trains se chargent (tronçon orange : le train arrêté${g.poly ? ' ; emprise : ' + (osm ? 'quai lu dans OSM' : 'gare de SITE') : ''}). Départ : bouton Départ du pupitre.</p>`,
      drvHTML({ id: 'St', gare: true }),
      `<p class="note">Entraînement de la gare (transfert, lancement) : en AUTO, le train quitte la gare entraîné à sa vitesse jusqu'à ce que sa queue l'ait quittée ; il approche du quai au plus à cette vitesse. Départ : bouton Départ du pupitre.</p>`,
      rng('stopBack', 'Arrêt avant la fin de la gare', sv(['stopBack'], 0), SL.stopBack[0], SL.stopBack[1], .5, v => fr1(v) + ' m', 'origine : ' + fr1(ob(['stopBack']) || 0) + ' m' + (g.poly ? ' ; avec une emprise de quai, le train s\'arrête le long du quai' : ''), mod(['stopBack'])),
      osm ? `<p class="note">Profondeurs du quai lues dans OSM (zone railway=platform) : ${PLATF.map(([k, l]) => l.toLowerCase() + ' ' + fr1(pl[k] || 0) + ' m').join(', ')}. Elles se règlent en modifiant la zone dans OSM.</p>`
        : PLATF.map(([k, l]) => rng('plat.' + k, l, sv(['plat', k], PLAT0[k]), SL.plat[k][0], SL.plat[k][1], .1, v => fr1(v) + ' m', 'origine : ' + fr1(ob(['plat', k]) != null ? ob(['plat', k]) : PLAT0[k]) + ' m' + (ob(['plat', k]) == null ? ' (défaut du moteur, ESTIMÉ)' : ''), mod(['plat', k]))).join(''),
      `<p class="note">Sur la carte : zone d'attente du quai (jaune) et profondeur des travées (losange orange) ; un quai plus court réduit la profondeur maximale des travées.</p>`,
      `<div class="row"><button id="bFArea">Zone d'attente du quai</button><button id="bFDepth">Travées d'attente</button><button id="bFRev" ${any ? '' : 'disabled'} title="Revenir aux réglages d'origine de la gare">Origine</button></div>`].join('');
  }
  function fBind(id) {
    const z = id && fZone(id); if (!z) return; const B = $('selBox'), gare = id === 'St', lift = id === 'Lift', dq = gare ? { id: 'St', gare: true } : { id: z.id };
    for (const el of B.querySelectorAll('[data-fr]')) {
      const k = el.dataset.fr, lab = B.querySelector(`[data-frv="${k}"]`), fmt = k === 'trim' || k === 'launch' || k === 'lv' || k === 'dv' ? vTxt : k === 'hold' ? v => fr1(v) + ' s' : k === 'da' ? v => fr1(v) + ' m/s²' : v => fr1(v) + ' m';
      el.oninput = () => { if (lab) lab.textContent = fmt(+el.value); };
      el.onchange = () => { const v = +el.value; if (k === 'lv') liftSet('v', v); else if (k === 'dv' || k === 'da') drvSet(dq, k === 'dv' ? 'v' : 'a', v); else if (gare) { fKeep(); setSite(k.split('.'), v); } else zSet(z, k, v); };
    }
    for (const el of B.querySelectorAll('[data-frev]')) el.onclick = () => { const k = el.dataset.frev; if (k === 'lv') return liftSet('v', undefined); if (k === 'dv' || k === 'da') return drvSet(dq, k === 'dv' ? 'v' : 'a', undefined); fKeep(); if (gare) siteChange(o => delSite(o, k.split('.'))); else zSet(z, k, undefined); };
    for (const el of B.querySelectorAll('[data-fb]')) el.onclick = () => { const k = el.dataset.fb, v = el.dataset.v; if (/^es[cd]\d+$/.test(k)) (k[2] === 'c' ? escType : escCote)(z.id, +k.slice(3), v); else if (k === 'cw') /^(Rail|T\d+)$/.test(z.id) ? cwRail(z, v) : cwSet(z.id, v); else if (k === 'lt') liftSet('type', v); else if (k === 'drive') drvSet(dq, 'type', v); else zSet(z, k, v === 'true'); };
    const rv = $('bFRev'); if (rv) rv.onclick = () => { fKeep(); siteChange(o => { if (lift) { delSite(o, ['catwalks', 'side', 'Lift']); delSite(o, ['catwalks', 'stairs', 'Lift']); delete o.lift; } else if (gare) { delete o.stopBack; delete o.plat; delete o.station; } else { delSite(o, ['zones', z.id]); delSite(o, ['catwalks', 'side', z.id]); delSite(o, ['catwalks', 'stairs', z.id]); } }); };
    const ba = $('bFArea'); if (ba) ba.onclick = () => { X.setSel({ t: 'area' }); X.openSel(); };
    const bd = $('bFDepth'); if (bd) bd.onclick = () => { X.setSel({ t: 'depth' }); X.openSel(); };
  }
  function fShow(id) { const z = fZone(id); if (!z) return; const m = z.pts[Math.floor(z.pts.length / 2)]; X.focus(m[0], m[1]); if (id === 'St') return X.attr('gare'); X.setSel({ t: 'freins', id }); panel(); X.openSel(); } // gare : fenêtre « Attraction », onglet « Gare »
  // train visible sous le clic, garage compris (propriétaire, 31/12) ; dans une zone de freinage, un lift ou la gare, l'objet garde le clic (gare : même fenêtre, onglet « Gare »).
  // La voie de garage cachée par un train se règle depuis sa fenêtre : bouton « Régler le garage »
  const trainSous = (p, tol) => { const i = E(`(()=>{let b=-1,m=Math.max(1.1,${tol * .6});for(const t of trains)for(let k=0;k<NCARS;k++){if(NIVM.size&&nivOff(nivCar(t,k)))continue;const f=carFrame(t,k,mkF())||0,q=f.p||[];const d=Math.hypot(q.x-(${p[0]}),q.z-(${p[1]}));if(d<m){m=d;b=t.i;}}return b;})()`); return i; };
  T2ZEditeur.section({ id: 'freins',
    hit(p, tol, x) { X = x; const F = FE(); { const b = F && poignee(p); if (b) return b; } if (!F || trainSous(p, tol) < 0) return; const w = Math.max(tol, 1.2); if (F.zones.concat(F.lift || [], F.gare || [], F.rails || []).some(z => z.pts && nearL(z.pts, p, w))) return; return { t: 'freins', id: 'Train', m: 't', p }; },
    hitBas(p, tol, x) { X = x; const F = FE(); if (!F) return; const w = Math.max(tol, 1.2), vu = z => E('nivVus')(z.pts, z.niv).some(R => nearL(R, p, w)); // niveau masqué : pas de clic (engine/noyau/niveaux.js) // priorité la plus basse : après les poignées, barrières, salle, zone d'attente
      for (const z of (F.rails || []).concat(F.zones)) if (vu(z)) return { t: 'freins', id: z.id, m: 'z', p };
      if (F.lift && vu(F.lift)) return { t: 'freins', id: 'Lift', m: 'l', p };
      if (vu(F.gare)) return { t: 'freins', id: 'St', m: 'g', p };
      if (JSON.parse(E('JSON.stringify(trains.filter(t=>t.st!=="garage").map(t=>[0,.25,.5,.75,1].map(k=>{const p=frameAt((t.s-VL*k+L)%L,mkF()).p;return [p.x,p.z];})))')).some(Q => nearL(Q, p, w))) return { t: 'freins', id: 'Train', m: 't', p }; // train hors d'une zone
      if (F.gare.poly && pip(F.gare.poly, p)) return { t: 'freins', id: 'St', m: 'gp', p }; }, // emprise de la gare : après le quai (editor.js hit)
    hitFond(p, tol, x) { X = x; if (!FE()) return; const q = sPres(p); if (q[1] < Math.max(tol, 1.2) && !E(`inTunS(${q[0]})||MVS.some(r=>dnS(r.a,${q[0]})<=r.b-r.a)`)) return { t: 'freins', id: 'Rail', m: 'r', s: q[0], p }; }, // rail nu : y poser une passerelle (jamais en tunnel : le clic va au tunnel)
    drag(p, x, d) { X = x; if (d && /^e\d+$/.test(d.m)) { const q = E('CATW').suivre(d.id, p[0], p[1]); if (q) escTire = Object.assign({ id: d.id, k: +d.m.slice(1) }, q); return; } // escalier : suit sa passerelle
      if (d && /^b[01]$/.test(d.m)) { const k = +d.m[1], z = fZone(d.id), q = sPres(p); if (!z) return; const Lg = E('L'), o = k ? z.a : z.b, lg = k ? ((q[0] - o) % Lg + Lg) % Lg : ((o - q[0]) % Lg + Lg) % Lg;
      if (lg >= 2 && lg < Lg / 2) cwTire = { i: +d.id.slice(1), k, s: q[0] }; return; } // bout d'une passerelle : suit la voie, 2 m au moins
      const s = fSel(); if (!fpan) { fpan = s && s.p ? s.p : p; E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = E('cam'); c.x -= p[0] - fpan[0]; c.z -= p[1] - fpan[1]; }, // glisser sur une zone : déplace la carte
    end(d, x) { X = x; fpan = null; if (escTire) { const t = escTire, L = escLire(t.id); escTire = null; if (L[t.k]) { L[t.k].s = t.s; L[t.k].side = t.side; escEcrire(t.id, L); } return; } if (cwTire) { const t = cwTire, R = cwRails(); cwTire = null; if (R[t.i]) { R[t.i].s[t.k] = R2(E('PROF').inv(t.s)); cwEcrire(R, 'T' + t.i); } } },
    tap(d, x) { X = x; fpan = null; if (d.id === 'St') X.setSel({ t: 'attr', tab: 'gare' }); if (d.id === 'Train') X.setSel({ t: 'attr', tab: 'train' }); }, // clic sur la gare (tronçon d'arrêt ou emprise) : fenêtre « Attraction », onglet « Gare »
    draw(P, oc, x) { X = x; const F = FE(); if (!F) return; const s = fId(), sc = E('cam').s;
      const line = (L, col, a, w, dash) => { const Q = L.map(q => P(q[0], q[1])); oc.lineCap = 'butt'; oc.setLineDash(dash || []); oc.strokeStyle = col; oc.globalAlpha = a; oc.lineWidth = w; oc.beginPath(); Q.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1; oc.setLineDash([]); return Q; };
      const tag = (q, t, col) => { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(t, q[0] + 8, q[1] - 6); oc.fillStyle = col; oc.fillText(t, q[0] + 8, q[1] - 6); };
      const W0 = Math.max(3, 1.1 * sc);
      for (const z of fAll(F)) { const on = s === z.id;
        if (z === F.gare && z.poly && on) line(z.poly.concat([z.poly[0]]), '#f2c14e', .8, 1.5, [6, 4]);
        const Q = line(z.pts, on ? '#f2c14e' : '#d08a3a', on ? .75 : .45, W0 * (on ? 1 : .8)); if (on) line(z.pts, '#fff', 1, W0 * .25);
        if (sc > 2.2 || on) tag(Q[Math.floor(Q.length / 2)], z.name, on ? '#f2c14e' : '#e0a060'); }
      { const z = s && /^T\d+$/.test(s) && fZone(s); if (z) { const pt = v => { const q = E(`(()=>{const p=frameAt(${v},mkF()).p;return [p.x,p.z];})()`); return P(q[0], q[1]); }, B = [pt(z.a), pt(z.b)]; // bouts à tirer
        if (cwTire && 'T' + cwTire.i === z.id) { B[cwTire.k] = pt(cwTire.s); const a = cwTire.k ? z.a : cwTire.s, b = cwTire.k ? cwTire.s : z.b, Lg = E('L'), lg = ((b - a) % Lg + Lg) % Lg, Q = [];
          for (let u = 0; u <= lg; u += 1) Q.push(E(`(()=>{const p=frameAt(${(a + u) % Lg},mkF()).p;return [p.x,p.z];})()`)); line(Q, '#f2c14e', .9, W0 * .6); tag(B[cwTire.k], fr1(lg) + ' m', '#f2c14e'); }
        for (const q of B) { oc.fillStyle = '#fff'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.fillRect(q[0] - 4.5, q[1] - 4.5, 9, 9); oc.strokeRect(q[0] - 4.5, q[1] - 4.5, 9, 9); } } }
      { const z = escSel(); if (z) for (const o of z.esc.L) { const t = escTire && escTire.id === z.id && escTire.k === o.k ? escTire : o, c = P(t.x, t.z); // escaliers à tirer
        oc.fillStyle = '#fff'; oc.strokeStyle = '#0b1120'; oc.lineWidth = 1.5; oc.beginPath(); oc.arc(c[0], c[1], 5.5, 0, 7); oc.fill(); oc.stroke(); tag(c, escNom(o.type) + ' ' + fr1(t.h) + ' m', t === escTire ? '#f2c14e' : '#fff'); } }
      { const z = railLibre(); if (z) { const q = E(`(()=>{const p=frameAt(${z.s},mkF()).p;return [p.x,p.z];})()`), c = P(q[0], q[1]); oc.strokeStyle = '#f2c14e'; oc.lineWidth = 2; oc.beginPath(); oc.arc(c[0], c[1], 8, 0, 7); oc.stroke(); } } },
    selHTML(x) { X = x; const s = fSel(), z = s && fZone(s.id); return !z ? '<span class="err">Zone introuvable.</span>' : s.id === 'St' ? gareHTML(z) : s.id === 'Lift' ? liftHTML(z) : /^(Rail|T\d+)$/.test(s.id) ? railHTML(z) : zoneHTML(z); },
    selBind(x) { X = x; const s = fSel(); fBind(s && s.id); },
    panel(x) { X = x; fz = null; fpan = null; // sélection rendue après une reconstruction
      if (fkeep && !X.getSel()) { const k = fkeep; fkeep = null; if (k.sel && k.sel.t && (k.sel.t !== 'freins' || fZone(k.sel.id))) { X.setSel(k.sel); if (k.open) X.openSel(); } } fkeep = null; },
    ed(x) { X = x; return { freins: { info: () => (fz = null, FE()), show: id => fShow(id), cur: (id, k) => zCur(fZone(id), k), orig: (id, k) => zOrig(fZone(id), k) } }; } });
})();
