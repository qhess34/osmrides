#!/usr/bin/env node
'use strict';
/* Tests de caractère sur les VRAIES données OSM figées (docs/ref/recette.md) : node tools/recette/objets-test.js [--rapide] [--attractions=vol-d-icare,zeus] [--port=8793]
   Pour chaque attraction de attractions.js : dépôt de jeu jetable, attraction créée comme l'écran « Jeu » de l'éditeur (serveur de l'éditeur de CE dépôt, port 8793 par défaut),
   puis pour chaque type de la table objets.js et chaque objet OSM de ce type : importé, dessiné, clic réel dans l'éditeur (bonne fenêtre), réglage (GAME changé, carte changée),
   enregistrement, puis le jeu seul (jeu.html, file://) relit le GAME enregistré. Attraction avec un état « ancien » : créée avec lui, puis « Mettre à jour depuis OSM » avec
   l'état d'aujourd'hui (API du serveur), rails mobiles essayés de nouveau.
   --rapide : un objet par type et par attraction, plus les objets signalés (attractions.js « signales »). Sortie : une ligne par vérification (ok / FAIL / connu), puis PASS ou FAIL (n).
   Défauts connus : defauts.js (attendu en échec). Journal machine : variable RECETTE_JSON=<fichier> (liste des vérifications). */
