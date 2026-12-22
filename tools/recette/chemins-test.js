#!/usr/bin/env node
'use strict';
/* Chemins sur les VRAIES données figées (docs/ref/recette.md, docs/ref/decor.md « Chemins ») : node tools/recette/chemins-test.js [--port=8795]
   Règle générale (propriétaire 17/12 : « on se base sur OSM, le moteur interprète, l'éditeur corrige ») : tout highway est un chemin dessiné d'après SES tags (surface, width,
   layer / level), cliquable (fenêtre « Chemin <id> »), jamais d'après OSM.attrs. Cas réel : way 1590758100 de Vol d'Icare (footway, layer 1, surface asphalt, width 1),
   dessiné en allée de sable large et non cliquable quand OSM.attrs ne le listait pas. Trois états des données importées, chacun dans l'éditeur (clic de souris réel) :
     import  : tel que créé par « Ajouter une attraction » ;
     sansAttr: OSM.attrs retiré (données importées avant les attributs, ou réimport sans la catégorie « tags ») ;
     horsFile: OSM.attrs retiré ET le chemin sorti de la topologie de la file (OSM.src.paths) : chemin ordinaire au-dessus du sol.
   Sortie : une ligne par vérification, puis PASS ou FAIL (n). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = require('./lib.js'), DEF = require('./defauts.js');
const argv = process.argv.slice(2), PORT = +((argv.find(a => a.startsWith('--port=')) || '').slice(7)) || 8795, ID = 'w1590758100';
const res = [];
function note(nom, c, info) {
  const d = DEF.find(x => new RegExp(x.test).test(nom)), etat = d ? (c ? 'FAIL' : 'connu') : c ? 'ok' : 'FAIL';
  res.push(etat); console.log((etat === 'ok' ? 'ok    ' : etat === 'connu' ? 'connu ' : 'FAIL  ') + nom + (etat !== 'ok' ? '  — ' + (d && c ? 'défaut corrigé : retirer la ligne de tools/recette/defauts.js' : d ? d.raison : JSON.stringify(info)).slice(0, 300) : ''));
}
// réécrit <el>.data.js (const OSM={…}) après fn(OSM)
function retouche(f, fn) {
  const t = fs.readFileSync(f, 'utf8'), i = t.indexOf('const OSM='), c = {}; vm.createContext(c); vm.runInContext(t.slice(i).replace(/^const OSM=/, 'OSM='), c);
  fn(c.OSM); fs.writeFileSync(f, t.slice(0, i) + 'const OSM=' + JSON.stringify(c.OSM) + ';\n');
}
(async () => {
  const A = R.ATTR.filter(a => a.id === 'vol-d-icare'); let d, b;
  try {
    d = await R.depot(A.map(a => Object.assign({}, a, { ancien: null })), PORT); b = await R.pw.chromium.launch();
    const c = d.crees[0], f = path.join(d.L, c.el + '.data.js');
    for (const etat of ['import', 'sansAttr', 'horsFile']) {
      if (etat === 'sansAttr') retouche(f, O => { delete O.attrs; });
      if (etat === 'horsFile') retouche(f, O => { for (const k in O.src.paths) O.src.paths[k] = O.src.paths[k].filter(r => r[0] !== ID); });
      const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
      await p.goto(d.base + '/editor/?site=' + R.LIEU.join('/') + '/' + c.el); await R.editeurPret(p);
      const E = s => p.evaluate(`ED.E(${JSON.stringify(s)})`), base = `vol-d-icare ${ID} (${etat})`;
      const m = await E(`(()=>{const a=QWAYS.find(a=>a.id==="${ID}"),F=LY.foot.filter(p=>p.id==="${ID}");return {attrs:Array.isArray(OSM.attrs),a:a&&{t:a.t,q:a.q,rk:a.rk,p:a.p},
        sable:F.some(p=>footFill(p)===TEX.sand),large:F.some(p=>(p.fw||footW(p.pts))>1.41),n:F.length,tex:(OSML.ways&&OSML.ways["${ID}"]||{}).tex,qwp:QWP.some(q=>q[2]==="${ID}")};})()`);
      if (etat !== 'import') note(base + ' : OSM.attrs absent des données (précondition)', !m.attrs);
      if (etat === 'sansAttr') { const s = await E(`(()=>{const a=QWAYS.find(a=>a.id==="w1590758105");return {pt:OSM.pathTags&&OSM.pathTags.w1590758105,a:a&&{q:a.q,t:a.t}};})()`); // chemin d'un seul way (hors OSM.feats) : tags de la catégorie « chemins »
        note('vol-d-icare w1590758105 (sansAttr) : chemin de la file hors OSM.feats : tags lus dans OSM.pathTags (import, catégorie chemins), cliquable', !!s.pt && s.pt.surface === 'asphalt' && !!s.a && s.a.q && s.a.t.surface === 'asphalt', s); }
      note(base + ' : chemin lu dans OSM (QWAYS, tags du way : surface asphalt, width 1, layer 1)', !!m.a && m.a.t.surface === 'asphalt' && m.a.t.width === '1' && m.a.rk === 1, m.a && m.a.t);
      note(base + ' : ni sable ni allée large (surface et width de ses tags)', !m.sable && !m.large, m);
      note(base + ' : surface lue du tag (asphalte), sans OSM.attrs', m.tex === 'asphalt', m.tex);
      if (etat === 'horsFile') note(base + ' : hors de la file : allée dessinée à son rang (1,4 m, asphalte)', m.n > 0 && !m.a.q && !m.qwp, m);
      else note(base + ' : dans la file (topologie de l\'import) : la file le dessine', m.a && m.a.q && m.qwp && m.n === 0, m);
      // clic de souris réel sur le chemin : fenêtre « Chemin w1590758100 » (cinq points du tracé essayés)
      let titre = null, vus = [];
      if (m.a) for (const fr of [.5, .3, .7, .15, .85]) { const P = m.a.p; let L = 0; const sg = []; for (let i = 1; i < P.length; i++) { sg.push(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); L += sg[i - 1]; }
        let t = L * fr, q = P[P.length - 1]; for (let i = 1; i < P.length; i++) { if (t <= sg[i - 1]) { const k = t / (sg[i - 1] || 1); q = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; break; } t -= sg[i - 1]; }
        await p.keyboard.press('Escape'); await E(`cam.g=null;cam.follow=-1;cam.key="";cam.x=${q[0]};cam.z=${q[1]};cam.s=9;0`); await R.sleep(150);
        const s = await p.evaluate(`ED.toScr(${q[0]},${q[1]})`); await p.mouse.click(s[0], s[1]); await R.sleep(250);
        const t1 = await p.evaluate('ED.modal()') ? (await p.textContent('#mSelT')).trim() : null; vus.push(t1 || 'rien'); if (t1 === 'Chemin ' + ID) { titre = t1; break; } }
      note(base + ' : clic = fenêtre « Chemin ' + ID + ' »', !!titre, vus);
      // ordre vertical (propriétaire 22/12) : au croisement avec la voie (sans layer), le chemin layer=1 est dessiné au-dessus d'elle (liste triée, rang 1) et prend le clic
      if (m.a) { const c = await E(`(()=>{const P=QWAYS.find(a=>a.id==="${ID}").p;let b=null,d=1e9;for(let i=0;i<N;i++){const q=TR[i].p,e=dPl(q.x,q.z,P);if(e<d){d=e;b=[q.x,q.z,rkAt(i*DS)];}}
          return {d,p:b,dessus:(typeof QUP!=="undefined"&&QUP.some(u=>u.r===1&&u.ids.has("${ID}")))||UPS.some(u=>u.it&&u.r===1&&u.e.id==="${ID}")};})()`);
        await p.keyboard.press('Escape'); await E(`cam.g=null;cam.follow=-1;cam.key="";cam.x=${c.p[0]};cam.z=${c.p[1]};cam.s=20;0`); await R.sleep(150);
        const s = await p.evaluate(`ED.toScr(${c.p[0]},${c.p[1]})`); await p.mouse.click(s[0], s[1]); await R.sleep(250); const t1 = await p.evaluate('ED.modal()') ? (await p.textContent('#mSelT')).trim() : null;
        note(base + ' : au croisement avec la voie (rang ' + c.p[2] + ') : dessiné au-dessus d\'elle, il prend le clic', c.d < .5 && c.p[2] === 0 && c.dessus && t1 === 'Chemin ' + ID, { c, t1 }); }
      if (titre) { const txt = await p.textContent('#selBox'), cur = await p.$eval(`#selBox select[data-l="ways.${ID}.tex"]`, e => e.options[e.selectedIndex].textContent).catch(() => null);
        note(base + ' : fenêtre : surface=asphalt lue du tag, texture d\'origine asphalte (OSM)', /surface=asphalt/.test(txt) && /width=1/.test(txt) && /asphalte \(OSM\)/.test(cur || ''), { cur }); }
      // garde-corps de la file (propriétaire 22/12) : aucun bout isolé de moins de 1,5 m, aucun en travers de la file (passage), aucune coupure sur le chemin qui franchit la voie
      const g = await E(`(()=>{const l=R=>R.reduce((s,q,i)=>i?s+Math.hypot(q[0]-R[i-1][0],q[1]-R[i-1][1]):0,0),P=(typeof QPCS==="undefined"?[]:QPCS),x=[];for(const p of P)for(const q of p.R)if(SEGS.some(g=>dPl(q[0],q[1],g.P)<.2))x.push(q.slice(0,2));
          const Q=QWS.filter(q=>q.wid==="${ID}"||dPl(q.x,q.z,QWAYS.find(a=>a.id==="${ID}").p)<.05&&!q.wid),t=[];for(const q of Q)for(const e of [1,-1]){const w=q.w/2+.05,a=q.x-q.tz*e*w,b=q.z+q.tx*e*w;if(!P.some(p=>dPl(a,b,p.R)<.6))t.push([a,b]);}
          return {n:P.length,x,t,iso:P.filter(p=>!p.lie&&l(p.R)<1.5).length,nq:Q.length};})()`);
      if (etat !== 'horsFile') note(base + ' : garde-corps continu des deux côtés du chemin, rien en travers de la file, aucun bout isolé', g.n > 0 && !g.x.length && !g.t.length && !g.iso, g);
      note(base + ' : éditeur sans erreur de page', !errs.length, errs.slice(0, 2));
      await p.close();
    }
  } catch (e) { note('exception : ' + String(e && e.message || e).split('\n')[0], false); }
  finally { if (b) await b.close(); if (d) await d.arreter(); }
  const n = res.filter(r => r === 'FAIL').length; console.log(n ? 'FAIL (' + n + ')' : 'PASS'); process.exit(n ? 1 : 0);
})();
