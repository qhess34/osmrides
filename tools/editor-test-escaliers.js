'use strict';
/* Bloc « escaliers » de tools/editor-test.js (propriétaire 31/12) : node tools/editor-test.js --seulement=escaliers. Goudurix et Zeus du dépôt de jeu lus, rien n'est enregistré.
   Vérifie : fenêtre d'une zone de freinage : passerelle puis escalier choisis, appliqués à chaud ; escalier tiré à la souris le long de la passerelle, puis de l'autre côté ; second escalier, retrait, « Origine » ;
   passerelle posée sur un rail ordinaire et son escalier ; voie en bois : « sans objet ». CAPT=<préfixe> : capture facultative. */
module.exports = async function escaliers(T) {
  const { browser, ROOT, BASE, lancer, ed, sleep, drag } = T, fs = require('fs'), path = require('path'), S = require('../editor/schema.js');
  const out = [], errors = []; let fail = 0; const ok = (c, m, i) => { out.push((c ? '' : 'FAIL ') + m + (!c && i !== undefined ? ' ' + JSON.stringify(i) : '')); if (!c) fail++; };
  if (!['goudurix', 'zeus'].every(e => fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', e + '.js')))) return 0;
  const si = lancer({});
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(5000); p.on('pageerror', e => errors.push(String(e.message || e)));
    const ouvre = async el => { await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500); };
    await ouvre('goudurix');
    const cw = () => ed(p, `(ED.draft().site||{}).catwalks||null`), tours = () => ed(p, `ED.E('CATW.towers.map(t=>({z:t.zone,ty:t.type,i:t.i,sd:t.sd}))')`), info = id => ed(p, `(I=>I.zones.concat(I.lift||[],I.rails||[]).find(z=>z.id==='${id}').esc)(ED.freins.info())`);
    const voir = (x, z) => ed(p, `ED.E('cam.g=null;cam.follow=-1;cam.key="";cam.x=${x};cam.z=${z};cam.s=16;0')`), scr = (x, z) => ed(p, `ED.toScr(${x},${z})`), choix = async (k, v) => { await p.click(`#mSel [data-fb="${k}"][data-v="${v}"]`); await sleep(350); };
    const n0 = await ed(p, `ED.chargements()`);
    await ed(p, `ED.freins.show('B1')`); await sleep(200); if (await p.isEnabled('#mSel #bFRev')) { await p.click('#mSel #bFRev'); await sleep(400); } await choix('cw', 'none'); // « Origine » d'abord : le dépôt de jeu a déjà ses escaliers
    ok(await p.locator('#mSel [data-fb^="esc"]').count() === 0, 'escaliers : sans passerelle, aucun choix d\'escalier');
    await choix('cw', 'both');
    ok(await p.getAttribute('#mSel [data-fb="esc0"][data-v="none"]', 'aria-pressed') === 'true' && !(await tours()).some(t => t.z === 'B1'), 'escaliers : passerelle posée, « Aucun » par défaut, rien de dessiné');
    await choix('esc0', 'straight'); const c1 = await cw(), t1 = (await tours()).filter(t => t.z === 'B1');
    ok(c1.stairs.B1.length === 1 && c1.stairs.B1[0].type === 'straight' && t1.length === 1 && t1[0].ty === 'straight' && await ed(p, 'ED.modal()'), 'escaliers : « Droit, demi-tours » écrit (GAME.site.catwalks.stairs.B1), dessiné, fenêtre gardée', c1);
    await choix('esc0', 'spiral'); ok((await tours()).find(t => t.z === 'B1').ty === 'spiral', 'escaliers : type changé (colimaçon)');
    // vrai geste : tirer le rond blanc à l'autre bout de la passerelle, puis de l'autre côté de la voie
    await p.keyboard.press('Escape'); await sleep(100);
    const bouts = await ed(p, `ED.E('(()=>{const w=CATW.walks.find(q=>q.id==="B1"),e=CATW.infos("B1").L[0],V=[];for(let i=w.i0;i<=w.i1;i++){const q=TR[i].p,s=CATW.suivre("B1",q.x,q.z);if(s&&s.i===i)V.push(i);}const k=Math.round(PROF.eff(e.s)/DS),j=Math.abs(V[0]-k)>Math.abs(V[V.length-1]-k)?V[0]:V[V.length-1],f=TR[j],l=Math.hypot(f.R.x,f.R.z),sd=e.side==="right"?1:-1;return {e:[e.x,e.z],side:e.side,k,j,P:[1,-1].map(m=>[f.p.x+f.R.x/l*1.5*sd*m,f.p.z+f.R.z/l*1.5*sd*m])};})()')`);
    await voir((bouts.e[0] + bouts.P[0][0]) / 2, (bouts.e[1] + bouts.P[0][1]) / 2); await sleep(250);
    await drag(p, await scr(...bouts.e), await scr(...bouts.P[0])); await sleep(400); const t2 = (await tours()).find(t => t.z === 'B1'), i2 = (await info('B1')).L[0];
    ok(Math.abs(t2.i - bouts.j) <= 2 && i2.side === bouts.side && (await cw()).stairs.B1[0].s === i2.s && Math.abs(bouts.j - bouts.k) > 4, 'escaliers : tiré à la souris jusqu\'à l\'autre bout de la passerelle, même côté', { t2, bouts, i2 });
    await drag(p, await scr(i2.x, i2.z), await scr(...bouts.P[1])); await sleep(400); const i3 = (await info('B1')).L[0];
    ok(i3.side !== bouts.side && Math.abs((await tours()).find(t => t.z === 'B1').i - bouts.j) <= 2, 'escaliers : tiré de l\'autre côté de la voie : change de passerelle (« Les deux »)', i3);
    if (process.env.CAPT) await p.screenshot({ path: process.env.CAPT + '-carte.jpg', type: 'jpeg', quality: 60 });
    { const q = await scr(i3.x, i3.z); await p.mouse.click(q[0], q[1]); await sleep(300); } ok(await ed(p, 'ED.modal()') && await p.locator('#mSel [data-fb="esc0"]').count() === 4, 'escaliers : clic sur le rond blanc = fenêtre de la zone');
    if (process.env.CAPT) await p.locator('#mSel .box').screenshot({ path: process.env.CAPT + '-fenetre.jpg', type: 'jpeg', quality: 60 });
    await choix('esd0', bouts.side); ok((await info('B1')).L[0].side === bouts.side, 'escaliers : côté choisi dans la fenêtre');
    await choix('esc1', 'ladder'); const L2 = (await info('B1')).L; ok(L2.length === 2 && L2[1].type === 'ladder' && Math.abs(L2[1].s - L2[0].s) > 2, 'escaliers : second escalier (échelle) ajouté loin du premier', L2);
    ok(!S.validate(await ed(p, 'ED.draft()'), { blocs: await ed(p, 'ED.freins.info().zones.length') }).errors.length, 'escaliers : schéma valide');
    await choix('esc0', 'none'); ok((await cw()).stairs.B1.length === 1 && (await cw()).stairs.B1[0].type === 'ladder', 'escaliers : « Aucun » retire l\'escalier');
    await p.click('#mSel #bFRev'); await sleep(400); ok(!((await cw()) || {}).stairs && await ed(p, `ED.chargements()`) === n0, 'escaliers : « Origine » de la zone les retire ; tout à chaud, jeu jamais rechargé'); await p.keyboard.press('Escape');
    // rail ordinaire : passerelle posée au clic, escalier porté par elle
    const r = await ed(p, `ED.E('(()=>{const F=freinsEd(),Z=F.zones.concat([F.lift,F.gare]),pris=s=>Z.some(z=>s>z.a-16&&s<z.b+16);let b=null;for(let i=40;i<N-40;i++){const q=TR[i],s=i*DS;if(pris(s)||envers(i)||inTunS(s)||q.p.y-ST_Y<4||NIVM.size)continue;let m=9;for(let j=0;j<N;j+=3){const d=Math.abs(j-i);if(Math.min(d,N-d)>30)m=Math.min(m,Math.hypot(TR[j].p.x-q.p.x,TR[j].p.z-q.p.z));}if(m>=9){b=[q.p.x,q.p.z];break;}}return b;})()')`);
    ok(!!r, 'escaliers : un rail ordinaire dégagé trouvé'); if (r) { await voir(r[0], r[1]); await sleep(250); const q = await scr(...r); await p.mouse.click(q[0], q[1]); await sleep(300); ok(await ed(p, `(ED.sel()||{}).id`) === 'Rail', 'escaliers : clic sur le rail nu = fenêtre « Rail du circuit »', [q, await ed(p, 'ED.sel()')]); if (process.env.CAPT) await p.screenshot({ path: process.env.CAPT + '-rail.jpg', type: 'jpeg', quality: 50 }); await choix('cw', 'left'); await choix('esc0', 'ladder');
      const c = await cw(), t = (await tours()).find(t => t.z === 'T0'); ok(c.rails.length === 1 && c.rails[0].stairs.length === 1 && t && t.ty === 'ladder' && t.sd === -1, 'escaliers : passerelle posée sur un rail ordinaire, son échelle écrite avec elle (catwalks.rails[0].stairs)', { c, t });
      await choix('cw', 'none'); ok(!((await cw()) || {}).rails && !(await tours()).some(t => t.z === 'T0'), 'escaliers : passerelle retirée, son échelle aussi'); }
    await ouvre('zeus'); for (const id of ['Lift', 'B1']) { await ed(p, `ED.freins.show('${id}')`); await sleep(250); ok(/escaliers\s*sans objet/i.test(await p.textContent('#mSel')) && !await p.locator('#mSel [data-fb^="esc"],#mSel [data-fb="cw"]').count(), 'escaliers : voie en bois (' + id + ') : « sans objet »'); await p.keyboard.press('Escape'); }
    await p.close();
  } catch (e) { fail++; out.push('FAIL exception ' + String(e && e.message || e).split('\n')[0]); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  ok(!errors.length, 'escaliers : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
  console.log('escaliers de service :\n  ' + out.join('\n  ')); return fail;
};
