'use strict';
// Rails mobiles sur la carte : --seulement=rails
module.exports = async (C) => {
  const { ONLY, fs, path, ROOT, gp, startServer, browser, BASE, sleep, ed, S, stopServer } = C;
  let fail = 0;
  const RAILS_UI = require('./rails-ui.js')(C);
  for (const id of !ONLY || ONLY === 'rails' ? ['oziris', 'hourra', 'zeus'] : []) {
    const out = [], errors = [];
    const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; };
    if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.js'))) continue;
    const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null; if (had != null) fs.unlinkSync(gp(id));
    try {
      await startServer();
      const pn = await browser.newPage({ viewport: { width: 1200, height: 760 } });
      pn.on('pageerror', e => errors.push('rails: ' + String(e.message || e)));
      await pn.goto(BASE + '/editor/?site=' + id);
      const rdn = async () => { for (;;) { await pn.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 });
        await sleep(700); if (await pn.evaluate(() => window.ED.ready && window.ED.isReady())) return; } };
      await rdn();
      ok(!(await pn.$('#siteBox input[data-p^="yard.laneD"]')) && !(await pn.$('#siteBox input[data-p="yard.post"]')) &&
        !(await pn.$('#siteBox input[data-p="yard.laneGap"]')) && !(await pn.$('#siteBox input[data-p="yard.retract.d"]')),
        `rails ${id} : plus aucun champ chiffré du pont dans la section « Attraction »`);
      const R = await ed(pn, `ED.E('railsEd()')`);
      ok(R && R.rails.length >= 1 && R.car.length >= 2 && !R.rec,
        `rails ${id} : ${R.rails.map(r => r.name).join(', ')} ; positions ${R.car.map(q => q.name + (q.conn ? '' : ' (non connectée)')).join(', ')}`);
      if (typeof RAILS_UI === 'function') await RAILS_UI(id, pn, rdn, ok, R);
      { // garage séparé du rail mobile (propriétaire 17/12) : fenêtre d'un rail = positions seulement ; réglages de l'appareil et du garage = clic sur la voie de garage
        await ed(pn, `ED.rails.sel(${JSON.stringify(R.rails[0].id)})`); await ed(pn, 'ED.openSel()'); await sleep(200);
        const sansG = await ed(pn, 'ED.modal()') && !(await pn.$('#mSel [data-p="yard.move.v"]')); await pn.keyboard.press('Escape'); await sleep(100);
        const V = await ed(pn, `ED.E('garageEd()')`); let fen = false;
        for (let i = 3; V && i < 10 && !fen; i++) { const L = V[0].pts, q = L[Math.floor(L.length * i / 10)];
          await ed(pn, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${q[0]};cam.z=${q[1]};cam.s=9;0')`); await sleep(150);
            const c = await ed(pn, `ED.toScr(${q[0]},${q[1]})`); await pn.mouse.click(c[0], c[1]); await sleep(250);
            if ((await ed(pn, 'ED.sel()&&ED.sel().tab')) === 'train') { await pn.click('#mSel #bTGar'); await sleep(250); } // train garé dessus : bouton de sa fenêtre
          fen = (await ed(pn, 'ED.sel()&&ED.sel().id')) === 'voie' && await ed(pn, 'ED.modal()') && /Garage/.test(await pn.textContent('#mSel')) &&
            await pn.isVisible('#mSel [data-p="yard.move.v"]'); await pn.keyboard.press('Escape'); await sleep(100); }
        ok(sansG && fen, `rails ${id} : fenêtre du rail sans réglages du garage ; clic sur la voie de garage = fenêtre « Garage » (vitesses, durée, noms)`); }
      // bornes (serveur) : rail inconnu, double pos/lock, distance hors bornes, nom vide ou en double, clé refusée ; champs de 0.6.0 tolérés (avertissement), non réécrits
      const bad = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{yard:{rails:{x:{pos:[]},garage:{pos:[{name:'a',d:99},{name:'a',d:0,z:1},{name:'',d:1}],lock:'circuit'},circuit:{lock:'circuit'}}}}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=3)`);
      ok(bad === true, 'rails : rail inconnu, verrouillage invalide, valeurs hors bornes refusés par le serveur');
      const good = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{yard:{post:1,laneD:{'1':2},retract:{d:3},rails:{circuit:{pos:[{name:'P',d:0},{name:'Hors voie',d:-6.123}]},garage:{lock:'circuit'}}}}}})}).then(r=>r.json()).then(j=>j.ok!==false)`);
      ok(good === true, 'rails : format valide accepté, anciens champs du pont tolérés');
      const grp = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{yard:{rails:{groups:[{rails:['circuit','garage'],pos:[{name:'P',d:{circuit:0,garage:3.2}},{name:'Hors voie',d:{circuit:-6,garage:-2.8}}]}]}}}}})}).then(r=>r.json()).then(j=>j.ok!==false)`);
      const grpBad = await ed(pn, `fetch('/api/diff/parc/asterix/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:{site:{yard:{rails:{groups:[{rails:['circuit','garage'],pos:[{name:'P',d:{circuit:0,garage:3.2}},{name:'Q',d:{circuit:-6,garage:0}}]},{rails:['garage'],pos:[{name:'G',d:{garage:0}}]}]}}}}})}).then(r=>r.json()).then(j=>j.ok===false&&j.errors.length>=2)`);
      ok(grp === true && grpBad === true, 'rails : format à groupes accepté (deux rails, positions communes) ; bloc déformé et rail dans deux groupes refusés');
      const n = S.normalize({ site: { yard: { post: 1, laneGap: 2,
        rails: { garage: { lock: 'circuit' }, circuit: { pos: [{ name: 'P', d: 0 }, { name: 'X', d: -6.123 }] } } } } }).site.yard;
      ok(!('post' in n) && !('laneGap' in n) && n.rails.circuit.pos[1].d === -6.12 && Object.keys(n.rails).join() === 'circuit,garage',
        'rails : arrondi au centimètre, champs de 0.6.0 non réécrits');
      await pn.close();
    } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); }
    ok(!errors.length, 'rails : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    console.log(id + ' (rails) :\n  ' + out.join('\n  '));
  }
  // ── réimport depuis OSM (osmrides#54, #57 point 7 ; docs/ref/import-osm.md) : FAUX serveur OSM local (CORS), aucun réseau ; le navigateur télécharge, aperçu par catégorie,
  //    « Bâtiments » seuls cochés : la gare rehaussée dans le faux OSM est réécrite, le circuit et le reste du décor restent au caractère près ; le jeu se recharge ; fichier rendu à la fin
  return fail;
};
