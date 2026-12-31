'use strict';
/* Bruits de frein des manœuvres de garage (propriétaire, 31/12 : « bruit de frein qui n'est pas quand on envoie un train du garage ») : le frein automatique d'une voie se desserre quand le train part et se
   serre quand il s'arrête, une seule fois, là où il est ; sur le rail d'un pont, c'est la zone du rail qui se fait entendre (jamais deux fois). Rien tant que le train ne bouge pas. On compte les appels (sfx). */
const prepare = page => page.evaluate(() => { act('speed', 1); cam.s = .3; window.J = [];
  for (const k of ['brakeOn', 'brakeOff']) { const f = sfx[k]; sfx[k] = (x, z) => { J.push([k, x, z]); return f(x, z); }; }
  window.va = s => { for (let i = 0; i < s * 20; i++) { step(.05); render(.05); } };
  window.pres = (q, t) => { const p = carFrame(t, NCARS >> 1, mkF()).p; return Math.hypot(q[1] - p.x, q[2] - p.z); };
  window.ici = t => J.filter(q => pres(q, t) < 6).map(q => q[0]).join(); }); // freins entendus à la place du train
require('./lib.js').essai('sons-garage', async ({ ouvrir, ok }) => {
  // aiguillage en gare : sortie, arrêt d'urgence au milieu, reprise, arrivée à quai ; puis retour au garage
  let p = await ouvrir({}, { width: 320, height: 240 }); await prepare(p);
  const a = await p.evaluate(() => { const [q, t] = trains, r = {}, pas = f => { J.length = 0; f(); return ici(t); }, jusqua = f => { for (let i = 0; i < 60 && !f(); i++) va(.5); };
    q.st = 'run'; q.s = S_LIFT0 - 1; G.liftBroken = true; q.v = 0; r.pos = demande(() => yardPos(1)); va(6); // l'autre train est retenu loin de la gare
    J.length = 0; va(2); r.repos = J.length; r.cmd = demande(() => laneDispatch(0)); r.depart = pas(() => va(.5)); 
    r.au = pas(() => { G.estop = true; va(.5); }); r.reprise = pas(() => { G.estop = false; va(.5); }); r.quai = pas(() => jusqua(() => t.st === 'station')); r.st = t.st;
    r.cmd2 = demande(() => laneDispatch(0)); r.retour = pas(() => va(.5)); r.bout = pas(() => jusqua(() => !t.mv)); r.fin = [t.st, t.mv]; return r; });
  ok('train garé, immobile : aucun bruit', a.pos === true && !a.repos, a);
  ok('sortie du garage : un desserrage au départ, à la place du train', a.cmd === true && a.depart === 'brakeOff', a);
  ok('arrêt d\'urgence en manœuvre : serrage ; reprise : desserrage', /brakeOn/.test(a.au) && /brakeOff/.test(a.reprise), a);
  ok('arrivée à quai : un serrage', a.st === 'station' && a.quai === 'brakeOn', a);
  ok('retour au garage : desserrage au départ du quai, serrage en bout de voie', a.cmd2 === true && a.retour === 'brakeOff' && a.bout === 'brakeOn' && a.fin[0] === 'garage' && !a.fin[1], a);
  await p.close();
  // pont transbordeur, un rail puis deux : la voie desserre, le rail du pont serre ; entrée dans une voie : l'inverse
  for (const pont of [true, 'deux']) {
    p = await ouvrir({ pont }, { width: 320, height: 240 }); await prepare(p);
    const b = await p.evaluate(() => { const t = trains.find(o => o.st === 'garage'), j = t.lane, r = {}; if (G.dev.pos !== j + 1) r.pos = demande(() => yardPos(j + 1)); va(20);
      J.length = 0; r.cmd = demande(() => laneDispatch(j)); va(.5); r.depart = ici(t); J.length = 0; va(25); r.porte = [t.st, t.lane, t.mv]; r.arret = ici(t);
      J.length = 0; r.cmd2 = demande(() => laneDispatch(j)); va(.5); r.entre = ici(t); J.length = 0; va(25); r.fond = ici(t); r.fin = [t.st, t.lane, t.mv]; return r; });
    ok('pont (' + (pont === true ? 'un rail' : 'deux rails') + ') : desserrage en quittant la voie, serrage sur le rail du pont', b.cmd === true && b.depart === 'brakeOff' && b.porte[1] === -1 && /brakeOn$/.test(b.arret), b);
    ok('pont (' + (pont === true ? 'un rail' : 'deux rails') + ') : retour dans la voie, desserrage puis serrage en bout de voie', b.cmd2 === true && b.entre === 'brakeOff' && b.fond === 'brakeOn' && b.fin[1] >= 0 && !b.fin[2], b);
    await p.close();
  }
  // aiguillage branché sur une zone de freinage : en aval (frein de bloc B1), puis en amont (dernière zone, le train entre dans la voie en marche arrière) ; les freins de la zone se font entendre eux-mêmes, une fois
  const Y = { slide: 3.4, side: -1, move: { v: 2.4, t: 3 } }, voie = (a, b) => [{ name: 'Garage', pts: [[a, -41], [b, -41]] }];
  for (const [nom, opt] of [['en aval', { freins: true, yard: Object.assign({ at: 'B1', device: 'switch', a: .8, b: 6.4, lanes: voie(15, -7) }, Y) }],
    ['en amont', { yard: Object.assign({ at: 'brake', device: 'switch', back: true, a: 9, b: 15, lanes: voie(33, 55) }, Y), jeu: { version: 1, site: { zones: { B1: { drive: true } } } } }]]) {
    p = await ouvrir(opt, { width: 320, height: 240 }); await prepare(p);
    const c = await p.evaluate(() => { const t = trains.find(o => o.st === 'garage'), r = { YZ, LBK }, note = f => { J.length = 0; f(); return ici(t); }, jusqua = f => { for (let i = 0; i < 600 && !f(); i++) va(.1); };
      r.pos = demande(() => yardPos(1)); va(6); r.cmd = demande(() => laneDispatch(0)); r.depart = note(() => va(.5)); r.arrive = note(() => { jusqua(() => t.st === 'run'); va(.2); }); r.la = [t.st, t.v, +(t.s - ANCH).toFixed(2)];
      r.cmd2 = demande(() => laneDispatch(0)); r.repart = note(() => va(.5)); r.bout = note(() => jusqua(() => !t.mv)); r.fin = [t.st, t.mv]; return r; });
    ok('garage sur une zone de freinage, ' + nom + ' : desserrage en quittant la voie, serrage à l\'arrêt sur la zone', c.YZ !== 'St' && c.cmd === true && c.depart === 'brakeOff' && c.la[0] === 'run' && !c.la[1] && /^(brakeOff,)?brakeOn$/.test(c.arrive), c);
    ok('garage sur une zone de freinage, ' + nom + ' : retour, desserrage de la zone puis serrage en bout de voie', c.cmd2 === true && c.repart === 'brakeOff' && c.bout === 'brakeOn' && c.fin[0] === 'garage' && !c.fin[1], c);
    await p.close();
  }
});
