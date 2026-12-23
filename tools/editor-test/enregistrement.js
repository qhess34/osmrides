'use strict';
// Diff, sauvegarde, relecture après redémarrage, effet dans jeu.html (lot 1 de tools/editor-test.js, appelé par base.js)
module.exports = async (C, { id, ok, errors, page }) => {
  const { ed, fs, gp, S, stopServer, startServer, browser, BASE, ROOT, MOT, sleep, CHECK, execFileSync, path } = C;
  // ── diff puis sauvegarde ──
  await page.click('#bDiff'); await page.waitForSelector('#diff .a', { timeout: 5000 });
  const nAdd = await page.$$eval('#diff .a', e => e.length);
  ok(nAdd > 5 && !(await page.isDisabled('#bSave')), `diff affiché (${nAdd} lignes ajoutées)`);
  await page.click('#bSave'); await page.waitForFunction(() => window.ED.saved >= 1, null, { timeout: 5000 });
  const exp = await ed(page, `ED.draft()`);
  ok(fs.existsSync(gp(id)) && fs.readFileSync(gp(id), 'utf8') === S.text(exp), 'lieux/parc/asterix/' + id + '.game.js écrit (JSON strict, normalisé)');
  ok(!(await ed(page, `ED.dirty`)), 'plus de modification en attente');
  await page.close();
  // ── redémarrage du serveur, relecture ──
  await stopServer(); await startServer();
  const p2 = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  p2.on('pageerror', e => errors.push(String(e.message || e)));
  await p2.goto(BASE + '/editor/?site=' + id); await p2.waitForFunction(() => window.ED && window.ED.ready, null, { timeout: 30000 });
  const rd = await p2.evaluate(`ED.draft()`);
  ok(JSON.stringify(S.normalize(rd)) === JSON.stringify(S.normalize(exp)) && !(await p2.evaluate('ED.dirty')), 'relecture identique après redémarrage du serveur');
  ok(await p2.isHidden('#secMig'), 'pas de migration reproposée');
  await p2.close(); await stopServer();
  // ── jeu.html (file://) ──
  const jp = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  jp.on('pageerror', e => errors.push('jeu: ' + String(e.message || e)));
  await jp.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
  await jp.waitForFunction(() => typeof gateList === 'function' && typeof render === 'function', null, { timeout: 30000 });
  await jp.evaluate(() => { localStorage.clear(); act('speed', 0); G.wx.next = 1e6; });
  const ov = exp.barriers.b1;
  const gj = await jp.evaluate(`(()=>{const g=gateList().find(x=>x.key==='b1');return g&&{h:g.g.h,a:g.g.a,open:g.g.open};})()`);
  const ea = [ov.x + Math.cos(ov.ang * Math.PI / 180) * ov.len, ov.z + Math.sin(ov.ang * Math.PI / 180) * ov.len];
  ok(gj && gj.open === true && Math.abs(gj.h[0] - ov.x) < 1e-6 && Math.abs(gj.h[1] - ov.z) < 1e-6 && Math.hypot(gj.a[0] - ea[0], gj.a[1] - ea[1]) < 1e-6,
    'jeu : barrière b1 appliquée (pivot, position fermée, ouverte au départ)');
  ok(await jp.evaluate(`gateList().length===2&&!BARS[1].open`), 'jeu : b2 présente, fermée au départ');
  { const qj = await jp.evaluate(`queueEntry()`);
    ok(qj.game && qj.ang === exp.queueEntry.ang && qj.want === exp.queueEntry.len,
    `jeu : entrée de la file appliquée (${qj.len} m à ${qj.ang}°${qj.clamped ? ', ramenée sur la surface praticable' : ''})`); }
  const rj = await jp.evaluate(`ctlRooms()`), re = exp.controlRooms[0];
  ok(rj.length === 1 && ['x', 'z', 'angle', 'w', 'd'].every(k => rj[0][k] === re[k]), 'jeu : salle de contrôle appliquée');
  // dessin : couleur du local au centre de la salle (toits retirés, caméra sur la salle)
  const px = await jp.evaluate(`(()=>{const r=ctlRooms()[0];act('roof');cam.g=null;cam.follow=-1;cam.key='';cam.x=r.x;cam.z=r.z;cam.s=30;for(let i=0;i<60;i++)render(.05);
    const t=r.angle*Math.PI/180,lx=-r.w*.3,lz=-r.d*.3,X=(r.x+lx*Math.cos(t)-lz*Math.sin(t)-cam.x)*cam.s+VW/2,Z=(r.z+lx*Math.sin(t)+lz*Math.cos(t)-cam.z)*cam.s+VH/2;
    const d=ctx.getImageData(Math.round(X*DPR),Math.round(Z*DPR),1,1).data;return [d[0],d[1],d[2]];})()`);
  ok(Math.abs(px[0] - 0x3a) < 14 && Math.abs(px[1] - 0x43) < 14 && Math.abs(px[2] - 0x4f) < 14, `jeu : salle dessinée à sa nouvelle place (pixel ${px})`);
  // clic sur la carte : à mi-longueur du vantail ouvert de b1 = fermeture de b1 seule ; visiteurs arrêtés devant ; nouveau clic = ouverture
  const clk = async () => { const c = await jp.evaluate(`(()=>{const g=BARS[0];cam.g=null;cam.follow=-1;cam.key='';cam.x=g.h[0];cam.z=g.h[1];cam.s=24;render(.05);const e=g.t>.5?g.a:g.b,x=g.h[0]+(e[0]-g.h[0])*.6,z=g.h[1]+(e[1]-g.h[1])*.6,rc=cv.getBoundingClientRect();
    return {x:rc.left+(x-cam.x)*cam.s+VW/2,y:rc.top+(z-cam.z)*cam.s+VH/2};})()`); await jp.mouse.click(c.x, c.y); await sleep(100); };
  await clk(); ok(await jp.evaluate(`!BARS[0].open&&!BARS[1].open`), 'jeu : clic sur la carte = b1 fermée, b2 inchangée');
  const blk = await jp.evaluate(`(()=>{if(!G.open)act('open');G.crowd=3;for(let i=0;i<3000;i++)step(.05);const x=SEG_IN.bx.find(x=>x.b===BARS[0]);return {d:x&&x.d,past:G.queue.filter(v=>v.mode==='q'&&(v.e!==SEG_IN||SEG_IN.len-v.r>x.d)).length,wait:G.queue.filter(v=>v.mode==='q'&&v.e===SEG_IN).length};})()`);
  ok(blk.d != null && blk.past === 0 && blk.wait > 0, `jeu : b1 fermée, visiteurs arrêtés devant (${blk.wait}), aucun au-delà`);
  await clk(); ok(await jp.evaluate(`BARS[0].open`), 'jeu : nouveau clic = b1 ouverte');
  // logique : visiteurs qui entrent dans la file et la parcourent (barrière d'entrée ouverte, fourches ouvertes)
  const vis = await jp.evaluate(`(()=>{if(!G.open)act('open');for(let i=0;i<4000;i++){step(.05);}return {q:G.queue.filter(v=>v.mode==='q'&&(v.e!==SEG_IN||SEG_IN.len-v.r>SEG_IN.bx[0].d)).length};})()`);
  ok(vis.q > 0, `jeu : visiteurs au-delà de b1 rouverte (${vis.q})`);
  await jp.close();
  if (CHECK) {
    const r = (() => { try { return execFileSync(process.execPath, [path.join(ROOT, 'tools/check.js'), id], { encoding: 'utf8', env: process.env }); } catch (e) {
      return String(e.stdout || '') + 'FAIL'; } })();
    const last = r.trim().split('\n'), line = last.find(l => /offpath=/.test(l)) || '', gm = (r.match(/bars: [^|\n]*/) || [''])[0];
    ok(/\nPASS\s*$/.test('\n' + r.trim().split('\n').pop() + '\n') || /^PASS$/m.test(r),
      `check.js ${id} avec game.js : ${r.trim().split('\n').pop()} ${line.split(' (')[0]} ${line.match(/strollQ=\d+/) || ''} ${gm}`);
  }
  // zone d'attente appliquée : polygone, visiteurs à leur place dans le polygone, deux par portillon, évacuation depuis le polygone
  const jp2 = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  jp2.on('pageerror', e => errors.push('jeu: ' + String(e.message || e)));
  await jp2.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
  await jp2.waitForFunction(() => typeof reBoard === 'function' && typeof render === 'function', null, { timeout: 30000 });
  const za = await jp2.evaluate(`(()=>{localStorage.clear();act('speed',0);G.wx.next=1e6;if(!G.open)act('open');for(const l of LOOPS)l.on=true;buildQueue();
    let n=0,out=0,wout=0;for(let i=0;i<6000;i++){step(.05);if(i%25)continue;G.plat.forEach((r,j)=>{if(r&&r.on){n++;const s=slotPos(j);if(!pipA(BAREA,s[0],s[2]))out++;}});
      for(const k of G.walkers)if(k.kind==='wait'&&k.i>BVIA.pre.length+1&&!pipA(BAREA,k.x,k.z))wout++;}
    const per=GUNITS.map((_,u)=>G.plat.filter((r,j)=>r&&r.on&&seatUnit(j).u===u).length),on=G.plat.filter(r=>r&&r.on).length+G.platR.filter(r=>r&&r.on).length;
    const travOn=G.platR.filter((r,j)=>r&&r.on&&BRES[j].t).length,travMax=Math.max(0,...BRES.filter((p,j)=>p.t&&G.platR[j]&&G.platR[j].on).map(p=>latA(p[0],p[2])-PGATE));
    const res=G.platR.filter(r=>r&&r.on).length,resOut=BRES.filter(p=>!inA(p[0],p[2],.19)).length,V=boardViaEnd(),eJump=BVIA.e?Math.hypot(BVIA.e[0]-V.end[0],BVIA.e[1]-V.end[1]):-1;
    const wIn=G.walkers.filter(k=>k.kind==='wait'&&pipA(BAREA,k.x,k.z)).length;act('evac');const ev=G.walkers.filter(k=>k.kind==='evac'&&k.pe>0&&pipA(BAREA,k.pts[0][0],k.pts[0][2])).length;
    return {pts:BAREA,n,out,wout,per,on:on+wIn,ev,cap:GPR>1?S_COLS:CSEATS,left:G.plat.filter(r=>r).length+G.platR.filter(r=>r).length,res,nres:BRES.length,resOut,eJump,gd:GDEPTH,trav:BRES.filter(p=>p.t).length,travOn,travMax};})()`);
  ok(JSON.stringify(za.pts) === JSON.stringify(exp.boardAreas[0].pts), 'jeu : zone d\'attente appliquée (polygone de game.js)');
  ok(za.n > 0 && za.out === 0 && za.wout === 0,
    `jeu : visiteurs dans le polygone (${za.n} relevés à leur place, ${za.out} hors du polygone ; en marche : ${za.wout} hors)`);
  ok(za.per.every(c => c <= za.cap) && za.on > 0, `jeu : visiteurs par portillon ${za.per.join(' ')} (au plus ${za.cap})`);
  ok(za.ev === za.on && za.left === 0, `jeu : évacuation depuis le polygone (${za.ev} / ${za.on})`);
  ok(za.nres > 0 && za.res > 0 && za.resOut === 0, `jeu : la zone d'attente se remplit (réserve : ${za.res} visiteurs sur ${za.nres} places, toutes dans le polygone)`);
  ok(za.eJump >= 0 && za.eJump < .45, `jeu : entrée dans le polygone au point de fin de file (écart ${za.eJump.toFixed(2)} m)`);
  ok(za.gd === exp.board.depth && za.trav > 0 && za.travOn > 0 && za.travMax <= exp.board.depth - .4 + .01,
    `jeu : travées de ${za.gd} m, visiteurs dans les rangs ajoutés (${za.travOn} sur ${za.trav} places, ${za.travMax.toFixed(2)} m des portillons au plus)`);
  await jp2.close();
  // travées réglées sans zone éditée (GAME.boardAreas retiré dans la page) : rangs supplémentaires remplis, visiteurs à la profondeur choisie, évacuation
  const jp3 = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  jp3.on('pageerror', e => errors.push('jeu: ' + String(e.message || e)));
  await jp3.goto('file://' + ROOT + '/jeu.html?type=parc&lieu=asterix&el=' + id + '&mode=sandbox' + MOT);
  await jp3.waitForFunction(() => typeof reBoard === 'function' && typeof render === 'function', null, { timeout: 30000 });
  const zc = await jp3.evaluate(`(()=>{localStorage.clear();act('speed',0);G.wx.next=1e6;delete GM.boardAreas;reBoard();if(!G.open)act('open');for(const l of LOOPS)l.on=true;buildQueue();
    let mx=0,n=0,bad=0;for(let i=0;i<6000;i++){step(.05);if(i%25)continue;G.platR.forEach((r,j)=>{if(r&&r.on){n++;const l=latA(BRES[j][0],BRES[j][2])-PGATE;mx=Math.max(mx,l);if(!BRES[j].t||l>GDEPTH-.39)bad++;}});}
    const on=G.platR.filter(r=>r&&r.on).length;act('evac');for(let i=0;i<800;i++)step(.05);
    return {gd:GDEPTH,rows:GROWS,nres:BRES.length,n,mx,bad,on,left:G.plat.filter(r=>r).length+G.platR.filter(r=>r).length+G.walkers.filter(k=>k.kind==='wait').length};})()`);
  ok(zc.gd === exp.board.depth && zc.nres > 0 && zc.n > 0 && zc.bad === 0 && zc.left === 0,
    `jeu sans zone éditée : ${zc.rows} rangs, réserve dans les travées (${zc.n} relevés, ${zc.mx.toFixed(2)} m au plus, ${zc.bad} hors travée), évacuation (${zc.left} restant)`);
  await jp3.close();
};
