'use strict';
/* Aiguillage en amont d'une zone de freinage (SITE.yard.back, issue #38) et AVANCER / STOPPER (propriétaire, 31/12) : le train tenu par STOPPER entre au garage au seul bouton « Envoyer le train »,
   qui desserre lui-même la zone (engine/voies/garage.js laneDispatch) ; un envoi refusé la laisse serrée ; AVANCER envoie toujours vers la gare ; sortie de la voie jusqu'à la zone. */
require('./lib.js').essai('aiguillage-amont', async ({ ouvrir, ok }) => {
  const p = await ouvrir({ trains: 1, freins: true, yard: { at: 'brake', back: true, a: 12, b: 18 } });
  const r = await p.evaluate(() => { const t = trains[0], r = { zone: YZ === ZF && LBK }, va = (s, f) => { for (let i = 0; i < s * 20; i++) { step(.05); if (f && f()) return true; } return !f; };
    const clic = id => { ui(); $(id).click(); }, dit = q => q.test($('log').textContent), et = () => [t.st, t.v, +(t.s - S_HOLD).toFixed(1), zK(YZ)];
    const tenir = () => { Object.assign(t, { st: 'run', s: S_HOLD - 5, v: 2, blk: false, brs: 0, bgo: 0, bst: 0, bdn: 0, inBrake: false, entering: false, toPre: false, hold: 0, depReq: false }); t.seats.fill(null); if (!zK(YZ)) clic('z' + YZ + '_k'); va(20, () => t.v === 0 && Math.abs(t.s - S_HOLD) < .1); };
    act('speed', 0); G.wx.next = 1e6; clic('z' + YZ + '_m'); tenir(); va(5); r.tenu = et();
    clic('zL1_d'); r.surP = et(); // aiguillage sur P : refus
    act('pos', 1); r.voie = va(20, () => devOn(0)); t.seats[0] = { on: true }; clic('zL1_d'); r.passager = et(); r.dit = dit(/a des passagers/); t.seats.fill(null);
    act('estop'); clic('zL1_d'); r.au = et(); act('estop');
    clic('zL1_d'); r.part = [t.st, t.mv, zK(YZ)]; r.gare = va(120, () => t.st === 'garage' && !t.mv); r.fin = [t.lane, +t.g.toFixed(1), fwdLim(t) - t.g < .05];
    clic('zL1_d'); r.sort = va(120, () => t.st === 'run' && t.v === 0 && Math.abs(t.s - S_HOLD) < .1); // sortie : jusqu'au point d'arrêt de la zone
    act('pos', 0); va(20, () => !devOff()); act('pos', 1); va(20, () => !devMoving());
    tenir(); r.tenu2 = et(); clic('z' + YZ + '_f'); r.avance = [zK(YZ), va(60, () => t.st === 'station')]; return r; });
  const tient = e => e[0] === 'run' && e[1] === 0 && Math.abs(e[2]) < .2 && e[3];
  ok('garage branché en amont de la dernière zone', r.zone, r); ok('STOPPER : le train attend dans la zone', tient(r.tenu), r);
  ok('envoi refusé (aiguillage sur P, passager à bord, arrêt d\'urgence) : zone toujours serrée', tient(r.surP) && r.voie && tient(r.passager) && r.dit && tient(r.au), r);
  ok('« Envoyer le train » desserre la zone et gare le train', r.part[0] === 'garage' && r.part[1] > 0 && !r.part[2] && r.gare && r.fin[0] === 0 && r.fin[2], r);
  ok('sortie : le train revient au point d\'arrêt de la zone', r.sort, r); ok('AVANCER : vers la gare, jamais vers le garage', tient(r.tenu2) && !r.avance[0] && r.avance[1], r);
  await p.close();
});
