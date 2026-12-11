'use strict';
/* Bloc « ele » de tools/editor-test.js (#74, propriétaire 11/12 : renvoi de « ele » vers OSM) : node tools/editor-test.js --seulement=ele (ou tunnel-ele ; un seul éditeur à la fois, port 8791 ;
   Zeus du dépôt de jeu lu, rien n'est enregistré ni envoyé). Les nœuds de voie importés (OSM.trackNodes) sont SIMULÉS dans le jeu (Zeus n'a pas encore été réimporté avec eux), le service
   d'altitude aussi (route Playwright : aucun appel réseau réel). Vérifie, dans « Envoyer vers OSM » : profil modifié (GAME.profile) -> un écart « ele » par nœud dont la hauteur a changé,
   altitude = référence + hauteur réglée (0,1 m) ; référence lue dans OSM (nœud de gare avec ele) ; sans référence : renvoi désactivé avec la raison ; référence saisie sur un nœud de la
   gare (renvoyée sur ce nœud) ; altitude du sol par le service (simulé). */
module.exports = async function ele(T) {
  const { browser, ROOT, BASE, lancer, ed, sleep } = T, fs = require('fs'), path = require('path');
  const out = [], errors = []; let fail = 0; const ok = (c, m) => { out.push((c ? '' : 'FAIL ') + m); if (!c) fail++; if (process.env.DBG) console.log((c ? '' : 'FAIL ') + m); };
  const el = 'zeus'; if (!fs.existsSync(path.join(ROOT, 'lieux', 'parc', 'asterix', el + '.js'))) return 0;
  const si = lancer({});
  try {
    await si.pret;
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(String(e.message || e)));
    let dem = 0; await p.route('https://api.open-meteo.com/**', r => { dem++; r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ elevation: [95.2] }) }); });
    await p.goto(BASE + '/editor/?site=parc/asterix/' + el); await p.waitForFunction(() => window.ED && window.ED.ready && window.ED.isReady(), null, { timeout: 60000 }); await sleep(500);
    const rdy = async n0 => { await p.waitForFunction(k => ED.chargements() > k && ED.ready && ED.isReady(), n0, { timeout: 60000 }); await sleep(500); };
    // profil modifié : un point du milieu du circuit monté de 3 m (GAME.profile, jeu reconstruit)
    let k = await ed(p, `ED.chargements()`); await ed(p, `ED.prof.init()`); await rdy(k); // profil de départ (comme « Régler les hauteurs »)
    const fix = await ed(p, `ED.prof.info().fix`), PP = await ed(p, `ED.prof.pts()`), iB = PP.findIndex((q, i) => i > PP.length / 3 && !fix.some(f => q[0] > f[0] - 30 && q[0] < f[1] + 30)), b = { s: PP[iB][0] };
    b.h = await ed(p, `+ED.E('PROF.h(${b.s})').toFixed(2)`);
    k = await ed(p, `ED.chargements()`); await ed(p, `ED.prof.set(${iB},${b.s},${(b.h + 3).toFixed(2)})`); await rdy(k);
    ok(await ed(p, `Array.isArray(ED.draft().profile)`) && Math.abs(await ed(p, `ED.E('PROF.h(${b.s})')`) - (b.h + 3)) < .05, `ele : profil modifié (s = ${b.s} m : ${b.h} -> ${(b.h + 3).toFixed(2)} m), jeu reconstruit`);
    // nœuds de voie simulés tous les 5 m (s d'origine), gare = nœuds entre st0 et st1 ; ele : altitude OSM = 112,4 m + hauteur d'origine (gare seulement ou tous)
    const mk = (eleGare, eleAll) => ed(p, `ED.E(\`(()=>{const L=PROF.L0,a=PROF.tag0.st0,b=PROF.tag0.st1,o=PROF.s0,h=PROF.h0,m=o.length,h0=s=>{if(s>=o[m-1])return h[m-1];let i=0,j=m-1;while(j-i>1){const k=(i+j)>>1;if(o[k]<=s)i=k;else j=k;}return h[i]+(h[j]-h[i])*(s-o[i])/((o[j]-o[i])||1);};
      const T=[];for(let s=0,k=0;s<L-1;s+=5,k++){const st=s>=a&&s<=b;T.push([+s.toFixed(1),'n'+(900000+k),2,(st?${eleGare}:${eleAll})?+(112.4+h0(+s.toFixed(1))).toFixed(1):null,st?1:0]);}OSM.trackNodes=T;return T.length;})()\`)`);
    const nN = await mk(true, false);
    const open = async () => { await ed(p, 'ED.osmItems=null'); await p.click('#bOsm'); await p.waitForSelector('#modalOsm.on'); await p.waitForFunction(() => Array.isArray(ED.osmItems), null, { timeout: 10000 }); await sleep(150); };
    const items = () => ed(p, `ED.osmItems.filter(x=>x.role==='node')`), near = await ed(p, `ED.E('OSM.trackNodes').reduce((a,q)=>Math.abs(q[0]-${b.s})<Math.abs(a[0]-${b.s})?q:a)`);
    await open(); let I = await items(); const oe = await p.textContent('#oEle'), nb = I.find(x => x.id === near[1]), hn = await ed(p, `ED.E('PROF.h(${near[0]})')`);
    const CH = await ed(p, `ED.eleNodes.filter(n=>Math.abs(n.h1-n.hs)>=.05).map(n=>n.s)`), nCh = CH.length, far = await ed(p, `ED.eleNodes.filter(n=>Math.abs(n.s-${b.s})>80&&Math.abs(n.h1-n.h0)>=.05).length`);
    ok(nCh > 0 && CH.every(s => Math.abs(s - b.s) < 80), `ele : nœuds changés seulement autour du point réglé (${nCh} entre s = ${Math.min(...CH)} et ${Math.max(...CH)} m) ; ${far} nœud(s) loin de lui à moins de 0,5 m de l'origine (profil de départ simplifié) : non proposés`);
    ok(nN > 20 && nCh > 0 && I.length === nCh && /Valeur déjà dans OSM : 112,4 m/.test(oe) && /Référence : 112,4 m \(lue dans OSM\)/.test(oe), `ele : référence lue dans OSM (nœuds de gare : 112,4 m) ; ${I.length} écart(s) « ele » = nœuds dont la hauteur a changé (${nCh} sur ${nN})`);
    ok(nb && nb.from === '' && nb.to === (Math.round((112.4 + hn) * 10) / 10).toFixed(1) && /nœud/.test(await p.textContent('#oList')) && /ele : <code>|ele :/.test(await p.innerHTML('#oList')), `ele : nœud ${near[1]} : ele (absent) -> ${nb && nb.to} (référence + hauteur réglée ${hn.toFixed(2)} m), case cochée`);
    await p.click('#oClose');
    // sans référence : aucun nœud de gare n'a ele -> renvoi désactivé, raison affichée
    await mk(false, true); await open(); I = await items();
    ok(I.length === 0 && /aucune altitude de référence/.test(await p.textContent('#oEle')) && await p.$eval('#oEleRef option[value="osm"]', o => o.disabled), 'ele : sans ele sur la gare : renvoi des altitudes désactivé, raison affichée, « Valeur déjà dans OSM » grisée');
    // référence saisie sur un nœud de la gare (seule valeur numérique, donnée du monde réel)
    await p.selectOption('#oEleRef', 'saisie'); await sleep(150);
    ok(/donnée du monde réel/.test(await p.textContent('#oEle')) && await p.locator('#oEleAlt').count() === 1, 'ele : saisie de l\'altitude d\'un nœud de la gare, signalée comme donnée du monde réel');
    const g0 = await p.$eval('#oEleNd', s => s.value); await p.fill('#oEleAlt', '120'); await p.click('#oEleOk'); await sleep(150); I = await items();
    const h0g = await ed(p, `ED.E('PROF.h(OSM.trackNodes.find(q=>q[1]==="${g0}")[0])')`), nb2 = I.find(x => x.id === near[1]);
    ok(I[0] && I[0].id === g0 && I[0].ref && I[0].to === '120.0' && nb2 && nb2.to === (Math.round((120 - h0g + hn) * 10) / 10).toFixed(1) && nb2.from !== '', `ele : référence saisie (${g0} = 120,0 m) : renvoyée sur ce nœud en tête, nœud ${near[1]} : ${nb2 && nb2.from} -> ${nb2 && nb2.to}`);
    // altitude du sol par le service (simulé : 95,2 m)
    await p.selectOption('#oEleRef', 'dem'); await p.waitForFunction(() => /Sol à|injoignable/.test(document.getElementById('oEle').textContent), null, { timeout: 10000 }); I = await items(); const nb3 = I.find(x => x.id === near[1]);
    ok(dem === 1 && /Sol à 95,2 m/.test(await p.textContent('#oEle')) && I[0].ref && nb3 && nb3.to === (Math.round((95.2 + hn) * 10) / 10).toFixed(1), `ele : « Altitude du sol à cet endroit » (service simulé, 95,2 m) : ${near[1]} -> ${nb3 && nb3.to}`);
    await p.click('#oClose');
    ok(!errors.length, 'ele : aucune erreur de page' + (errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''));
    await p.close();
  } catch (e) { ok(false, 'ele : ' + (e && e.message || e)); }
  finally { if (si.exitCode === null && !si.signalCode) { const w = new Promise(r => si.once('exit', r)); si.kill('SIGTERM'); await w; } }
  console.log(el + ' (renvoi des altitudes ele vers OSM : référence, écarts) :\n  ' + out.join('\n  '));
  return fail;
};