const fs = require('fs'), path = require('path');
const R = require('./lib.js'), TYPES = require('./objets.js'), DEF = require('./defauts.js'), S = require(path.join(R.LIB, 'editor/schema.js'));
const argv = process.argv.slice(2), opt = k => (argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const RAPIDE = argv.includes('--rapide'), PORT = +opt('port') || 8793, CHOIX = opt('attractions') ? opt('attractions').split(',') : null;
const res = [], sleep = R.sleep;
function note(nom, c, info) {
  const d = DEF.find(x => new RegExp(x.test).test(nom));
  const etat = d ? (c ? 'FAIL' : 'connu') : c ? 'ok' : 'FAIL', txt = d && c ? 'défaut corrigé : retirer la ligne de tools/recette/defauts.js (' + d.raison + ')' : d ? d.raison : info;
  res.push({ nom, etat, info: txt === undefined ? undefined : String(typeof txt === 'string' ? txt : JSON.stringify(txt)).slice(0, 300) });
  console.log((etat === 'ok' ? 'ok    ' : etat === 'connu' ? 'connu ' : 'FAIL  ') + nom + (etat !== 'ok' && txt !== undefined ? '  — ' + res[res.length - 1].info : ''));
  return c;
}
const ED = (p, s) => p.evaluate(s);
// points de l'objet à essayer au clic : le long d'un tracé (milieu d'abord), à l'intérieur d'un polygone (centre, puis vers les sommets)
function points(P, ferme) {
  if (ferme) { const c = [P.reduce((s, q) => s + q[0], 0) / P.length, P.reduce((s, q) => s + q[1], 0) / P.length]; return [c].concat(P.filter((_, i) => i % Math.max(1, Math.floor(P.length / 4)) === 0).slice(0, 4).map(q => [(c[0] + q[0]) / 2, (c[1] + q[1]) / 2])); }
  const seg = []; let L = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(l); L += l; }
  return [.5, .3, .7, .15, .85].map(f => { let t = L * f; for (let i = 1; i < P.length; i++) { if (t <= seg[i - 1] && seg[i - 1] > 0) { const k = t / seg[i - 1]; return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; } t -= seg[i - 1]; } return P[P.length - 1]; });
}
// objets d'un type dans une attraction : ways OSM de la relation (ou de la zone pour `zone`), ou objets du moteur (barrières)
function objets(c, T, data) { // data : texte de <el>.data.js (filtre `retenu` du type)
  const W = new Map(c.els.filter(e => e.type === 'way').map(e => [e.id, e])), N = new Map(c.els.filter(e => e.type === 'node').map(e => [e.id, e])), pr = R.projection(c.spec);
  const rel = c.els.find(e => e.type === 'relation' && e.id === c.rel), mem = new Map((rel.members || []).filter(m => m.type === 'way').map(m => [m.ref, m.role]));
  const circ = new Set(c.spec.track_ways || []), [x0, x1, z0, z1] = c.spec.bbox, out = [];
  for (const w of W.values()) {
    const P = w.nodes.map(i => N.get(i)).filter(Boolean).map(pr); if (P.length < 2) continue;
    const zone = P.every(q => q[0] > x0 && q[0] < x1 && q[1] > z0 && q[1] < z1);
    if (!T.est(w, { spec: c.spec, membre: mem.has(w.id), role: mem.get(w.id), circuit: circ.has(w.id), zone })) continue;
    if (T.retenu && data && !T.retenu(data, 'w' + w.id)) continue;
    out.push({ id: 'w' + w.id, n: w.id, P, ferme: w.nodes.length > 3 && w.nodes[0] === w.nodes[w.nodes.length - 1] });
  }
  out.sort((a, b) => a.n - b.n);
  const sig = new Set(c.a.signales || []), max = RAPIDE ? 1 : T.max || 1e9;
  return out.filter((o, i) => i < max || sig.has(o.n));
}
async function cliquer(p, q) {
  await p.keyboard.press('Escape'); await sleep(40);
  await ED(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${q[0]};cam.z=${q[1]};cam.s=9;0')`); await sleep(120);
  const s = await ED(p, `ED.toScr(${q[0]},${q[1]})`); await p.mouse.click(s[0], s[1]); await sleep(220);
  if (await p.$('#mSel #bQfChemin') && await p.isVisible('#mSel #bQfChemin')) { await p.click('#mSel #bQfChemin'); await sleep(150); } // chemin court caché par le losange de fin de file : bouton de sa fenêtre
  return { s, titre: await ED(p, 'ED.modal()') ? (await p.textContent('#mSelT')).trim() : null };
}
async function pret(p) { await R.editeurPret(p); }
async function regler(p, T, q, s) { // premier réglage présent dans la fenêtre ouverte ; rend { fait, change, voit }
  for (const sel of T.reglage || []) {
    const el = await p.$(sel); if (!el || !(await el.isVisible()) || await el.isDisabled() || await el.getAttribute('aria-pressed') === 'true') continue; // déjà choisi : réglage suivant
    const carte = async () => { await ED(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${q[0]};cam.z=${q[1]};cam.s=20;0')`); await sleep(700); /* zoom où les toits sont effacés : une allée en intérieur (OzIris w1580105927) ne se voit qu'ainsi */ await p.evaluate(() => { const m = document.getElementById('mSel'); if (m) m.style.visibility = 'hidden'; }); const i = await p.screenshot({ clip }); await p.evaluate(() => { const m = document.getElementById('mSel'); if (m) m.style.visibility = ''; }); return i; }; // la carte seule : la fenêtre (posée à côté de l'objet depuis 0.22) n'entre pas dans la mesure
    const avant = await ED(p, 'JSON.stringify(ED.draft())'), clip = { x: Math.max(0, s[0] - 70), y: Math.max(0, s[1] - 70), width: 140, height: 140 }, img0 = await carte();
    if (await el.evaluate(e => e.tagName === 'SELECT')) { const v = await el.evaluate(e => { const o = [...e.options].map(x => x.value).filter(x => x && x !== e.value); return o[0]; }); await el.selectOption(v); }
    else await el.click();
    await sleep(300); await pret(p); await sleep(300);
    const apres = await ED(p, 'JSON.stringify(ED.draft())'), img1 = await carte();
    return { fait: sel, change: apres !== avant, voit: !img0.equals(img1) };
  }
  return { fait: null };
}
async function editer(b, d, c, base) { // éditeur ouvert sur l'attraction ; vérifie chaque type
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
  await p.goto(d.base + '/editor/?site=' + R.LIEU.join('/') + '/' + c.el); await pret(p);
  const data = fs.readFileSync(path.join(d.L, c.el + '.data.js'), 'utf8'), regles = new Set(); // un réglage par type et par attraction
  for (const T of TYPES) {
    if (T.moteur === 'gates') { // barrières de file calculées par le moteur
      const G = (await ED(p, 'ED.gates()')) || []; note(`${base} barriere : barrières de file calculées (${G.length})`, true);
      for (const g of G.slice(0, RAPIDE ? 1 : 3)) { const q = [g.g.h[0] + (g.g.a[0] - g.g.h[0]) * .6, g.g.h[1] + (g.g.a[1] - g.g.h[1]) * .6], r = await cliquer(p, q);
        note(`${base} barriere ${g.key} : fenêtre`, !!r.titre && new RegExp(T.fenetre).test(r.titre), r.titre); }
      continue;
    }
    const L = objets(c, T, data); if (!L.length) continue;
    for (const o of L) {
      const nom = `${base} ${T.id} ${o.id}`;
      note(nom + ' : importé', T.importe ? T.importe(data, o.id) : data.includes('"' + o.id + '"') || data.includes(String(o.n)), 'absent de ' + c.el + '.data.js');
      if (T.dessin) { const r = await ED(p, `(()=>{try{const G=ED.E(${JSON.stringify(T.dessin)})||[],O=${JSON.stringify(o.P)},tol=${T.tol || 1.5};
          const d=(q,a,b)=>{const vx=b[0]-a[0],vz=b[1]-a[1],l=vx*vx+vz*vz||1e-9,t=Math.max(0,Math.min(1,((q[0]-a[0])*vx+(q[1]-a[1])*vz)/l));return Math.hypot(a[0]+vx*t-q[0],a[1]+vz*t-q[1]);};
          let n=0;for(const q of O){let ok=false;for(const P of G){if(!P||!P.length)continue;const Q=P.map(x=>Array.isArray(x)?[x[0],x.length>2?x[2]:x[1]]:[x.x,x.z]);for(let i=0;i<Q.length&&!ok;i++)if(d(q,Q[i],Q[Math.min(i+1,Q.length-1)])<tol)ok=true;if(ok)break;}if(ok)n++;}return n/O.length;}catch(e){return 'erreur : '+e.message;}})()`);
        note(nom + ' : dessiné', typeof r === 'number' && r >= .6, typeof r === 'number' ? Math.round(r * 100) + ' % des points de l\'objet sous un tracé du moteur' : r); }
      if (T.etendue) { const r = await ED(p, `(()=>{try{const m=(ED.E(${JSON.stringify(T.etendue)})||[]).find(r=>r.id===${JSON.stringify(o.id)});if(!m)return 'absent';const O=${JSON.stringify(o.P)},A=m.pts[0],B=m.pts[m.pts.length-1],a=O[0],b=O[O.length-1],d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);return Math.max(Math.min(d(A,a),d(A,b)),Math.min(d(B,a),d(B,b)));}catch(e){return 'erreur : '+e.message;}})()`);
        note(nom + ' : étendue = géométrie OSM (± 0,5 m)', typeof r === 'number' && r <= .5, typeof r === 'number' ? 'écart des bouts ' + r.toFixed(2) + ' m' : r); }
      const vus = []; let bon = null;
      for (const q of points(o.P, o.ferme).slice(0, T.fenetre ? 5 : 1)) { const r = await cliquer(p, q); /* sans fenêtre propre : un seul clic, relevé */ vus.push(r.titre); if (T.fenetre && r.titre && new RegExp(T.fenetre.replace('{id}', o.id)).test(r.titre)) { bon = { q, s: r.s }; break; } }
      if (!T.fenetre) { note(nom + ' : pas de fenêtre propre (relevé : ' + ([...new Set(vus.filter(Boolean))].join(', ') || 'rien') + ')', true); continue; }
      if (!note(nom + ' : clic = fenêtre « ' + T.fenetre.replace(/[\^$]/g, '').replace('{id}', o.id) + ' »', !!bon, 'ouvert : ' + (vus.map(v => v || 'rien').join(', ')))) continue;
      if (T.positions) { let n = 0; for (const sel of T.positions) n += (await p.$$(sel)).length; note(nom + ' : positions réglables dans la fenêtre', n > 0, 'aucune position'); }
      if (T.reglage && T.reglage.length && !regles.has(T.id)) { regles.add(T.id);
        const g = await regler(p, T, bon.q, bon.s);
        if (g.fait) { note(nom + ' : réglage (' + g.fait.replace('#mSel ', '') + ') écrit dans GAME', g.change); if (T.voit) note(nom + ' : réglage visible sur la carte', g.voit); }
      }
    }
  }
  // enregistrement, puis le jeu seul relit GAME
  await p.keyboard.press('Escape');
  const draft = await ED(p, 'JSON.stringify(ED.draft())');
  if (draft && draft !== '{}') {
    await p.click('#bDiff'); await p.waitForSelector('#diff .a', { timeout: 30000 }); await p.click('#bSave'); await p.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 30000 });
    const gj = path.join(d.L, c.el + '.game.js'), sv = fs.existsSync(gj) && S.parse(fs.readFileSync(gj, 'utf8'));
    note(`${base} : réglages enregistrés (${c.el}.game.js)`, !!sv && JSON.stringify(trie(sv)) === JSON.stringify(trie(JSON.parse(draft))));
    const j = await b.newPage({ viewport: { width: 800, height: 600 } }), je = []; j.on('pageerror', e => je.push(String(e.message || e).slice(0, 160)));
    const mo = path.relative(d.dir, path.join(R.LIB, 'engine')).split(path.sep).join('/') + '/';
    await j.goto('file://' + path.join(d.dir, 'jeu.html') + '?type=' + R.LIEU[0] + '&lieu=' + R.LIEU[1] + '&el=' + c.el + '&mode=sandbox&moteur=' + mo);
    const ok = await j.waitForFunction(() => window.G && typeof act === 'function', null, { timeout: 30000 }).then(() => true, () => false);
    const g = ok && await j.evaluate(() => { try { return JSON.stringify(eval('GM')); } catch (e) { return null; } });
    note(`${base} : le jeu seul relit les réglages enregistrés`, ok && g && JSON.stringify(trie(JSON.parse(g))) === JSON.stringify(trie(sv)), ok ? 'GAME du jeu différent' : 'jeu non chargé');
    note(`${base} : jeu seul sans erreur de page`, !je.length, je.slice(0, 2).join(' | ')); await j.close();
  }
  note(`${base} : éditeur sans erreur de page`, !errs.length, errs.slice(0, 2).join(' | '));
  await p.close();
}
const trie = v => Array.isArray(v) ? v.map(trie) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, trie(v[k])])) : v;
(async () => {
  const T0 = Date.now(), A = R.ATTR.filter(a => !CHOIX || CHOIX.includes(a.id)); let d, b;
  try {
    d = await R.depot(A, PORT); b = await R.pw.chromium.launch();
    for (const c of d.crees) {
      if (/-ancien$/.test(c.el)) { // « Mettre à jour depuis OSM » avec l'état d'aujourd'hui (comme le bouton de l'éditeur, catégories toutes cochées)
        const sid = R.LIEU.join('/') + '/' + c.el; note(c.el + ' : état ancien créé sans rail mobile (précondition du scénario)', !/"tr0"/.test(fs.readFileSync(path.join(d.L, c.el + '.data.js'), 'utf8')));
        let r = await R.requete(d.base, 'POST', '/api/import/' + sid + '/preview', { elements: R.fixture(c.a) });
        if (note(c.el + ' : mise à jour depuis OSM (aperçu)', r.code === 200, r.j.error)) { r = await R.requete(d.base, 'POST', '/api/import/' + sid + '/write', { token: r.j.token }); note(c.el + ' : mise à jour depuis OSM (écrite)', r.code === 200, r.j.error); }
        c.els = R.fixture(c.a); // objets d'aujourd'hui
        const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto(d.base + '/editor/?site=' + sid); await pret(p);
        for (const T of TYPES.filter(t => t.id === 'rail-mobile')) for (const o of objets(c, T)) {
          let bon = false; const vus = []; for (const q of points(o.P, o.ferme)) { const x = await cliquer(p, q); vus.push(x.titre); if (x.titre && new RegExp(T.fenetre).test(x.titre)) { bon = true; break; } }
          note(`${c.el} après mise à jour : ${T.id} ${o.id} : clic = fenêtre « ${T.fenetre} »`, bon, 'ouvert : ' + vus.map(v => v || 'rien').join(', '));
          if (T.etendue) { const m = ((await ED(p, `ED.E(${JSON.stringify(T.etendue)})`)) || []).find(r => r.id === o.id), A = m && m.pts[0], B = m && m.pts[m.pts.length - 1], a = o.P[0], b = o.P[o.P.length - 1], dd = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1]);
            const e = m ? Math.max(Math.min(dd(A, a), dd(A, b)), Math.min(dd(B, a), dd(B, b))) : null; note(`${c.el} après mise à jour : ${T.id} ${o.id} : étendue = géométrie OSM (± 0,5 m)`, e != null && e <= .5, e == null ? 'absent' : 'écart ' + e.toFixed(2) + ' m'); } }
        await p.close(); continue;
      }
      await editer(b, d, c, c.el);
    }
  } catch (e) { note('exception : ' + String(e && e.message || e).split('\n')[0], false); }
  finally { if (b) await b.close(); if (d) await d.arreter(); }
  const n = res.filter(r => r.etat === 'FAIL').length;
  if (process.env.RECETTE_JSON) fs.writeFileSync(process.env.RECETTE_JSON, JSON.stringify({ duree: (Date.now() - T0) / 1000, verifs: res }, null, 1));
  console.log(n ? 'FAIL (' + n + ')' : 'PASS'); process.exit(n ? 1 : 0);
})();
