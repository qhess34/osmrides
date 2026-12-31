'use strict';
// Reconstruction sans rien voir (propriétaire 31/12 : « il y a encore des refresh lors de modif sur l'éditeur ») : --seulement=echange
// Pendant qu'un second jeu se prépare, l'ancien reste affiché et réglable ; à l'échange : même vue, mêmes voisines, même fenêtre, rien de perdu de ce qui a été fait entre-temps.
module.exports = async C => {
  const { ONLY, fs, path, ROOT, gp, startServer, browser, BASE, sleep, ed, stopServer } = C, id = 'zeus';
  if (ONLY && ONLY !== 'echange' || !fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', id + '.js'))) return 0;
  let fail = 0; const out = [], errors = [], ok = (c, m) => { out.push((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  const had = fs.existsSync(gp(id)) ? fs.readFileSync(gp(id), 'utf8') : null;
  try {
    await startServer();
    const p = await browser.newPage({ viewport: { width: 1200, height: 760 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    const pret = () => p.waitForFunction(() => window.ED && ED.ready && ED.isReady(), null, { timeout: 30000 }), voisines = () => ed(p, `ED.E('VOISINES.length')`);
    const fini = n => p.waitForFunction(n => ED.chargements() > n && ED.ready && ED.isReady(), n, { timeout: 30000 }), charge = () => ed(p, 'ED.chargements()');
    const image = async () => { await sleep(400); return (await p.locator('#stage').screenshot()).toString('base64'); };
    await p.goto(BASE + '/editor/?site=parc/asterix/' + id); await pret();
    await p.waitForFunction(() => ED.E('VOISINES_REFUS.length+VOISINES.length') >= ED.E('LIEUX.find(l=>l.id===SITE.lieu).elements.length') - 1, null, { timeout: 30000 }); const v0 = await voisines();
    const w = await ed(p, `ED.E('(()=>{const a=QWAYS.find(a=>!a.q&&largeurDe(a).src==="moteur"),q=a.p[a.p.length>>1];return {id:a.id,x:q[0],z:q[1]};})()')`);
    await ed(p, `ED.objet({t:'file',w:'${w.id}'},${w.x},${w.z})`); await sleep(300);

    // largeur saisie : à chaque image de l'éditeur, un jeu est affiché, réglable, avec ses voisines et la fenêtre ouverte
    let n = await charge();
    await p.evaluate(v => { const o = window.__vu = { n: 0, bloque: 0, fenetre: 0, voisines: 0, voile: 0 }; const f = () => { if (window.__vu !== o) return; o.n++; if (!ED.isReady()) o.bloque++; else if (ED.E('VOISINES.length') < v) o.voisines++;
      if (!ED.modal() || !ED.sel() || ED.sel().t !== 'file') o.fenetre++; if (document.getElementById('voile')) o.voile++; requestAnimationFrame(f); }; f(); }, v0);
    await p.fill(`#mSel [data-larg="${w.id}"]`, '3.3'); await p.press(`#mSel [data-larg="${w.id}"]`, 'Tab'); await fini(n); await sleep(200);
    const o = await p.evaluate(() => { const o = window.__vu; window.__vu = null; return o; });
    ok(v0 > 0 && !o.bloque && !o.fenetre && !o.voisines && !o.voile, `échange : largeur changée, jeu toujours affiché et réglable, fenêtre et ${v0} voisines jamais perdues ${JSON.stringify(o)}`);
    ok(await ed(p, `ED.E('QWAYS.find(a=>a.id==="${w.id}").lg.w')`) > 3.2, 'échange : largeur de 3,3 m dessinée par le nouveau jeu');
    ok(await ed(p, `document.querySelectorAll('#stage iframe').length===1&&document.querySelector('#stage iframe').id==='fr'`), 'échange : un seul cadre ensuite');

    // reconstruction sans changement : image identique (vue, voisines, poignées)
    await p.keyboard.press('Escape'); await ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.s=3;0')`); const a = await image(); n = await charge(); await ed(p, 'reconstruire()'); await fini(n); const b = await image();
    const ecart = await p.evaluate(async L => { const D = []; for (const s of L) { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); D.push(g.getImageData(0, 0, c.width, c.height).data); }
      let k = 0; for (let i = 0; i < D[0].length; i += 4) if (Math.abs(D[0][i] - D[1][i]) + Math.abs(D[0][i + 1] - D[1][i + 1]) + Math.abs(D[0][i + 2] - D[1][i + 2]) > 30) k++; return k / (D[0].length / 4); }, [a, b]);
    ok(ecart < .002, `échange : même image avant et après (${(ecart * 100).toFixed(3)} % de points différents)`);

    // pendant la préparation : carte déplacée, salle posée (réglage à chaud), saisie commencée ; rien n'est perdu
    n = await charge(); await ed(p, `ED.objet({t:'file',w:'${w.id}'},${w.x},${w.z})`); await sleep(200);
    await p.evaluate(i => { largPose(i, 2.4); const c = ED.E('cam'); c.x += 5; c.s = 14; const M = GM(); M.controlRooms = [{ id: 'poste', x: 3, z: 4, angle: 0, w: 3, d: 2, main: true }]; panel(); }, w.id);
    const cam = await ed(p, `({x:ED.E('cam').x,s:ED.E('cam').s})`); await p.focus(`#mSel [data-larg="${w.id}"]`); await p.keyboard.press('Control+A'); await p.keyboard.type('2.9'); await sleep(2500);
    ok(await p.inputValue(`#mSel [data-larg="${w.id}"]`) === '2.9' && await charge() === n + 1 && !await ed(p, 'ED.ready'), 'échange : attend la fin de la saisie en cours');
    n = await charge(); await p.keyboard.press('Tab'); await fini(n);
    const r = await ed(p, `({w:ED.draft().look.ways['${w.id}'].w,s:ED.E('ctlRooms()')[0],x:ED.E('cam').x,z:ED.E('cam').s})`);
    ok(r.w === 2.9 && r.s.x === 3 && r.s.w === 3 && Math.abs(r.x - cam.x) < .01 && r.z === cam.s, 'échange : largeur saisie, salle posée et vue changée pendant la préparation gardées ' + JSON.stringify(r));

    // réglage à chaud fait pendant la préparation (sans apercu) : repris par le nouveau jeu
    n = await charge(); await p.evaluate(i => { largPose(i, 2.2); setTimeout(() => { GM().controlRooms[0].x = 6; }, 100); }, w.id); await fini(n);
    ok(await ed(p, `ED.E('ctlRooms()')[0].x`) === 6 && await ed(p, `ED.draft().controlRooms[0].x`) === 6, 'échange : salle glissée pendant le chargement du nouveau jeu gardée');

    // nouveau jeu qui ne se charge pas (fichier du moteur coupé) : l'ancien reste, la dernière modification s'annule
    await p.route('**/noyau/applique.js*', r => r.abort()); const e0 = errors.length; await ed(p, `setSite(['stopBack'],3.3)`); await p.waitForSelector('#bUndoSite', { state: 'attached', timeout: 15000 }); errors.splice(e0); await p.unroute('**/noyau/applique.js*');
    ok(await ed(p, 'ED.isReady()') && await voisines() === v0 && (await ed(p, 'ED.draft()')).site.stopBack === 3.3, 'échange : nouveau jeu qui ne se charge pas, ancien toujours affiché et réglable');
    await ed(p, `document.getElementById('bUndoSite').click()`); await sleep(200);
    ok(!((await ed(p, 'ED.draft()')).site || {}).stopBack && await ed(p, 'ED.ready') && !await ed(p, `!!document.getElementById('bUndoSite')`), 'échange : « Annuler la dernière modification » la retire');
    await p.close();
  } catch (e) { ok(false, 'échange : arrêté : ' + String(e.message || e).split('\n')[0]); // les lignes déjà obtenues restent affichées
  } finally { await stopServer(); if (had != null) fs.writeFileSync(gp(id), had); else if (fs.existsSync(gp(id))) fs.unlinkSync(gp(id)); }
  ok(!errors.length, 'échange : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 2).join(' | ') : ''));
  console.log(out.join('\n')); return fail;
};
