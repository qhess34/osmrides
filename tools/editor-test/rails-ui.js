'use strict';
// Rails mobiles sur la carte (osmrides#64, #69) : un seul mécanisme (groupes de rails verrouillés, positions communes) ; clic = fenêtre modale ; glisser aimanté ;
// position ajoutée, survolée (carte et liste), renommée en place, redéplacée (glisser), supprimée ; deux rails choisis sur la carte puis verrouillés ; Origine
module.exports = C => {
  const { ed, vuBloc, sleep, drag, S } = C;
async function RAILS_UI(id, pn, rdn, ok, R) {
  const st = () => ed(pn, `JSON.stringify(ED.E('({OFF,PO:POS_ORDER,RA,RET,X:POSX.length})'))`), s0 = await st();
  const F = R.frame, W = (u, v) => [F.x + F.tx * u + F.vx * v, F.z + F.tz * u + F.vz * v];
  const scr = (r, d, f = .5) => { const k = Math.min(r.pts.length - 2, Math.floor((r.pts.length - 1) * f)), a = r.pts[k], b = r.pts[k + 1],
    t = (r.pts.length - 1) * f - k, m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return ed(pn, `ED.toScr(${W(m[0], m[1] - d).join(',')})`); };
  const esc = async () => { await pn.keyboard.press('Escape'); await sleep(80); };
  const m = R.rails.find(r => r.id === R.master), d0 = m.d;
  { const [x, z] = W(m.pts[m.pts.length >> 1][0], m.pts[m.pts.length >> 1][1] - m.d); await ed(pn, `ED.objet({t:'rails',id:'${R.master}'},${x},${z})`); } // rail choisi, carte centrée dessus
  await sleep(300);
  ok(await ed(pn, `ED.modal()`) && await pn.isVisible('#mSel #bRAdd'), `rails ${id} : rail choisi, fenêtre modale (actions)`); await esc();
  // positions, noms, passerelles : appliqués à chaud (propriétaire 29/12), le jeu affiché n'est jamais rechargé
  await ed(pn, `ED.E('window.__vivant=1')`); const n0 = await ed(pn, 'ED.chargements()');
  const vivant = async () => (await ed(pn, `ED.E('window.__vivant')`)) === 1 && (await ed(pn, 'ED.chargements()')) === n0;
  { // passerelle de service d'un rail mobile (GAME.site.yard.catwalks) : écrite, relue par le moteur (CATW.yard), retour à aucune
    await ed(pn, `ED.rails.sel('${R.master}')`); await ed(pn, `ED.openSel()`);
    if (await ed(pn, `ED.E('SITE.kind')`) === 'wood') { // voie en bois : jamais de passerelle de service (bois-sans-passerelle) ; choix « sans objet », rien de dessiné
      ok(!(await pn.$('#mSel [data-rcw]')) && /sans objet/.test(await pn.textContent('#mSel')) && await ed(pn, `ED.E('CATW.yard.length')`) === 0,
        `rails ${id} : voie en bois : passerelle du rail « sans objet », aucune dessinée`); await esc();
    } else {
    ok(await pn.isVisible('#mSel [data-rcw="both"]') && (await pn.$$('#mSel [data-rcw]')).length === 4 &&
      await pn.getAttribute('#mSel [data-rcw="none"]', 'aria-pressed') === 'true',
      `rails ${id} : choix de passerelle du rail (Aucune / Gauche / Droite / Les deux), aucune au départ`);
    await pn.click('#mSel [data-rcw="both"]'); await rdn();
    const cw1 = await ed(pn, `ED.draft().site.yard.catwalks`), n1 = await ed(pn, `ED.E('CATW.yard.length')`);
    ok(cw1 && cw1[R.master] === 'both' && n1 > 0 && await ed(pn, `ED.modal()`) && await pn.getAttribute('#mSel [data-rcw="both"]', 'aria-pressed') === 'true',
      `rails ${id} : passerelle « Les deux » écrite dans yard.catwalks, relue par le moteur, dessinée`, [cw1, n1]);
    await pn.click('#mSel [data-rcw="left"]'); await rdn();
    ok((await ed(pn, `ED.draft().site.yard.catwalks`))[R.master] === 'left' && await ed(pn, `ED.E('CATW.yard.length')`) > 0, `rails ${id} : passerelle à gauche`);
    await pn.click('#mSel [data-rcw="none"]'); await rdn();
    ok(!(await ed(pn, `(ED.draft().site||{}).yard&&ED.draft().site.yard.catwalks`)) && await ed(pn, `ED.E('CATW.yard.length')`) === 0,
      `rails ${id} : retour à aucune (clé retirée, plus rien de dessiné)`); await esc();
    }
  }
  ok(await vivant(), `rails ${id} : passerelle changée sans rechargement`);
  const c0 = R.rails[0], ac = await scr(c0, c0.d);
  await pn.mouse.click(ac[0], ac[1]); await sleep(250);
  const G0 = await ed(pn, `ED.rails.groups()`), g0 = G0.find(g => g.rails.includes(c0.id));
  ok((await ed(pn, `ED.sel()&&ED.sel().id`)) === c0.id && await ed(pn, `ED.modal()`) && /Positions/.test(await pn.textContent('#mSel')) &&
    !(await pn.$('#mSel input[type=number]')), `rails ${id} : clic sur la carte = ${c0.name} choisi, fenêtre modale avec ses positions, aucune valeur à saisir`);
  ok(g0.pos.every(q => g0.rails.every(r => typeof q.d[r] === 'number')), `rails ${id} : positions liées à chaque rail du bloc (${g0.rails.join(' + ')})`);
  await esc();
  // glisser vers l'axe de la position suivante (voie ou circuit), lâché à 0,4 m près : aimanté exactement
  const a = await scr(m, d0), tgt = m.axes.find(x => Math.abs(x.d - d0) > 1) || m.axes[0], b = await scr(m, tgt.d + .4);
  await drag(pn, a, b); await sleep(200);
  const gh = await ed(pn, `ED.rails.ghost()`), sl = await ed(pn, `ED.sel()&&ED.sel().pos`), lg = sl != null && await pn.textContent(`#mSel [data-mvrow="${sl}"]`), tl = tgt.label === 'circuit' ? 'Sur le circuit' : 'En face de la ' + tgt.label;
  if (Math.abs(tgt.d - d0) < 1) ok(!gh && !(await ed(pn, `ED.modal()`)), `rails ${id} : rail à peine glissé, ramené par l'aimant sur « ${tgt.label} » : rien`);
  else ok(!gh && lg && lg.includes(tl) && /aucune position ajoutée/.test(await pn.textContent('#mSel')), `rails ${id} : rail glissé et aimanté en face de « ${tgt.label} », lâché sur la position existante : dite dans la fenêtre, rail remis à sa place`);
  ok(!(await ed(pn, `!!ED.draft().site`)), 'rails : lâcher sur une position existante n\'écrit rien');
  // position sans voie en face : « Ajouter une position », puis rail glissé hors des voies (vraie souris)
  await ed(pn, `ED.rails.sel('${R.master}')`); await ed(pn, `ED.openSel()`); await pn.click('#mSel #bRAdd'); await sleep(150);
  ok(!(await ed(pn, `ED.modal()`)), 'rails : « Ajouter une position » ferme la fenêtre, le rail est à glisser');
  { const dX = Math.max(...m.axes.map(x => x.d)) + 4, A = m.car ? m.d : d0; await ed(pn, `ED.E('cam.s=Math.min(cam.s,14);0')`); await sleep(150); await drag(pn, await scr(m, A), await scr(m, dX)); await rdn(); }
  ok(await vivant(), `rails ${id} : position ajoutée sans rechargement`);
  const s1 = JSON.parse(await st()), D1 = await ed(pn, `ED.draft().site.yard.rails`), G1 = D1.groups.find(g => g.rails.includes(R.master)), n = G1.pos.length - 1;
  ok(s1.X === 1 && G1.pos.length === G0.find(g => g.rails.includes(R.master)).pos.length + 1 && G1.rails.every(r => typeof G1.pos[n].d[r] === 'number') &&
    /^Position \d+$/.test(G1.pos[n].name) && (await ed(pn, `ED.sel()&&ED.sel().pos`)) === n && await ed(pn, `ED.modal()`),
    `rails ${id} : position ajoutée pour tout le bloc (${G1.pos[n].name} : ${JSON.stringify(G1.pos[n].d)}), sans voie en face pour le moteur (X1), fenêtre ouverte`);
  ok(G1.pos.every(q => !/^(P|G|X?\d+)$/.test(q.name)) && (await pn.$$('#mSel [data-mvname]')).length === G1.pos.length && !(await pn.$('#mSel [data-rnm], #mSel datalist')) &&
    !/Retiré|Hors service|Entretien|Attente/.test(await pn.textContent('#mSel')) && /Aucune voie en face/.test(await pn.textContent(`#mSel [data-mvrow="${n}"]`)),
    `rails ${id} : une ligne par position avec un seul champ « Nom », noms par défaut utiles (${G1.pos.map(q => q.name).join(', ')}), aucun nom proposé en bouton`);
  { // survol à la souris : ligne -> carte, carte -> ligne ; focus clavier ; rien d'écrit
    const av = JSON.stringify(await ed(pn, `ED.draft()`)), actif = () => ed(pn, `T2ZPositions.active()`), k = i => `rails:${m.car ? 'car' : 'ra'}:${i}`;
    const or = async (rr, d) => { let v = 0; for (const f of [.2, .35, .5, .65, .8]) { const q = await scr(rr, d, f); // pixels de la surbrillance sur la couche de l'éditeur, au milieu du rail
      v += await ed(pn, `(()=>{const c=document.getElementById('ov'),b=c.getBoundingClientRect(),f=document.getElementById('fr').getBoundingClientRect(),k=c.width/b.width,p=c.getContext('2d').getImageData(Math.round((${q[0]}-b.left)*k),Math.round((${q[1]}-b.top)*k),1,1).data;return p[3]>240&&p[0]>220&&p[1]>170&&p[2]<120?1:0;})()`); } return v; };
    const Rn = await ed(pn, `ED.E('railsEd()')`), bloc = Rn.rails.filter(x => G1.rails.includes(x.id));
    await pn.mouse.move(5, 5); await sleep(120); const v0 = []; // position existante, ni choisie ni sous le rail
     for (const x of bloc) v0.push(await or(x, G1.pos[n - 1].d[x.id]));
    await pn.hover(`#mSel [data-mvrow="${n - 1}"] .mvq`); await sleep(150);
    const v1 = []; for (const x of bloc) v1.push(await or(x, G1.pos[n - 1].d[x.id]));
    ok(await actif() === k(n - 1) && v1.every(v => v >= 3) && v0.every(v => v <= 1) && await pn.$eval(`#mSel [data-mvrow="${n - 1}"]`, e => e.classList.contains('surv')),
      `rails ${id} : ligne survolée = tous les rails du bloc surlignés à leur place (${bloc.map(x => x.id).join(' + ')} ; points surlignés avant ${v0}, pendant ${v1})`);
    let vu = null; for (const f of [.5, .3, .7, .15, .85]) { const q = await scr(m, G1.pos[n].d[m.id], f); await pn.mouse.move(q[0], q[1]); await sleep(120); vu = await actif(); if (vu === k(n)) break; }
    ok(vu === k(n) && await pn.$eval(`#mSel [data-mvrow="${n}"]`, e => e.classList.contains('surv')), `rails ${id} : position survolée sur la carte = surlignée, sa ligne aussi (${vu})`);
    await pn.mouse.move(5, 5); await sleep(120); const rien = await actif();
    await pn.focus('#mSel [data-mvname="0"]'); await sleep(100); const kb = await actif(); await pn.focus('#mSelX'); await sleep(100);
    ok(rien === null && kb === k(0) && await actif() === null && JSON.stringify(await ed(pn, `ED.draft()`)) === av, `rails ${id} : focus clavier = même surbrillance ; rien n'est écrit au survol (${kb})`); }
  // nom modifié en place
  { const i = await pn.$(`#mSel [data-mvname="${n}"]`); await i.fill('Hors service'); await i.press('Enter'); } await rdn();
  ok((await ed(pn, `ED.E('railsEd().car.find(q=>q.id==="X1").name')`)) === 'Hors service', 'rails : position renommée dans son champ « Nom »');
  ok(await vivant() && await ed(pn, `ED.modal()&&document.activeElement.dataset.mvname`) === String(n), `rails ${id} : renommée sans rechargement, fenêtre et curseur en place`);
  await esc();
  // clic sur la position dessinée : fenêtre du rail, sa ligne encadrée ; glisser la position = la redéplacer (aimant), enregistrée au lâcher
  { const P = await ed(pn, `ED.E('railsEd()')`), q = P.car.find(x => x.id === 'X1'), r = P.rails.find(x => x.id === R.master), dq = m.car ? -(q.c + r.vo) : q.c;
    await ed(pn, `ED.rails.sel('${R.master}')`); // clic sur un endroit de la position (tirets) qui n'est pas couvert par un rail
    for (const f of [.5, .25, .75, .1, .9, 0, 1]) { const pq = await scr(r, dq, f); await pn.mouse.click(pq[0], pq[1]); await sleep(250);
      if ((await ed(pn, `ED.sel()&&ED.sel().pos`)) === n) break; await esc(); await ed(pn, `ED.rails.sel('${R.master}')`); }
    ok((await ed(pn, `ED.sel()&&ED.sel().pos`)) === n && await pn.$eval(`#mSel [data-mvrow="${n}"]`, e => e.classList.contains('on')),
      'rails : clic sur la position sur la carte = fenêtre du rail, sa ligne encadrée');
    await esc(); const ax = m.axes[m.axes.length - 1], pt = await scr(r, ax.d + .3); await drag(pn, await scr(r, dq), pt); await rdn();
    const G2 = (await ed(pn, `ED.draft().site.yard.rails`)).groups.find(g => g.rails.includes(R.master));
    ok(Math.abs(G2.pos[n].d[R.master] - ax.d) < .01 && G2.pos[n].name === 'Hors service',
      `rails ${id} : position redéplacée en glissant, aimantée en face de « ${ax.label} »`); }
  await ed(pn, `ED.rails.sel('${R.master}')`); await ed(pn, `ED.openSel()`); await pn.click(`#mSel [data-mvdel="${n}"]`); await rdn();
  ok(await st() === s0, 'rails : position supprimée (fenêtre) = comportement d\'origine (positions reprises du moteur à l\'identique)');
  ok(await vivant(), `rails ${id} : position redéplacée puis supprimée sans rechargement`);
  if (R.lockable) { // pont à deux rails ou aiguillage coulissant : deux rails choisis sur la carte puis verrouillés ensemble (un bloc), puis déverrouillés
    const ra0 = await ed(pn, `ED.E('RM')`), R2 = await ed(pn, `ED.E('railsEd()')`), A = R2.rails[0], B = R2.rails[1];
    if (ra0) {
      const Gi = await ed(pn, `ED.rails.groups()`);
      ok(Gi.length === 2 && Gi.every(g => g.rails.length === 1 && g.pos.length >= 2),
        `rails ${id} : rails indépendants = deux groupes d'un rail, chacun ses positions (${Gi.map(g => g.rails[0] + ' : ' + g.pos.map(q => q.name).join('/')).join(' ; ')})`);
      await esc(); let p = await scr(A, A.d); await pn.mouse.click(p[0], p[1]); await sleep(200); await pn.click('#mSel #bRPick'); await sleep(150);
      ok(await ed(pn, `ED.rails.pick()&&!ED.modal()`), 'rails : « Lier un autre rail »');
      p = await scr(B, B.d); await pn.mouse.click(p[0], p[1]); await sleep(250);
      ok(JSON.stringify(await ed(pn, `ED.sel().ids`)) === JSON.stringify([A.id, B.id]) && await pn.isVisible('#mSel #bRLockOn'),
        'rails : deux rails choisis sur la carte (sélection multiple), « Faire bouger ces rails ensemble »');
      await pn.click('#mSel #bRLockOn'); await rdn();
      const D = await ed(pn, `ED.draft().site.yard.rails`);
      ok(!(await ed(pn, `ED.E('RM')`)) && D.groups.length === 1 && D.groups[0].rails.length === 2 &&
        D.groups[0].pos.every(q => typeof q.d.circuit === 'number' && typeof q.d.garage === 'number'),
        `rails ${id} : verrouillés (un seul chariot), positions liées aux deux rails (${D.groups[0].pos.map(q => q.name).join(', ')})`);
      await ed(pn, `ED.rails.sel('${A.id}')`); await ed(pn, `ED.openSel()`); await pn.click('#mSel #bRLockOff'); await rdn();
      ok(!!(await ed(pn, `ED.E('RM')`)) && (await ed(pn, `ED.draft().site.yard.rails`)).groups.length === 2 &&
        JSON.stringify(JSON.parse(await st()).OFF) === JSON.stringify(JSON.parse(s0).OFF),
        `rails ${id} : groupe défait (rails indépendants, rail du circuit escamotable, mêmes positions du chariot)`);
    } else {
      await ed(pn, `ED.rails.lock(false)`); await rdn(); ok(!!(await ed(pn, `ED.E('RM')`)), `rails ${id} : déverrouillés`);
      await ed(pn, `ED.rails.lock(true)`); await rdn(); ok(!(await ed(pn, `ED.E('RM')`)), `rails ${id} : verrouillés de nouveau`);
    }
  } else ok(R.rails.length === 1 || g0.rails.length === R.rails.length,
    `rails ${id} : ${R.rails.length > 1 ? 'rails toujours verrouillés ensemble (appareil)' : 'rail unique'}`);
  { // groupe de 3 rails (aucun appareil du moteur n'en a : logique de l'éditeur et format) : former le groupe, positions communes, défaire
    const R3 = { tol: .3, rails: [{ id: 'circuit', vo: 0, axes: [{ d: 0, label: 'circuit' }] },
      { id: 'garage', vo: -3, axes: [{ d: 0, label: 'circuit' }, { d: 6, label: 'voie 1' }] }, { id: 'aux', vo: -6, axes: [{ d: 9, label: 'voie 2' }] }] };
    const D3 = [{ rails: ['circuit'], pos: [{ name: 'A', d: { circuit: 0 } }] },
      { rails: ['garage'], pos: [{ name: 'G', d: { garage: 0 } }, { name: 'V1', d: { garage: 6 } }] }, { rails: ['aux'], pos: [{ name: 'V2', d: { aux: 9 } }] }];
    const M = await ed(pn, `ED.rails._merge(${JSON.stringify(R3)},${JSON.stringify(D3)},['circuit','garage','aux'])`);
    const g3 = M && M.length === 1 && M[0], v3 = g3 && S.validate({ site: { yard: { rails: { groups: M } } } });
    ok(g3 && g3.rails.join() === 'circuit,garage,aux' && g3.pos.every(q => Math.abs(q.d.garage - q.d.circuit - 3) < .01 && Math.abs(q.d.aux - q.d.circuit - 6) < .01) &&
      g3.pos.length === 3 && v3 && !(v3.errors || []).length,
      `rails : groupe de 3 formé, positions communes aux 3 rails (${g3 && g3.pos.map(q => q.name).join(', ')}), format valide`);
    const Sp = await ed(pn, `ED.rails._split(${JSON.stringify(R3)},${JSON.stringify(M)},'aux')`);
    ok(Sp && Sp.length === 3 && Sp.every(g => g.rails.length === 1 && g.pos.length >= 1),
      `rails : groupe de 3 défait en 3 rails indépendants (${Sp && Sp.map(g => g.rails[0] + ' ' + g.pos.length).join(', ')})`); }
  await ed(pn, `ED.rails.revert()`); await rdn();
  ok(await st() === s0 && !(await ed(pn, `!!(ED.draft().site&&ED.draft().site.yard)`)), 'rails : Origine = GAME.site.yard retiré, comportement d\'origine');
}

  return RAILS_UI;
};
