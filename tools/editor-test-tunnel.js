'use strict';
/* Bloc « tunnel » de tools/editor-test.js (#74, propriétaire 11/12) : node tools/editor-test.js --seulement=tunnel (ou tunnel-ele : ce bloc et celui des altitudes ; un seul éditeur à la fois,
   port 8791 ; Zeus du dépôt de jeu lu, rien n'est enregistré ni envoyé). Vérifie : clic sur un tunnel de la carte = fenêtre « Tunnel » (matière en liste, « Origine » = valeur OSM),
   choix d'une matière = GAME.tunnels[<id OSM>].material, appliqué à chaud (teinte de la galerie du moteur, aucun rechargement), accepté par le schéma du serveur, écart proposé dans
   « Envoyer vers OSM » (material sur l'objet du tunnel), « Origine » retire le réglage. */
module.exports = async function tunnel(T) {
  const { browser, ROOT, BASE, lancer, ed, sleep } = T, fs = require('fs'), path = require('path');
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
  const el = 'zeus'; if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', el + '.js'))) return 0;
  const si = lancer({});
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500);
    const n0 = await ed(p, `ED.chargements()`), L = await ed(p, `ED.tunnels.list()`), t = L.find(o => o.ids.length && o.under === 'roof') || L.find(o => o.ids.length);
    ok(!!t, 'tunnel : ' + L.length + ' tunnel(s) dessiné(s), dont un avec son objet OSM (' + (t ? t.ids.map(o => o.id).join(', ') + ', ' + t.under : '-') + ')');
    if (t) {
      const id = t.ids[0].id, voir = (x, z) => ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${x}+260/6;cam.z=${z};cam.s=6;0')`);
      // point de la carte où le clic tombe sur ce tunnel (rien de plus prioritaire dessus)
      const cand = []; if (t.poly) { const xs = t.poly.map(q => q[0]), zs = t.poly.map(q => q[1]); for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) cand.push([Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * i / 12, Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * j / 12]); } else cand.push(...t.ax);
      let pt = null; for (const c of cand) { const h = await ed(p, `ED.hit(${c[0]},${c[1]})`); if (h && h.t === 'tunnel' && h.i === t.i) { pt = c; break; } }
      ok(!!pt, 'tunnel : point cliquable sur l\'emprise du tunnel');
      if (pt) {
        await voir(pt[0], pt[1]); await sleep(200); const q = await ed(p, `ED.toScr(${pt[0]},${pt[1]})`); await p.mouse.click(q[0], q[1]); await sleep(400);
        const txt = await p.textContent('#selBox');
        ok(await ed(p, 'ED.modal()') && /Tunnel/.test(txt) && await p.locator('#selBox [data-tmat]').count() >= 9 && /béton/.test(txt) && /pierre/.test(txt) && /brique/.test(txt) && /origine : /.test(txt) && !(await p.locator('#selBox input[type=number],#selBox input[type=text]').count()), 'tunnel : clic sur la carte = fenêtre « Tunnel » : matières en liste (béton, pierre, brique…), origine, aucune saisie');
        const col0 = await ed(p, `ED.E('tunnelsEd()[${t.i}].col')`);
        await p.click('#selBox [data-tmat="brick"]'); await sleep(400);
        const d = await ed(p, `ED.draft().tunnels`), t1 = await ed(p, `ED.E('tunnelsEd()[${t.i}]')`);
        ok(d && d[id] && d[id].material === 'brick' && t1.mat === 'brick' && t1.col === '#8a6558' && t1.col !== col0 && await ed(p, `ED.chargements()`) === n0 && (await ed(p, 'ED.dernier')).chaud.includes('tunnels') && await ed(p, 'ED.modal()'),
          `tunnel : « brique » : GAME.tunnels.${id}.material, teinte du moteur ${col0} -> ${t1.col}, appliqué à chaud (aucun rechargement), fenêtre gardée`);
        ok(/modifié/.test(await p.textContent('#selBox')) && await p.isEnabled('#selBox #bTunRev'), 'tunnel : étiquette « modifié », « Origine » disponible');
        const v = await ed(p, `fetch('/api/diff/parc/asterix/${el}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:ED.draft()})}).then(r=>r.json())`);
        ok(v && v.ok !== false && (v.diff || []).some(l => l.t === '+' && /"tunnels"/.test(l.s)), 'tunnel : réglage accepté par le schéma du serveur (diff du fichier)');
        await p.keyboard.press('Escape'); await sleep(150);
        await p.click('#bOsm'); await p.waitForSelector('#modalOsm.on'); await p.waitForFunction(() => Array.isArray(ED.osmItems), null, { timeout: 10000 });
        const it = await ed(p, `ED.osmItems.filter(x=>x.role==='tunnel')`), ol = await p.textContent('#oList');
        ok(it.length === t.ids.length && it.every(x => x.key === 'material' && x.to === 'brick' && x.type === 'modify' && Number.isInteger(x.v)) && it[0].id === id && /material/.test(ol) && /brick/.test(ol), `tunnel : « Envoyer vers OSM » : material=brick proposé sur ${it.map(x => x.id + ' v' + x.v).join(', ')} (avant : ${it.map(x => x.from || '(absent)').join(', ')}), case cochée`);
        await p.click('#oClose'); await sleep(150);
        await voir(pt[0], pt[1]); await sleep(200); await p.mouse.click(q[0], q[1]); await sleep(400); await p.click('#selBox #bTunRev'); await sleep(400);
        ok(!(await ed(p, `'tunnels' in ED.draft()`)) && await ed(p, `ED.E('tunnelsEd()[${t.i}].col')`) === col0 && await ed(p, `ED.chargements()`) === n0, 'tunnel : « Origine » retire GAME.tunnels, teinte OSM rendue, à chaud');
        await p.keyboard.press('Escape');
      }
    }
    ok(!errors.length, 'tunnel : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    await p.close();
  } catch (e) { ok(false, 'tunnel : ' + (e && e.message || e)); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  console.log(el + ' (matière des tunnels : fenêtre, rendu, renvoi vers OSM) :\n  ' + out.join('\n  '));
  return fail;
};
