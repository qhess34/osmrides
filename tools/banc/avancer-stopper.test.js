'use strict';
/* AVANCER / STOPPER (propriétaire, 31/12) : une commande par zone, freins et moteurs ensemble (engine/voies/zones.js zAvance, zStoppe) : départ, arrêt, refus sans rien changer, zone sans moteurs,
   zone sans freins, grisé en AUTO, un seul bouton allumé, garage (rail du pont), anciens codes et partie reprise, textes. */
require('./lib.js').essai('avancer-stopper', async ({ ouvrir, ok, navigateur }) => {
  const aide = () => { window.va = (s, f) => { for (let i = 0; i < s * 20; i++) { step(.05); if (f && f()) return true; } return !f; };
    window.et = z => { ui(); return ['f', 'k'].map(c => { const b = $('z' + z + '_' + c); return b ? (b.disabled ? 'gris' : '') + (b.classList.contains('lit') ? 'lit' : '') : 'absent'; }).join('/'); };
    window.clic = (z, c) => { ui(); $('z' + z + '_' + c).click(); }; window.dit = r => r.test($('log').textContent);
    window.pose = (t, s, v) => Object.assign(t, { st: 'run', s, v, blk: false, brs: 0, bgo: 0, bst: 0, bdn: 0, inBrake: false, entering: false, toPre: false, fdrive: 0, hold: 0 }); };
  const p = await ouvrir({ trains: 2, freins: true }, { width: 390, height: 700 }); await p.evaluate(aide);
  const r = await p.evaluate(() => { const [t, o] = trains, r = {}; act('speed', 0); o.st = 'garage'; o.lane = 0; o.g = LANES[0].stop;
    r.txt = [$('zB1_f').textContent, $('zB1_k').textContent, /FREINS|MOTEURS/i.test([...document.querySelectorAll('#deskZones .zrow .plate')].map(e => e.textContent).join().replace(/Freins (serrés|libres)/g, '')), $('zB1_x')];
    pose(t, BLK[0] - 25, 6); r.auto = et('B1'); r.refAuto = act('zone', 'B1:stop') || G.zk.B1;
    clic('B1', 'm'); r.libre = et('B1'); clic('B1', 'k'); r.zk = zK('B1'); r.stop = et('B1'); r.arrive = va(30, () => t.v === 0); va(5); r.tient = Math.abs(t.s - BLK[0]) < .5;
    clic('B1', 'k'); r.encore = zK('B1'); // STOPPER deux fois : reste à l'arrêt
    pose(o, BLK[0] + TLEN + 4, 0); clic('B1', 'f'); r.occupe = [zK('B1'), dit(/reste arrêté, section suivante occupée/), t.v]; o.st = 'garage';
    act('estop'); clic('B1', 'f'); r.au = [zK('B1'), dit(/commande refusée, arrêt d'urgence/)]; act('estop');
    clic('B1', 'f'); r.pousse = et('B1'); r.part = va(20, () => t.s > BLK[0] + 5); r.zk2 = zK('B1');
    // retenu par le cantonnement, freins desserrés : STOPPER allumé, AVANCER le fait repartir
    pose(t, BLK[0] - 25, 6); pose(o, BLK[0] + TLEN + 4, 0); const s0 = o.s, tenir = () => { o.s = s0; o.v = 0; o.blk = false; return t.v === 0; }; va(30, tenir); r.tenu = et('B1'); o.st = 'garage'; clic('B1', 'f'); r.part2 = va(20, () => t.s > BLK[0] + 5);
    // dernière zone de freinage, train arrêté : AVANCER l'envoie vers la gare
    clic(ZF, 'm'); clic(ZF, 'k'); pose(t, S_HOLD - 12, 3); va(30, () => t.v === 0); r.zf = [t.v, zoneOf(t.s)]; clic(ZF, 'f'); r.gare = va(60, () => t.st === 'station');
    act('zauto'); r.fin = [et('B1'), G.zk.B1]; return r; });
  ok('deux boutons AVANCER et STOPPER, plus de colonnes freins et moteurs', r.txt[0] === 'AVANCER' && r.txt[1] === 'STOPPER' && !r.txt[2] && !r.txt[3], r.txt);
  ok('AUTO : grisés, commande refusée', r.auto === 'gris/gris' && !r.refAuto, r); ok('MANU : un seul bouton allumé, l\'état de la zone', r.libre === 'lit/' && r.stop === '/lit', r);
  ok('STOPPER : le train s\'arrête et reste ; de nouveau : toujours à l\'arrêt', r.zk && r.arrive && r.tient && r.encore, r);
  ok('section suivante occupée : refus, freins toujours serrés', r.occupe[0] && r.occupe[1] && r.occupe[2] === 0, r); ok('arrêt d\'urgence : refus, freins toujours serrés', r.au[0] && r.au[1], r);
  ok('AVANCER : un seul clic desserre et fait repartir', r.pousse === 'lit/' && r.part && !r.zk2, r); ok('train retenu par le cantonnement : STOPPER allumé, puis AVANCER', r.tenu === '/lit' && r.part2, r);
  ok('dernière zone : AVANCER envoie en gare', r.zf[0] === 0 && r.gare, r); ok('TOUT AUTO : zones rendues au cantonnement', r.fin[0].startsWith('gris') && !r.fin[1], r);
  // anciens codes (tests des jeux) et ancienne partie : freins serrés en MANU
  const a = await p.evaluate(() => { const r = []; act('zone', 'B1:m'); act('zone', 'B1:k'); r.push(zK('B1')); act('zone', 'B1:k'); r.push(!zK('B1')); act('zone', 'B1:k'); r.push(zK('B1')); return r; });
  ok('anciens codes des freins : toujours acceptés', a.every(Boolean), a);
  const [cle, partie] = await p.evaluate(() => [t2zSave.KEY, JSON.stringify(t2zSave.capture())]), url = p.url(), p2 = await navigateur().newPage(); await p.close();
  await p2.addInitScript(([k, d]) => localStorage.setItem(k, d), [cle, partie]); await p2.goto(url); await p2.waitForFunction(() => window.G && window.t2zSave && window.act); await p2.evaluate(aide);
  const v = await p2.evaluate(() => [zK('B1'), et('B1')]); ok('partie reprise : zone en MANU à l\'arrêt, STOPPER allumé', v[0] && v[1] === '/lit', v); await p2.close();
  // zone sans moteurs, zone sans freins, zone sans rien
  const q = await ouvrir({ trains: 1, freins: true }); await q.evaluate(aide);
  const s = await q.evaluate(() => { const r = {}, t = trains[0], met = z => { const n = JSON.parse(JSON.stringify(GM)); n.site = Object.assign({}, n.site, { zones: { B1: z } }); applyGame(n); };
    act('speed', 0); met({ drive: false }); act('zone', 'B1:m'); act('zone', 'B1:stop'); pose(t, BLK[0] - 25, 6); r.frein = [va(30, () => t.v === 0), et('B1')]; act('zone', 'B1:av'); r.frein.push(va(20, () => t.s > BLK[0] + 5), /moteurs/.test($('zB1_f').title));
    met({ brake: false }); r.moteur = [et('B1'), /freins/.test($('zB1_k').title)]; met({ brake: false, drive: false }); r.rien = et('B1'); return r; });
  ok('zone sans moteurs : AVANCER desserre, le train repart', s.frein[0] && s.frein[1] === '/lit' && s.frein[2] && !s.frein[3], s); ok('zone sans freins : mêmes boutons, moteurs seuls', !/absent/.test(s.moteur[0]) && !s.moteur[1], s); ok('zone sans freins ni moteurs : aucun bouton', s.rien === 'absent/absent', s); await q.close();
  // garage : train porté par le pont, AVANCER desserre sans le bouger, « Envoyer le train » le gare
  const g = await ouvrir({ movs: [[0, 8, 0, 15]], trains: 1, yard: { at: 'pont', device: 'traverser', single: true, side: -1, laneGap: 0, lanes: [{ name: 'Voie 1', d: 3, len: 7, cap: 1 }] } }); await g.evaluate(aide);
  const h = await g.evaluate(() => { const r = {}, t = trains[0]; act('speed', 0); act('zone', 'RB:m'); act('zone', 'RB:stop'); act('depart'); va(20); r.pont = [tZone(t), t.v]; act('pos', '1'); va(20);
    act('zone', 'L1:d'); r.refus = [t.mv, dit(/Freins de .* serrés/)]; act('zone', 'RB:av'); va(3); r.attend = [t.st, t.lane, t.mv, zK('RB'), dit(/Envoyer le train/)]; act('zone', 'L1:d'); va(20); r.gare = [t.st, t.lane]; return r; });
  ok('garage : freins serrés, la voie refuse ; AVANCER desserre sans bouger le train ; « Envoyer le train » le gare', h.pont[0] === 'RB' && h.pont[1] === 0 && !h.refus[0] && h.refus[1] && h.attend[1] < 0 && !h.attend[2] && !h.attend[3] && h.attend[4] && h.gare[0] === 'garage' && h.gare[1] === 0, h); await g.close();
});
