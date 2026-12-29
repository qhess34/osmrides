'use strict';
/* Hauteurs du circuit dans l'éditeur, communes à tout type d'attraction dont le tracé vient d'engine/voies/trace.js : montagnes russes et parcours d'eau
   (propriétaire 29/12 : « le principe d'avoir un moteur c'est de mutualiser »). Ce qui dépend du type est lu s'il existe : faisabilité (train), repères nommés. */
(function () {
  let X = null; const S = window.T2ZSchema, $ = id => document.getElementById(id), E = s => X.E(s), GM = () => X.GM(), esc = s => X.esc(s), draft = () => X.draft(), panel = () => X.panel(), reloadPreview = () => X.reloadPreview();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R2 = v => Math.round(v * 100) / 100, trace = x => x.E('typeof PROF==="object"&&PROF.L0>0'); // section présente si le jeu ouvert a un tracé
  /* ── Hauteurs du circuit (GAME.profile, osmrides#53 lot 2 ; #57 point 5, propriétaire 08/12 : « je clique sur un point ou plusieurs du parcours et je peux régler la hauteur ;
     j'ai également une vue de profil (zoomable) ») ; le moteur (engine/voies/trace.js, PROF) applique, format inchangé [[s, h(, 'lin')], …].
     Points d'édition (hLoad) : points du profil (réglé, sinon profil de départ pSample qui suit l'origine), repères nommés du tracé, puis un point tous les PROF.pas m (ESTIMÉ),
     à HMIN m au moins les uns des autres, hors gare et inversions (zones figées). Sélection (hs, abscisses d'origine) partagée entre la carte (section « haut ») et la vue de profil
     de la fenêtre modale commune ; tout réglage écrit les points touchés dans GAME.profile (reconstruction discrète, état de partie gardé par t2zSave.garder). ── */
  let pf = null, psel = -1, hs = new Set(), hMode = false, hc = null, hcKey = '', hcF = null, hrect = null, hv = null, hvois = false, hpan = null, gd = null, hMsg = '';
  const fr1 = v => String(Math.round(v * 10) / 10).replace('.', ','), PL = () => S.PROF, pEd = () => Array.isArray(GM().profile), pts = () => (GM().profile || []).map(q => q.slice());
  const busy = () => !!(window.ED && window.ED.isReady && !window.ED.isReady()); // reconstruction en cours : aucun réglage (GAME du cadre en cours de chargement)
  function pfLoad() { pf = JSON.parse(E('JSON.stringify({L0:PROF.L0,on:PROF.on,tag:PROF.tag0,tun:PROF.tun0,inv:PROF.inv0,fix:PROF.fix,s0:PROF.s0,h0:PROF.h0,faisa:typeof faisabilite==="function"?faisabilite():null,cur:Array.from({length:Math.ceil(PROF.L0/2)+1},(_,i)=>+PROF.h(Math.min(i*2,PROF.L0-1e-6)).toFixed(2))})')); }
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
  const NOMS2 = { ma: 'pied du lift ', mb: 'haut du lift ', da: 'haut de la descente ', db: 'bas de la descente ', fa: 'début du frein ', fb: 'fin du frein ' }; // repères numérotés des parcours d'eau (engine/aquatique/import.js)
  const deuxieme = k => { const m = /^([mdf])(\d+)([ab])$/.exec(k); return m && NOMS2[m[1] + m[3]] + (+m[2] + 1); };
  const nomTag = k => NOMS[k] || deuxieme(k) || (/^blk\d+$/.test(k) ? 'frein B' + k.slice(3) : /^bz\d+$/.test(k) ? 'début B' + k.slice(2) : k);
  const hBase = () => pEd() ? pts() : pSample(); // points du profil : réglé, sinon profil de départ (suit l'origine à 0,5 m près)
  function hLoad() {
    const key = JSON.stringify(GM().profile || null) + '|' + (window.ED && window.ED.chargements ? window.ED.chargements() : 0);
    if (hc && hcKey === key) return hc;
    pfLoad(); const L = [];
    hBase().forEach(q => { if (!inFixP(q[0])) L.push({ s: q[0], h: q[1], k: 'p' }); });
    const far = s => L.every(o => dS(o.s, s) >= HMIN);
    for (const [k, v] of Object.entries(pf.tag)) { if (!isFinite(v) || v < 0 || v >= pf.L0 || inFixP(v) || /^r\d+[ab]$/.test(k)) continue; const s = k1(v); // r : rails d'une descente, même place qu'elle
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
    // long tronçon sans point de profil (canal plat) : les points voisins affichés gardent leur hauteur, sinon la bosse s'étalerait jusqu'au point de profil suivant
    const A = hc, base = P.map(q => q[0]), loin = (s, sens) => { const d = Math.min(...base.map(b => sens > 0 ? b - s : s - b).filter(d => d > -.05).concat(1e9)); return d > 2 * PL().pas; };
    for (const s of ch.keys()) { const i = A.findIndex(o => o.s === s); if (i < 0) continue; for (const sens of [1, -1]) { const o = A[i + sens]; if (o && !ch.has(o.s) && Math.abs(o.s - s) <= 2 * PL().pas && loin(s, sens) && !P.some(q => Math.abs(q[0] - o.s) < PL().gap)) P.push([o.s, R2(o.h)]); } }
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
    for (const [q, col, nom] of [['m', 'rgba(90,130,200,.25)', 'lift '], ['d', 'rgba(120,170,190,.22)', 'descente '], ['f', 'rgba(190,90,80,.3)', 'frein ']]) for (let k = 0; T[q + k + 'a'] != null && T[q + k + 'b'] != null; k++) band(T[q + k + 'a'], T[q + k + 'b'] || pf.L0, col, nom + (k + 1)); // parcours d'eau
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
  T2ZEditeur.section({ id: 'secProfil', si: trace, bloc: 'acces', sous: 'Hauteurs du circuit', box: 'profBox',
    panel(x) { X = x; try { $('profBox').innerHTML = profilHTML(); $('bHaut').onclick = hOpen; const f = $('bHautFin'); if (f) f.onclick = () => { hMode = false; hs.clear(); if (X.getSel() && X.getSel().t === 'haut') { X.setSel(null); X.closeSel(); } panel(); }; $('bProfRev').onclick = pReset; }
      catch (e) { $('profBox').innerHTML = '<p class="err">Section « Hauteurs du circuit » illisible : ' + String(e.message).replace(/</g, '&lt;') + '</p>'; console.error(e); } },
    contexte(x) { X = x; const c = {}; try { c.profileL = E('PROF.L0'); c.faisa = JSON.parse(E('JSON.stringify(typeof faisabilite==="function"?faisabilite():null)')); } catch (e) { } return c; },
    ed(x) { X = x; return { prof: { pts: () => pts(), on: () => pEd(), info: () => { pfLoad(); return pf; }, sample: () => { pfLoad(); return pSample(); }, init: () => pInit(), add: s => (pfLoad(), pAdd(s)), set: (i, s, h, lin) => pSet(i, s, h, lin), del: i => pDel(i), reset: () => pReset(), sel: () => psel },
      haut: { pts: () => hLoad().map(o => ({ s: o.s, h: o.h, o: o.o, k: o.k, n: o.n, x: o.x, z: o.z })), sel: () => [...hs].sort((a, b) => a - b), mode: () => hMode, open: () => hOpen(), view: () => (hvInit(), { a: hv.a, b: hv.b, zy: hv.zy }), geo: (s, h) => { const G = gGeo(); return [G.X0(s) / GW, G.Y0(h) / GH]; } } }; } });
  // points d'édition sur la carte (mode « Régler les hauteurs ») : clic, Maj+clic, Alt+glisser (rectangle) ; glisser depuis un point déplace la carte
  T2ZEditeur.section({ id: 'haut', si: trace, mode: () => hMode, // points affichés : ils passent avant les autres poignées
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
