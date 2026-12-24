'use strict';
/* Sections de l'éditeur propres aux montagnes russes (docs/ARCHITECTURE.md D8, D9, D14) : « Attraction » (GAME.site : sous-type, wagons, trains, couleurs de la voie,
   physique) et profondeur des travées d'attente (GAME.board.depth : poignée sur la carte, champ dans la section « Zone d'attente du quai »).
   Chargé par editor/ed/ (GET /api/couches) ; X = outils de l'éditeur (cadre du jeu, brouillon, panneau, rechargement, sélection). */
(function () {
  let X = null; const S = window.T2ZSchema, $ = id => document.getElementById(id), E = s => X.E(s), GM = () => X.GM(), esc = s => X.esc(s), draft = () => X.draft(), panel = () => X.panel(), reloadPreview = () => X.reloadPreview();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R2 = v => Math.round(v * 100) / 100;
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
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgbHex = a => '#' + a.map(c => ('0' + clamp(Math.round(c), 0, 255).toString(16)).slice(-2)).join('');
  const SF = { // champs : chemin, libellé, type, défaut si SITE n'en donne pas (ESTIMÉ = valeur du moteur) ; nombres : curseurs bornés à pas fixe (aucune valeur à saisir)
    car: [{ p: ['car', 'len'], l: 'Longueur d\'un wagon', t: 'num', st: .05, d: null, u: ' m' }, { p: ['car', 'n'], l: 'Wagons par train', t: 'int', d: null }, { p: ['car', 'seats'], l: 'Places par wagon', t: 'int', d: 2 },
      { p: ['car', 'restraint'], l: 'Sécurités', t: 'enum', o: [['lapbar', 'lapbars'], ['otsr', 'harnais'], ['belt', 'ceintures']] },
      { p: ['car', 'w'], l: 'Largeur d\'un wagon', t: 'num', st: .01, d: 1.24, lim: S.SL.w, u: ' m' }, { p: ['car', 'pitch'], l: 'Écart entre deux places en ligne', t: 'num', st: .05, d: null, dv: () => R2(E('Math.abs(seatOff(0)[0]-seatOff(S_COLS)[0])')), lim: S.SL.pitch, u: ' m', orig: 'calculé (places réparties sur la longueur du wagon)' }],
    phys: [{ p: ['phys', 'roll'], l: 'Roulement (frottement)', t: 'num', st: .005, d: .098 }, { p: ['phys', 'drag'], l: 'Traînée (air)', t: 'num', st: .0001, d: .0006 }, { p: ['phys', 'vmin'], l: 'Vitesse minimale', t: 'num', st: .5, d: 3, u: ' m/s' }],
  };
  const lim = p => { const L = S.SL[p[1]]; return L ? { min: L[0], max: L[1] } : {}; };
  const frn = v => String(+(+v).toFixed(6)).replace('.', ','); // valeur affichée d'un curseur (virgule décimale)
  function effRestraint() { return E('RES_KIND'); }
  function fieldHTML(f, kind) {
    const p = f.p, key = p.join('.'), ov = pth(GM().site || {}, p), base = pth(SB(), p), mod = ov !== undefined;
    let eff = mod ? ov : base !== undefined ? base : f.d; if (f.p[1] === 'restraint') eff = ov !== undefined ? ov : base !== undefined ? base : effRestraint();
    const o = base !== undefined ? base : f.orig != null ? f.orig : (f.d != null ? f.d + ' (défaut du moteur)' : f.p[1] === 'restraint' ? 'défaut du type' : '');
    const og = `<span class="orig" title="Valeur d'origine de SITE">origine : ${esc(typeof o === 'object' ? JSON.stringify(o) : o)}</span>`, rv = `<button data-rev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button>`;
    let ctl;
    if (f.t === 'num' || f.t === 'int') { // curseur borné à pas fixe (propriétaire : WYSIWYG, aucune valeur à saisir) ; valeur affichée à côté du libellé
      const L = f.lim ? { min: f.lim[0], max: f.lim[1] } : lim(p), st = f.st || 1, v = eff == null ? (f.dv ? f.dv() : L.min) : eff;
      return `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div><span>${f.l}</span> : <b data-pv="${key}">${frn(v)}${f.u || ''}</b></div>`
        + `<input data-p="${key}" data-t="${f.t}" data-u="${f.u || ''}" type="range" min="${L.min}" max="${L.max}" step="${st}" value="${clamp(v, L.min, L.max)}" aria-label="${f.l}" style="width:100%">`
        + `<div class="row" style="margin-top:2px;align-items:center">${og.replace('class="orig"', 'class="orig" style="flex:1"')}${rv}</div></div>`; }
    if (f.t === 'enum' || f.t === 'enumn') return listeHTML(f.l, `<select data-p="${key}" data-t="${f.t}">${f.o.map(([v, n]) => `<option value="${v}"${String(v) === String(eff) ? ' selected' : ''}>${n}</option>`).join('')}</select>`, og, rv, mod);
    if (f.t === 'bool') ctl = `<input data-p="${key}" data-t="bool" type="checkbox"${eff ? ' checked' : ''}>`;
    else ctl = `<input data-p="${key}" data-t="txt" type="text" maxlength="${S.SL.txt}" value="${esc(eff == null ? '' : eff)}" style="width:100%">`;
    return `<div class="fld${mod ? ' mod' : ''}"><span>${f.l}</span>${ctl}${og}${rv}</div>`;
  }
  // liste de choix : libellé au-dessus, liste sur toute la largeur (libellés longs lisibles), origine et bouton « Origine » dessous (même mise en page que les curseurs)
  const listeHTML = (l, sel, og, rv, mod) => `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div><span>${l}</span></div>${sel.replace('<select ', '<select style="width:100%;min-height:32px" ')}`
    + `<div class="row" style="margin-top:2px;align-items:center">${og.replace('class="orig"', 'class="orig" style="flex:1"')}${rv}</div></div>`;
  function colorHTML(p, l, cur, base, mod, rgb) {
    const key = p.join('.'), hex = rgb ? rgbHex(cur) : cur;
    return `<div class="fld${mod ? ' mod' : ''}"><span>${l}</span><input data-p="${key}" data-t="${rgb ? 'rgb' : 'col'}" type="color" value="${hex}"><span class="orig">origine : ${base === undefined ? 'défaut du type' : esc(rgb ? rgbHex(base) : base)}</span><button data-rev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`;
  }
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
    ['Coccinelle : 6 wagons au plus, 2 places côte à côte', { n: 6, seats: 2, cols: 2, len: 1.5, restraint: 'lapbar', restraintPer: 'row', look: 'coccinelle' }],
    ['Train en bois : 6 wagons au plus, 2 places côte à côte', { n: 6, seats: 2, cols: 2, len: 1.5, restraint: 'lapbar', restraintPer: 'row', look: 'bois' }],
    ['Voiture seule : 4 places', { n: 1, seats: 4, cols: 2, len: 2.2 }]];
  const MOD_F = ['n', 'seats', 'cols', 'len', 'restraint', 'restraintPer', 'group', 'rows', 'inline', 'abreast', 'look'];
  // modèle posé : pas plus de wagons que la gare n'en contient (marge 1 m, comme à la création)
  const modele = m => { let g = 0; try { g = E('TAG.st1-TAG.st0'); } catch (e) { } return Object.assign({}, m, g > 0 ? { n: Math.max(1, Math.min(m.n, Math.floor((g - 1) / m.len))) } : {}); };
  const WAGONS = [['classique', 'Classique'], ['ailes', 'Nacelle à ailes (tressée, places en ligne)'], ['coccinelle', 'Coccinelle (2 places côte à côte)'], ['bois', 'Train en bois (2 places côte à côte)']];
  const lk = c => c.look && c.look !== 'classique' ? c.look : '', modeleCourant = () => { const c = (GM().site || {}).car; return c ? MODELES.map(q => modele(q[1])).findIndex(m => Object.keys(m).every(k => c[k] === m[k]) && lk(c) === lk(m)) : -1; };
  function trainHTML() { // modèle, wagons et disposition des places
    // ordre : wagon (longueur, nombre, places, sécurités), disposition des places et lap bars avec l'aperçu, largeur ; écart des places en ligne seulement quand les places sont en ligne
    const kind = SKIND(), F = f => fieldHTML(f, kind), fl = k => SF.car.find(f => f.p[1] === k), h = ['len', 'n', 'seats', 'restraint'].map(k => F(fl(k)));
    const mc = modeleCourant(); h.unshift(listeHTML('Modèle de train', `<select data-modele><option value="">${mc < 0 ? 'Réglé champ par champ' : 'Choisir…'}</option>${MODELES.map(([t], i) => `<option value="${i}"${i === mc ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`, '<span class="orig">remplit les réglages ci-dessous (longueurs estimées)</span>', '', mc >= 0));
    if (kind === 'steel' || kind === 'wood') { // type de wagon (car.look) ; les types autres que « Classique » remplissent aussi les réglages de leur modèle
      const v = lk(E('SITE.car')), o = (GM().site || {}).car, mod = !!o && o.look !== undefined;
      h.splice(1, 0, listeHTML('Type de wagon', `<select data-wagon>${WAGONS.map(([k, t]) => `<option value="${k}"${k === (v || 'classique') ? ' selected' : ''}>${t}</option>`).join('')}</select>`, '<span class="orig">sauf « Classique » : remplit aussi places et longueur</span>', `<button data-rev="car.look" ${mod ? '' : 'disabled'}>Origine</button>`, mod)); }
    h.push(placesHTML(), F(fl('w'))); if (E('S_INL&&S_ROWS>1')) h.push(F(fl('pitch')));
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
    if (kind === 'inverted' || kind === 'steel') { const K = E('TKC'), bt = base.track || {}; h.push('<div class="note"><b>Couleurs de la voie</b></div>', ...[['spine', 'Poutre'], ['rail', 'Rails'], ['support', 'Supports']].map(([f, l]) => colorHTML(['track', f], l, K[f], bt[f], pth(ov, ['track', f]) !== undefined))); }
    if (kind === 'bob') { const K = E('TRO'), bt = base.trough || {}; h.push('<div class="note"><b>Gouttière du bobsleigh</b></div>', ...[['lo', 'Fond (bas)', 1], ['hi', 'Fond (haut)', 1], ['edge', 'Bord', 0], ['deck', 'Tablier', 0], ['rim', 'Rebord', 0]].map(([f, l, r]) => colorHTML(['trough', f], l, K[f], bt[f], pth(ov, ['trough', f]) !== undefined, r)));
      const sm = pth(ov, ['trough', 'shine']) !== undefined; h.push(`<div class="fld${sm ? ' mod' : ''}"><span>Reflet</span><input data-p="trough.shine" data-t="txt" value="${esc(K.shine)}"><span class="orig">origine : ${esc(bt.shine || 'défaut du type')}</span><button data-rev="trough.shine" ${sm ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div>`); }
    return h.join('');
  }
  function physHTML() {
    const kind = SKIND();
    return [...SF.phys.map(f => fieldHTML(f, kind)), '<p class="note">Bornes sûres : roulement 0 à 0,3 ; traînée 0 à 0,01 ; vitesse minimale 1 à 6 m/s (ESTIMÉES). Les valeurs de SITE sont des réglages de jeu, pas des mesures.</p>'].join('');
  }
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
    for (const el of B.querySelectorAll('[data-p]')) {
      if (el.type === 'range') { const lab = B.querySelector(`[data-pv="${el.dataset.p}"]`); el.addEventListener('input', () => { if (lab) lab.textContent = frn(+el.value) + (el.dataset.u || ''); }); }
      el.addEventListener('change', () => {
        const p = el.dataset.p.split('.'), t = el.dataset.t; let v = el.value;
        if (t === 'bool') v = el.checked; else if (t === 'enumn') v = +v;
        if (t === 'num' || t === 'int') { if (v === '' || !isFinite(+v)) return; v = t === 'int' ? Math.round(+v) : +(+v).toFixed(6); } else if (t === 'rgb') v = hexRgb(v);
        setSite(p, v);
      }); }
    for (const el of B.querySelectorAll('[data-modele]')) el.addEventListener('change', () => { if (el.value === '') return;
      siteChange(s => { const c = s.car = s.car || {}; for (const f of MOD_F) delete c[f]; Object.assign(c, modele(MODELES[+el.value][1])); }); });
    for (const el of B.querySelectorAll('[data-wagon]')) el.addEventListener('change', () => { if (el.value === 'classique') return setSite(['car', 'look'], el.value);
      siteChange(s => { const c = s.car = s.car || {}; for (const f of MOD_F) delete c[f]; Object.assign(c, modele(MODELES.find(m => m[1].look === el.value)[1])); }); });
    for (const el of B.querySelectorAll('[data-pl]')) el.addEventListener('change', () => { const v = el.value; // disposition des places et lap bars (placesHTML)
      if (el.dataset.pl === 'cols') return siteChange(s => { const c = s.car = s.car || {}, n = E('CSEATS'), r = Math.ceil(n / +v); c.cols = +v; delete c.rows; delete c.inline; delete c.abreast; // seule commande de la disposition
        const per = c.restraintPer || E('SITE.car.restraintPer'), g = c.group || E('SITE.car.group'); if (per === 'group' && !(g > 1 && g < r && r % g === 0)) { c.restraintPer = 'seat'; delete c.group; } }); // groupe devenu impossible : une lap bar par place
      siteChange(s => { const c = s.car = s.car || {}; if (v[0] === 'g') { c.restraintPer = 'group'; c.group = +v.slice(1); } else { c.restraintPer = v; delete c.group; } }); });
    for (const el of B.querySelectorAll('[data-plrev]')) el.onclick = () => siteChange(s => { const c = s.car; if (!c) return; if (el.dataset.plrev === 'cols') for (const f of ['cols', 'rows', 'inline', 'abreast']) delete c[f]; else { delete c.restraintPer; delete c.group; } });
    for (const el of B.querySelectorAll('[data-rev]')) el.onclick = () => { const p = el.dataset.rev.split('.'); siteChange(s => delSite(s, p)); };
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
    const ba = B.querySelector('#bTAdd'); if (ba) ba.onclick = () => { if (trains().length >= tMax()) { panel(); return; } const A = trains(), l = A[A.length - 1], c = Object.assign({}, l, { name: 'Train ' + (A.length + 1), wear: 30 }); delete c.lane; A.push(c); putTrains(A); };
  }
  // pièce d'onglet : rendu protégé (clé d'origine absente de SITE : message clair plutôt qu'un onglet vide, osmrides#53)
  const piece = (id, titre, ordre, si, html) => ({ id, titre, ordre, si, html: () => { try { return html(); } catch (e) { console.error(e); return '<p class="err">Onglet illisible : SITE doit garder ses valeurs d\'origine (kind, car, trains, track ou trough, phys) ; GAME.site ne contient que les modifications. Détail : ' + esc(e.message) + '</p>'; } }, bind: el => bindSite(el) });
  T2ZEditeur.section({ id: 'secSite', titre: 'Attraction', avant: 'secAcces', box: 'attrBox',
    panel(x) { // panneau : un bouton qui ouvre la fenêtre (aussi : bouton de l'en-tête, clic sur la gare)
      X = x; const ov = GM().site || {}, n = Object.keys(ov).length;
      $('attrBox').innerHTML = `<p class="note">Sous-type, objectif, wagons, trains, apparence, physique et gare : une fenêtre à onglets, ouverte aussi par un clic sur la gare (carte).${n ? ' Réglages modifiés : ' + n + '.' : ''}</p><div class="row"><button id="bAttr2" class="go">Ouvrir « Attraction »</button></div>`;
      $('bAttr2').onclick = () => X.attr(); },
    onglets(x) { X = x; const kind = SKIND();
      return [piece('gen', 'Général', 10, true, genHTML), piece('train', 'Train', 20, true, trainHTML), piece('trains', 'Trains', 30, true, trainsHTML),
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
  const fZone = id => { const F = FE(); return F && (id === 'St' ? F.gare : id === 'Lift' ? F.lift : F.zones.find(z => z.id === id)); };
  const fAll = F => F.zones.concat(F.lift ? [F.lift] : [], [F.gare]);
  const nearL = (L, p, w) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1e-9, t = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2, 0, 1);
    if (Math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1]) < w) return true; } return false; };
  const pip = (P, p) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const kmh = v => Math.round(v * 3.6); // fr1 : plus bas (Hauteurs du circuit)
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
  const CWO = [['auto', 'Automatique'], ['none', 'Aucune'], ['left', 'Gauche'], ['right', 'Droite'], ['both', 'Les deux']], nrmCw = v => v === 1 ? 'right' : v === -1 ? 'left' : v == null ? 'auto' : v;
  const cwCur = id => nrmCw(pth(GM().site || {}, ['catwalks', 'side', id]) !== undefined ? pth(GM().site, ['catwalks', 'side', id]) : pth(SB(), ['catwalks', 'side', id]));
  function cwSet(id, v) { fKeep(); const p = ['catwalks', 'side', id], bs = pth(SB(), p), same0 = nrmCw(bs) === v;
    siteChange(s => { if (same0) delSite(s, p); else { s.catwalks = s.catwalks || {}; s.catwalks.side = s.catwalks.side || {}; s.catwalks.side[id] = v; } }); }
  // ligne à curseur : libellé, valeur affichée (mise à jour en glissant), curseur borné à pas fixe, origine, bouton Origine de la ligne
  const rng = (key, lab, cur, mn, mx, st, txt, orig, mod, dis) => `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div><span>${lab}</span> : <b data-frv="${key}">${esc(txt(cur))}</b></div>
    <input type="range" data-fr="${key}" min="${mn}" max="${mx}" step="${st}" value="${clamp(cur, mn, mx)}" aria-label="${lab}"${dis ? ' disabled' : ''} style="width:100%">
    <div class="row" style="margin-top:2px;align-items:center"><span class="orig" style="flex:1">${orig}</span><button data-frev="${key}" ${mod ? '' : 'disabled'} title="Revenir à la valeur d'origine">Origine</button></div></div>`;
  const choix = (key, lab, opts, cur, mod, why) => `<div class="fld${mod ? ' mod' : ''}" style="display:block"><div>${lab}</div><div class="row" role="group" aria-label="${lab}">${opts.map(([v, n, off]) => `<button data-fb="${key}" data-v="${v}" aria-pressed="${String(v) === String(cur)}"${off ? ' disabled title="' + esc(off) + '"' : ''}>${n}</button>`).join('')}</div>${why ? `<div class="orig">${why}</div>` : ''}</div>`;
  function zoneHTML(z) {
    const SL = S.SL, o = k => zOrig(z, k), c = k => zCur(z, k), m = k => zGame(z, k) !== undefined, any = !!pth(GM().site || {}, ['zones', z.id]) || pth(GM().site || {}, ['catwalks', 'side', z.id]) !== undefined;
    const vo = v => v > 0 ? vTxt(v) : 'aucune limite', lo = (v, k) => v > 0 ? vTxt(v) : k === 'launch' ? 'vitesse d\'entrée du train' : 'aucune limite';
    const h = [`<div><b>${esc(z.name)}</b> ${any ? '<span class="tag t-ovr">réglée</span>' : '<span class="tag t-est">réglages d\'origine</span>'}</div>`,
      `<p class="note">Zone de freinage (tronçon orange sur la carte). Comme toutes les zones de freinage, elle retient le train tant que la section suivante n'est pas libre. Les réglages ci-dessous valent en AUTO ; glisser un curseur, le jeu se recharge.</p>`,
      rng('trim', 'Vitesse limite', c('trim'), SL.zoneV[0], SL.zoneV[1], .5, vo, 'origine : ' + lo(o('trim'), 'trim') + ' ; le train est ramené à cette vitesse dans la zone', m('trim')),
      rng('launch', 'Vitesse de lancement', c('launch'), SL.zoneV[0], SL.zoneV[1], .5, v => v > 0 ? vTxt(v) : 'vitesse d\'entrée du train', 'origine : ' + lo(o('launch'), 'launch') + ' ; vitesse de relance d\'un train arrêté (au plus la vitesse limite)' + (drvCur({ id: z.id }).v > 0 ? ' ; remplacée par la vitesse d\'entraînement' : ''), m('launch'), drvCur({ id: z.id }).v > 0),
      choix('stop', 'Arrêt obligatoire', [[true, 'Oui'], [false, 'Non']], c('stop'), m('stop'), 'origine : ' + (o('stop') ? 'oui' : 'non') + ' ; non : le train ne s\'arrête que si la section suivante est occupée'),
      rng('hold', 'Temps d\'arrêt', c('hold'), SL.zoneHold[0], Math.max(30, c('hold')), .5, v => fr1(v) + ' s', 'origine : ' + fr1(o('hold')) + ' s ; avec l\'arrêt obligatoire seulement', m('hold'), !c('stop')),
      drvHTML({ id: z.id }, z.raccord),
      SKIND() === 'wood' ? `<div class="fld" style="display:block"><div>Passerelle de service</div><div class="orig">sans objet : une voie en bois n'a pas de passerelle de service (la travée de 3 m en fait office)</div></div>` : choix('cw', 'Passerelle de service', CWO, cwCur(z.id), pth(GM().site || {}, ['catwalks', 'side', z.id]) !== undefined, 'côtés vus dans le sens de marche ; automatique : le côté le plus dégagé'),
      `<div class="row"><button id="bFRev" ${any ? '' : 'disabled'} title="Revenir aux réglages d'origine de cette zone">Origine</button></div>`];
    return h.join('');
  }
  /* Entraînement d'une zone de freinage ou de la gare (propriétaire 11/12 : « choisir roues ou lift sur les zones de frein et la station ») : liste Aucun (frein seul) / Roues de traction /
     Lift à chaîne, vitesse et accélération par curseurs bornés (ESTIMÉS) ; écrit GAME.site.zones.B<k>.drive ou GAME.site.station.drive (false | 'tyre' | 'chain' | {type, v, a}) ;
     normalisé par le moteur (drvCfg, zones.js : true = roues sans vitesse réglée, comportement d'avant). Le lift garde sa fenêtre (type Chaîne / Roues, inchangé). Appliqué à chaud. */
  const DRVO = [['none', 'Aucun (frein seul)'], ['tyre', 'Roues de traction'], ['chain', 'Lift à chaîne']], DRVN = { none: 'aucun', tyre: 'roues de traction', chain: 'chaîne' };
  const drvPath = q => q.gare ? ['station', 'drive'] : ['zones', q.id, 'drive'];
  const drvOrigRaw = q => { const b = SB(); if (q.gare) { const v = pth(b, ['station', 'drive']); return v !== undefined ? v : pth(b, ['zones', 'St', 'drive']) !== undefined ? pth(b, ['zones', 'St', 'drive']) : true; }
    const v = pth(b, ['zones', q.id, 'drive']), g = pth(b, ['zones', 'B', 'drive']); return v !== undefined ? v : g !== undefined ? g : true; };
  const drvRaw = q => { const g = pth(GM().site || {}, drvPath(q)); return g !== undefined ? g : drvOrigRaw(q); };
  const drvN = d => E('drvCfg(' + JSON.stringify(d === undefined ? null : d) + ')'), drvCur = q => drvN(drvRaw(q));
  function drvHTML(q, raccord) {
    const F = FE().drv, cur = drvCur(q), or = drvN(drvOrigRaw(q)), g = pth(GM().site || {}, drvPath(q)), mod = g !== undefined, gv = g && typeof g === 'object', kmh2 = v => fr1(v) + ' m/s (' + kmh(v) + ' km/h)';
    const h = [choix('drive', 'Entraînement', DRVO.map(([v, n]) => [v, n, v === 'none' && raccord ? 'Zone de raccordement du garage : ses moteurs conduisent les trains vers l\'appareil' : '']), cur.type, mod,
      'origine : ' + DRVN[or.type] + (or.type !== 'none' && !or.v ? ' sans vitesse réglée (' + (q.gare ? 'départ et approche d\'origine' : 'relance à la vitesse de lancement ou d\'entrée') + ')' : or.v ? ' à ' + kmh2(or.v) : '')
      + (cur.type === 'tyre' ? ' ; roues : pneus motorisés qui pincent le train et le ramènent à leur vitesse' : cur.type === 'chain' ? ' ; chaîne à taquets : tire le train jusqu\'à sa vitesse (un train plus rapide passe dessus), anti-recul' : ' ; frein seul : pas de moteurs' + (q.gare ? '' : ', pas de bouton AVANCER au pupitre')))];
    if (cur.type !== 'none') { const D = F.def[cur.type];
      h.push(rng('dv', 'Vitesse d\'entraînement', cur.v || D.v, F.vl[0], F.vl[1], .5, kmh2, cur.v ? 'défaut ' + (cur.type === 'tyre' ? 'des roues' : 'de la chaîne') + ' : ' + kmh2(D.v) + ' (ESTIMÉ) ; en AUTO, ' + (q.gare ? 'au départ du train' : 'le train est entraîné dans la zone puis relâché') : 'non réglée : comportement d\'origine ; glisser pour régler', gv && 'v' in g));
      h.push(rng('da', 'Accélération', cur.acc || D.acc, F.al[0], F.al[1], .5, v => fr1(v) + ' m/s²', 'défaut : ' + fr1(D.acc) + ' m/s² (ESTIMÉ)', gv && 'a' in g, !cur.v)); }
    return h.join(''); }
  // k = 'type' (valeur de la liste), 'v' ou 'a' (curseur ; undefined = Origine de la ligne) ; valeur égale à l'origine = retirée
  function drvSet(q, k, v) { fKeep(); const p = drvPath(q), o0 = drvOrigRaw(q), ty = drvCur(q).type;
    siteChange(s => { const g = pth(s, p); let n;
      if (k === 'type') n = v === 'none' ? false : v;
      else { const o = g && typeof g === 'object' ? Object.assign({}, g) : { type: ty }; if (v === undefined) delete o[k]; else o[k] = v; n = o.v === undefined && o.a === undefined ? (o.type === drvN(o0).type ? o0 : o.type) : o; }
      if (n === undefined || same(n, o0)) delSite(s, p); else { let w = s; for (const f of p.slice(0, -1)) { if (!w[f] || typeof w[f] !== 'object') w[f] = {}; w = w[f]; } w[p[p.length - 1]] = n; } }); }
  // fenêtre du lift (propriétaire 08/12 : « je ne peux pas cliquer sur le lift ») : ce que le moteur en sait (tronçon lu dans OSM, chaîne, commande au pupitre) et son seul réglage, la passerelle de service
  function liftHTML(z) { // type (chaîne / roues de traction) et vitesse (propriétaire 10/12) : GAME.site.lift {type, v}, appliqués à chaud (chaud.js)
    const lo = pth(GM().site || {}, ['lift']) || {}, lb = pth(SB(), ['lift']) || {}, m = pth(GM().site || {}, ['catwalks', 'side', 'Lift']) !== undefined || Object.keys(lo).length > 0, kmh2 = v => fr1(v) + ' m/s (' + kmh(v) + ' km/h)';
    const ty = z.type, R = ty === 'tyre', dv = z.def[ty].v, ob = lb.type === 'tyre' ? 'roues de traction' : 'chaîne', mv = lo.v !== undefined;
    return [`<div><b>Lift</b> ${m ? '<span class="tag t-ovr">réglé</span>' : '<span class="tag t-osm">OSM</span>'}</div>`,
      `<p class="note">Montée lue dans OSM (<code>roller_coaster:track=lift_hill</code>) : ${fr1(Math.round((z.b - z.a) * 10) / 10)} m de voie. Elle se modifie dans OSM. OSM n'a pas de tag documenté pour le type de lift : chaîne par défaut.</p>`,
      choix('lt', 'Type de lift', [['chain', 'Chaîne'], ['tyre', 'Roues de traction']], ty, lo.type !== undefined, 'origine : ' + ob + (R ? ' ; roues : pneus motorisés qui pincent le train, pas de chaîne ni d\'anti-retour' : ' ; chaîne à taquets, cliquetis des anti-retours')),
      rng('lv', 'Vitesse du lift', z.v, z.vl[0], z.vl[1], .5, kmh2, 'défaut ' + (R ? 'des roues : ' + kmh2(dv) + ' (ESTIMÉ)' : 'de la chaîne : ' + kmh2(dv)), mv),
      `<p class="note">Au pupitre : AUTO, ${R ? 'les roues démarrent' : 'la chaîne démarre'} quand un train est à ${z.avance} m du pied du lift et s'arrête${R ? 'nt' : ''} ${z.apres} s après son départ ; MANU, marche / arrêt. Un seul train sur le lift ; il attend en haut tant que la zone suivante est occupée.</p>`,
      SKIND() === 'wood' ? `<div class="fld" style="display:block"><div>Passerelle de service</div><div class="orig">sans objet : une voie en bois n'a pas de passerelle de service (la travée de 3 m en fait office)</div></div>` : choix('cw', 'Passerelle de service', CWO, cwCur('Lift'), pth(GM().site || {}, ['catwalks', 'side', 'Lift']) !== undefined, 'côtés vus dans le sens de marche ; automatique : le côté le plus dégagé'),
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
    for (const el of B.querySelectorAll('[data-fb]')) el.onclick = () => { const k = el.dataset.fb, v = el.dataset.v; if (k === 'cw') cwSet(z.id, v); else if (k === 'lt') liftSet('type', v); else if (k === 'drive') drvSet(dq, 'type', v); else zSet(z, k, v === 'true'); };
    const rv = $('bFRev'); if (rv) rv.onclick = () => { fKeep(); siteChange(o => { if (lift) { delSite(o, ['catwalks', 'side', 'Lift']); delete o.lift; } else if (gare) { delete o.stopBack; delete o.plat; delete o.station; } else { delSite(o, ['zones', z.id]); delSite(o, ['catwalks', 'side', z.id]); } }); };
    const ba = $('bFArea'); if (ba) ba.onclick = () => { X.setSel({ t: 'area' }); X.openSel(); };
    const bd = $('bFDepth'); if (bd) bd.onclick = () => { X.setSel({ t: 'depth' }); X.openSel(); };
  }
  function fShow(id) { const z = fZone(id); if (!z) return; const m = z.pts[Math.floor(z.pts.length / 2)]; X.focus(m[0], m[1]); if (id === 'St') return X.attr('gare'); X.setSel({ t: 'freins', id }); panel(); X.openSel(); } // gare : fenêtre « Attraction », onglet « Gare »
  T2ZEditeur.section({ id: 'freins', bloc: 'acces', sous: 'Lift, freins et gare', box: 'freinsBox',
    hitBas(p, tol, x) { X = x; const F = FE(); if (!F) return; const w = Math.max(tol, 1.2); // priorité la plus basse : après les poignées, barrières, salle, zone d'attente
      for (const z of F.zones) if (nearL(z.pts, p, w)) return { t: 'freins', id: z.id, m: 'z', p };
      if (F.lift && nearL(F.lift.pts, p, w)) return { t: 'freins', id: 'Lift', m: 'l', p };
      if (nearL(F.gare.pts, p, w)) return { t: 'freins', id: 'St', m: 'g', p };
      if (F.gare.poly && pip(F.gare.poly, p)) return { t: 'freins', id: 'St', m: 'gp', p }; }, // emprise de la gare : après le quai (editor.js hit)
    drag(p, x) { X = x; const s = fSel(); if (!fpan) { fpan = s && s.p ? s.p : p; E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = E('cam'); c.x -= p[0] - fpan[0]; c.z -= p[1] - fpan[1]; }, // glisser sur une zone : déplace la carte
    end(d, x) { X = x; fpan = null; },
    tap(d, x) { X = x; fpan = null; if (d.id === 'St') X.setSel({ t: 'attr', tab: 'gare' }); }, // clic sur la gare (tronçon d'arrêt ou emprise) : fenêtre « Attraction », onglet « Gare »
    draw(P, oc, x) { X = x; const F = FE(); if (!F) return; const s = fId(), sc = E('cam').s;
      const line = (L, col, a, w, dash) => { const Q = L.map(q => P(q[0], q[1])); oc.lineCap = 'butt'; oc.setLineDash(dash || []); oc.strokeStyle = col; oc.globalAlpha = a; oc.lineWidth = w; oc.beginPath(); Q.forEach((q, i) => i ? oc.lineTo(q[0], q[1]) : oc.moveTo(q[0], q[1])); oc.stroke(); oc.globalAlpha = 1; oc.setLineDash([]); return Q; };
      const tag = (q, t, col) => { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(t, q[0] + 8, q[1] - 6); oc.fillStyle = col; oc.fillText(t, q[0] + 8, q[1] - 6); };
      const W0 = Math.max(3, 1.1 * sc);
      for (const z of fAll(F)) { const on = s === z.id;
        if (z === F.gare && z.poly && on) line(z.poly.concat([z.poly[0]]), '#f2c14e', .8, 1.5, [6, 4]);
        const Q = line(z.pts, on ? '#f2c14e' : '#d08a3a', on ? .75 : .45, W0 * (on ? 1 : .8)); if (on) line(z.pts, '#fff', 1, W0 * .25);
        if (sc > 2.2 || on) tag(Q[Math.floor(Q.length / 2)], z.name, on ? '#f2c14e' : '#e0a060'); } },
    selHTML(x) { X = x; const s = fSel(), z = s && fZone(s.id); return !z ? '<span class="err">Zone introuvable.</span>' : s.id === 'St' ? gareHTML(z) : s.id === 'Lift' ? liftHTML(z) : zoneHTML(z); },
    selBind(x) { X = x; const s = fSel(); fBind(s && s.id); },
    panel(x) { X = x; fz = null; fpan = null; const B = $('freinsBox'); if (!B) return; const F = FE();
      if (fkeep && !X.getSel()) { const k = fkeep; fkeep = null; if (k.sel && k.sel.t && (k.sel.t !== 'freins' || fZone(k.sel.id))) { X.setSel(k.sel); if (k.open) X.openSel(); } } fkeep = null;
      if (!F) { B.innerHTML = '<p class="note">Aucune zone de freinage sur cette attraction.</p>'; return; }
      const s = fId(), mods = id => !!pth(GM().site || {}, ['zones', id]) || pth(GM().site || {}, ['catwalks', 'side', id]) !== undefined;
      B.innerHTML = `<p class="note">Ou cliquer le lift, une zone de freinage ou la gare sur la carte (contour orange).</p><div class="row">`
        + fAll(F).map(z => `<button data-fsel="${z.id}"${s === z.id ? ' class="go"' : ''}>${esc(z.name)}${z.id !== 'St' && mods(z.id) || z.id === 'St' && GM().site && (GM().site.stopBack !== undefined || GM().site.plat || GM().site.station) ? ' *' : ''}</button>`).join('') + '</div>';
      for (const el of B.querySelectorAll('[data-fsel]')) el.onclick = () => fShow(el.dataset.fsel); },
    ed(x) { X = x; return { freins: { info: () => (fz = null, FE()), show: id => fShow(id), cur: (id, k) => zCur(fZone(id), k), orig: (id, k) => zOrig(fZone(id), k) } }; } });
  /* ── Hauteurs du circuit (GAME.profile, osmrides#53 lot 2 ; #57 point 5, propriétaire 08/12 : « je clique sur un point ou plusieurs du parcours et je peux régler la hauteur ;
     j'ai également une vue de profil (zoomable) ») ; le moteur (engine/voies/trace.js, PROF) applique, format inchangé [[s, h(, 'lin')], …].
     Points d'édition (hLoad) : points du profil (réglé, sinon profil de départ pSample qui suit l'origine), repères nommés du tracé, puis un point tous les PROF.pas m (ESTIMÉ),
     à HMIN m au moins les uns des autres, hors gare et inversions (zones figées). Sélection (hs, abscisses d'origine) partagée entre la carte (section « haut ») et la vue de profil
     de la fenêtre modale commune ; tout réglage écrit les points touchés dans GAME.profile (reconstruction discrète, état de partie gardé par t2zSave.garder). ── */
  let pf = null, psel = -1, hs = new Set(), hMode = false, hc = null, hcKey = '', hcF = null, hrect = null, hv = null, hvois = false, hpan = null, gd = null, hMsg = '';
  const fr1 = v => String(Math.round(v * 10) / 10).replace('.', ','), PL = () => S.PROF, pEd = () => Array.isArray(GM().profile), pts = () => (GM().profile || []).map(q => q.slice());
  const busy = () => !!(window.ED && window.ED.isReady && !window.ED.isReady()); // reconstruction en cours : aucun réglage (GAME du cadre en cours de chargement)
  function pfLoad() { pf = JSON.parse(E('JSON.stringify({L0:PROF.L0,on:PROF.on,tag:PROF.tag0,tun:PROF.tun0,inv:PROF.inv0,fix:PROF.fix,s0:PROF.s0,h0:PROF.h0,faisa:faisabilite(),cur:Array.from({length:Math.ceil(PROF.L0/2)+1},(_,i)=>+PROF.h(Math.min(i*2,PROF.L0-1e-6)).toFixed(2))})')); }
  const inFixP = s => pf.fix.some(f => s >= f[0] - .01 && s <= f[1] + .01), curAt = s => { const f = Math.max(0, Math.min(pf.cur.length - 1, s / 2)), a = Math.floor(f); return pf.cur[a] + ((pf.cur[Math.min(a + 1, pf.cur.length - 1)] - pf.cur[a]) * (f - a)); };
  const h0At = s => { const o = pf.s0, h = pf.h0, n = o.length; if (s >= o[n - 1]) return h[n - 1]; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (o[m] <= s) a = m; else b = m; } return h[a] + (h[b] - h[a]) * (s - o[a]) / ((o[b] - o[a]) || 1); }; // hauteur d'origine (OSM / d'avant), comme le moteur
  function rdp(P, eps) { // simplification de la courbe d'origine (Douglas-Peucker) pour le premier profil
    const keep = new Array(P.length).fill(false); keep[0] = keep[P.length - 1] = true; const st = [[0, P.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let m = -1, d = eps; for (let i = a + 1; i < b; i++) { const t = (P[i][0] - P[a][0]) / ((P[b][0] - P[a][0]) || 1), e = Math.abs(P[i][1] - (P[a][1] + (P[b][1] - P[a][1]) * t)); if (e > d) { d = e; m = i; } } if (m > 0) { keep[m] = true; st.push([a, m], [m, b]); } }
    return P.filter((_, i) => keep[i]); }
  function pSample() { // points de départ : courbe d'origine simplifiée (écart de 0,4 m), sans les zones figées
    const P0 = pf.s0.map((s, i) => [s, pf.h0[i]]); let eps = .4, R; do { R = rdp(P0, eps).filter(q => !inFixP(q[0])); eps *= 1.4; } while (R.length > 54);
    const o = []; for (const q of R) { const s = Math.round(q[0] * 10) / 10, h = Math.round(q[1] * 100) / 100; if (!o.length || s - o[o.length - 1][0] >= PL().gap + .2) o.push([s, Math.max(PL().h[0], Math.min(PL().h[1], h))]); }
    // affinage : la courbe lisse du moteur (profilLisse) ne suit pas les segments droits de la simplification ; ajoute le point d'origine le plus écarté jusqu'à 0,5 m d'écart
    try { const lisse = E('profilLisse'); for (let k = 0; k < 40 && o.length < 54; k++) { const f = lisse(o.map(q => q.slice()), pf.L0); let w = -1, d = .5;
        P0.forEach((q, i) => { if (inFixP(q[0]) || o.some(p => Math.abs(p[0] - q[0]) < PL().gap + .2)) return; const e = Math.abs(f(q[0]) - q[1]); if (e > d) { d = e; w = i; } });
        if (w < 0) break; o.push([Math.round(P0[w][0] * 10) / 10, Math.round(P0[w][1] * 100) / 100]); o.sort((a, b) => a[0] - b[0]); } } catch (e) { }
    return o; }
  function pCommit(P, keepSel) { if (busy()) return false; P.sort((a, b) => a[0] - b[0]); X.setUndo(JSON.stringify(draft())); GM().profile = P.map(q => q.length > 2 && q[2] === 'lin' ? [R2(q[0]), R2(q[1]), 'lin'] : [R2(q[0]), R2(q[1])]); if (!keepSel) psel = -1; reloadPreview(); return true; }
  const pInit = () => { pfLoad(); pCommit(pSample()); };
  const pReset = () => { if (!pEd() || busy()) return; X.setUndo(JSON.stringify(draft())); delete GM().profile; psel = -1; reloadPreview(); };
  // accès de test historiques (ED.prof) : ajout, déplacement, suppression d'un point du profil par son rang
  function pAdd(s) { if (!pEd() || !pf) return false; s = Math.round(s * 10) / 10; const P = pts(); if (s < 0 || s > pf.L0 || inFixP(s) || P.some(q => Math.abs(q[0] - s) < PL().gap) || P.length >= PL().n[1]) return false;
    P.push([s, Math.round(curAt(s) * 100) / 100]); P.sort((a, b) => a[0] - b[0]); psel = P.findIndex(q => q[0] === s); return pCommit(P, true); }
  function pSet(i, s, h, lin) { const P = pts(); if (!P[i]) return false; const a = i ? P[i - 1][0] + PL().gap : 0, b = i < P.length - 1 ? P[i + 1][0] - PL().gap : pf.L0;
    s = Math.round(Math.max(a, Math.min(b, s)) * 10) / 10; h = Math.round(Math.max(PL().h[0], Math.min(PL().h[1], h)) * 100) / 100; if (inFixP(s)) return false;
    P[i] = lin ? [s, h, 'lin'] : [s, h]; psel = i; return pCommit(P, true); }
  function pDel(i) { const P = pts(); if (!P[i] || P.length <= PL().n[0]) return false; P.splice(i, 1); return pCommit(P); }

  // ── points d'édition ──
  const HMIN = 3, VOIS = 20; // écart minimal entre deux points d'édition ; portée de « Entraîner les voisins » (m, ESTIMÉS)
  const k1 = s => Math.round(s * 10) / 10, dS = (a, b) => { const d = Math.abs(a - b); return Math.min(d, pf.L0 - d); };
  const NOMS = { lift0: 'pied du lift', lift1: 'haut du lift', brk: 'freins', fin: 'fin des freins', stp: 'arrêt en gare', tr0: 'transfert', tr1: 'fin du transfert', pre0: 'avant la gare', pre1: 'avant la gare (fin)' };
  const nomTag = k => NOMS[k] || (/^blk\d+$/.test(k) ? 'frein B' + k.slice(3) : /^bz\d+$/.test(k) ? 'début B' + k.slice(2) : k);
  const hBase = () => pEd() ? pts() : pSample(); // points du profil : réglé, sinon profil de départ (suit l'origine à 0,5 m près)
  function hLoad() {
    const key = JSON.stringify(GM().profile || null) + '|' + (window.ED && window.ED.chargements ? window.ED.chargements() : 0);
    if (hc && hcKey === key) return hc;
    pfLoad(); const L = [];
    hBase().forEach(q => { if (!inFixP(q[0])) L.push({ s: q[0], h: q[1], k: 'p' }); });
    const far = s => L.every(o => dS(o.s, s) >= HMIN);
    for (const [k, v] of Object.entries(pf.tag)) { if (!isFinite(v) || v < 0 || v >= pf.L0 || inFixP(v)) continue; const s = k1(v);
      if (far(s)) L.push({ s, k: 'm', n: nomTag(k) }); else { const o = L.reduce((b, o) => dS(o.s, s) < dS(b.s, s) ? o : b); if (!o.n) o.n = nomTag(k); } }
    for (let s = 0; s < pf.L0 - HMIN / 2; s += PL().pas) { const q = k1(s); if (!inFixP(q) && far(q)) L.push({ s: q, k: 'g' }); }
    L.sort((a, b) => a.s - b.s);
    const R = E(`(S=>S.map(s=>{const e=PROF.eff?PROF.eff(s):s,p=TR[((Math.round(e/DS)%N)+N)%N].p;return [+p.x.toFixed(2),+p.z.toFixed(2),+PROF.h(Math.min(s,PROF.L0-1e-6)).toFixed(2)];}))(${JSON.stringify(L.map(o => o.s))})`);
    L.forEach((o, i) => { o.x = R[i][0]; o.z = R[i][1]; if (o.h == null) o.h = R[i][2]; o.o = R2(h0At(o.s)); });
    hc = L; hcKey = key; hcF = null; for (const s of [...hs]) if (!L.some(o => o.s === s)) hs.delete(s); return L; }
  const hSel = () => hLoad().filter(o => hs.has(o.s));
  function hPick(list, add) { if (!add) hs.clear(); for (const s of list) { if (add && list.length === 1 && hs.has(s)) hs.delete(s); else hs.add(s); } hMsg = ''; }
  // courbe effective h(s) (comme le moteur : profil lissé, gare et inversions d'origine) ; ch : Map s -> hauteur (aperçu pendant un glissement)
  function hCurve(ch) {
    if (!ch && hcF) return hcF; if (!ch && !pEd()) return (hcF = h0At);
    const P = hBase().map(q => q.slice()); if (ch) for (const [s, h] of ch) { const i = P.findIndex(q => Math.abs(q[0] - s) < .05); if (i >= 0) P[i][1] = h; else P.push([s, h]); }
    const Q = P.filter(q => !inFixP(q[0])); for (const f of pf.fix) Q.push([f[0], h0At(f[0])], [f[1], h0At(f[1])]); Q.sort((a, b) => a[0] - b[0]);
    let f = h0At; try { const g = E('profilLisse')(Q, pf.L0); f = s => inFixP(s) ? h0At(s) : g(s); } catch (e) { } if (!ch) hcF = f; return f; }
  function hWrite(ch) { // écrit les points touchés dans GAME.profile (points du profil gardés, format inchangé) : une reconstruction discrète
    if (busy() || !ch.size) return false; hLoad(); const P = hBase().map(q => q.slice());
    for (const [s, h] of ch) { const v = Math.round(clamp(h, PL().h[0], PL().h[1]) * 100) / 100, i = P.findIndex(q => Math.abs(q[0] - s) < .05); if (i >= 0) P[i][1] = v; else P.push([s, v]); }
    if (P.length > PL().n[1]) { hMsg = `Trop de points réglés (${P.length}, ${PL().n[1]} au plus) : régler moins de points à la fois.`; panel(); return false; }
    hMsg = ''; return pCommit(P, true); }
  const hStep = d => hWrite(hSommet() ? hMove(d) : new Map(hSel().map(o => [o.s, o.h + d])));
  const hFlat = () => { const A = hSel(); if (A.length < 2) return false; const m = A.reduce((a, o) => a + o.h, 0) / A.length; return hWrite(new Map(A.map(o => [o.s, m]))); };
  const hSmooth = () => { const A = hSel(); if (A.length < 3) return false; const a = A[0], b = A[A.length - 1]; return hWrite(new Map(A.map(o => [o.s, a.h + (b.h - a.h) * (o.s - a.s) / ((b.s - a.s) || 1)]))); };
  const hOrig = () => hWrite(new Map(hSel().map(o => [o.s, o.o])));
  const hSommet = () => { const A = hSel(), m = Math.max(...hLoad().map(o => o.h)); return A.length === 1 && m > 1 && A[0].h >= m - .3 ? A[0] : null; }; // un seul point choisi, le plus haut du circuit (à 0,3 m près)
  function hMove(dh) { // sélection montée de dh ; avec « Entraîner les voisins », les points proches suivent (raccord en cosinus sur VOIS m)
    const L = hLoad(), A = L.filter(o => hs.has(o.s)), ch = new Map(A.map(o => [o.s, o.h + dh])), top = hSommet();
    if (top) { const k = Math.max(0, top.h + dh) / top.h; return new Map(L.filter(o => o.h > 0 && !inFixP(o.s)).map(o => [o.s, o.h * k])); } // le sommet entraîne tout : hauteurs en proportion, ni pointe ni bosse
    if (hvois && A.length) for (const o of L) if (!hs.has(o.s)) { const d = Math.min(...A.map(q => dS(q.s, o.s))); if (d < VOIS) ch.set(o.s, o.h + dh * .5 * (1 + Math.cos(Math.PI * d / VOIS))); }
    return ch; }
  const pente = (a, b) => (b.h - a.h) / ((b.s - a.s) || 1), pTxt = g => (g > 0 ? '+' : '') + Math.round(g * 100) + ' % (' + (g > 0 ? '+' : '') + Math.round(Math.atan(g) * 180 / Math.PI) + '°)';
  const sousSol = o => o.h < -.05 && !pf.tun.some(t => o.s >= t[0] && o.s <= t[1]); // sous le sol (hauteur de la gare) hors tunnel lu dans OSM (polygones man_made=tunnel non lus ici, ESTIMÉ)
  function hAlertes(L) {
    const r = [], sl = []; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if (b.s - a.s > 3 * PL().pas) continue; const g = Math.abs(pente(a, b)); if (g > PL().slope) sl.push(`${Math.round(g * 100)} % entre s = ${fr1(a.s)} et ${fr1(b.s)} m`); }
    if (sl.length) r.push(`<p class="note warn">Pente de plus de ${PL().slope * 100} % (45°, ESTIMÉ : le moteur n'a pas de limite de pente ; au-delà, voie et supports deviennent peu crédibles) : ${esc(sl.slice(0, 4).join(' ; '))}${sl.length > 4 ? '…' : ''}.</p>`);
    const ss = L.filter(sousSol); if (ss.length) r.push(`<p class="note warn">Voie sous le sol hors tunnel : ${ss.length} point(s) (de s = ${fr1(ss[0].s)} m). Un tunnel se déclare dans OSM (tunnel=yes).</p>`);
    const F = pf.faisa; if (F) r.push(F.bloque ? `<p class="note err">Circuit infaisable : le train s'arrêterait vers s = ${fr1(F.sOrig)} m (vitesse estimée ${fr1(F.vMin)} m/s, minimum du moteur ${fr1(F.vmin)} m/s).</p>` : `<p class="note">Vitesse la plus basse estimée après le lift : ${fr1(F.vMin)} m/s vers s = ${fr1(F.sOrig)} m (minimum du moteur ${fr1(F.vmin)} m/s ; sans les freins de bloc).</p>`);
    return r.join(''); }

  // ── vue de profil (canvas de la fenêtre) : hauteur selon s, zoom horizontal (molette, boutons, glisser le fond) et vertical (Maj+molette, boutons) ──
  const GW = 432, GH = 230, M = { l: 32, r: 6, t: 16, b: 18 };
  const hvInit = () => { if (!hv || hv.L0 !== pf.L0) hv = { a: 0, b: pf.L0, zy: 1, yc: null, L0: pf.L0 }; return hv; };
  function gGeo() { const L = hLoad(), v = hvInit(); let lo = 0, hi = 10; for (const h of pf.h0.concat(pf.cur, L.map(o => o.h))) { lo = Math.min(lo, h); hi = Math.max(hi, h); } lo -= 2; hi += 2;
    const sp = (hi - lo) / v.zy, yc = v.yc == null ? (lo + hi) / 2 : v.yc, a = yc - sp / 2, b = yc + sp / 2, w = GW - M.l - M.r, hh = GH - M.t - M.b;
    return { lo: a, hi: b, X0: s => M.l + (s - v.a) / (v.b - v.a) * w, Y0: h => GH - M.b - (h - a) / (b - a) * hh, sOf: x => v.a + (x - M.l) / w * (v.b - v.a), hOf: y => a + (GH - M.b - y) / hh * (b - a), full: [lo, hi] }; }
  function hZoom(f, sc) { const v = hvInit(), sp = clamp((v.b - v.a) * f, 20, pf.L0); if (sc == null) { const A = hSel(); sc = A.length ? A.reduce((a, o) => a + o.s, 0) / A.length : (v.a + v.b) / 2; } let a = sc - (sc - v.a) * sp / (v.b - v.a); a = clamp(a, 0, pf.L0 - sp); v.a = a; v.b = a + sp; gDraw(); }
  function hZoomY(f) { const v = hvInit(), G = gGeo(); v.zy = clamp(v.zy * f, 1, 16); if (v.zy === 1) v.yc = null; else if (v.yc == null) { const A = hSel(); v.yc = A.length ? A.reduce((a, o) => a + o.h, 0) / A.length : (G.lo + G.hi) / 2; } gDraw(); }
  function hCenter() { const A = hSel(); if (!A.length || !pf) return; const v = hvInit(); if (A.some(o => o.s >= v.a && o.s <= v.b)) return; const sp = v.b - v.a, a = clamp(A[0].s - sp / 2, 0, pf.L0 - sp); v.a = a; v.b = a + sp; }
  function gDraw(ch) {
    const cv = $('profCv'); if (!cv || !pf) return; const c = cv.getContext('2d'), L = hLoad(), G = gGeo(), v = hv, X0 = G.X0, Y0 = G.Y0, f = hCurve(ch), hOfP = o => ch && ch.has(o.s) ? ch.get(o.s) : o.h;
    c.clearRect(0, 0, GW, GH); c.fillStyle = '#141d33'; c.fillRect(0, 0, GW, GH); c.font = '9px system-ui';
    c.save(); c.beginPath(); c.rect(M.l, M.t, GW - M.l - M.r, GH - M.t - M.b); c.clip();
    const band = (a, b, col, lab) => { if (b < v.a || a > v.b) return; c.fillStyle = col; c.fillRect(X0(a), M.t, Math.max(1.5, X0(b) - X0(a)), GH - M.t - M.b); if (lab) { c.fillStyle = '#c9d3ea'; c.textBaseline = 'top'; c.fillText(lab, Math.max(M.l, X0(a)) + 2, M.t + 2); } };
    const T = pf.tag; if (T.st0 != null && T.st1 != null) band(T.st0, T.st1, 'rgba(76,160,120,.28)', 'gare'); if (T.lift0 != null && T.lift1 != null) band(T.lift0, T.lift1, 'rgba(90,130,200,.25)', 'lift');
    for (let k = 1; T['blk' + k] != null; k++) band(T['bz' + k] != null ? T['bz' + k] : T['blk' + k] - 6, T['blk' + k], 'rgba(190,90,80,.3)', 'B' + k);
    if (T.brk != null) band(T.brk, T.fin != null ? T.fin : T.brk + 6, 'rgba(190,90,80,.3)', 'freins');
    pf.tun.forEach(t => band(t[0], t[1], 'rgba(180,160,110,.3)', 'tunnel')); pf.inv.forEach(q => band(q.s0, q.s1, 'rgba(150,120,180,.28)', q.type === 'loop' ? 'looping' : 'vrille'));
    if (Y0(0) < GH - M.b) { c.fillStyle = 'rgba(120,90,60,.16)'; c.fillRect(M.l, Y0(0), GW - M.l - M.r, GH - M.b - Y0(0)); } // sous le sol (niveau de la gare)
    c.restore();
    c.lineWidth = 1; c.fillStyle = '#9aa7c4'; c.textBaseline = 'middle'; c.textAlign = 'right';
    const ys = G.hi - G.lo, stp = ys > 60 ? 20 : ys > 25 ? 10 : ys > 10 ? 5 : ys > 4 ? 1 : .5; for (let h = Math.ceil(G.lo / stp) * stp; h <= G.hi; h += stp) { c.beginPath(); c.moveTo(M.l, Y0(h)); c.lineTo(GW - M.r, Y0(h)); c.strokeStyle = Math.abs(h) < 1e-6 ? '#6a7a9f' : '#26355a'; c.stroke(); c.fillText(fr1(h), M.l - 3, Y0(h)); }
    const xs = v.b - v.a, xst = [5, 10, 20, 50, 100, 200, 500].find(k => k / xs * (GW - M.l - M.r) >= 48) || 1000; c.textAlign = 'center'; c.textBaseline = 'top';
    for (let s = Math.ceil(v.a / xst) * xst; s <= v.b; s += xst) c.fillText(s + ' m', X0(s), GH - M.b + 4); c.textAlign = 'left';
    c.save(); c.beginPath(); c.rect(M.l, M.t, GW - M.l - M.r, GH - M.t - M.b); c.clip();
    const curve = (fn, col, w, dash) => { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); for (let x = M.l; x <= GW - M.r; x += 2) { const y = Y0(fn(clamp(G.sOf(x), 0, pf.L0 - 1e-6))); if (x === M.l) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); c.setLineDash([]); };
    if (pEd() || ch) curve(h0At, '#7d8aa8', 1, [3, 3]); curve(f, '#d9b25a', 2);
    const V = L.filter(o => o.s >= v.a - 1 && o.s <= v.b + 1);
    c.textAlign = 'center'; c.textBaseline = 'bottom'; for (let i = 1; i < V.length; i++) { const a = V[i - 1], b = V[i], xa = X0(a.s), xb = X0(b.s); if (xb - xa < 44 || b.s - a.s > 3 * PL().pas) continue; // pente entre deux points voisins
      const g = (hOfP(b) - hOfP(a)) / (b.s - a.s); c.fillStyle = Math.abs(g) > PL().slope ? '#d0806a' : '#8d99b8'; c.fillText(Math.round(g * 100) + ' %', (xa + xb) / 2, Math.min(Y0(hOfP(a)), Y0(hOfP(b))) - 5); }
    for (const o of V) { const on = hs.has(o.s), x = X0(o.s), y = Y0(hOfP(o)); c.beginPath(); c.arc(x, y, on ? 5.5 : o.k === 'g' ? 3 : 4, 0, 7);
      c.fillStyle = on ? '#f2c14e' : sousSol(o) ? '#c0705a' : o.k === 'g' ? '#141d33' : '#e6e9f0'; c.fill(); c.strokeStyle = on ? '#0b1120' : '#c9d3ea'; c.lineWidth = 1.3; c.stroke();
      if (o.n && (x - M.l > 10)) { c.fillStyle = '#b9c4dc'; c.textBaseline = 'bottom'; c.fillText(o.n, x, y - 8); } }
    c.restore(); c.textAlign = 'left';
    if (gd && gd.dh != null) { c.fillStyle = '#f2c14e'; c.textBaseline = 'top'; c.font = '600 11px system-ui'; c.fillText((gd.dh > 0 ? '+' : '') + fr1(gd.dh) + ' m', M.l + 4, M.t + 14); }
    G.V = V; G.hOfP = hOfP; hv.G = G; }
  function gBind() {
    const cv = $('profCv'); if (!cv) return; gDraw();
    const xy = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * GW / r.width, (e.clientY - r.top) * GH / r.height]; };
    const near = (x, y) => { const G = hv.G; let b = null, d = 9; for (const o of G.V) { const e = Math.hypot(G.X0(o.s) - x, G.Y0(o.h) - y); if (e < d) { d = e; b = o; } } return b; };
    cv.onpointerdown = e => { if (busy()) return; const [x, y] = xy(e), o = near(x, y); cv.setPointerCapture(e.pointerId); e.preventDefault();
      if (o) { if (e.shiftKey) { hPick([o.s], true); gd = { sel: true }; } else { if (!hs.has(o.s)) hPick([o.s], false); gd = { y0: y, dh: 0, moved: false, s: o.s }; } X.setSel({ t: 'haut' }); gDraw(); hMapVoir(o); }
      else { const v = hvInit(); gd = { pan: true, x0: x, y0: y, a: v.a, b: v.b, yc: v.yc, moved: false }; } };
    cv.onpointermove = e => { if (!gd || gd.sel) return; const [x, y] = xy(e), G = gGeo();
      if (gd.pan) { const v = hv, ds = (x - gd.x0) / (GW - M.l - M.r) * (gd.b - gd.a), sp = gd.b - gd.a; v.a = clamp(gd.a - ds, 0, pf.L0 - sp); v.b = v.a + sp; if (v.zy > 1 && gd.yc != null) v.yc = gd.yc + (y - gd.y0) / (GH - M.t - M.b) * (G.hi - G.lo); gd.moved = true; gDraw(); return; }
      const dh = Math.round((G.hOf(y) - G.hOf(gd.y0)) * 10) / 10; if (!gd.moved && Math.abs(y - gd.y0) < 3) return; gd.moved = true; gd.dh = dh; gDraw(hMove(dh)); };
    // clic sans tirer sur un point déjà choisi : lui seul (tirer garde toute la sélection)
    cv.onpointerup = cv.onpointercancel = () => { const d = gd; gd = null; if (!d) return; if (!d.pan && !d.sel && !d.moved && d.s != null) hPick([d.s], false); if (d.pan || d.sel || !d.moved) { X.panelLite(); return; } if (!d.dh || !hWrite(hMove(d.dh))) X.panelLite(); };
    cv.addEventListener('wheel', e => { e.preventDefault(); const [x] = xy(e); if (e.shiftKey) hZoomY(e.deltaY > 0 ? .8 : 1.25); else hZoom(e.deltaY > 0 ? 1.25 : .8, gGeo().sOf(x)); }, { passive: false });
  }
  function hMapVoir(o) { try { const c = E('cam'), cv = E('cv'), w = cv.clientWidth / 2 / c.s, h = cv.clientHeight / 2 / c.s; if (Math.abs(o.x - c.x) > w * .9 || Math.abs(o.z - c.z) > h * .9) { E('cam.g=null;cam.follow=-1;cam.key="";0'); c.x = o.x; c.z = o.z; } } catch (e) { } } // point choisi dans le profil : carte recentrée s'il est hors de la vue

  // ── fenêtre modale commune : vue de profil, sélection, réglages par pas, glissement vertical, Aplatir, Lisser, Origine ──
  function hautHTML() {
    const L = hLoad(), A = L.filter(o => hs.has(o.s)), ed = pEd(), h = [];
    h.push(`<div><b>Hauteurs du circuit</b> ${ed ? '<span class="tag t-ovr">réglées</span>' : '<span class="tag t-osm">origine</span>'}</div>`,
      `<p class="note">Hauteur de la voie au-dessus de la gare selon la distance <i>s</i> le long du circuit. Carte : clic = un point, Maj+clic = ajouter, Alt+glisser = rectangle. Profil : clic = un point, tirer un point = sa hauteur (avec la sélection), tirer le fond = défiler, molette = zoom (Maj+molette : hauteurs).</p>`,
      `<canvas id="profCv" width="${GW}" height="${GH}" style="width:100%;touch-action:none;border-radius:6px;cursor:crosshair" aria-label="Vue de profil du circuit"></canvas>`,
      `<div class="row"><button data-hz="zin">Zoom +</button><button data-hz="zout">Zoom −</button><button data-hz="yin">Hauteurs +</button><button data-hz="yout">Hauteurs −</button><button data-hz="all">Tout voir</button></div>`,
      `<div class="row"><button id="hAll">Tout</button><button id="hNone" ${A.length ? '' : 'disabled'}>Aucun</button></div>`);
    if (!A.length) h.push(`<p class="note">Aucun point choisi (${L.length} points d'édition : un tous les ${PL().pas} m environ et les repères nommés ; gare et inversions gardent leurs hauteurs).</p>`);
    else { const i0 = L.indexOf(A[0]), i1 = L.indexOf(A[A.length - 1]), av = L[i0 - 1], ap = L[i1 + 1];
      const hh = A.map(o => o.h), txt = A.length === 1 ? `Point s = ${fr1(A[0].s)} m${A[0].n ? ' (' + esc(A[0].n) + ')' : ''} : <b>${fr1(A[0].h)} m</b> (origine ${fr1(A[0].o)} m)`
        : `${A.length} points, de s = ${fr1(A[0].s)} à ${fr1(A[A.length - 1].s)} m : <b>${fr1(Math.min(...hh))} à ${fr1(Math.max(...hh))} m</b>`;
      const pt = []; if (av) pt.push('avant ' + pTxt(pente(av, A[0]))); if (A.length > 1) { let g = 0; for (let i = 1; i < A.length; i++) if (Math.abs(pente(A[i - 1], A[i])) > Math.abs(g)) g = pente(A[i - 1], A[i]); pt.push('la plus forte dans la sélection ' + pTxt(g)); } if (ap) pt.push('après ' + pTxt(pente(A[A.length - 1], ap)));
      h.push(`<div class="fld mod" style="display:block"><div id="hVal">${txt}</div><div class="orig">Pente ${pt.join(', ')}.</div>${hSommet() ? '<div class="orig">C\'est le sommet : le monter ou le descendre entraîne tout le parcours en proportion.</div>' : ''}`,
        `<div class="row" role="group" aria-label="Monter ou descendre">${[-5, -1, -.1, .1, 1, 5].map(d => `<button data-hs="${d}">${d > 0 ? '+' : '−'}${fr1(Math.abs(d))} m</button>`).join('')}</div>`,
        `<div id="hPad" style="margin-top:6px;padding:10px;border:1px dashed var(--line);border-radius:6px;text-align:center;cursor:ns-resize;touch-action:none;user-select:none">Tirer vers le haut ou le bas : hauteur de la sélection (0,1 m par pas)</div>`,
        `<div class="row"><button id="hFlat" ${A.length > 1 ? '' : 'disabled'} title="Même hauteur (moyenne) pour tous les points choisis">Aplatir</button><button id="hSmooth" ${A.length > 2 ? '' : 'disabled'} title="Hauteurs en ligne droite entre le premier et le dernier point choisis">Lisser</button><button id="hOrig" title="Hauteurs d'origine (OSM ou d'avant) des points choisis">Origine</button><button id="hVois" aria-pressed="${hvois}" title="Les points voisins (${VOIS} m) suivent en douceur">Entraîner les voisins</button></div></div>`); }
    if (hMsg) h.push(`<p class="note err">${esc(hMsg)}</p>`);
    h.push(hAlertes(L));
    h.push(`<div class="row"><button id="hRev" ${ed ? '' : 'disabled'} title="Revenir aux hauteurs d'origine sur tout le circuit">Tout d'origine</button></div>`);
    return h.join(''); }
  function hautBind() {
    gBind(); const B = $('selBox');
    for (const el of B.querySelectorAll('[data-hz]')) el.onclick = () => { const k = el.dataset.hz; if (k === 'zin') hZoom(.5); else if (k === 'zout') hZoom(2); else if (k === 'yin') hZoomY(2); else if (k === 'yout') hZoomY(.5); else { hv = null; hvInit(); gDraw(); } };
    $('hAll').onclick = () => { hPick(hLoad().map(o => o.s), false); X.panelLite(); }; $('hNone').onclick = () => { hs.clear(); X.panelLite(); };
    for (const el of B.querySelectorAll('[data-hs]')) el.onclick = () => hStep(+el.dataset.hs);
    const on = (id, f) => { const b = $(id); if (b) b.onclick = f; }; on('hFlat', hFlat); on('hSmooth', hSmooth); on('hOrig', hOrig); on('hRev', pReset); on('hVois', () => { hvois = !hvois; X.panelLite(); });
    const pad = $('hPad'); if (pad) { let d0 = null;
      pad.onpointerdown = e => { if (busy()) return; d0 = { y: e.clientY, dh: 0 }; pad.setPointerCapture(e.pointerId); e.preventDefault(); };
      pad.onpointermove = e => { if (!d0) return; d0.dh = Math.round((d0.y - e.clientY) / 3) / 10; pad.textContent = (d0.dh > 0 ? '+' : '') + fr1(d0.dh) + ' m (lâcher pour appliquer)'; gd = { dh: d0.dh }; gDraw(hMove(d0.dh)); gd = null; };
      pad.onpointerup = pad.onpointercancel = () => { const d = d0; d0 = null; if (d && d.dh) hWrite(hMove(d.dh)); else X.panelLite(); }; }
  }
  function hOpen() { hMode = true; X.setSel({ t: 'haut' }); hCenter(); panel(); X.openSel(); }
  // panneau de droite : rappel et accès ; les réglages sont dans la fenêtre (propriétaire 08/12, « le max en modales »)
  function profilHTML() {
    pfLoad(); const ed = pEd(), n = ed ? pts().length : 0;
    return `<p class="note">Hauteur de la voie le long du circuit : ${ed ? n + ' point(s) réglé(s)' : 'hauteurs d\'origine (OSM ou estimées)'}. « Régler les hauteurs » montre les points sur la voie et ouvre la vue de profil.</p>`
      + `<div class="row"><button id="bHaut" class="go">${hMode ? 'Vue de profil' : 'Régler les hauteurs'}</button>${hMode ? '<button id="bHautFin">Masquer les points</button>' : ''}<button id="bProfRev" ${ed ? '' : 'disabled'} title="Revenir aux hauteurs d'origine">Origine</button></div>` + hAlertes([]); }
  T2ZEditeur.section({ id: 'secProfil', bloc: 'acces', sous: 'Hauteurs du circuit', box: 'profBox',
    panel(x) { X = x; try { $('profBox').innerHTML = profilHTML(); $('bHaut').onclick = hOpen; const f = $('bHautFin'); if (f) f.onclick = () => { hMode = false; hs.clear(); if (X.getSel() && X.getSel().t === 'haut') { X.setSel(null); X.closeSel(); } panel(); }; $('bProfRev').onclick = pReset; }
      catch (e) { $('profBox').innerHTML = '<p class="err">Section « Hauteurs du circuit » illisible : ' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); } },
    contexte(x) { X = x; const c = {}; try { c.profileL = E('PROF.L0'); c.faisa = JSON.parse(E('JSON.stringify(faisabilite())')); } catch (e) { } return c; },
    ed(x) { X = x; return { prof: { pts: () => pts(), on: () => pEd(), info: () => { pfLoad(); return pf; }, sample: () => { pfLoad(); return pSample(); }, init: () => pInit(), add: s => (pfLoad(), pAdd(s)), set: (i, s, h, lin) => pSet(i, s, h, lin), del: i => pDel(i), reset: () => pReset(), sel: () => psel },
      haut: { pts: () => hLoad().map(o => ({ s: o.s, h: o.h, o: o.o, k: o.k, n: o.n, x: o.x, z: o.z })), sel: () => [...hs].sort((a, b) => a - b), mode: () => hMode, open: () => hOpen(), view: () => (hvInit(), { a: hv.a, b: hv.b, zy: hv.zy }), geo: (s, h) => { const G = gGeo(); return [G.X0(s) / GW, G.Y0(h) / GH]; } } }; } });
  // points d'édition sur la carte (mode « Régler les hauteurs ») : clic, Maj+clic, Alt+glisser (rectangle) ; glisser depuis un point déplace la carte
  T2ZEditeur.section({ id: 'haut',
    hit(p, tol, x) { X = x; const s = X.getSel(); if (s && s.t !== 'haut') hMode = false; if (!hMode || busy()) return; const ev = X.ev();
      if (ev && ev.altKey) return { t: 'haut', r: true, p0: p };
      let b = null, d = tol; for (const o of hLoad()) { const e = Math.hypot(o.x - p[0], o.z - p[1]); if (e < d) { d = e; b = o; } } if (b) return { t: 'haut', s: b.s, p0: p }; },
    drag(p, x) { X = x; const s = X.getSel(); if (!s) return; if (s.r) { hrect = [s.p0, p]; return; }
      if (!hpan) { hpan = s.p0; E('cam.g=null;cam.follow=-1;cam.key="";0'); } const c = E('cam'); c.x -= p[0] - hpan[0]; c.z -= p[1] - hpan[1]; },
    end(d, x) { X = x; hpan = null; if (d.r && hrect) { const [a, b] = hrect, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
        const ev = X.ev(); hPick(hLoad().filter(o => o.x >= x0 && o.x <= x1 && o.z >= z0 && o.z <= z1).map(o => o.s), !!(ev && ev.shiftKey)); if (!ev || !ev.shiftKey) { /* rectangle seul : nouvelle sélection */ }
        hrect = null; X.setSel({ t: 'haut' }); hCenter(); X.openSel(); } hrect = null; },
    tap(d, x, e) { X = x; hpan = null; hrect = null; if (d.r) { X.setSel({ t: 'haut' }); return false; } hPick([d.s], !!(e && e.shiftKey)); X.setSel({ t: 'haut' }); hCenter(); },
    draw(P, oc, x) { X = x; const s = X.getSel(); if (s && s.t !== 'haut') hMode = false; if (!hMode) return; let L; try { L = hLoad(); } catch (e) { return; } const sc = E('cam').s;
      oc.lineWidth = 1.3; for (const o of L) { const q = P(o.x, o.z), on = hs.has(o.s); oc.beginPath(); oc.arc(q[0], q[1], on ? 6 : o.k === 'g' ? 3.2 : 4.2, 0, 7);
        oc.fillStyle = on ? '#f2c14e' : sousSol(o) ? '#c0705a' : o.k === 'g' ? 'rgba(20,29,51,.85)' : '#e6e9f0'; oc.fill(); oc.strokeStyle = on ? '#0b1120' : '#c9d3ea'; oc.stroke();
        if (o.n && (sc > 2.5 || on)) { oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(o.n, q[0] + 8, q[1] + 4); oc.fillStyle = '#c9d3ea'; oc.fillText(o.n, q[0] + 8, q[1] + 4); oc.lineWidth = 1.3; }
        if (on && (sc > 4 || hs.size < 8)) { const t = fr1(o.h) + ' m'; oc.font = '600 11px system-ui'; oc.lineWidth = 3; oc.strokeStyle = '#0b1120'; oc.strokeText(t, q[0] + 8, q[1] - 7); oc.fillStyle = '#f2c14e'; oc.fillText(t, q[0] + 8, q[1] - 7); oc.lineWidth = 1.3; } }
      if (hrect) { const a = P(hrect[0][0], hrect[0][1]), b = P(hrect[1][0], hrect[1][1]); oc.setLineDash([5, 4]); oc.strokeStyle = '#f2c14e'; oc.lineWidth = 1.5; oc.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); oc.setLineDash([]); } },
    selHTML(x) { X = x; try { return hautHTML(); } catch (e) { console.error(e); return '<span class="err">Hauteurs illisibles : ' + esc(e.message) + '</span>'; } },
    selBind(x) { X = x; try { hautBind(); } catch (e) { console.error(e); } } });
})();
